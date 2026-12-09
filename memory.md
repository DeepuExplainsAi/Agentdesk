# Memory: current state

Last updated: 2026-12-03 (UTC)
Branch: the session branch (see `git branch --show-current`); PR #4, pr_open. Do not merge.
Code head for the gates: cb68182. Later commits in this batch change only these root files and the feature list.

## Batch 23 status

Part A
- A1 R20-9 classification of the 230 no-op rows: NOT DONE. R20-9 `passes` stays false. Latest click-through run ec6c40d3: 1405 controls, 1135 acted, 40 disabled with reason, 0 without reason, 230 no-op, 0 error.
- A2 settings by eye, all 32 sections at 100% and 125%: NOT DONE. The sweep (below) covers every section at both scales; per-section by-eye notes and screenshots were not written. The sweep edge rule was NOT changed in this batch.
- A3 R19-4 clean-profile replay: NOT DONE. R19-4 `passes` stays false.
- A4 R21-12 one-zip export round trip: DONE (cb68182, tests/r21-12-zip-roundtrip.test.ts 1/1). R21-12 `passes` true.
- A5 hardcoded secret in scripts/r19-21/visual-check.mts: DONE (2b5c2a0 red, 7bb2157 green). Unset: one SKIP line, exit 0.

Part B
- B4 question drafts per signed-in user; logout clears drafts: DONE (e2bb2c7 red, b834550 green).
- B5 stopped turn cancels its permission waits, rechecks authority, installs no grant: DONE (ca1c92d red, 571d5db green).
- B6 resolved permission question valid for restore and import preview: DONE (3982185 red, a1db257 green). Explicit `resolution: 'permission'`; no continuation turn kept.
- B7 persistent timeout cancels its exact request and awaits the terminal state, never by key: DONE (dca18d9 red, 7dfba6f green).
- B8 retire the child after an error event or consumer error; next turn waits for the exit: DONE (dc42463 red, revised 55e68f9 red, e7b9c16 green).

Part C
- C1 Thinking section (collapse state survives restart): NOT STARTED.
- C2 plain quota and limit message, four locales: NOT STARTED. Current copy: rate-limit bubble and notice (R20-8g) have no provider name and no limit-exceeded shape.

Part D
- Gates: see below.

## Gates (code head cb68182)

- `npx vitest run`: 139 files passed; 515 tests passed, 2 skipped; exit 0.
- `npx tsc --noEmit -p .`: exit 0.
- `npm run verify-runner-containment`: exit 0. `PASS runner containment: 11 passed, 0 failed, 2 skipped (skips are for other platforms) (5 files)`.
- `bash scripts/r19-21/init.sh`: exit 0. `PASS basic-check: app renders on a fresh profile`.
- Settings sweep (`scripts/r19-21/settings-sweep.mts`) on cb68182: 400 controls, 0 failures, 64 of 64 section-scales opened, 0 missing. `PASS settings sweep`.
- Leftover processes after the gates: 0.

## Known gaps

- R20-9 not passing (A1 not done).
- R19-4 not passing (A3 not done).
- R20-7 stays `passes: false` by rule.
- R19-3 stays in Coming soon (needs a person with a real provider account).
- R19-5 Windows and macOS installers: host work, skipped.
- Naming: plans/feature-packs-r16-r25.md says PACK 4–6 for older specs; R19–R21 IDs name the batch items (PROGRESS.md).

## Next steps, in order

1. C2: quota and limit message with the provider name, the next step, no raw text; 429 and limit-exceeded shapes; four locales. Red first.
2. C1: Thinking section with collapse state kept across restart. Red first.
3. A1: classify the 230 no-op rows in artifacts/r19-21/notes/r20-9-click-through.md; fix (b) and (c) rows.
4. A3: R19-4 clean-profile replay on a fresh profile with a screenshot.
5. A2: per-section by-eye notes for all 32 sections at 100% and 125%.
