import { normalizeWord } from './LetterAssembly.js';
import { buildPielUnits } from './Piel.js';

// Every Pu'al row is anchored to an existing Pi'el curriculum infinitive. The
// sentence examples use ordinary curriculum vocabulary and each passive form
// is explicitly authored; no conjugator or blanket pattern inference is used.
export const PUAL_PAIRS = Object.freeze([
    { itemId:'infinitive_1c645b1f2900', infinitive:'לבקר', active:'יבקר', passive:'יבוקר', activeMeaning:'will visit something', passiveMeaning:'something will be visited', activeSentence:'המבקרים יבקרו את המוזיאון.', passiveSentence:'המוזיאון יבוקר על ידי המבקרים.', reverseActive:'המבקרים יבקרו את המוזיאון.', object:'המוזיאון' },
    { itemId:'infinitive_797de1896462', infinitive:'לראיין', active:'ראיין', passive:'רואיין', activeMeaning:'interviewed someone', passiveMeaning:'someone was interviewed', activeSentence:'העיתונאי ראיין את הסופר.', passiveSentence:'הסופר רואיין על ידי העיתונאי.', reverseActive:'העיתונאי ראיין את הסופר.', object:'הסופר' },
    { itemId:'infinitive_a0d21e3897b5', infinitive:'לצלם', active:'צילם', passive:'צולם', activeMeaning:'photographed something', passiveMeaning:'something was photographed', activeSentence:'הצלם צילם את הבניין.', passiveSentence:'הבניין צולם על ידי הצלם.', reverseActive:'הצלם צילם את הבניין.', object:'הבניין' },
    { itemId:'infinitive_b7dedf95a9c5', infinitive:'לפרסם', active:'פרסם', passive:'פורסם', activeMeaning:'published something', passiveMeaning:'something was published', activeSentence:'העיתון פרסם את המאמר.', passiveSentence:'המאמר פורסם על ידי העיתון.', reverseActive:'העיתון פרסם את המאמר.', object:'המאמר' },
    { itemId:'infinitive_710fc3d521b7', infinitive:'לפטר', active:'פיטר', passive:'פוטר', activeMeaning:'dismissed an employee', passiveMeaning:'an employee was dismissed', activeSentence:'המנהל פיטר את העובד.', passiveSentence:'העובד פוטר על ידי המנהל.', reverseActive:'המנהל פיטר את העובד.', object:'העובד' },
    { itemId:'infinitive_123e4a8bb05e', infinitive:'לסדר', active:'סידר', passive:'סודר', activeMeaning:'arranged something', passiveMeaning:'something was arranged', activeSentence:'העובדים סידרו את החדר.', passiveSentence:'החדר סודר על ידי העובדים.', reverseActive:'העובדים סידרו את החדר.', object:'החדר' },
    { itemId:'infinitive_4f23da55787e', infinitive:'לנגן', active:'ניגן', passive:'נוגן', activeMeaning:'played a song', passiveMeaning:'a song was played', activeSentence:'הנגן ניגן את השיר.', passiveSentence:'השיר נוגן על ידי הנגן.', reverseActive:'הנגן ניגן את השיר.', object:'השיר' }
]);

// These directly authored forms are used by this level; unused paradigms are
// deliberately omitted until they are needed and reviewed.
export const HITPAEL_FORMS = Object.freeze({
    infinitive_ffc2b257bd76:{root:['ש','פ','ר'],infinitive:'להשתפר',present:'משתפר',futureYouShe:'תשתפר'},
    infinitive_ebade42d5573:{root:['ג','ב','ר'],infinitive:'להתגבר',present:'מתגבר',futureYouShe:'תתגבר'},
    infinitive_33d6f5cd86e5:{root:['מ','ד','ד'],infinitive:'להתמודד',present:'מתמודד',futureYouShe:'תתמודד'},
    infinitive_fd7f74ac9888:{root:['ע','נ','י','ן'],infinitive:'להתעניין',present:'מתעניין',futureYouShe:'תתעניין'},
    infinitive_fced7b298221:{root:['ב','ל','ב','ל'],infinitive:'להתבלבל',present:'מתבלבל',futureYouShe:'תתבלבל'},
    infinitive_ac8b64452853:{root:['ב','ט','ל'],infinitive:'להתבטל',present:'מתבטל',futureYouShe:'תתבטל'},
    infinitive_1664cdfc86a3:{root:['א','מ','נ'],infinitive:'להתאמן',present:'מתאמן',futureYouShe:'תתאמן'},
    infinitive_e0166011942e:{root:['צ','ע','ר'],infinitive:'להצטער',present:'מצטער',futureYouShe:'תצטער'}
});

const clean = value => normalizeWord(value);
const choice = (id,text,translation,explanation='') => ({id,text,translation,explanation});
const shuffle = (values, random) => { const out=[...values]; for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];} return out; };

export function buildPualUnits(vocabulary) {
    const byId=new Map((vocabulary?.items||[]).map(item=>[item.id,item]));
    const units=[];
    for(const pair of PUAL_PAIRS){
        const item=byId.get(pair.itemId);
        if(!item||item.partOfSpeech!=='verb'||item.verbForm!=='infinitive'||item.binyan!=='piel'||item.hebrew!==pair.infinitive) throw new Error(`Invalid Pu'al source verb: ${pair.itemId}`);
        const data={...pair,item};
        const verbOptions=[choice('piel',pair.active,'active: '+pair.activeMeaning,'Pi’el'),choice('pual',pair.passive,'passive: '+pair.passiveMeaning,'Pu’al'),choice('hitpael','השתפר','got better','Hitpa’el')];
        const binyanOptions=[choice('piel','Pi’el',''),choice('pual','Pu’al',''),choice('hitpael','Hitpa’el','')];
        const identify={mechanic:'identify',kind:'choice',data,clue:'Identify its binyan.',choices:binyanOptions,
            binyanClassification:true,legacyChoices:verbOptions};
        units.push({...identify,id:`identify:${pair.itemId}`,question:pair.passive,expected:'pual'});
        units.push({...identify,id:`identify-active:${pair.itemId}`,question:pair.active,expected:'piel',additionalIdentification:true});
        const forward=[choice('expected',pair.passiveSentence,pair.passiveMeaning),choice('wrong',pair.activeSentence,pair.activeMeaning),choice('agent',pair.passiveSentence.replace(/ על ידי .+\.$/u,'.'),pair.passiveMeaning+' (agent omitted)')];
        units.push({id:`transform-to-passive:${pair.itemId}`,mechanic:'transform',kind:'choice',data,question:pair.activeSentence,clue:'Transform to passive; preserve the meaning and include the agent.',choices:forward,expected:'expected'});
        const reverse=[choice('expected',pair.reverseActive,pair.activeMeaning),choice('wrong',pair.passiveSentence,pair.passiveMeaning),choice('altered',pair.reverseActive.replace('את ',''),pair.activeMeaning+' (object omitted)')];
        units.push({id:`transform-to-active:${pair.itemId}`,mechanic:'transform',kind:'choice',data,question:pair.passiveSentence,clue:'Transform to active; preserve the meaning and include the agent.',choices:reverse,expected:'expected'});
        units.push({id:`construct:${pair.itemId}`,mechanic:'construct',kind:'construct',data,question:pair.activeSentence,clue:`Write the Pu’al verb for “${pair.passiveMeaning}”.`,expected:pair.passive});
    }
    return units;
}

export function buildHitpaelUnits(vocabulary) {
    const verbs=(vocabulary?.items||[]).filter(item=>item.partOfSpeech==='verb'&&item.verbForm==='infinitive'&&item.binyan==='hitpael');
    const ids=Object.keys(HITPAEL_FORMS);
    if(verbs.length!==ids.length||verbs.some(item=>!HITPAEL_FORMS[item.id])) throw new Error('Hitpa’el forms must cover every Hitpa’el infinitive exactly once.');
    const units=[];
    for(const item of verbs){
        const forms=HITPAEL_FORMS[item.id];
        if(item.hebrew!==forms.infinitive||!forms.root?.length) throw new Error(`Invalid Hitpa’el forms for ${item.hebrew}.`);
        units.push({id:`identify:${item.id}`,mechanic:'identify',kind:'choice',item,forms,question:forms.present,clue:'Choose the binyan marked by this form.',choices:[choice('hitpael','התפעל','Hitpa’el','reflexive, reciprocal, or change of state'),choice('piel','פיעל','Pi’el','often an active or intensive transitive verb'),choice('pual','פועל','Pu’al','passive counterpart of Pi’el')],expected:'hitpael'});
        units.push({id:`classify-future:${item.id}`,mechanic:'identify',kind:'choice',item,forms,question:forms.futureYouShe,clue:'Identify the future tense and grammatical agreement shown by this spelling.',choices:[choice('pastWe','past · we'),choice('presentHe','present · masculine singular'),choice('futureHe','future · third-person masculine singular'),choice('futureYou','future · you'),choice('futureShe','future · she')],classifications:['futureYou','futureShe'],formClassification:true});
        units.push({id:`construct-present:${item.id}`,mechanic:'construct',kind:'construct',item,forms,question:`${forms.root.join('־')}  →  …`,clue:`Build the present masculine singular Hitpa’el form meaning “${item.meanings?.[0]||item.hebrew}”.`,expected:forms.present});
        units.push({id:`transform:${item.id}`,mechanic:'transform',kind:'construct',item,forms,question:`${forms.root.join('־')}  →  …`,clue:'Apply the Hitpa’el consonant transformation and write the infinitive.',expected:forms.infinitive});
    }
    // One explicit same-root contrast demonstrates the three studied patterns.
    const compareOptions=[choice('piel','שיפר','improved something','active Pi’el'),choice('pual','שופר','was improved','passive Pu’al'),choice('hitpael','השתפר','got better','change of state, Hitpa’el')];
    for(const [id,question,expected] of [
        ['compare-active','הצוות ___ את התוכנית.','piel'],
        ['compare-passive','התוכנית ___ על ידי הצוות.','pual'],
        ['compare-change','המצב ___ עם הזמן.','hitpael']
    ]) units.push({id,mechanic:'compare',kind:'choice',question,clue:'Choose the form that fits the meaning of the sentence.',choices:compareOptions,expected,comparison:true});
    return units;
}

// Level 7 revisits the three studied binyanim using the same curriculum forms
// as Levels 5 and 6. The original Hitpa'el units retain their IDs for saves.
export function buildLevel7BinyanUnits(vocabulary, pielForms) {
    const original = buildHitpaelUnits(vocabulary).map(unit => ({
        ...unit,
        practiceBinyan: unit.comparison ? 'mixed' : 'hitpael',
        ...(unit.id.startsWith('identify:') ? {
            binyanClassification: true,
            allowedBinyanim: ['piel', 'pual', 'hitpael']
        } : {})
    }));
    const piel = buildPielUnits(vocabulary, pielForms)
        .filter(unit => unit.kind === 'construct' && unit.classification === 'pastHe');
    const binyanChoices = [choice('piel', 'Pi’el', ''), choice('pual', 'Pu’al', ''), choice('hitpael', 'Hitpa’el', '')];
    const added = [];
    const identify = (binyan, item, question) => {
        added.push({
            id: 'identify-' + binyan + ':' + item.id, mechanic: 'identify', kind: 'choice',
            item, question, expected: binyan,
            clue: 'Choose the binyan marked by this form.', choices: binyanChoices,
            binyanClassification: true, allowedBinyanim: ['piel', 'pual', 'hitpael'],
            practiceBinyan: binyan, additionalPractice: true
        });
    };
    const construct = (binyan, item, question, expected, formCue) => {
        added.push({
            id: 'construct-' + binyan + ':' + item.id, mechanic: 'construct', kind: 'construct',
            item, question, expected, formCue, practiceBinyan: binyan,
            binyanConstruction: true, additionalPractice: true
        });
    };
    for (const unit of piel) {
        identify('piel', unit.item, unit.target);
        construct('piel', unit.item, unit.item.hebrew, unit.target, 'pastHe');
    }
    for (const pair of PUAL_PAIRS) {
        const item = piel.find(unit => unit.itemId === pair.itemId)?.item;
        if (!item || item.hebrew !== pair.infinitive) throw new Error('Invalid Level 7 Pu’al source.');
        identify('pual', item, pair.passive);
        // The first reviewed passive is future; the remaining forms are past.
        construct('pual', item, pair.infinitive, pair.passive, pair.itemId === PUAL_PAIRS[0].itemId ? 'futureHe' : 'pastHe');
    }
    return [...original, ...added];
}

export function normalizeHebrewAnswer(value){return clean(value);}
