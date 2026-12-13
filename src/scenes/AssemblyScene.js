import { bindViewport, textResolution } from '../utils/Viewport.js';
import { MASTERY_RULES, formatVariety } from '../systems/Mastery.js';
import { DIFFICULTIES, normalizeWord, answerText } from '../mechanics/LetterAssembly.js';

const Phaser = window.Phaser;
const isolate = text => `\u2067${text}\u2069`;
const percent = n => n === null ? '—' : `${n.toFixed(1)}%`;
const stars = n => '★'.repeat(n) + '☆'.repeat(3-n);
const C = { tile: 0x294761, active: 0x386dc0, border: 0x46647a, done: 0x246048, disabled: 0x202f40 };

export default class AssemblyScene extends Phaser.Scene {
    constructor() { super('AssemblyScene'); }
    create() {
        this.cameras.main.setBackgroundColor('#182433');
        bindViewport(this);
        const campaign = this.registry.get('campaign');
        if (!campaign?.canEnter(2)) { this.scene.start('PyramidScene'); return; }
        this.session = campaign.getSession(2);
        this.run = this.session.start();
        this.dynamic = [];
        this.focus = -1;
        this.button(75,22,130,32,'‹ Pyramid', () => this.scene.start('PyramidScene'));
        this.label(480,20,'LEVEL 2  /  LETTER ASSEMBLY',26);
        this.hud = this.label(480,48,'',19);
        this.progress = this.label(480,73,'',18,'#a9c4d8');
        this.assessmentHud = this.label(480,98,'',15,'#a9c4d8');
        this.saveStatus = this.label(480,529,'',13,'#a9c4d8');
        if (!this.run.puzzle) { this.run.nextQuestion(); this.persist(); }
        else this.showSaveStatus();
        this.render();
    }
    style(size,color='#f4f7fb') { return { fontFamily:'Arial, sans-serif', fontSize:`${size}px`, color, resolution:textResolution(this.cameras.main.zoom), align:'center' }; }
    label(x,y,value,size=20,color='#f4f7fb',dynamic=false,maxWidth=900) {
        const label = this.add.text(x,y,value,this.style(size,color)).setOrigin(0.5);
        if (label.width > maxWidth) label.setScale(maxWidth / label.width);
        if (dynamic) this.dynamic.push(label);
        return label;
    }
    button(x,y,w,h,text,fn,{dynamic=false,enabled=true,fill=C.active,size=17}={}) {
        const bg = this.add.rectangle(x,y,w,h,enabled?fill:C.disabled).setStrokeStyle(1,C.border);
        const label = this.label(x,y,text,size,enabled?'#f4f7fb':'#8496a8',dynamic,w-8);
        if (dynamic) this.dynamic.push(bg);
        if (enabled) bg.setInteractive({useHandCursor:true}).on('pointerdown',fn);
        return {bg,label};
    }
    showSaveStatus() {
        this.saveStatus.setText(this.session.notice || 'Current session resumed.');
        this.saveStatus.setColor(this.session.warning?'#f3d5a4':'#a9c4d8');
    }
    persist() { this.session.save(); this.showSaveStatus(); }
    updateHud() {
        const {score,selector,records} = this.run;
        this.hud.setText(`Score: ${score.score}   |   Streak: ${score.streak}   |   Next: +${score.nextPoints}   |   Efficiency: ${percent(score.efficiency)}`);
        this.progress.setText(`Question ${score.attempts + (this.run.puzzle?.result ? 0 : 1)}   |   Coverage: ${selector.completedCount}/${selector.total}   |   Accuracy: ${percent(score.accuracy)}${records.completedRuns ? `   |   Best: ${stars(records.bestStars)}` : ''}`);
        const {proficiency:[p],recent,mastered,completed} = this.run.assessment;
        const practice = p.enoughAttempts ? `${p.correct}/${MASTERY_RULES.proficiencyWindow} correct${p.proficient?' (proficient)':''}` : `${p.attempts}/${MASTERY_RULES.proficiencyWindow} independent attempts`;
        this.assessmentHud.setText(`${practice}   |   ${formatVariety(p)}   |   Recent score: ${recent.enoughAttempts?percent(recent.efficiency):`${recent.attempts}/${recent.requiredAttempts} attempts`}   |   ${mastered?'Mastered':completed?'Completed':'In progress'}`).setColor(mastered?'#a5ecc0':'#a9c4d8');
    }
    change(action) { if (action()) { this.persist(); this.render(); } }
    render() {
        for (const obj of this.dynamic) obj.destroy();
        this.dynamic = [];
        this.updateHud();
        const p = this.run.puzzle;
        if (!p) { this.label(480,270,'No eligible vocabulary. Check the content pool.',20,'#f3d5a4',true); return; }
        const item = this.run.item;
        const settings = DIFFICULTIES[p.difficulty];
        const target = [...normalizeWord(item.hebrew)];
        const submitted = Boolean(p.result);
        const hint = settings.lengthHint ? `${target.length} characters` : 'Length hidden';
        this.label(480,133,'Build the Hebrew word for:',19,'#a9c4d8',true);
        this.label(480,166,item.meanings.join(' / '),32,'#f4f7fb',true);
        this.label(480,195,`${p.difficulty.toUpperCase()}   |   ${hint}${settings.firstHint?`   |   First letter: ${isolate(target[0])}`:''}`,16,'#a9c4d8',true);
        // The first selected character is rightmost. Individual tiles avoid BiDi reordering.
        const slots = settings.lengthHint ? Math.max(target.length,p.selected.length) : Math.max(1,p.selected.length);
        const step = Math.min(57,840/slots), width = step-5;
        for (let pos=0;pos<slots;pos++) {
            const x=480+(slots-1-2*pos)*step/2;
            const chosen = p.selected[pos];
            if (chosen === undefined) {
                const bg=this.add.rectangle(x,244,width,45,C.disabled).setStrokeStyle(1,C.border); this.dynamic.push(bg);
                this.label(x,244,'·',24,'#8496a8',true,width-5);
            } else {
                this.button(x,244,width,45,this.char(p.letters[chosen]),()=>{ this.focus=pos; this.render(); },{dynamic:true,enabled:!submitted,fill:this.focus===pos?C.active:C.tile,size:27});
            }
        }
        if (!submitted) {
            const focused = this.focus >= 0 && this.focus < p.selected.length;
            this.button(210,290,125,30,'Move right',()=>this.change(()=>{ if(!this.run.move(this.focus,-1)) return false; this.focus--; return true; }),{dynamic:true,enabled:focused&&this.focus>0});
            this.button(345,290,125,30,'Move left',()=>this.change(()=>{ if(!this.run.move(this.focus,1)) return false; this.focus++; return true; }),{dynamic:true,enabled:focused&&this.focus<p.selected.length-1});
            this.button(480,290,125,30,'Remove',()=>this.change(()=>{ if(!this.run.remove(this.focus)) return false; this.focus=-1; return true; }),{dynamic:true,enabled:focused});
            this.button(615,290,125,30,'Undo last',()=>this.change(()=>{ this.focus=-1; return this.run.remove(p.selected.length-1); }),{dynamic:true,enabled:p.selected.length>0});
            this.button(750,290,125,30,'Clear',()=>this.change(()=>{ this.focus=-1; return this.run.clear(); }),{dynamic:true,enabled:p.selected.length>0});
            const columns = Math.min(14, Math.max(1, Math.ceil(p.letters.length/Math.ceil(p.letters.length/14))));
            const rows=Math.ceil(p.letters.length/columns), tileStep=Math.min(55,840/columns), rowHeight=Math.min(47,100/rows);
            p.letters.forEach((letter,i)=>{
                const row=Math.floor(i/columns), col=i%columns, count=Math.min(columns,p.letters.length-row*columns);
                const x=480+(col-(count-1)/2)*tileStep, y=344+row*rowHeight;
                this.button(x,y,tileStep-5,rowHeight-4,this.char(letter),()=>this.change(()=>{ const ok=this.run.select(i); if(ok)this.focus=-1; return ok; }),{dynamic:true,enabled:!p.selected.includes(i),fill:C.tile,size:Math.min(26,rowHeight-9)});
            });
            this.label(480,438,'Your answer fills right to left. Select an assembled tile to edit it.',16,'#a9c4d8',true);
            this.button(480,482,220,39,'Submit',()=>this.change(()=>Boolean(this.run.submit())),{dynamic:true,enabled:p.selected.length>0,size:20});
        } else {
            this.label(480,323,p.result.correct?`Correct! +${p.result.points} points`:'Not quite. Compare your spelling with the correct answer.',23,p.result.correct?'#a5ecc0':'#f3d5a4',true);
            this.label(480,364,`Correct spelling: ${isolate(target.join(''))}`,29,'#f4f7fb',true);
            this.label(480,400,item.meanings.join(' / '),20,'#a9c4d8',true);
            if(this.run.finished) this.label(480,438,`Vocabulary pool complete! ${stars(this.run.score.stars(true))}   |   ${this.run.assessment.mastered?'Mastered!':'Replay to improve mastery.'}`,19,'#a5ecc0',true);
            this.button(480,482,240,39,this.run.finished?'Play again':'Next question',()=>{
                if(this.run.finished) this.run=this.session.replace(this.run.replay());
                this.focus=-1;
                if(this.run.nextQuestion()) { this.persist(); this.render(); }
            },{dynamic:true,size:20});
        }
    }
    char(letter) { return letter===' '?'Space':isolate(letter); }
}
