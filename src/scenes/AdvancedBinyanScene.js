import { bindViewport,textResolution,fitText } from '../utils/Viewport.js';
import { getLocale } from '../i18n/index.js';
import { createLevelHud } from './LevelHud.js';
import { formatPielForm } from '../mechanics/Piel.js';

const Phaser=window.Phaser;
const ALPHABET=[...'אבגדהוזחטיכלמנסעפצקרשת'];
const C={tile:0x294761,active:0x386dc0,border:0x46647a};
const isolate=text=>`\u2067${text}\u2069`;

class AdvancedBinyanScene extends Phaser.Scene{
    constructor(levelId,key){super(key);this.levelId=levelId;}
    create(){
        this.cameras.main.setBackgroundColor('#182433');bindViewport(this);
        const campaign=this.registry.get('campaign');if(!campaign?.canEnter(this.levelId)){this.scene.start('PyramidScene');return;}
        this.session=campaign.getSession(this.levelId);this.run=this.session.start();this.locale=getLocale(this.registry);this.dynamic=[];
        this.button(75,22,130,32,this.locale.ui.advancedBack,()=>this.scene.start('PyramidScene'));
        this.label(480,20,this.title(),24,'#f4f7fb',false,900);this.hud=createLevelHud(this);
        if(!this.run.puzzle){this.run.nextQuestion();this.persist();}else this.hud.showSaveStatus(this.session);
        this.keyboardHandler=event=>this.handleKeyboard(event);this.input.keyboard.on('keydown',this.keyboardHandler);this.events.once('shutdown',()=>this.input.keyboard.off('keydown',this.keyboardHandler));this.render();
    }
    title(){return this.levelId===6?this.locale.ui.advancedTitle6:this.locale.ui.advancedTitle7;}
    style(size,color='#f4f7fb'){return{fontFamily:'Arial, sans-serif',fontSize:`${size}px`,color,resolution:textResolution(this.cameras.main.zoom),align:'center'};}
    label(x,y,value,size=20,color='#f4f7fb',dynamic=false,maxWidth=900){const label=this.add.text(x,y,value,this.style(size,color)).setOrigin(.5);fitText(label,value,maxWidth);if(dynamic)this.dynamic.push(label);return label;}
    button(x,y,width,height,text,callback,{dynamic=false,fill=C.active,size=17}={}){const bg=this.add.rectangle(x,y,width,height,fill).setStrokeStyle(1,C.border);this.label(x,y,text,size,'#f4f7fb',dynamic,width-8);if(dynamic)this.dynamic.push(bg);bg.setInteractive({useHandCursor:true}).on('pointerdown',callback);}
    persist(){this.session.save();this.hud.showSaveStatus(this.session);}
    change(action){if(action()){this.persist();this.render();}}
    handleKeyboard(event){if(event.key==='Backspace'){event.preventDefault();this.change(()=>this.run.backspace());return;}if(event.key===' '){event.preventDefault();this.change(()=>this.run.append(' '));return;}if([...event.key].length===1&&/^[\u05D0-\u05EA]$/u.test(event.key))this.change(()=>this.run.append(event.key));}
    render(){
        for(const object of this.dynamic)object.destroy();this.dynamic=[];
        const ui=this.locale.ui,p=this.run.puzzle,unit=this.run.unit;
        this.hud.update(this.run,`${ui.advancedQuestion} ${this.run.score.attempts+(p?.result?0:1)}`);
        if(!unit){this.label(480,270,ui.advancedNoContent,20,'#f3d5a4',true);return;}
        const stage=unit.mechanic==='identify'?ui.advancedIdentify:ui.advancedConstruct;
        this.label(480,116,stage,14,'#739fd2',true,920);
        const isHebrew=/[\u05D0-\u05EA]/u.test(unit.question);
        this.label(480,155,unit.question,unit.question.length>46?23:31,'#f4f7fb',true,900);
        const clue=unit.binyanClassification?ui.advancedIdentifyBinyan:unit.binyanConstruction
            ?ui.advancedBuildBinyan(ui.advancedBinyanNames[unit.practiceBinyan],formatPielForm(unit.formCue,ui.pielGrammar)):unit.clue;
        this.label(480,199,clue,17,'#a9c4d8',true,900);
        if(unit.item&&(!unit.binyanClassification||p.result))this.label(480,229,this.locale.meanings(unit.item).join(' / '),16,'#a9c4d8',true,860);
        if(unit.data?.item&&(!unit.binyanClassification||p.result))this.label(480,229,this.locale.meanings(unit.data.item).join(' / '),16,'#a9c4d8',true,860);
        if(unit.kind==='choice'){
            const options=p.choices.map(id=>unit.choices.find(row=>row.id===id)).filter(Boolean);
            options.forEach((option,index)=>{
                const y=281+index*54;
                const optionText=unit.binyanClassification?ui.advancedBinyanNames[option.id]:unit.formClassification?ui.pielFormNames[option.id]:(isHebrew?isolate(option.text):option.text);
                this.button(480,y,720,45,optionText,()=>this.change(()=>this.run.choose(option.id)),{dynamic:true,size:unit.comparison?24:20});
                if(p.result&&!unit.binyanClassification&&option.translation)this.label(480,y+25,option.translation+(option.explanation?` - ${option.explanation}`:''),13,'#a9c4d8',true,800);
            });
            if(p.result){
                if(unit.binyanClassification)this.label(480,420,`${ui.advancedCorrect}: ${ui.advancedBinyanNames[unit.expected]}`,17,'#f4f7fb',true,850);
                const correct=p.result.correct?ui.advancedSuccess(p.result.points):ui.advancedRetry;
                this.label(480,453,correct,18,p.result.correct?'#a5ecc0':'#f3d5a4',true,850);
                if(unit.comparison)this.label(480,478,ui.advancedTranslations,13,'#a9c4d8',true,800);
                this.button(480,501,230,34,this.run.finished?ui.replay:ui.advancedNext,()=>this.advance(),{dynamic:true,size:18});
            }
            return;
        }
        const y=unit.item?270:251;const answer=this.add.rectangle(480,y,510,42,0x202f40).setStrokeStyle(1,C.border);this.dynamic.push(answer);
        this.label(480,y,isolate(p.answer||'.'),26,p.result?.correct?'#a5ecc0':'#f4f7fb',true,490);
        if(p.result){this.label(480,y+40,p.result.correct?ui.advancedSuccess(p.result.points):ui.advancedRetry,17,p.result.correct?'#a5ecc0':'#f3d5a4',true);this.label(480,y+69,`${ui.advancedCorrect}: ${isolate(unit.expected)}`,21,'#f4f7fb',true);if(unit.forms)this.label(480,y+92,`${ui.advancedRoot}: ${isolate(unit.forms.root.join('־'))}  →  ${isolate(unit.expected)}`,15,'#a9c4d8',true);if(this.run.finished)this.label(480,474,this.levelId===6?ui.advancedComplete6:ui.advancedComplete7,17,'#a5ecc0',true);this.button(480,501,230,34,this.run.finished?ui.replay:ui.advancedNext,()=>this.advance(),{dynamic:true,size:18});return;}
        for(let row=0;row<3;row++){const letters=ALPHABET.slice(row*9,row*9+9);letters.forEach((letter,column)=>{const x=480+(column-(letters.length-1)/2)*67;this.button(x,335+row*35,61,30,isolate(letter),()=>this.change(()=>this.run.append(letter)),{dynamic:true,fill:C.tile,size:20});});}
        this.button(350,449,120,30,ui.advancedClear,()=>this.change(()=>this.run.clear()),{dynamic:true,fill:C.tile,size:15});this.button(480,449,110,30,ui.advancedBackspace,()=>this.change(()=>this.run.backspace()),{dynamic:true,fill:C.tile,size:17});this.button(610,449,120,30,ui.advancedSpace,()=>this.change(()=>this.run.append(' ')),{dynamic:true,fill:C.tile,size:15});this.button(480,489,220,34,ui.advancedSubmit,()=>this.change(()=>Boolean(this.run.submit())),{dynamic:true,size:18});
    }
    advance(){if(this.run.finished)this.run=this.session.replace(this.run.replay());if(this.run.nextQuestion()){this.persist();this.render();}}
}
export class PualScene extends AdvancedBinyanScene{constructor(){super(6,'PualScene');}}
export class HitpaelScene extends AdvancedBinyanScene{constructor(){super(7,'HitpaelScene');}}
