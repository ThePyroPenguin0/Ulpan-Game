import { normalizeWord } from './LetterAssembly.js';

export const PIEL_FORMS = Object.freeze({
    pastWe: Object.freeze({ tense: 'past', subject: 'we' }),
    // Present participles mark gender and number, not person.
    presentHe: Object.freeze({ tense: 'present', subject: 'masculine singular' }),
    futureHe: Object.freeze({ tense: 'future', subject: 'third-person masculine singular' }),
    // One spelling can be read as future 2ms or 3fs; each question accepts one reading.
    futureYouShe: Object.freeze({ tense: 'future', classifications: ['futureYou', 'futureShe'] })
});

export const PIEL_FORM_CHOICES = Object.freeze(['pastWe', 'presentHe', 'futureHe', 'futureYou', 'futureShe']);
export const PIEL_FORM_CHOICES_BASE = Object.freeze(['pastWe', 'presentHe', 'futureHe']);
export const PIEL_FUTURE_AMBIGUOUS_CHOICES = Object.freeze(['futureYou', 'futureShe']);

const isHebrewWord = value => typeof value === 'string' && normalizeWord(value) && /^[\u05D0-\u05EA ]+$/u.test(normalizeWord(value));

// Only finite forms explicitly authored in the Level 5 form inventory are used.
// The vocabulary entry remains authoritative for the infinitive and meanings.
export function buildPielUnits(vocabularyData, formData) {
    if (!Array.isArray(vocabularyData?.items) || formData?.schemaVersion !== 1 || !Array.isArray(formData.forms)) {
        throw new Error('Level 5 requires vocabulary and a supported Pi’el form inventory.');
    }
    const byId = new Map(vocabularyData.items.map(item => [item.id, item]));
    const seen = new Set();
    const units = [];
    for (const row of formData.forms) {
        const item = byId.get(row?.itemId);
        if (!item || item.partOfSpeech !== 'verb' || item.verbForm !== 'infinitive' || item.binyan !== 'piel' || seen.has(item.id)) {
            throw new Error(`Invalid or duplicate Pi’el curriculum reference: ${row?.itemId}`);
        }
        if (!Array.isArray(row.root) || ![3, 4].includes(row.root.length) || row.root.some(letter => !/^[\u05D0-\u05EA]$/u.test(letter)) ||
            Object.keys(PIEL_FORMS).some(key => !isHebrewWord(row[key]))) {
            throw new Error(`Invalid Pi’el forms for ${item.hebrew}.`);
        }
        seen.add(item.id);
        for (const [form, metadata] of Object.entries(PIEL_FORMS)) {
            const target = normalizeWord(row[form]);
            const kinds = form === 'futureYouShe' ? ['identify'] : ['identify', 'construct'];
            for (const kind of kinds) {
                const id = `${kind}:${item.id}:${form}`;
                units.push({ id, itemId: item.id, item, root: [...row.root], form, ...metadata,
                    kind, mechanic: kind, target, accepted: [target] });
            }
        }
    }
    const expected = vocabularyData.items.filter(item => item.partOfSpeech === 'verb' && item.verbForm === 'infinitive' && item.binyan === 'piel');
    if (seen.size !== expected.length || expected.some(item => !seen.has(item.id))) {
        throw new Error('The Pi’el form inventory must cover every Pi’el infinitive in the curriculum exactly once.');
    }
    return units;
}

export function answerMatches(answer, accepted) {
    const normalized = normalizeWord(answer);
    return Boolean(normalized) && accepted.some(value => normalized === normalizeWord(value));
}
