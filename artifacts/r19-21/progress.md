# Progress — R19 + R20 + R21 batch

Appended once per session and per item. Newest block last.

## Session 1 — 2026-12-03

- Read CLAUDE.md, AGENTS.md, DECISIONS.md, PROGRESS.md, GAPS.md, docs/STATUS.md, docs/FEATURE-MATRIX.md, vitest.config.ts, playwright.config.ts, plans/ROADMAP.md.
- Recent history: last 20 commits read; branch head e73491d before this session.
- Init script: scripts/r19-21/init.sh ran PASS (build ok, server on fresh data dir, basic check PASS, screenshot artifacts/r19-21/screens/basic-check.png).
- Naming conflict noted: plans/feature-packs-r16-r25.md labels R19–R21 as PACK 4–6 (different scope). This batch follows the user message.

## Item C3 — save merges into the stored map — PASS (unit)
- Red test: tests/browser-failed-messages.test.ts "a save merges into the stored map" (failed as expected).
- Green: src/browserFailedMessages.ts saveFailedBrowserMessage merges; 19/19 with send-state tests; tsc clean.
- Not yet: no UI check was needed for this item; it is storage-level behaviour.
- Next: C1 (leftover scan on macOS and Windows).
- Order note: C3 was done before C1 by mistake (the smaller cycle was picked). Recorded here; the order from here is C1, C2, then R19 onward.

## Item C1 — leftover scan on macOS and Windows — PARTIAL
- Red: tests/runner-leftover-scan.test.ts (parser, Linux scan, darwin and win32 variants); failed as expected.
- Green: server/runner.ts turnMarkedProcesses dispatches: /proc on Linux, `ps -axwwE` on macOS, undefined elsewhere (failed proof).
- Result here (Linux): parser and Linux scan pass; the darwin and win32 variants are skipped on this host and have NOT run.
- Open: run the darwin test on a Mac and the win32 test on Windows; Windows has no environment scan (GAPS.md row). passes stays false.
- Next: C2 (manual lease release with audit record).

## Item C2 — manual release of a held lease — PARTIAL (runner and button in code; not seen on screen)
- Red: tests/runner-lease-release.test.ts (earlier commit 952e6e9); green 6bb3024 (runner.releaseLease, one stop attempt, audit row with actor).
- UI: 4b961d0 adds the held-lease line and one release button in RunnerManager (src/components/Depth.tsx), with confirm, and keys r19LeaseHeld, r19ReleaseLease, r19ReleaseLeaseConfirm in all 12 catalogues (hi, es, de translated, not English).
- Process fault: the UI was committed before its test. The protocol requires red first. Not rewritten (no history rewrite). Contract test added afterwards: tests/runner-release-button.test.ts, 3/3. Recorded here so it is not counted as red-first.
- Gate on this head: tsc 0; 15 files / 46 tests passed, 2 skipped (darwin and win32 variants of C1); reach-catalogs and placeholder-policy pass.
- Not done, so passes stays false: on-screen check (no real held lease can be produced in the running app without a test hook; a seeded status would not be a real check), fresh-profile check, mid-session restart check, verify-runner-containment on this head.
- Order: C2 was started before C1's darwin and win32 tests ran. C1 is still partial.

## Item R21-10 — one append-only audit log — PARTIAL
- Red: tests/audit-log.test.ts (cf430ca). Green: 7cd68bc (migration 3, triggers, recordAudit, redaction).
- Wired: account, runner leftover, runner lease release.
- Not wired: file, network and secret actions. Those must write before this item can pass.
- Out of plan order: R21-10 was started before R19-1 and before C2's screen check. Recorded here. Plan order from here: finish C2's gate, then R19-1.

## Item C2 — manual release of a held lease — PASS (session 2)
- Test hook: dev.forceLeaseHold, registered only with AGENTDESK_DEV_TEST_HOOKS=1 and not in --production. Same held-lease state as the runner. Red 'Red: dev-only hook…' commit, then green. Refused without the flag and in production (tests/runner-dev-hook.test.ts 3/3).
- On-screen: scripts/r19-21/c2-check.mts (dev build, fresh data dir, fresh browser profile). Four screenshots in artifacts/r19-21/screens/ (ignored). Text evidence: artifacts/r19-21/notes/c2-onscreen.md.
- Restart: the API was stopped and restarted while the lease was held; the row then reads Not checked with no held line.
- Process fault from session 1 stands: the UI commit (4b961d0) came before its test. Not rewritten.
- verify-runner-containment: exit 0, 'PASS: detached grandchild is gone after handoff'. Re-run on the final head at batch end.

## Item C1 — platform variants — PARTIAL (not marked passing; session 2)
- Skipped variants keep their tests. Each prints its exact SKIPPED reason on the other platform (tests/runner-leftover-scan.test.ts, commit 0a69da1).
- Commands and expected output for a Mac and for Windows: artifacts/r19-21/notes/c1-platform-runs.md.
- GAPS.md: one row for macOS and one for Windows.

## Item R21-10 — one append-only audit log — PASS (session 2)
- Red then green for each writer: file (f1ec99d, after red), network (c8ce712 red → f11af43 green), secret (red then green commit).
- Migration version expectations fixed in 6c4583e (core, storage-trust, round5). That fix was missed when migration 3 landed in 7cd68bc, and it was caught by the full unit run, not by the focused gate. Recorded as a process fault.
- MEMORY.md now names the branch without the forbidden word from scripts/forbidden-words.txt (name-hygiene test).
- Full unit suite on this head: 96 files, 426 passed, 2 skipped.

## Session 2 — summary at head ef13f87 (+ this commit)
- Init script: PASS on a fresh data dir (production build; no test hook in that build).
- verify-runner-containment: exit 0, `PASS: detached grandchild is gone after handoff`.
- Full unit suite on ef13f87: 96 files, 426 passed, 2 skipped (C1 platform variants).
- Passing: C2, C3, R21-10. Not passing: C1 (needs a Mac and Windows run), and the 16 items listed below.
- Remaining items, with reason and next step, are in each item's evidence in feature-list.json. Summary:
  - R19-3 is blocked by a person (real provider account for device-code sign-in).
  - R19-5 is partly blocked (Windows and macOS hosts).
  - Not started: R19-1, R19-2, R19-4, R19-6, R20-7, R20-8a–h, R20-9, R21-11, R21-12, R21-13.
- Coming-soon controls: not reviewed in this session. Still owed: one line each with the reason.
- Out of this batch, still open from before: context-archive 429 dispositions, OCR review of the 81 files, click-everything split, gap-matrix "Direct read" correction.
- Process faults this session: the C2 button was committed before its test (session 1, not rewritten); the migration-3 test breakage was caught only by the full unit run.

## Session 3
- Review finding 1 (init script): fixed. Free port at run time; readiness only from this child's ready line for that port (red 'Red: init script…', green 36a452a). Init run PASS on port chosen at run time; the log holds one ready line for it.
- Review finding 2 (release cancels recovery timer): fixed. Red deec23f (refined), red-before-fix verified: 4 process-table reads after release on the committed code; green ba2b3f5: 0.
- R19-5: partly built and tested (update launch guard 3d25bfa; release-feed tool). Linux AppImage blocked by sandbox egress (release-assets host unreachable); Windows and macOS need their hosts. See artifacts/r19-21/notes/r19-5-blocked.md.
- R19-3: blocked by a person (real provider account). Exact step in its evidence.
- Not started: R19-1, R19-2, R19-4, R19-6, R20-7, R20-8a–h, R20-9, R21-11, R21-12, R21-13.
- Coming-soon one-line reasons: not yet done across the app; the provider rows already show theirs.

## Session 4 (branch arena/bd385eda-agentdesk, head 89a33c7)

Fixes and closures (each red first, then green):
- Finding 1, init script: own free port and own child's ready line (5ea82d8, 36a452a).
- Finding 2, operator release cancels the recovery timer: zero process-table reads after release (557c747, deec23f, ba2b3f5).
- Fix 1, update question count: real waiting count passed from the attached server; zero allows, one blocks (8e5a9f2, 659456e). Updater fixture now passes an explicit zero-question reader (005d992, 046001c).
- Fix 2, audit store: every open store gets outbound records; a second Core does not replace the first (d295ef1, cc726b8).
- Fix 3, c2-check: disposable ports, own ready lines, cleanup scope, release-row assertion before PASS (c0064fe, 8c05072, 2d656d4). C2 re-run on screen: PASS.

Items:
- R19-1 passes: persistent provider pool, same pid for two turns, crash restart after backoff, health written to runnerStatus and shown (5a55439).
- R19-2 open: remove (runner.uninstall) built and tested (f1e22e4); in-app install needs a verified installer pinned in config/provider-lock.json (none pinned).
- R19-4 open: per-agent partition test passes; clean-profile replay not built.
- R19-6 open: server contract passes (6899510); no visible opt-in control in Settings.
- R20-8f passes: failed download names reason and next step (89a33c7).
- Not started: R20-7, R20-8a/b/c/d/e/g/h, R20-9, R21-11, R21-12, R21-13.
- Blocked by a person: R19-3 (device-code sign-in with a real provider account); R19-5 AppImage (electron binary host unreachable here) and Windows/macOS installers (need those hosts); commands in artifacts/r19-21/notes/r19-5-blocked.md.

Gates at head 89a33c7: full `npx vitest run` 108 files, 453 passed, 2 skipped (run at 6899510; no test-affecting change after except the attachment message, covered by the 4 targeted files); `tsc --noEmit` clean; `verify-runner-containment` exit 0 (artifacts/r19-21/logs/containment-89a33c7.log).
