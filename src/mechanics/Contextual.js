import { normalizeWord } from './LetterAssembly.js';
import { answerMatches } from './Production.js';

const FORMS = new Set(['masculineSingular', 'feminineSingular', 'masculinePlural', 'femininePlural']);

export function buildContextUnits(promptData, items) {
    if (promptData?.schemaVersion !== 1 || !Array.isArray(promptData.items) || !promptData.items.length) {
        throw new Error('Expected contextual prompt schema version 1 and a nonempty items array.');
    }
    const byItem = new Map(items.map(item => [item.id, item]));
    const ids = new Set();
    return promptData.items.map(prompt => {
        if (!prompt || typeof prompt.id !== 'string' || !prompt.id.trim() || ids.has(prompt.id)) throw new Error('Missing or duplicate contextual prompt ID.');
        if (!['context', 'agreement'].includes(prompt.mechanic)) throw new Error(`Invalid contextual mechanic for ${prompt.id}.`);
        if (typeof prompt.sentence !== 'string' || (prompt.sentence.match(/____/gu) ?? []).length !== 1) throw new Error(`Prompt ${prompt.id} must contain exactly one blank.`);
        const item = byItem.get(prompt.itemId);
        if (!item) throw new Error(`Unknown vocabulary item in prompt ${prompt.id}.`);
        let target;
        if (prompt.answer === 'base') target = item.hebrew;
        else if (prompt.answer === 'plural' && item.number !== 'plural') target = item.plural;
        else if (prompt.answer === 'form' && FORMS.has(prompt.form)) target = item.forms?.[prompt.form];
        if (typeof target !== 'string' || !normalizeWord(target)) throw new Error(`Prompt ${prompt.id} does not resolve to a curriculum form.`);
        if (prompt.form && !FORMS.has(prompt.form)) throw new Error(`Unknown grammatical form in prompt ${prompt.id}.`);
        const accepted = [...new Set([target, ...(Array.isArray(prompt.accepted) ? prompt.accepted : [])]
            .filter(value => typeof value === 'string' && normalizeWord(value)).map(normalizeWord))];
        ids.add(prompt.id);
        return {
            id: prompt.id,
            itemId: item.id,
            item,
            mechanic: prompt.mechanic,
            sentence: prompt.sentence,
            answer: prompt.answer,
            form: prompt.form ?? null,
            target: normalizeWord(target),
            accepted
        };
    });
}

export { answerMatches };
