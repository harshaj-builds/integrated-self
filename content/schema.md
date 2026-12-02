# Content schema

The format for every content file the app loads. The CSV files go in `content/final/`; empty templates with the right header row are in `content/templates/`.

- Content types with a `function` column come as one file per function, named `<function>-<type>.csv` in lowercase: `ti-test-items.csv`, `fe-experiments.csv`, `se-reset-content.csv`. Each holds only rows for its own function. That is 8 files each for test items, peer questions, experiments, function content, role content and reset content.
- Check-in and type-finder questions mix functions in one row, so each is one file: `checkin-questions.csv` and `finder-questions.csv`.
- To start a file, copy its template (`content/templates/test-items.csv`) and rename it.

- `node scripts/validate-content.mjs` checks every file in `content/final/` against this document. It reads the column tables below, so a change here changes what it accepts.
- `node scripts/import-content.mjs --confirm-import` validates, loads the files into the database, then removes the sample content. It refuses to import anything if validation fails.

Numbers and rules for the content itself come from `docs/spec.md`. The maximum lengths below are first proposals from the mockups (about 1.4 times the longest mockup line) and can be changed here.

## Filling in a file

- Save as CSV, UTF-8. Keep the header row exactly as in the template; column order does not matter.
- One row per question, experiment or content row. Put a cell in double quotes if it contains a comma, a quote or a line break, and write a quote inside it as two quotes (`""`). Spreadsheet apps do this for you.
- Spaces at the start or end of a cell are removed. Lengths count characters after that.
- Function codes: `Ti`, `Te`, `Fi`, `Fe`, `Ni`, `Ne`, `Si`, `Se`, with that capitalization.
- Stage names: `Unaware`, `Noticing`, `Practicing`, `Comfortable`, `Integrated`.
- Stack positions: 1 Home base, 2 Helper, 3 Backup, 4 Growth edge, 5 Counterweight, 6 Inner critic, 7 Blind spot, 8 Deep reserve.
- Row order is the content team's order: it breaks ties when picking experiments, it sets which 3 baseline-eligible items the baseline uses, and it is the order of the type-finder questions. Function files are read in the order Ti, Te, Fi, Fe, Ni, Ne, Si, Se.

## Checks on every cell

- No em dashes (—).
- No "did not", "failed to" or "should have", in any capitalization. Describe what happens, never what someone failed to do.
- No `{...}` placeholders except the ones a column allows below. `{name}` becomes the inviter's first name; `{type}` becomes the person's type (for example "INTP", so "{type}s" reads "INTPs").

## Minimums

| Files | Minimum |
| --- | --- |
| <function>-test-items.csv | 24 items per function (192), each function with at least 3 `baseline_eligible` |
| checkin-questions.csv | 30 questions, each with one option for each of the 8 functions |
| <function>-peer-questions.csv | 6 per function (48) |
| finder-questions.csv | Exactly 16 questions; each function in exactly 4 of the 32 options |
| <function>-experiments.csv | 3 per function per stage with no `unlock_stage` (120) |
| <function>-function-content.csv | One row per function (8): 3 healthy expressions each (24) and 5 stage lines each (40) |
| <function>-role-content.csv | One row per function and stack position (64): 3 watch-for lines each (192) |
| <function>-reset-content.csv | One row per growth-edge function (8): 8 banners and 8 step-3 variants |

## Rule words

These are the only rule phrases the validator understands. Rules in a cell are separated by `;`.

| Rule | Meaning |
| --- | --- |
| max N characters | At most N characters. For a list, each entry |
| function code | One of the 8 function codes |
| stage name | One of the 5 stage names |
| true or false | `true` or `false` |
| whole number from A to B | A whole number between A and B |
| ends with ? | The last character is a question mark |
| starts with a capital letter | The first character is A to Z |
| starts with a lowercase letter | The first character is a to z |
| no trailing period | Does not end with "." |
| no function codes | Does not contain Ti, Te, Fi, Fe, Ni, Ne, Si or Se as a word |
| no type names | Does not contain a type such as INTP (the row belongs to two types; use `{type}`) |
| contains {name} | Must contain `{name}` |
| may contain {name} | `{name}` is allowed |
| may contain {type} | `{type}` is allowed |
| list separated by \| | Several entries in one cell, separated by a vertical bar |
| later stage than stage | A later stage than the row's `stage` |
| different from COLUMN | Not the same value as that column in the same row |

`Key` names the columns that must be unique together within the file.

## <function>-test-items.csv

Loads into `items` with kind `test`. The importer adds the fixed answer scale from `docs/spec.md` ("Answer scale"): I usually do not notice (0.5), Later, when I think back (1.5), Before the moment was over (2.5), While it is happening (3.5), Early, and I adjust as I go (4.5). Every question shows "Think of the last few times." under it.

Key: `stem`

| Column | Required | Rules | Example (docs/mockups/Baseline question.png) |
| --- | --- | --- | --- |
| `function` | required | function code | Ti |
| `stem` | required | max 120 characters; ends with ?; starts with a capital letter; no function codes | When an explanation does not add up, when do you usually notice? |
| `baseline_eligible` | required | true or false | true |

## checkin-questions.csv

Loads into `items` with kind `checkin`, one row per question. Each option column becomes one option tagged with that function; the app shuffles the order and never shows the function. ("Select all that apply" is fixed app copy.)

Key: `stem`

| Column | Required | Rules | Example (docs/mockups/Weekly check-in.png) |
| --- | --- | --- | --- |
| `stem` | required | max 100 characters; ends with ?; starts with a capital letter; no function codes | When something unexpected changed your plans this week, what did you do? |
| `option_Ti` | required | max 60 characters; starts with a capital letter; no function codes | Worked out the logic of what happened |
| `option_Te` | required | max 60 characters; starts with a capital letter; no function codes | Made a new plan and got it moving |
| `option_Fi` | required | max 60 characters; starts with a capital letter; no function codes | Checked whether it still fit what matters to me |
| `option_Fe` | required | max 60 characters; starts with a capital letter; no function codes | Checked how everyone else was taking it |
| `option_Ni` | required | max 60 characters; starts with a capital letter; no function codes | Sensed where it was heading long term |
| `option_Ne` | required | max 60 characters; starts with a capital letter; no function codes | Brainstormed other ways it could go |
| `option_Si` | required | max 60 characters; starts with a capital letter; no function codes | Compared it with what worked last time |
| `option_Se` | required | max 60 characters; starts with a capital letter; no function codes | Dealt with what was in front of me |

## <function>-peer-questions.csv

Loads into `items` with kind `peer`, for the invitee web form. The importer adds the fixed scale: Never, Rarely, Sometimes, Often, Almost always.

Key: `stem`

| Column | Required | Rules | Example (docs/mockups/Invitee web form.png) |
| --- | --- | --- | --- |
| `function` | required | function code | Fe |
| `stem` | required | max 130 characters; ends with ?; starts with a capital letter; contains {name}; no function codes | When someone shares a problem, how often does {name} ask what would help before offering a fix? |

## finder-questions.csv

Loads into `items` with kind `finder` ("Not sure of my type"), in file order. About half the questions should set opposite-axis functions against each other (Ti and Fe, Ne and Si, Te and Fi, Ni and Se); the validator reports the count.

Key: `stem`

| Column | Required | Rules | Example (docs/mockups/Not sure of my type.png) |
| --- | --- | --- | --- |
| `stem` | required | max 90 characters; ends with ?; starts with a capital letter; no function codes | When you work through a hard problem, which sounds more like you? |
| `option_1` | required | max 70 characters; starts with a capital letter; no function codes | I test it against a principle until it holds together |
| `option_1_function` | required | function code | Ti |
| `option_2` | required | max 70 characters; starts with a capital letter; no function codes | I talk it through with the people it affects |
| `option_2_function` | required | function code; different from option_1_function | Fe |

## <function>-experiments.csv

Loads into `experiments`. An experiment with an `unlock_stage` shows as locked until the person reaches that stage ("Harder versions, like …"). On a later import, a row with the same `function`, `stage` and `short_title` updates the existing experiment; experiments are never deleted, because past weeks point at them.

Key: `function`, `stage`, `short_title`

| Column | Required | Rules | Example (docs/mockups/This week's experiment.png, Experiment library.png) |
| --- | --- | --- | --- |
| `function` | required | function code | Fe |
| `stage` | required | stage name | Noticing |
| `unlock_stage` | optional | stage name; later stage than stage | *(empty)* |
| `sort_order` | optional | whole number from 0 to 999 | 1 |
| `text` | required | max 110 characters; starts with a capital letter | When someone shares a problem, ask what would help before offering a fix. |
| `short_text` | required | max 60 characters; starts with a lowercase letter; no trailing period | ask what would help before offering a fix |
| `short_title` | required | max 50 characters; starts with a capital letter; no trailing period | Ask what would help before offering a fix |
| `why` | optional | max 140 characters; starts with a capital letter | This experiment moves noticing into the moment itself. |
| `step_1` | required | max 70 characters; starts with a capital letter | Notice when someone brings you a problem |
| `step_2` | optional | max 70 characters; starts with a capital letter | Ask: "What would help most right now?" |
| `step_3` | optional | max 70 characters; starts with a capital letter | Listen first, then decide whether to offer ideas |
| `tags` | optional | list separated by \|; max 30 characters | Conversations |
| `framing_1` | required | max 140 characters; starts with a capital letter; no type names | *(no mockup copy)* |
| `framing_2` | required | max 140 characters; starts with a capital letter; no type names | *(no mockup copy)* |
| `framing_3` | required | max 140 characters; starts with a capital letter; no type names | *(no mockup copy)* |
| `framing_4` | required | max 140 characters; starts with a capital letter; no type names | This experiment moves noticing into the moment itself. |
| `framing_5` | required | max 140 characters; starts with a capital letter; no type names | *(no mockup copy)* |
| `framing_6` | required | max 140 characters; starts with a capital letter; no type names | *(no mockup copy)* |
| `framing_7` | required | max 140 characters; starts with a capital letter; no type names | *(no mockup copy)* |
| `framing_8` | required | max 140 characters; starts with a capital letter; no type names | *(no mockup copy)* |

- `text` at 110 characters or fewer means the daily reminder never has to cut it.
- `short_text` completes "You tried: …" and "Suggested: …"; `short_title` is the title on the Practice tab.
- `framing_N` is the second sentence of "Why this one" when the experiment's function is in stack position N for this person. `why` is used when a framing is missing.

## <function>-function-content.csv

Loads into `function_content`, one row per function.

Key: `function`

| Column | Required | Rules | Example (docs/mockups/Fe · Overview.png, Test result.png) |
| --- | --- | --- | --- |
| `function` | required | function code | Fe |
| `tagline` | required | max 70 characters; starts with a capital letter; no function codes | Tuning in to what others feel and need. |
| `healthy_1` | required | max 60 characters; starts with a capital letter | Reading the room without losing yourself |
| `healthy_2` | required | max 60 characters; starts with a capital letter | Asking what people need |
| `healthy_3` | required | max 60 characters; starts with a capital letter | Saying thanks and appreciation out loud |
| `stage_unaware` | required | max 110 characters; starts with a capital letter | *(no mockup copy)* |
| `stage_noticing` | required | max 110 characters; starts with a capital letter | You often notice what others feel, but usually after the moment has passed. |
| `stage_practicing` | required | max 110 characters; starts with a capital letter | *(no mockup copy)* |
| `stage_comfortable` | required | max 110 characters; starts with a capital letter | *(no mockup copy)* |
| `stage_integrated` | required | max 110 characters; starts with a capital letter | *(no mockup copy)* |

The stage lines are the line under the stage on the test result, one per stage.

## <function>-role-content.csv

Loads into `role_content`, one row per function in each stack position. Each row is shared by the two types that have that function in that position, so it never names a type.

Key: `function`, `position`

| Column | Required | Rules | Example (docs/mockups/All eight functions.png, Fe · Overview.png) |
| --- | --- | --- | --- |
| `function` | required | function code | Fe |
| `position` | required | whole number from 1 to 8 | 4 |
| `summary` | required | max 90 characters; starts with a capital letter; no type names | Least natural of your main four. Grows with small, specific practice. |
| `watch_for_1` | required | max 60 characters; starts with a capital letter; no type names | Going along with things to keep the peace |
| `watch_for_2` | required | max 60 characters; starts with a capital letter; no type names | Feeling unappreciated, then withdrawing |
| `watch_for_3` | required | max 60 characters; starts with a capital letter; no type names | Sudden emotional outbursts under stress |
| `why` | optional | max 200 characters; starts with a capital letter; may contain {type}; no type names | *(empty; example from Se · not measured yet.png, Se in position 7: "For {type}s, Se sits far from home base. It is easy to miss what your body or surroundings are telling you, or to misjudge it.")* |

`summary` is the line on All eight functions, the watch-for lines are "Watch for, as your <role>", and `why` is "Why a <role>" on a function that is not measured yet.

## <function>-reset-content.csv

Loads into `reset_content`, one row per growth-edge function (stack position 4). Each growth edge belongs to two types (Fe: INTP and ISTP).

Key: `function`

| Column | Required | Rules | Example (docs/mockups/Reset 1 · Pause.png, Reset 3 · Shift.png) |
| --- | --- | --- | --- |
| `function` | required | function code | Fe |
| `banner` | required | max 45 characters; starts with a lowercase letter; no trailing period; no type names | step out of analysis and tune in |
| `strain` | required | max 180 characters; starts with a capital letter; may contain {type}; no type names | Under stress, {type}s can feel unappreciated or suddenly flooded with emotion. That is Connection under strain. It is a signal, not the whole truth. |

- `banner` shows on reset steps 1 and 2 as "Built for <TYPE>: <banner>".
- `strain` is the step 3 card next to the growth-edge badge.
