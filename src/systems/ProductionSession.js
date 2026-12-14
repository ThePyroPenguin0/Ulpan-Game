import { validateVocabulary } from './Content.js';
import { buildProductionUnits } from '../mechanics/Production.js';
import { ProductionRun } from './ProductionRun.js';
import { SaveStore } from './SaveStore.js';
import { LevelSession } from './Campaign.js';

export function createProductionSession(data, storage) {
    const items = validateVocabulary(data);
    const units = buildProductionUnits(items);
    const signature = JSON.stringify(units.map(({ id, source, target, accepted }) => [id, source, target, accepted]));
    return new LevelSession({
        store: new SaveStore('level3', signature, storage),
        create: () => new ProductionRun(units),
        restore: state => ProductionRun.fromState(units, state),
        summarize: run => ({ completed: run.assessment.completed, mastered: run.assessment.mastered,
            started: run.score.attempts > 0, stars: run.records.bestStars, bestEfficiency: run.records.bestEfficiency,
            coverage: { done: run.selector.completedCount, total: run.selector.total } })
    });
}
