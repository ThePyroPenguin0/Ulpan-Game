import { normalizeWord } from './LetterAssembly.js';

const FORM_LABELS = Object.freeze({
    masculineSingular: 'masculineSingular',
    feminineSingular: 'feminineSingular',
    masculinePlural: 'masculinePlural',
    femininePlural: 'femininePlural'
});

function accepted(item, primary, includeAlternatives = false) {
    const alternatives = includeAlternatives && Array.isArray(item.acceptedHebrew) ? item.acceptedHebrew : [];
    return [...new Set([primary, ...alternatives]
        .filter(value => typeof value === 'string' && normalizeWord(value))
        .map(normalizeWord))];
}

// One recall unit per curriculum entry, then only transformations explicitly
// represented in the teacher-supplied vocabulary data.
export function buildProductionUnits(items) {
    const units = [];
    for (const item of items) {
        units.push({
            id: `recall:${item.id}`, mechanic: 'recall', itemId: item.id, item,
            prompt: 'recall', source: '', target: normalizeWord(item.hebrew),
            accepted: accepted(item, item.hebrew, true)
        });

        if (item.partOfSpeech === 'noun' && item.number !== 'plural' && item.plural) {
            units.push({
                id: `plural:${item.id}`, mechanic: 'transform', itemId: item.id, item,
                prompt: 'plural', source: normalizeWord(item.hebrew),
                target: normalizeWord(item.plural), accepted: accepted(item, item.plural)
            });
        }

        if (item.partOfSpeech === 'adjective' && item.forms) {
            for (const [form, prompt] of Object.entries(FORM_LABELS)) {
                const target = item.forms[form];
                if (typeof target !== 'string' || !normalizeWord(target) || normalizeWord(target) === normalizeWord(item.hebrew)) continue;
                units.push({
                    id: `form:${form}:${item.id}`, mechanic: 'transform', itemId: item.id, item,
                    prompt, source: normalizeWord(item.hebrew), target: normalizeWord(target),
                    accepted: accepted(item, target)
                });
            }
        }
    }
    if (!units.length || units.some(unit => !unit.target || !unit.accepted.length)) {
        throw new Error('Level 3 requires valid Hebrew vocabulary and transformation forms.');
    }
    return units;
}

export function answerMatches(answer, acceptedForms) {
    const normalized = normalizeWord(answer);
    return Boolean(normalized) && acceptedForms.some(form => normalized === normalizeWord(form));
}
