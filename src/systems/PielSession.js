import { buildPielUnits, legacyPielUnits } from '../mechanics/Piel.js';
import { PielRun } from './PielRun.js';
import { extendAdaptiveState, unitPools } from './AdaptiveSelector.js';
import { SaveStore } from './SaveStore.js';
import { LevelSession } from './Campaign.js';

export function createPielSession(vocabularyData, formData, storage) {
    const units = buildPielUnits(vocabularyData, formData);
    const signature = JSON.stringify(units.map(({ id, root, form, target, item }) => [id, root, form, target, item.hebrew, item.meanings]));
    const oldUnits = legacyPielUnits(units, formData.forms);
    const oldSignature = JSON.stringify(oldUnits.map(({ id, root, form, target, item }) => [id, root, form, target, item.hebrew, item.meanings]));
    const pools = unitPools(units), oldPools = unitPools(oldUnits);
    return new LevelSession({
        store: new SaveStore('level5', signature, storage),
        legacy: { store: new SaveStore('level5', oldSignature, storage), upgrade: state => ({
            ...state, selector: extendAdaptiveState(pools, oldPools, state.selector)
        }) },
        create: () => new PielRun(units),
        restore: state => PielRun.fromState(units, state),
        summarize: run => ({ completed: run.assessment.completed, mastered: run.assessment.mastered,
            started: run.score.attempts > 0, stars: run.records.bestStars, bestEfficiency: run.records.bestEfficiency,
            coverage: run.coverage })
    });
}
