# Memory: current state

Last updated: 2026-12-09 13:58 UTC
Branch: arena/bd385eda-agentdesk (PR #4, pr_open)
Head commit: 927d1c6 (adds the three root files; no code change since 5028369)

## Current batch: "Next batch" (25 items)

- 1–7 provider pool: done (6d6563d, tests/provider-pool.test.ts 7/7).
- 8–12 runner wiring: done (32d7676, tests/runner-wiring.test.ts 5/5).
- 13–14 containment script: done (2cba032).
- 15 desktop Origin: done (21cd412).
- 16–18 test hygiene: done (4c0e0b3, not red first).
- 19 R21-12 export and one-turn view: done on screen for the export; one-turn view seen with no turns only (b6dc697).
- 20 R21-11 permission gate on screen, three choices: done (e17b83a).
- 21 R20-8b queued message on screen: done (d079096).
- 22a R20-8c draft survives reload: done (4a1c3cf red, 13f82a8 green).
- 22b R20-8e long chat opens at newest: done, characterisation (45a7af0).
- 22c R20-9 click-through on a fresh profile: OPEN, not run.
- 23 R21-13 vault line on screen: done (b807ddf red, b5cb4be green).
- 24 by-eye Settings pass at 125%: PARTIAL. Looked at: Agent dock, App behavior, Appearance, Billing, General, Updates, Notifications. Fixed: three checkboxes not on their label line (c176865). Not yet looked at: Computer Use, Dynamic Island, Invitations, Keyboard, Local server settings, Mobile Connect, Profile, Voice, provider manager pages.
- 25 feature table: done (589b63f, c4b78ed). Now 14 of 23 features have passes true.

## Last gate results

Run on head c4b78ed, with the notes file regenerated and committed as 5028369 (no code change).

- npx vitest run: 125 files passed; 494 tests passed, 2 skipped; exit 0.
- npx tsc --noEmit -p .: exit 0, no output.
- npm run verify-runner-containment: exit 0. Line: PASS runner containment: 11 passed, 0 failed, 2 skipped (skips are for other platforms) (5 files)
- bash scripts/r19-21/init.sh: exit 0. PASS basic-check; status=200.
- Settings sweep (settings-sweep.mts) run before the notification checkbox fix: 208 controls, 0 failures at 100% and 125%.
- Leftover processes after the gates: 0.
- scripts/r19-21/keep-one-check.mts on 927d1c6: PASS keep-one checkbox layout (125% screenshot r20-7-keep-one-125.png seen by eye: checkbox on its label line).

## Next three steps, in order

1. Run the click-through on a fresh profile (R20-9). Record every visible control pressed and its result.
2. By-eye pass at 125% over the unseen Settings sections and the provider manager. Fix what is seen. Rerun the sweep.
3. Rerun all four gates on the new head. Update memory.md, implementation-plan.md and feature-tracker.md in the same commit.
