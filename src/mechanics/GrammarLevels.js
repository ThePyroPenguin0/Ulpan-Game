// Grammar prompts use short, explicitly checked answer sets. Hebrew function
// words are grammatical material; content vocabulary is linked to the syllabus.
const prompt = (id, mechanic, question, clue, expected, alternatives, explanation, itemIds = []) => ({
    id, mechanic, kind: 'choice', question, clue, expected,
    choices: [{ id: expected, text: expected, translation: explanation }, ...alternatives.map((text, i) => ({ id: `${id}-d${i}`, text }))],
    explanation, itemIds
});

const L8 = [
    prompt('plural-medal', 'plural', 'המדליה חינוכית  →  plural', 'Pluralize the subject and its agreeing predicate.', 'המדליות חינוכיות', ['המדליות חינוכיים', 'המדליה חינוכיות'], 'The subject and predicate are both feminine plural.', ['noun_e3701c77461a','adjective_aa8e178ed4bc']),
    prompt('plural-goal', 'plural', 'המטרה ארוכה  →  plural', 'Pluralize the subject and its agreeing predicate.', 'המטרות ארוכות', ['המטרות ארוכים', 'המטרה ארוכים'], 'Feminine subject and predicate take feminine plural forms.', ['noun_9d66d6c709f3','adjective_a72dfa1636c6']),
    prompt('plural-challenge', 'plural', 'האתגר קשה  →  plural', 'Pluralize the subject and its agreeing predicate.', 'האתגרים קשים', ['האתגרים קשות', 'האתגר קשים'], 'Masculine subject and predicate take masculine plural forms.', ['noun_ac9ad0c131f3','adjective_ffd16249311c']),
    prompt('plural-accident', 'plural', 'התאונה קשה  →  plural', 'Pluralize the subject and its agreeing predicate.', 'התאונות קשות', ['התאונות קשים', 'התאונה קשים'], 'Feminine subject and predicate take feminine plural forms.', ['noun_5f75115337b5','adjective_ffd16249311c']),
    prompt('relative-man', 'relative', 'Combine: פגשתי את האיש. / דיברתי איתו אתמול.', 'Fuse the repeated person into a relative clause; keep the preposition with its pronoun.', 'פגשתי את האיש שאיתו דיברתי אתמול.', ['פגשתי את האיש שדיברתי הוא אתמול.', 'פגשתי את האיש איתו שדיברתי אתמול.'], 'The relative clause retains the preposition with its pronoun.', []),
    prompt('relative-research', 'relative', 'Combine: קראתי את המחקר. / המחקר פורסם אתמול.', 'Remove the repeated noun and attach a relative clause.', 'קראתי את המחקר שפורסם אתמול.', ['קראתי את המחקר אתמול שפורסם.', 'קראתי את המחקר שפורסם אותו אתמול.'], 'ש introduces the clause; the repeated subject is omitted.', ['noun_13bd70293d40']),
    prompt('relative-opportunity', 'relative', 'Combine: זו הזדמנות. / חיכיתי להזדמנות.', 'Join the clauses and preserve the preposition.', 'זו ההזדמנות שחיכיתי לה.', ['זו ההזדמנות לה שחיכיתי.', 'זו ההזדמנות שציפיתי אותה.'], 'The relative pronoun carries the required preposition ל־.', ['noun_d20e8f76fe25']),
    prompt('agreement-error-1', 'agreement', 'Find and correct the agreement error: העולמות המסוגלות', 'Choose the grammatically correct phrase.', 'העולמות המסוגלים', ['העולמות מסוגלות', 'העולם המסוגלים'], 'Masculine plural noun requires masculine plural adjective.', ['noun_5da32e7313a3','adjective_fcb21f37ca95']),
    prompt('agreement-error-2', 'agreement', 'Find and correct the agreement error: העולמות הארוכה', 'Choose the grammatically correct phrase.', 'העולמות הארוכים', ['העולמות הארוכות', 'העולם הארוכים'], 'Masculine plural noun requires masculine plural adjective.', ['noun_5da32e7313a3','adjective_a72dfa1636c6']),
    prompt('agreement-error-3', 'agreement', 'Find and correct the agreement error: התכונות אישי', 'Choose the grammatically correct phrase.', 'התכונות האישיות', ['התכונות האישיים', 'התכונה האישיות'], 'Feminine plural noun requires feminine plural adjective.', ['noun_728abf77228e','adjective_b6c5de591074']),
    prompt('agreement-correct', 'agreement', 'Is there an agreement error? המדליות החינוכיות', 'Choose the status of this phrase.', 'No error', ['Agreement error: use המדליות החינוכיים', 'Agreement error: use המדליה החינוכיות'], 'The feminine plural noun and adjective agree.', ['noun_e3701c77461a','adjective_aa8e178ed4bc']),
    prompt('agreement-correct-2', 'agreement', 'Is there an agreement error? האתגרים הקשים', 'Choose the status of this phrase.', 'No error', ['Agreement error: use האתגרים הקשות', 'Agreement error: use האתגר הקשים'], 'The masculine plural noun and adjective agree.', ['noun_ac9ad0c131f3','adjective_ffd16249311c'])
];

const L9 = [
    prompt('connective-after-clause', 'connective', '___ שהמחקר הסתיים, הצוות הציג את התוצאות.', 'Express that the second event happened after the first.', 'לאחר ש', ['מאז ש', 'אף על פי ש'], 'לאחר ש introduces a following clause and means “after”.', ['connective_843877ebba30','noun_13bd70293d40','noun_13a0f43c26c0']),
    prompt('connective-since', 'connective', '___ שהתחילה התחרות, הצוות מתאמן בכל יום.', 'Express a period continuing from a starting event.', 'מאז ש', ['לאחר ש', 'אלא'], 'מאז ש marks a continuing period since an event.', ['connective_ac457c20681b','noun_eb1434ac16bd','noun_13a0f43c26c0']),
    prompt('connective-concession', 'connective', '___ שהאתגר קשה, היא ממשיכה.', 'Express concession: the difficulty does not prevent the action.', 'אף על פי ש', ['לאחר ש', 'בניגוד'], 'אף על פי ש introduces a concessive clause.', ['connective_e5da7368f5b3','noun_ac9ad0c131f3']),
    prompt('connective-contrast', 'connective', 'התקציב קטן. ___, התוכנית ממשיכה.', 'Choose a formal connector between contrasting statements.', 'אולם', ['אלא', 'לאחר ש'], 'אולם connects contrasting independent statements.', ['connective_1391b78b412c','noun_cb59f3245118','noun_a5b941a281bb']),
    prompt('connective-rather', 'connective', 'הפתרון אינו אישי, ___ חינוכי.', 'Complete the negation-and-correction pattern.', 'אלא', ['אולם', 'מאז ש'], 'אלא follows a negation to introduce the alternative.', ['connective_5d2141c98c1c','noun_77439e4b63a2','adjective_b6c5de591074','adjective_aa8e178ed4bc']),
    prompt('connective-noun', 'connective', '___ תחרות, הצוות חגג.', 'Use the connective that takes a definite noun phrase.', 'לאחר התחרות', ['לאחר שהתחרות', 'מאז התחרות'], 'לאחר ה־ takes a noun phrase; לאחר ש takes a clause.', ['connective_c4c490b0b97b','noun_eb1434ac16bd']),
    prompt('rewrite-concession', 'rewrite', 'Rewrite without changing the concessive meaning: אף על פי שהאתגר קשה, היא ממשיכה.', 'Choose the equivalent sentence.', 'האתגר קשה, אולם היא ממשיכה.', ['לאחר שהאתגר קשה, היא ממשיכה.', 'האתגר אינו קשה, אלא היא ממשיכה.'], 'אולם preserves the contrast across two clauses.', ['connective_e5da7368f5b3','connective_1391b78b412c','noun_ac9ad0c131f3']),
    prompt('rewrite-after', 'rewrite', 'Rewrite with לאחר ש: הצוות הציג את התוצאות אחרי שהמחקר הסתיים.', 'Choose the sentence with the same event order.', 'לאחר שהמחקר הסתיים, הצוות הציג את התוצאות.', ['מאז שהמחקר הסתיים, הצוות הציג את התוצאות.', 'אף על פי שהמחקר הסתיים, הצוות הציג את התוצאות.'], 'לאחר ש marks the later event.', ['connective_843877ebba30','noun_13bd70293d40','noun_13a0f43c26c0']),
    prompt('rewrite-since', 'rewrite', 'Rewrite using מאז ש: התחרות התחילה, ומאז הצוות מתאמן בכל יום.', 'Choose the sentence that preserves the continuing time relation.', 'מאז שהתחרות התחילה, הצוות מתאמן בכל יום.', ['לאחר שהתחרות התחילה, הצוות מתאמן בכל יום.', 'אולם התחרות התחילה, הצוות מתאמן בכל יום.'], 'מאז ש links a starting event to a continuing period.', ['connective_ac457c20681b','noun_eb1434ac16bd']),
    prompt('timeline-before', 'timeline', 'Put the events in chronological order: התוצאות פורסמו / המחקר הסתיים', 'Which event happened first?', 'המחקר הסתיים → התוצאות פורסמו', ['התוצאות פורסמו → המחקר הסתיים', 'שני האירועים באותו זמן'], 'The results were published after the research ended.', ['noun_13bd70293d40','noun_13a0f43c26c0']),
    prompt('timeline-since', 'timeline', 'הצוות מתאמן בכל יום מאז שהתחילה התחרות. מתי התחיל האימון הרציף?', 'Read מאז ש as a starting point continuing to now.', 'כשהתחרות התחילה', ['אחרי שהתחרות הסתיימה', 'לפני שהתחרות התחילה'], 'The training period begins when the competition starts.', ['noun_13a0f43c26c0','noun_eb1434ac16bd']),
    prompt('timeline-after', 'timeline', 'לאחר שהצוות סיים את המחקר, הוא הציג את התוצאות. מה קרה אחרון?', 'Follow the event order signaled by לאחר ש.', 'הצוות הציג את התוצאות', ['הצוות סיים את המחקר', 'שני האירועים קרו קודם'], 'The presentation follows completion of the research.', ['noun_13a0f43c26c0','noun_13bd70293d40']),
    prompt('paragraph-order-1', 'paragraph', 'Arrange the mini-paragraph: (1) התוצאות פורסמו. (2) הצוות בדק את הנתונים. (3) המחקר הסתיים.', 'Choose the coherent order.', '3 → 2 → 1', ['1 → 3 → 2', '2 → 1 → 3'], 'The study ends, the team checks its data, then results are published.', ['noun_13bd70293d40','noun_13a0f43c26c0']),
    prompt('paragraph-order-2', 'paragraph', 'Arrange the mini-paragraph: (1) הצוות חגג. (2) התחרות הסתיימה. (3) הצוות התאמן.', 'Choose the coherent order.', '3 → 2 → 1', ['1 → 2 → 3', '2 → 3 → 1'], 'Training precedes the competition ending; celebration follows.', ['noun_13a0f43c26c0','noun_eb1434ac16bd']),
    prompt('paragraph-order-3', 'paragraph', 'Arrange the mini-paragraph: (1) נמצא פתרון. (2) הצוות חקר את הבעיה. (3) התוצאות עזרו לצוות.', 'Choose the cause-to-result order.', '2 → 3 → 1', ['1 → 2 → 3', '3 → 1 → 2'], 'Research leads to useful results and then a solution.', ['noun_13a0f43c26c0','noun_77439e4b63a2'])
];

export function buildGrammarUnits(vocabulary, levelId) {
    const prompts = levelId === 8 ? L8 : levelId === 9 ? L9 : null;
    if (!prompts) throw new Error(`No grammar content for level ${levelId}.`);
    const byId = new Map(vocabulary.items.map(item => [item.id, item]));
    return prompts.map(row => {
        const itemIds = row.itemIds;
        const items = itemIds.map(id => {
            const item = byId.get(id);
            if (!item) throw new Error(`Unknown curriculum item ${id} in ${row.id}.`);
            return item;
        });
        return { ...row, choices: row.choices.map(choice => ({ ...choice, translation: choice.translation || '' })),
            data: { items, explanation: row.explanation } };
    });
}

export const GRAMMAR_MECHANICS = Object.freeze({
    8: Object.freeze(['plural','relative','agreement']),
    9: Object.freeze(['connective','rewrite','timeline','paragraph'])
});

