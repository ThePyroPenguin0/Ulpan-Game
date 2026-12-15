import { SaveStore } from './SaveStore.js';
import { LevelSession } from './Campaign.js';
import { AdvancedBinyanRun } from './AdvancedBinyanRun.js';

export function createAdvancedBinyanSession(levelId,units,storage){
    const signature=JSON.stringify(units.map(unit=>[unit.id,unit.kind,unit.mechanic,unit.expected,unit.question,unit.clue,unit.item?.hebrew,unit.item?.meanings,unit.forms,unit.data,unit.choices]));
    return new LevelSession({
        store:new SaveStore(`level${levelId}`,signature,storage),
        create:()=>new AdvancedBinyanRun(units),
        restore:state=>AdvancedBinyanRun.fromState(units,state),
        summarize:run=>({completed:run.assessment.completed,mastered:run.assessment.mastered,started:run.score.attempts>0,stars:run.records.bestStars,bestEfficiency:run.records.bestEfficiency,coverage:{done:run.selector.completedCount,total:run.selector.total}})
    });
}
