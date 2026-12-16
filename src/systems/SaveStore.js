// Browser persistence adapter. A storage object may be injected for tests.
export const SAVE_VERSION = 1;
export function contentSignature(items) {
    return JSON.stringify(items.map(i => [i.id, i.hebrew, i.meanings]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}
function hash(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16).padStart(8, '0');
}
export class SaveStore {
    constructor(levelId, signature, storage) {
        this.signature = signature;
        this.key = `ulpan-game.${levelId}.v${SAVE_VERSION}.${hash(signature)}`;
        this.storage = storage;
        this.blocked = false;
    }
    getStorage() { return this.storage === undefined ? globalThis.localStorage : this.storage; }
    load(restore, legacy = null) {
        try {
            const raw = this.getStorage().getItem(this.key);
            if (raw === null) {
                if (!legacy) return { value: null, warning: null };
                const loaded = legacy.store.load(state => restore(legacy.upgrade(state)));
                if (loaded.warning) this.blocked = true;
                return loaded;
            }
            const data = JSON.parse(raw);
            if (data?.version !== SAVE_VERSION || data.signature !== this.signature) throw new Error('Incompatible save.');
            return { value: restore(data.payload), warning: null };
        } catch (error) {
            // Do not overwrite unreadable/incompatible data automatically.
            this.blocked = true;
            return { value: null, warning: 'Save could not be loaded. Progress will not be saved until storage is repaired or cleared.', error };
        }
    }
    save(payload) {
        if (this.blocked) return false;
        try {
            this.getStorage().setItem(this.key, JSON.stringify({ version: SAVE_VERSION, signature: this.signature, payload }));
            return true;
        } catch { return false; }
    }
    clear() {
        try { this.getStorage().removeItem(this.key); this.blocked = false; return true; }
        catch { return false; }
    }
}
