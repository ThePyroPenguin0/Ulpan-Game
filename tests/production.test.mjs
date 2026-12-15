import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildProductionUnits, answerMatches } from '../src/mechanics/Production.js';
import { ProductionRun } from '../src/systems/ProductionRun.js';
import { createProductionSession } from '../src/systems/ProductionSession.js';
import { Campaign, LEVELS } from '../src/systems/Campaign.js';

const data = JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8'));
const memory = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key), map }; };
const sample = { schemaVersion: 1, items: [
    { id: 'noun', hebrew: 'מקום', meanings: ['Place'], partOfSpeech: 'noun', plural: 'מקומות' },
    { id: 'adjective', hebrew: 'מוכשר', meanings: ['Talented'], partOfSpeech: 'adjective', forms: { masculineSingular: 'מוכשר', feminineSingular: 'מוכשרת', masculinePlural: 'מוכשרים', femininePlural: 'מוכשרות' } },
    { id: 'no-forms', hebrew: 'שלום', meanings: ['Peace'], partOfSpeech: 'noun' }
] };

function answerCurrent(run) {
    assert.ok(run.unit);
    run.puzzle.answer = run.unit.target;
    return run.submit();
}
function complete(run) {
    for (let i = 0; !run.finished && i < 400; i++) {
        if (!run.puzzle || run.puzzle.result) assert.ok(run.nextQuestion());
        assert.equal(answerCurrent(run).correct, true);
    }
    assert.ok(run.finished);
}

test('Level 3 coverage is limited to curriculum entries and explicit transformations', () => {
    const units = buildProductionUnits(sample.items);
    assert.equal(units.filter(unit => unit.mechanic === 'recall').length, 3);
    assert.ok(units.some(unit => unit.id === 'plural:noun' && unit.target === 'מקומות'));
    assert.ok(units.some(unit => unit.id === 'form:feminineSingular:adjective' && unit.target === 'מוכשרת'));
    assert.ok(units.some(unit => unit.id === 'form:masculinePlural:adjective' && unit.target === 'מוכשרים'));
    assert.equal(units.some(unit => unit.id === 'plural:no-forms'), false);
    assert.equal(units.some(unit => unit.id === 'form:feminineSingular:adjective' && unit.target === 'מוכשר'), false);
});

test('all current curriculum entries are covered, with plural and adjective forms sourced from data', () => {
    const units = buildProductionUnits(data.items);
    assert.equal(units.filter(unit => unit.mechanic === 'recall').length, data.items.length);
    assert.ok(units.some(unit => unit.id === 'plural:noun_9d66d6c709f3' && unit.target === 'מטרות'));
    assert.ok(units.some(unit => unit.id === 'form:feminineSingular:adjective_a0b49aea193b' && unit.target === 'צעירה'));
    assert.ok(units.every(unit => unit.target && unit.accepted.includes(unit.target)));
});

test('answers normalize niqqud and spacing, but do not invent alternate spellings', () => {
    assert.equal(answerMatches('  מָקוֹם  ', ['מקום']), true);
    assert.equal(answerMatches('מקומות', ['מקום']), false);
    const item = { id: 'alt', hebrew: 'מקום', meanings: ['Place'], acceptedHebrew: ['אתר'] };
    const units = buildProductionUnits([item]);
    assert.deepEqual(units[0].accepted, ['מקום', 'אתר']);
});

test('wrong answers earn no points or coverage; correct answers complete their unit once', () => {
    const run = new ProductionRun(buildProductionUnits(sample.items), { random: () => 0.51 });
    assert.ok(run.nextQuestion());
    run.puzzle.answer = 'שגיאה';
    assert.deepEqual(run.submit(), { correct: false, points: 0 });
    assert.equal(run.score.score, 0);
    assert.equal(run.selector.completedCount, 0);
    assert.equal(run.submit(), null);
    assert.ok(run.nextQuestion());
    assert.equal(answerCurrent(run).correct, true);
    assert.equal(run.selector.completedCount, 1);
});

test('Level 3 completion and adaptive weights persist through replay and reload', () => {
    const storage = memory();
    let session = createProductionSession(sample, storage);
    let run = session.start();
    complete(run);
    assert.equal(run.records.bestStars, 3);
    session.save();
    session = createProductionSession(sample, storage);
    assert.ok(session.start().finished);
    const replay = session.start().replay();
    assert.equal(replay.selector.completedCount, 0);
    assert.deepEqual(replay.selector.exportWeights(), run.selector.exportWeights());
    complete(replay);
    assert.equal(replay.records.completedRuns, 2);
});

test('saved in-progress production question restores its typed answer', () => {
    const storage = memory();
    let session = createProductionSession(sample, storage);
    const run = session.start();
    run.nextQuestion(); run.append('א'); run.append('ב'); session.save();
    session = createProductionSession(sample, storage);
    assert.equal(session.start().puzzle.answer, 'אב');
});

test('debug unlock permits all implemented scenes while preserving normal progression state', () => {
    const campaign = new Campaign(LEVELS, { debugUnlock: true });
    for (const level of LEVELS.filter(level => level.scene)) campaign.register(level.id, { summary: () => ({ started: false, completed: false, mastered: false, stars: 0 }) });
    assert.deepEqual(campaign.snapshot().levels.filter(level => level.canEnter).map(level => level.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(campaign.snapshot().levels.find(level => level.id === 3).progressionUnlocked, false);
    assert.equal(campaign.snapshot().levels.find(level => level.id === 5).canEnter, true);
});
