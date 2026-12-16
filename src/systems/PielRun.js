import { ScoreManager } from './ScoreManager.js';
import { AdaptiveSelector } from './AdaptiveSelector.js';
import { assessMastery } from './Mastery.js';
import { PIEL_FORM_CHOICES, makePielChoices, validPielChoices, answerMatches } from '../mechanics/Piel.js';

const IDENTIFY = 'identify';
const CONSTRUCT = 'construct';
const HISTORY_LIMIT = 100;
const emptyRecords = () => ({ completedRuns: 0, bestStars: 0, bestEfficiency: null, bestScore: 0, bestStreak: 0, lastCompletion: null });
const isCount = n => Number.isSafeInteger(n) && n >= 0;
const matchesUnit = (answer, unit, puzzle) => unit.kind === IDENTIFY ? answer === puzzle.expectedClassification : answerMatches(answer, unit.accepted);

export class PielRun {
    constructor(units, { previousWeights = null, records = null, recentAnswers = [], random = Math.random } = {}) {
        this.units = units;
        this.byId = new Map(units.map(unit => [unit.id, unit]));
        this.slots = new Map();
        for (const unit of units) {
            const key = unit.mechanic + ':' + unit.classification;
            if (!this.slots.has(key)) this.slots.set(key, { mechanic: unit.mechanic, units: [] });
            this.slots.get(key).units.push(unit);
        }
        this.random = random;
        const pools = [IDENTIFY, CONSTRUCT].map(id => ({ id, itemIds: units.filter(unit => unit.mechanic === id).map(unit => unit.id) }));
        this.selector = new AdaptiveSelector(pools, { previous: previousWeights, random });
        this.score = new ScoreManager();
        this.records = records ? structuredClone(records) : emptyRecords();
        this.recentAnswers = recentAnswers.map(answer => ({ ...answer }));
        this.puzzle = null;
    }
    get unit() { return this.puzzle ? this.byId.get(this.puzzle.unitId) : null; }
    coveredSlots() {
        return new Set([...this.slots].filter(([, slot]) => slot.units.some(unit =>
            this.selector.getItem(unit.mechanic, unit.id).completed)).map(([key]) => key));
    }
    get coverage() { return { done: this.coveredSlots().size, total: this.slots.size }; }
    get finished() { return Boolean(this.puzzle?.result) && this.coveredSlots().size === this.slots.size; }
    get assessment() {
        const mechanics = [...this.selector.mechanics.values()].map(mechanic => ({ id: mechanic.id, weight: mechanic.weight, itemIds: [...mechanic.items.keys()] }));
        return assessMastery({ history: this.recentAnswers, mechanics, completed: this.records.completedRuns > 0 || this.finished });
    }
    nextQuestion() {
        if (this.puzzle && (!this.puzzle.result || this.finished)) return false;
        const covered = this.coveredSlots();
        const remaining = [...this.slots].filter(([key]) => !covered.has(key));
        const activeMechanic = remaining.some(([, slot]) => slot.mechanic === IDENTIFY) ? IDENTIFY : CONSTRUCT;
        // One correct answer covers a grammatical slot, whichever verb was
        // used. Spread attempts across verbs and avoid showing the same verb
        // for recognition and construction of the same slot where possible.
        const counts = new Map(), eligible = [];
        for (const item of this.selector.mechanics.get(activeMechanic).items.values()) {
            const unit = this.byId.get(item.id);
            counts.set(unit.itemId, (counts.get(unit.itemId) ?? 0) + item.attempts);
            if (!covered.has(activeMechanic + ':' + unit.classification) &&
                this.selector.metrics(activeMechanic, item.id).effective > 0) eligible.push(unit);
        }
        let candidates = eligible;
        if (activeMechanic === CONSTRUCT) {
            const alternatives = eligible.filter(unit => {
                const previous = this.slots.get(IDENTIFY + ':' + unit.classification)?.units.find(u => u.itemId === unit.itemId);
                return !previous || !this.selector.getItem(IDENTIFY, previous.id).completed;
            });
            // Only exclude a verb for a slot when another verb is available.
            const alternativeSlots = new Set(alternatives.map(unit => unit.classification));
            const alternativeIds = new Set(alternatives.map(unit => unit.id));
            candidates = eligible.filter(unit => alternativeIds.has(unit.id) || !alternativeSlots.has(unit.classification));
        }
        const lowest = Math.min(...candidates.map(unit => counts.get(unit.itemId)));
        const preferred = new Set(candidates.filter(unit => counts.get(unit.itemId) === lowest).map(unit => unit.id));
        const next = this.selector.select({ allow: (mechanicId, id) => mechanicId === activeMechanic && (!preferred.size || preferred.has(id)) });
        if (!next) return false;
        const unit = this.byId.get(next.itemId);
        const choices = unit.kind === IDENTIFY ? makePielChoices(unit, this.random) : null;
        this.puzzle = { unitId: next.itemId, answer: '', result: null, expectedClassification: choices?.expected ?? null, choiceKeys: choices?.keys ?? null };
        this.selector.present(next.mechanicId, next.itemId);
        return true;
    }
    append(character) {
        if (!this.puzzle || this.puzzle.result || this.unit.kind !== CONSTRUCT || typeof character !== 'string' || ![...character].length || !/^[\u05D0-\u05EA ]+$/u.test(character)) return false;
        this.puzzle.answer += character;
        return true;
    }
    backspace() {
        if (!this.puzzle || this.puzzle.result || !this.puzzle.answer) return false;
        this.puzzle.answer = [...this.puzzle.answer].slice(0, -1).join('');
        return true;
    }
    clear() {
        if (!this.puzzle || this.puzzle.result || !this.puzzle.answer) return false;
        this.puzzle.answer = '';
        return true;
    }
    choose(form) {
        if (!this.puzzle || this.puzzle.result || this.unit.kind !== IDENTIFY || !PIEL_FORM_CHOICES.includes(form) || !this.puzzle.choiceKeys.includes(form)) return false;
        this.puzzle.answer = form;
        return this.submit() !== null;
    }
    submit() {
        const puzzle = this.puzzle;
        if (!puzzle || puzzle.result || !puzzle.answer.trim()) return null;
        const unit = this.unit;
        const correct = matchesUnit(puzzle.answer, unit, puzzle);
        const points = this.score.record(correct);
        this.selector.record(unit.mechanic, unit.id, correct);
        this.recentAnswers.push({ mechanicId: unit.mechanic, itemId: unit.id, correct, assisted: false, forced: false, points });
        if (this.recentAnswers.length > HISTORY_LIMIT) this.recentAnswers.shift();
        puzzle.result = { correct, points };
        if (this.finished) this.recordCompletion();
        return puzzle.result;
    }
    recordCompletion() {
        const record = this.records;
        record.completedRuns++;
        record.bestStars = Math.max(record.bestStars, this.score.stars(true));
        record.bestEfficiency = Math.max(record.bestEfficiency ?? 0, this.score.efficiency);
        record.bestScore = Math.max(record.bestScore, this.score.score);
        record.bestStreak = Math.max(record.bestStreak, this.score.bestStreak);
        record.lastCompletion = this.score.exportState();
    }
    replay() {
        if (!this.finished) throw new Error('Finish the level before replaying.');
        return new PielRun(this.units, { previousWeights: this.selector.exportWeights(), records: this.records, recentAnswers: this.recentAnswers, random: this.random });
    }
    exportState() { return { coverageVersion: 2, puzzle: structuredClone(this.puzzle), score: this.score.exportState(), selector: this.selector.exportState(), records: structuredClone(this.records), recentAnswers: structuredClone(this.recentAnswers) }; }
    static fromState(units, state, random = Math.random) {
        if (state?.coverageVersion != null && state.coverageVersion !== 2) throw new Error('Invalid Pi’el coverage version.');
        const records = state?.records;
        if (!records || !isCount(records.completedRuns) || !isCount(records.bestStars) || records.bestStars > 3 || !isCount(records.bestScore) || !isCount(records.bestStreak) ||
            (records.completedRuns ? !Number.isFinite(records.bestEfficiency) || records.bestEfficiency < 0 || records.bestEfficiency > 100 || !records.bestStars || !records.lastCompletion : records.bestStars !== 0 || records.bestEfficiency !== null || records.bestScore !== 0 || records.bestStreak !== 0 || records.lastCompletion !== null)) throw new Error('Invalid Pi’el records.');
        if (records.lastCompletion) ScoreManager.fromState(records.lastCompletion);
        const byId = new Map(units.map(unit => [unit.id, unit]));
        if (!Array.isArray(state.recentAnswers) || state.recentAnswers.length > HISTORY_LIMIT || state.recentAnswers.some(answer => !answer || !byId.has(answer.itemId) || typeof answer.correct !== 'boolean' || answer.assisted !== false || answer.forced !== false || ![0,100,125,150,175,200].includes(answer.points) || answer.correct !== (answer.points > 0))) throw new Error('Invalid Pi’el history.');
        const run = new PielRun(units, { records, recentAnswers: state.recentAnswers, random });
        run.score = ScoreManager.fromState(state.score);
        run.selector.restoreState(state.selector);
        const correctCount = [...run.selector.mechanics.values()].reduce((sum, mechanic) => sum + [...mechanic.items.values()].reduce((n, item) => n + item.correct, 0), 0);
        if (run.selector.clock !== run.score.attempts || correctCount !== run.score.correct) throw new Error('Pi’el score and coverage disagree.');
        if (state.puzzle !== null) {
            const unit = byId.get(state.puzzle?.unitId);
            const choiceKeys = state.puzzle.choiceKeys;
            const validIdentification = unit?.kind === IDENTIFY && validPielChoices(unit, choiceKeys, state.puzzle.expectedClassification);
            const validConstruction = unit?.kind === CONSTRUCT && state.puzzle.expectedClassification === null && state.puzzle.choiceKeys === null;
            if (!unit || typeof state.puzzle.answer !== 'string' || (unit.kind === IDENTIFY && !validIdentification) || (unit.kind === CONSTRUCT && !validConstruction) ||
                (unit.kind === IDENTIFY && state.puzzle.answer && !choiceKeys.includes(state.puzzle.answer)) ||
                (unit.kind === CONSTRUCT && state.puzzle.answer && !/^[\u05D0-\u05EA ]+$/u.test(state.puzzle.answer)) ||
                (state.puzzle.result !== null && (!state.puzzle.result || typeof state.puzzle.result.correct !== 'boolean' || ![0,100,125,150,175,200].includes(state.puzzle.result.points) || state.puzzle.result.correct !== (state.puzzle.result.points > 0) || state.puzzle.result.correct !== matchesUnit(state.puzzle.answer, unit, state.puzzle)))) throw new Error('Invalid saved Pi’el question.');
            const progress = run.selector.getItem(unit.mechanic, unit.id);
            if (progress.presentedAt === null || progress.presentedAt !== run.score.attempts - Number(Boolean(state.puzzle.result))) throw new Error('Pi’el question and attempt count disagree.');
            if (state.puzzle.result) {
                const last = run.recentAnswers.at(-1);
                if (!last || last.itemId !== unit.id || last.correct !== state.puzzle.result.correct || last.points !== state.puzzle.result.points) throw new Error('Pi’el question and answer history disagree.');
            }
            run.puzzle = structuredClone(state.puzzle);
        } else if (run.score.attempts || run.selector.lastByItem.size) throw new Error('Missing active Pi’el question.');
        // Older saves required every verb/slot combination. A partially
        // completed old run may already satisfy the new slot-based rule.
        if (run.finished && state.coverageVersion == null && !run.selector.completed) run.recordCompletion();
        if (run.finished && !run.records.completedRuns) throw new Error("Missing Pi'el completion record.");
        return run;
    }
}
