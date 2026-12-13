// Pure content validation; independent of Phaser.
export function validateVocabulary(data) {
    if (data?.schemaVersion !== 1 || !Array.isArray(data.items) || !data.items.length) {
        throw new Error('Expected vocabulary schema version 1 and a nonempty items array.');
    }
    const ids = new Set();
    for (const item of data.items) {
        if (!item || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id)) {
            throw new Error('Missing or duplicate vocabulary ID.');
        }
        if (typeof item.hebrew !== 'string' || !item.hebrew.trim() ||
            !Array.isArray(item.meanings) || !item.meanings.length ||
            item.meanings.some(m => typeof m !== 'string' || !m.trim())) {
            throw new Error(`Invalid Hebrew or meanings for ${item.id}.`);
        }
        ids.add(item.id);
    }
    return data.items;
}
