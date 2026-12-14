import { validateVocabulary } from './Content.js';
import { buildContextUnits } from '../mechanics/Contextual.js';
import { ContextualRun } from './ContextualRun.js';
import { SaveStore } from './SaveStore.js';
import { LevelSession } from './Campaign.js';

export function createContextualSession(vocabularyData, promptData, storage) {
    const items = validateVocabulary(vocabularyData);
    const units = buildContextUnits(promptData, items);
    const signature = JSON.stringify(units.map(({ id, itemId, mechanic, sentence, target, accepted, form }) => [id, itemId, mechanic, sentence, target, accepted, form]));
    return new LevelSession({
        store: new SaveStore('level4', signature, storage),
        create: () => new ContextualRun(units),
        restore: state => ContextualRun.fromState(units, state),
        summarize: run => ({ completed: run.assessment.completed, mastered: run.assessment.mastered,
            started: run.score.attempts > 0, stars: run.records.bestStars, bestEfficiency: run.records.bestEfficiency,
            coverage: { done: run.selector.completedCount, total: run.selector.total } })
    });
}
