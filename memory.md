# Memory: current state

Last updated: 2026-12-03 (UTC)
Branch: the session branch (see `git branch --show-current`); PR #4, pr_open
Head commit: 03a5ccd (code: cb8320a; checks and notes: 03a5ccd)

## Current batch: "Next batch" (25 items)

- 1–7 provider pool: done (6d6563d, tests/provider-pool.test.ts 7/7).
- 8–12 runner wiring: done (32d7676, tests/runner-wiring.test.ts 5/5).
- 13–14 containment script: done (2cba032).
- 15 desktop Origin: done (21cd412).
- 16–18 test hygiene: done (4c0e0b3, not red first).
- 19 R21-12 export and empty one-turn view on screen: done (b6dc697). Step shapes NOT shown: the view was checked with no turns only.
- 20 R21-11 permission gate on screen, three choices: done (e17b83a).
- 21 R20-8b queued message on screen: done (d079096).
- 22a R20-8c draft survives reload: done (4a1c3cf red, 13f82a8 green).
- 22b R20-8e long chat opens at newest: done, characterisation (45a7af0).
- 22c R20-9 click-through on a fresh profile: NOT PASSING. Run on 03a5ccd's code: 1405 controls recorded, 1204 acted, 40 disabled with reason, 0 disabled without reason, 0 errors, 161 no-op, 0 skipped. Results: artifacts/r19-21/notes/r20-9-click-through.md and .json. Fixed in cb8320a: current-page rail button and avatar default reason now visible. Still open: the 161 no-op controls (already-selected options, New agent editor avatar and select controls that change nothing in the DOM in the tested state, filter tabs on an empty list). Each needs a per-control decision.
- 23 R21-13 vault line on screen: done (b807ddf red, b5cb4be green).
- 24 by-eye Settings pass at 125%: PARTIAL. Looked at: Agent dock, App behavior, Appearance, Billing, General, Updates, Notifications. Fixed: three checkboxes not on their label line (c176865). Not yet looked at: Computer Use, Dynamic Island, Invitations, Keyboard, Local server settings, Mobile Connect, Profile, Voice, provider manager.
- 25 feature table: updated in this commit. 14 of 23 features have passes true.

Part B and C status:
- R20-8g rate limit as a turn status: the 429 sentence reaches the screen (screenshot seen by eye). The turn notice still says "Check your provider settings"; the check asserts it should say to wait and FAILS until changed. Not done.
- C2 held-lease release on screen: already passing (evidence in feature list, c2-check.mts PASS).
- C3 save merges into stored map: already passing (tests/browser-failed-messages.test.ts).
- R20-8h backup model survives delisting: already passing (characterisation).
- R19-4 clean-profile replay: NOT done. Replay steps go through browser.action and browser.navigate on the tab's own page, in the agent's saved context. A clean run needs a separate page path through those commands, with tests. Not started.
- R19-6 analytics opt-in on screen, one install id: already passing (evidence in feature list).
- R21-12 real-turn view: scripts/r19-21/diagnostics-turn-check.mts is written, NOT RUN. Pass needs the run and a screenshot looked at by eye.

## Last gate results

Not rerun on this head. The last full gates ran on 5028369 (code unchanged through 927d1c6):
- npx vitest run: 125 files passed; 494 tests passed, 2 skipped; exit 0.
- npx tsc --noEmit -p .: exit 0 (run again on 03a5ccd: clean).
- npm run verify-runner-containment: exit 0. PASS runner containment: 11 passed, 0 failed, 2 skipped.
- bash scripts/r19-21/init.sh: exit 0. PASS basic-check; status=200.
- Leftover processes after the gates: 0.
- Settings sweep (settings-sweep.mts) was last run before the notification and avatar fixes; it must be rerun at 100% and 125%.

## Known gaps

- scripts/r19-21/visual-check.mts still hardcodes a secret (visual-check-pass-1234). Replace with a generated one before its next commit.
- R19-3 stays in Coming soon (needs a person with a real provider account).
- R19-5 Windows and macOS installers: host work, skipped.
- Naming collision: plans/feature-packs-r16-r25.md labels R19–R21 as PACK 4–6 with different scope (see PROGRESS.md around line 756).

## Next steps, in order

1. R20-9: classify each of the 161 no-op rows (already selected, no DOM change, covered). Fix any real dead control. Rerun until every row is acted, disabled with a visible reason, or skipped with a stated reason.
2. R20-8g: change the turn notice for a 429 to say to wait and retry (red check exists: rate-limit-check.mts). Look at the screenshot by eye. Then set passes true.
3. R21-12: run scripts/r19-21/diagnostics-turn-check.mts; look at the screenshot by eye; set passes true only if it passes.
4. Item 24: by-eye pass for the unseen sections and the provider manager at 125%; fix what is seen; rerun settings-sweep.mts at 100% and 125%.
5. R19-4 clean-profile replay: separate page path through the replay commands, with tests.
6. Rerun all four gates and the settings sweep on the final head. Update memory.md, implementation-plan.md and feature-tracker.md in the same commit as the feature table.
