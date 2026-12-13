import { ScoreManager } from './ScoreManager.js';

// Assessment settings are separate from the adaptive scheduler and campaign score.
export const MASTERY_RULES = Object.freeze({
    proficiencyWindow: 15,
    requiredCorrect: 12,
    minimumDistinct: 8,
    efficiencyWindow: 30,
    minimumEfficiency: 90,
    maximumDeviation: 5
});

// A first, non-forced attempt provides evidence whether right or wrong.
// Retries after the answer was revealed and inevitable final pairs do not.
export function isQualifyingAttempt(answer) {
    return !answer.assisted && !answer.forced;
}

export function assessProficiency(history, mechanicId, itemIds, rules = MASTERY_RULES) {
    const known = new Set(itemIds);
    const window = history.filter(a => a.mechanicId === mechanicId && known.has(a.itemId) && isQualifyingAttempt(a))
        .slice(-rules.proficiencyWindow);
    const correct = window.filter(a => a.correct).length;
    const distinct = new Set(window.map(a => a.itemId)).size;
    const requiredDistinct = Math.min(rules.minimumDistinct, known.size);
    const enoughAttempts = window.length === rules.proficiencyWindow;
    const varied = distinct >= requiredDistinct;
    const proficient = enoughAttempts && varied && correct >= rules.requiredCorrect;
    return { mechanicId, attempts: window.length, correct, distinct, requiredDistinct,
        accuracy: window.length ? 100 * correct / window.length : null,
        enoughAttempts, varied, proficient,
        status: !enoughAttempts ? 'insufficient' : !varied ? 'needs-variety' : proficient ? 'proficient' : 'practising' };
}

// Re-score the last N submitted answers from neutral momentum. This creates a
// consistent denominator and avoids carry-in momentum or resets between replays.
// All scored attempts count here; proficiency independently filters assistance.
export function assessRecentEfficiency(history, rules = MASTERY_RULES) {
    const window = history.slice(-rules.efficiencyWindow);
    const score = new ScoreManager();
    for (const answer of window) score.record(answer.correct);
    const enoughAttempts = window.length === rules.efficiencyWindow;
    return { attempts: window.length, requiredAttempts: rules.efficiencyWindow,
        efficiency: score.efficiency, score: score.score, enoughAttempts,
        passed: enoughAttempts && score.efficiency >= rules.minimumEfficiency };
}

export function assessWeightBalance(mechanics, rules = MASTERY_RULES) {
    if (!mechanics.length || mechanics.some(m => !Number.isFinite(m.weight) || m.weight <= 0)) {
        throw new Error('Mastery requires positive, finite persistent mechanic weights.');
    }
    const mean = mechanics.reduce((sum, m) => sum + m.weight, 0) / mechanics.length;
    const deviations = mechanics.map(m => ({ mechanicId: m.id, weight: m.weight,
        deviation: 100 * Math.abs(m.weight - mean) / mean }));
    const maxDeviation = Math.max(...deviations.map(d => d.deviation));
    return { mean, deviations, maxDeviation, applicable: mechanics.length > 1,
        passed: maxDeviation <= rules.maximumDeviation + 1e-9 };
}

// Mechanics: [{id, weight, itemIds}]. Use persistent weights, not probabilities
// or the temporary coverage and recency multipliers. Completion is historical.
export function assessMastery({ history, mechanics, completed }, rules = MASTERY_RULES) {
    const proficiency = mechanics.map(m => assessProficiency(history, m.id, m.itemIds, rules));
    const recent = assessRecentEfficiency(history, rules);
    const balance = assessWeightBalance(mechanics, rules);
    const allProficient = proficiency.every(p => p.proficient);
    const mastered = Boolean(completed) && allProficient && recent.passed && balance.passed;
    return { completed: Boolean(completed), proficiency, allProficient, recent, balance, mastered };
}

export function formatVariety(proficiency) {
    return `Variety: ${proficiency.distinct} (min ${proficiency.requiredDistinct})`;
}
