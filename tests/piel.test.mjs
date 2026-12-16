import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPielUnits, answerMatches, PIEL_FORMS, makePielChoices, validPielChoices, formatPielForm, legacyPielUnits } from '../src/mechanics/Piel.js';
import { PielRun } from '../src/systems/PielRun.js';
import { createPielSession } from '../src/systems/PielSession.js';
import { SaveStore } from '../src/systems/SaveStore.js';
import { Campaign, LEVELS } from '../src/systems/Campaign.js';
import { getLocale } from '../src/i18n/index.js';

const vocabulary = JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8'));
const forms = JSON.parse(readFileSync(new URL('../data/piel-forms.json', import.meta.url), 'utf8'));
const units = buildPielUnits(vocabulary, forms);
const memory = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key), map }; };

test('the Pi’el question bank supplies all 28 slots and validates the curriculum', () => {
    assert.equal(forms.forms.length, 9);
    assert.equal(Object.keys(PIEL_FORMS).length, 28);
    assert.equal(units.length, 504);
    for (const key of Object.keys(PIEL_FORMS)) {
        assert.equal(units.filter(u => u.classification === key && u.kind === 'identify').length, 9);
        assert.equal(units.filter(u => u.classification === key && u.kind === 'construct').length, 9);
    }
    assert.ok(units.every(u => u.target && u.accepted.includes(u.target)));
    assert.throws(() => buildPielUnits(vocabulary, { ...forms, forms: forms.forms.slice(1) }), /cover every Pi'el infinitive/);
    const broken = structuredClone(forms);
    delete broken.forms[0].paradigm.presentFs;
    assert.throws(() => buildPielUnits(vocabulary, broken), /Invalid Pi'el forms/);
});

test('answer matching ignores niqqud and spacing while preserving consonants', () => {
    assert.equal(answerMatches('  וִיתַרְנוּ ', ['ויתרנו']), true);
    assert.equal(answerMatches('יתרנו', ['ויתרנו']), false);
});

test('recognition choices never offer another reading of the displayed spelling', () => {
    for (const unit of units.filter(u => u.kind === 'identify')) {
        const { expected, keys } = makePielChoices(unit, () => 0.42);
        assert.equal(expected, unit.classification);
        assert.ok(validPielChoices(unit, keys, expected));
        assert.equal(new Set(keys.map(key => unit.spellings[key])).size, 4);
        if (['futureYou', 'futureShe'].includes(expected)) {
            assert.equal(keys.filter(key => ['futureYou', 'futureShe'].includes(key)).length, 1);
        }
        if (['pastYouMs', 'pastYouFs'].includes(expected)) {
            assert.equal(keys.filter(key => ['pastYouMs', 'pastYouFs'].includes(key)).length, 1);
        }
    }
});

test('incorrect answers do not score or complete coverage and recognition comes first', () => {
    const run = new PielRun(units, { random: () => 0.42 });
    assert.ok(run.nextQuestion());
    assert.equal(run.unit.kind, 'identify');
    run.choose(run.puzzle.choiceKeys.find(key => key !== run.puzzle.expectedClassification));
    assert.equal(run.score.score, 0);
    assert.equal(run.selector.completedCount, 0);
    assert.ok(run.nextQuestion());
    assert.equal(run.unit.kind, 'identify');
});

test('a perfect run covers each slot once per stage in 56 questions, using all nine verbs', () => {
    const run = new PielRun(units, { random: () => 0.43 });
    const seen = new Map(), verbs = new Map(), choices = new Map();
    let guard = 0, constructing = false;
    while (!run.finished && guard++ < 1500) {
        if (!run.puzzle || run.puzzle.result) assert.ok(run.nextQuestion());
        const unit = run.unit;
        if (unit.kind === 'construct') constructing = true;
        else assert.equal(constructing, false);
        const key = unit.kind + ':' + unit.classification;
        seen.set(key, (seen.get(key) ?? 0) + 1);
        const verbKey = unit.kind + ':' + unit.itemId;
        verbs.set(verbKey, (verbs.get(verbKey) ?? 0) + 1);
        if (unit.kind === 'identify') choices.set(unit.classification, unit.itemId);
        else assert.notEqual(choices.get(unit.classification), unit.itemId);
        if (unit.kind === 'identify') run.choose(run.puzzle.expectedClassification);
        else { run.puzzle.answer = unit.target; run.submit(); }
    }
    assert.ok(run.finished);
    assert.deepEqual(run.coverage, { done: 56, total: 56 });
    assert.equal(run.score.attempts, 56);
    assert.equal(run.records.completedRuns, 1);
    for (const kind of ['identify', 'construct']) for (const key of Object.keys(PIEL_FORMS)) {
        assert.equal(seen.get(kind + ':' + key), 1);
    }
    for (const kind of ['identify', 'construct']) {
        const counts = forms.forms.map(row => verbs.get(kind + ':' + row.itemId) ?? 0);
        assert.equal(Math.max(...counts) - Math.min(...counts), 1);
    }
    assert.equal(seen.size, 56);
    assert.deepEqual(run.replay().coverage, { done: 0, total: 56 });
});

test('a saved Pi’el question and expanded coverage survive reload', () => {
    const storage = memory();
    let session = createPielSession(vocabulary, forms, storage);
    const run = session.start();
    run.nextQuestion();
    run.choose(run.puzzle.expectedClassification);
    run.nextQuestion();
    session.save();
    session = createPielSession(vocabulary, forms, storage);
    assert.equal(session.start().puzzle.unitId, run.puzzle.unitId);
    assert.equal(session.start().score.score, run.score.score);
    assert.equal(session.start().selector.completedCount, 1);
    assert.deepEqual(session.start().puzzle.choiceKeys, run.puzzle.choiceKeys);
});

test('legacy Pi’el saves migrate without losing the active ambiguous answer or records', () => {
    const storage = memory(), oldUnits = legacyPielUnits(units, forms.forms);
    const signature = JSON.stringify(oldUnits.map(({ id, root, form, target, item }) => [id, root, form, target, item.hebrew, item.meanings]));
    const oldStore = new SaveStore('level5', signature, storage);
    const oldRun = new PielRun(oldUnits);
    const unit = oldUnits.find(u => u.kind === 'identify' && u.form === 'futureYouShe');
    oldRun.selector.present('identify', unit.id);
    oldRun.puzzle = { unitId: unit.id, answer: '', result: null, expectedClassification: 'futureShe',
        choiceKeys: ['pastWe', 'presentHe', 'futureHe', 'futureShe'] };
    oldRun.choose('futureShe');
    const oldState = oldRun.exportState();
    for (const group of oldState.selector.mechanics) for (const row of group.items) delete row.lastAnswerCorrect;
    assert.ok(oldStore.save(oldState));
    const session = createPielSession(vocabulary, forms, storage);
    const migrated = session.start();
    assert.equal(session.warning, false);
    assert.equal(migrated.puzzle.expectedClassification, 'futureShe');
    assert.equal(migrated.score.score, oldRun.score.score);
    assert.equal(migrated.selector.completedCount, 1);
    assert.deepEqual(migrated.coverage, { done: 1, total: 56 });
    assert.ok(session.save());
    assert.ok(storage.getItem(oldStore.key));
    assert.equal(createPielSession(vocabulary, forms, storage).start().puzzle.expectedClassification, 'futureShe');
});

test('an incorrect answer leaves the grammatical slot incomplete', () => {
    const run = new PielRun(units, { random: () => 0.31 });
    run.nextQuestion();
    const key = run.unit.classification;
    run.choose(run.puzzle.choiceKeys.find(choice => choice !== run.puzzle.expectedClassification));
    assert.deepEqual(run.coverage, { done: 0, total: 56 });
    assert.ok(run.nextQuestion());
    if (run.unit.classification === key) assert.equal(run.coveredSlots().has('identify:' + key), false);
});

test('an older full-inventory save receives completion when its slots already qualify', () => {
    const run = new PielRun(units, { random: () => 0.43 });
    while (!run.finished) {
        assert.ok(run.nextQuestion());
        if (run.unit.kind === 'identify') run.choose(run.puzzle.expectedClassification);
        else { run.puzzle.answer = run.unit.target; run.submit(); }
    }
    const old = run.exportState();
    delete old.coverageVersion;
    old.records = new PielRun(units).exportState().records;
    const restored = PielRun.fromState(units, old);
    assert.ok(restored.finished);
    assert.equal(restored.records.completedRuns, 1);
    const again = PielRun.fromState(units, restored.exportState());
    assert.equal(again.records.completedRuns, 1);
});

test('Level 5 remains available in debug and labels are localized', () => {
    assert.equal(LEVELS.find(level => level.id === 5).scene, 'PielScene');
    const campaign = new Campaign(LEVELS, { debugUnlock: true });
    assert.equal(campaign.debugUnlock, true);
    for (const code of ['en', 'de', 'ru', 'es', 'tr']) {
        const grammar = getLocale({ get: () => code, set() {} }).ui.pielGrammar;
        assert.ok(grammar.build);
        for (const key of Object.keys(PIEL_FORMS)) assert.ok(formatPielForm(key, grammar));
    }
});
