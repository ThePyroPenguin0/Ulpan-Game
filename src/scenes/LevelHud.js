import { MASTERY_RULES } from '../systems/Mastery.js';
import { fitText } from '../utils/Viewport.js';

const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const join = parts => parts.join('   |   ');

export function completionMessage(run, ui) {
    return join([`${ui.complete} ${stars(run.score.stars(true))}`,
        run.assessment.mastered ? `${ui.status.mastered}!` : ui.improve]);
}

// Both playable levels share the same score, assessment and storage indicators.
export function createLevelHud(scene) {
    const { code, ui } = scene.locale;
    const line = (y, size, color = '#a9c4d8') =>
        scene.add.text(480, y, '', scene.style(size, color)).setOrigin(0.5);
    const scoreLine = line(48, 19, '#f4f7fb');
    const progressLine = line(73, 18);
    const assessmentLine = line(98, 15);
    const saveLine = line(529, 13);
    const formatter = new Intl.NumberFormat(code, {
        style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1
    });
    const percent = value => value === null ? '—' : formatter.format(value / 100);

    return {
        showSaveStatus(session) {
            fitText(saveLine, ui.notice[session.noticeKey]).setColor(session.warning ? '#f3d5a4' : '#a9c4d8');
        },
        update(run, round) {
            const { score, selector, records } = run;
            fitText(scoreLine, join([
                `${ui.score}: ${score.score}`, `${ui.streak}: ${score.streak}`,
                `${ui.next}: +${score.nextPoints}`, `${ui.efficiency}: ${percent(score.efficiency)}`
            ]));
            const coverage = run.coverage ?? { done: selector.completedCount, total: selector.total };
            const progress = [round, `${ui.coverage}: ${coverage.done}/${coverage.total}`,
                `${ui.accuracy}: ${percent(score.accuracy)}`];
            if (records.completedRuns) progress.push(`${ui.best}: ${stars(records.bestStars)}`);
            fitText(progressLine, join(progress));

            const { proficiency, recent, mastered, completed } = run.assessment;
            const practice = proficiency.map(p => {
                const count = `${p.enoughAttempts ? p.correct : p.attempts}/${MASTERY_RULES.proficiencyWindow}`;
                const mechanic = ui.mechanicNames?.[p.mechanicId] || ui.grammarMechanics?.[p.mechanicId] || p.mechanicId;
                let result = `${mechanic}: ${p.enoughAttempts ? ui.correct(count) : ui.independent(count)}`;
                if (p.proficient) result += ` (${ui.proficient})`;
                else if (p.enoughAttempts && !p.varied) result += ` (${ui.needsVariety})`;
                return result;
            }).join('   |   ');
            const recentLabel = recent.enoughAttempts ? percent(recent.efficiency)
                : ui.attempts(`${recent.attempts}/${recent.requiredAttempts}`);
            const status = mastered ? 'mastered' : completed ? 'completed' : 'in-progress';
            fitText(assessmentLine, join([practice, ...proficiency.map(ui.variety), `${ui.recent}: ${recentLabel}`, ui.status[status]]))
                .setColor(mastered ? '#a5ecc0' : '#a9c4d8');
        }
    };
}
