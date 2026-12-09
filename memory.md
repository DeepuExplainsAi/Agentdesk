# Memory: current state

Last updated: 2026-12-03 (UTC)
Branch: the session branch (see `git branch --show-current`); PR #4, pr_open. Do not merge.
Code head for gates: 26ebd5b. This file and feature-tracker.md are committed with the feature table in the next commit.

## Batch status (25 items)

- 1–18 (CodeRabbit majors, pool, runner, containment, desktop Origin, hygiene): done, pushed earlier (last: 4c0e0b3).
- 19 R21-12 empty one-turn view on screen: done (b6dc697).
- 20 R21-11 permission prompt on screen: done (e17b83a).
- 21 R20-8b queued message: done (d079096).
- 22 on-screen checks: R20-8c done (4a1c3cf red, 13f82a8 green); R20-8e done (45a7af0). R20-9 click-through: NOT PASSING (see below).
- 23 R21-13 vault line: done (b807ddf red, b5cb4be green).
- 24 by-eye Settings pass: PARTIAL. Sweep rule and coverage now walk both scopes (927760f red, 5f3f85b green). Last sweep at 8e85962: 400 controls, 0 failures, 32 sections opened at 100% and 125% (64 rows). By eye this batch: General (logo swatch fixed, 8e85962), Memory (learning checkbox on its label line, be41166 red, 60a1f41 green), Vault (search field; sweep edge rule, fc46fbc). Earlier batches looked at: Agent dock, App behavior, Appearance, Billing, General, Updates, Notifications, Reach keep-one. Not yet looked at by eye: every other section in the local scope at 125%, and the provider manager.
- 25 feature table: PARTIAL. 15 of 23 `passes` true (R20-8g added in this batch).

Part A (batch 22):
- A1 R20-8g turn notice: done (ba1749f green; red exit 1 in /tmp/a1red.log). Screenshot seen by eye.
- A2 R21-12 one-turn view with real turn data: done (71bc4f3 red, d7beaa0 green). Screenshot seen by eye. The zip export is not re-verified in this batch, so R21-12 `passes` stays false.
- A3 R19-4 clean-profile replay: NOT STARTED.
- A4 classify no-op rows: NOT DONE. Latest click-through run ec6c40d3 (exit 0): 1405 controls, 1135 acted, 40 disabled with reason, 0 without reason, 230 no-op, 0 error. Classification in artifacts/r19-21/notes/r20-9-click-through.md is not done.
- A5 settings by eye at 100% and 125%: sweep part done (see 24); by-eye part partial.
- A6 one numbering for R19–R21: done (16a2c19).
- A7 gates on the final head: see Gates below.

Part B:
- B1 audit credential scrubbing: done (e07edca red, f794bff green).
- B2 permission request id per call and round: done (c72e179 red, 5d293a5 green).
- B3 provider error body not public: done (3decc1c red, d4379b0 green).
- B4 question drafts per signed-in user: NOT STARTED.
- B5 permission waits cancelled on turn stop: NOT STARTED.
- B6 backup restore and import preview accept the resolved-permission shape: NOT STARTED.
- B7 persistent turn timeout cancels the queued request: NOT STARTED.
- B8 retire a child after a provider error event: NOT STARTED.
- B9 POSIX-only skip marker: done (8a14ddf red, dfa98cd green).
- B10 long-chat fixture pins demo provider and model: done (ad33b2f red, e2f8481 green).
- B11 settings sweep fails a section that does not open; coverage and scale per pass: done (f2fa507 red, 4e692dd green); scope coverage added (927760f, 5f3f85b).
- B12 r21-12 command test uses a temp dir; B13 persistent-runner tests gated on POSIX: done (371d3d6 red, 32dc398 green).

Other fixes this batch: name-hygiene test (memory.md branch name, c2bfbb3); memory checkbox and swatch (60a1f41, 8e85962, 26ebd5b); sweep edge rule (fc46fbc).

## Gates (code head 26ebd5b)

- `npx vitest run`: 132 files passed; 506 tests passed, 2 skipped; exit 0.
- `npx tsc --noEmit -p .`: exit 0.
- `npm run verify-runner-containment`: exit 0. PASS runner containment: 11 passed, 0 failed, 2 skipped.
- `bash scripts/r19-21/init.sh`: exit 0. PASS basic-check; app renders on a fresh profile.
- Settings sweep at 100% and 125%: last run at 8e85962 (before the token-only CSS change in 26ebd5b): 400 controls, 0 failures, 64/64 section-scales opened. It must be rerun on the final head.
- Leftover processes after the gates: checked in the final report.

## Known gaps

- R20-9 click-through: not passing; 230 no-op controls not yet classified (see A4).
- R19-3 stays in Coming soon (needs a person with a real provider account).
- R19-5 Windows and macOS installers: host work, skipped.
- R20-7 stays `passes: false` by rule.
- scripts/r19-21/visual-check.mts still hardcodes a secret (visual-check-pass-1234). Replace with a generated one before its next commit.
- Naming collision (resolved in plans/feature-packs-r16-r25.md and PROGRESS.md): the plan's PACK 4–6 are older specs; R19–R21 IDs name the batch items.

## Next steps, in order

1. B4–B8 (red test first each), then A3 (R19-4 clean-profile replay in an ephemeral context keeping the route guard).
2. A4: run click-through one stack at a time; classify each of the 230 no-op rows in r20-9-click-through.md; fix real defects.
3. Rerun the settings sweep on the final head; by-eye pass for the remaining local-scope sections and the provider manager at 125%.
4. Rerun the four gates on the final head; update memory.md, implementation-plan.md and feature-tracker.md in the same commit as the feature table.
