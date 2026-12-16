// Campaign state is derived from level sessions, not stored a second time.
// The registry can grow as later level mechanics are implemented.
export const LEVELS = Object.freeze([
    { id: 1, requires: null, title: 'Vocabulary recognition', short: 'Recognition', tier: 'Vocabulary', scene: 'MatchingScene' },
    { id: 2, requires: 1, title: 'Vocabulary reconstruction', short: 'Reconstruction', tier: 'Vocabulary', scene: 'AssemblyScene' },
    { id: 3, requires: 2, title: 'Vocabulary production', short: 'Production', tier: 'Vocabulary', scene: 'ProductionScene' },
    { id: 4, requires: 3, title: 'Contextual vocabulary', short: 'Context', tier: 'Vocabulary', scene: 'ContextualScene' },
    { id: 5, requires: null, title: "Pi'el", short: "Pi'el", tier: 'Binyanim', scene: 'PielScene' },
    { id: 6, requires: 5, title: "Pu'al", short: "Pu'al", tier: 'Binyanim', scene: 'PualScene' },
    { id: 7, requires: 6, title: 'Pi’el, Pu’al and Hitpa’el', short: 'Binyanim review', tier: 'Binyanim', scene: 'HitpaelScene' },
    { id: 8, requires: null, title: 'Sentence engineering', short: 'Sentence structure', tier: 'Grammar', scene: 'SentenceEngineeringScene' },
    { id: 9, requires: 8, title: 'Connecting ideas', short: 'Connectives', tier: 'Grammar', scene: 'ConnectingIdeasScene' },
    { id: 10, requires: null, title: 'Reading and application', short: 'Reading', tier: 'Application', scene: 'ReadingScene' }
].map(Object.freeze));

const EMPTY = Object.freeze({ completed: false, mastered: false, started: false, stars: 0, coverage: null, bestEfficiency: null });

// Generic bridge between a serializable run and its existing SaveStore.
// Keeping the active run in memory also permits navigation if storage fails.
export class LevelSession {
    constructor({ store, create, restore, summarize, legacy = null }) {
        this.store = store;
        this.create = create;
        this.summarize = summarize;
        const loaded = store.load(restore, legacy);
        this.run = loaded.value;
        // Store the outcome so a resumed scene can display it in the current language.
        this.noticeKey = loaded.warning ? 'loadFailed' : this.run ? 'restored' : 'resumed';
        this.warning = Boolean(loaded.warning);
    }
    start() { return this.run ?? (this.run = this.create()); }
    replace(run) { this.run = run; return run; }
    summary() { return this.run ? this.summarize(this.run) : EMPTY; }
    save() {
        if (!this.run) return false;
        const ok = this.store.save(this.run.exportState());
        this.warning = !ok;
        this.noticeKey = ok ? 'saved' : this.store.blocked ? 'blocked' : 'saveFailed';
        return ok;
    }
}

export class Campaign {
    constructor(levels = LEVELS, { debugUnlock = false } = {}) {
        this.levels = levels;
        this.debugUnlock = Boolean(debugUnlock);
        this.sessions = new Map();
    }
    register(id, session) {
        if (!this.levels.some(l => l.id === id && l.scene)) throw new Error(`Level ${id} is not implemented.`);
        if (this.sessions.has(id)) throw new Error(`Level ${id} already registered.`);
        this.sessions.set(id, session);
    }
    getSession(id) { return this.sessions.get(id); }
    snapshot() {
        const entries = this.levels.map(level => {
            const session = this.sessions.get(level.id);
            const ready = Boolean(level.scene && session);
            const data = ready ? session.summary() : EMPTY;
            const completed = ready && Boolean(data.completed);
            return { level, ready, data, completed };
        });
        const byId = new Map(entries.map(entry => [entry.level.id, entry]));
        // Follow only this level's prerequisite chain, including saved progress
        // earned in debug mode. Independent branches never block each other.
        const blockingLevel = level => {
            const visited = new Set([level.id]);
            let required = level.requires;
            while (required != null) {
                if (visited.has(required)) throw new Error('Circular level prerequisite.');
                visited.add(required);
                const entry = byId.get(required);
                if (!entry?.completed) return required;
                required = entry.level.requires;
            }
            return null;
        };
        const levels = entries.map(({ level, ready, data, completed }) => {
            const blockingLevelId = blockingLevel(level);
            const progressionUnlocked = blockingLevelId === null;
            const unlocked = progressionUnlocked || this.debugUnlock;
            const mastered = completed && Boolean(data.mastered);
            const status = !unlocked ? 'locked' : mastered ? 'mastered' : completed ? 'completed' : data.started ? 'in-progress' : 'available';
            return { ...level, ...data, ready, unlocked, progressionUnlocked, blockingLevelId, completed, mastered, status, canEnter: ready && unlocked };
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
