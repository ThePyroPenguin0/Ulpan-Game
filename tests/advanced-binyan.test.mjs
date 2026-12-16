import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPualUnits, buildHitpaelUnits, buildLevel7BinyanUnits, HITPAEL_FORMS, PUAL_PAIRS } from '../src/mechanics/AdvancedBinyanim.js';
import { AdvancedBinyanRun } from '../src/systems/AdvancedBinyanRun.js';
import { createAdvancedBinyanSession } from '../src/systems/AdvancedBinyanSession.js';
import { Campaign, LEVELS } from '../src/systems/Campaign.js';
import { getLocale } from '../src/i18n/index.js';
import { SaveStore } from '../src/systems/SaveStore.js';

const vocabulary=JSON.parse(readFileSync(new URL('../data/vocabulary.json',import.meta.url),'utf8'));
const pielForms=JSON.parse(readFileSync(new URL('../data/piel-forms.json',import.meta.url),'utf8'));
const level7=()=>buildLevel7BinyanUnits(vocabulary,pielForms);
const memory=()=>{const map=new Map();return{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};};
function finish(run){let guard=0;while(!run.finished&&guard++<300){if(!run.puzzle||run.puzzle.result)assert.equal(run.nextQuestion(),true);const unit=run.unit;if(unit.kind==='choice')assert.equal(run.choose(run.puzzle.expectedChoice),true);else{run.puzzle.answer=unit.expected;run.submit();}}assert.ok(run.finished);}

test('Pu’al units use only existing transitive Pi’el curriculum verbs and checked explicit pairs',()=>{
    const units=buildPualUnits(vocabulary);
    assert.equal(PUAL_PAIRS.length,7);assert.equal(units.length,35);
    assert.equal(units.filter(u=>u.mechanic==='identify').length,14);
    assert.equal(units.filter(u=>u.mechanic==='transform').length,14);
    assert.equal(units.filter(u=>u.mechanic==='construct').length,7);
    assert.ok(units.every(u=>u.data.item.binyan==='piel'));
    assert.ok(units.every(u=>!/[?]/u.test(u.expected)));
    assert.throws(()=>buildPualUnits({...vocabulary,items:vocabulary.items.filter(i=>i.id!==PUAL_PAIRS[0].itemId)}),/Invalid Pu'al source/);
});

test('Level 6 asks for the binyan of both active and passive words',()=>{
    const units=buildPualUnits(vocabulary);
    const identify=units.filter(u=>u.mechanic==='identify');
    assert.equal(identify.filter(u=>u.expected==='piel').length,7);
    assert.equal(identify.filter(u=>u.expected==='pual').length,7);
    for(const unit of identify) {
        assert.ok(unit.binyanClassification);
        assert.ok(unit.question===unit.data.active||unit.question===unit.data.passive);
    }
    const run=new AdvancedBinyanRun(units);
    assert.ok(run.nextQuestion());
    assert.deepEqual([...run.puzzle.choices].sort(),['piel','pual']);
});

test('Level 6 migrates the original save and retains its active answer',()=>{
    const units=buildPualUnits(vocabulary), storage=memory();
    const oldUnits=units.filter(u=>!u.additionalIdentification).map(u=>u.binyanClassification
        ? {...u,binyanClassification:false,choices:u.legacyChoices}:u);
    const signature=JSON.stringify(oldUnits.map(u=>[u.id,u.kind,u.mechanic,u.expected,u.question,u.clue,
        u.item?.hebrew,u.item?.meanings,u.forms,u.data,u.choices]));
    const oldStore=new SaveStore('level6',signature,storage);
    const oldRun=new AdvancedBinyanRun(oldUnits);
    assert.ok(oldRun.nextQuestion());
    assert.ok(oldRun.choose('hitpael'));
    const state=oldRun.exportState();
    for(const group of state.selector.mechanics) for(const row of group.items) delete row.lastAnswerCorrect;
    assert.ok(oldStore.save(state));
    const session=createAdvancedBinyanSession(6,units,storage), migrated=session.start();
    assert.equal(session.warning,false);
    assert.equal(migrated.puzzle.answer,'hitpael');
    assert.equal(migrated.score.attempts,1);
    assert.equal(migrated.selector.total,35);
    assert.ok(session.save());
    assert.ok(storage.getItem(oldStore.key));
    assert.equal(createAdvancedBinyanSession(6,units,storage).start().puzzle.answer,'hitpael');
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

test('Level 7 covers Pi’el, Pu’al and Hitpa’el in recognition and production',()=>{
    const units=level7();
    const expected={piel:9,pual:7,hitpael:8};
    for(const [binyan,count] of Object.entries(expected)){
        const recognition=units.filter(u=>u.practiceBinyan===binyan&&u.binyanClassification);
        const production=units.filter(u=>u.practiceBinyan===binyan&&u.kind==='construct');
        assert.equal(recognition.length,count);
        assert.ok(production.length>=count);
        assert.ok(recognition.every(u=>u.allowedBinyanim.includes(binyan)));
    }
    assert.equal(units.filter(u=>u.binyanConstruction&&u.practiceBinyan==='piel').length,9);
    assert.equal(units.filter(u=>u.binyanConstruction&&u.practiceBinyan==='pual').length,7);
    const run=new AdvancedBinyanRun(units,{random:()=>0.61});
    const firstThree=[];
    for(let i=0;i<3;i++){
        assert.ok(run.nextQuestion());firstThree.push(run.unit.practiceBinyan);
        assert.deepEqual([...run.puzzle.choices].sort(),['hitpael','piel','pual']);
        run.choose(run.puzzle.expectedChoice);
    }
    assert.deepEqual([...firstThree].sort(),['hitpael','piel','pual']);
});

test('Level 7 migrates the original Hitpa’el save and preserves its progress',()=>{
    const oldUnits=buildHitpaelUnits(vocabulary), storage=memory();
    const signature=JSON.stringify(oldUnits.map(u=>[u.id,u.kind,u.mechanic,u.expected,u.question,u.clue,
        u.item?.hebrew,u.item?.meanings,u.forms,u.data,u.choices]));
    const oldStore=new SaveStore('level7',signature,storage);
    const oldRun=new AdvancedBinyanRun(oldUnits);
    assert.ok(oldRun.nextQuestion());
    assert.ok(oldRun.choose(oldRun.puzzle.expectedChoice));
    assert.ok(oldStore.save(oldRun.exportState()));
    const units=level7(), session=createAdvancedBinyanSession(7,units,storage), run=session.start();
    assert.equal(session.warning,false);
    assert.equal(run.score.score,oldRun.score.score);
    assert.equal(run.selector.completedCount,1);
    assert.equal(run.selector.total,67);
    assert.ok(session.save());
    assert.ok(storage.getItem(oldStore.key));
    assert.equal(createAdvancedBinyanSession(7,units,storage).start().selector.completedCount,1);
});

test('mixed construction questions restore with their requested binyan and form',()=>{
    const units=level7(), run=new AdvancedBinyanRun(units,{random:()=>0.41});
    const checked=new Set();
    for(let i=0;i<200&&!run.finished;i++){
        if(!run.puzzle||run.puzzle.result)assert.ok(run.nextQuestion());
        const unit=run.unit;
        if(unit.binyanConstruction&&!checked.has(unit.practiceBinyan)){
            assert.ok(['piel','pual'].includes(unit.practiceBinyan));
            assert.ok(['pastHe','futureHe'].includes(unit.formCue));
            run.append('א');
            const restored=AdvancedBinyanRun.fromState(units,run.exportState());
            assert.equal(restored.unit.formCue,unit.formCue);
            assert.equal(restored.unit.practiceBinyan,unit.practiceBinyan);
            assert.equal(restored.puzzle.answer,'א');
            run.clear();checked.add(unit.practiceBinyan);
        }
        if(unit.kind==='choice')run.choose(run.puzzle.expectedChoice);
        else{run.puzzle.answer=unit.expected;run.submit();}
    }
    assert.deepEqual([...checked].sort(),['piel','pual']);
});

test('recognition coverage is complete before each level advances to construction and transformations',()=>{
    for(const units of [buildPualUnits(vocabulary),level7()]){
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

for(const [level,build] of [[6,buildPualUnits],[7,level7]]){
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
    for(const code of ['en','de','ru','es','tr']){const ui=getLocale({get:()=>code,set(){}}).ui;assert.ok(ui.advancedTitle6);assert.ok(ui.advancedTitle7);assert.ok(ui.levels[7].short);assert.ok(ui.advancedIdentifyBinyan);assert.ok(ui.advancedBinyanNames.pual);assert.equal(typeof ui.advancedBuildBinyan,'function');assert.equal(typeof ui.advancedSuccess,'function');assert.ok(ui.advancedComplete6);assert.ok(ui.advancedComplete7);}
});
