const MECHANICS = new Set(['paraphrase', 'grammar', 'vocabulary', 'integration', 'inference']);

export function buildReadingUnits(data, vocabulary) {
    if (data?.schemaVersion !== 1 || !Array.isArray(data.passages) || !data.passages.length) {
        throw new Error('Expected reading passage schema version 1 and a nonempty passage list.');
    }
    const items = new Map(vocabulary.items.map(item => [item.id, item]));
    const passageIds = new Set();
    const questionIds = new Set();
    const units = [];
    for (const passage of data.passages) {
        if (!passage || typeof passage.id !== 'string' || !passage.id.trim() || passageIds.has(passage.id) ||
            typeof passage.title !== 'string' || !passage.title.trim() || typeof passage.text !== 'string' || passage.text.trim().length < 100) {
            throw new Error('Reading passages must have unique IDs, titles, and substantial text.');
        }
        passageIds.add(passage.id);
        const passageItems = resolveItems(passage.itemIds, items, `passage ${passage.id}`);
        if (!Array.isArray(passage.questions) || !passage.questions.length) throw new Error(`Passage ${passage.id} has no comprehension questions.`);
        for (const question of passage.questions) {
            if (!question || typeof question.id !== 'string' || !question.id.trim() || questionIds.has(question.id)) throw new Error('Reading question IDs must be unique.');
            if (!MECHANICS.has(question.mechanic)) throw new Error(`Invalid reading mechanic in ${question.id}.`);
            const evidence = Array.isArray(question.evidence) ? question.evidence : [question.evidence];
            if (typeof question.prompt !== 'string' || !question.prompt.trim() || !evidence.length ||
                evidence.some(quote => typeof quote !== 'string' || !quote.trim() || !passage.text.includes(quote))) {
                throw new Error(`Question ${question.id} must have passage-supported evidence.`);
            }
            if (typeof question.explanation !== 'string' || !question.explanation.trim() || !Array.isArray(question.options) || question.options.length < 3) {
                throw new Error(`Question ${question.id} has incomplete answer data.`);
            }
            const optionIds = new Set();
            for (const option of question.options) {
                if (!option || typeof option.id !== 'string' || !option.id || optionIds.has(option.id) || typeof option.text !== 'string' || !option.text.trim()) {
                    throw new Error(`Question ${question.id} has invalid or duplicate options.`);
                }
                optionIds.add(option.id);
            }
            if (!optionIds.has(question.answerId)) throw new Error(`Question ${question.id} must identify exactly one available correct option.`);
            const questionItems = resolveItems(question.itemIds ?? [], items, `question ${question.id}`);
            questionIds.add(question.id);
            units.push({
                id: question.id, passageId: passage.id, mechanic: question.mechanic, kind: 'choice',
                question: question.prompt, clue: '', expected: question.answerId,
                choices: question.options.map(option => ({ id: option.id, text: option.text, translation: '' })),
                data: { passage: { id: passage.id, title: passage.title, text: passage.text }, passageItems, items: questionItems,
                    evidence, explanation: question.explanation }
            });
        }
    }
    return units;
}

function resolveItems(ids, items, owner) {
    if (!Array.isArray(ids)) throw new Error(`${owner} must link its curriculum items.`);
    const resolved = ids.map(id => {
        const item = items.get(id);
        if (!item) throw new Error(`Unknown curriculum item ${id} in ${owner}.`);
        return item;
    });
    if (new Set(ids).size !== ids.length) throw new Error(`Duplicate curriculum item in ${owner}.`);
    return resolved;
}

export const READING_MECHANICS = Object.freeze([...MECHANICS]);
