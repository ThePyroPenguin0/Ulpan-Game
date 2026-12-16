import { LEVELS } from '../systems/Campaign.js';
import { formatVariety } from '../systems/Mastery.js';

export default {
    letterHint: 'Hint',
    title: 'Ulpan Game',
    pyramid: 'ULPAN  /  THE LEARNING PYRAMID',
    loadError: 'Could not load the campaign.\nCheck the vocabulary file and reload.',
    progress: (done, mastered, total) => `${done}/${total} levels completed    |    ${mastered}/${total} mastered`,
    instructions: 'Select a level to study. Some levels unlock after completing a prerequisite.',
    storageWarning: 'Your progress may be lost when you reload the page.',
    footer: (ready, total, count) => `${ready}/${total} levels playable · ${count} exam vocabulary entries`,
    goal: (id, title) => `Next goal: Level ${id} — ${title}`,
    upcoming: (id, title) => `Level ${id} — ${title} is unlocked. Its activities are coming soon.`,
    prerequisite: (id, required) => `Complete Level ${required} before opening Level ${id}.`,
    allDone: 'All currently required levels completed.',
    language: name => `Translation language: ${name}`,
    unsaved: 'Preference could not be saved.',
    choose: 'Choose translation language',
    target: 'Hebrew remains the learning language.',
    cancel: 'Cancel',
    level: id => `Level ${id}`,
    levels: Object.fromEntries(LEVELS.map(({ id, short, title }) => [id, { short, title }])),
    status: {
        locked: 'Locked', available: 'Available', 'in-progress': 'In progress',
        completed: 'Completed', mastered: 'Mastered',
        soon: 'Don\'t look here, I need more time :(', unlocked: 'Unlocked · Coming soon'
    },

    back: '‹ Pyramid',
    score: 'Score', streak: 'Streak', next: 'Next', efficiency: 'Efficiency',
    board: 'Board', question: 'Question', coverage: 'Coverage', accuracy: 'Accuracy', best: 'Best',
    correct: n => `${n} correct`, proficient: 'proficient', needsVariety: 'needs variety',
    independent: n => `${n} independent attempts`, variety: formatVariety,
    recent: 'Recent score', attempts: n => `${n} attempts`,
    complete: 'Vocabulary pool complete!', improve: 'Replay to improve mastery.', replay: 'Play again',
    notice: {
        resumed: 'Current session resumed.',
        restored: 'Saved progress restored.',
        saved: 'Progress saved locally.',
        loadFailed: 'Save could not be loaded. Repair or clear browser storage to save progress.',
        blocked: 'Save unreadable or unavailable. It will not be overwritten.',
        saveFailed: 'Unable to save progress. Check browser storage.'
    },

    matching: 'LEVEL 1  /  VOCABULARY MATCHING',
    hebrew: 'Hebrew',
    nextBoard: 'Next board',
    noBoard: 'No eligible items. Check the vocabulary pool or cooldown configuration.',
    match: 'Select a word and its translation.',
    matched: points => `Matched! +${points} points`,
    retry: meanings => `The selected Hebrew word means “${meanings}”. Try again.`,
    cleared: 'Board cleared! Continue to the next board.',

    assembly: 'LEVEL 2  /  LETTER ASSEMBLY',
    noWord: 'No eligible vocabulary. Check the content pool.',
    build: 'Build the Hebrew word for',
    difficulty: { guided: 'GUIDED', intermediate: 'INTERMEDIATE', advanced: 'ADVANCED' },
    length: n => `${n} ${n === 1 ? 'character' : 'characters'}`, hidden: 'Length hidden',
    first: 'First letter', right: 'Move right', left: 'Move left', remove: 'Remove',
    undo: 'Undo last', clear: 'Clear', space: 'Space',
    edit: 'Your answer fills right to left. Select an assembled tile to edit it.',
    submit: 'Submit',
    success: points => `Correct! +${points} points`,
    compare: 'Not quite. Compare your spelling with the correct answer.',
    spelling: 'Correct spelling', nextQuestion: 'Next question'
};
