import { bindViewport, textResolution } from '../utils/Viewport.js';
import { getLocale } from '../i18n/index.js';
import { createLevelHud, completionMessage } from './LevelHud.js';
import { DIFFICULTIES, normalizeWord } from '../mechanics/LetterAssembly.js';

const Phaser = window.Phaser;
const isolate = text => `\u2067${text}\u2069`;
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
        this.locale = getLocale(this.registry);
        const { ui } = this.locale;
        this.button(75,22,130,32,ui.back, () => this.scene.start('PyramidScene'));
        this.label(480,20,ui.assembly,26,'#f4f7fb',false,650);
        this.hud = createLevelHud(this);
        if (!this.run.puzzle) { this.run.nextQuestion(); this.persist(); }
        else this.hud.showSaveStatus(this.session);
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
    persist() { this.session.save(); this.hud.showSaveStatus(this.session); }
    change(action) { if (action()) { this.persist(); this.render(); } }
    render() {
        for (const obj of this.dynamic) obj.destroy();
        this.dynamic = [];
        const { ui, meanings } = this.locale;
        const p = this.run.puzzle;
        const number = this.run.score.attempts + (p?.result ? 0 : 1);
        this.hud.update(this.run, `${ui.question} ${number}`);
        if (!p) { this.label(480,270,ui.noWord,20,'#f3d5a4',true); return; }
        const item = this.run.item;
        const translation = meanings(item).join(' / ');
        const settings = DIFFICULTIES[p.difficulty];
        const target = [...normalizeWord(item.hebrew)];
        const submitted = Boolean(p.result);
        const hint = settings.lengthHint ? ui.length(target.length) : ui.hidden;
        this.label(480,133,ui.build,19,'#a9c4d8',true);
        this.label(480,166,translation,32,'#f4f7fb',true);
        const first = settings.firstHint ? `   |   ${ui.first}: ${isolate(target[0])}` : '';
        this.label(480,195,`${ui.difficulty[p.difficulty]}   |   ${hint}${first}`,16,'#a9c4d8',true);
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
            const controls = [
                [ui.right,()=>this.change(()=>{ if(!this.run.move(this.focus,-1)) return false; this.focus--; return true; }),focused&&this.focus>0],
                [ui.left,()=>this.change(()=>{ if(!this.run.move(this.focus,1)) return false; this.focus++; return true; }),focused&&this.focus<p.selected.length-1],
                [ui.remove,()=>this.change(()=>{ if(!this.run.remove(this.focus)) return false; this.focus=-1; return true; }),focused],
                [ui.undo,()=>this.change(()=>{ this.focus=-1; return this.run.remove(p.selected.length-1); }),p.selected.length>0],
                [ui.clear,()=>this.change(()=>{ this.focus=-1; return this.run.clear(); }),p.selected.length>0]
            ];
            if (p.difficulty !== 'guided') controls.push([ui.letterHint,
                ()=>this.change(()=>{ const changed=this.run.hint(); if(changed)this.focus=-1; return changed; }),this.run.canHint]);
            const step = controls.length === 6 ? 136 : 135;
            controls.forEach(([label,action,enabled],index)=>this.button(
                480+(index-(controls.length-1)/2)*step,290,125,30,label,action,{dynamic:true,enabled}));
            const columns = Math.min(14, Math.max(1, Math.ceil(p.letters.length/Math.ceil(p.letters.length/14))));
            const rows=Math.ceil(p.letters.length/columns), tileStep=Math.min(55,840/columns), rowHeight=Math.min(47,100/rows);
            p.letters.forEach((letter,i)=>{
                const row=Math.floor(i/columns), col=i%columns, count=Math.min(columns,p.letters.length-row*columns);
                const x=480+(col-(count-1)/2)*tileStep, y=344+row*rowHeight;
                this.button(x,y,tileStep-5,rowHeight-4,this.char(letter),()=>this.change(()=>{ const ok=this.run.select(i); if(ok)this.focus=-1; return ok; }),{dynamic:true,enabled:!p.selected.includes(i),fill:C.tile,size:Math.min(26,rowHeight-9)});
            });
            this.label(480,438,ui.edit,16,'#a9c4d8',true);
            this.button(480,482,220,39,ui.submit,()=>this.change(()=>Boolean(this.run.submit())),{dynamic:true,enabled:p.selected.length>0,size:20});
        } else {
            this.label(480,323,p.result.correct ? ui.success(p.result.points) : ui.compare,23,p.result.correct?'#a5ecc0':'#f3d5a4',true);
            this.label(480,364,`${ui.spelling}: ${isolate(target.join(''))}`,29,'#f4f7fb',true);
            this.label(480,400,translation,20,'#a9c4d8',true);
            if(this.run.finished) this.label(480,438,completionMessage(this.run,ui),19,'#a5ecc0',true);
            this.button(480,482,240,39,this.run.finished ? ui.replay : ui.nextQuestion,()=>{
                if(this.run.finished) this.run=this.session.replace(this.run.replay());
                this.focus=-1;
                if(this.run.nextQuestion()) { this.persist(); this.render(); }
            },{dynamic:true,size:20});
        }
    }
    char(letter) { return letter===' '?this.locale.ui.space:isolate(letter); }
}
