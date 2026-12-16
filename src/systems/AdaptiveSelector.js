// Pure adaptive scheduling. No Phaser, browser storage, or wall-clock dependency.
export const DEFAULT_WEIGHTS = Object.freeze({ initial: 1, correct: -0.05, incorrect: 0.10, min: 0.5, max: 2 });
// Early vocabulary levels prioritize first exposure and the most recent mistake.
export function earlyLevelScheduling(total) {
    return { coverageRate: 0.35, overdueAfter: Math.max(4, Math.ceil(total * 0.75)),
        unseenMultiplier: 1.7, retryMultiplier: 2.5, itemSettings: { incorrect: 0.20 } };
}
export function adjustWeight(weight, correct, settings = DEFAULT_WEIGHTS) {
    if (typeof correct !== 'boolean') throw new TypeError('Expected a boolean answer.');
    const next = weight + (correct ? settings.correct : settings.incorrect);
    return Math.min(settings.max, Math.max(settings.min, Math.round(next * 1e10) / 1e10));
}
export function recencyMultiplier(distance) {
    return Math.min(1, Math.max(0, (distance - 2) / 4));
}
export function weightedPick(candidates, random = Math.random) {
    const eligible = candidates.filter(c => Number.isFinite(c.weight) && c.weight > 0);
    const total = eligible.reduce((sum, c) => sum + c.weight, 0);
    if (!total) return null;
    let target = random() * total;
    for (const candidate of eligible) {
        target -= candidate.weight;
        if (target < 0) return candidate.value;
    }
    return eligible.at(-1).value;
}

// Preserve attempts and coverage when a level adds curriculum units.
export function extendAdaptiveState(pools, legacyPools, state) {
    new AdaptiveSelector(legacyPools).restoreState(state);
    const next = new AdaptiveSelector(pools).exportState();
    next.clock = state.clock;
    next.lastByItem = structuredClone(state.lastByItem);
    for (const old of state.mechanics) {
        const group = next.mechanics.find(m => m.id === old.id);
        if (!group) throw new Error('Unknown saved mechanic.');
        group.weight = old.weight;
        for (const row of old.items) {
            const index = group.items.findIndex(item => item.id === row.id);
            if (index < 0) throw new Error('Unknown saved item.');
            group.items[index] = structuredClone(row);
        }
    }
    return next;
}

export function unitPools(units) {
    return [...new Set(units.map(unit => unit.mechanic))].map(id => ({
        id, itemIds: units.filter(unit => unit.mechanic === id).map(unit => unit.id)
    }));
}

// IDs are scoped by mechanic; the same word may be recognized well but spelled poorly.
// Pools: [{ id: 'matching', itemIds: ['word_1', ...] }].
export class AdaptiveSelector {
    constructor(pools, { random = Math.random, itemSettings = {}, mechanicSettings = {}, coverageRate = 0.10, overdueAfter = null, unseenMultiplier = 1, retryMultiplier = 1, previous = null } = {}) {
        this.random = random;
        this.itemSettings = { ...DEFAULT_WEIGHTS, ...itemSettings };
        this.mechanicSettings = { ...DEFAULT_WEIGHTS, ...mechanicSettings };
        this.coverageRate = coverageRate;
        this.unseenMultiplier = unseenMultiplier;
        this.retryMultiplier = retryMultiplier;
        this.clock = 0; // number of submitted answers in this level run
        this.mechanics = new Map();
        this.lastByItem = new Map(); // cross-mechanic recency, within this selector
        for (const pool of pools) {
            if (!pool.id || this.mechanics.has(pool.id) || !pool.itemIds.length || new Set(pool.itemIds).size !== pool.itemIds.length) throw new Error('Invalid mechanic pool.');
            const old = previous?.mechanics?.find(m => m.id === pool.id);
            const restored = (value, settings) => Number.isFinite(value) ? Math.max(settings.min, Math.min(settings.max, value)) : settings.initial;
            this.mechanics.set(pool.id, {
                id: pool.id,
                weight: restored(old?.weight, this.mechanicSettings),
                items: new Map(pool.itemIds.map(id => [id, {
                    id, weight: restored(old?.items?.find(i => i.id === id)?.weight, this.itemSettings),
                    completed: false, presentedAt: null, attempts: 0, correct: 0, lastAnswerCorrect: null
                }]))
            });
        }
        this.total = [...this.mechanics.values()].reduce((n, m) => n + m.items.size, 0);
        if (!this.total) throw new Error('At least one educational item is required.');
        this.overdueAfter = overdueAfter ?? 2 * this.total;
    }
    getItem(mechanicId, itemId) {
        const item = this.mechanics.get(mechanicId)?.items.get(itemId);
        if (!item) throw new Error(`Unknown item: ${mechanicId}/${itemId}`);
        return item;
    }
    metrics(mechanicId, itemId) {
        const item = this.getItem(mechanicId, itemId);
        const age = this.clock - (item.presentedAt ?? 0);
        const last = this.lastByItem.get(itemId);
        const recency = last === undefined ? 1 : recencyMultiplier(this.clock - last);
        const coverage = item.completed ? 1 : 1 + this.coverageRate * age;
        const priority = item.attempts === 0 ? this.unseenMultiplier : item.lastAnswerCorrect === false ? this.retryMultiplier : 1;
        return { age, recency, coverage, priority, effective: item.weight * recency * coverage * priority,
            overdue: !item.completed && age >= this.overdueAfter };
    }
    // Filter permits board-specific constraints, e.g. no duplicate visible translations.
    // Returns null rather than silently breaking cooldowns. Selection alone has no side effects.
    select({ allow = () => true } = {}) {
        const groups = [];
        const overdue = [];
        for (const m of this.mechanics.values()) {
            const entries = [];
            for (const item of m.items.values()) {
                if (!allow(m.id, item.id)) continue;
                const stats = this.metrics(m.id, item.id);
                if (stats.effective <= 0) continue;
                const value = { mechanicId: m.id, itemId: item.id };
                entries.push({ value, weight: stats.effective });
                if (stats.overdue) overdue.push({ value, age: stats.age });
            }
            if (entries.length) groups.push({ value: entries, weight: m.weight });
        }
        if (overdue.length) {
            const oldest = Math.max(...overdue.map(i => i.age));
            return weightedPick(overdue.filter(i => i.age === oldest).map(i => ({ value: i.value, weight: 1 })), this.random);
        }
        const group = weightedPick(groups, this.random);
        return group ? weightedPick(group, this.random) : null;
    }
    present(mechanicId, itemId) {
        const item = this.getItem(mechanicId, itemId);
        item.presentedAt = this.clock;
        this.lastByItem.set(itemId, this.clock);
    }
    record(mechanicId, itemId, correct) {
        if (typeof correct !== 'boolean') throw new TypeError('Expected a boolean answer.');
        const item = this.getItem(mechanicId, itemId);
        if (item.presentedAt === null) throw new Error('Present an item before recording an answer.');
        const mechanic = this.mechanics.get(mechanicId);
        item.weight = adjustWeight(item.weight, correct, this.itemSettings);
        mechanic.weight = adjustWeight(mechanic.weight, correct, this.mechanicSettings);
        item.attempts++;
        item.lastAnswerCorrect = correct;
        if (correct) { item.correct++; item.completed = true; }
        this.clock++;
        this.lastByItem.set(itemId, this.clock); // feedback/answer starts cooldown anew
    }
    get completedCount() {
        return [...this.mechanics.values()].reduce((n, m) => n + [...m.items.values()].filter(i => i.completed).length, 0);
    }
    get completed() { return this.completedCount === this.total; }
    exportState() {
        return { clock: this.clock, lastByItem: [...this.lastByItem],
            mechanics: [...this.mechanics.values()].map(m => ({ id: m.id, weight: m.weight,
                items: [...m.items.values()].map(item => ({ ...item })) })) };
    }
    restoreState(state) {
        const int = n => Number.isSafeInteger(n) && n >= 0;
        const validWeight = (n, settings) => Number.isFinite(n) && n >= settings.min && n <= settings.max;
        if (!state || !int(state.clock) || !Array.isArray(state.mechanics) || state.mechanics.length !== this.mechanics.size ||
            !Array.isArray(state.lastByItem)) throw new Error('Invalid adaptive save.');
        const knownIds = new Set([...this.mechanics.values()].flatMap(m => [...m.items.keys()]));
        const last = new Map();
        for (const pair of state.lastByItem) {
            if (!Array.isArray(pair) || pair.length !== 2 || !knownIds.has(pair[0]) || last.has(pair[0]) || !int(pair[1]) || pair[1] > state.clock) throw new Error('Invalid recency save.');
            last.set(pair[0], pair[1]);
        }
        const seenMechanics = new Set();
        let attempts = 0;
        for (const saved of state.mechanics) {
            const m = this.mechanics.get(saved?.id);
            if (!m || seenMechanics.has(m.id) || !validWeight(saved.weight, this.mechanicSettings) || !Array.isArray(saved.items) || saved.items.length !== m.items.size) throw new Error('Invalid mechanic save.');
            seenMechanics.add(m.id);
            m.weight = saved.weight;
            const seen = new Set();
            for (const row of saved.items) {
                const item = m.items.get(row?.id);
                if (!item || seen.has(row.id) || !validWeight(row.weight, this.itemSettings) || !int(row.attempts) || !int(row.correct) || row.correct > row.attempts ||
                    row.completed !== (row.correct > 0) || (row.presentedAt !== null && (!int(row.presentedAt) || row.presentedAt > state.clock || !last.has(row.id) || last.get(row.id) < row.presentedAt)) ||
                    (row.attempts && row.presentedAt === null)) throw new Error('Invalid item save.');
                seen.add(row.id);
                attempts += row.attempts;
                if (row.lastAnswerCorrect !== undefined && row.lastAnswerCorrect !== null && typeof row.lastAnswerCorrect !== 'boolean') throw new Error('Invalid saved answer status.');
                const lastAnswerCorrect = row.lastAnswerCorrect ?? (row.attempts === 0 ? null : row.correct === 0 ? false : row.correct === row.attempts ? true : null);
                if ((!row.attempts && lastAnswerCorrect !== null) || (lastAnswerCorrect === true && !row.correct) ||
                    (lastAnswerCorrect === false && row.correct === row.attempts)) throw new Error('Inconsistent saved answer status.');
                Object.assign(item, { weight: row.weight, attempts: row.attempts, correct: row.correct, completed: row.completed, presentedAt: row.presentedAt, lastAnswerCorrect });
            }
        }
        if (attempts !== state.clock) throw new Error('Inconsistent saved attempt count.');
        this.clock = state.clock;
        this.lastByItem = last;
        return this;
    }
    // Weights only. Coverage and recency reset for a fresh run; no disk persistence yet.
    exportWeights() {
        return { mechanics: [...this.mechanics.values()].map(m => ({ id: m.id, weight: m.weight,
            items: [...m.items.values()].map(i => ({ id: i.id, weight: i.weight })) })) };
    }
}
