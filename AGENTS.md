# Ulpan Game — Development Instructions

## Project objective

Develop a single-player educational game preparing students
for their Hebrew Ulpan final examination.

The game emphasizes vocabulary acquisition, grammatical
proficiency, adaptive learning and positive reinforcement.

## Technology constraints

- Phaser 3.90.0.
- Vanilla JavaScript using native ES modules.
- HTML, CSS and JSON.
- Static hosting through GitHub Pages.
- Browser localStorage for persistence.
- No Vite or other bundlers.
- No mandatory npm dependencies.
- No backend or external AI services.
- Node.js may be used for automated testing.
- Support desktop and mobile browsers.
- Preserve responsive, high-resolution rendering.
- Use relative paths compatible with GitHub Pages.

## Development workflow

- Inspect existing implementations before making changes.
- Prioritize functional implementation over programming exercises.
- Implement changes directly in the repository.
- Reuse existing systems wherever possible.
- Separate gameplay logic from Phaser presentation.
- Maintain backwards compatibility with saves wherever possible.
- Run automated tests following modifications.
- Add regression tests when implementing new systems or correcting defects.
- Explain significant architectural decisions.
- Disclose untested functionality and known limitations.
- Do not commit or push without explicit permission.
- Do not change established game design rules without approval.

## Educational content

The authoritative vocabulary list is supplied by the teacher.

The current database contains 128 learning entries.

Supported translation languages:

- English
- German
- Russian
- Spanish
- Turkish

Hebrew remains the target language.

Do not introduce additional mandatory vocabulary without approval.
Preserve grammatical metadata and alternative translations.

## Game design

The campaign consists of ten levels:

1. Vocabulary recognition and matching.
2. Adaptive Hebrew letter assembly.
3. Independent vocabulary production and transformation.
4. Contextual vocabulary and grammatical agreement.
5. Pi'el.
6. Pu'al.
7. Hitpa'el.
8. Sentence engineering.
9. Connecting ideas.
10. Reading comprehension and optional writing.

The linguistic laboratory is deferred.
Mastery Challenges must be implemented last.

## Existing systems

- Scoring and momentum.
- Adaptive weighted question selection.
- Curriculum coverage tracking.
- Persistent progress.
- Rolling proficiency assessment.
- Mastery assessment.
- Campaign progression and pyramid interface.
- Responsive high-resolution rendering.
- Multilingual vocabulary.
- Vocabulary matching.
- Adaptive letter assembly.

Inspect the existing implementation documentation for details.

## Gameplay principles

- No deduction of previously earned points.
- No lives system.
- Positive reinforcement.
- No mandatory physical Hebrew keyboard.
- No mandatory niqqud.
- Level completion is distinct from mastery.
- Mastery is not required to unlock subsequent levels.

## Testing

Run the existing automated test suite using:

node --experimental-default-type=module --test tests/*.test.mjs

The documented `--experimental-default-type=module` option is unsupported by the installed Node.js v26 runtime. `node --test tests/*.test.mjs` is the working equivalent here.

## Current development milestone

Implementation 14 - Level 10, reading and application.

Next milestone:

Mastery Challenges (deferred until all campaign levels are complete).

Review the existing code and documentation before
beginning the next implementation.
