import { bindViewport, textResolution, fitText } from '../utils/Viewport.js';
import { getLocale } from '../i18n/index.js';
import { createLevelHud } from './LevelHud.js';

const Phaser = window.Phaser;
const isolate = text => `\u2067${text}\u2069`;
const ALPHABET = [...'אבגדהוזחטיכלמנסעפצקרשתךםןףץ'];
const C = { tile: 0x294761, active: 0x386dc0, border: 0x46647a, disabled: 0x202f40 };

export default class ContextualScene extends Phaser.Scene {
    constructor() { super('ContextualScene'); }
    create() {
        this.cameras.main.setBackgroundColor('#182433');
        bindViewport(this);
        const campaign = this.registry.get('campaign');
        if (!campaign?.canEnter(4)) { this.scene.start('PyramidScene'); return; }
        this.session = campaign.getSession(4);
        this.run = this.session.start();
        this.locale = getLocale(this.registry);
        this.dynamic = [];
        const { ui } = this.locale;
        this.button(75, 22, 130, 32, ui.back, () => this.scene.start('PyramidScene'));
        this.label(480, 20, ui.contextual, 24, '#f4f7fb', false, 850);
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
        this.label(x, y, text, size, enabled ? '#f4f7fb' : '#8496a8', dynamic, width - 8);
        if (dynamic) this.dynamic.push(bg);
        if (enabled) bg.setInteractive({ useHandCursor: true }).on('pointerdown', callback);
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
        if (!puzzle) { this.label(480, 270, ui.contextNoPrompts, 20, '#f3d5a4', true); return; }
        const unit = this.run.unit;
        const shownAnswer = puzzle.result ? unit.target : puzzle.answer;
        this.label(480, 132, ui.contextInstruction, 17, '#a9c4d8', true, 900);
        this.label(480, 161, `${ui.contextClue}: ${meanings(unit.item).join(' / ')}`, 21, '#f4f7fb', true, 870);
        if (unit.form) this.label(480, 188, ui.contextForm(ui.formNames[unit.form]), 16, '#a9c4d8', true);
        const completeSentence = unit.sentence.replace('____', shownAnswer || '________');
        this.label(480, 225, isolate(completeSentence), 25, '#f4f7fb', true, 870);
        this.label(480, 265, ui.contextAnswer, 14, '#a9c4d8', true);
        const answerBox = this.add.rectangle(480, 291, 520, 42, 0x202f40).setStrokeStyle(1, C.border);
        this.dynamic.push(answerBox);
        this.label(480, 291, isolate(puzzle.answer || '…'), 24, puzzle.result?.correct ? '#a5ecc0' : '#f4f7fb', true, 500);

        if (puzzle.result) {
            this.label(480, 333, puzzle.result.correct ? ui.contextSuccess(puzzle.result.points) : ui.contextRetry, 19, puzzle.result.correct ? '#a5ecc0' : '#f3d5a4', true);
            this.label(480, 369, `${ui.correctForm}: ${isolate(unit.target)}`, 22, '#f4f7fb', true);
            if (this.run.finished) {
                const rating = this.run.score.stars(true);
                this.label(480, 416, `${ui.contextComplete}  ${'★'.repeat(rating)}${'☆'.repeat(3 - rating)}`, 17, '#a5ecc0', true);
            }
            this.button(480, 482, 240, 40, this.run.finished ? ui.replay : ui.nextQuestion, () => {
                if (this.run.finished) this.run = this.session.replace(this.run.replay());
                if (this.run.nextQuestion()) { this.persist(); this.render(); }
            }, { dynamic: true, size: 20 });
            return;
        }

        for (let row = 0; row < 3; row++) {
            const letters = ALPHABET.slice(row * 9, row * 9 + 9);
            letters.forEach((letter, column) => {
                const x = 480 + (column - (letters.length - 1) / 2) * 67;
                this.button(x, 352 + row * 34, 61, 30, isolate(letter), () => this.change(() => this.run.append(letter)), { dynamic: true, fill: C.tile, size: 20 });
            });
        }
        this.button(353, 460, 120, 30, ui.clearAnswer, () => this.change(() => this.run.clear()), { dynamic: true, enabled: Boolean(puzzle.answer), fill: C.tile, size: 15 });
        this.button(480, 460, 110, 30, ui.backspace, () => this.change(() => this.run.backspace()), { dynamic: true, enabled: Boolean(puzzle.answer), fill: C.tile, size: 17 });
        this.button(607, 460, 120, 30, ui.space, () => this.change(() => this.run.append(' ')), { dynamic: true, fill: C.tile, size: 15 });
        this.button(480, 502, 220, 34, ui.submit, () => this.change(() => Boolean(this.run.submit())), { dynamic: true, enabled: Boolean(puzzle.answer.trim()), size: 18 });
    }
}
