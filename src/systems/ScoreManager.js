// GDD 11: scoring momentum and actual streak are deliberately independent.
export function pointsForMomentum(momentum) {
    if (momentum <= 0) return 0;
    if (momentum < 5) return 100;
    if (momentum < 10) return 125;
    if (momentum < 15) return 150;
    if (momentum < 20) return 175;
    return 200;
}

export function maximumScore(attempts) {
    if (!Number.isSafeInteger(attempts) || attempts < 0) {
        throw new RangeError('Attempt count must be a nonnegative integer.');
    }
    const band = (start, count) => Math.min(Math.max(attempts - start, 0), count);
    return 100 * band(0, 4) + 125 * band(4, 5) +
        150 * band(9, 5) + 175 * band(14, 5) + 200 * Math.max(attempts - 19, 0);
}

export class ScoreManager {
    constructor() {
        this.score = 0;
        this.attempts = 0;
        this.correct = 0;
        this.momentum = 0;
        this.streak = 0;
        this.bestStreak = 0;
    }

    exportState() {
        return Object.fromEntries(['score', 'attempts', 'correct', 'momentum', 'streak', 'bestStreak'].map(key => [key, this[key]]));
    }

    static fromState(state) {
        const manager = new ScoreManager();
        const keys = Object.keys(manager.exportState());
        if (!state || keys.some(key => !Number.isSafeInteger(state[key]) || state[key] < 0)) throw new Error('Invalid saved score.');
        const { score, attempts, correct, momentum, streak, bestStreak } = state;
        if (correct > attempts || momentum > Math.min(correct, 20) || streak > bestStreak || bestStreak > correct ||
            score < 100 * correct || score > maximumScore(correct)) throw new Error('Inconsistent saved score.');
        for (const key of keys) manager[key] = state[key];
        return manager;
    }

    record(isCorrect) {
        if (typeof isCorrect !== 'boolean') throw new TypeError('Expected a boolean.');
        this.attempts++;
        if (isCorrect) {
            this.correct++;
            this.streak++;
            this.bestStreak = Math.max(this.bestStreak, this.streak);
            this.momentum = Math.min(20, this.momentum + 1);
            const points = pointsForMomentum(this.momentum);
            this.score += points;
            return points;
        }
        this.streak = 0;
        // Pre-position counter so the next correct response enters the lower tier.
        this.momentum = this.momentum >= 20 ? 14 : this.momentum >= 15 ? 9 :
            this.momentum >= 10 ? 4 : 0;
        return 0;
    }

    get nextPoints() { return pointsForMomentum(Math.min(20, this.momentum + 1)); }
    get accuracy() { return this.attempts ? this.correct / this.attempts * 100 : null; }
    get efficiency() { return this.attempts ? this.score / maximumScore(this.attempts) * 100 : null; }

    stars(completed) {
        if (!completed || !this.attempts) return 0;
        return this.efficiency > 95 ? 3 : this.efficiency >= 75 ? 2 : 1;
    }
}
