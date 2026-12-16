import { ScoreManager } from './ScoreManager.js';
import { AdaptiveSelector, earlyLevelScheduling } from './AdaptiveSelector.js';
import { assessMastery } from './Mastery.js';
import { answerMatches } from '../mechanics/Production.js';

export const PRODUCTION = 'production';
const TRANSFORM = 'transformation';
const HISTORY_LIMIT = 100;
const emptyRecords = () => ({ completedRuns: 0, bestStars: 0, bestEfficiency: null, bestScore: 0, bestStreak: 0, lastCompletion: null });
const isCount = n => Number.isSafeInteger(n) && n >= 0;

export class ProductionRun {
    constructor(units, { previousWeights = null, records = null, recentAnswers = [], random = Math.random } = {}) {
        this.units = units;
        this.byId = new Map(units.map(unit => [unit.id, unit]));
        this.random = random;
        const pools = [
            { id: PRODUCTION, itemIds: units.filter(unit => unit.mechanic === 'recall').map(unit => unit.id) },
            { id: TRANSFORM, itemIds: units.filter(unit => unit.mechanic === 'transform').map(unit => unit.id) }
        ].filter(pool => pool.itemIds.length);
        this.selector = new AdaptiveSelector(pools, { ...earlyLevelScheduling(units.length), previous: previousWeights, random });
        this.score = new ScoreManager();
        this.records = records ? structuredClone(records) : emptyRecords();
        this.recentAnswers = recentAnswers.map(answer => ({ ...answer }));
        this.puzzle = null;
    }
    get unit() { return this.puzzle ? this.byId.get(this.puzzle.unitId) : null; }
    get item() { return this.unit ? this.unit.item : null; }
    get finished() { return Boolean(this.puzzle?.result) && this.selector.completed; }
    get assessment() {
        const mechanics = [...this.selector.mechanics.values()].map(mechanic => ({
            id: mechanic.id, weight: mechanic.weight, itemIds: [...mechanic.items.keys()]
        }));
        return assessMastery({ history: this.recentAnswers, mechanics, completed: this.records.completedRuns > 0 || this.finished });
    }
    nextQuestion() {
        if (this.puzzle && (!this.puzzle.result || this.finished)) return false;
        // Keep the intended two-stage progression: recall the full assigned
        // vocabulary first, then practice the transformations represented in data.
        const recall = this.selector.mechanics.get(PRODUCTION);
        const activeMechanic = [...recall.items.values()].some(item => !item.completed) ? PRODUCTION : TRANSFORM;
        const next = this.selector.select({ allow: mechanicId => mechanicId === activeMechanic });
        if (!next) return false;
        this.puzzle = { unitId: next.itemId, answer: '', result: null };
        this.selector.present(next.mechanicId, next.itemId);
        return true;
    }
    append(character) {
        if (!this.puzzle || this.puzzle.result || typeof character !== 'string' || ![...character].length || !/^[\u05D0-\u05EA ]+$/u.test(character)) return false;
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
    submit() {
        const puzzle = this.puzzle;
        if (!puzzle || puzzle.result || !puzzle.answer.trim()) return null;
        const unit = this.unit;
        const mechanicId = unit.mechanic === 'recall' ? PRODUCTION : TRANSFORM;
        const correct = answerMatches(puzzle.answer, unit.accepted);
        const points = this.score.record(correct);
        this.selector.record(mechanicId, unit.id, correct);
        this.recentAnswers.push({ mechanicId, itemId: unit.id, correct, assisted: false, forced: false, points });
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
        return new ProductionRun(this.units, { previousWeights: this.selector.exportWeights(), records: this.records, recentAnswers: this.recentAnswers, random: this.random });
    }
    exportState() {
        return { puzzle: structuredClone(this.puzzle), score: this.score.exportState(), selector: this.selector.exportState(), records: structuredClone(this.records), recentAnswers: structuredClone(this.recentAnswers) };
    }
    static fromState(units, state, random = Math.random) {
        const records = state?.records;
        if (!records || !isCount(records.completedRuns) || !isCount(records.bestStars) || records.bestStars > 3 || !isCount(records.bestScore) || !isCount(records.bestStreak) ||
            (records.completedRuns ? !Number.isFinite(records.bestEfficiency) || records.bestEfficiency < 0 || records.bestEfficiency > 100 || !records.bestStars || !records.lastCompletion : records.bestStars !== 0 || records.bestEfficiency !== null || records.bestScore !== 0 || records.bestStreak !== 0 || records.lastCompletion !== null)) throw new Error('Invalid production records.');
        if (records.lastCompletion) ScoreManager.fromState(records.lastCompletion);
        const byId = new Map(units.map(unit => [unit.id, unit]));
        if (!Array.isArray(state.recentAnswers) || state.recentAnswers.length > HISTORY_LIMIT || state.recentAnswers.some(answer => !answer || !byId.has(answer.itemId) || typeof answer.correct !== 'boolean' || answer.assisted !== false || answer.forced !== false || ![0,100,125,150,175,200].includes(answer.points) || answer.correct !== (answer.points > 0))) throw new Error('Invalid production history.');
        const run = new ProductionRun(units, { records, recentAnswers: state.recentAnswers, random });
        run.score = ScoreManager.fromState(state.score);
        run.selector.restoreState(state.selector);
        const completedCorrect = [...run.selector.mechanics.values()].reduce((sum, mechanic) => sum + [...mechanic.items.values()].reduce((n, item) => n + item.correct, 0), 0);
        if (run.selector.clock !== run.score.attempts || completedCorrect !== run.score.correct) throw new Error('Production score and coverage disagree.');
        if (state.puzzle !== null) {
            const unit = byId.get(state.puzzle?.unitId);
            if (!unit || typeof state.puzzle.answer !== 'string' || (state.puzzle.result !== null && (!state.puzzle.result || typeof state.puzzle.result.correct !== 'boolean' || ![0,100,125,150,175,200].includes(state.puzzle.result.points) || state.puzzle.result.correct !== (state.puzzle.result.points > 0) || state.puzzle.result.correct !== answerMatches(state.puzzle.answer, unit.accepted)))) throw new Error('Invalid saved production question.');
            const progress = run.selector.getItem(unit.mechanic === 'recall' ? PRODUCTION : TRANSFORM, unit.id);
            if (progress.presentedAt === null || progress.presentedAt !== run.score.attempts - Number(Boolean(state.puzzle.result))) throw new Error('Production question and attempt count disagree.');
            if (state.puzzle.result) {
                const last = run.recentAnswers.at(-1);
                if (!last || last.itemId !== unit.id || last.correct !== state.puzzle.result.correct || last.points !== state.puzzle.result.points) throw new Error('Production question and answer history disagree.');
            }
            run.puzzle = structuredClone(state.puzzle);
        } else if (run.score.attempts || run.selector.lastByItem.size) throw new Error('Missing active production question.');
        if (run.finished && !records.completedRuns) throw new Error('Missing production completion record.');
        return run;
    }
}
