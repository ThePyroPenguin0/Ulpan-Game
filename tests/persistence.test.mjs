import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateVocabulary } from '../src/systems/Content.js';
import { SaveStore, contentSignature } from '../src/systems/SaveStore.js';
import { MatchingRun } from '../src/systems/MatchingRun.js';
const items = validateVocabulary(JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8')));
function memoryStorage() {
    const map = new Map();
    return { getItem: k => map.get(k) ?? null, setItem: (k,v) => map.set(k,v), removeItem: k => map.delete(k) };
}
function rng(seed = 71) { return () => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }; }
function setup(storage = memoryStorage()) {
    const store = new SaveStore('level1', contentSignature(items), storage);
    return { storage, store, load: () => store.load(s => MatchingRun.fromState(items,s)) };
}
function newRun() { const run = new MatchingRun(items,{random:rng()}); assert.ok(run.nextBoard()); return run; }
function complete(run) {
    for (let i=0; !run.finished && i<100; i++) {
        if (run.board.completed) assert.ok(run.nextBoard());
        for (const id of [...run.board.remaining]) run.attempt(id,id);
    }
    assert.ok(run.finished);
}
test('new storage starts without a saved game', () => { const {load}=setup(); assert.deepEqual(load(),{value:null,warning:null}); });
test('save and reload an untouched board including both tile orders', () => {
    const {store,load}=setup(); const run=newRun(); assert.ok(store.save(run.exportState()));
    assert.deepEqual(load().value.exportState(),run.exportState());
});
test('partial board restores score, solved tiles, feedback-assistance flags, weights and recency', () => {
    const {store,load}=setup(); const run=newRun(); const [a,b,c]=run.board.remaining;
    run.attempt(a,a); run.attempt(b,c); assert.ok(store.save(run.exportState()));
    const restored=load().value; assert.deepEqual(restored.exportState(),run.exportState());
    assert.equal(restored.board.remaining.has(a),false); assert.equal(restored.selector.getItem('matching',b).weight,1.1);
    assert.equal(restored.attempt(b,b).assisted,true);
    assert.equal(restored.score.attempts,3); assert.equal(restored.score.score,200);
});
test('cleared nonfinal board resumes at the next-board boundary', () => {
    const {store,load}=setup(); const run=newRun(); for (const id of [...run.board.remaining]) run.attempt(id,id);
    assert.equal(run.finished,false); assert.ok(store.save(run.exportState())); const resumed=load().value;
    assert.ok(resumed.board.completed); assert.ok(resumed.nextBoard()); assert.equal(resumed.boardIndex,1); assert.equal(resumed.score.attempts,6);
});
test('completion is recorded once and replay retains records, history and weights', () => {
    const {store,load}=setup(); const run=newRun(); complete(run); assert.equal(run.records.completedRuns,1);
    assert.ok(store.save(run.exportState())); const resumed=load().value;
    assert.ok(resumed.finished); assert.equal(resumed.records.completedRuns,1); assert.equal(resumed.records.bestStars,3);
    const replay=resumed.replay(); assert.equal(replay.score.attempts,0); assert.equal(replay.selector.completedCount,0);
    assert.deepEqual(replay.records,resumed.records); assert.deepEqual(replay.recentAnswers,resumed.recentAnswers);
    assert.deepEqual(replay.selector.exportWeights(),resumed.selector.exportWeights()); assert.ok(replay.nextBoard());
    complete(replay); assert.equal(replay.records.completedRuns,2);
});
test('reload after every submitted answer and board change can still finish', () => {
    const {store,load}=setup(); let run=newRun(); const random=rng(5);
    for(let i=0; !run.finished && i<500; i++) {
        if(run.board.completed) assert.ok(run.nextBoard());
        else { const [a,b]=run.board.remaining; run.attempt(a,b && random()<0.35 ? b : a); }
        assert.ok(store.save(run.exportState())); run=load().value; assert.ok(run);
    }
    assert.ok(run.finished); assert.equal(run.records.completedRuns,1);
});
test('malformed save is preserved, saving is blocked until explicitly cleared', () => {
    const {storage,store,load}=setup(); storage.setItem(store.key,'broken json');
    assert.ok(load().warning); assert.equal(store.save(newRun().exportState()),false); assert.equal(storage.getItem(store.key),'broken json');
    assert.ok(store.clear()); assert.ok(store.save(newRun().exportState())); assert.ok(load().value);
});
test('inconsistent score or unknown board tile is rejected', () => {
    const run=newRun(); const s=run.exportState(); s.score.attempts=5;
    assert.throws(()=>MatchingRun.fromState(items,s)); const t=run.exportState(); t.board.english[0]='unknown';
    assert.throws(()=>MatchingRun.fromState(items,t));
});
test('content changes use a separate key and preserve previous save; ordering alone does not', () => {
    const {storage,store,load}=setup(); assert.ok(store.save(newRun().exportState()));
    assert.equal(contentSignature(items),contentSignature([...items].reverse()));
    const changed=[...items,{id:'new',hebrew:'חדש',meanings:['New']}];
    const other=new SaveStore('level1',contentSignature(changed),storage);
    assert.notEqual(other.key,store.key); assert.equal(other.load(s=>MatchingRun.fromState(changed,s)).value,null); assert.ok(load().value);
});
test('storage unavailable or quota exceeded does not throw or block gameplay', () => {
    const denied={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
    const {store,load}=setup(denied); assert.ok(load().warning); const run=newRun(); assert.equal(store.save(run.exportState()),false);
    const quota=setup({getItem:()=>null,setItem(){throw Error('quota');}}); assert.equal(quota.load().warning,null); assert.equal(quota.store.save(run.exportState()),false);
    const [id]=run.board.remaining; assert.ok(run.attempt(id,id).correct);
});
test('recent history is bounded and retains assistance information', () => {
    const run=newRun(); const [a,b]=run.board.remaining;
    for(let i=0;i<105;i++)run.attempt(a,b);
    assert.equal(run.recentAnswers.length,100); assert.equal(run.recentAnswers[0].assisted,true);
    assert.ok(MatchingRun.fromState(items,run.exportState()));
});
