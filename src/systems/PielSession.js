import { buildPielUnits } from '../mechanics/Piel.js';
import { PielRun } from './PielRun.js';
import { SaveStore } from './SaveStore.js';
import { LevelSession } from './Campaign.js';

export function createPielSession(vocabularyData, formData, storage) {
    const units = buildPielUnits(vocabularyData, formData);
    const signature = JSON.stringify(units.map(({ id, root, form, target, item }) => [id, root, form, target, item.hebrew, item.meanings]));
    return new LevelSession({
        store: new SaveStore('level5', signature, storage),
        create: () => new PielRun(units),
        restore: state => PielRun.fromState(units, state),
        summarize: run => ({ completed: run.assessment.completed, mastered: run.assessment.mastered,
            started: run.score.attempts > 0, stars: run.records.bestStars, bestEfficiency: run.records.bestEfficiency,
            coverage: { done: run.selector.completedCount, total: run.selector.total } })
    });
}
