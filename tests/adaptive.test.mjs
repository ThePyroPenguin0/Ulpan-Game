import test from 'node:test';
import assert from 'node:assert/strict';
import { AdaptiveSelector, adjustWeight, recencyMultiplier, weightedPick, earlyLevelScheduling } from '../src/systems/AdaptiveSelector.js';
import { MatchingRun } from '../src/systems/MatchingRun.js';
import { AssemblyRun } from '../src/systems/AssemblyRun.js';
import { ProductionRun } from '../src/systems/ProductionRun.js';
import { ContextualRun } from '../src/systems/ContextualRun.js';
import { makeAdaptiveBoard } from '../src/mechanics/AdaptiveMatching.js';
import { MatchingBoard } from '../src/mechanics/Matching.js';
import { ScoreManager } from '../src/systems/ScoreManager.js';
const pool = n => [{ id:'matching', itemIds:Array.from({length:n}, (_,i)=>`w${i}`) }];
const entries = n => pool(n)[0].itemIds.map(id=>({id,hebrew:id,meanings:[`meaning ${id}`]}));
function rng(seed) { return ()=>{ seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; }; }
function answer(s,m,id,correct) { s.present(m,id); s.record(m,id,correct); }
test('early levels prioritize unseen and recently incorrect words while retaining cooldown', ()=>{
    const early=new AdaptiveSelector(pool(10),earlyLevelScheduling(10));
    const normal=new AdaptiveSelector(pool(10));
    for(const s of [early,normal]) {
        answer(s,'matching','w0',true);
        answer(s,'matching','w0',false);
        for(const id of ['w1','w2','w3','w4']) answer(s,'matching',id,true);
    }
    assert.ok(early.metrics('matching','w0').effective>normal.metrics('matching','w0').effective);
    assert.ok(early.metrics('matching','w9').effective>normal.metrics('matching','w9').effective);
    assert.equal(early.getItem('matching','w0').lastAnswerCorrect,false);
    const restored=new AdaptiveSelector(pool(10),earlyLevelScheduling(10)).restoreState(early.exportState());
    assert.deepEqual(restored.metrics('matching','w0'),early.metrics('matching','w0'));
    answer(restored,'matching','w0',true);
    assert.equal(restored.metrics('matching','w0').recency,0);
    assert.equal(restored.metrics('matching','w0').priority,1);
});
test('only Levels 1–4 opt into the stronger vocabulary schedule', ()=>{
    const items=entries(6);
    const production=items.map(item=>({...item,mechanic:'recall'}));
    const contextual=items.map(item=>({...item,mechanic:'context'}));
    for(const run of [new MatchingRun(items),new AssemblyRun(items),new ProductionRun(production),new ContextualRun(contextual)]) {
        assert.equal(run.selector.coverageRate,0.35);
        assert.equal(run.selector.retryMultiplier,2.5);
        assert.equal(run.selector.itemSettings.incorrect,0.2);
    }
    assert.equal(new AdaptiveSelector(pool(6)).retryMultiplier,1);
});
test('additive weight changes and exact clamping', ()=>{
    assert.equal(adjustWeight(1,true),0.95); assert.equal(adjustWeight(1,false),1.1);
    let lo=1,hi=1; for(let i=0;i<20;i++){lo=adjustWeight(lo,true);hi=adjustWeight(hi,false);}
    assert.equal(lo,0.5);assert.equal(hi,2);
});
test('recency curve and weighted draw boundaries', ()=>{
    assert.deepEqual(Array.from({length:8},(_,i)=>recencyMultiplier(i)),[0,0,0,0.25,0.5,0.75,1,1]);
    const c=[{value:'a',weight:1},{value:'b',weight:3},{value:'c',weight:0}];
    assert.equal(weightedPick(c,()=>0.24),'a'); assert.equal(weightedPick(c,()=>0.25),'b');assert.equal(weightedPick([{value:'a',weight:0}]),null);
});
test('updates item and mechanic; coverage urgency stays separate', ()=>{
    const s=new AdaptiveSelector(pool(5)); answer(s,'matching','w0',false);
    assert.equal(s.getItem('matching','w0').weight,1.1); assert.equal(s.mechanics.get('matching').weight,1.1);
    assert.equal(s.metrics('matching','w1').coverage,1.1); assert.equal(s.getItem('matching','w1').weight,1);
    s.record('matching','w0',true); assert.equal(s.completedCount,1); assert.equal(s.metrics('matching','w0').coverage,1);
});
test('three intervening submitted answers required; cooldown shared across mechanics', ()=>{
    const s=new AdaptiveSelector([{id:'a',itemIds:['x','y','z','k']},{id:'b',itemIds:['x']}]);
    answer(s,'a','x',true); const onlyX={allow:(_,id)=>id==='x'};
    assert.equal(s.select(onlyX),null);
    for(const id of ['y','z']) {answer(s,'a',id,true);assert.equal(s.select(onlyX),null);}
    answer(s,'a','k',true); assert.ok(s.select(onlyX));assert.equal(s.metrics('b','x').recency,0.25);
});
test('overdue item overrides a different mechanic preferred by RNG', ()=>{
    const s=new AdaptiveSelector([{id:'a',itemIds:['x']},{id:'b',itemIds:['y']}],{overdueAfter:2,random:()=>0});
    answer(s,'a','x',true); s.record('a','x',true);
    assert.deepEqual(s.select(),{mechanicId:'b',itemId:'y'});
});
test('board excludes duplicate labels and recently answered items', ()=>{
    const items=entries(12);items[1].meanings=items[0].meanings;
    const s=new AdaptiveSelector(pool(12),{random:()=>0});
    const first=makeAdaptiveBoard(items,s); assert.equal(first.length,6);
    assert.equal(new Set(first.map(i=>i.meanings[0])).size,6);
    for(const item of first) s.record('matching',item.id,true);
    const second=makeAdaptiveBoard(items,s);
    assert.ok(second.length);assert.ok(!second.some(i=>first.slice(-3).some(j=>i.id===j.id)));
});
test('fresh run retains weights, resets coverage and cooldown', ()=>{
    const a=new AdaptiveSelector(pool(5));answer(a,'matching','w0',false);a.record('matching','w0',true);
    const b=new AdaptiveSelector(pool(5),{previous:a.exportWeights()});
    assert.equal(b.getItem('matching','w0').weight,1.05);assert.equal(b.completedCount,0);assert.equal(b.metrics('matching','w0').recency,1);
});
test('simulated matching runs complete for perfect, weak and mixed players', ()=>{
    for(const accuracy of [1,0.25,0.7]) {
        const random=rng(123);const items=entries(100);const s=new AdaptiveSelector(pool(100),{random});const score=new ScoreManager();
        let boards=0;
        while(!s.completed && boards<500){
            const data=makeAdaptiveBoard(items,s);assert.ok(data.length);const board=new MatchingBoard(data,random);
            let attempts=0;
            while(!board.completed && attempts++<1000){
                const ids=[...board.remaining]; const id=ids[0];
                const correct=ids.length===1||random()<accuracy;
                const result=board.attempt(id,correct?id:ids[1]);
                s.record('matching',id,result.correct);score.record(result.correct);
            }
            assert.ok(board.completed);boards++;
        }
        assert.equal(s.completedCount,100);assert.ok(score.efficiency<=100);assert.ok(score.attempts>=100);
    }
});
