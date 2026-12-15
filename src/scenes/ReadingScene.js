import { bindViewport, fitText, textResolution } from '../utils/Viewport.js';
import { getLocale } from '../i18n/index.js';
import { createLevelHud } from './LevelHud.js';

const Phaser = window.Phaser;
const isolate = text => `\u2067${text}\u2069`;

export default class ReadingScene extends Phaser.Scene {
    constructor() { super('ReadingScene'); }
    create() {
        this.cameras.main.setBackgroundColor('#182433'); bindViewport(this);
        const campaign = this.registry.get('campaign');
        if (!campaign?.canEnter(10)) { this.scene.start('PyramidScene'); return; }
        this.session = campaign.getSession(10); this.run = this.session.start(); this.locale = getLocale(this.registry); this.dynamic = [];
        const { ui } = this.locale;
        this.button(75, 22, 130, 32, ui.advancedBack, () => this.scene.start('PyramidScene'));
        this.button(850, 22, 190, 32, ui.writingOpen, () => this.scene.start('WritingPracticeScene'));
        this.label(480, 20, ui.readingTitle, 24, '#f4f7fb', false, 820); this.hud = createLevelHud(this);
        if (!this.run.puzzle) { this.run.nextQuestion(); this.persist(); } else this.hud.showSaveStatus(this.session);
        this.render();
    }
    style(size, color = '#f4f7fb', align = 'center') { return { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, color, resolution: textResolution(this.cameras.main.zoom), align, wordWrap: { width: 840 } }; }
    label(x, y, value, size = 18, color = '#f4f7fb', dynamic = false, maxWidth = 860, align = 'center') {
        const label = this.add.text(x, y, value, this.style(size, color, align)).setOrigin(0.5); fitText(label, value, maxWidth);
        if (dynamic) this.dynamic.push(label); return label;
    }
    button(x, y, width, height, text, callback, { dynamic = false, fill = 0x294761, size = 17 } = {}) {
        const bg = this.add.rectangle(x, y, width, height, fill).setStrokeStyle(1, 0x46647a);
        this.label(x, y, text, size, '#f4f7fb', dynamic, width - 18);
        if (dynamic) this.dynamic.push(bg);
        bg.setInteractive({ useHandCursor: true }).on('pointerdown', callback);
    }
    persist() { this.session.save(); this.hud.showSaveStatus(this.session); }
    choose(id) { if (this.run.choose(id)) { this.persist(); this.render(); } }
    render() {
        for (const object of this.dynamic) object.destroy(); this.dynamic = [];
        const { ui } = this.locale, puzzle = this.run.puzzle, unit = this.run.unit;
        this.hud.update(this.run, `${ui.advancedQuestion} ${this.run.score.attempts + (puzzle?.result ? 0 : 1)}`);
        if (!unit) return;
        const passage = unit.data.passage;
        this.label(480, 124, passage.title, 17, '#e1c16f', true);
        const panel = this.add.rectangle(480, 189, 864, 106, 0x202f40).setStrokeStyle(1, 0x46647a).setDepth(-1);
        this.dynamic.push(panel);
        this.label(480, 187, isolate(passage.text), 16, '#dce8f2', true, 820);
        this.label(480, 263, isolate(unit.question), 21, '#f4f7fb', true, 870);
        const choices = puzzle.choices.map(id => unit.choices.find(row => row.id === id)).filter(Boolean);
        choices.forEach((option, index) => {
            const y = 316 + index * 33;
            const isAnswer = option.id === puzzle.expectedChoice;
            this.button(480, y, 820, 29, isolate(option.text), () => this.choose(option.id), {
                dynamic: true, size: option.text.length > 72 ? 14 : 16,
                fill: puzzle.result && isAnswer ? 0x285746 : 0x294761
            });
        });
        if (puzzle.result) {
            const quotations = unit.data.evidence.map(quote => `״${quote}״`).join(' ');
            const feedback = `${ui.readingEvidence}: ${isolate(quotations)} ${isolate(unit.data.explanation)}`;
            this.label(480, 454, feedback, 12, '#a9c4d8', true, 850);
            const result = puzzle.result.correct ? ui.advancedSuccess(puzzle.result.points) : ui.advancedRetry;
            this.label(480, 483, result, 15, puzzle.result.correct ? '#a5ecc0' : '#f3d5a4', true, 840);
            this.button(480, 507, 220, 28, this.run.finished ? ui.replay : ui.advancedNext, () => this.advance(), { dynamic: true, size: 15 });
        }
    }
    advance() {
        if (this.run.finished) this.run = this.session.replace(this.run.replay());
        if (this.run.nextQuestion()) { this.persist(); this.render(); }
    }
}

export class WritingPracticeScene extends Phaser.Scene {
    constructor() { super('WritingPracticeScene'); this.checked = new Set(); }
    create() {
        this.cameras.main.setBackgroundColor('#182433'); bindViewport(this); this.locale = getLocale(this.registry); this.dynamic = [];
        const { ui } = this.locale;
        this.checkControls = [];
        this.button(75, 22, 130, 32, ui.advancedBack, () => this.scene.start('ReadingScene'));
        this.label(480, 22, ui.writingTitle, 24, '#f4f7fb', false, 880);
        this.label(480, 89, ui.writingPrompt, 19, '#f4f7fb', false, 890);
        this.label(480, 131, ui.writingHint, 15, '#a9c4d8', false, 880);
        this.createDraftField();
        ui.writingChecklist.forEach((item, index) => this.drawCheck(index, item));
        this.modelButton = this.button(790, 498, 270, 34, ui.writingModelButton, () => this.toggleModel(), { size: 14 });
        this.modelVisible = false;
        this.events.once('shutdown', () => this.removeDraftField());
    }
    style(size, color = '#f4f7fb', align = 'center') { return { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, color, resolution: textResolution(this.cameras.main.zoom), align, wordWrap: { width: 880 } }; }
    label(x, y, value, size = 18, color = '#f4f7fb', dynamic = false, maxWidth = 860, align = 'center') {
        const text = this.add.text(x, y, value, this.style(size, color, align)).setOrigin(0.5); fitText(text, value, maxWidth);
        if (dynamic) this.dynamic.push(text); return text;
    }
    button(x, y, width, height, text, callback, { size = 17, fill = 0x294761 } = {}) {
        const bg = this.add.rectangle(x, y, width, height, fill).setStrokeStyle(1, 0x46647a);
        const label = this.label(x, y, text, size, '#f4f7fb', false, width - 16);
        bg.setInteractive({ useHandCursor: true }).on('pointerdown', callback); return { bg, label };
    }
    createDraftField() {
        const field = document.createElement('textarea'); field.dir = 'rtl'; field.lang = 'he';
        field.setAttribute('aria-label', this.locale.ui.writingFieldLabel); field.value = this.readDraft();
        const overlayStyle = { position: 'absolute', left: '5%', top: '37%', width: '60%', height: '47%', zIndex: '10',
            resize: 'none', padding: '14px', border: '2px solid #739fd2', borderRadius: '6px', background: '#202f40',
            color: '#f4f7fb', font: '18px Arial, sans-serif', lineHeight: '1.5', textAlign: 'right' };
        Object.assign(field.style, overlayStyle);
        field.addEventListener('input', () => this.writeDraft(field.value));
        const model = document.createElement('div'); model.dir = 'rtl'; model.lang = 'he'; model.hidden = true;
        model.setAttribute('aria-label', this.locale.ui.writingModelLabel); model.textContent = this.locale.ui.writingModel;
        Object.assign(model.style, { ...overlayStyle, overflowY: 'auto', whiteSpace: 'pre-wrap' });
        const parent = document.getElementById('game-container'); parent.appendChild(field); parent.appendChild(model);
        this.draftField = field; this.modelBox = model;
    }
    readDraft() { try { return localStorage.getItem('ulpan-level10-writing-draft') || ''; } catch { return ''; } }
    writeDraft(text) { try { localStorage.setItem('ulpan-level10-writing-draft', text); } catch { /* Optional writing never blocks play. */ } }
    removeDraftField() {
        for (const element of [this.draftField, this.modelBox]) if (element?.parentNode) element.parentNode.removeChild(element);
        this.draftField = null; this.modelBox = null;
    }
    drawCheck(index, item) {
        const previous = this.checkControls[index];
        if (previous) { previous.bg.destroy(); previous.label.destroy(); }
        this.checkControls[index] = this.button(795, 210 + index * 45, 300, 38,
            `${this.checked.has(index) ? '✓' : '□'}  ${item}`, () => this.toggleCheck(index), { size: 14 });
    }
    toggleCheck(index) {
        if (this.checked.has(index)) this.checked.delete(index); else this.checked.add(index);
        this.drawCheck(index, this.locale.ui.writingChecklist[index]);
    }
    toggleModel() {
        this.modelVisible = !this.modelVisible;
        this.modelBox.hidden = !this.modelVisible; this.draftField.hidden = this.modelVisible;
        const { ui } = this.locale;
        const control = this.modelButton;
        control.label.setText(this.modelVisible ? ui.writingModelHide : ui.writingModelButton);
    }
}

