import { bindViewport, fitText, textResolution } from '../utils/Viewport.js';
import { getLocale } from '../i18n/index.js';
import { createLevelHud, completionMessage } from './LevelHud.js';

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
        this.locale = getLocale(this.registry);
        const { ui, name } = this.locale;
        this.makeButton(75, 22, 130, 32, ui.back, () => this.scene.start('PyramidScene'));
        this.tiles = [];
        fitText(this.add.text(480, 20, '', this.style(26)).setOrigin(0.5), ui.matching, 650);
        this.hud = createLevelHud(this);
        this.add.text(240, 122, name, this.style(18)).setOrigin(0.5);
        this.add.text(720, 122, ui.hebrew, this.style(18)).setOrigin(0.5);
        this.feedback = this.add.text(480, 456, '', {
            ...this.style(19), align: 'center', wordWrap: { width: 880 }
        }).setOrigin(0.5);
        this.nextButton = this.makeButton(480, 499, 250, 36, ui.nextBoard, () => {
            if (!this.run.board?.completed) return;
            if (this.run.finished) this.run = this.session.replace(this.run.replay());
            if (this.run.nextBoard()) { this.renderBoard(); this.persist(); }
            else {
                this.feedback.setText(ui.noBoard);
            }
        });
        if (!this.run.board) {
            this.run.nextBoard();
            this.renderBoard();
            this.persist();
        } else {
            this.renderBoard();
            this.hud.showSaveStatus(this.session);
        }
    }

    persist() {
        this.session.save();
        this.hud.showSaveStatus(this.session);
    }

    style(size, color = '#f4f7fb') {
        return { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, color, resolution: textResolution(this.cameras.main.zoom) };
    }

    makeButton(x, y, w, h, text, callback) {
        const bg = this.add.rectangle(x, y, w, h, COLOR.selected).setStrokeStyle(1, COLOR.border);
        const label = fitText(this.add.text(x, y, '', this.style(19)).setOrigin(0.5), text, w - 8);
        bg.setInteractive({ useHandCursor: true }).on('pointerdown', callback);
        return { bg, label };
    }
    setNext(visible, label = this.locale.ui.nextBoard) {
        this.nextButton.bg.setVisible(visible);
        fitText(this.nextButton.label.setVisible(visible), label, 242);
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
            this.feedback.setText(this.locale.ui.noBoard);
            this.updateHud();
            return;
        }
        this.feedback.setText(this.locale.ui.match).setColor('#d8e5ee');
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
        const label = this.add.text(x, y, side === 'hebrew' ? `\u2067${item.hebrew}\u2069` : this.locale.meanings(item)[0], {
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
            this.feedback.setText(this.locale.ui.matched(result.points)).setColor('#a5ecc0');
        } else {
            hebrew.bg.setFillStyle(COLOR.tile);
            english.bg.setFillStyle(COLOR.tile);
            this.feedback.setText(this.locale.ui.retry(this.locale.meanings(result.item).join(' / ')))
                .setColor('#f3d5a4');
        }
        this.selected = { hebrew: null, english: null };
        this.updateHud();
        if (this.run.board.completed) this.showBoardResult();
        this.persist();
    }
    showBoardResult() {
        const { ui } = this.locale;
        const final = this.run.finished;
        this.feedback.setText(final ? completionMessage(this.run, ui) : ui.cleared).setColor('#a5ecc0');
        this.setNext(true, final ? ui.replay : ui.nextBoard);
    }
    updateHud() {
        this.hud.update(this.run, `${this.locale.ui.board} ${this.run.boardIndex + 1}`);
    }
}
