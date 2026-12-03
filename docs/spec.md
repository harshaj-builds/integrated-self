# Integrated Self: scoring and focus-selection spec

Nov 25, 2026 · @Zara

## Purpose and scope

Tests set a function's score, weekly check-ins nudge it up a little, and nothing else moves it. A stage changes only when two readings in a row agree. Everything below implements those two rules.

This spec covers how answers become scores, stages, the wheel, the weekly focus and the Progress numbers in the v2 mockups. It does not cover item wording, experiment copy or the AI read in Reflect, except to say what each may and may not change.

Four rules hold everywhere:

- Tests (and the onboarding baseline) set the score
- Weekly check-ins add small, capped, positive nudges
- Logged tries and AI reads never change a score
- A stage changes only after two agreeing readings, never on one

## Core model

Every user has all eight functions, ordered into eight stack positions by their type, and each function sits on a 0 to 5 score scale split into five stages.

### Functions

| Code | Name | Code | Name |
| --- | --- | --- | --- |
| Ti | Analysis | Te | Organizing |
| Fi | Values | Fe | Connection |
| Ni | Insight | Ne | Possibilities |
| Si | Experience | Se | Presence |

### Stack positions

Positions 1 to 4 are the main four. Positions 5 to 8 repeat positions 1 to 4 with the attitude flipped (Ti becomes Te, Ne becomes Ni), in the same order.

| Position | Role name | Group |
| --- | --- | --- |
| 1 | Home base | Main four |
| 2 | Helper | Main four |
| 3 | Backup | Main four |
| 4 | Growth edge | Main four |
| 5 | Counterweight | Outside four |
| 6 | Inner critic | Outside four |
| 7 | Blind spot | Outside four |
| 8 | Deep reserve | Outside four |

### Stack lookup for all 16 types

| Type | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| INTJ | Ni | Te | Fi | Se | Ne | Ti | Fe | Si |
| INTP | Ti | Ne | Si | Fe | Te | Ni | Se | Fi |
| ENTJ | Te | Ni | Se | Fi | Ti | Ne | Si | Fe |
| ENTP | Ne | Ti | Fe | Si | Ni | Te | Fi | Se |
| INFJ | Ni | Fe | Ti | Se | Ne | Fi | Te | Si |
| INFP | Fi | Ne | Si | Te | Fe | Ni | Se | Ti |
| ENFJ | Fe | Ni | Se | Ti | Fi | Ne | Si | Te |
| ENFP | Ne | Fi | Te | Si | Ni | Fe | Ti | Se |
| ISTJ | Si | Te | Fi | Ne | Se | Ti | Fe | Ni |
| ISFJ | Si | Fe | Ti | Ne | Se | Fi | Te | Ni |
| ESTJ | Te | Si | Ne | Fi | Ti | Se | Ni | Fe |
| ESFJ | Fe | Si | Ne | Ti | Fi | Se | Ni | Te |
| ISTP | Ti | Se | Ni | Fe | Te | Si | Ne | Fi |
| ISFP | Fi | Se | Ni | Te | Fe | Si | Ne | Ti |
| ESTP | Se | Ti | Fe | Ni | Si | Te | Fi | Ne |
| ESFP | Se | Fi | Te | Ni | Si | Fe | Ti | Ne |

### Stages

Each stage is one point of the score scale and is defined by when the person notices the function at work, which is what test items ask about.

| Stage | Number | Score band | What it means |
| --- | --- | --- | --- |
| Unaware | 1 | 0.0 to under 1.0 | Rarely notices it at all |
| Noticing | 2 | 1.0 to under 2.0 | Catches it afterward, not during |
| Practicing | 3 | 2.0 to under 3.0 | Catches it in the moment, some of the time |
| Comfortable | 4 | 3.0 to under 4.0 | Uses it on purpose when it fits |
| Integrated | 5 | 4.0 to 5.0 | Reaches for it without effort |

A function with no test or baseline reading is **not measured**. That is a separate state, never stage 1.

## Inputs and data model

Raw answers are stored once and never edited; scores and stages are derived from them, so any rule here can be re-run over history.

| Table | Key fields | Written by |
| --- | --- | --- |
| users | id, name, type, type\_set\_at, timezone, reminder\_time, followup\_enabled, experiment\_length\_days, reminders\_enabled, ai\_consent, ai\_consent\_at | Onboarding, Settings |
| items | id, function, kind (test, checkin, peer, finder), stem, options with level per option, baseline\_eligible (test items only), active, bank\_version | Content team |
| responses | id, user\_id, item\_id, value, session\_id, source, created\_at | Baseline, tests, check-ins |
| readings | id, user\_id, function, source (baseline, test, checkin), score, standard\_error, created\_at | Scoring job after each session |
| function\_state | user\_id, function, test\_score, nudge\_total, score, stage, pending\_stage, pending\_count, measured, last\_test\_at | Scoring job |
| focus | user\_id, function, phase, started\_at, set\_by (system, user) | Focus job |
| experiments | id, function, stage, unlock\_stage, sort\_order, text, short\_text, short\_title, why, framing, steps, tags | Content team |
| assignments | id, user\_id, experiment\_id, start\_date, length\_days, status | Today, Library, Week summary |
| tries | id, assignment\_id, feel (awkward, okay, good), note, created\_at | Log a try |
| checkins | id, user\_id, session\_id, item\_ids, local\_date | Weekly check-in (one row per finished check-in) |
| no\_moment\_events | id, assignment\_id, date | "No moment yet" button |
| resets | id, user\_id, started\_at, completed\_steps, caught (early, partway, after), followup (yes, little, no, null) | Stress reset, 1-hour follow-up |
| moments | id, user\_id, text, kind (decision, conversation, surprise), title, read (JSON), read\_status (ok, declined, limit, safety, pending), read\_attempts, fit\_feedback (yes, not\_quite), created\_at | Reflect (stored only when saved) |
| ai\_reads | id, user\_id, local\_date | reflect-read (daily limit; server only) |
| type\_changes | id, user\_id, from\_type, to\_type, created\_at | Settings > Your type ("type changed" marker; written by change-type only) |
| peer\_invites, peer\_responses | invite: id, user\_id, invitee\_name, relationship (coworker, friend, partner, family), function, expires\_at, active. response: invite\_id, item\_id, value | Invite, web form |

Notes:

- `score` in function\_state is a cache of test\_score plus nudge\_total; recompute it, never write it by hand
- `tries`, `no_moment_events`, `moments` and `peer_responses` have no path into `readings` in v1
- Every client write carries an idempotency key so offline queues can replay safely

## Onboarding before an account exists

The type choice and baseline happen before sign-in, so they live on the device until the person has an account; the server stays the source of truth.

- The type choice and each baseline answer are saved on the device as they are given, so closing the app mid-baseline resumes where it stopped
- The starting wheel is drawn on the device with the shared engine. Nothing is sent to any server before sign-in
- After sign-in, the type and answers are uploaded once, with an idempotency key, and score-session writes the real readings. The server result is the truth: if it differs from the local wheel, the server version is shown without comment
- If the person signs in to an account that already finished onboarding, that account's data is kept and the local answers are discarded, never merged or overwritten. Today shows one line: "Welcome back. We kept your existing wheel."
- If the person never signs in, the local answers are deleted after 30 days
- All local onboarding data is cleared after a successful upload and on sign-out

### Reviewer sign-in (App Review demo accounts)

- Two demo accounts exist for App Review: demo+review@integratedself.app and demo2+review@integratedself.app. Both are marked is\_demo and are seeded by scripts/seed-demo-user.ts with the same mid-journey state (INTP, onboarding complete, readings, a past and a current experiment, resets, saved moments). Their passwords are kept in supabase/.env.local (DEMO\_ACCOUNT\_PASSWORD, DEMO2\_ACCOUNT\_PASSWORD) and given to Apple in App Review Information
- On the email sign-in screen, when the typed email is exactly one of those two addresses (spaces trimmed, case ignored), a "Password" field and a "Sign in" button replace "Continue with email" and the magic link. Sign-in uses the password; a wrong password shows the error the server returns
- Every other email works exactly as before: the magic link only, no password field. No other account can sign in with a password from the app

## Type finder

The quick finder ("Not sure of my type") asks 16 two-option questions and returns a best-guess type, never a verdict.

- Each option is tagged with one function. Each of the 8 functions appears in exactly 4 options across the 16 questions
- About half the questions set opposite-axis functions against each other (Ti vs Fe, Ne vs Si, Te vs Fi, Ni vs Se); the rest set different-axis functions against each other
- Every type is scored: for each of its main four, the number of picks for that function times its position weight (position 1 = 4, 2 = 3, 3 = 2, 4 = 1). The highest total wins
- If the runner-up is within 10% of the winner, both are shown with one line each and the person chooses. Otherwise the winner is shown with "Not quite right? See other close matches"
- The result always says it is a best guess that can be changed any time in Settings
- How the type was set is saved on the users row: picked, finder, or changed later

## Notification copy

- **Daily reminder**: title "Today's experiment"; body is the experiment text from the database, cut at the last full word with "..." if over 110 characters. No active experiment means no notification that day. Tapping it opens Today
- **Reset follow-up**: title "Quick check"; body "Did your \<local time> reset help?". Sent only if the follow-up setting is on. Tapping it opens the Reset follow-up screen
- Never more than 2 notifications a day. No streak, guilt or "you missed" wording

## Test and baseline scoring

A test score is the mean of 12 timing answers, each worth the midpoint of the stage it describes, so a person who picks "later, when I think back" every time scores 1.5, the middle of Noticing.

### Answer scale

Every test and baseline item uses the same five timing options. Each option maps to the middle of one stage.

| Option | Stage it describes | Item value |
| --- | --- | --- |
| I usually do not notice | Unaware | 0.5 |
| Later, when I think back | Noticing | 1.5 |
| Before the moment was over | Practicing | 2.5 |
| While it is happening | Comfortable | 3.5 |
| Early, and I adjust as I go | Integrated | 4.5 |

### Item bank

- At least 24 items per function, so a retake draws 12 with at most 4 repeats from the last test
- Each item names a concrete situation where that one function shows up ("someone in a group goes quiet")
- Items are tagged by function only; no item scores two functions
- Option order stays fixed (it is an ordered scale); item order is shuffled per session
- A test draws as many items as it can that were not in the last test of that function, then at most 4 from it. A bank too small for that repeats what it must, so a test always has its 12

### Taking a test

- Each answer is saved on the phone as it is given. Nothing is sent until every question is answered, so Back can change an answer and raw answers are still never edited on the server
- Next stays disabled until the question is answered
- "Save for later" and the back arrow both keep progress and close the test. Opening that function's test again resumes at the question where it stopped. A saved test is dropped after 7 days
- "About N min left" is the test's minutes times the share of questions left (counting the current one), rounded up, at least 1
- Every question shows "Think of the last few times." under it
- If sending fails (for example offline), the answers stay on the phone and the usual error screen offers "Try again"

## Test result copy

The result screen (docs/mockups/Test result.png) shows the tested function's stage after this reading, the stage's one-line description, where this reading sits inside the stage, one line about what changed, and, when this week's experiment is on the tested function, the experiment box.

- **Stage line**: one per function per stage (`function_content.stage_lines`, 5 lines), for example Fe at Noticing: "You often notice what others feel, but usually after the moment has passed."
- **"Within <Stage>" card**: left label "Start of <Stage>", right label "Next: <next stage>" (none at Integrated). The previous test or baseline of the function is an open dot with its date; this reading is a filled dot with its date. On a first reading only the filled dot shows. A score outside the band (for example a pending move) sits at the band's edge
- **Exactly one line** under the card, picked in this order: moved up or moved down, then pending, then first reading, then step up, step down or about the same. <Name> (<code>) is the function's name with its code, for example "Connection (Fe)"
  - Moved up: "Your stage moved up to <Stage>. Two readings in a row agreed."
  - Moved down: "<Name> (<code>) has dipped back to <Stage>. That's common under stress."
  - Pending: "This reading lands in <Stage>. Your stage moves when the next reading agrees."
  - First reading: "This is your first <Name> (<code>) reading. Your stage moves only when two readings in a row agree."
  - Step up: "A small step up. Small moves can be normal variation. Your stage moves only when two readings in a row agree."
  - Step down: "A small step down. Small moves can be normal variation. Your stage moves only when two readings in a row agree."
  - About the same (the score moved less than 0.05 from the previous test or baseline): "About the same as last time. Your stage moves only when two readings in a row agree."
- **Experiment box**, only when this week's experiment is on the tested function. <short_title> is the experiment's `short_title`, in double quotes:
  - Same stage: heading "Your experiment stays the same", body `"<short_title>" suits <Stage>.`
  - Stage moved: heading "Your experiment stays the same for now", body `"<short_title>" suits <old stage>; next week's experiment will suit <new stage>.`
- **Buttons**: "See my wheel" opens the Wheel tab; "Done" returns to wherever the test started
- A different-type suggestion after a test (finder users) has no screen yet; it is built with Settings

### Test score

For function f with n answered items:

```latex
T_f = \frac{1}{n} \sum_{i=1}^{n} v_i \qquad SE_f = \frac{s_v}{\sqrt{n}}
```

v is each item's value and s is their standard deviation. A test needs at least 10 of 12 items answered to count; fewer is saved as a partial session and resumes from "Save for later".

### Baseline

The onboarding baseline is 12 items: 3 for each of the main four. It produces a starting T for those four with a wider standard error. The outside four stay not measured until their own test.

Baseline items are ordinary test items flagged `baseline_eligible`; there is no separate baseline bank. Every function needs 3 of them, since any function can be in someone's main four. The baseline uses the first 3 eligible items of each main-four function in content order. They stay in the test bank, so a later test can draw them too.

### What a new test does

- Replaces T for that function
- Resets that function's nudge\_total to 0
- Writes one reading, which then goes through the stage rule below

## Weekly check-in nudges

Each check-in pick adds 0.03 to one function, capped at 0.06 a week and 0.5 between tests, so check-ins alone can move a score at most half a stage.

### Format

- 3 questions a week, each a recent situation with 8 options, one per function
- "Select all that apply"; zero picks is a valid answer
- Option order shuffled per question; function tags never shown to the user
- Questions drawn from a bank of at least 30, with no repeat within 8 weeks. If fewer than 3 are left, the least recently shown fill in. The 3 are fixed for the week, so reopening shows the same ones

### Taking a check-in

- Picks stay on the phone until the last question; closing with X discards them. "Skip" moves on with no picks for that question; Next needs at least one pick
- After the last question the check-in is saved on the phone (so it also works offline), synced, and scored. It closes back to Today, which shows the toast "Check-in saved" for about 2 seconds, and the check-in card is gone for the rest of the week
- Every finished check-in writes one `checkins` row (the questions shown and the local date), even with zero picks; that row is what marks the week's check-in as done and drives the 8-week no-repeat rule

### Nudge math

```latex
N_f = \min\left(0.5,\ \sum_{w} \min(0.06,\ 0.03 \times k_{f,w})\right) \qquad S_f = \min(5,\ T_f + N_f)
```

k is the number of times function f was picked in week w. S is the score shown on the wheel and used for stages.

### Rules

- Nudges are never negative; skipping an option or a whole check-in changes nothing
- A pick on a not-measured function is stored but adds no score; it can be used later to suggest which test to take
- Nudges do not decay with time; they reset to 0 when that function is next tested
- A completed check-in writes one reading per function whose S changed, which goes through the stage rule
- Why picks never subtract: a zero-sum format would push other functions down whenever one is picked, which fights the goal of growing all eight

## Stage assignment

A stage moves only when two readings at least 7 days apart both land clearly inside the same new band, 0.1 past its edge; one reading never moves it.

### Definitions

- **Raw stage** of a reading: the band its score S falls in
- **Clear**: S is at least 0.1 past the band edge in the direction of travel (above 2.1 to count as Practicing from below; under 1.9 to count as Noticing from above)
- **Pending**: a first clear reading of a new stage, waiting for a second

### Rule

```
on new reading r for function f:
  if not f.measured:
      f.stage = raw_stage(r); f.measured = true      # first reading sets the stage
      return
  if raw_stage(r) == f.stage or not clear(r):
      f.pending_stage = null                         # back inside or on the edge: cancel
      return
  if f.pending_stage == raw_stage(r):
      if days_since(f.pending_at) >= 7:
          f.stage = raw_stage(r)                     # second agreeing reading: move
          f.pending_stage = null
      return                                         # agrees but too soon: keep waiting
  f.pending_stage = raw_stage(r); f.pending_at = r.created_at
```

### Behaviour

- Moves can be up or down, one band per change; a jump of two bands needs two moves
- A pending move is invisible to the user except on the test result, which says "your stage moves when the next reading agrees"
- Down moves use gentle copy ("Fe has dipped back to Noticing; that is common under stress") and never trigger a notification

### Example

Fe sits at Noticing. A check-in on Nov 30 brings S to 2.04: not clear, nothing happens. A test on Dec 11 gives S = 2.2: clear, so Practicing becomes pending. A check-in on Dec 20 keeps S at 2.23: second agreeing reading 9 days later, so Fe moves to Practicing.

## Wheel display

The wheel plots each measured function's score S as a distance from the centre, with the five stage rings as bands, and never draws a guessed point for a function that has not been measured.

- **Axis order**, clockwise from the top: Ne, Ni, Te, Ti, Si, Se, Fi, Fe. Each function sits opposite its partner (Ti across from Fe, Ne from Si, Te from Fi, Ni from Se)
- **Radius** in the 340 unit drawing: r = 10 + 24 × S. The rings at r = 34, 58, 82, 106 and 130 are the stage edges at S = 1 to 5
- **Measured functions**: a filled dot in the function's colour; the outline joins measured dots only, in axis order
- **Not measured**: an open dashed circle at r = 30, left out of the outline, labelled in the secondary text colour
- **Focus function**: an extra ring around its dot
- **Compare toggle**: the dashed outline uses S as it stood 30 days ago, rebuilt from readings history; a function not measured then is left out of that outline

### Headline under the wheel

| Condition, in this order | Headline |
| --- | --- |
| A stage moved up in the last 14 days | "\<Name> (\<code>) reached \<Stage>" |
| Largest 30-day rise in S is 0.2 or more | "\<Name> (\<code>) is rising" |
| A stage moved down in the last 14 days | "\<Name> (\<code>) dipped this month" |
| None of the above | "Holding steady" |

The line under the headline names the stage and the comparison date, for example "Up within Noticing since Oct 25".

### Wheel and function detail: copy rules

Approved for group 3. Copy not shown in the mockups:

- **Content**: `function_content` (one row per function: tagline, Healthy expression list) and `role_content` (one row per function and stack position: All eight summary line, Watch for list, Why paragraph). INTP rows and the Fe and Se taglines come from the mockups; the rest are tagged samples until the content team writes them. In the Why paragraph, "{type}" becomes the user's type ("For INTPs, ...")
- **Line under the headline**, comparison date = 30 days ago, always followed by "Rings mark the five stages.":
  - rising: "Up within <Stage> since <date>."
  - reached: "Reached <Stage> since <date>."
  - dipped: "Down to <Stage> since <date>."
  - holding steady: "No stage changes since <date>."
- **Compare toggle**: the legend adds a dashed line labelled "A month ago"
- "What each role means" opens All eight functions; "Your path" opens Your path; every function row opens its detail, or the not-measured screen
- **Overview**: "See this week's <code> experiment" shows only when this week's experiment is on that function. Retest line: "Last tested <date>" and "Next retest suggested from <date + 21 days>"; "Retake test" works any time. From 60 days the second line reads "It has been a while. A retest keeps this accurate."
- **Practice tab** (empty sections hidden):
  - This week: only when the current experiment is on this function; shows the short_title and "Day X of Y · N tries logged"
  - Up next for <Stage>: the next 2 experiments the picker would choose
  - Unlocks at <next stage>: up to 2 locked experiments
  - Done before: done or swapped assignments with at least 1 try, titled by short_title, "Week of <start date> · N tries", newest first
- **Progress tab**: chart over the last 8 weeks with three stage bands (current, one below, one above). Readings newest first: tests and baselines read "low in <Stage>", "middle of <Stage>" or "high in <Stage>" (as in the mockup) by which third of the stage band the score falls in; check-ins read "small nudge up", "small nudge down" or "no change" against the previous reading. Labels: "Test", "Check-in", "Baseline"
- **Why a <role>** shows only on the not-measured screen. If a main-four function is not measured, its first sentence reads "This one has no reading yet, so your wheel never guesses." in place of "Functions outside your main four start unmeasured, so your wheel never guesses."
- **Your path**: current phase "You are here · X of N done"; later phases "Starts when phase <n> is done · X of 4 there"; finished phases "Done", every row ticked; when phase 3 is current its card lists all eight; when every goal is met the top card's line reads "You are here"
- **VoiceOver** reads the wheel as one sentence in stack order: "Your wheel. Analysis, Comfortable. Possibilities, Practicing. ... Insight, not measured yet. Focus: Connection."

## Phases and focus

The focus is always the lowest-scoring function in the user's current phase, and the phase is the first one whose goal is not yet met.

&#91;embedded content: focus phases · 3 phases, 3 gates\]

Rules:

- The phase is recomputed at each week boundary, so a main-four function that drops below Practicing pulls the user back to phase 1
- Ties on score go to the higher position number, so the growth edge wins a tie in phase 1
- A focus change starts with the next week's experiment, never mid-week
- In phase 2, the Today card for a not-measured function reads "Measure Ni: 12 questions, about 3 minutes" in place of an experiment
- Example: the INTP in the mockups has Ti at Comfortable, Ne and Si at Practicing and Fe at Noticing, so the phase is 1 and the focus is Fe

## Experiment assignment and the week

Each week gets one experiment for the focus function at its current stage, chosen from ones the user has not done in the last 8 weeks.

### Picking the experiment

1. Filter the library to the focus function and its current stage
2. Drop any experiment assigned to this user in the last 8 weeks
3. Prefer one never assigned; break ties by the content team's order
4. If nothing is left, reuse the least recently assigned one
5. Experiments with unlock\_stage above the current stage show as locked in the library and on the Practice tab

### Week flow

- A week runs experiment\_length\_days (default 7) from start\_date, counted in the user's timezone
- "I tried it" writes a try; up to 3 tries a day count toward the week, extra ones are saved but not counted
- "No moment yet" writes a no\_moment\_event and hides the prompt until tomorrow; it is not a try
- Swapping experiments mid-week keeps the day count. Tries stay saved on the experiment they were logged against; the current week's screens count only tries on the current experiment.
- On the last day, or the first open after it, the Week summary shows tries by feel and three choices: keep for another week, take the suggested next experiment, or pick from the library
- If the user chooses nothing within 3 days, the suggested next experiment starts automatically
- A stage change mid-week does not swap the experiment; the new stage applies from the next week

### Today and the week: copy rules

- Greeting: "Good morning," before 12:00, "Good afternoon," from 12:00, "Good evening," from 18:00 (local time), followed by the user's name
- Path card: "Your path · Phase 1" with "N of your main 4 are at Practicing or above"; "Your path · Phase 2" with "N of your outside 4 are at Noticing or above"; "Your path · Phase 3" with "N of 8 are at Comfortable or above"; "Your path · Integrated" with "All eight are at Comfortable or above"
- After "No moment yet", the buttons hide until tomorrow and the card reads "No moment today. That is fine." This applies to the current experiment only: after a swap the new experiment shows the buttons again.
- The check-in card ("Weekly check-in", "3 questions · about 2 minutes", Start) shows until this week's check-in is done, then hides
- A new experiment is offered as "This week's experiment" with "Start this experiment"; it becomes active when started. Until then, Today shows the experiment with the same button
- "Why this one" starts from the focus decision: phase 1 "\<fn> is the lowest of your main four, and you are at \<stage>."; phase 2 "\<fn> is the lowest of your outside four, and you are at \<stage>."; phase 3 "\<fn> is your lowest function, and you are at \<stage>." It continues with the experiment's framing for the function's stack position, or its `why` line when no framing is set
- Experiments carry `short_text` (used in "You tried: …" and "Suggested: …") and `framing` (one line per stack position)
- Library locked box: "N more unlock at \<stage>" and "Harder versions, like \<short_text of the first locked one>."
- "Skip" on Log a try still logs the try, with no feel and no note; it counts toward the week but not toward any feel
- Week summary when the stage changed during the week: "Your stage moved to \<stage> this week. The new stage applies from next week's experiment."
- Swapping keeps the week: the new assignment takes the old one's start date and length. Today, Log a try and the Week summary count only tries on the current assignment, so a swap starts at 0 tries, and so does swapping back to an experiment dropped earlier that week (a new assignment). Tries on earlier assignments stay saved and still count outside the current week view: the Progress card "You use <Function> on purpose" and the function's Practice history

### Content needed for launch

The column-by-column format for every content file, with limits and examples, is in `content/schema.md`. `scripts/validate-content.mjs` checks the files and `scripts/import-content.mjs` loads them.

At least 3 experiments for each function at each stage: 8 × 5 × 3 = 120. Each needs a one-line framing per stack position (the same Fe experiment reads differently as someone's home base than as their growth edge).

Each experiment also needs a `short_title`: imperative, sentence case, 50 characters or fewer, no trailing period (for example "Say thanks out loud for one specific thing"). It is the title on the Practice tab ("This week", "Done before"). The database rejects a real (non-sample) experiment without a valid one, so an import without it fails.

## Stress reset

- Four steps: Pause (breathing, 3 rounds of in 4 / out 6 seconds, 30 seconds), Ground (30-second countdown), Shift, Check. Steps 3 and 4 have no timer. Today calls it a "60-second reset"
- Steps 1, 2 and 3 show only the short line "This reset is for everyday stress. If you are struggling, reach out to a professional or someone you trust." Step 4 shows no line. No step has a call or text button
- The type line on steps 1 and 2 ("Built for INTP: …") and the strain text on step 3 come from `reset_content`, one row per growth-edge function (8 rows; each growth edge belongs to two types, for example Fe for INTP and ISTP). The app shows the banner as "Built for <TYPE>: <banner>" and replaces "{type}" in the strain text with the person's type. Step 3 always names the function in position 4 (the growth edge), not the current focus
- The step 3 answer ("Name one thing you can control in the next hour") is never stored
- "Skip step" moves on without counting the step in `completed_steps`. Closing early saves the reset with the steps completed so far, if any
- The 1-hour follow-up is scheduled only if the Settings switch and the step 4 "Ask me in an hour" switch are both on (the step 4 switch is hidden when the setting is off) and fewer than 2 notifications are already set for that day. When the cap is reached, the follow-up is skipped and the daily reminder kept
- The follow-up screen shows the question, the three answers, the note and Save / Skip. It does not draw the notification itself

## Progress metrics

Every number on Progress comes from one stored answer type and is hidden until there is enough data to mean something; the source line under each card names that answer.

| Card | Formula | Source | Window | Show when |
| --- | --- | --- | --- | --- |
| You catch stress sooner | Resets answered "Early" among the last 5 answered resets; compare with the same count for resets started in the previous calendar month | resets.caught (Reset step 4) | Last 5 answered | At least 3 answered resets |
| \<Function> score chart | Daily S for the focus function; test readings as diamond markers; y-axis labelled with stage bands | readings | 8 weeks | At least 2 readings |
| Your resets help | Follow-ups answered "Yes" or "A little" divided by follow-ups answered | resets.followup (1-hour check) | 30 days | At least 3 answered follow-ups |
| You use \<Function> on purpose | Tries on the focus function's experiments, and how many felt okay or good (a try with the feel skipped counts as a try, not as okay or good) | tries.feel | 30 days | At least 2 tries |
| Outside view | Mean peer answer per item, shown only as a combined value | peer\_responses | All time | At least 2 people responded |

Rules:

- A card below its threshold is hidden, never shown as zero
- Comparisons ("Was 1 of 5 in October") appear only when the comparison period also meets the threshold
- Peer answers are shown beside the user's own reading and never feed S in v1

## Reflect copy

Reflect is optional. A read is a lens, not a verdict, and never changes a score.

### Describe a moment (docs/mockups/Reflect.png)

- Title "Reflect", line "Optional. Make sense of a moment whenever you want to."
- Card: "Describe a moment", placeholder "A conversation, a decision, a reaction...", up to 1,000 characters; "What kind of moment?" with Decision, Conversation, Surprise; button "See what was in play", enabled once there is text and a kind
- Under the button: "Private to you. The read is made by AI. How we handle it", which links to https://integratedself.app/privacy.html
- "Saved moments": newest first; each row shows the title, the date and the read's functions as chips in Strong, Moderate, Light order. Swipe left (or the VoiceOver Delete action) to delete

### AI consent

- Shown the first time someone taps "See what was in play" (the person has not answered yet). Nothing is sent before an answer
- Title "Use AI for this read?"; body "To write the read, the text of this moment and its kind are sent to Anthropic, our AI provider. Your name, email, wheel and other moments are not sent."; buttons "Allow AI reads" and "Not now"
- The choice and its time are stored on users (ai\_consent, ai\_consent\_at). "Not now" saves the moment without a read. While the answer is "Not now", "See what was in play" saves the moment without a read. The Privacy and data toggle changes the same setting

### What was in play (docs/mockups/What was in play.png)

- Title "What was in play", pill "AI read · a lens, not a verdict", card "What happened · <date>" with the moment's text
- "Functions in play": one to three functions, each with its name, Strong, Moderate or Light, and one line
- "Try next time" box with one suggestion
- "Does this read fit?" with "Yes" and "Not quite"; the choice stays selected and is stored with the moment (it can be changed on a saved moment)
- "Reads are suggestions. They never change your wheel; only tests and check-ins do."
- Buttons "Find an experiment for this" and "Save". Nothing is stored until one of them is tapped; going back without either discards the read. "Find an experiment for this" saves the moment and opens the experiment library for the function marked Light; if that function is the current focus, the library opens at its current stage. "Save" saves and returns to Reflect
- A saved moment opens the same screen with its saved read and fit answer, plus "Delete"
- Delete (swipe or the Delete button) asks "Delete this moment?" with "This can't be undone.", "Delete" and "Cancel". Delete removes the moment, its read and its fit answer

### The read

- Made by the reflect-read Edge Function with Claude Sonnet 5.5 (claude-sonnet-5-5), structured output, low effort. The prompt keeps it to the person's own words, no diagnosis, no scores or stages
- Each function's line is one sentence of at most 12 words; "Try next time" is at most 25 words (guidance in the prompt, not enforced)
- Lines describe what happened, never what the person failed to do: no "did not", "didn't", "failed to" or "should have". A Light function says what was quieter, for example "A direct ask stayed in the background this time."
- Title: a short past-tense summary, at most 40 characters, no period. A moment without a read uses its first line, cut at a word, at most 40 characters, with "..." when cut
- Daily limit: 5 reads per person per local day (app\_config.aiReadsPerDay). Past the limit nothing is sent; the moment is saved and Reflect shows "You've used today's reads. Your moment is saved; try again tomorrow."
- Safety: if the moment describes self-harm, a crisis or danger (or the request is declined), no function analysis is returned. The moment is saved, never gets a read, and shows "This sounds like a lot to carry. Reflect isn't the right tool for this moment. Please reach out to someone you trust or a professional."
- Offline or a failed read (docs/mockups/Error state.png): the moment is saved as pending (on the phone first when offline) and What was in play shows "What happened · saved", "We could not get a read right now", "Your moment is saved. We will make the read when you are back online, or you can try again.", "Try again" and "Back to Reflect", with the offline banner when offline
- Pending reads are retried automatically when the app opens or comes back online, only while AI reads are allowed (with consent off the moment stays saved without a read). Each moment is retried at most 3 times (app\_config.maxAutoReadRetries), then waits for "Try again". Retries count toward the daily limit; at the limit, retries stop until the next day. A retry sends the moment by id, so a deleted moment, or one from a deleted account, is never sent; deleting an account also clears anything still queued on the phone

## Outside view copy

### Invite someone (docs/mockups/Invite someone.png)

- Title "Get an outside view", line "Someone who sees you often can spot changes you miss."
- "Their first name" (required, up to 40 characters); "How do they know you?" with Coworker, Friend, Partner, Family (required)
- Card "What they see": "<6> questions about things they have observed, about <2> minutes", "A web page; no app or account needed", "Never your wheel, notes or reflections". "What you see": "Answers combined once <2> people respond, so no single answer stands out"
- Button "Share invite link" opens the share sheet with "Could you answer <6> quick questions about me? It takes about <2> minutes. <link>"
- "The link expires in 14 days. You can turn it off any time." Turning an invite off lives in Settings

### Outside view invites (Settings > Privacy and data)

- Row "Outside view invites" on Privacy and data opens the list of invites that have not expired
- Each invite: "<Name> · <Relationship> · expires <date>" with a "Turn off" button. After turning off, the row reads "Turned off" and the link shows the "expired or turned off" page
- No invites: "No active invites."
- The invite is about the current focus function. The link is https://integratedself.app/invite/#<token> (app\_config.inviteLinkBase); the token is after # so it never reaches server logs

### Invitee web form (docs/mockups/Invitee web form.png)

- Header "Integrated Self", "Web · no app needed"; line "<Name> asked for your view on a few things you may have seen." <Name> is the inviter's first name only
- "Question <n> of <6>", "About <N> sec left" (15 seconds per question left, counting the current one)
- 6 peer questions about the invite's function, with <Name> in the question; answers Never, Rarely, Sometimes, Often, Almost always (stored as 0 to 4) and "I have not seen this" (not stored). Button "Next"
- Footer: "<Name> only sees answers combined with at least one other person's. We do not ask for your email. Privacy", linking to https://integratedself.app/privacy.html
- After the last question: "Thanks. Your answers are saved." then "<Name> only sees answers combined with at least one other person's. You can close this page."
- Invalid, expired or turned-off link: "This link has expired or was turned off." then "Ask the person who sent it for a new one."
- If loading or sending fails: "Try again"
- peer-submit accepts browser calls only from https://integratedself.app

## Privacy: AI reads

- A read sends Anthropic only the moment's text and its kind. It never sends the person's name, email, type, wheel, scores or other moments
- Nothing is sent before the person allows AI reads; the answer and its time are stored, and can be changed in Privacy and data
- The read is returned to the phone and stored only if the person saves the moment. The server keeps only a count of reads per day for the limit (ai\_reads), deleted with the account
- Server logs never include the moment's text

## Privacy: crash reports and usage data

### Crash reports (Sentry), always on

- Sent when the app crashes or hits an unexpected error: the error type and message, the stack trace (file, function and line in the app's code), the app version and build, the device model, the OS and its version, and whether it is a development or production build
- The only identity is the internal user id (a random UUID). Never the name, email, Apple or Google account, device name or IP-derived location
- Every report is cleaned on the phone before it is sent: no breadcrumbs, extra data, request data or tags; Postgres error text that echoes a row, key values, emails and long quoted text are removed from messages
- Not collected: screenshots, view hierarchy, session replay, performance tracing, session tracking, failed network requests
- Source maps are uploaded during EAS builds (SENTRY\_AUTH\_TOKEN, a build-time secret that is never in the app)

### Usage data (PostHog), off by default

- Privacy and data has the switch "Share anonymous usage data", "Helps us improve; never includes your writing". It is off until the person turns it on, and the choice is kept on the phone (a reinstall or new phone starts with it off)
- While it is off, nothing is sent and no analytics client is started. Turning it off stops sending and resets the phone's analytics id
- Only these events, with fixed-value properties and never free text:

| Event | Properties |
| --- | --- |
| onboarding\_step\_completed | step: welcome, type, finder, baseline, wheel, account or reminders |
| experiment\_started | function (code), stage (name) |
| try\_logged | feel: awkward, okay, good or skipped |
| no\_moment\_logged | none |
| checkin\_completed | picks\_count (number) |
| test\_completed | function (code) |
| reset\_completed | caught: early, partway, after or none |
| reset\_followup\_answered | answer: yes, little or no |
| ai\_read\_requested | kind: decision, conversation or surprise |
| ai\_consent\_answered | allowed (true or false) |
| invite\_shared | none |

- Each event also carries what the PostHog SDK adds: an analytics id, a session id, the time, the app version and build, the device type, manufacturer and model, the OS and its version, whether it is a simulator, the language setting and the time zone. GeoIP lookup is off
- The only identity is the internal user id, set once the person is signed in. No name, email or other person properties
- Not collected: autocapture of taps or screens, screen names, app open and close events, session replay, error tracking, feature flags, surveys

## Third parties

Every outside service that receives any data, checked against the code on Dec 2, 2026. The privacy policy (integratedself.app/privacy.html) and the App Store privacy answers (docs/app-store/privacy-answers.md) are built from this list; update all three together.

| Service | What it receives | Why | On |
| --- | --- | --- | --- |
| Supabase (database, Auth, Edge Functions, Storage) | Everything in "Inputs and data model": name, type and how it was set, answers, readings, tries, check-ins, resets, saved moments and reads, invites (invitee first name, relationship), peer answers, AI consent, reminder settings and time zone. Auth: email, sign-in provider and its account id; for Google also the name and profile photo link Google returns. Apple refresh token (server only, for revocation). Export files (private bucket). Request logs with IP address and device details for app calls and invitee form submissions | Stores and syncs the account; runs scoring, exports, deletion, invites and AI reads | Always on |
| Supabase built-in email | The email address a magic link is sent to | Email sign-in | Only for email sign-in. Replace with a custom SMTP sender before external testers, then add that sender here |
| Apple | Sign in with Apple: Apple returns the Apple account id and an email (or private relay address) and name. On account deletion, the Apple refresh token is sent to Apple to revoke it. Notifications are scheduled on the phone; no push token is created and nothing goes through Apple's push service | Sign-in, account deletion (Guideline 5.1.1(v)), reminders | Sign in with Apple only if chosen; reminders only if turned on |
| Google (Sign-In) | Google returns the Google account id, email, name and profile photo link (default scopes) | Sign-in | Only if chosen |
| Google (Fonts) | The invitee web form loads Inter and Source Serif 4 from fonts.googleapis.com and fonts.gstatic.com, so Google receives each invitee's IP address and browser details | Web form typography | Every invitee page view. Self-hosting the two fonts would remove this |
| Anthropic | The moment's text and its kind, nothing else (see "Privacy: AI reads") | Writes the AI read | Only after AI reads are allowed, at most 5 a day |
| Sentry | Crash and error reports as in "Privacy: crash reports and usage data", with the internal user id. sendDefaultPii is off | Find and fix crashes | Always on |
| PostHog | The events in "Usage data (PostHog)", the internal user id and SDK device fields; GeoIP off | Understand which features are used | Only after "Share anonymous usage data" is turned on |
| GitHub Pages | Website and invitee page requests: IP address and browser details in GitHub's server logs. The invite token is after # and is never sent | Hosts integratedself.app and the invitee form | Always on for site visitors |
| Namecheap | DNS for integratedself.app and email forwarding: messages sent to support@integratedself.app pass through Namecheap to the owner's inbox; feedback emails sent from the app (Settings, long press on the version line) pass through the same forwarding | Domain and support email | Always on for support email |
| Expo / EAS | App source code, build configuration and build secrets (SENTRY_AUTH_TOKEN). No user data: the app uses no expo-updates and no Expo push service | Builds and submits the iOS app | Build time only |

Not used: advertising SDKs, tracking across apps or websites, location, contacts, photos, health data, data brokers.

## Settings copy

### Settings (docs/mockups/Settings.png)

- "‹ Today", title "Settings"; profile card with the initial, name and "Edit"
- "Your type" (value: the type), "Daily reminder" (value: the time, or "Off"), "Check in 1 hour after a reset" (switch)
- "Privacy and data", "Export my data", "How this works"
- The lens card: "Cognitive functions are a lens for self-reflection, not a clinical or scientific measure. If you are struggling, a professional or someone you trust can help more than an app."
- "Log out", "Delete account"
- Not in v1: the 988 row (no 988 rows anywhere) and "Experiment length" (experiments stay 7 days, set by app\_config)
- Development builds only: a "Send test crash" row that sends a test error to Sentry, and a "Stage replay" row that opens the stage replay screen. Never in preview or App Store builds
- Below the lens card, in small grey text: the version line "Version <version> (<build>)", for example "Version 1.0.0 (12)". Version and build are read from the app at runtime, never hard-coded
- A long press on the version line (a hidden action) opens a mail draft to support@integratedself.app. VoiceOver hint on the version line: "Double-tap and hold to send feedback"
  - Subject: "Integrated Self feedback"
  - Body: three empty lines, then "App version: <version>", "Build: <build>", "Device: <device marketing name, e.g. iPhone 15 Pro>", "iOS: <iOS version>". Nothing else: no user id, name, email or type
  - If no mail app is set up: alert "Can't open Mail", "No mail app is set up. You can write to support@integratedself.app.", one button "OK"
- Stage replay (development builds only, app/dev/stages.tsx): replays the signed-in account's readings, or pasted readings rows from beta data, through the engine's stage rule and lists every reading, the event (initial, none, pending, waiting, cancelled, moved) and why, with the stage the database holds for comparison. Developer-facing wording, not app copy
- Edit name: sheet "Your name" (up to 40 characters), "Save", "Cancel"
- Daily reminder: sheet "Daily reminder" with the time picker, "Save" (turns reminders on at that time) and, while on, "Turn off reminders". "Not now" in onboarding also turns them off. While off, no daily reminder is scheduled
- Your type: the onboarding type grid ("Which type are you?", "Continue"), then "Change your type to <TYPE>?" with "Your wheel, path and focus will be rearranged around the new type. Your scores stay.", "Change type" and "Cancel". Focus is recomputed at once (no 14-day minimum) and applies from the next week's experiment; a "type changed" marker is stored for the wheel history
- Export my data: the download opens at once; the link works for 24 hours
- Log out: anything queued on the phone is synced first. If something still has not synced: "Log out?" with "Some entries haven't synced yet and will be lost.", "Log out" and "Cancel"

### Privacy and data (docs/mockups/Privacy and data.png)

- "‹ Settings", title "Privacy and data"
- "What we store": "Your type, test and check-in answers, your wheel history, the tries you log, reset answers, and any moments or notes you write."
- "Who can see it": "Only you. People you invite answer questions about you, but never see your data."
- "AI reads in Reflect": "When you tap "See what was in play", that one moment's text and its kind are sent to Anthropic, our AI provider, to write the read. Your name, email, wheel and other moments are not sent." Retention and training terms are added after legal review
- Switch "AI reads in Reflect", "Off means moments are saved without a read" (the same setting as the Reflect consent sheet); switch "Share anonymous usage data", "Helps us improve; never includes your writing", off by default (see "Privacy: crash reports and usage data"); row "Outside view invites"
- "Export my data", "Your download opens now. The link works for 24 hours.", "Delete account and all data"

### How this works (docs/mockups/How this works.png)

- "‹ Settings", title "How this works", cards "The eight functions" (with "See all eight", which opens All eight), "The five stages", "How your wheel moves", "How your focus is picked", "What this is not", and the independence line. Copy as in the mockup

### Delete account (docs/mockups/Delete account.png)

- "‹ Back", "Delete your account?", copy as in the mockup; "Delete account" is enabled once DELETE is typed

## Empty states

- **Day 1** (docs/mockups/Empty state · Day 1.png): from the first experiment until the first check-in is done. Greeting "Welcome, <Name>."; the experiment card reads "Your first experiment"; with no tries yet it shows "No tries yet. When the moment comes, try it, then log it here. Awkward counts." and only "I tried it"; the path row is hidden; the dashed card "Your progress shows up after week one" with "Log a few tries and do your first check-in. Your wheel and Progress fill in from there."
- **First check-in**: opens on the last day of the first experiment. Before that, the check-in row is not tappable and reads "Weekly check-in", "Your first one opens <Weekday>"
- **Progress tab in the first week** (same period as Day 1), **or before any card qualifies**: the same dashed card in place of the stats, above "Want an outside view?"
- **Check-in saved** (toast on Today after the last check-in question): "Check-in saved", about 2 seconds
- **Experiment library, locked experiments for a function**: under "<N> more unlock at <Stage>", the line "Unlocks at <Stage>: <short_title>, <short_title>, and <N> more", listing up to two locked short_titles of the next unlock stage (one: "Unlocks at <Stage>: <short_title>"; two: "... <short_title> and <short_title>"). For example "Unlocks at Practicing: Name the mood in the room out loud, and 2 more"
- **Practice tab, no experiments for the function's stage** (no current experiment on it, nothing up next, nothing locked): title "No experiments for <Stage> yet", body "New ones are on the way. Your weekly experiment still counts.", button "Browse the library", which opens the experiment library showing that function at all stages. This is a fallback: launch content has at least 3 experiments per function per stage. Done before still shows below it

## Edge cases

| Situation | Behaviour |
| --- | --- |
| User changes type | Readings and scores stay with each function; positions, roles, phase and focus are recomputed; the wheel history gets a "type changed" marker. Confirm before saving, since the whole app reframes |
| Type came from the quick finder | Same as a picked type. If tests later put a different function at the top of the main four for 2 tests in a row, suggest the matching type once, never switch silently |
| No test for 60 days or more | Keep the score; show "Last tested 9 weeks ago" and suggest a retest. Scores never decay on their own |
| Retest within 21 days | Allowed. The reading counts, but it can only be the second agreeing reading if it is 7 or more days after the first |
| Test lower than score with nudges | Nudges reset with the new test as usual; the stage rule decides whether a down move becomes pending |
| Skipped check-ins | No effect on scores; no streak messages |
| Test abandoned midway | Saved as partial; resumes from Save for later; expires after 7 days with no reading written |
| Offline | Tries, check-ins and reset answers queue on the device and sync with idempotency keys; a moment whose read could not be made is saved as pending and read later (see "Reflect copy") |
| Timezone change | Day counts follow the device timezone at the time of each write; a week never ends early because of travel |
| Delete account | Hard delete of every table above within 30 days, including peer responses about the user |

## Tunable parameters and open decisions

Every number in this spec is a starting value to tune after the beta, so keep them in server config, not in app code.

| Parameter | Default | Used in |
| --- | --- | --- |
| Items per test | 12 (at least 10 answered) | Test scoring |
| Item bank size per function | 24 or more | Test scoring |
| Baseline items | 12 (3 per main function) | Baseline |
| Nudge per pick | 0.03 | Check-ins |
| Weekly nudge cap per function | 0.06 | Check-ins |
| Total nudge cap between tests | 0.5 | Check-ins |
| Clear margin past a band edge | 0.1 | Stage rule |
| Days between agreeing readings | 7 | Stage rule |
| Phase 1 target | Stage 3 (Practicing) | Focus |
| Phase 2 target | Stage 2 (Noticing) | Focus |
| Integrated target | Stage 4 (Comfortable) for all eight | Focus |
| Minimum days on one focus | 14 | Focus |
| Experiment length | 7 days | Week flow |
| Counted tries per day | 3 | Week flow |
| Experiment repeat window | 8 weeks | Experiment pick |
| Suggested retest gap | 21 days | Function detail |
| Stale test warning | 60 days | Function detail |
| Repeats allowed from the last test | 4 | Test item draw |
| Check-in no-repeat window | 8 weeks | Check-in question draw |
| "About the same" on the test result | change under 0.05 | Test result |
| AI reads per person per day | 5 | Reflect |
| Automatic retries of a pending read | 3 | Reflect |
| Peer questions per invite | 6 | Outside view |
| Seconds per peer question | 15 | Invitee web form |

### Open decisions

- [ ] Should the outside view ever feed scores, or stay a separate comparison for good
- [ ] Is "Comfortable for all eight" the right bar for Integrated, or should the main four need stage 5
- [ ] Should users be able to pick their own focus, and if so does it bypass the 14-day minimum
- [ ] Final names for the outside four's roles (Counterweight, Inner critic, Blind spot, Deep reserve)
- [ ] Minimum age: the mockups assume 18

## Validation before launch

None of the numbers above are proven yet; a pilot of the item bank and a simulation of the stage rule should come before any score is shown to real users.

1. **Item pilot.** Run every test item with a few hundred people. Drop items that most people answer the same way, or that do not track the rest of their function's items. Aim for the conventional internal-consistency bar (Cronbach's alpha of about 0.70 or higher per function)
2. **Retest check.** Retest part of the pilot group after 2 weeks with no practice in between. Scores should mostly hold (a correlation of about 0.70 or higher is the usual target). Use the spread of the changes to set the clear margin, so ordinary noise rarely crosses it
3. **Stage rule simulation.** Replay pilot data through the stage rule and count how often stages flip back within a month. Tune the margin and the 7-day gap until flip-backs are rare
4. **Wheel comprehension.** Show the Wheel screen to 5 to 8 people of different types; each should be able to say which function is lowest and what an open circle means without help
5. **Beta metrics.** Track first-week experiment completion, check-in completion, users still active at day 7 and day 30, and the share of tests whose result users rate as fitting

Until steps 1 to 3 are done, label the app's readings as early estimates on the test result screen.
