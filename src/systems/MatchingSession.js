import { validateVocabulary } from './Content.js';
import { MatchingRun } from './MatchingRun.js';
import { SaveStore, contentSignature } from './SaveStore.js';
import { LevelSession } from './Campaign.js';

export function summarizeMatching(run) {
    const assessment = run.assessment;
    return {
        completed: assessment.completed,
        mastered: assessment.mastered,
        started: run.score.attempts > 0,
        stars: run.records.bestStars,
        bestEfficiency: run.records.bestEfficiency,
        coverage: { done: run.selector.completedCount, total: run.selector.total }
    };
}

export function createMatchingSession(data, storage) {
    const items = validateVocabulary(data);
    return new LevelSession({
        store: new SaveStore('level1', contentSignature(items), storage),
        create: () => new MatchingRun(items),
        restore: state => MatchingRun.fromState(items, state),
        summarize: summarizeMatching
    });
}
