import { SaveStore } from './SaveStore.js';
import { LevelSession } from './Campaign.js';
import { AdvancedBinyanRun } from './AdvancedBinyanRun.js';

export function createReadingSession(units, storage) {
    return new LevelSession({
        store: new SaveStore('level10', JSON.stringify(units.map(unit => [unit.id, unit.passageId, unit.mechanic, unit.question, unit.expected, unit.choices, unit.data])), storage),
        create: () => new AdvancedBinyanRun(units),
        restore: state => AdvancedBinyanRun.fromState(units, state),
        summarize: run => ({ completed: run.assessment.completed, mastered: run.assessment.mastered,
            started: run.score.attempts > 0, stars: run.records.bestStars, bestEfficiency: run.records.bestEfficiency,
            coverage: { done: run.selector.completedCount, total: run.selector.total } })
    });
}
