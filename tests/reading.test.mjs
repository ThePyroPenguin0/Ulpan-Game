import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildReadingUnits } from '../src/mechanics/Reading.js';
import { AdvancedBinyanRun } from '../src/systems/AdvancedBinyanRun.js';
import { createReadingSession } from '../src/systems/ReadingSession.js';
import { Campaign, LEVELS } from '../src/systems/Campaign.js';
import { getLocale } from '../src/i18n/index.js';

const vocabulary = JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8'));
const passageData = JSON.parse(readFileSync(new URL('../data/reading-passages.json', import.meta.url), 'utf8'));
const units = buildReadingUnits(passageData, vocabulary);
const memory = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) }; };

test('Level 10 has new passages, curriculum references, and single evidence-backed answers', () => {
    assert.equal(passageData.passages.length, 3);
    assert.equal(units.length, 12);
    assert.equal(new Set(units.map(unit => unit.id)).size, units.length);
    for (const unit of units) {
        assert.equal(unit.kind, 'choice');
        assert.ok(unit.data.evidence.length);
        assert.ok(unit.data.evidence.every(quote => unit.data.passage.text.includes(quote)));
        assert.equal(unit.choices.filter(choice => choice.id === unit.expected).length, 1);
        assert.ok(unit.data.passageItems.length);
    }
    assert.throws(() => buildReadingUnits({ ...passageData, passages: [{ ...passageData.passages[0], questions: [{ ...passageData.passages[0].questions[0], evidence: 'not in passage' }] }] }, vocabulary), /passage-supported evidence/);
});

test('wrong reading answers earn no points or coverage; all passage questions are required', () => {
    const run = new AdvancedBinyanRun(units, { random: () => 0.47 });
    run.nextQuestion();
    const wrong = run.puzzle.choices.find(id => id !== run.puzzle.expectedChoice);
    assert.equal(run.choose(wrong), true);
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
});

test('Level 10 progress saves independently and restores its active passage question', () => {
    const storage = memory();
    let session = createReadingSession(units, storage);
    const run = session.start(); run.nextQuestion(); session.save();
    const questionId = run.puzzle.unitId;
    session = createReadingSession(units, storage);
    assert.equal(session.start().puzzle.unitId, questionId);
    assert.equal(session.store.key.includes('level10'), true);
});

test('Level 10 joins normal progression and debug play, without making writing a campaign requirement', () => {
    assert.equal(LEVELS.find(level => level.id === 10).scene, 'ReadingScene');
    const debug = new Campaign(LEVELS, { debugUnlock: true });
    for (const id of [8, 9, 10]) debug.register(id, { summary: () => ({ started: false, completed: false, mastered: false, stars: 0 }) });
    assert.equal(debug.canEnter(10), true);
    for (const code of ['en', 'de', 'ru', 'es', 'tr']) {
        const ui = getLocale({ get: () => code, set() {} }).ui;
        assert.ok(ui.readingTitle); assert.ok(ui.writingOpen); assert.ok(ui.writingHint);
        assert.equal(ui.writingChecklist.length, 6); assert.ok(ui.writingModel);
    }
    assert.ok(getLocale({ get: () => 'en', set() {} }).ui.writingHint.includes('not graded'));
});

test('Level 10 is independent of the grammar branch', () => {
    const campaign = new Campaign();
    const completion = new Map(Array.from({ length: 10 }, (_, index) => [index + 1, false]));
    for (let id = 1; id <= 10; id++) campaign.register(id, { summary: () => ({ started: false, completed: completion.get(id), mastered: false, stars: 0 }) });
    assert.equal(campaign.canEnter(10), true);
    assert.equal(campaign.canEnter(9), false);
    completion.set(8, true);
    assert.equal(campaign.canEnter(9), true);
});
