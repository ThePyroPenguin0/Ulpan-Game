import { LANGUAGES } from '../systems/Language.js';
import { getLocale, selectLanguage } from '../i18n/index.js';
import { bindViewport, fitText, textResolution } from '../utils/Viewport.js';
import { Campaign } from '../systems/Campaign.js';
import { createMatchingSession } from '../systems/MatchingSession.js';
import { createAssemblySession } from '../systems/AssemblySession.js';
import { createProductionSession } from '../systems/ProductionSession.js';
import { createContextualSession } from '../systems/ContextualSession.js';
import { createPielSession } from '../systems/PielSession.js';
import { buildPualUnits, buildLevel7BinyanUnits } from '../mechanics/AdvancedBinyanim.js';
import { createAdvancedBinyanSession } from '../systems/AdvancedBinyanSession.js';
import { buildGrammarUnits } from '../mechanics/GrammarLevels.js';
import { createGrammarSession } from '../systems/GrammarSession.js';
import { buildReadingUnits } from '../mechanics/Reading.js';
import { createReadingSession } from '../systems/ReadingSession.js';

const Phaser = window.Phaser;

const PALETTE = {
    locked: {
        fill: 0x202f40,
        stroke: 0x40546a,
        text: '#a0b1c2'
    },
    available: {
        fill: 0x294761,
        stroke: 0x739fd2,
        text: '#f4f7fb'
    },
    'in-progress': {
        fill: 0x31547a,
        stroke: 0x8ab8ed,
        text: '#f4f7fb'
    },
    completed: {
        fill: 0x285746,
        stroke: 0x75bda0,
        text: '#ecfff4'
    },
    mastered: {
        fill: 0x365b49,
        stroke: 0xe1c16f,
        text: '#fff1bf'
    }
};

const ROWS = [
    [10],
    [8, 9],
    [5, 6, 7],
    [1, 2, 3, 4]
];

export default class PyramidScene extends Phaser.Scene {

    constructor() {
        super('PyramidScene');
    }

    preload() {

        if (!this.cache.json.exists('vocabulary')) {
            this.load.json(
                'vocabulary',
                './data/vocabulary.json'
            );
        }

        if (!this.cache.json.exists('contextual-prompts')) {
            this.load.json('contextual-prompts', './data/contextual-prompts.json');
        }
        if (!this.cache.json.exists('piel-forms')) {
            this.load.json('piel-forms', './data/piel-forms.json');
        }
        if (!this.cache.json.exists('reading-passages')) {
            this.load.json('reading-passages', './data/reading-passages.json');
        }

    }

    create() {

        this.cameras.main.setBackgroundColor('#182433');

        bindViewport(this);
        this.labels = [];
        this.refreshLanguage();

        let campaign = this.registry.get('campaign');

        if (!campaign) {

            try {

                campaign = new Campaign(undefined, { debugUnlock: new URLSearchParams(window.location.search).get('debug') === '1' });

                campaign.register(
                    1,
                    createMatchingSession(
                        this.cache.json.get('vocabulary')
                    )
                );

                campaign.register(
                    2,
                    createAssemblySession(
                        this.cache.json.get('vocabulary')
                    )
                );

                campaign.register(
                    3,
                    createProductionSession(
                        this.cache.json.get('vocabulary')
                    )
                );

                campaign.register(
                    4,
                    createContextualSession(
                        this.cache.json.get('vocabulary'),
                        this.cache.json.get('contextual-prompts')
                    )
                );

                campaign.register(5, createPielSession(
                    this.cache.json.get('vocabulary'),
                    this.cache.json.get('piel-forms')
                ));

                const vocabulary=this.cache.json.get('vocabulary');
                campaign.register(6,createAdvancedBinyanSession(6,buildPualUnits(vocabulary)));
                campaign.register(7,createAdvancedBinyanSession(7,buildLevel7BinyanUnits(
                    vocabulary, this.cache.json.get('piel-forms')
                )));

                campaign.register(8, createGrammarSession(8, buildGrammarUnits(vocabulary, 8)));
                campaign.register(9, createGrammarSession(9, buildGrammarUnits(vocabulary, 9)));
                campaign.register(10, createReadingSession(buildReadingUnits(
                    this.cache.json.get('reading-passages'), vocabulary
                )));

                this.registry.set('campaign', campaign);

            } catch (error) {

                this.add.text(
                    480,
                    270,
                    this.locale.ui.loadError,
                    {
                        ...this.style(20),
                        align: 'center',
                        wordWrap: { width: 850 }
                    }
                ).setOrigin(0.5);

                console.error(error);

                return;

            }

        }

        this.campaign = campaign;

        this.languageMenu = null;
        const state = campaign.snapshot();

        this.label(480, 26, 29, ui => ui.pyramid);
        this.label(480, 61, 18, ui => ui.progress(state.completedCount, state.masteredCount, state.total), '#b5cbe0');
        this.label(480, 86, 16, ui => ui.instructions, '#b5cbe0');
        this.detail = this.add.text(480, 473, '', this.style(16, '#d8e5ee')).setOrigin(0.5);

        // Construct the pyramid

        ROWS.forEach((row, rowIndex) => {

            row.forEach((id, column) => {

                const x =
                    480 +
                    (column - (row.length - 1) / 2) * 218;

                this.card(
                    state.levels.find(l => l.id === id),
                    x,
                    144 + rowIndex * 92
                );

            });

        });

        // Language selection button

        this.drawLanguages();

        this.label(480, 531, 14, ui => state.warnings
            ? ui.storageWarning
            : `${ui.footer(state.implementedCount, state.total, this.cache.json.get('vocabulary').items.length)}${campaign.debugUnlock ? `  |  ${ui.debugActive}` : ''}`,
            state.warnings ? '#f3d5a4' : '#a9c4d8');

        const next = state.levels.find(level => level.unlocked && !level.completed);
        const { ui } = this.locale;
        fitText(this.detail, next
            ? (next.ready ? ui.goal : ui.upcoming)(next.id, ui.levels[next.id].title)
            : ui.allDone);
    }

    // Reuse the existing text objects and input handlers when a language changes.
    label(x, y, size, translate, color, maxWidth = 920) {
        const label = this.add.text(x, y, '', this.style(size, color)).setOrigin(0.5);
        const refresh = () => fitText(label, translate(this.locale.ui), maxWidth);
        this.labels.push(refresh);
        refresh();
        return label;
    }

    refreshLanguage() {
        this.locale = getLocale(this.registry);
        document.documentElement.lang = this.locale.code;
        document.title = this.locale.ui.title;
        for (const refresh of this.labels) refresh();
    }

    // --------------------------------------------------
    // LANGUAGE SELECTION BUTTON
    // --------------------------------------------------

    drawLanguages() {

        const bg = this.add.rectangle(
            480,
            504,
            340,
            30,
            0x386dc0
        ).setStrokeStyle(1, 0x739fd2);

        this.languageButton = this.label(480, 504, 17,
            ui => `${ui.language(this.locale.name)}  ▾`, undefined, 326);

        bg.setInteractive({
            useHandCursor: true
        }).on('pointerdown', () => {

            this.openLanguageMenu();

        });

    }

    // --------------------------------------------------
    // LANGUAGE SELECTION MENU
    // --------------------------------------------------

    openLanguageMenu() {

        // Prevent duplicate menus

        if (this.languageMenu) {
            return;
        }

        const objects = this.languageMenu = [];

        // Register menu objects for later removal

        const add = object => {

            object.setDepth(100);

            objects.push(object);

            return object;

        };

        // Create a menu text object

        const label = (x, y, text, size, color) => add(fitText(
            this.add.text(x, y, '', this.style(size, color)).setOrigin(0.5), text, 390
        ));

        // Darken the background and intercept input

        add(
            this.add.rectangle(
                480,
                270,
                960,
                540,
                0x09111b,
                0.8
            )
        ).setInteractive();

        // Main menu panel

        add(
            this.add.rectangle(
                480,
                270,
                410,
                408,
                0x182433
            ).setStrokeStyle(2, 0x739fd2)
        ).setInteractive();

        const { code: active, ui } = this.locale;
        label(480, 99, ui.choose, 24);
        label(480, 126, ui.target, 15, '#b5cbe0');

        // Generate language buttons

        LANGUAGES.forEach((lang, index) => {

            const y = 166 + index * 47;

            const selected = lang.code === active;

            const bg = add(

                this.add.rectangle(
                    480,
                    y,
                    342,
                    40,
                    selected
                        ? 0x386dc0
                        : 0x294761
                ).setStrokeStyle(
                    selected ? 2 : 1,
                    selected ? 0xe1c16f : 0x739fd2
                )

            );

            label(
                480,
                y,
                lang.name + (selected ? '  ✓' : ''),
                22
            );

            bg.setInteractive({
                useHandCursor: true
            }).on('pointerdown', () => {

                const saved = selectLanguage(this.registry, lang.code);
                this.closeLanguageMenu();
                this.refreshLanguage();

                const { ui, name } = this.locale;
                fitText(this.detail, `${ui.language(name)}.${saved ? '' : ' ' + ui.unsaved}`);

            });

        });

        // Cancel button

        const close = add(

            this.add.rectangle(
                480,
                422,
                170,
                36,
                0x202f40
            ).setStrokeStyle(1, 0x739fd2)

        );

        label(
            480,
            422,
            ui.cancel,
            18
        );

        close.setInteractive({
            useHandCursor: true
        }).on('pointerdown', () => {

            this.closeLanguageMenu();

        });

    }

    // --------------------------------------------------
    // CLOSE LANGUAGE MENU
    // --------------------------------------------------

    closeLanguageMenu() {

        if (!this.languageMenu) {
            return;
        }

        for (const object of this.languageMenu) {

            object.destroy();

        }

        this.languageMenu = null;

    }

    // --------------------------------------------------
    // SHARED TEXT STYLE
    // --------------------------------------------------

    style(size, color = '#f4f7fb') {

        return {
            fontFamily: 'Arial, sans-serif',
            fontSize: `${size}px`,
            color,
            resolution: textResolution(
                this.cameras.main.zoom
            )
        };

    }

    // --------------------------------------------------
    // PYRAMID LEVEL CARD
    // --------------------------------------------------

    card(level, x, y) {

        const p = PALETTE[level.status];

        // Card background

        const bg = this.add.rectangle(
            x,
            y,
            204,
            84,
            p.fill
        ).setStrokeStyle(2, p.stroke);

        this.label(x, y - 25, 13, ui => ui.level(level.id).toLocaleUpperCase(this.locale.code), p.text, 192);
        this.label(x, y - 5, 19, ui => ui.levels[level.id].short, p.text, 192);
        this.label(x, y + 15, 14, ui => {
            if (!level.ready) return level.unlocked ? ui.status.unlocked : ui.status.soon;
            const status = ui.status[level.status];
            return level.status === 'in-progress' && level.coverage
                ? `${status} · ${level.coverage.done}/${level.coverage.total}`
                : status;
        }, p.text, 192);

        // Historical star rating

        if (level.ready) {

            this.add.text(
                x,
                y + 32,
                '★'.repeat(level.stars) +
                '☆'.repeat(3 - level.stars),
                this.style(15, '#e9c777')
            ).setOrigin(0.5);

        }

        // Level selection

        bg.setInteractive({
            useHandCursor: true
        }).on('pointerdown', () => {

            // Prevent interaction behind the language menu

            if (this.languageMenu) {
                return;
            }

            const { ui } = this.locale;
            if (!level.unlocked) {
                fitText(this.detail, ui.prerequisite(level.id, level.blockingLevelId));
            } else if (!level.ready) {
                fitText(this.detail, ui.upcoming(level.id, ui.levels[level.id].title));
            } else if (this.campaign.canEnter(level.id)) {

                this.scene.start(level.scene);

            }

        });

    }

}
