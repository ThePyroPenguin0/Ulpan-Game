import { bindViewport, textResolution, fitText } from '../utils/Viewport.js';
import { getLocale } from '../i18n/index.js';
import { createLevelHud, completionMessage } from './LevelHud.js';

const Phaser = window.Phaser;
const isolate = text => `\u2067${text}\u2069`;
const ALPHABET = [...'אבגדהוזחטיכלמנסעפצקרשתךםןףץ'];
const C = { tile: 0x294761, active: 0x386dc0, border: 0x46647a, disabled: 0x202f40 };

export default class ProductionScene extends Phaser.Scene {
    constructor() { super('ProductionScene'); }
    create() {
        this.cameras.main.setBackgroundColor('#182433');
        bindViewport(this);
        const campaign = this.registry.get('campaign');
        if (!campaign?.canEnter(3)) { this.scene.start('PyramidScene'); return; }
        this.session = campaign.getSession(3);
        this.run = this.session.start();
        this.locale = getLocale(this.registry);
        this.dynamic = [];
        const { ui } = this.locale;
        this.button(75, 22, 130, 32, ui.back, () => this.scene.start('PyramidScene'));
        this.label(480, 20, ui.production, 24, '#f4f7fb', false, 850);
        this.hud = createLevelHud(this);
        if (!this.run.puzzle) { this.run.nextQuestion(); this.persist(); }
        else this.hud.showSaveStatus(this.session);
        this.keyboardHandler = event => this.handleKeyboard(event);
        this.input.keyboard.on('keydown', this.keyboardHandler);
        this.events.once('shutdown', () => this.input.keyboard.off('keydown', this.keyboardHandler));
        this.render();
    }
    style(size, color = '#f4f7fb') { return { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, color, resolution: textResolution(this.cameras.main.zoom), align: 'center' }; }
    label(x, y, value, size = 20, color = '#f4f7fb', dynamic = false, maxWidth = 900) {
        const label = this.add.text(x, y, value, this.style(size, color)).setOrigin(0.5);
        fitText(label, value, maxWidth);
        if (dynamic) this.dynamic.push(label);
        return label;
    }
    button(x, y, width, height, text, callback, { dynamic = false, enabled = true, fill = C.active, size = 17 } = {}) {
        const bg = this.add.rectangle(x, y, width, height, enabled ? fill : C.disabled).setStrokeStyle(1, C.border);
        const label = this.label(x, y, text, size, enabled ? '#f4f7fb' : '#8496a8', dynamic, width - 8);
        if (dynamic) this.dynamic.push(bg);
        if (enabled) bg.setInteractive({ useHandCursor: true }).on('pointerdown', callback);
        return { bg, label };
    }
    persist() { this.session.save(); this.hud.showSaveStatus(this.session); }
    change(action) { if (action()) { this.persist(); this.render(); } }
    handleKeyboard(event) {
        if (event.key === 'Backspace') { event.preventDefault(); this.change(() => this.run.backspace()); return; }
        if (event.key === ' ') { event.preventDefault(); this.change(() => this.run.append(' ')); return; }
        if ([...event.key].length === 1 && /^[\u05D0-\u05EA]$/u.test(event.key)) this.change(() => this.run.append(event.key));
    }
    render() {
        for (const object of this.dynamic) object.destroy();
        this.dynamic = [];
        const { ui, meanings } = this.locale;
        const puzzle = this.run.puzzle;
        this.hud.update(this.run, `${ui.question} ${this.run.score.attempts + (puzzle?.result ? 0 : 1)}`);
        if (!puzzle) { this.label(480, 270, ui.noWord, 20, '#f3d5a4', true); return; }
        const unit = this.run.unit;
        this.label(480, 115, unit.mechanic === 'recall' ? ui.stageRecall : ui.stageTransform, 14, '#739fd2', true);
        if (unit.mechanic === 'recall') {
            this.label(480, 132, ui.recallPrompt, 19, '#a9c4d8', true);
            this.label(480, 165, meanings(unit.item).join(' / '), 31, '#f4f7fb', true, 870);
        } else {
            this.label(480, 132, ui.transformPrompt(ui.formNames[unit.prompt]), 19, '#a9c4d8', true);
            this.label(480, 166, ui.sourceWord, 15, '#a9c4d8', true);
            this.label(480, 192, isolate(unit.source), 29, '#f4f7fb', true);
        }
        this.label(480, 229, ui.answer, 15, '#a9c4d8', true);
        const answer = puzzle.answer || '…';
        const answerBox = this.add.rectangle(480, 261, 520, 48, 0x202f40).setStrokeStyle(1, C.border);
        this.dynamic.push(answerBox);
        this.label(480, 261, isolate(answer), 28, puzzle.result?.correct ? '#a5ecc0' : '#f4f7fb', true, 500);

        if (puzzle.result) {
            this.label(480, 315, puzzle.result.correct ? ui.productionSuccess(puzzle.result.points) : ui.productionCompare, 20, puzzle.result.correct ? '#a5ecc0' : '#f3d5a4', true);
            this.label(480, 354, `${ui.correctForm}: ${isolate(unit.target)}`, 24, '#f4f7fb', true);
            if (this.run.finished) this.label(480, 406, completionMessage(this.run, ui), 18, '#a5ecc0', true);
            this.button(480, 482, 240, 40, this.run.finished ? ui.replay : ui.nextQuestion, () => {
                if (this.run.finished) this.run = this.session.replace(this.run.replay());
                if (this.run.nextQuestion()) { this.persist(); this.render(); }
            }, { dynamic: true, size: 20 });
            return;
        }

        this.label(480, 296, ui.keyboardHint, 13, '#a9c4d8', true, 900);
        for (let row = 0; row < 3; row++) {
            const letters = ALPHABET.slice(row * 9, row * 9 + 9);
            letters.forEach((letter, column) => {
                const x = 480 + (column - (letters.length - 1) / 2) * 67;
                this.button(x, 335 + row * 37, 61, 32, isolate(letter), () => this.change(() => this.run.append(letter)), { dynamic: true, fill: C.tile, size: 21 });
            });
        }
        this.button(353, 450, 120, 31, ui.clearAnswer, () => this.change(() => this.run.clear()), { dynamic: true, enabled: Boolean(puzzle.answer), fill: C.tile, size: 15 });
        this.button(480, 450, 110, 31, ui.backspace, () => this.change(() => this.run.backspace()), { dynamic: true, enabled: Boolean(puzzle.answer), fill: C.tile, size: 17 });
        this.button(607, 450, 120, 31, ui.space, () => this.change(() => this.run.append(' ')), { dynamic: true, fill: C.tile, size: 15 });
        this.button(480, 497, 220, 38, ui.submit, () => this.change(() => Boolean(this.run.submit())), { dynamic: true, enabled: Boolean(puzzle.answer.trim()), size: 19 });
    }
}
