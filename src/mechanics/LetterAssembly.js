import { shuffle } from './Matching.js';

export const DIFFICULTIES = Object.freeze({
    guided: { distractors: 0, lengthHint: true, firstHint: true },
    intermediate: { distractors: 3, lengthHint: true, firstHint: false },
    advanced: { distractors: 7, lengthHint: false, firstHint: false }
});
const ALPHABET = [...'אבגדהוזחטיכךלמםנןסעפףצץקרשת'];
const CONFUSIONS = { א:'ע', ע:'א', ט:'ת', ת:'ט', ח:'כ', כ:'חך', ך:'כ', ב:'ו', ו:'בי', י:'ו', ק:'כ', ס:'ש', ש:'ס', פ:'ף', ף:'פ', צ:'ץ', ץ:'צ', מ:'ם', ם:'מ', נ:'ן', ן:'נ' };
export const normalizeWord = word => word.normalize('NFC').replace(/[\u0591-\u05BD\u05BF-\u05C2\u05C4-\u05C5\u05C7]/gu, '').trim().replace(/\s+/gu, ' ');
export function chooseDifficulty(weight) {
    return weight >= 1.10 ? 'guided' : weight <= 0.85 ? 'advanced' : 'intermediate';
}
export function makePuzzle(item, difficulty, random = Math.random) {
    const settings = DIFFICULTIES[difficulty];
    if (!settings) throw new Error('Invalid assembly difficulty.');
    const target = [...normalizeWord(item.hebrew)];
    if (!target.length) throw new Error('Empty assembly target.');
    const confusions = [...new Set(target.flatMap(c => [...(CONFUSIONS[c] ?? '')]))].filter(c => !target.includes(c));
    const alternatives = ALPHABET.filter(c => !target.includes(c) && !confusions.includes(c));
    const distractors = [...shuffle(confusions, random), ...shuffle(alternatives, random)].slice(0, settings.distractors);
    while (distractors.length < settings.distractors) distractors.push(ALPHABET[Math.floor(random() * ALPHABET.length)]);
    return { itemId: item.id, difficulty, letters: shuffle([...target, ...distractors], random), selected: [], result: null };
}
export function answerText(puzzle) { return puzzle.selected.map(i => puzzle.letters[i]).join(''); }
export function validSelection(puzzle) {
    return Array.isArray(puzzle.selected) && new Set(puzzle.selected).size === puzzle.selected.length &&
        puzzle.selected.every(i => Number.isInteger(i) && i >= 0 && i < puzzle.letters.length);
}
export function canUseLetterHint(puzzle, word) {
    if (!puzzle || puzzle.result || !['intermediate', 'advanced'].includes(puzzle.difficulty) ||
        typeof word !== 'string' || !Array.isArray(puzzle.letters) || !validSelection(puzzle)) return false;
    return [...normalizeWord(word)].some((letter, position) => puzzle.letters[puzzle.selected[position]] !== letter);
}

// Fix the first unresolved letter. Spaces are placed automatically so each click
// reveals at most one Hebrew letter, even for a phrase. Tile IDs stay unique.
export function fillLetterHint(puzzle, word) {
    if (!canUseLetterHint(puzzle, word)) return false;
    const target = [...normalizeWord(word)];
    const selected = [...puzzle.selected];
    for (let position = 0; position < target.length; position++) {
        const letter = target[position];
        if (puzzle.letters[selected[position]] === letter) continue;
        const unused = puzzle.letters.findIndex((value, index) => value === letter && !selected.includes(index));
        if (unused >= 0) {
            if (position === selected.length) selected.push(unused);
            else selected[position] = unused;
        } else {
            const later = selected.findIndex((index, i) => i > position && puzzle.letters[index] === letter);
            if (later < 0) return false;
            [selected[position], selected[later]] = [selected[later], selected[position]];
        }
        if (letter !== ' ') break;
    }
    puzzle.selected = selected;
    return true;
}
export function checkPuzzle(puzzle, item) {
    if (!puzzle || puzzle.itemId !== item.id || !Object.hasOwn(DIFFICULTIES, puzzle.difficulty) || !Array.isArray(puzzle.letters) || !validSelection(puzzle)) throw new Error('Invalid saved letter puzzle.');
    const target = [...normalizeWord(item.hebrew)];
    const remaining = [...puzzle.letters];
    for (const letter of target) {
        const index = remaining.indexOf(letter);
        if (index < 0) throw new Error('Missing required letter.');
        remaining.splice(index, 1);
    }
    if (remaining.length !== DIFFICULTIES[puzzle.difficulty].distractors || remaining.some(c => !ALPHABET.includes(c))) throw new Error('Invalid saved distractors.');
    if (puzzle.result !== null) {
        const r = puzzle.result;
        if (!r || !puzzle.selected.length || r.correct !== (answerText(puzzle) === target.join('')) || ![0,100,125,150,175,200].includes(r.points) || r.correct !== (r.points > 0)) throw new Error('Invalid saved assembly result.');
    }
    return puzzle;
}
