// Campaign state is derived from level sessions, not stored a second time.
// The registry can grow as later level mechanics are implemented.
export const LEVELS = Object.freeze([
    { id: 1, title: 'Vocabulary recognition', short: 'Recognition', tier: 'Vocabulary', scene: 'MatchingScene' },
    { id: 2, title: 'Vocabulary reconstruction', short: 'Reconstruction', tier: 'Vocabulary', scene: 'AssemblyScene' },
    { id: 3, title: 'Vocabulary production', short: 'Production', tier: 'Vocabulary', scene: null },
    { id: 4, title: 'Contextual vocabulary', short: 'Context', tier: 'Vocabulary', scene: null },
    { id: 5, title: 'Pi’el', short: 'Pi’el', tier: 'Binyanim', scene: null },
    { id: 6, title: 'Pu’al', short: 'Pu’al', tier: 'Binyanim', scene: null },
    { id: 7, title: 'Hitpa’el', short: 'Hitpa’el', tier: 'Binyanim', scene: null },
    { id: 8, title: 'Sentence engineering', short: 'Sentence structure', tier: 'Grammar', scene: null },
    { id: 9, title: 'Connecting ideas', short: 'Connectives', tier: 'Grammar', scene: null },
    { id: 10, title: 'Reading and application', short: 'Reading & writing', tier: 'Application', scene: null }
].map(Object.freeze));

const EMPTY = Object.freeze({ completed: false, mastered: false, started: false, stars: 0, coverage: null, bestEfficiency: null });

// Generic bridge between a serializable run and its existing SaveStore.
// Keeping the active run in memory also permits navigation if storage fails.
export class LevelSession {
    constructor({ store, create, restore, summarize }) {
        this.store = store;
        this.create = create;
        this.summarize = summarize;
        const loaded = store.load(restore);
        this.run = loaded.value;
        this.notice = loaded.warning || (this.run ? 'Saved progress restored.' : '');
        this.warning = Boolean(loaded.warning);
    }
    start() { return this.run ?? (this.run = this.create()); }
    replace(run) { this.run = run; return run; }
    summary() { return this.run ? this.summarize(this.run) : EMPTY; }
    save() {
        if (!this.run) return false;
        const ok = this.store.save(this.run.exportState());
        this.warning = !ok;
        this.notice = ok ? 'Progress saved locally.' : this.store.blocked
            ? 'Save unreadable or unavailable — not overwriting it.'
            : 'Unable to save progress. Check browser storage.';
        return ok;
    }
}

export class Campaign {
    constructor(levels = LEVELS) {
        this.levels = levels;
        this.sessions = new Map();
    }
    register(id, session) {
        if (!this.levels.some(l => l.id === id && l.scene)) throw new Error(`Level ${id} is not implemented.`);
        if (this.sessions.has(id)) throw new Error(`Level ${id} already registered.`);
        this.sessions.set(id, session);
    }
    getSession(id) { return this.sessions.get(id); }
    snapshot() {
        let previousComplete = true;
        const levels = this.levels.map(level => {
            const session = this.sessions.get(level.id);
            const ready = Boolean(level.scene && session);
            const data = ready ? session.summary() : EMPTY;
            const unlocked = previousComplete;
            const completed = ready && Boolean(data.completed);
            const mastered = completed && Boolean(data.mastered);
            const status = !unlocked ? 'locked' : mastered ? 'mastered' : completed ? 'completed' : data.started ? 'in-progress' : 'available';
            previousComplete = unlocked && completed;
            return { ...level, ...data, ready, unlocked, completed, mastered, status, canEnter: ready && unlocked };
        });
        return {
            levels,
            completedCount: levels.filter(l => l.unlocked && l.completed).length,
            masteredCount: levels.filter(l => l.unlocked && l.mastered).length,
            total: levels.length,
            implementedCount: levels.filter(l => l.ready).length,
            warnings: [...this.sessions.values()].some(s => s.warning)
        };
    }
    canEnter(id) { return this.snapshot().levels.some(l => l.id === id && l.canEnter); }
}
