import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildContextUnits } from '../src/mechanics/Contextual.js';
import { ContextualRun } from '../src/systems/ContextualRun.js';
import { createContextualSession } from '../src/systems/ContextualSession.js';
import { Campaign, LEVELS } from '../src/systems/Campaign.js';

const vocabulary = JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8'));
const prompts = JSON.parse(readFileSync(new URL('../data/contextual-prompts.json', import.meta.url), 'utf8'));
const memory = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key), map }; };
function answerCurrent(run) { run.puzzle.answer = run.unit.target; return run.submit(); }
function complete(run) {
    for (let i = 0; !run.finished && i < 300; i++) {
        if (!run.puzzle || run.puzzle.result) assert.ok(run.nextQuestion());
        assert.equal(answerCurrent(run).correct, true);
    }
    assert.ok(run.finished);
}

test('context prompt set references curriculum words and resolves explicit forms', () => {
    const units = buildContextUnits(prompts, vocabulary.items);
    assert.equal(units.length, prompts.items.length);
    assert.equal(new Set(units.map(unit => unit.id)).size, units.length);
    assert.ok(units.some(unit => unit.id === 'opportunity_plural' && unit.target === 'הזדמנויות'));
    assert.ok(units.some(unit => unit.id === 'clear_agreement' && unit.target === 'ברורה'));
    assert.ok(units.some(unit => unit.id === 'difficult_agreement' && unit.target === 'קשות'));
    assert.ok(units.every(unit => unit.accepted.includes(unit.target) && (unit.sentence.match(/____/gu) ?? []).length === 1));
});

test('invalid, ambiguous-slot, or non-curriculum prompts are rejected', () => {
    assert.throws(() => buildContextUnits({ schemaVersion: 1, items: [{ ...prompts.items[0], itemId: 'missing' }] }, vocabulary.items), /Unknown vocabulary/);
    assert.throws(() => buildContextUnits({ schemaVersion: 1, items: [{ ...prompts.items[0], sentence: 'No blank' }] }, vocabulary.items), /exactly one blank/);
    assert.throws(() => buildContextUnits({ schemaVersion: 1, items: [{ ...prompts.items[0], answer: 'plural', itemId: 'noun_4490d6fcf6b0' }] }, vocabulary.items), /does not resolve/);
});

test('wrong contextual answer earns no points or coverage; correction completes the unit', () => {
    const run = new ContextualRun(buildContextUnits(prompts, vocabulary.items), { random: () => 0.4 });
    run.nextQuestion(); run.puzzle.answer = 'שגיאה';
    assert.deepEqual(run.submit(), { correct: false, points: 0 });
    assert.equal(run.selector.completedCount, 0);
    assert.equal(run.score.score, 0);
    run.nextQuestion();
    assert.equal(answerCurrent(run).correct, true);
    assert.equal(run.selector.completedCount, 1);
});

test('all contextual and agreement units complete, score, save, and replay independently', () => {
    const storage = memory();
    let session = createContextualSession(vocabulary, prompts, storage);
    let run = session.start();
    complete(run);
    assert.equal(run.selector.completedCount, prompts.items.length);
    assert.equal(run.records.bestStars, 3);
    session.save();
    session = createContextualSession(vocabulary, prompts, storage);
    assert.ok(session.start().finished);
    const replay = session.start().replay();
    assert.equal(replay.selector.completedCount, 0);
    assert.deepEqual(replay.selector.exportWeights(), run.selector.exportWeights());
});

test('partial answer is restored after reload', () => {
    const storage = memory();
    let session = createContextualSession(vocabulary, prompts, storage);
    session.start().nextQuestion(); session.start().append('א'); session.save();
    session = createContextualSession(vocabulary, prompts, storage);
    assert.equal(session.start().puzzle.answer, 'א');
});

test('vocabulary levels progress sequentially while Level 5 is independent', () => {
    const normal = new Campaign();
    const debug = new Campaign(LEVELS, { debugUnlock: true });
    const progress = new Map(LEVELS.map(level => [level.id, { started: false, completed: false, mastered: false, stars: 0 }]));
    for (const level of LEVELS.filter(level => level.scene)) normal.register(level.id, { summary: () => progress.get(level.id) });
    for (const campaign of [normal, debug]) {
        if (campaign !== normal) for (const level of LEVELS.filter(level => level.scene)) campaign.register(level.id, { summary: () => ({ started: false, completed: false, mastered: false, stars: 0 }) });
    }
    assert.equal(normal.canEnter(4), false);
    for (const id of [1, 2, 3]) progress.get(id).completed = true;
    assert.equal(normal.canEnter(4), true);
    assert.equal(debug.canEnter(4), true);
    assert.equal(normal.canEnter(5), true);
    assert.equal(normal.canEnter(6), false);
    progress.get(4).completed = true;
    assert.equal(normal.canEnter(5), true);
    progress.get(5).completed = true;
    assert.equal(normal.canEnter(6), true);
    assert.deepEqual(debug.snapshot().levels.filter(level => level.canEnter).map(level => level.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});
