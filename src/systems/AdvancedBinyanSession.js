import { SaveStore } from './SaveStore.js';
import { LevelSession } from './Campaign.js';
import { AdvancedBinyanRun } from './AdvancedBinyanRun.js';
import { extendAdaptiveState, unitPools } from './AdaptiveSelector.js';

const contentSignature = units => JSON.stringify(units.map(unit => {
    const row = [unit.id, unit.kind, unit.mechanic, unit.expected, unit.question, unit.clue,
        unit.item?.hebrew, unit.item?.meanings, unit.forms, unit.data, unit.choices];
    if (unit.binyanConstruction) row.push([unit.practiceBinyan, unit.formCue]);
    return row;
}));

export function createAdvancedBinyanSession(levelId,units,storage){
    const signature=contentSignature(units);
    const oldUnits=levelId===6?units.filter(unit=>!unit.additionalIdentification)
        .map(unit=>unit.binyanClassification?{...unit,choices:unit.legacyChoices}:unit)
        :levelId===7&&units.some(unit=>unit.additionalPractice)?units.filter(unit=>!unit.additionalPractice):null;
    const legacy=oldUnits?{
        store:new SaveStore('level'+levelId,contentSignature(oldUnits),storage),
        upgrade:state=>({...state,selector:extendAdaptiveState(unitPools(units),unitPools(oldUnits),state.selector)})
    }:null;
    return new LevelSession({
        store:new SaveStore(`level${levelId}`,signature,storage),
        legacy,
        create:()=>new AdvancedBinyanRun(units),
        restore:state=>AdvancedBinyanRun.fromState(units,state),
        summarize:run=>({completed:run.assessment.completed,mastered:run.assessment.mastered,started:run.score.attempts>0,stars:run.records.bestStars,bestEfficiency:run.records.bestEfficiency,coverage:{done:run.selector.completedCount,total:run.selector.total}})
    });
}
