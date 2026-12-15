import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPielUnits, answerMatches } from '../src/mechanics/Piel.js';
import { PielRun } from '../src/systems/PielRun.js';
import { createPielSession } from '../src/systems/PielSession.js';
import { Campaign, LEVELS } from '../src/systems/Campaign.js';
import { getLocale } from '../src/i18n/index.js';

const vocabulary = JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8'));
const forms = JSON.parse(readFileSync(new URL('../data/piel-forms.json', import.meta.url), 'utf8'));
const memory = () => { const map = new Map(); return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key), map }; };

test('Pi’el curriculum inventory validates nine verbs and four finite spellings', () => {
    const units = buildPielUnits(vocabulary, forms);
    assert.equal(forms.forms.length, 9);
    assert.equal(units.length, 63);
    assert.equal(units.filter(unit => unit.kind === 'identify').length, 36);
    assert.equal(units.filter(unit => unit.kind === 'construct').length, 27);
    assert.ok(units.every(unit => unit.target && unit.accepted.includes(unit.target)));
    assert.throws(() => buildPielUnits(vocabulary, { ...forms, forms: forms.forms.slice(1) }), /cover every Pi’el infinitive/);
});

test('answer matching ignores niqqud and spacing while preserving consonants', () => {
    assert.equal(answerMatches('  וִיתַרְנוּ ', ['ויתרנו']), true);
    assert.equal(answerMatches('יתרנו', ['ויתרנו']), false);
});

test('identification choices and construction are staged, and errors do not score or complete coverage', () => {
    const units = buildPielUnits(vocabulary, forms);
    const run = new PielRun(units, { random: () => 0.42 });
    assert.equal(run.nextQuestion(), true);
    assert.equal(run.unit.kind, 'identify');
    const wrong = run.puzzle.choiceKeys.find(key => key !== run.puzzle.expectedClassification);
    assert.equal(run.puzzle.choiceKeys.filter(key => ['futureYou', 'futureShe'].includes(key)).length, 1);
    run.choose(wrong);
    assert.equal(run.score.score, 0);
    assert.equal(run.selector.completedCount, 0);
    assert.equal(run.puzzle.result.correct, false);
    run.nextQuestion();
    assert.equal(run.unit.kind, 'identify');
});

test('future 2ms and 3fs share a spelling but only one of their labels appears in each question', () => {
    const run = new PielRun(buildPielUnits(vocabulary, forms), { random: () => 0.99 });
    assert.equal(run.nextQuestion(), true);
    assert.equal(run.unit.form, 'futureYouShe');
    assert.equal(run.puzzle.expectedClassification, 'futureShe');
    assert.ok(run.puzzle.choiceKeys.includes('futureShe'));
    assert.ok(!run.puzzle.choiceKeys.includes('futureYou'));
    assert.equal(run.unit.target, forms.forms.find(row => row.itemId === run.unit.itemId).futureYouShe);

    const sequence = [0, 0.99, 0, 0, 0, 0];
    const alternate = new PielRun(buildPielUnits(vocabulary, forms), { random: () => sequence.shift() ?? 0 });
    assert.equal(alternate.nextQuestion(), true);
    assert.equal(alternate.unit.form, 'futureYouShe');
    assert.equal(alternate.puzzle.expectedClassification, 'futureYou');
    assert.ok(alternate.puzzle.choiceKeys.includes('futureYou'));
    assert.ok(!alternate.puzzle.choiceKeys.includes('futureShe'));
});

test('full Pi’el run completes all recognition and production coverage and can replay', () => {
    const units = buildPielUnits(vocabulary, forms);
    const run = new PielRun(units, { random: () => 0.43 });
    let guard = 0;
    while (!run.finished && guard++ < 200) {
        if (!run.puzzle || run.puzzle.result) assert.equal(run.nextQuestion(), true);
        if (run.unit.kind === 'identify') {
            assert.equal(run.puzzle.choiceKeys.filter(key => ['futureYou', 'futureShe'].includes(key)).length, 1);
            run.choose(run.puzzle.expectedClassification);
        }
        else { run.puzzle.answer = run.unit.target; run.submit(); }
    }
    assert.ok(run.finished);
    assert.equal(run.selector.completedCount, 63);
    assert.equal(run.records.completedRuns, 1);
    const replay = run.replay();
    assert.equal(replay.selector.completedCount, 0);
    assert.deepEqual(replay.selector.exportWeights(), run.selector.exportWeights());
});

test('Pi’el progress restores an active question and completion from its independent save key', () => {
    const storage = memory();
    let session = createPielSession(vocabulary, forms, storage);
    const run = session.start();
    run.nextQuestion();
    session.save();
    session = createPielSession(vocabulary, forms, storage);
    assert.equal(session.start().unit.kind, 'identify');
    assert.equal(session.start().puzzle.unitId, run.puzzle.unitId);
    const resumed = session.start();
    let guard = 0;
    while (!resumed.finished && guard++ < 200) {
        if (!resumed.puzzle || resumed.puzzle.result) assert.equal(resumed.nextQuestion(), true);
        if (resumed.unit.kind === 'identify') resumed.choose(resumed.puzzle.expectedClassification);
        else { resumed.puzzle.answer = resumed.unit.target; resumed.submit(); }
    }
    assert.ok(resumed.finished);
    session.save();
    session = createPielSession(vocabulary, forms, storage);
    assert.ok(session.start().finished);
});

test('level 5 is registered for debug play while normal campaign locks remain intact', () => {
    assert.equal(LEVELS.find(level => level.id === 5).scene, 'PielScene');
    const campaign = new Campaign(LEVELS, { debugUnlock: true });
    for (const level of LEVELS.filter(level => level.scene)) campaign.register(level.id, { summary: () => ({ started: false, completed: false, mastered: false, stars: 0 }) });
    assert.equal(campaign.canEnter(5), true);
    assert.equal(campaign.snapshot().levels.find(level => level.id === 5).progressionUnlocked, false);
    assert.equal(campaign.canEnter(6), true);
    assert.equal(campaign.canEnter(7), true);
});

test('Pi’el prompts are localized for each supported interface language', () => {
    for (const code of ['en', 'de', 'ru', 'es', 'tr']) {
        const locale = getLocale({ get: () => code, set() {} });
        assert.ok(locale.ui.pielTitle);
        assert.ok(locale.ui.pielFormNames.futureHe);
        assert.doesNotMatch(Object.values(locale.ui.pielFormNames).join(' '), /\([^)]*\)/u);
        assert.equal(typeof locale.ui.pielSuccess, 'function');
    }
    const en = getLocale({ get: () => 'en', set() {} }).ui.pielFormNames;
    assert.deepEqual(Object.values(en), ['past · we', 'present · masculine singular', 'future · he', 'future · you', 'future · she']);
    const forms = getLocale({ get: () => 'en', set() {} }).ui;
    assert.ok(!forms.pielPresentFrame.includes('הוא'));
    assert.ok(!forms.pielFutureFrame.includes('הוא'));
});
