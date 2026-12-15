import { ScoreManager } from './ScoreManager.js';
import { AdaptiveSelector } from './AdaptiveSelector.js';
import { assessMastery } from './Mastery.js';
import { PIEL_FORM_CHOICES, PIEL_FORM_CHOICES_BASE, PIEL_FUTURE_AMBIGUOUS_CHOICES, answerMatches } from '../mechanics/Piel.js';
import { shuffle } from '../mechanics/Matching.js';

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
        this.random = random;
        const pools = [IDENTIFY, CONSTRUCT].map(id => ({ id, itemIds: units.filter(unit => unit.mechanic === id).map(unit => unit.id) }));
        this.selector = new AdaptiveSelector(pools, { previous: previousWeights, random });
        this.score = new ScoreManager();
        this.records = records ? structuredClone(records) : emptyRecords();
        this.recentAnswers = recentAnswers.map(answer => ({ ...answer }));
        this.puzzle = null;
    }
    get unit() { return this.puzzle ? this.byId.get(this.puzzle.unitId) : null; }
    get finished() { return Boolean(this.puzzle?.result) && this.selector.completed; }
    get assessment() {
        const mechanics = [...this.selector.mechanics.values()].map(mechanic => ({ id: mechanic.id, weight: mechanic.weight, itemIds: [...mechanic.items.keys()] }));
        return assessMastery({ history: this.recentAnswers, mechanics, completed: this.records.completedRuns > 0 || this.finished });
    }
    nextQuestion() {
        if (this.puzzle && (!this.puzzle.result || this.finished)) return false;
        const identify = this.selector.mechanics.get(IDENTIFY);
        const activeMechanic = [...identify.items.values()].some(item => !item.completed) ? IDENTIFY : CONSTRUCT;
        const next = this.selector.select({ allow: mechanicId => mechanicId === activeMechanic });
        if (!next) return false;
        const unit = this.byId.get(next.itemId);
        const alternateChoice = PIEL_FUTURE_AMBIGUOUS_CHOICES[Math.floor(this.random() * PIEL_FUTURE_AMBIGUOUS_CHOICES.length)];
        const expectedClassification = unit.classifications?.length
            ? PIEL_FUTURE_AMBIGUOUS_CHOICES[Math.floor(this.random() * PIEL_FUTURE_AMBIGUOUS_CHOICES.length)]
            : unit.form;
        const choiceKeys = unit.kind === IDENTIFY
            ? shuffle([...PIEL_FORM_CHOICES_BASE, unit.classifications?.length ? expectedClassification : alternateChoice], this.random)
            : null;
        this.puzzle = { unitId: next.itemId, answer: '', result: null, expectedClassification: unit.kind === IDENTIFY ? expectedClassification : null, choiceKeys };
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
    exportState() { return { puzzle: structuredClone(this.puzzle), score: this.score.exportState(), selector: this.selector.exportState(), records: structuredClone(this.records), recentAnswers: structuredClone(this.recentAnswers) }; }
    static fromState(units, state, random = Math.random) {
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
            const ambiguousChoices = Array.isArray(choiceKeys) ? choiceKeys.filter(key => PIEL_FUTURE_AMBIGUOUS_CHOICES.includes(key)) : [];
            const validIdentification = unit?.kind === IDENTIFY && Array.isArray(choiceKeys) && choiceKeys.length === 4 && new Set(choiceKeys).size === 4 &&
                choiceKeys.every(key => PIEL_FORM_CHOICES.includes(key)) && ambiguousChoices.length === 1 &&
                choiceKeys.includes(state.puzzle.expectedClassification) &&
                (unit.classifications?.length ? unit.classifications.includes(state.puzzle.expectedClassification) : state.puzzle.expectedClassification === unit.form);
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
        if (run.finished && !records.completedRuns) throw new Error('Missing Pi’el completion record.');
        return run;
    }
}
