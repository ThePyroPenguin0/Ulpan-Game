import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Campaign, LEVELS } from '../src/systems/Campaign.js';
import { createMatchingSession } from '../src/systems/MatchingSession.js';
import { createPielSession } from '../src/systems/PielSession.js';
import { createAdvancedBinyanSession } from '../src/systems/AdvancedBinyanSession.js';
import { createGrammarSession } from '../src/systems/GrammarSession.js';
import { buildPualUnits } from '../src/mechanics/AdvancedBinyanim.js';
import { buildGrammarUnits } from '../src/mechanics/GrammarLevels.js';
import { SaveStore, contentSignature } from '../src/systems/SaveStore.js';
import { MatchingRun } from '../src/systems/MatchingRun.js';
import { getLocale } from '../src/i18n/index.js';
const data = JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8'));
const memory = () => { const map = new Map(); return { getItem: k => map.get(k) ?? null, setItem: (k,v) => map.set(k,v), removeItem: k => map.delete(k), map }; };
function setup(storage = memory()) {
    const campaign = new Campaign();
    const session = createMatchingSession(data, storage);
    campaign.register(1, session);
    return { campaign, session, storage };
}
function complete(run) {
    if (!run.board) assert.ok(run.nextBoard());
    for (let i = 0; !run.finished && i < 300; i++) {
        if (run.board.completed) assert.ok(run.nextBoard());
        for (const id of [...run.board.remaining]) run.attempt(id,id);
    }
    assert.ok(run.finished);
}
const status = (campaign, id) => campaign.snapshot().levels.find(l => l.id === id);

test('fresh campaign unlocks the start of each independent branch', () => {
    const {campaign, storage} = setup();
    const state = campaign.snapshot();
    assert.equal(state.total,10); assert.equal(state.implementedCount,1);
    assert.equal(state.completedCount,0); assert.equal(status(campaign,1).status,'available');
    assert.deepEqual(state.levels.filter(l => l.canEnter).map(l => l.id),[1]);
    assert.deepEqual(state.levels.filter(l => l.unlocked).map(l => l.id),[1,5,8,10]);
    assert.deepEqual(state.levels.filter(l => l.status === 'locked').map(l => l.id),[2,3,4,6,7,9]);
    assert.equal(storage.map.size,0);
});
test('opening an untouched level does not count as attempted or complete', () => {
    const {campaign,session} = setup();
    session.start().nextBoard(); session.save();
    assert.equal(status(campaign,1).status,'available');
    assert.equal(status(campaign,1).coverage.done,0);
});
test('attempts make a level in progress without unlocking successors', () => {
    const {campaign,session} = setup(); const run = session.start(); run.nextBoard();
    const [a,b] = run.board.remaining; run.attempt(a,b); session.save();
    assert.equal(status(campaign,1).status,'in-progress');
    assert.equal(status(campaign,1).coverage.done,0);
    assert.equal(status(campaign,2).unlocked,false);
});
test('completion unlocks the next vocabulary level even if its scene is unregistered', () => {
    const {campaign,session} = setup(); complete(session.start()); session.save();
    assert.equal(campaign.snapshot().completedCount,1);
    assert.equal(status(campaign,1).stars,3);
    assert.equal(status(campaign,2).unlocked,true);
    assert.equal(status(campaign,2).canEnter,false);
    assert.equal(status(campaign,3).unlocked,false);
});
test('returning to a partial board preserves the same in-memory run', () => {
    const {campaign,session} = setup(); const run = session.start(); run.nextBoard();
    const [a] = run.board.remaining; run.attempt(a,a); session.save();
    const state = run.exportState(); campaign.snapshot();
    assert.equal(session.start(),run); assert.deepEqual(session.start().exportState(),state);
});
test('reload retains partially completed board and status from the phase 4 save format', () => {
    const storage = memory(); const oldStore = new SaveStore('level1',contentSignature(data.items),storage);
    const oldRun = new MatchingRun(data.items); oldRun.nextBoard(); const [a] = oldRun.board.remaining; oldRun.attempt(a,a);
    oldStore.save(oldRun.exportState()); const {campaign,session} = setup(storage);
    assert.equal(session.store.key,oldStore.key); assert.deepEqual(session.start().exportState(),oldRun.exportState());
    assert.equal(status(campaign,1).status,'in-progress'); assert.equal(storage.map.size,1);
});
test('previous completion and stars survive a fresh campaign and a replay', () => {
    const {session,storage} = setup(); complete(session.start()); session.save();
    const restored = setup(storage); assert.equal(status(restored.campaign,2).unlocked,true);
    restored.session.replace(restored.session.run.replay()); restored.session.start().nextBoard(); restored.session.save();
    const again = setup(storage);
    assert.equal(status(again.campaign,1).completed,true); assert.equal(status(again.campaign,1).stars,3);
    assert.equal(status(again.campaign,1).coverage.done,0); assert.equal(status(again.campaign,2).unlocked,true);
});
test('mastery is displayed separately and can regress without relocking next level', () => {
    const {campaign,session} = setup();
    for (let i=0;i<20 && !session.start().assessment.mastered;i++) {
        if (session.run.finished) session.replace(session.run.replay());
        complete(session.run);
    }
    assert.equal(status(campaign,1).status,'mastered');
    if(session.run.finished) session.replace(session.run.replay());
    session.run.nextBoard(); const [a,b] = session.run.board.remaining;
    for (let i=0;i<30;i++) session.run.attempt(a,b);
    assert.equal(status(campaign,1).status,'completed'); assert.equal(status(campaign,2).unlocked,true);
});
test('storage failure preserves progress within the active page, and warns', () => {
    const bad = { getItem(){throw Error('denied');}, setItem(){throw Error('denied');} };
    const {campaign,session} = setup(bad); complete(session.start()); assert.equal(session.save(),false);
    assert.equal(campaign.snapshot().warnings,true); assert.equal(status(campaign,2).unlocked,true);
    assert.ok(session.start().finished);
});
test('corrupt save is not overwritten and does not unlock levels', () => {
    const storage=memory(); const {session} = setup(storage); storage.setItem(session.store.key,'not json');
    const restored=setup(storage); assert.ok(restored.campaign.snapshot().warnings);
    restored.session.start().nextBoard(); assert.equal(restored.session.save(),false);
    assert.equal(storage.getItem(session.store.key),'not json'); assert.equal(status(restored.campaign,2).unlocked,false);
});
test('each branch follows its own prerequisites without requiring mastery', () => {
    const campaign = new Campaign();
    const progress = new Map(LEVELS.map(l => [l.id, { started: false, completed: false, mastered: false, stars: 0 }]));
    for (const level of LEVELS) campaign.register(level.id, { summary: () => progress.get(level.id) });
    const playable = () => campaign.snapshot().levels.filter(l => l.canEnter).map(l => l.id);
    assert.deepEqual(playable(),[1,5,8,10]);
    progress.get(5).started = true;
    assert.equal(campaign.canEnter(6),false);
    progress.get(5).completed = true;
    assert.deepEqual(playable(),[1,5,6,8,10]);
    progress.get(6).completed = true;
    progress.get(8).completed = true;
    assert.deepEqual(playable(),[1,5,6,7,8,9,10]);
    assert.equal(status(campaign,9).blockingLevelId,null);
    progress.get(1).completed = true;
    assert.deepEqual(playable(),[1,2,5,6,7,8,9,10]);
    progress.get(2).completed = true;
    assert.equal(campaign.canEnter(3),true);
    assert.equal(campaign.canEnter(4),false);
    progress.get(3).completed = true;
    assert.equal(campaign.canEnter(4),true);
    assert.ok(campaign.snapshot().levels.every(l => l.canEnter));
});
test('saved progress keeps vocabulary sequential and unlocks each independent branch', () => {
    const campaign = new Campaign();
    for (const level of LEVELS) campaign.register(level.id, { summary: () => ({
        completed: [1,3,6,8].includes(level.id), mastered: false, started: false, stars: 0
    }) });
    assert.equal(campaign.canEnter(4),false);
    assert.equal(status(campaign,4).blockingLevelId,2);
    assert.equal(campaign.canEnter(6),false);
    assert.equal(status(campaign,6).blockingLevelId,5);
    assert.equal(campaign.canEnter(7),true);
    assert.equal(campaign.canEnter(9),true);
    assert.equal(campaign.canEnter(10),true);
});
test('unlock rules hold for every combination of saved completions', () => {
    const completed = new Set();
    const campaign = new Campaign();
    for (const level of LEVELS) campaign.register(level.id, { summary: () => ({
        completed: completed.has(level.id), mastered: false, started: false, stars: 0
    }) });
    for (let mask = 0; mask < 1 << 10; mask++) {
        completed.clear();
        for (let id = 1; id <= 10; id++) if (mask & (1 << (id - 1))) completed.add(id);
        const expected = [true, completed.has(1), completed.has(1) && completed.has(2),
            [1,2,3].every(id => completed.has(id)), true, completed.has(5), completed.has(6),
            true, completed.has(8), true];
        assert.deepEqual(campaign.snapshot().levels.map(level => level.canEnter), expected, 'save mask ' + mask);
    }
});
test('real saved completions unlock Levels 6, 7 and 9 independently', () => {
    const storage = memory();
    const forms = JSON.parse(readFileSync(new URL('../data/piel-forms.json', import.meta.url), 'utf8'));
    function loadCampaign() {
        const campaign = new Campaign();
        campaign.register(5, createPielSession(data, forms, storage));
        campaign.register(6, createAdvancedBinyanSession(6, buildPualUnits(data), storage));
        campaign.register(8, createGrammarSession(8, buildGrammarUnits(data, 8), storage));
        for (const id of [7, 9, 10]) campaign.register(id, { summary: () => ({ completed: false }) });
        return campaign;
    }
    function finishLevel(campaign, id) {
        const session = campaign.getSession(id);
        const run = session.start();
        for (let i = 0; !run.finished && i < 500; i++) {
            if (!run.puzzle || run.puzzle.result) assert.ok(run.nextQuestion());
            if (id === 5) {
                if (run.unit.kind === 'identify') assert.ok(run.choose(run.puzzle.expectedClassification));
                else { run.puzzle.answer = run.unit.target; assert.ok(run.submit()); }
            } else if (run.unit.kind === 'choice') assert.ok(run.choose(run.puzzle.expectedChoice));
            else { run.puzzle.answer = run.unit.expected; assert.ok(run.submit()); }
        }
        assert.ok(run.finished);
        assert.ok(session.save());
    }
    let campaign = loadCampaign();
    assert.deepEqual([5,6,7,8,9,10].filter(id => campaign.canEnter(id)), [5,8,10]);
    finishLevel(campaign, 5);
    campaign = loadCampaign();
    assert.ok(campaign.canEnter(6));
    assert.equal(campaign.canEnter(7), false);
    finishLevel(campaign, 6);
    finishLevel(campaign, 8);
    campaign = loadCampaign();
    assert.ok(campaign.canEnter(7));
    assert.ok(campaign.canEnter(9));
    assert.ok(campaign.canEnter(10));
});
test('lock messages name the actual blocking level in every language', () => {
    for (const code of ['en','de','es','ru','tr']) {
        const ui = getLocale({ get: () => code, set() {} }).ui;
        const message = ui.prerequisite(7,5);
        assert.ok(message.includes('5'));
        assert.ok(message.includes('7'));
    }
});
test('registered scenes can launch as their prerequisites are completed', () => {
    const levels = LEVELS.map(l => ({...l,scene:`Scene${l.id}`})); const c=new Campaign(levels);
    const results = new Map();
    for(const l of levels){ results.set(l.id,{started:false,completed:false,mastered:false,stars:0}); c.register(l.id,{summary:()=>results.get(l.id)}); }
    assert.equal(c.canEnter(1),true); assert.equal(c.canEnter(2),false);
    for(let i=1;i<=10;i++){ assert.equal(c.canEnter(i),true); results.get(i).completed=true; results.get(i).mastered=true; }
    assert.equal(c.snapshot().completedCount,10); assert.equal(c.snapshot().masteredCount,10);
});
test('invalid and duplicate registration rejected', () => {
    const {campaign,session}=setup(); assert.throws(()=>campaign.register(1,session)); campaign.register(3,session); assert.throws(()=>campaign.register(3,session));
    assert.throws(()=>campaign.register(99,session));
});
