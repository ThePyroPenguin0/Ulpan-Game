import { bindViewport, fitText, textResolution } from '../utils/Viewport.js';
import { getLocale } from '../i18n/index.js';
import { createLevelHud } from './LevelHud.js';

const Phaser = window.Phaser;
const isolate = text => `\u2067${text}\u2069`;
const COLORS = { button: 0x294761, border: 0x46647a };

class GrammarScene extends Phaser.Scene {
    constructor(levelId, key) { super(key); this.levelId = levelId; }
    create() {
        this.cameras.main.setBackgroundColor('#182433'); bindViewport(this);
        const campaign = this.registry.get('campaign');
        if (!campaign?.canEnter(this.levelId)) { this.scene.start('PyramidScene'); return; }
        this.session = campaign.getSession(this.levelId); this.run = this.session.start();
        this.locale = getLocale(this.registry); this.dynamic = [];
        this.button(75, 22, 130, 32, this.locale.ui.advancedBack, () => this.scene.start('PyramidScene'));
        this.label(480, 20, this.title(), 24, '#f4f7fb', false, 900); this.hud = createLevelHud(this);
        if (!this.run.puzzle) { this.run.nextQuestion(); this.persist(); } else this.hud.showSaveStatus(this.session);
        this.render();
    }
    title() { return this.locale.ui[`grammarTitle${this.levelId}`]; }
    style(size, color = '#f4f7fb') { return { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, color, resolution: textResolution(this.cameras.main.zoom), align: 'center', wordWrap: { width: 850 } }; }
    label(x, y, value, size = 20, color = '#f4f7fb', dynamic = false, maxWidth = 880) {
        const label = this.add.text(x, y, value, this.style(size, color)).setOrigin(0.5); fitText(label, value, maxWidth);
        if (dynamic) this.dynamic.push(label); return label;
    }
    button(x, y, width, height, text, callback, { dynamic = false, fill = COLORS.button, size = 18 } = {}) {
        const bg = this.add.rectangle(x, y, width, height, fill).setStrokeStyle(1, COLORS.border);
        this.label(x, y, text, size, '#f4f7fb', dynamic, width - 20);
        if (dynamic) this.dynamic.push(bg);
        bg.setInteractive({ useHandCursor: true }).on('pointerdown', callback);
    }
    persist() { this.session.save(); this.hud.showSaveStatus(this.session); }
    choose(id) { if (this.run.choose(id)) { this.persist(); this.render(); } }
    render() {
        for (const object of this.dynamic) object.destroy(); this.dynamic = [];
        const ui = this.locale.ui, puzzle = this.run.puzzle, unit = this.run.unit;
        this.hud.update(this.run, `${ui.advancedQuestion} ${this.run.score.attempts + (puzzle?.result ? 0 : 1)}`);
        if (!unit) return;
        const mechanic = ui.grammarMechanics[unit.mechanic] || unit.mechanic;
        this.label(480, 126, mechanic, 15, '#739fd2', true);
        this.label(480, 163, unit.question, 24, '#f4f7fb', true, 900);
        this.label(480, 211, unit.clue, 17, '#a9c4d8', true, 880);
        const choices = puzzle.choices.map(id => unit.choices.find(row => row.id === id)).filter(Boolean);
        const rowStep = choices.length > 4 ? 40 : 55;
        const height = choices.length > 4 ? 34 : 48;
        const startY = choices.length > 4 ? 258 : 270;
        choices.forEach((choice, index) => {
            const y = startY + index * rowStep;
            const text = choice.text;
            this.button(480, y, 820, height - 7, isolate(text), () => this.choose(choice.id), { dynamic: true, size: text.length > 46 ? 16 : 20 });
        });
        if (puzzle.result) {
            this.label(480, choices.length > 4 ? 458 : 445, unit.data.explanation, 14, '#a9c4d8', true, 850);
            const message = puzzle.result.correct ? ui.advancedSuccess(puzzle.result.points) : ui.advancedRetry;
            this.label(480, 474, message, 18, puzzle.result.correct ? '#a5ecc0' : '#f3d5a4', true, 850);
            this.button(480, 500, 230, 32, this.run.finished ? ui.replay : ui.advancedNext, () => this.advance(), { dynamic: true, size: 18 });
        }
    }
    advance() {
        if (this.run.finished) this.run = this.session.replace(this.run.replay());
        if (this.run.nextQuestion()) { this.persist(); this.render(); }
    }
}

export class SentenceEngineeringScene extends GrammarScene { constructor() { super(8, 'SentenceEngineeringScene'); } }
export class ConnectingIdeasScene extends GrammarScene { constructor() { super(9, 'ConnectingIdeasScene'); } }
