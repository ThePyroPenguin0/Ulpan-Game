# Ulpan Game — implementation increment 01

Merge these files into the existing repository root. Replace `src/main.js`; leave `index.html`, `style.css`, `lib/phaser.min.js`, `.nojekyll`, and your Git repository intact. Open the root index.html using your existing VS Code local hosting extension. No Vite, npm or build step.

This increment implements a working-design matching scene, sample JSON vocabulary, content validation, independent scoring logic, and basic non-adaptive board generation. The twelve entries are illustrative seed data, not a verified extraction of the exam vocabulary. The `tests` directory is optional for the browser; with your existing Node installation run `node --experimental-default-type=module --test tests/core.test.mjs` from the project root.

Decisions: each submitted pair is one scored attempt; selection/cancellation is not an attempt. Correct pairs after feedback and final remaining pairs earn normal points and count toward the sample matching total. They are flagged separately by the matching logic for future assessment, but no mastery is awarded here. A full sample run consists of two six-pair boards and resets on Play again or a page refresh. The momentum downgrade follows the GDD's precise counter proposal. Stars are based on whole-run score efficiency and only awarded after completing the sample. No adaptive selection, persistent saves, true curriculum completion, or mastery implementation yet. The first listed meaning is shown as the English matching label; identical labels are separated by the board generator, but future authored content needs human review for semantic ambiguity. The scene uses a fixed landscape canvas and English instructions pending responsive layout and language decisions.

Browser checks: twelve pairs total; correct pair turns green and adds points; wrong pair remains selectable, reveals the intended translation, and reduces momentum by one tier without subtracting points; board 2 retains score; final board displays stars and Play again resets the run. Test Hebrew and touch locally before publishing. Pure logic tests do not verify browser rendering.

## Implementation 07 - Level 3 production

Level 3 is a two-stage curriculum activity. Stage 1 asks learners to recall the Hebrew for every vocabulary entry from its selected-language meaning, without a letter pool, answer length, or first-letter hint. Stage 2 asks for data-backed transformations: noun plurals supplied by the curriculum and adjective forms explicitly present in each item's `forms` object. It skips forms identical to the source and does not infer Hebrew endings.

Answers accept the authored Hebrew form and any explicit `acceptedHebrew` alternatives. Input is normalized for niqqud and whitespace. Correct answers earn the shared positive-only score and complete a coverage unit; incorrect answers earn no points, keep the unit incomplete, and downgrade momentum by the shared scoring rule. Item and mechanic weights use the shared adaptive selector. Level completion requires all recall and transformation units to be correct once; mastery remains separate.

Level 3 progress is saved under its own `level3` key and content signature. Its screen provides the complete on-screen Hebrew alphabet, space and backspace controls, and optional physical Hebrew keyboard input.

For development, append `?debug=1` to the page URL. This makes every implemented level playable without completing prerequisites. Unimplemented levels still have no scene to launch. Debug access does not alter saved completion data; remove the query parameter to restore normal campaign locks.

Automated checks: `node --test tests/*.test.mjs` passes. The repository's documented `--experimental-default-type=module` option is unsupported by the installed Node.js v26 runtime, so the equivalent native test command was used.

## Implementation 08 - Level 4 context and agreement

Level 4 uses original Hebrew sentence-completion prompts in `data/contextual-prompts.json`. The current required set contains 35 units: contextual use of curriculum nouns, verbs and connectives, plus agreement forms drawn directly from vocabulary metadata. Prompts reference curriculum entry IDs and resolve their expected answer from the entry's Hebrew form, plural, or explicit adjective form. Invalid references and prompts without exactly one blank are rejected at load time.

Each prompt displays the Hebrew sentence, the selected-language meaning clue, and the requested grammatical form when applicable. Learners construct answers with the on-screen Hebrew alphabet or type Hebrew directly. Accepted alternatives are authored per prompt; scoring is deterministic and does not use free-form language generation. Adaptive selection mixes context and agreement units, prioritizes incomplete coverage, and persists progress under an independent `level4` save key. Completion requires every listed unit to be answered correctly once; mastery remains separate.

The current sentence set is a bounded authored selection from the 128-entry curriculum. It does not enumerate every possible combination of curriculum vocabulary.
