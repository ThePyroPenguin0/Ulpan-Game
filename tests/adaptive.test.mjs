import test from 'node:test';
import assert from 'node:assert/strict';
import { AdaptiveSelector, adjustWeight, recencyMultiplier, weightedPick } from '../src/systems/AdaptiveSelector.js';
import { makeAdaptiveBoard } from '../src/mechanics/AdaptiveMatching.js';
import { MatchingBoard } from '../src/mechanics/Matching.js';
import { ScoreManager } from '../src/systems/ScoreManager.js';
const pool = n => [{ id:'matching', itemIds:Array.from({length:n}, (_,i)=>`w${i}`) }];
const entries = n => pool(n)[0].itemIds.map(id=>({id,hebrew:id,meanings:[`meaning ${id}`]}));
function rng(seed) { return ()=>{ seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; }; }
function answer(s,m,id,correct) { s.present(m,id); s.record(m,id,correct); }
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
