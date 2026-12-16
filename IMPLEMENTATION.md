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

## Implementation 09 - Level 5 Pi’el

Level 5 uses the nine Pi’el infinitives already identified in the curriculum. `data/piel-forms.json` records each verb’s root and four checked finite spellings: past first-person plural, present masculine singular, future masculine singular, and the shared future spelling for second-person masculine singular / third-person feminine singular. It does not infer forms from a conjugation pattern. The first three forms each have a recognition and production unit; the shared future spelling has a recognition unit, for 63 units total. Each recognition question shows the verb spelling without a subject pronoun. For the shared future spelling, one of its two valid readings is selected per question and the other is omitted from that question’s options. No Pi’el verbal nouns were added because the vocabulary data does not explicitly link a verbal noun to these nine entries.

The first stage asks the learner to classify a displayed form by tense and agreement. The construction stage then asks for past forms from root and grammar cues, present forms in a short context, and future masculine singular forms from a meaning cue plus sentence context. The prompts use grammatical descriptions rather than subject pronouns. Answers can be built with the on-screen Hebrew alphabet; niqqud is optional. Wrong answers earn no points and leave their unit incomplete. Correctly answering every unit completes the level; mastery remains a separate assessment.

Progress uses the independent `level5` save key and the shared adaptive selector, scoring, mastery, and campaign systems. `?debug=1` makes the implemented level playable without prior campaign completion.

Automated checks: `node --test tests/*.test.mjs` passes. The documented `--experimental-default-type=module` option is unsupported by the installed Node.js v26 runtime; use the equivalent native test command. Browser rendering and mobile touch behavior still need a local play-through.

## Implementation 10 - Level 6 Pu'al

Level 6 is anchored to seven transitive Pi'el infinitives already present in the curriculum. Their explicitly authored Pu'al counterparts support isolated-form identification, active-to-passive and passive-to-active sentence transformations, and independent passive-verb production. Every sentence target has one stated direction and retains its agent when requested. Pu'al forms are stored as reviewed examples; no conjugation rule is used to generate answer keys. The level performs identification coverage before it advances to transformation and production practice.

The curriculum contains no standalone Pu'al infinitives, so the level teaches the passive pattern by pairing it with existing Pi'el verbs. It excludes Pi'el entries without a suitable passive use from the transformation set. Completion requires all 28 units to be answered correctly once. The level has an independent save key and content signature, uses shared positive-only scoring, adaptive weights and mastery assessment, and supports the existing `?debug=1` access.

## Implementation 11 - Level 7 Hitpa'el

Level 7 covers all eight Hitpa'el infinitives in the curriculum. It includes binyan identification, future-form tense/agreement identification, independent present-form construction, infinitive construction from the root, explicit root-to-Hitpa'el transformation, and three contextual same-root comparisons across Pi'el, Pu'al and Hitpa'el. For the shared future spelling, second-person masculine and third-person feminine interpretations are separate answers, with only one shown in each question. Binyan comparison translations and short grammatical explanations appear only after the player answers. The comparison uses the GDD's שפר example; no infinitive is added to the vocabulary database.

Identification questions are completed before the adaptive mix of construction, transformation and comparison. Completion requires all 35 units to be answered correctly once. Progress uses a separate save key and content signature; mastery remains separate from campaign unlocks. Both levels are registered in normal sequential progression and are playable directly with `?debug=1`.

Automated checks: `node --test tests/*.test.mjs` passes. The documented `--experimental-default-type=module` flag is unsupported by the installed Node.js v26 runtime, so use the equivalent native test command. Browser rendering, right-to-left layout on mobile, and touch controls still need a local play-through.

## Implementation 12 - Level 8 sentence engineering

Level 8 adds fixed-answer units for whole-phrase plural transformation, relative-clause fusion, and grammatical-agreement correction. The phrases use checked forms and linked entries from the authoritative vocabulary where applicable. The relative-clause set includes the approved preposition-plus-relative-pronoun construction. Correct phrases and explanations are shown after answering; no-error items prevent the activity from implying that every prompt contains an error. Construct-state remains outside the required set because its approval was still open in the design notes.

All units use the shared adaptive selector, positive-only scoring, mastery assessment, independent `level8` save, campaign progression, and `?debug=1` access. Wrong answers earn no points and do not complete coverage. The complete unit set must be answered correctly to finish the level; mastery is separate.

## Implementation 13 - Level 9 connecting ideas

Level 9 covers curriculum connectives in clause and noun-phrase patterns, meaning-preserving connective rewrites, timeline interpretation, and short paragraph ordering. Connective spellings are linked to authoritative vocabulary entries. Answer keys are explicit and the timeline and paragraph questions provide a single reviewed order; the game does not attempt open-ended sentence evaluation.

The level uses positive-only scoring, adaptive coverage, separate mastery assessment, an independent `level9` save, sequential progression, and `?debug=1` access. New level names and mechanic labels are localized in English, German, Russian, Spanish, and Turkish. The authored Hebrew examples remain target-language content.

Automated checks: `node --test tests/*.test.mjs` passes. Browser rendering, right-to-left layout on mobile, and touch controls still need a local play-through.

## Implementation 14 - Level 10 reading and application

Level 10 presents three newly authored Hebrew passages and twelve required comprehension questions. The question pool includes paraphrase, vocabulary and grammar interpretation, multi-sentence evidence integration, and inference. Each question has one keyed answer, one or more exact evidence excerpts from its passage, a written rationale, and distractors linked to likely misreadings. Passage and question content references only curriculum IDs for its tracked vocabulary; the authored texts are not copied from exam passages.

The currently presented passage remains visible while the player answers its questions. Questions are mixed adaptively across the pool, and every required question must be answered correctly once to complete the level. Incorrect answers earn no points and do not count toward coverage. Progress uses the shared scoring, mastery, and save systems under the `level10` key; `?debug=1` permits direct testing.

Optional writing is a separate ungraded practice screen. The player can draft locally, self-check against the teacher's checklist, and reveal a sample composition. It does not affect score, mastery evidence, question coverage, or campaign completion. No AI or automated writing assessment is used.

Automated checks: `node --test tests/*.test.mjs` passes. Browser rendering and mobile text-entry behavior still need a local play-through.

## Level 2 letter hints

Intermediate and advanced puzzles offer a reusable Hint button. Each click fixes the first unresolved Hebrew letter. Spaces between words are placed automatically as needed. Hints update the selected tiles and save normally, without changing score, streak, coverage, or adaptive weights. Submitting the completed answer follows the usual scoring and proficiency rules. Guided puzzles retain their existing first-letter clue.
