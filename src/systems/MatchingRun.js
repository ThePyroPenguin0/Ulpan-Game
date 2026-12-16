import { ScoreManager } from './ScoreManager.js';
import { assessMastery } from './Mastery.js';
import { AdaptiveSelector, earlyLevelScheduling } from './AdaptiveSelector.js';
import { MatchingBoard } from '../mechanics/Matching.js';
import { makeAdaptiveBoard } from '../mechanics/AdaptiveMatching.js';

const MECHANIC = 'matching';
const HISTORY_LIMIT = 100;
const emptyRecords = () => ({ completedRuns: 0, bestStars: 0, bestEfficiency: null, bestScore: 0, bestStreak: 0, lastCompletion: null });
const int = n => Number.isSafeInteger(n) && n >= 0;
const percentage = n => Number.isFinite(n) && n >= 0 && n <= 100;

// Serializable level session, independent of Phaser and browser storage.
export class MatchingRun {
    constructor(items, { previousWeights = null, records = null, recentAnswers = [], random = Math.random } = {}) {
        this.items = items;
        this.random = random;
        this.selector = new AdaptiveSelector([{ id: MECHANIC, itemIds: items.map(i => i.id) }], { ...earlyLevelScheduling(items.length), previous: previousWeights, random });
        this.score = new ScoreManager();
        this.board = null;
        this.boardIndex = 0;
        this.records = records ? structuredClone(records) : emptyRecords();
        this.recentAnswers = recentAnswers.map(a => ({ ...a }));
    }
    get finished() { return !!this.board?.completed && this.selector.completed; }
    get assessment() {
        return assessMastery({
            history: this.recentAnswers,
            mechanics: [...this.selector.mechanics.values()].map(m => ({
                id: m.id, weight: m.weight, itemIds: [...m.items.keys()]
            })),
            completed: this.records.completedRuns > 0 || this.finished
        });
    }
    nextBoard() {
        if (this.board && (!this.board.completed || this.finished)) return false;
        const items = makeAdaptiveBoard(this.items, this.selector);
        if (!items.length) return false;
        if (this.board) this.boardIndex++;
        this.board = new MatchingBoard(items, this.random);
        return true;
    }
    attempt(hebrewId, englishId) {
        if (!this.board || this.board.completed) throw new Error('No active matching board.');
        const result = this.board.attempt(hebrewId, englishId);
        const points = this.score.record(result.correct);
        this.selector.record(MECHANIC, result.item.id, result.correct);
        this.recentAnswers.push({ mechanicId: MECHANIC, itemId: result.item.id, correct: result.correct, assisted: result.assisted, forced: result.forced, points });
        if (this.recentAnswers.length > HISTORY_LIMIT) this.recentAnswers.shift();
        if (this.finished) {
            const r = this.records;
            const stars = this.score.stars(true);
            r.completedRuns++;
            r.bestStars = Math.max(r.bestStars, stars);
            r.bestEfficiency = Math.max(r.bestEfficiency ?? 0, this.score.efficiency);
            r.bestScore = Math.max(r.bestScore, this.score.score);
            r.bestStreak = Math.max(r.bestStreak, this.score.bestStreak);
            r.lastCompletion = this.score.exportState();
        }
        return { ...result, points };
    }
    replay() {
        if (!this.finished) throw new Error('Finish the level before replaying.');
        return new MatchingRun(this.items, { previousWeights: this.selector.exportWeights(), records: this.records, recentAnswers: this.recentAnswers, random: this.random });
    }
    exportState() {
        return { boardIndex: this.boardIndex, board: this.board?.exportState() ?? null, score: this.score.exportState(),
            selector: this.selector.exportState(), records: structuredClone(this.records), recentAnswers: this.recentAnswers.map(a => ({ ...a })) };
    }
    static fromState(items, state, random = Math.random) {
        if (!state || !int(state.boardIndex)) throw new Error('Invalid level save.');
        const ids = new Set(items.map(i => i.id));
        const r = state.records;
        if (!r || !int(r.completedRuns) || !int(r.bestStars) || r.bestStars > 3 || !int(r.bestScore) || !int(r.bestStreak) ||
            (r.completedRuns ? !percentage(r.bestEfficiency) || r.bestStars < 1 || !r.lastCompletion : r.bestEfficiency !== null || r.bestStars !== 0 || r.bestScore !== 0 || r.bestStreak !== 0 || r.lastCompletion !== null)) throw new Error('Invalid personal records.');
        if (r.lastCompletion) ScoreManager.fromState(r.lastCompletion);
        if (!Array.isArray(state.recentAnswers) || state.recentAnswers.length > HISTORY_LIMIT || state.recentAnswers.some(a => !a || a.mechanicId !== MECHANIC || !ids.has(a.itemId) ||
            ['correct', 'assisted', 'forced'].some(k => typeof a[k] !== 'boolean') || ![0,100,125,150,175,200].includes(a.points) || a.correct !== (a.points > 0))) throw new Error('Invalid answer history.');
        const run = new MatchingRun(items, { records: r, recentAnswers: state.recentAnswers, random });
        run.score = ScoreManager.fromState(state.score);
        run.selector.restoreState(state.selector);
        const correct = [...run.selector.mechanics.get(MECHANIC).items.values()].reduce((sum, i) => sum + i.correct, 0);
        if (run.selector.clock !== run.score.attempts || correct !== run.score.correct) throw new Error('Score and coverage disagree.');
        run.boardIndex = state.boardIndex;
        run.board = state.board === null ? null : MatchingBoard.fromState(items, state.board);
        if (!run.board && (run.boardIndex || run.score.attempts)) throw new Error('Missing active board.');
        if (run.board) for (const id of run.board.items.keys()) {
            const item = run.selector.getItem(MECHANIC, id);
            if (item.presentedAt === null || (!run.board.remaining.has(id) && !item.completed)) throw new Error('Board and coverage disagree.');
        }
        if (run.finished && !r.completedRuns) throw new Error('Missing completion record.');
        return run;
    }
}
