import { bindViewport, textResolution } from '../utils/Viewport.js';
import { Campaign } from '../systems/Campaign.js';
import { createMatchingSession } from '../systems/MatchingSession.js';
import { createAssemblySession } from '../systems/AssemblySession.js';

const Phaser = window.Phaser;
const PALETTE = {
    locked: { fill: 0x202f40, stroke: 0x40546a, text: '#a0b1c2' },
    available: { fill: 0x294761, stroke: 0x739fd2, text: '#f4f7fb' },
    'in-progress': { fill: 0x31547a, stroke: 0x8ab8ed, text: '#f4f7fb' },
    completed: { fill: 0x285746, stroke: 0x75bda0, text: '#ecfff4' },
    mastered: { fill: 0x365b49, stroke: 0xe1c16f, text: '#fff1bf' }
};
const ROWS = [[10], [8, 9], [5, 6, 7], [1, 2, 3, 4]];
const STATUS = { locked: 'Locked', available: 'Available', 'in-progress': 'In progress', completed: 'Completed', mastered: 'Mastered' };

export default class PyramidScene extends Phaser.Scene {
    constructor() { super('PyramidScene'); }
    preload() {
        if (!this.cache.json.exists('vocabulary')) this.load.json('vocabulary', './data/vocabulary.json');
    }
    create() {
        this.cameras.main.setBackgroundColor('#182433');
        bindViewport(this);
        let campaign = this.registry.get('campaign');
        if (!campaign) {
            try {
                campaign = new Campaign();
                campaign.register(1, createMatchingSession(this.cache.json.get('vocabulary')));
                campaign.register(2, createAssemblySession(this.cache.json.get('vocabulary')));
                this.registry.set('campaign', campaign);
            } catch (error) {
                this.add.text(480, 270, `Could not load the campaign.\n${error.message}\nCheck the vocabulary file and reload.`, {
                    ...this.style(20), align: 'center', wordWrap: { width: 850 }
                }).setOrigin(0.5);
                console.error(error);
                return;
            }
        }
        this.campaign = campaign;
        const state = campaign.snapshot();
        this.add.text(480, 26, 'The Hit SlopstarŽ Study Pyramid', this.style(29)).setOrigin(0.5);
        this.add.text(480, 61, `${state.completedCount}/${state.total} levels completed    |    ${state.masteredCount}/${state.total} mastered`, this.style(18, '#b5cbe0')).setOrigin(0.5);
        this.add.text(480, 86, 'Complete each level to unlock the next. Select a level to study.', this.style(16, '#b5cbe0')).setOrigin(0.5);
        this.detail = this.add.text(480, 477, '', {
            ...this.style(16, '#d8e5ee'), align: 'center', wordWrap: { width: 900 }
        }).setOrigin(0.5);
        ROWS.forEach((row, rowIndex) => row.forEach((id, column) => {
            const x = 480 + (column - (row.length - 1) / 2) * 218;
            this.card(state.levels.find(l => l.id === id), x, 144 + rowIndex * 92);
        }));
        this.add.text(480, 522, state.warnings ? 'Local storage warning: progress may not survive a reload.' : `Development preview: ${state.implementedCount}/${state.total} levels playable · Levels 1–2 contain sample content.`,
            this.style(14, state.warnings ? '#f3d5a4' : '#a9c4d8')).setOrigin(0.5);
        const next = state.levels.find(l => l.unlocked && !l.completed);
        this.detail.setText(next ? next.ready ? `Next goal: Level ${next.id} — ${next.title}` : `Level ${next.id} unlocked; its minigames are not implemented yet.` : 'All currently required levels completed.');
    }
    style(size, color = '#f4f7fb') { return { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, color, resolution: textResolution(this.cameras.main.zoom) }; }
    card(level, x, y) {
        const p = PALETTE[level.status];
        const bg = this.add.rectangle(x, y, 204, 84, p.fill).setStrokeStyle(2, p.stroke);
        this.add.text(x, y - 25, `LEVEL ${level.id}`, this.style(13, p.text)).setOrigin(0.5);
        this.add.text(x, y - 5, level.short, this.style(19, p.text)).setOrigin(0.5);
        const status = !level.ready ? (level.unlocked ? 'Unlocked · to do' : 'Locked · to do')
            : level.status === 'in-progress' && level.coverage ? `In progress · ${level.coverage.done}/${level.coverage.total}` : STATUS[level.status];
        this.add.text(x, y + 15, status, this.style(14, p.text)).setOrigin(0.5);
        if (level.ready) {
            this.add.text(x, y + 32, '★'.repeat(level.stars) + '☆'.repeat(3 - level.stars), this.style(15, '#e9c777')).setOrigin(0.5);
        }
        // Even a locked card can be tapped for an explanation, but never launches.
        bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
            if (!level.unlocked) this.detail.setText(`Complete Level ${level.id - 1} before opening Level ${level.id}.`);
            else if (!level.ready) this.detail.setText(`Level ${level.id} — ${level.title}: unlocked, but not implemented yet.`);
            else if (this.campaign.canEnter(level.id)) this.scene.start(level.scene);
        });
    }
}
