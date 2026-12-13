// Matching-specific adapter: a board presents several items simultaneously.
export function makeAdaptiveBoard(items, selector, size = 6, mechanicId = 'matching') {
    if (!Number.isInteger(size) || size < 1) throw new RangeError('Invalid board size.');
    const byId = new Map(items.map(item => [item.id, item]));
    const board = [], used = new Set(), he = new Set(), en = new Set();
    const hebrew = i => i.hebrew.normalize('NFC').trim();
    const english = i => i.meanings[0].normalize('NFC').trim().toLowerCase();
    while (board.length < size) {
        const chosen = selector.select({ allow: (m, id) => {
            const item = byId.get(id);
            return m === mechanicId && item && !used.has(id) && !he.has(hebrew(item)) && !en.has(english(item));
        }});
        if (!chosen) break;
        const item = byId.get(chosen.itemId);
        used.add(item.id); he.add(hebrew(item)); en.add(english(item));
        board.push(item);
        selector.present(mechanicId, item.id);
    }
    return board;
}
