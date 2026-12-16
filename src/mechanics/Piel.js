import { normalizeWord } from './LetterAssembly.js';
import { shuffle } from './Matching.js';

// Each entry describes a written paradigm slot. Present forms mark gender and
// number. Past and future also mark person. Several slots share a spelling.
const form = (tense, spelling, person = null, gender = null, number = null) =>
    Object.freeze({ tense, spelling, person, gender, number });
export const PIEL_FORMS = Object.freeze({
    presentHe: form('present', 'presentMs', null, 'masculine', 'singular'),
    presentFs: form('present', 'presentFs', null, 'feminine', 'singular'),
    presentMp: form('present', 'presentMp', null, 'masculine', 'plural'),
    presentFp: form('present', 'presentFp', null, 'feminine', 'plural'),
    pastI: form('past', 'pastI', 1, null, 'singular'),
    pastWe: form('past', 'pastWe', 1, null, 'plural'),
    pastYouMs: form('past', 'pastYouMs', 2, 'masculine', 'singular'),
    pastYouFs: form('past', 'pastYouFs', 2, 'feminine', 'singular'),
    pastYouMp: form('past', 'pastYouMp', 2, 'masculine', 'plural'),
    pastYouFp: form('past', 'pastYouFp', 2, 'feminine', 'plural'),
    pastHe: form('past', 'pastHe', 3, 'masculine', 'singular'),
    pastShe: form('past', 'pastShe', 3, 'feminine', 'singular'),
    pastThey: form('past', 'pastThey', 3, null, 'plural'),
    futureI: form('future', 'futureI', 1, null, 'singular'),
    futureWe: form('future', 'futureWe', 1, null, 'plural'),
    futureYou: form('future', 'futureYouMs', 2, 'masculine', 'singular'),
    futureYouFs: form('future', 'futureYouFs', 2, 'feminine', 'singular'),
    futureYouMp: form('future', 'futureYouMp', 2, 'masculine', 'plural'),
    futureYouFp: form('future', 'futureYouFp', 2, 'feminine', 'plural'),
    futureHe: form('future', 'futureHe', 3, 'masculine', 'singular'),
    futureShe: form('future', 'futureShe', 3, 'feminine', 'singular'),
    futureTheyMp: form('future', 'futureTheyMp', 3, 'masculine', 'plural'),
    futureTheyFp: form('future', 'futureTheyFp', 3, 'feminine', 'plural'),
    imperativeMs: form('imperative', 'imperativeMs', 2, 'masculine', 'singular'),
    imperativeFs: form('imperative', 'imperativeFs', 2, 'feminine', 'singular'),
    imperativeMp: form('imperative', 'imperativeMp', 2, 'masculine', 'plural'),
    imperativeFp: form('imperative', 'imperativeFp', 2, 'feminine', 'plural'),
    infinitive: form('infinitive', 'infinitive')
});
export const PIEL_FORM_CHOICES = Object.freeze(Object.keys(PIEL_FORMS));
// These keys describe the four slots in the original Level 5 save format.
export const PIEL_FUTURE_AMBIGUOUS_CHOICES = Object.freeze(['futureYou', 'futureShe']);
const LEGACY_FORMS = ['pastWe', 'presentHe', 'futureHe', 'futureYouShe'];
const unitForm = key => key === 'futureYou' ? 'futureYouShe' : key;
const isHebrewWord = value => typeof value === 'string' && normalizeWord(value) && /^[\u05D0-\u05EA ]+$/u.test(normalizeWord(value));

export function buildPielUnits(vocabularyData, formData) {
    if (!Array.isArray(vocabularyData?.items) || formData?.schemaVersion !== 1 || !Array.isArray(formData.forms)) {
        throw new Error("Level 5 requires vocabulary and a supported Pi'el form inventory.");
    }
    const byId = new Map(vocabularyData.items.map(item => [item.id, item]));
    const seen = new Set();
    const units = [];
    for (const row of formData.forms) {
        const item = byId.get(row?.itemId);
        if (!item || item.partOfSpeech !== 'verb' || item.verbForm !== 'infinitive' || item.binyan !== 'piel' || seen.has(item.id)) {
            throw new Error("Invalid or duplicate Pi'el curriculum reference: " + row?.itemId);
        }
        if (!Array.isArray(row.root) || ![3, 4].includes(row.root.length) || row.root.some(letter => !/^[\u05D0-\u05EA]$/u.test(letter)) ||
            PIEL_FORM_CHOICES.some(key => !isHebrewWord(row.paradigm?.[PIEL_FORMS[key].spelling])) ||
            row.paradigm.infinitive !== item.hebrew) {
            throw new Error("Invalid Pi'el forms for " + item.hebrew + ".");
        }
        seen.add(item.id);
        const spellings = Object.fromEntries(PIEL_FORM_CHOICES.map(key => [key, normalizeWord(row.paradigm[PIEL_FORMS[key].spelling])]));
        for (const key of PIEL_FORM_CHOICES) {
            const target = spellings[key];
            for (const kind of ['identify', 'construct']) {
                const id = kind + ':' + item.id + ':' + unitForm(key);
                units.push({ id, itemId: item.id, item, root: [...row.root], form: unitForm(key), classification: key,
                    tense: PIEL_FORMS[key].tense, spellings, kind, mechanic: kind, target, accepted: [target] });
            }
        }
    }
    const expected = vocabularyData.items.filter(item => item.partOfSpeech === 'verb' && item.verbForm === 'infinitive' && item.binyan === 'piel');
    if (seen.size !== expected.length || expected.some(item => !seen.has(item.id))) {
        throw new Error("The Pi'el form inventory must cover every Pi'el infinitive in the curriculum exactly once.");
    }
    return units;
}

// A spelling may represent multiple grammatical slots. Never offer a second
// reading of the same spelling as a distractor, including across tenses.
export function makePielChoices(unit, random = Math.random) {
    const expected = unit.classification;
    const candidates = shuffle(PIEL_FORM_CHOICES.filter(key => !sameReading(unit, key)), random);
    const ordered = [...candidates.filter(key => PIEL_FORMS[key].tense === unit.tense),
        ...candidates.filter(key => PIEL_FORMS[key].tense !== unit.tense)];
    const keys = [expected], used = new Set([unit.target]);
    for (const key of ordered) {
        if (used.has(unit.spellings[key])) continue;
        keys.push(key);
        used.add(unit.spellings[key]);
        if (keys.length === 4) break;
    }
    return { expected, keys: shuffle(keys, random) };
}

function sameReading(unit, key) {
    if (unit.spellings[key] === unit.target) return true;
    const expected = PIEL_FORMS[unit.classification], other = PIEL_FORMS[key];
    // In modern usage masculine plural forms can also address or describe
    // feminine plurals. Keep those alternatives out of the same question.
    return expected.tense === other.tense && ['future', 'imperative'].includes(expected.tense) &&
        expected.number === 'plural' && other.number === 'plural' && expected.person === other.person;
}

export function validPielChoices(unit, keys, expected) {
    if (!Array.isArray(keys) || keys.length !== 4 || new Set(keys).size !== 4 || !keys.includes(expected)) return false;
    // Original saved questions used a fixed set and randomly selected the
    // second-person masculine or third-person feminine interpretation.
    const oldKeys = ['pastWe', 'presentHe', 'futureHe', 'futureYou', 'futureShe'];
    if (LEGACY_FORMS.includes(unit.form) && keys.every(key => oldKeys.includes(key)) &&
        keys.filter(key => PIEL_FUTURE_AMBIGUOUS_CHOICES.includes(key)).length === 1 &&
        (unit.form === 'futureYouShe' ? PIEL_FUTURE_AMBIGUOUS_CHOICES.includes(expected) : expected === unit.form)) return true;
    return expected === unit.classification && keys.every(key => PIEL_FORM_CHOICES.includes(key)) &&
        keys.every(key => key === expected || !sameReading(unit, key)) &&
        new Set(keys.map(key => unit.spellings[key])).size === keys.length;
}

// The original inventory is retained solely to locate and migrate existing saves.
export function legacyPielUnits(units, vocabularyRows) {
    const byId = new Map(units.map(unit => [unit.id, unit]));
    const result = [];
    for (const row of vocabularyRows) for (const key of LEGACY_FORMS) {
        for (const kind of key === 'futureYouShe' ? ['identify'] : ['identify', 'construct']) {
            const unit = byId.get(kind + ':' + row.itemId + ':' + key);
            if (!unit) throw new Error('Missing legacy Pi’el unit.');
            result.push(unit);
        }
    }
    return result;
}

export function answerMatches(answer, accepted) {
    const normalized = normalizeWord(answer);
    return Boolean(normalized) && accepted.some(value => normalized === normalizeWord(value));
}

export function formatPielForm(key, grammar) {
    const f = PIEL_FORMS[key];
    if (!f) return '';
    return [grammar.tenses[f.tense], f.person && grammar.persons[f.person - 1],
        f.gender && grammar.genders[f.gender], f.number && grammar.numbers[f.number]].filter(Boolean).join(' · ');
}
