import { bindViewport, textResolution } from '../utils/Viewport.js';
import { MASTERY_RULES } from '../systems/Mastery.js';

const Phaser = window.Phaser;
const COLOR = { tile: 0x294761, selected: 0x386dc0, done: 0x246048, border: 0x46647a };

export default class MatchingScene extends Phaser.Scene {
    constructor() { super('MatchingScene'); }

    create() {
        this.cameras.main.setBackgroundColor('#182433');
        bindViewport(this);
        const campaign = this.registry.get('campaign');
        if (!campaign?.canEnter(1)) { this.scene.start('PyramidScene'); return; }
        this.session = campaign.getSession(1);
        this.run = this.session.start();
        this.makeButton(75, 22, 130, 32, '‹ Pyramid', () => this.scene.start('PyramidScene'));
        this.tiles = [];
        this.add.text(480, 20, 'LEVEL 1  /  VOCABULARY MATCHING', this.style(26)).setOrigin(0.5);
        this.hud = this.add.text(480, 48, '', this.style(19)).setOrigin(0.5);
        this.progress = this.add.text(480, 73, '', this.style(18, '#a9c4d8')).setOrigin(0.5);
        this.assessmentHud = this.add.text(480, 98, '', this.style(15, '#a9c4d8')).setOrigin(0.5);
        this.add.text(240, 122, 'English', this.style(18)).setOrigin(0.5);
        this.add.text(720, 122, 'Hebrew', this.style(18)).setOrigin(0.5);
        this.feedback = this.add.text(480, 456, '', {
            ...this.style(19), align: 'center', wordWrap: { width: 880 }
        }).setOrigin(0.5);
        this.nextButton = this.makeButton(480, 499, 250, 36, 'Next board', () => {
            if (!this.run.board?.completed) return;
            if (this.run.finished) this.run = this.session.replace(this.run.replay());
            if (this.run.nextBoard()) { this.renderBoard(); this.persist(); }
            else {
                this.feedback.setText('No eligible items. Check the vocabulary pool or cooldown configuration.');
            }
        });
        this.saveStatus = this.add.text(480, 529, '', this.style(13, '#a9c4d8')).setOrigin(0.5);
        if (!this.run.board) {
            this.run.nextBoard();
            this.renderBoard();
            this.persist();
        } else {
            this.renderBoard();
            this.saveStatus.setText(this.session.notice || 'Current session resumed.');
            this.saveStatus.setColor(this.session.warning ? '#f3d5a4' : '#a9c4d8');
        }
    }

    persist() {
        const ok = this.session.save();
        this.saveStatus.setText(this.session.notice);
        this.saveStatus.setColor(ok ? '#a9c4d8' : '#f3d5a4');
    }

    style(size, color = '#f4f7fb') {
        return { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, color, resolution: textResolution(this.cameras.main.zoom) };
    }

    makeButton(x, y, w, h, text, callback) {
        const bg = this.add.rectangle(x, y, w, h, COLOR.selected).setStrokeStyle(1, COLOR.border);
        const label = this.add.text(x, y, text, this.style(19)).setOrigin(0.5);
        bg.setInteractive({ useHandCursor: true }).on('pointerdown', callback);
        return { bg, label };
    }
    setNext(visible, label = 'Next board') {
        this.nextButton.bg.setVisible(visible);
        this.nextButton.label.setVisible(visible).setText(label);
        if (visible) this.nextButton.bg.setInteractive({ useHandCursor: true });
        else this.nextButton.bg.disableInteractive();
    }
    renderBoard() {
        for (const tile of this.tiles ?? []) { tile.bg.destroy(); tile.label.destroy(); }
        this.tiles = [];
        this.selected = { hebrew: null, english: null };
        this.setNext(false);
        const board = this.run.board;
        if (!board) {
            this.feedback.setText('No eligible items. Check the vocabulary pool or cooldown configuration.');
            this.updateHud();
            return;
        }
        this.feedback.setText('Select a word and its translation.').setColor('#d8e5ee');
        for (const side of ['english', 'hebrew']) {
            board[side].forEach((item, index) => this.makeTile(side, item, index));
        }
        this.updateHud();
        if (board.completed) this.showBoardResult();
    }
    makeTile(side, item, index) {
        const x = side === 'english' ? 240 : 720;
        const y = 155 + index * 49;
        const bg = this.add.rectangle(x, y, 390, 43, COLOR.tile).setStrokeStyle(1, COLOR.border);
        // Unicode RTL isolate avoids Phaser 3.90 RTL placement bug at resolution > 1.
        const label = this.add.text(x, y, side === 'hebrew' ? `\u2067${item.hebrew}\u2069` : item.meanings[0], {
            ...this.style(25), align: 'center'
        }).setOrigin(0.5);
        if (label.width > 370) label.setScale(370 / label.width);
        const tile = { side, id: item.id, bg, label, done: false };
        this.tiles.push(tile);
        bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.selectTile(tile));
        if (!this.run.board.remaining.has(item.id)) this.markDone(tile);
    }
    selectTile(tile) {
        if (tile.done || this.run.board.completed) return;
        const previous = this.selected[tile.side];
        if (previous) previous.bg.setFillStyle(COLOR.tile);
        if (previous === tile) { this.selected[tile.side] = null; return; }
        this.selected[tile.side] = tile;
        tile.bg.setFillStyle(COLOR.selected);
        if (this.selected.hebrew && this.selected.english) this.submitPair();
    }
    markDone(tile) {
        tile.done = true;
        tile.bg.setFillStyle(COLOR.done).disableInteractive();
        tile.label.setAlpha(0.55);
    }
    submitPair() {
        const { hebrew, english } = this.selected;
        const result = this.run.attempt(hebrew.id, english.id);
        if (result.correct) {
            for (const tile of [hebrew, english]) this.markDone(tile);
            this.feedback.setText(`Matched! +${result.points} points`).setColor('#a5ecc0');
        } else {
            hebrew.bg.setFillStyle(COLOR.tile);
            english.bg.setFillStyle(COLOR.tile);
            this.feedback.setText(`The selected Hebrew word means: ${result.item.meanings.join(' / ')}. Try again.`)
                .setColor('#f3d5a4');
        }
        this.selected = { hebrew: null, english: null };
        this.updateHud();
        if (this.run.board.completed) this.showBoardResult();
        this.persist();
    }
    showBoardResult() {
        const final = this.run.finished;
        if (final) {
            const stars = this.run.score.stars(true);
            this.feedback.setText(`Vocabulary pool complete! ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}   |   ${this.run.assessment.mastered ? 'Mastered!' : 'Replay to improve mastery.'}`)
                .setColor('#a5ecc0');
        } else this.feedback.setText('Board cleared! Continue to the next board.').setColor('#a5ecc0');
        this.setNext(true, final ? 'Play again' : 'Next board');
    }
    updateHud() {
        const { score, selector, records, boardIndex } = this.run;
        const percent = value => value === null ? '—' : `${value.toFixed(1)}%`;
        this.hud.setText(`Score: ${score.score}   |   Streak: ${score.streak}   |   Next: +${score.nextPoints}   |   Efficiency: ${percent(score.efficiency)}`);
        const best = records.completedRuns ? `   |   Best: ${'★'.repeat(records.bestStars)}${'☆'.repeat(3 - records.bestStars)}` : '';
        this.progress.setText(`Board ${boardIndex + 1}   |   Coverage: ${selector.completedCount}/${selector.total}   |   Accuracy: ${percent(score.accuracy)}${best}`);
        const { proficiency: [p], recent, mastered, completed } = this.run.assessment;
        const practice = p.enoughAttempts
            ? `${p.correct}/${MASTERY_RULES.proficiencyWindow} correct${p.proficient ? ' (proficient)' : !p.varied ? ' (needs variety)' : ''}`
            : `${p.attempts}/${MASTERY_RULES.proficiencyWindow} independent attempts`;
        const recentLabel = recent.enoughAttempts ? percent(recent.efficiency) : `${recent.attempts}/${recent.requiredAttempts} attempts`;
        const status = mastered ? 'Mastered' : completed ? 'Completed' : 'In progress';
        this.assessmentHud.setText(`${practice}   |   Variety: ${p.distinct}/${p.requiredDistinct}   |   Recent score: ${recentLabel}   |   ${status}`)
            .setColor(mastered ? '#a5ecc0' : '#a9c4d8');
    }
}
