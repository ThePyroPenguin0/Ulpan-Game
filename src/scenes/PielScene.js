import { bindViewport, textResolution, fitText } from '../utils/Viewport.js';
import { getLocale } from '../i18n/index.js';
import { createLevelHud } from './LevelHud.js';

const Phaser = window.Phaser;
const isolate = text => `\u2067${text}\u2069`;
const ALPHABET = [...'אבגדהוזחטיכלמנסעפצקרשתךםןףץ'];
const C = { tile: 0x294761, active: 0x386dc0, border: 0x46647a };

export default class PielScene extends Phaser.Scene {
    constructor() { super('PielScene'); }
    create() {
        this.cameras.main.setBackgroundColor('#182433');
        bindViewport(this);
        const campaign = this.registry.get('campaign');
        if (!campaign?.canEnter(5)) { this.scene.start('PyramidScene'); return; }
        this.session = campaign.getSession(5);
        this.run = this.session.start();
        this.locale = getLocale(this.registry);
        this.dynamic = [];
        const { ui } = this.locale;
        this.button(75, 22, 130, 32, ui.back, () => this.scene.start('PyramidScene'));
        this.label(480, 20, ui.pielTitle, 24, '#f4f7fb', false, 850);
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
    button(x, y, width, height, text, callback, { dynamic = false, fill = C.active, size = 17 } = {}) {
        const bg = this.add.rectangle(x, y, width, height, fill).setStrokeStyle(1, C.border);
        this.label(x, y, text, size, '#f4f7fb', dynamic, width - 8);
        if (dynamic) this.dynamic.push(bg);
        bg.setInteractive({ useHandCursor: true }).on('pointerdown', callback);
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
        const unit = this.run.unit;
        this.hud.update(this.run, `${ui.question} ${this.run.score.attempts + (puzzle?.result ? 0 : 1)}`);
        if (!unit) { this.label(480, 270, ui.pielNoForms, 20, '#f3d5a4', true); return; }
        const stageTitle = unit.kind === 'identify' ? ui.pielStageIdentify : ui.pielStageConstruct;
        this.label(480, 119, stageTitle, 14, '#739fd2', true, 900);

        if (unit.kind === 'identify') {
            this.label(480, 148, ui.pielIdentifyPrompt, 18, '#a9c4d8', true, 900);
            this.label(480, 184, isolate(unit.target), 34, '#f4f7fb', true, 870);
            this.label(480, 223, meanings(unit.item).join(' / '), 18, '#a9c4d8', true, 870);
        } else if (unit.form === 'pastWe') {
            this.label(480, 146, ui.pielAssistedPrompt, 18, '#a9c4d8', true, 900);
            this.label(480, 177, `${ui.pielRoot}: ${isolate(unit.root.join(' · '))}`, 22, '#f4f7fb', true, 870);
            this.label(480, 208, ui.pielPastFrame, 21, '#f4f7fb', true, 870);
            this.label(480, 238, meanings(unit.item).join(' / '), 17, '#a9c4d8', true, 870);
        } else {
            this.label(480, 146, unit.form === 'presentHe' ? ui.pielContextPrompt : ui.pielIndependentPrompt, 18, '#a9c4d8', true, 900);
            const frame = unit.form === 'presentHe' ? ui.pielPresentFrame : ui.pielFutureFrame;
            this.label(480, 180, isolate(frame), 29, '#f4f7fb', true, 870);
            this.label(480, 211, unit.form === 'presentHe' ? ui.pielPresentCue : ui.pielFutureCue, 16, '#a9c4d8', true, 870);
            this.label(480, 238, meanings(unit.item).join(' / '), 17, '#a9c4d8', true, 870);
        }

        if (unit.kind === 'identify') {
            if (puzzle.result) {
                const correctForm = ui.pielFormNames[puzzle.expectedClassification];
                this.label(480, 293, puzzle.result.correct ? ui.pielSuccess(puzzle.result.points) : ui.pielRetry, 20, puzzle.result.correct ? '#a5ecc0' : '#f3d5a4', true);
                this.label(480, 333, `${ui.pielCorrectClassification}: ${correctForm}`, 20, '#f4f7fb', true);
                this.button(480, 475, 240, 40, ui.nextQuestion, () => this.advance(), { dynamic: true, size: 20 });
            } else {
                puzzle.choiceKeys.forEach((form, index) => {
                    const x = 350 + (index % 2) * 260;
                    const y = 337 + Math.floor(index / 2) * 59;
                    this.button(x, y, 244, 53, ui.pielFormNames[form], () => this.change(() => this.run.choose(form)), { dynamic: true, size: 16 });
                });
            }
            return;
        }

        const answer = puzzle.answer || '.';
        const boxY = unit.form === 'pastWe' ? 269 : 272;
        const answerBox = this.add.rectangle(480, boxY, 520, 43, 0x202f40).setStrokeStyle(1, C.border);
        this.dynamic.push(answerBox);
        this.label(480, boxY, isolate(answer), 27, puzzle.result?.correct ? '#a5ecc0' : '#f4f7fb', true, 500);
        if (puzzle.result) {
            this.label(480, boxY + 39, puzzle.result.correct ? ui.pielSuccess(puzzle.result.points) : ui.pielRetry, 18, puzzle.result.correct ? '#a5ecc0' : '#f3d5a4', true);
            this.label(480, boxY + 70, `${ui.correctForm}: ${isolate(unit.target)}`, 23, '#f4f7fb', true);
            if (this.run.finished) this.label(480, 423, ui.pielComplete, 18, '#a5ecc0', true);
            this.button(480, 489, 240, 40, this.run.finished ? ui.replay : ui.nextQuestion, () => this.advance(), { dynamic: true, size: 20 });
            return;
        }
        const startY = unit.form === 'pastWe' ? 330 : 320;
        for (let row = 0; row < 3; row++) {
            const letters = ALPHABET.slice(row * 9, row * 9 + 9);
            letters.forEach((letter, column) => {
                const x = 480 + (column - (letters.length - 1) / 2) * 67;
                this.button(x, startY + row * 35, 61, 30, isolate(letter), () => this.change(() => this.run.append(letter)), { dynamic: true, fill: C.tile, size: 20 });
            });
        }
        this.button(353, 455, 120, 30, ui.clearAnswer, () => this.change(() => this.run.clear()), { dynamic: true, fill: C.tile, size: 15 });
        this.button(480, 455, 110, 30, ui.backspace, () => this.change(() => this.run.backspace()), { dynamic: true, fill: C.tile, size: 17 });
        this.button(607, 455, 120, 30, ui.space, () => this.change(() => this.run.append(' ')), { dynamic: true, fill: C.tile, size: 15 });
        this.button(480, 501, 220, 34, ui.submit, () => this.change(() => Boolean(this.run.submit())), { dynamic: true, size: 18 });
    }
    advance() {
        if (this.run.finished) this.run = this.session.replace(this.run.replay());
        if (this.run.nextQuestion()) { this.persist(); this.render(); }
    }
}
