import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGrammarUnits, GRAMMAR_MECHANICS } from '../src/mechanics/GrammarLevels.js';
import { AdvancedBinyanRun } from '../src/systems/AdvancedBinyanRun.js';
import { createGrammarSession } from '../src/systems/GrammarSession.js';
import { Campaign, LEVELS } from '../src/systems/Campaign.js';
import { getLocale } from '../src/i18n/index.js';

const vocabulary = JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8'));
const memory = () => { const map = new Map(); return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) }; };

for (const levelId of [8, 9]) {
    test(`Level ${levelId} has validated curriculum references and the approved grammar mix`, () => {
        const units = buildGrammarUnits(vocabulary, levelId);
        assert.ok(units.length >= 12);
        assert.deepEqual(new Set(units.map(unit => unit.mechanic)), new Set(GRAMMAR_MECHANICS[levelId]));
        assert.equal(new Set(units.map(unit => unit.id)).size, units.length);
        for (const unit of units) {
            assert.equal(unit.kind, 'choice');
            assert.ok(unit.choices.some(choice => choice.id === unit.expected));
            assert.ok(unit.data.items.every(item => vocabulary.items.some(source => source.id === item.id)));
            assert.ok(unit.explanation);
        }
    });

    test(`Level ${levelId} has positive-only score, full coverage, replay, and save restoration`, () => {
        const units = buildGrammarUnits(vocabulary, levelId);
        const run = new AdvancedBinyanRun(units, { random: () => 0.39 });
        assert.equal(run.nextQuestion(), true);
        assert.equal(run.choose(run.puzzle.choices.find(id => id !== run.puzzle.expectedChoice)), true);
        assert.equal(run.score.score, 0);
        assert.equal(run.selector.completedCount, 0);
        let guard = 0;
        while (!run.finished && guard++ < 100) {
            if (!run.puzzle || run.puzzle.result) assert.equal(run.nextQuestion(), true);
            assert.equal(run.choose(run.puzzle.expectedChoice), true);
        }
        assert.ok(run.finished);
        assert.equal(run.selector.completedCount, units.length);
        assert.equal(run.records.completedRuns, 1);
        assert.equal(run.replay().selector.completedCount, 0);
        const storage = memory();
        let session = createGrammarSession(levelId, units, storage);
        const partial = session.start(); partial.nextQuestion(); session.save();
        session = createGrammarSession(levelId, units, storage);
        assert.equal(session.start().puzzle.unitId, partial.puzzle.unitId);
    });
}

test('Levels 8 and 9 are registered and directly playable in debug mode', () => {
    assert.equal(LEVELS.find(level => level.id === 8).scene, 'SentenceEngineeringScene');
    assert.equal(LEVELS.find(level => level.id === 9).scene, 'ConnectingIdeasScene');
    const campaign = new Campaign(LEVELS, { debugUnlock: true });
    for (const id of [8, 9]) campaign.register(id, { summary: () => ({ completed: false, mastered: false, started: false, stars: 0 }) });
    assert.equal(campaign.canEnter(8), true); assert.equal(campaign.canEnter(9), true);
});

test('grammar level titles and mechanic labels are localized in all five supported languages', () => {
    for (const code of ['en', 'de', 'ru', 'es', 'tr']) {
        const ui = getLocale({ get: () => code, set() {} }).ui;
        for (const id of [8, 9]) { assert.ok(ui[`grammarTitle${id}`]); assert.ok(ui.levels[id].title); assert.ok(ui.levels[id].short); }
        for (const labels of Object.values(GRAMMAR_MECHANICS)) for (const mechanic of labels) assert.ok(ui.grammarMechanics[mechanic]);
    }
});
