import { validateVocabulary } from './Content.js';
import { AssemblyRun } from './AssemblyRun.js';
import { SaveStore, contentSignature } from './SaveStore.js';
import { LevelSession } from './Campaign.js';

export function createAssemblySession(data, storage) {
    const items = validateVocabulary(data);
    return new LevelSession({
        store: new SaveStore('level2', contentSignature(items), storage),
        create: () => new AssemblyRun(items),
        restore: state => AssemblyRun.fromState(items, state),
        summarize: run => ({ completed: run.assessment.completed, mastered: run.assessment.mastered,
            started: run.score.attempts > 0, stars: run.records.bestStars, bestEfficiency: run.records.bestEfficiency,
            coverage: { done: run.selector.completedCount, total: run.selector.total } })
    });
}
