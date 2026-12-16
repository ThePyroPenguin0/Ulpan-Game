import { AdaptiveSelector } from './AdaptiveSelector.js';
import { ScoreManager } from './ScoreManager.js';
import { assessMastery } from './Mastery.js';
import { normalizeHebrewAnswer } from '../mechanics/AdvancedBinyanim.js';
import { shuffle } from '../mechanics/Matching.js';

const HISTORY_LIMIT=100;
const freshRecords=()=>({completedRuns:0,bestStars:0,bestEfficiency:null,bestScore:0,bestStreak:0,lastCompletion:null});
const validCount=n=>Number.isSafeInteger(n)&&n>=0;

export class AdvancedBinyanRun {
    constructor(units,{previousWeights=null,records=null,recentAnswers=[],random=Math.random}={}){
        if(!Array.isArray(units)||!units.length) throw new Error('Advanced binyan level has no units.');
        this.units=units;this.byId=new Map(units.map(unit=>[unit.id,unit]));this.random=random;
        const pools=[...new Set(units.map(unit=>unit.mechanic))].map(id=>({id,itemIds:units.filter(unit=>unit.mechanic===id).map(unit=>unit.id)}));
        this.selector=new AdaptiveSelector(pools,{previous:previousWeights,random});this.score=new ScoreManager();
        this.records=records?structuredClone(records):freshRecords();this.recentAnswers=recentAnswers.map(row=>({...row}));this.puzzle=null;
    }
    get unit(){return this.puzzle?this.byId.get(this.puzzle.unitId):null;}
    get finished(){return Boolean(this.puzzle?.result)&&this.selector.completed;}
    get assessment(){
        const mechanics=[...this.selector.mechanics.values()].map(m=>({id:m.id,weight:m.weight,itemIds:[...m.items.keys()]}));
        return assessMastery({history:this.recentAnswers,mechanics,completed:this.records.completedRuns>0||this.finished});
    }
    selectNext(identifying){
        const inStage=mechanicId=>identifying?mechanicId==='identify':mechanicId!=='identify';
        if(!this.units.some(unit=>unit.practiceBinyan))return this.selector.select({allow:inStage});
        // Balance completion across the three patterns and the mixed comparisons.
        // A group on cooldown yields to the next eligible group.
        const groups=new Map(), eligible=[];
        for(const mechanic of this.selector.mechanics.values()){
            if(!inStage(mechanic.id))continue;
            for(const item of mechanic.items.values()){
                const unit=this.byId.get(item.id), group=unit.practiceBinyan;
                const count=groups.get(group)??{done:0,total:0};
                count.total++;count.done+=Number(item.completed);groups.set(group,count);
                if(!item.completed&&this.selector.metrics(mechanic.id,item.id).effective>0)eligible.push(unit);
            }
        }
        const progress=unit=>{const group=groups.get(unit.practiceBinyan);return group.done/group.total;};
        const lowest=Math.min(...eligible.map(progress));
        const preferred=new Set(eligible.filter(unit=>progress(unit)===lowest).map(unit=>unit.id));
        return this.selector.select({allow:(mechanicId,id)=>inStage(mechanicId)&&(!preferred.size||preferred.has(id))});
    }
    nextQuestion(){
        if(this.puzzle&&(!this.puzzle.result||this.finished))return false;
        const identification=this.selector.mechanics.get('identify');
        const identifying=identification&&[...identification.items.values()].some(item=>!item.completed);
        const next=this.selectNext(identifying);if(!next)return false;
        const unit=this.byId.get(next.itemId);
        const expectedChoice=unit.classifications?.length?unit.classifications[Math.floor(this.random()*unit.classifications.length)]:unit.expected;
        const available=unit.kind==='choice'?unit.choices.filter(row=>
            (!unit.binyanClassification||(unit.allowedBinyanim??['piel','pual']).includes(row.id))&&
            (!unit.classifications||!['futureYou','futureShe'].includes(row.id)||row.id===expectedChoice)).map(row=>row.id):null;
        const choices=available?shuffle(available,this.random):null;
        this.puzzle={unitId:unit.id,answer:'',result:null,choices,expectedChoice:unit.kind==='choice'?expectedChoice:null};
        this.selector.present(next.mechanicId,next.itemId);return true;
    }
    append(character){if(!this.puzzle||this.puzzle.result||this.unit.kind!=='construct'||typeof character!=='string'||!/[\u05D0-\u05EA ]/u.test(character)||[...character].length!==1)return false;this.puzzle.answer+=character;return true;}
    backspace(){if(!this.puzzle||this.puzzle.result||!this.puzzle.answer)return false;this.puzzle.answer=[...this.puzzle.answer].slice(0,-1).join('');return true;}
    clear(){if(!this.puzzle||this.puzzle.result||!this.puzzle.answer)return false;this.puzzle.answer='';return true;}
    choose(choiceId){if(!this.puzzle||this.puzzle.result||this.unit.kind!=='choice'||!this.puzzle.choices.includes(choiceId))return false;this.puzzle.answer=choiceId;return this.submit()!==null;}
    submit(){
        const puzzle=this.puzzle;if(!puzzle||puzzle.result||!puzzle.answer.trim())return null;
        const unit=this.unit;const correct=unit.kind==='choice'?puzzle.answer===puzzle.expectedChoice:normalizeHebrewAnswer(puzzle.answer)===normalizeHebrewAnswer(unit.expected);
        const points=this.score.record(correct);this.selector.record(unit.mechanic,unit.id,correct);
        this.recentAnswers.push({mechanicId:unit.mechanic,itemId:unit.id,correct,assisted:false,forced:false,points});if(this.recentAnswers.length>HISTORY_LIMIT)this.recentAnswers.shift();
        puzzle.result={correct,points};if(this.finished)this.recordCompletion();return puzzle.result;
    }
    recordCompletion(){const r=this.records;r.completedRuns++;r.bestStars=Math.max(r.bestStars,this.score.stars(true));r.bestEfficiency=Math.max(r.bestEfficiency??0,this.score.efficiency);r.bestScore=Math.max(r.bestScore,this.score.score);r.bestStreak=Math.max(r.bestStreak,this.score.bestStreak);r.lastCompletion=this.score.exportState();}
    replay(){if(!this.finished)throw new Error('Finish the level before replaying.');return new AdvancedBinyanRun(this.units,{previousWeights:this.selector.exportWeights(),records:this.records,recentAnswers:this.recentAnswers,random:this.random});}
    exportState(){return{puzzle:structuredClone(this.puzzle),score:this.score.exportState(),selector:this.selector.exportState(),records:structuredClone(this.records),recentAnswers:structuredClone(this.recentAnswers)};}
    static fromState(units,state,random=Math.random){
        const r=state?.records;if(!r||!validCount(r.completedRuns)||!validCount(r.bestStars)||r.bestStars>3||!validCount(r.bestScore)||!validCount(r.bestStreak)||(r.completedRuns? !Number.isFinite(r.bestEfficiency)||r.bestEfficiency<0||r.bestEfficiency>100||!r.bestStars||!r.lastCompletion:r.bestStars!==0||r.bestEfficiency!==null||r.bestScore!==0||r.bestStreak!==0||r.lastCompletion!==null))throw new Error('Invalid advanced binyan records.');
        if(r.lastCompletion)ScoreManager.fromState(r.lastCompletion);
        const byId=new Map(units.map(unit=>[unit.id,unit]));
        if(!Array.isArray(state.recentAnswers)||state.recentAnswers.length>HISTORY_LIMIT||state.recentAnswers.some(a=>!a||!byId.has(a.itemId)||typeof a.correct!=='boolean'||a.assisted!==false||a.forced!==false||![0,100,125,150,175,200].includes(a.points)||a.correct!==(a.points>0)))throw new Error('Invalid advanced binyan history.');
        const run=new AdvancedBinyanRun(units,{records:r,recentAnswers:state.recentAnswers,random});run.score=ScoreManager.fromState(state.score);run.selector.restoreState(state.selector);
        const correctCount=[...run.selector.mechanics.values()].reduce((n,m)=>n+[...m.items.values()].reduce((sum,i)=>sum+i.correct,0),0);
        if(run.selector.clock!==run.score.attempts||correctCount!==run.score.correct)throw new Error('Advanced binyan score and coverage disagree.');
        if(state.puzzle!==null){
            const u=byId.get(state.puzzle?.unitId),p=state.puzzle;
            const expectedChoiceValid=u?.kind==='choice'&&(u.classifications?.includes(p.expectedChoice)||(!u.classifications&&p.expectedChoice===u.expected));
            // A migrated Level 6 question may still contain the original
            // third choice. New binyan questions offer the two studied patterns.
            const legacyBinyan=u?.binyanClassification&&p.choices?.includes('hitpael');
            const allowedChoiceIds=u?.kind==='choice'?u.choices.filter(row=>
                (!u.binyanClassification||legacyBinyan||(u.allowedBinyanim??['piel','pual']).includes(row.id))&&
                (!u.classifications||!['futureYou','futureShe'].includes(row.id)||row.id===p.expectedChoice)).map(row=>row.id):[];
            const validChoices=u?.kind==='choice'&&expectedChoiceValid&&Array.isArray(p.choices)&&p.choices.length===allowedChoiceIds.length&&new Set(p.choices).size===p.choices.length&&p.choices.every(id=>allowedChoiceIds.includes(id));
            const validAnswer=u?.kind==='choice'?(p.answer===''||p.choices?.includes(p.answer)):(p.answer===''||/^[\u05D0-\u05EA ]+$/u.test(p.answer));
            if(!u||!validAnswer||(u.kind==='choice'&&!validChoices)|| (u.kind==='construct'&&(p.choices!==null||p.expectedChoice!==null))||typeof p.answer!=='string'||(p.result!==null&&(!p.result||typeof p.result.correct!=='boolean'||![0,100,125,150,175,200].includes(p.result.points)||p.result.correct!==(p.result.points>0)||p.result.correct!==(u.kind==='choice'?p.answer===p.expectedChoice:normalizeHebrewAnswer(p.answer)===normalizeHebrewAnswer(u.expected)))))throw new Error('Invalid saved advanced binyan question.');
            const progress=run.selector.getItem(u.mechanic,u.id);if(progress.presentedAt===null||progress.presentedAt!==run.score.attempts-Number(Boolean(p.result)))throw new Error('Advanced binyan question and attempt count disagree.');
            if(p.result){const last=run.recentAnswers.at(-1);if(!last||last.itemId!==u.id||last.correct!==p.result.correct||last.points!==p.result.points)throw new Error('Advanced binyan history and question disagree.');}
            run.puzzle=structuredClone(p);
        }else if(run.score.attempts||run.selector.lastByItem.size)throw new Error('Missing active advanced binyan question.');
        if(run.finished&&!r.completedRuns)throw new Error('Missing advanced binyan completion record.');return run;
    }
}
