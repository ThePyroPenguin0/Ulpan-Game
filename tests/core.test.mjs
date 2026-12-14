import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ScoreManager, maximumScore } from '../src/systems/ScoreManager.js';
import { validateVocabulary } from '../src/systems/Content.js';
import { makeBoards, MatchingBoard } from '../src/mechanics/Matching.js';
const data = JSON.parse(readFileSync(new URL('../data/vocabulary.json', import.meta.url), 'utf8'));
const items = validateVocabulary(data);
const perfect = n => { const s = new ScoreManager(); for (let i=0;i<n;i++) s.record(true); return s; };
test('zero attempts has no efficiency or stars', () => { const s=new ScoreManager(); assert.equal(s.efficiency,null); assert.equal(s.stars(true),0); });
test('point tiers and exact maximum score', () => {
    assert.deepEqual([1,4,5,9,10,14,15,19,20,158].map(n=>perfect(n).nextPoints), [100,125,125,150,150,175,175,200,200,200]);
    for (let n=0;n<=200;n++) assert.equal(perfect(n).score, maximumScore(n));
    assert.equal(maximumScore(158),30450); assert.equal(maximumScore(100),18850);
});
test('all momentum downgrades and true streak reset', () => {
    for (const [n,expected] of [[1,100],[5,100],[10,125],[17,150],[20,175]]) {
        const s=perfect(n); const prior=s.score; assert.equal(s.record(false),0); assert.equal(s.score,prior);
        assert.equal(s.streak,0); assert.equal(s.bestStreak,n); assert.equal(s.record(true),expected);
    }
});
test('tier IV error yields five tier III rewards', () => {
    const s=perfect(17); s.record(false);
    assert.deepEqual(Array.from({length:6},()=>s.record(true)),[150,150,150,150,150,175]);
});
test('repeated errors never deduct score', () => { const s=perfect(25); for(let i=0;i<10;i++) s.record(false); assert.equal(s.score,maximumScore(25)); assert.equal(s.nextPoints,100); });
test('stars respect boundaries and completion', () => {
    const s=new ScoreManager(); s.attempts=1;
    for(const [points,stars] of [[74,1],[75,2],[95,2],[96,3]]) {s.score=points; assert.equal(s.stars(true),stars); assert.equal(s.stars(false),0);}
});
test('exam data valid; duplicates and invalid meanings rejected', () => {
    assert.equal(items.length,128);
    assert.throws(()=>validateVocabulary({...data,items:[items[0],items[0]]}));
    assert.throws(()=>validateVocabulary({...data,items:[{...items[0],meanings:[]}]}));
});
test('boards cover each item once without changing source', () => {
    const before=items.map(i=>i.id); const boards=makeBoards(items,6,()=>0.4);
    assert.deepEqual(boards.map(b=>b.length),[...Array(21).fill(6),2]);
    assert.deepEqual(boards.flat().map(i=>i.id).sort(),[...before].sort()); assert.deepEqual(items.map(i=>i.id),before);
});
test('identical displayed translations do not coexist on a board', () => {
    const boards=makeBoards([items[0],{...items[1],meanings:[items[0].meanings[0]]}],6,()=>0.5);
    assert.equal(boards.length,2);
});
test('wrong match preserves tiles and flags subsequent correction', () => {
    const b=new MatchingBoard(items.slice(0,2),()=>0.5); const [a,c]=items;
    assert.equal(b.attempt(a.id,c.id).correct,false); assert.equal(b.remaining.size,2);
    assert.equal(b.attempt(a.id,a.id).assisted,true); assert.throws(()=>b.attempt(a.id,c.id));
    assert.equal(b.attempt(c.id,c.id).forced,true); assert.equal(b.completed,true);
});
