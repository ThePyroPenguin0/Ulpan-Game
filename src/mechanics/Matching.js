export function shuffle(items, random = Math.random) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

// Temporary coverage-first board generator. No adaptive weights yet.
export function makeBoards(items, size = 6, random = Math.random) {
    if (!Number.isInteger(size) || size < 2) throw new RangeError('Invalid board size.');
    const pending = shuffle(items, random);
    const boards = [];
    // Avoid ambiguous identical labels on a single board.
    while (pending.length) {
        const board = [];
        const he = new Set();
        const en = new Set();
        for (let i = 0; i < pending.length && board.length < size;) {
            const item = pending[i];
            const h = item.hebrew.normalize('NFC').trim();
            const e = item.meanings[0].normalize('NFC').trim().toLowerCase();
            if (he.has(h) || en.has(e)) { i++; continue; }
            he.add(h); en.add(e);
            board.push(item);
            pending.splice(i, 1);
        }
        boards.push(board);
    }
    return boards;
}

export class MatchingBoard {
    constructor(items, random = Math.random) {
        this.hebrew = shuffle(items, random);
        this.english = shuffle(items, random);
        this.items = new Map(items.map(item => [item.id, item]));
        this.remaining = new Set(this.items.keys());
        this.assisted = new Set();
    }
    exportState() {
        return { hebrew: this.hebrew.map(i => i.id), english: this.english.map(i => i.id),
            remaining: [...this.remaining], assisted: [...this.assisted] };
    }
    static fromState(items, state) {
        const byId = new Map(items.map(i => [i.id, i]));
        const valid = (ids, allowed) => Array.isArray(ids) && new Set(ids).size === ids.length && ids.every(id => allowed.has(id));
        if (!state || !valid(state.hebrew, byId) || !state.hebrew.length || state.hebrew.length > 6) throw new Error('Invalid saved matching board.');
        const board = new MatchingBoard(state.hebrew.map(id => byId.get(id)));
        if (!valid(state.english, board.items) || state.english.length !== board.items.size ||
            !valid(state.remaining, board.items) || !valid(state.assisted, board.items)) throw new Error('Invalid saved matching tiles.');
        board.hebrew = state.hebrew.map(id => byId.get(id));
        board.english = state.english.map(id => byId.get(id));
        board.remaining = new Set(state.remaining);
        board.assisted = new Set(state.assisted);
        return board;
    }
    attempt(hebrewId, englishId) {
        if (!this.remaining.has(hebrewId) || !this.remaining.has(englishId)) {
            throw new Error('Both selected tiles must still be available.');
        }
        const correct = hebrewId === englishId;
        const forced = this.remaining.size === 1;
        const assisted = this.assisted.has(hebrewId);
        if (correct) this.remaining.delete(hebrewId);
        else this.assisted.add(hebrewId);
        return { correct, forced, assisted, item: this.items.get(hebrewId) };
    }
    get completed() { return this.remaining.size === 0; }
}
