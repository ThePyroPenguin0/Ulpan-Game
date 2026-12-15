import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPualUnits, buildHitpaelUnits, HITPAEL_FORMS, PUAL_PAIRS } from '../src/mechanics/AdvancedBinyanim.js';
import { AdvancedBinyanRun } from '../src/systems/AdvancedBinyanRun.js';
import { createAdvancedBinyanSession } from '../src/systems/AdvancedBinyanSession.js';
import { Campaign, LEVELS } from '../src/systems/Campaign.js';
import { getLocale } from '../src/i18n/index.js';

const vocabulary=JSON.parse(readFileSync(new URL('../data/vocabulary.json',import.meta.url),'utf8'));
const memory=()=>{const map=new Map();return{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};};
function finish(run){let guard=0;while(!run.finished&&guard++<300){if(!run.puzzle||run.puzzle.result)assert.equal(run.nextQuestion(),true);const unit=run.unit;if(unit.kind==='choice')assert.equal(run.choose(run.puzzle.expectedChoice),true);else{run.puzzle.answer=unit.expected;run.submit();}}assert.ok(run.finished);}

test('Pu’al units use only existing transitive Pi’el curriculum verbs and checked explicit pairs',()=>{
    const units=buildPualUnits(vocabulary);
    assert.equal(PUAL_PAIRS.length,7);assert.equal(units.length,28);
    assert.equal(units.filter(u=>u.mechanic==='identify').length,7);
    assert.equal(units.filter(u=>u.mechanic==='transform').length,14);
    assert.equal(units.filter(u=>u.mechanic==='construct').length,7);
    assert.ok(units.every(u=>u.data.item.binyan==='piel'));
    assert.ok(units.every(u=>!/[?]/u.test(u.expected)));
    assert.throws(()=>buildPualUnits({...vocabulary,items:vocabulary.items.filter(i=>i.id!==PUAL_PAIRS[0].itemId)}),/Invalid Pu'al source/);
});

test('Hitpa’el units cover all eight curriculum infinitives with three-letter transformations and distinct mechanics',()=>{
    const units=buildHitpaelUnits(vocabulary);
    assert.equal(Object.keys(HITPAEL_FORMS).length,8);assert.equal(units.length,35);
    assert.equal(units.filter(u=>u.mechanic==='identify').length,16);
    assert.equal(units.filter(u=>u.mechanic==='construct').length,8);
    assert.equal(units.filter(u=>u.mechanic==='transform').length,8);
    assert.equal(units.filter(u=>u.mechanic==='compare').length,3);
    assert.throws(()=>buildHitpaelUnits({...vocabulary,items:vocabulary.items.filter(i=>i.id!==Object.keys(HITPAEL_FORMS)[0])}),/cover every Hitpa’el/);
    assert.ok(units.filter(u=>u.mechanic==='compare').every(u=>u.choices.map(c=>c.translation).join(' ').match(/improved|improve|better/iu)));
});

test('recognition coverage is complete before each level advances to construction and transformations',()=>{
    for(const units of [buildPualUnits(vocabulary),buildHitpaelUnits(vocabulary)]){
        const run=new AdvancedBinyanRun(units,{random:()=>0.61});
        while([...run.selector.mechanics.get('identify').items.values()].some(item=>!item.completed)){
            if(!run.puzzle||run.puzzle.result)assert.equal(run.nextQuestion(),true);
            assert.equal(run.unit.mechanic,'identify');assert.equal(run.choose(run.puzzle.expectedChoice),true);
        }
        assert.equal(run.nextQuestion(),true);assert.notEqual(run.unit.mechanic,'identify');
    }
});

test('future Hitpa’el ambiguity presents separate second-masculine and third-feminine labels, one per question',()=>{
    const units=buildHitpaelUnits(vocabulary).filter(unit=>unit.formClassification);
    const run=new AdvancedBinyanRun(units,{random:()=>0.99});
    assert.equal(run.nextQuestion(),true);
    assert.ok(['futureYou','futureShe'].includes(run.puzzle.expectedChoice));
    assert.equal(run.puzzle.choices.filter(id=>['futureYou','futureShe'].includes(id)).length,1);
    assert.ok(run.puzzle.choices.includes(run.puzzle.expectedChoice));
    const restored=AdvancedBinyanRun.fromState(units,run.exportState(),()=>0.99);
    assert.deepEqual(restored.puzzle.choices,run.puzzle.choices);
});

for(const [level,build] of [[6,buildPualUnits],[7,buildHitpaelUnits]]){
    test(`Level ${level} positive-only scoring, full coverage, replay, and save restoration`,()=>{
        const units=build(vocabulary);const run=new AdvancedBinyanRun(units,{random:()=>.41});
        assert.equal(run.nextQuestion(),true);const unit=run.unit;
        if(unit.kind==='choice')run.choose(unit.choices.find(c=>c.id!==unit.expected).id);else{run.puzzle.answer='שגוי';run.submit();}
        assert.equal(run.score.score,0);assert.equal(run.selector.completedCount,0);
        finish(run);assert.equal(run.selector.completedCount,units.length);assert.equal(run.records.completedRuns,1);
        assert.equal(run.replay().selector.completedCount,0);
        const storage=memory();let session=createAdvancedBinyanSession(level,units,storage);const partial=session.start();partial.nextQuestion();session.save();
        session=createAdvancedBinyanSession(level,units,storage);assert.equal(session.start().puzzle.unitId,partial.puzzle.unitId);
        assert.throws(()=>AdvancedBinyanRun.fromState(units,{...partial.exportState(),puzzle:{...partial.puzzle,unitId:'bogus'}}),/Invalid saved/);
    });
}

test('Levels 6 and 7 are registered for sequential and debug play',()=>{
    assert.equal(LEVELS.find(l=>l.id===6).scene,'PualScene');assert.equal(LEVELS.find(l=>l.id===7).scene,'HitpaelScene');
    const makeCampaign=debug=>{const c=new Campaign(LEVELS,{debugUnlock:debug});for(const id of [6,7])c.register(id,{summary:()=>({started:false,completed:false,mastered:false,stars:0})});return c;};
    const normal=makeCampaign(false),debug=makeCampaign(true);
    assert.equal(normal.canEnter(6),false);assert.equal(normal.canEnter(7),false);
    assert.equal(debug.canEnter(6),true);assert.equal(debug.canEnter(7),true);
});

test('new Level 6 and 7 interface strings exist in all five supported languages',()=>{
    for(const code of ['en','de','ru','es','tr']){const ui=getLocale({get:()=>code,set(){}}).ui;assert.ok(ui.advancedTitle6);assert.ok(ui.advancedTitle7);assert.equal(typeof ui.advancedSuccess,'function');assert.ok(ui.advancedComplete6);assert.ok(ui.advancedComplete7);}
});
