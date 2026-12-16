import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DIFFICULTIES, chooseDifficulty, makePuzzle, answerText, normalizeWord, canUseLetterHint, fillLetterHint } from '../src/mechanics/LetterAssembly.js';
import { AssemblyRun, ASSEMBLY } from '../src/systems/AssemblyRun.js';
import { createAssemblySession } from '../src/systems/AssemblySession.js';
import { createMatchingSession } from '../src/systems/MatchingSession.js';
import { Campaign } from '../src/systems/Campaign.js';
import { formatVariety, assessProficiency } from '../src/systems/Mastery.js';
const data=JSON.parse(readFileSync(new URL('../data/vocabulary.json',import.meta.url),'utf8'));
const items=data.items;
const rng = (seed=31) => () => ((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};};
function fill(run) {
    run.clear();
    for(const c of normalizeWord(run.item.hebrew)) {
        const i=run.puzzle.letters.findIndex((l,i)=>l===c&&!run.puzzle.selected.includes(i));
        assert.ok(run.select(i));
    }
}
function complete(run) {
    for(let i=0;!run.finished&&i<500;i++) {
        if(!run.puzzle||run.puzzle.result) assert.ok(run.nextQuestion());
        fill(run); assert.equal(run.submit().correct,true);
    }
    assert.ok(run.finished);
}
test('difficulty thresholds and clue differences',()=>{
    assert.equal(chooseDifficulty(1),'intermediate'); assert.equal(chooseDifficulty(1.10),'guided'); assert.equal(chooseDifficulty(.85),'advanced');
    assert.equal(DIFFICULTIES.guided.firstHint,true); assert.equal(DIFFICULTIES.advanced.lengthHint,false);
});
test('all tiers contain every required repeated letter and preserve final letters',()=>{
    for(const difficulty of Object.keys(DIFFICULTIES)) for(const item of [...items,{id:'test',hebrew:'שָׁלוֹם שלום'}]) {
        const p=makePuzzle(item,difficulty,rng()); const letters=[...p.letters];
        for(const c of normalizeWord(item.hebrew)) { const i=letters.indexOf(c);assert.ok(i>=0);letters.splice(i,1); }
        assert.equal(letters.length,DIFFICULTIES[difficulty].distractors);
    }
});
test('tiles are single-use, repeated letters have separate IDs, and edit operations do not score',()=>{
    const run=new AssemblyRun([{id:'x',hebrew:'ממ',meanings:['test']}],{random:rng()}); run.nextQuestion();
    const [a,b]=run.puzzle.letters.map((c,i)=>c==='מ'?i:-1).filter(i=>i>=0);
    assert.ok(run.select(a));assert.equal(run.select(a),false);assert.ok(run.select(b));assert.equal(answerText(run.puzzle),'ממ');
    assert.ok(run.move(1,-1));assert.deepEqual(run.puzzle.selected,[b,a]);assert.ok(run.remove(0));assert.ok(run.select(b));assert.ok(run.clear());
    assert.equal(run.score.attempts,0);assert.equal(run.submit(),null);
});
test('correct and incorrect answers score once and wrong answers receive no coverage',()=>{
    const run=new AssemblyRun(items,{random:rng()});run.nextQuestion();run.select(0);assert.equal(run.submit().correct,false);assert.equal(run.score.score,0);assert.equal(run.selector.completedCount,0);
    assert.equal(run.submit(),null);assert.equal(run.select(1),false);assert.ok(run.nextQuestion());fill(run);assert.equal(run.submit().points,100);assert.equal(run.selector.completedCount,1);assert.equal(run.score.attempts,2);
});
test('difficulty follows item weight and guided answers are excluded from proficiency',()=>{
    const run=new AssemblyRun(items.slice(0,1),{random:rng()});run.nextQuestion();run.select(0);run.submit();assert.ok(run.nextQuestion());assert.equal(run.puzzle.difficulty,'guided');fill(run);run.submit();
    assert.equal(run.recentAnswers.at(-1).assisted,true);assert.equal(run.assessment.proficiency[0].attempts,1);assert.equal(run.selector.completedCount,1);
});
test('recency requires three intervening attempts for normal pools',()=>{
    const run=new AssemblyRun(items,{random:rng()});const recent=[];
    for(let i=0;i<70;i++){if(run.finished)break;assert.ok(run.nextQuestion());assert.ok(!recent.slice(-3).includes(run.item.id));recent.push(run.item.id);run.select(0);run.submit();}
    assert.equal(recent.length,70);
});
test('completion and replay preserve records, weights and history independently of current coverage',()=>{
    let run=new AssemblyRun(items,{random:rng()});complete(run);assert.equal(run.records.bestStars,3);assert.ok(run.assessment.completed);const weights=run.selector.exportWeights(),history=run.recentAnswers;
    run=run.replay();assert.equal(run.score.score,0);assert.equal(run.selector.completedCount,0);assert.deepEqual(run.selector.exportWeights(),weights);assert.deepEqual(run.recentAnswers,history);assert.ok(run.assessment.completed);
    for(let i=0;i<10&&!run.assessment.mastered;i++){if(run.finished)run=run.replay();complete(run);} assert.ok(run.assessment.mastered);
});
test('draft tile order, feedback and score survive storage reload',()=>{
    const store=storage();let s=createAssemblySession(data,store);let run=s.start();run.nextQuestion();run.select(0);run.select(1);s.save();const before=run.exportState();s=createAssemblySession(data,store);run=s.start();assert.deepEqual(run.exportState(),before);
    fill(run);run.submit();s.save();const after=run.exportState();s=createAssemblySession(data,store);assert.deepEqual(s.start().exportState(),after);assert.equal(s.start().submit(),null);
});
test('bad saved puzzle cannot silently overwrite old save',()=>{
    const store=storage(),s=createAssemblySession(data,store);s.start().nextQuestion();s.save();const raw=JSON.parse(store.getItem(s.store.key));raw.payload.puzzle.letters=[];const corrupted=JSON.stringify(raw);store.setItem(s.store.key,corrupted);
    const restored=createAssemblySession(data,store);assert.ok(restored.warning);restored.start().nextQuestion();assert.equal(restored.save(),false);assert.equal(store.getItem(s.store.key),corrupted);
});
test('level 2 independent save and level 3 unlock after assembly completion',()=>{
    const store=storage(),c=new Campaign(),s1=createMatchingSession(data,store),s2=createAssemblySession(data,store);c.register(1,s1);c.register(2,s2);assert.equal(c.canEnter(2),false);const r=s1.start();
    for(let i=0;!r.finished&&i<200;i++){assert.ok(r.nextBoard());for(const id of [...r.board.remaining])r.attempt(id,id);}assert.ok(r.finished);s1.save();assert.ok(c.canEnter(2));assert.equal(c.snapshot().levels[2].unlocked,false);
    complete(s2.start());s2.save();assert.equal(c.snapshot().completedCount,2);assert.equal(c.snapshot().levels[2].unlocked,true);assert.notEqual(s1.store.key,s2.store.key);assert.equal(store.map.size,2);
});
test('variety is a minimum, not a fractional progress counter',()=>{
    const history=Array.from({length:15},(_,i)=>({mechanicId:ASSEMBLY,itemId:items[i%11].id,correct:true,assisted:false,forced:false}));const p=assessProficiency(history,ASSEMBLY,items.map(i=>i.id));assert.equal(p.distinct,11);assert.equal(p.requiredDistinct,8);assert.equal(formatVariety(p),'Variety: 11 (min 8)');assert.ok(p.proficient);
});

test('hints fill one letter on intermediate and advanced without changing scoring or progress',()=>{
    for(const [weight,difficulty] of [[1,'intermediate'],[0.85,'advanced']]) {
        const run=new AssemblyRun([{id:'phrase',hebrew:'אב גד',meanings:['test']}],{random:rng()});
        run.selector.getItem(ASSEMBLY,'phrase').weight=weight;
        assert.ok(run.nextQuestion()); assert.equal(run.puzzle.difficulty,difficulty);
        const score=run.score.exportState(), selector=run.selector.exportState();
        assert.ok(run.canHint); assert.ok(run.hint()); assert.equal(answerText(run.puzzle),'א');
        assert.ok(run.hint()); assert.equal(answerText(run.puzzle),'אב');
        assert.ok(run.hint()); assert.equal(answerText(run.puzzle),'אב ג');
        assert.ok(run.hint()); assert.equal(answerText(run.puzzle),'אב גד');
        assert.equal(run.canHint,false); assert.equal(run.hint(),false); assert.equal(run.puzzle.result,null);
        assert.deepEqual(run.score.exportState(),score); assert.deepEqual(run.selector.exportState(),selector);
        assert.equal(run.recentAnswers.length,0);
        assert.equal(run.submit().points,100); assert.equal(run.selector.completedCount,1);
        assert.equal(run.recentAnswers[0].assisted,false); assert.equal(run.assessment.proficiency[0].attempts,1);
        assert.equal(run.hint(),false);
    }
});

test('hints repair wrong selections without duplicating tiles and survive a save',()=>{
    const puzzle={difficulty:'intermediate',letters:[...'אבא', 'ג','ד','ה'],selected:[1,0,2],result:null};
    assert.ok(fillLetterHint(puzzle,'אבא')); assert.equal(answerText(puzzle),'אבא');
    assert.equal(new Set(puzzle.selected).size,puzzle.selected.length);
    assert.equal(canUseLetterHint(puzzle,'אבא'),false);
    const store=storage(), session=createAssemblySession(data,store), run=session.start();
    run.nextQuestion(); assert.ok(run.hint()); session.save();
    const restored=createAssemblySession(data,store).start();
    assert.deepEqual(restored.exportState(),run.exportState());
});

test('guided puzzles do not offer a letter hint',()=>{
    const run=new AssemblyRun([{id:'x',hebrew:'אב',meanings:['test']}],{random:rng()});
    run.selector.getItem(ASSEMBLY,'x').weight=1.10; run.nextQuestion();
    assert.equal(run.puzzle.difficulty,'guided'); assert.equal(run.canHint,false);
    assert.equal(run.hint(),false); assert.deepEqual(run.puzzle.selected,[]);
});
