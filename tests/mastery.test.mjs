import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assessMastery, assessProficiency, assessRecentEfficiency, assessWeightBalance, isQualifyingAttempt } from '../src/systems/Mastery.js';
import { MatchingRun } from '../src/systems/MatchingRun.js';
import { validateVocabulary } from '../src/systems/Content.js';
import { SaveStore, contentSignature } from '../src/systems/SaveStore.js';
const items = validateVocabulary(JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8')));
const ids = items.map(i => i.id);
const event = (i, correct = true, extras = {}) => ({ mechanicId: 'matching', itemId: ids[i % ids.length], correct, assisted: false, forced: false, points: correct ? 100 : 0, ...extras });
const events = (n, correct = true) => Array.from({ length: n }, (_, i) => event(i, correct));
const mechanic = (weight = 0.5) => ({ id: 'matching', weight, itemIds: ids });
const assess = (history, completed = true, mechanics = [mechanic()]) => assessMastery({history, completed, mechanics});
function rng(seed = 42) { return () => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296; }; }
function playPerfect(run) {
    for (let i=0; !run.finished && i<100; i++) {
        if (!run.board || run.board.completed) assert.ok(run.nextBoard());
        for (const id of [...run.board.remaining]) run.attempt(id,id);
    }
    assert.ok(run.finished);
}

test('first independent errors count; assisted and forced attempts do not', () => {
    assert.ok(isQualifyingAttempt(event(0,false)));
    assert.equal(isQualifyingAttempt(event(0,true,{assisted:true})),false);
    assert.equal(isQualifyingAttempt(event(0,false,{assisted:true})),false);
    assert.equal(isQualifyingAttempt(event(0,true,{forced:true})),false);
    const h = [...events(12), ...events(3,false), event(4,true,{assisted:true}), event(5,true,{forced:true})];
    const p = assessProficiency(h,'matching',ids);
    assert.equal(p.attempts,15); assert.equal(p.correct,12); assert.equal(p.accuracy,80); assert.ok(p.proficient);
});
test('insufficient evidence does not count as proficiency', () => {
    const p = assessProficiency(events(14),'matching',ids);
    assert.equal(p.status,'insufficient'); assert.equal(p.proficient,false);
});
test('11 of 15 is not proficient, 12 of 15 is', () => {
    assert.equal(assessProficiency([...events(11),...events(4,false)],'matching',ids).proficient,false);
    assert.ok(assessProficiency([...events(12),...events(3,false)],'matching',ids).proficient);
});
test('repeated success with one word fails variety; small pools use their full size', () => {
    const p=assessProficiency(Array.from({length:15},()=>event(0)),'matching',ids);
    assert.equal(p.status,'needs-variety'); assert.equal(p.proficient,false);
    const q=assessProficiency(Array.from({length:15},(_,i)=>event(i%3)),'matching',ids.slice(0,3));
    assert.equal(q.requiredDistinct,3); assert.ok(q.proficient);
});
test('rolling proficiency recovers and can regress; only selected mechanic counts', () => {
    const h=[...events(20,false),...events(15),...events(50,false).map(a=>({...a,mechanicId:'other'}))];
    assert.ok(assessProficiency(h,'matching',ids).proficient);
    assert.equal(assessProficiency([...h,...events(4,false)],'matching',ids).proficient,false);
});
test('recent score uses fixed 30-attempt neutral-momentum window and ignores stored points', () => {
    const r=assessRecentEfficiency([...events(50,false),...events(30)]);
    assert.equal(r.attempts,30); assert.equal(r.efficiency,100); assert.ok(r.passed);
    assert.equal(assessRecentEfficiency(events(29)).passed,false);
    assert.equal(assessRecentEfficiency(events(30,false)).efficiency,0);
});
test('recent score threshold responds to order and mistakes', () => {
    const clean=assessRecentEfficiency([...events(1,false),...events(29)]);
    assert.ok(clean.passed);
    const messy=assessRecentEfficiency(Array.from({length:30},(_,i)=>event(i,i%5!==4)));
    assert.equal(messy.passed,false);
});
test('balance measures relative deviation including exact 5 percent boundary', () => {
    const weights = xs => xs.map((weight,i)=>({id:`m${i}`,weight}));
    assert.ok(assessWeightBalance(weights([.5,.52,.54,.52])).passed);
    assert.ok(assessWeightBalance(weights([.95,1.05])).passed);
    assert.equal(assessWeightBalance(weights([.94,1.06])).passed,false);
    assert.equal(assessWeightBalance(weights([1])).applicable,false);
    assert.ok(assessWeightBalance(weights([1])).passed);
});
test('mastery requires coverage, sufficient recent efficiency and proficiency, not just balanced weights', () => {
    assert.ok(assess(events(30)).mastered);
    assert.equal(assess(events(30),false).mastered,false);
    assert.equal(assess(events(29)).mastered,false);
    assert.equal(assess(events(30,false)).mastered,false);
    assert.equal(assess(events(30).map(a=>({...a,assisted:true}))).mastered,false);
});
test('multi-mechanic assessment requires each mechanic to be proficient and balanced', () => {
    const h=[...events(15),...events(15).map(a=>({...a,mechanicId:'other'}))];
    const other={id:'other',weight:.5,itemIds:ids};
    assert.ok(assess(h,true,[mechanic(),other]).mastered);
    assert.equal(assess(h,true,[mechanic(),{...other,weight:1}]).mastered,false);
    assert.equal(assess(events(30),true,[mechanic(),other]).mastered,false);
});
test('real matching gameplay flags first error, corrective retry and final pair', () => {
    const run=new MatchingRun(items,{random:rng()}); assert.ok(run.nextBoard());
    const [a,b]=run.board.remaining;
    run.attempt(a,b);run.attempt(a,a);
    for(const id of [...run.board.remaining])run.attempt(id,id);
    assert.equal(run.assessment.proficiency[0].attempts,5);
    assert.equal(run.assessment.proficiency[0].correct,4);
    assert.equal(run.score.correct,6); assert.equal(run.score.attempts,7);
});
test('perfect player can reach mastery through ordinary replays and keeps historical coverage', () => {
    // A small pool needs replays to fill the 30-answer assessment window.
    let run=new MatchingRun(items.slice(0,12),{random:rng()});playPerfect(run);
    assert.ok(run.assessment.completed); assert.equal(run.assessment.mastered,false);
    for(let i=0;i<8 && !run.assessment.mastered;i++){run=run.replay();playPerfect(run);}
    assert.ok(run.assessment.mastered);
    run=run.replay();assert.ok(run.assessment.completed);assert.ok(run.assessment.mastered);assert.equal(run.selector.completedCount,0);
    assert.ok(run.nextBoard());const [a,b]=run.board.remaining;for(let i=0;i<20;i++)run.attempt(a,b);
    assert.equal(run.assessment.mastered,false);assert.ok(run.assessment.completed);
});
test('phase 3 save schema is unchanged; mastery is reconstructed from existing saved evidence', () => {
    let run=new MatchingRun(items,{random:rng()});playPerfect(run);
    for(let i=0;i<4 && !run.assessment.mastered;i++){run=run.replay();playPerfect(run);}
    const state=run.exportState();assert.equal(Object.hasOwn(state,'assessment'),false);
    const map=new Map();const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
    const store=new SaveStore('level1',contentSignature(items),storage);assert.ok(store.save(state));
    const restored=store.load(s=>MatchingRun.fromState(items,s)).value;
    assert.deepEqual(restored.assessment,run.assessment);assert.deepEqual(restored.exportState(),state);
});
