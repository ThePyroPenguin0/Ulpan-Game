import { validateVocabulary } from '../systems/Content.js';
import { MatchingRun } from '../systems/MatchingRun.js';
import { SaveStore, contentSignature } from '../systems/SaveStore.js';

const Phaser = window.Phaser;
const COLOR = { tile: 0x294761, selected: 0x386dc0, done: 0x246048, border: 0x46647a };

export default class MatchingScene extends Phaser.Scene {
    constructor() { super('MatchingScene'); }
    preload() { this.load.json('vocabulary', './data/vocabulary.json'); }

    create() {
        this.cameras.main.setBackgroundColor('#182433');
        let items;
        try { items = validateVocabulary(this.cache.json.get('vocabulary')); }
        catch (error) {
            this.add.text(480, 270, `Could not load vocabulary.\n${error.message}`, {
                fontFamily: 'Arial', fontSize: '20px', align: 'center', color: '#ffffff',
                wordWrap: { width: 850 }
            }).setOrigin(0.5);
            console.error(error);
            return;
        }
        this.items = items;
        this.store = new SaveStore('level1', contentSignature(items));
        const loaded = this.store.load(state => MatchingRun.fromState(items, state));
        this.run = loaded.value ?? new MatchingRun(items);
        if (loaded.warning) console.warn(loaded.warning, loaded.error);
        this.tiles = [];
        this.add.text(480, 25, 'LEVEL 1  /  VOCABULARY MATCHING', this.style(26)).setOrigin(0.5);
        this.hud = this.add.text(480, 63, '', this.style(19)).setOrigin(0.5);
        this.progress = this.add.text(480, 92, '', this.style(18, '#a9c4d8')).setOrigin(0.5);
        this.add.text(240, 122, 'English', this.style(18)).setOrigin(0.5);
        this.add.text(720, 122, 'Hebrew', this.style(18)).setOrigin(0.5);
        this.feedback = this.add.text(480, 456, '', {
            ...this.style(19), align: 'center', wordWrap: { width: 880 }
        }).setOrigin(0.5);
        this.nextButton = this.makeButton(480, 499, 250, 36, 'Next board', () => {
            if (!this.run.board?.completed) return;
            if (this.run.finished) this.run = this.run.replay();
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
            this.saveStatus.setText('Saved progress restored.');
        }
    }

    persist() {
        const ok = this.store.save(this.run.exportState());
        this.saveStatus.setText(ok ? 'Progress saved locally.' : this.store.blocked ? 'Save unreadable or unavailable — not overwriting it.' : 'Unable to save progress. Check browser storage.');
        this.saveStatus.setColor(ok ? '#a9c4d8' : '#f3d5a4');
    }

    style(size, color = '#f4f7fb') {
        return { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, color };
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
        const label = this.add.text(x, y, side === 'hebrew' ? item.hebrew : item.meanings[0], {
            ...this.style(25), rtl: side === 'hebrew', align: 'center'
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
            this.feedback.setText(`Vocabulary pool complete! ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}   |   Best streak: ${this.run.score.bestStreak}`)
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
    }
}
