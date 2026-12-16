import { ScoreManager } from './ScoreManager.js';
import { AdaptiveSelector, earlyLevelScheduling } from './AdaptiveSelector.js';
import { assessMastery } from './Mastery.js';
import { makePuzzle, chooseDifficulty, answerText, normalizeWord, checkPuzzle, canUseLetterHint, fillLetterHint } from '../mechanics/LetterAssembly.js';

export const ASSEMBLY = 'assembly';
const HISTORY_LIMIT = 100;
const emptyRecords = () => ({ completedRuns: 0, bestStars: 0, bestEfficiency: null, bestScore: 0, bestStreak: 0, lastCompletion: null });
const int = n => Number.isSafeInteger(n) && n >= 0;
export class AssemblyRun {
    constructor(items, { previousWeights = null, records = null, recentAnswers = [], random = Math.random } = {}) {
        this.items = items;
        this.byId = new Map(items.map(i => [i.id, i]));
        this.random = random;
        this.selector = new AdaptiveSelector([{ id: ASSEMBLY, itemIds: items.map(i => i.id) }], { ...earlyLevelScheduling(items.length), previous: previousWeights, random });
        this.score = new ScoreManager();
        this.records = records ? structuredClone(records) : emptyRecords();
        this.recentAnswers = recentAnswers.map(a => ({ ...a }));
        this.puzzle = null;
    }
    get item() { return this.puzzle ? this.byId.get(this.puzzle.itemId) : null; }
    get canHint() { return canUseLetterHint(this.puzzle, this.item?.hebrew); }
    get finished() { return Boolean(this.puzzle?.result) && this.selector.completed; }
    get assessment() {
        const m = this.selector.mechanics.get(ASSEMBLY);
        return assessMastery({ history: this.recentAnswers, mechanics: [{ id: m.id, weight: m.weight, itemIds: [...m.items.keys()] }], completed: this.records.completedRuns > 0 || this.finished });
    }
    nextQuestion() {
        if (this.puzzle && (!this.puzzle.result || this.finished)) return false;
        let next = this.selector.select();
        // A pool with fewer than four unique items cannot maintain three intervening answers.
        // Prefer the least recently used item only when no normal selection is possible.
        if (!next && this.items.length < 4) {
            const id = [...this.byId.keys()].sort((a,b) => (this.selector.lastByItem.get(a) ?? -1) - (this.selector.lastByItem.get(b) ?? -1))[0];
            next = { mechanicId: ASSEMBLY, itemId: id };
        }
        if (!next) return false;
        const state = this.selector.getItem(ASSEMBLY, next.itemId);
        this.puzzle = makePuzzle(this.byId.get(next.itemId), chooseDifficulty(state.weight), this.random);
        this.selector.present(ASSEMBLY, next.itemId);
        return true;
    }
    select(index) {
        const p = this.puzzle;
        if (!p || p.result || !Number.isInteger(index) || index < 0 || index >= p.letters.length || p.selected.includes(index)) return false;
        p.selected.push(index); return true;
    }
    remove(position) {
        const p = this.puzzle;
        if (!p || p.result || !Number.isInteger(position) || position < 0 || position >= p.selected.length) return false;
        p.selected.splice(position, 1); return true;
    }
    move(position, delta) {
        const p = this.puzzle, to = position + delta;
        if (!p || p.result || !Number.isInteger(position) || ![-1,1].includes(delta) || position < 0 || position >= p.selected.length || to < 0 || to >= p.selected.length) return false;
        [p.selected[position], p.selected[to]] = [p.selected[to], p.selected[position]]; return true;
    }
    clear() { if (!this.puzzle || this.puzzle.result || !this.puzzle.selected.length) return false; this.puzzle.selected = []; return true; }
    hint() { return fillLetterHint(this.puzzle, this.item?.hebrew); }
    submit() {
        const p = this.puzzle;
        if (!p || p.result || !p.selected.length) return null;
        const correct = answerText(p) === normalizeWord(this.item.hebrew);
        const points = this.score.record(correct);
        this.selector.record(ASSEMBLY, p.itemId, correct);
        this.recentAnswers.push({ mechanicId: ASSEMBLY, itemId: p.itemId, correct, assisted: p.difficulty === 'guided', forced: false, points });
        if (this.recentAnswers.length > HISTORY_LIMIT) this.recentAnswers.shift();
        p.result = { correct, points };
        if (this.finished) {
            const r = this.records;
            r.completedRuns++;
            r.bestStars = Math.max(r.bestStars, this.score.stars(true));
            r.bestEfficiency = Math.max(r.bestEfficiency ?? 0, this.score.efficiency);
            r.bestScore = Math.max(r.bestScore, this.score.score);
            r.bestStreak = Math.max(r.bestStreak, this.score.bestStreak);
            r.lastCompletion = this.score.exportState();
        }
        return p.result;
    }
    replay() {
        if (!this.finished) throw new Error('Finish the level before replaying.');
        return new AssemblyRun(this.items, { previousWeights: this.selector.exportWeights(), records: this.records, recentAnswers: this.recentAnswers, random: this.random });
    }
    exportState() {
        return { puzzle: structuredClone(this.puzzle), score: this.score.exportState(), selector: this.selector.exportState(), records: structuredClone(this.records), recentAnswers: structuredClone(this.recentAnswers) };
    }
    static fromState(items, state, random = Math.random) {
        const r = state?.records;
        if (!r || !int(r.completedRuns) || !int(r.bestStars) || r.bestStars > 3 || !int(r.bestScore) || !int(r.bestStreak) ||
            (r.completedRuns ? !Number.isFinite(r.bestEfficiency) || r.bestEfficiency < 0 || r.bestEfficiency > 100 || !r.bestStars || !r.lastCompletion : r.bestStars !== 0 || r.bestEfficiency !== null || r.bestScore !== 0 || r.bestStreak !== 0 || r.lastCompletion !== null)) throw new Error('Invalid assembly records.');
        if (r.lastCompletion) ScoreManager.fromState(r.lastCompletion);
        const ids = new Set(items.map(i => i.id));
        if (!Array.isArray(state.recentAnswers) || state.recentAnswers.length > HISTORY_LIMIT || state.recentAnswers.some(a => !a || a.mechanicId !== ASSEMBLY || !ids.has(a.itemId) || typeof a.correct !== 'boolean' || typeof a.assisted !== 'boolean' || a.forced !== false || ![0,100,125,150,175,200].includes(a.points) || a.correct !== (a.points > 0))) throw new Error('Invalid assembly history.');
        const run = new AssemblyRun(items, { records: r, recentAnswers: state.recentAnswers, random });
        run.score = ScoreManager.fromState(state.score);
        run.selector.restoreState(state.selector);
        const correct = [...run.selector.mechanics.get(ASSEMBLY).items.values()].reduce((sum, i) => sum + i.correct, 0);
        if (run.selector.clock !== run.score.attempts || correct !== run.score.correct) throw new Error('Assembly score and coverage disagree.');
        if (state.puzzle !== null) {
            const item = run.byId.get(state.puzzle?.itemId);
            if (!item) throw new Error('Unknown assembly item.');
            run.puzzle = checkPuzzle(structuredClone(state.puzzle), item);
            const progress = run.selector.getItem(ASSEMBLY, item.id);
            if (progress.presentedAt === null || progress.presentedAt !== run.score.attempts - Number(Boolean(run.puzzle.result))) throw new Error('Puzzle and attempt count disagree.');
            if (run.puzzle.result) {
                const last = run.recentAnswers.at(-1);
                if (!last || last.itemId !== item.id || last.correct !== run.puzzle.result.correct || last.points !== run.puzzle.result.points || last.assisted !== (run.puzzle.difficulty === 'guided')) throw new Error('Puzzle and answer history disagree.');
            }
        } else if (run.score.attempts || run.selector.lastByItem.size) throw new Error('Missing active assembly puzzle.');
        if (run.finished && !r.completedRuns) throw new Error('Missing assembly completion record.');
        return run;
    }
}
