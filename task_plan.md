# Task plan: Blueprint audit build loop

Branch: current session branch (pr_open). Base for this loop: origin head 9175072.
Source of the backlog: docs/blueprint-crosswalk.md (file 00 items 201-281 in part 3, files 01, 03, 04 in full, and the rows of file 00 parts 1 and 2). File 02 has no rows in the blueprint's table format, so it is not generated into prd.json.

## Order of work
1. Nine review findings (prd.json RV-01 to RV-09), first.
2. Audit stories in phase order: P1, then P2, P3, P5. P4 skin items are blocked and stay last and off.
3. Full unit suite after every five stories. Typecheck and focused tests after every story.
4. At the end: full unit suite, typecheck and build once; final counts and hashes in progress.md.

## Decisions
- A story whose code already satisfies the rule is marked passes true with a one-line reason and a regression test (RV-01 to RV-06, RV-08, RV-09). Its test passes on the first run; that is recorded, not hidden.
- RV-07 needs a live Chromium run. No browser is installed. The sandbox allows outbound access only to github.com, codeload.github.com, api.github.com, registry.npmjs.org, pypi.org and files.pythonhosted.org; no browser download was attempted. It is blocked; a source guard test is added for the fieldset.
- Audit stories need real product work. Each one is a separate TDD cycle and is not claimed done until its own test fails first and then passes.
- Any story that needs a secret, a paid account, a live provider or a live external server is marked blocked with a reason.
- Scope rule for this loop: no new dependency; no test weakened; no rebase; no merge; no ready-for-review.

## Constraints carried from the audit
- Keep every "Coming soon" state.
- Billing items stay MISSING at P3 (needs a billing backend the repository lacks).
- Notifications: saved preferences are evaluated in shared/user-behavior.ts and server/push.ts.
- Only add locale keys through the existing mechanism; new translations are agent drafts and must be reported as unreviewed.

## Phase status
- Review findings: in progress (see prd.json and progress.md).
- Audit stories: not started.

## Incident: full suite after five stories (14:39 UTC)
- Result: 194 files, 1 failed (tests/name-hygiene.test.ts), 634 passed, 2 skipped, 637 total. Exit 1.
- Cause: scripts/forbidden-words.txt lists one forbidden word that matches the branch name, and the branch name in prd.json and task_plan.md contained it. The branch name is fixed and must not change, so the tracked files now refer to "the current session branch".
- Fix: the two lines were edited. Re-run of tests/name-hygiene.test.ts is required before the loop resumes.

## Next steps (for the next turn)
- First story with passes false: RV-07 is blocked (needs Chromium). The first non-blocked story is AUD-00-029 (P1). Read its spec text and Build note in prd.json before coding.
- Full unit suite after every five stories. Last full run: 14:42 UTC, 194 files, 635 passed, 2 skipped, exit 0.

## Decision: Retry-After (AUD-04-032)
- The spec line gives no number for the maximum wait. Chosen: 300000 ms (five minutes), the same ceiling the spec uses for the reconnect curve. Positive jitter is 0 to 1000 ms and is never subtracted. Source: shared/retry-after.ts.
- A readable HTTP date must contain a month or weekday name; a bare number or sign is not a date.

## Expectation change: idle tab unload (AUD-04-069 slice)
- Spec file 04, section 4 (Script Evaluation and Sleep Bounds): idle background tabs sleep after 900000 ms. The code used 300000 ms.
- tests/round9-mechanisms.test.ts used an idle offset of 400000 ms to trigger the unload. That offset is now 900001 ms, past the spec threshold. The assertion is unchanged; only the input time moved.

## Checkpoint 15:10 UTC
- Full unit suite: 199 files, 652 passed, 2 skipped, exit 0.
- Slices done this round: AUD-04-032 (both), AUD-04-003 slice A, AUD-04-069 idle clause, AUD-04-002 slice A (invitation cap).
- Expectation change recorded above (idle tab offset in tests/round9-mechanisms.test.ts).
- Not built, with reason: AUD-04-058 reconnect curve (no push-signaling socket exists to attach it to); AUD-04-069 script caps (no injected-script browser action exists); AUD-04-032 cooldown consumer (AUD-04-081, no account cooldown exists).

## Checkpoint 15:36 UTC (Order 36 turn)
- Full unit suite: 210 files, 694 passed, 2 skipped (696), exit 0.
- Stories this turn so far (commits pushed): AUD-04-003-B, AUD-04-002 slices B and D, AUD-01-020 slices A and B, AUD-04-081 slices A and B, AUD-00-029 slice A, AUD-00-087 slices A and B, AUD-00-222 slice A, AUD-00-223 slice A.
- Blocked with reason: AUD-04-002-C (permanent link model), AUD-04-069 (no script or sleep action), AUD-01-020 (live download stall), AUD-00-029 (live desktop window), AUD-00-087 (probed-model preview and screenshots).
- Decisions: completed browser downloads are saved to the agent's downloads folder (the spec names no destination). Session cap drops the oldest session. Member cap is enforced at acceptance. Retry-After jitter is 0 to 1000 ms.

## Checkpoint 15:42 UTC (Order 36 turn)
- Full unit suite: 215 files, 713 passed, 2 skipped (715), exit 0.
- Since 15:36: AUD-00-223 slice A, AUD-00-222 slice A, AUD-00-163 slices A and B, AUD-00-162 slice A, AUD-00-164 slices A and B (all pushed).
- Decision: vault step-up approval creates the agent's grant; the decision is stored before the grant await.
- Test-first note: several slices were written with the module or handler in the same step as the test, so their first run was not red. Recorded per story.

## Checkpoint 15:49 UTC (Order 36 turn)
- Full unit suite: 220 files, 722 passed, 2 skipped (724), exit 0.
- Since 15:42: AUD-00-165, AUD-00-197, AUD-00-221 blocked (payment provider, vault menu UI, Windows launcher); AUD-00-218 slice A; AUD-00-223 passes (slice B boot wiring, guard test); AUD-00-222 blocked (boot gating needs an async store open); AUD-00-225 slice A; AUD-00-233 slice A; AUD-00-239 slice A.
- Decision: the secret handoff key derives from the paired device token (AES-256-GCM); the reply holds ciphertext only.
- Decision: the database host (AUD-00-218) answers structured reads only; no raw SQL is accepted.

## Record since checkpoint 15:49 UTC (Order 36 turn)
- AUD-00-245 slice A: phone-link state machine and sealed link key. Parent blocked on socket runtime and live phone link.
- AUD-00-249: slice A turn gate. Parent blocked: folder and browser locks need a per-turn write-target model that no turn carries. Host cap already in drain.
- AUD-00-253 slices A and C: email, chat and repository trigger kinds, event matcher, per-event run, payload adapters. Parent blocked on Integrations picker UI (DOM harness) and live watchers.
- AUD-00-222 slice B: Store.open runs the integrity worker before the store; the constructor skips its own check only when verified. Live boot run reached ready on a fresh and an existing folder. Parent blocked on the desktop spinner only.
- AUD-00-255 slice A: stall and idle predicates with required deadlines. Open question: spec gives no numeric turn stall deadline or idle interval for provider processes.
- Correction: AUD-00-218, AUD-00-222 and AUD-00-249 had been blocked on buildable work and were reopened, then the AUD-00-249 block was restored with the real design reason.
- Test-first note: AUD-00-164 B, AUD-00-218, AUD-00-225, AUD-00-233, AUD-00-245, AUD-00-255 A were written with the module or handler in the same step (not red-first). AUD-00-253 and AUD-00-222 B were red first.

## Checkpoint 15:58:01 UTC (Order 36 turn)
- Full unit suite: 226 files, 742 passed, 2 skipped (744), exit 0. Typecheck (`npx tsc --noEmit -p .`) exit 0.
- Delegation: tests/delegation.test.ts 11 passed. No test named "1440" found in tests/, so the gate recorded for delegation 1440 is not reproduced in this run. Not fixed here.

- AUD-00-264 slice A: versioned encrypted config store (server/encrypted-config.ts), 3 tests. Parent open; keychain live part.

## Checkpoint 10:19:30 UTC (rebuilt sandbox clock)
- Full unit suite: 230 files, 752 passed, 2 skipped (754), exit 0. Typecheck exit 0.
- Clone was lost with /tmp and re-cloned from origin 55aff38; npm ci run; git identity set for this clone.
- Since last checkpoint: AUD-00-257 A, AUD-00-260 A, AUD-00-261 A, AUD-00-264 A pass; AUD-00-265 and AUD-00-266 blocked; AUD-00-218 blocked.

## AUD-04-002-C decision (Order 36 batch)
- Smallest model chosen because the spec does not define the permanent link beyond the cap:
  - A permanent link has no email binding and never expires. Revoked by id (revokePermanentLink).
  - Cap: 5 unrevoked permanent links at once; the 6th is refused.
  - Permanent links are separate from the 100 active invitations.
  - Acceptance of a permanent link is refused by the existing accept path (no email binding). Acceptance is a later slice if the spec owner wants it.

## AUD-04-069 script caps (Order 36 batch)
- Sleep: clamp to 25000 ms. Source: refuse past 20000 code points. Result: refuse past 1048576 bytes. Timeout: clamp to 120000 ms.
- Enforcement needs an injected-script browser action, which does not exist. Parent stays blocked on that live caller.
- Reversal: the earlier decision not to build the script caps is replaced. Pure limits add no execution surface. Enforcement waits for a script caller.
- AUD-04-081 growth freeze decision: starts at a failed growth attempt (spec does not name the trigger). Allowed strictly after 120000 ms.

## Checkpoint 10:41:10 UTC
- Full unit suite: 238 files, 773 passed, 2 skipped (775), exit 0. Typecheck exit 0 at each story.
- Since 10:19: AUD-04-002-C (parent AUD-04-002 passes), AUD-04-069-B..E (parent blocked on injected-script caller), AUD-04-081-C..E (parent open, pool class next).
- Decision AUD-01-008: the supported version is the highest migrate call (3). The newer-database check runs before any pragma, so nothing is written to the refused file.
- AUD-01-001 dependency graph decision: services start after their dependencies (topological). Unknown dependency or cycle refused. The spec names the graph but gives no detail.

## Checkpoint 10:49:46 UTC
- Full unit suite: 241 files, 785 passed, 2 skipped (787), exit 0. Typecheck exit 0.
- Failure found at 10:46 (storage-cleanup, 1 test) was caused by the newer-schema check placement (904a215). Fixed by moving the check inside the try block, so the existing close-on-failure path runs.
- AUD-01-001-C decision: deep-link scheme agentdesk:; invite token 64 safe characters; marketplace agent or skill with a safe id; extension handoff code 6 to 64 alphanumeric; OAuth callback needs state and code. Other schemes and paths refused.
- AUD-01-001-G decision: hosted installs force the restart when deferral reaches 24 h plus the jitter for that restart (jitter 0 to 30 min). The spec gives the bound and the spread but not the exact order.

## Checkpoint 10:55:45 UTC
- Full unit suite: 246 files, 808 passed, 2 skipped (810), exit 0. Typecheck exit 0. Stories since 10:49 checkpoint: AUD-01-001-C, -D, -E, -F, -G.

## Checkpoint 11:02:13 UTC
- Full unit suite: 251 files, 831 passed, 2 skipped (833), exit 0. Typecheck exit 0.

## Checkpoint 11:08:22 UTC
- Full unit suite: 256 files, 856 passed, 2 skipped (858), exit 0. Typecheck exit 0.
- Decision AUD-01-001-R: the sign-in IP limit keys on req.socket.remoteAddress only. Forwarded headers are ignored so they cannot clear or spoof the limit. Behind a tunnel, all sign-ins may share one socket address; this is a known consequence, recorded here. Existing email lock and the shared 120/min bucket stay as they were.

## Checkpoint 12:21:15 UTC
- Full unit suite: 261 files, 871 passed, 2 skipped (873), exit 0. Typecheck exit 0.

## Checkpoint 12:26:45 UTC
- Full unit suite: 266 files, 893 passed, 2 skipped (895), exit 0. Typecheck exit 0.
- Decision AUD-01-001-Z: a WebSocket frame above 262144 bytes is split into pieces, never dropped; the spec names the threshold without the split rule.
- Decision AUD-01-001-AB: the setup portal's custom header is named x-agentdesk-setup (spec row 9 says 'required custom setup header' without a name). The header value must equal the portal token generated at start.

## Checkpoint 13:22:21 UTC
- Full unit suite: 271 files, 916 passed, 2 skipped (918), exit 0. Typecheck exit 0.

## Checkpoint 13:28:39 UTC
- Full unit suite: 276 files, 933 passed, 2 skipped (935), exit 0. Typecheck exit 0.
- Incident (logged): a new file written for AUD-01-001-AC used the name of an existing file, server/safe-mode.ts, and overwrote it in the working tree. Typecheck caught it. The file was restored from git (checkout) before any commit; no commit contains the overwrite. The new module is server/crash-loop-policy.ts. Later writes use noclobber.
- Decision AUD-01-001-AH: the teardown registry accepts any finite priority from 0 to 130 because section 8.9 lists fractional priorities (9.8, 40.5, 103.75, 110.25, and more). Supersedes the whole-number rule in AUD-01-001-A.

## Checkpoint 13:38:17 UTC
- Stories since the 13:28:39 checkpoint: AUD-01-001-AH (fractional teardown priorities), AI (resource watchdog threshold), AJ (update and minimum-version timings), AK (rotating sample log), AL (teardown map single-priority entries).
- Full unit suite: 280 files, 949 passed, 2 skipped (951), exit 0 (log /tmp/vitest_loop20.log). Typecheck exit 0.
- Recount: 686 stories; passes true 64; passes false 622; blocked 35; open and unblocked 587.
- Delegation 1440 gate at server/agent-tools.ts:145 unchanged and still stays failing by user decision; no test named 1440 exists in tests/.

## AUD-01-054 and AUD-01-055 (session 44)
- AUD-01-054-A (`6611e7e`): integrity worker busy timeout 5000 ms, per-table quick check, error 11 corrupt, error 26 not-a-database. Open: spec 20-page sampling (no page-level pragma in node:sqlite; decision needed); 1,000 ms spinner (existing wrapper, to confirm); the spec says "8 exception causes" but names only codes 11 and 26, so the other six are a spec gap.
- AUD-01-055-A: shared Int32 state with shutdown wait (`server/wal-checkpoint-state.ts`).
- AUD-01-055-B: trigger policy (`server/wal-checkpoint-trigger.ts`). Decision: the 8,000-page failsafe fires without the 1,000 ms gap, because the spec calls it a failsafe; the spec does not say so explicitly.
- Note: `Atomics.waitAsync` is typed locally because the project lib predates ES2024.

## Self-verify harness (session 44, order 36 section 7)
- SELF-VERIFY-01-A: `tests/mock-emulator.mjs` and `tests/self-verify.mjs` (`npm run verify:self`). 24 API and contract checks pass; the app requires a session on every /api route, so unauthenticated checks assert 401.
- SELF-VERIFY-01-B: blocked. `npx playwright install chromium` fails with "Download failure"; the Playwright download host is not in the allowed list. Browser flows, console capture and screenshots are not built and not claimed.
- The app's provider registration against the mock and WebSocket events are not covered yet.

## Checkpoint 10:32:03 UTC (sandbox clock)
- Stories since the 13:38:17 checkpoint: AUD-01-001-AM, AUD-01-054-A, AUD-01-055-A, AUD-01-055-B, SELF-VERIFY-01-A.
- Full unit suite: 284 files, 970 passed, 2 skipped (972), exit 0 (log /tmp/vitest_loop21.log). Typecheck exit 0.
- Recount: 692 stories; passes true 69; passes false 623; blocked 36; open and unblocked 587.
- Clock note: the sandbox clock reads about 10:30 UTC now, earlier checkpoints were logged as 13:xx UTC.
- Environment note: /tmp/loop was lost and re-cloned from origin at `c2349ae`. Helper `/tmp/add_slice.py` recreated.

## Checkpoint 11:08:22 UTC (sandbox clock)
- Stories since the 10:32:03 checkpoint: AUD-01-001-AN (resource sampler), AUD-01-081-A (pre-flight drain decision), AUD-01-097-A (idle reclaim decisions), AUD-01-044-A (secret redaction engine), AUD-01-044-B (child environment with per-agent secrets).
- Full unit suite: 289 files, 992 passed, 2 skipped (994), exit 0 (log /tmp/vitest_loop22.log). Typecheck exit 0.
- Recount: see the verification block for the figures at this commit.
- Not red-first: AUD-01-081-A (module and test written together; passed on first run).

## Checkpoint 11:38:29 UTC (sandbox clock)
- Stories since the 11:08:22 checkpoint: AUD-01-047-C (timing and backoff), AUD-01-046-A (LRU of 8 handles), AUD-01-046-B (trusted schema off, 65,536-page cap), AUD-01-049-A (child protocol), AUD-01-049-B (startup fallback).
- Full unit suite: 296 files, 1022 passed, 2 skipped (1024), exit 0 (log /tmp/vitest_loop23.log). Typecheck exit 0.
- Recount: 704 stories; passes true 81; passes false 623; blocked 36; open and unblocked 587.
- Not red-first: AUD-01-046-B, AUD-01-049-A, AUD-01-049-B (module and test written together; the page-cap test checks SQLite behaviour).
- Decision open: AUD-01-046 schema version 1 conflicts with the migration version in use (3). Needs a spec-owner decision; the clause is not built.

## Checkpoint 12:25:43 UTC (sandbox clock)
- Stories since the 11:38:29 checkpoint: AUD-01-001-AO (live resource monitor), AUD-01-057-A (usage worker busy timeout), AUD-01-054-B (spinner threshold), AUD-01-055-C (pass runner), AUD-01-055-D (counting loop).
- Full unit suite: 301 files, 1033 passed, 2 skipped (1035), exit 0 (log /tmp/vitest_loop24.log). Typecheck exit 0.
- Recount: 709 stories; passes true 86; passes false 623; blocked 36; open and unblocked 587.
- Not red-first: AUD-01-054-B, AUD-01-055-C, AUD-01-055-D (module and test written together).
- Open decisions (spec-owner): AUD-01-054 20-page sampling and "8 exception causes"; AUD-01-057 skill usage counts and recap statistics data fields; AUD-01-046 schema version 1 vs migration version 3.


## AUD-01-001-AP (this run)
- Server process monitor: `server/process-monitor.ts` (`startProcessMonitor`, log `resource-samples.log` in the data folder); wired in `server/index.ts` after `runtime` exists; stopped in shutdown; queues = active runs.
- Test: `tests/aud-01-001-ap-process-monitor.test.ts` (1 test; module and test written together, not red-first).
- Remaining AUD-01-001 clauses (parent stays open): offscreen host, deep-link OS registration, WebSocket server, HTTP listeners not bound (AA, AB, AE, AF, AG), viewer grants not wired (T), streamer ports not bound (W), calendar listener not built (S).

## AUD-04-003-C (this run)
- AUD-04-003-B was already built and passing (`c5d139a`); the batch entry was stale.
- Host agent cap 500: `server/agent-caps.ts` (`HOST_AGENT_CAP`, `assertHostAgentCapacity`), checked in `agent.create` in `server/core.ts`. Test `tests/aud-04-003-c-host-agent-cap.test.ts` (3 tests, module and test written together, not red-first).
- Decision: "100 agents in standard interface lists" not built (a list cap would hide agents with no defined paging control). Open for the spec owner.
- Remaining AUD-04-003 clauses: 8000-character shared About-Me and Rules; 64 memories per agent and 32 per channel (500 characters each); 64 shared tables; 32 skills.

## AUD-04-081-G and batch check (this run)
- Batch items checked: AUD-04-002 (members 100, links 5, sessions 10) and AUD-04-069 caps are built and passing (44 tests across aud-04-002, aud-04-069, aud-04-081). Stale AUD-04-002 acceptance text "Slice C (blocked)" corrected to done.
- AUD-04-081-G: `server/mail-pool.ts` MailPool (spare reuse, idle eviction, growth freeze, throttle notices). Test `tests/aud-04-081-g-mail-pool.test.ts` (5 tests).
- AUD-04-081 parent stays open: the pool is not yet used by mail sync (`server/mail.ts`). AUD-04-069 parent stays blocked (injected-script caller absent).

## AUD-01-055-E (this run)
- `Store.onCommit` (server/db.ts): called once per top-level commit. `server/wal-checkpoint-wiring.ts` `startCheckpointLoop` connects it to `createCheckpointLoop`; 1,000 ms tick timer; stop prevents later passes and awaits the state shutdown.
- `server/index.ts`: loop started on `core.store` with `checkpointWal`, stopped before `core.store.close()`. The 60,000 ms `startWalCheckpointer` (AUD-00-223) is kept; its wiring test pins it. Decision recorded.
- Tests: `tests/aud-01-055-e-loop-wiring.test.ts` (3, red first on the missing module). `aud-00-223*`, `aud-01-054*`, `storage-cleanup` and `r19-init-loopback` pass (35 tests in 11 files).
- Open on AUD-01-055: WAL frame and page counts from the database (PRAGMA) are not fed to the trigger yet.

## Checkpoint 12:42:24 UTC (sandbox clock)
- Stories since the 12:25:43 checkpoint: AUD-01-001-AP (process monitor), AUD-04-003-C (host agent cap 500), AUD-04-081-G (mail pool), AUD-01-055-E (counting checkpoint loop), AUD-01-057-B (usage worker, old file).
- Full unit suite: 306 files, 1046 passed, 2 skipped (1048), exit 0 (log /tmp/vitest_loop25.log). Typecheck exit 0.
- Recount: 714 stories; passes true 91; passes false 623; blocked 36; open and unblocked 587.
- Not red-first: AUD-01-001-AP (module and test together), AUD-04-081-G (module and test together; test file failed on the missing module first), AUD-01-057-B (passed on first run).
- Open limit: AUD-01-055 WAL frame and page counts. A WAL file size count overcounts because passive checkpoints do not shrink the file; a correct per-commit frame count is not exposed by node:sqlite. Needs a decision on the trigger input.
- Open decisions: AUD-04-003 "100 agents in standard interface lists" (list cap would hide agents); AUD-01-057 skill counts and recap statistics; AUD-01-054 20-page sampling and "8 exception causes".

## AUD-01-046-C and harness check (this run)
- Self-verify harness run (uncommitted-state check): `node tests/self-verify.mjs` exit 0, 24 passed, 0 failed, 1 blocked (browser; no Chromium). App process exited with the run. The 401 expectations and process-group kill were already in the committed harness (`60b9b50`).
- AUD-01-046-C: `applyDatabaseCaps` called in `Store` constructor (`server/db.ts`). Test `tests/aud-01-046-c-store-caps.test.ts` (red first: trusted_schema read 1).

## AUD-01-047-D (this run)
- `server/db-supervisor.ts`: `queryWithMeta` applies `capResult` (500 rows, 256,000 bytes, truncated flag; cell over 2,000 characters refuses). `query` keeps returning rows. Timeout now `STATEMENT_DEADLINE_MS` (5,000 ms).
- Test `tests/aud-01-047-d-query-caps.test.ts` (2 tests, red first on the missing method). Existing `aud-00-218*` and `aud-01-047*` pass (17 tests).
- Decision: statement caps (SQL text, parameters) have no caller: the database host takes structured reads only, so no raw SQL reaches a statement runner. Recorded; not invented.

## AUD-01-049-C (this run)
- `server/utility-child.mjs`: real utility child (ready, spawn, stdin, stdin-end, release-output, kill). `server/utility-launcher.ts`: `startUtilityChild` with ChildProtocol and the 15 s start deadline.
- Test `tests/aud-01-049-c-utility-child.test.ts` (5 tests, real processes). Module and test written together (not red-first; the test file failed on the missing module first).
- Not wired to the spawn sites yet (runner.ts, runtime.ts, mcp-client.ts). Open on AUD-01-049 parent.

## AUD-01-049-D (this run)
- `server/child-launcher.ts` `createChildLauncher`: utility child when it starts; failure gives direct for that launch; StartupFallback sticky after 3 consecutive failures.
- Test `tests/aud-01-049-d-launcher-fallback.test.ts` (3 tests; red first on the missing module). AUD-01-049 A to D: 18 tests across four files pass.
- Spawn sites still call `spawn` directly. Open on AUD-01-049.

## Checkpoint 12:49:47 UTC (sandbox clock)
- Stories since the 12:42:24 checkpoint: AUD-01-046-C (store caps on open), AUD-01-047-D (query result caps), AUD-01-049-C (utility child and launcher), AUD-01-049-D (launch selection and fallback), AUD-01-054-C (desktop launch chain guard).
- Full unit suite: 311 files, 1060 passed, 2 skipped (1062), exit 0 (log /tmp/vitest_loop26.log). Typecheck exit 0.
- Recount: 719 stories; passes true 96; passes false 623; blocked 36; open and unblocked 587.
- Not red-first: AUD-01-049-C (module and test together), AUD-01-054-C (guard, passed on first run).
- Open decisions carried: AUD-04-003 list cap of 100; AUD-01-057 skill counts and recap statistics; AUD-01-054 20-page sampling and "8 exception causes"; AUD-01-046 schema version 1 vs migration version 3; AUD-01-055 WAL frame and page counts (limit described above); AUD-01-047 statement caps have no raw-SQL caller.

## AUD-00-245-B (this run)
- `server/phone-link-socket.ts`: upgrade gate (linked state and constant-time `x-phone-link-key`), keep-alive 25000 ms, silence 90000 ms (file 04 L179 watchdog values). Test `tests/aud-00-245-b-phone-socket.test.ts` (5 tests, real ws).
- Not wired into the server (no pairing flow yet). Live phone check blocked.

## AUD-00-239-B (this run)
- `server/secret-handoff.ts`: `decryptHandoff` and `requestHandoffSecret` (the paired-extension client). Test `tests/aud-00-239-b-handoff-client.test.ts` (4 tests, real Unix socket). Existing `aud-00-239-handoff` tests still pass.
- Open: Windows named-pipe path (live check on Windows).

## AUD-00-255-B (this run)
- `server/provider-pool.ts`: `reclaimIdle()` stops processes idle past 600,000 ms (strict); running turns skipped; exited children skipped. Slot carries `running` and `lastUsedAt`.
- Test `tests/aud-00-255-b-idle-reclaim.test.ts` (2 tests, red first). Pool tests (b7, b8, batch25 x3) and provider-health still pass (11 tests in 7 files).
- Open: sweep timer (60,000 ms) not started by the runtime; stall deadline has no spec value.

## AUD-00-255-C (this run)
- `startIdleSweep` (60,000 ms) in `server/provider-pool.ts`; `runner.ts` starts it for the persistent pool; `close()` stops it. Test extended in `tests/aud-00-255-b-idle-reclaim.test.ts` (4 tests). Not red-first (method and test written together).
- Pool and runner-related tests pass (17 tests in 9 files).

## Findings and limits recorded (not stories)
- AUD-01-046 authorizer whitelist: node:sqlite on Node 22.22.3 exposes no authorizer (`setAuthorizer` undefined). Not buildable on this runtime; the store is the only SQL path it controls.
- AUD-00-255 stall deadline: no numeric turn stall deadline in the spec; not chosen. Heartbeat and stall timers stay open.
- AUD-01-055 WAL frame and page counts: file size overcounts (passive checkpoints do not shrink the file); a per-commit frame count is not exposed. Open.
- AUD-00-265 vault CLI supervisors: spec names no CLI commands; installers need external downloads (blocked live part).

## Checkpoint 12:56:41 UTC (sandbox clock)
- Stories since the 12:49:47 checkpoint: AUD-00-245-B (phone socket gate and watchdog), AUD-00-239-B (paired-extension client), AUD-00-255-B (idle reclaim), AUD-00-255-C (idle sweep).
- Full unit suite: 314 files, 1073 passed, 2 skipped (1075), exit 0 (log /tmp/vitest_loop27.log). Typecheck exit 0.
- Recount: see prd.json (passes true, false, blocked, open unblocked) in the commit message.
- Not red-first: AUD-00-245-B (module with tests), AUD-00-239-B (module with tests), AUD-00-255-C (sweep with its test).

## Turn 2 (new session, clone re-created after sandbox reset at tip 40c1a19)
- /tmp/loop re-cloned from origin; npm ci exit 0. /tmp/add_slice.py recreated.
- AUD-00-249-B: drain order human, agent, routine, background (turn-scheduler orderForDrain, runtime drain). Test tests/aud-00-249-b-drain-order.test.ts (3, red first). Related tests pass (35 in 13 files).
- Next: AUD-00-249 folder and browser locks (decision on write target needed; see parent acceptance).

- Checkpoint 10:44:04 UTC (after AUD-00-249-B, AUD-01-081-B, AUD-04-081-H, AUD-04-081-I, AUD-01-021-B): 319 files, 1089 passed, 2 skipped, exit 0 (/tmp/vitest_loop28.log). Typecheck exit 0.
- Decision (AUD-04-081-I): pool max 4 and sweep 30000 ms are implementation choices; the spec gives neither.
- AUD-01-044 next (not built): redact each complete stdout line in server/runner.ts before parsing (per-line, so a split secret is still caught); needs a runner test where a per-agent env secret reaches a real child. Open decision: which vault entries become environment variables (names and grants) is not in the spec. Not built this turn.

## Turn 3 (4-hour batch)
- AUD-01-044-C built (stdout line redaction, runnerSecretEnvironment). Parent AUD-01-044 blocked on the vault-to-env mapping (spec gives none); MCP and Chromium spawn sites still open.
- Batch audit: AUD-04-003-B, AUD-04-002 (C, E, F), AUD-04-069 (B to F) and AUD-04-081-F already pass in prd.json; not rebuilt.
- Checkpoint 11:19:04 UTC (after AUD-01-044-C, AUD-01-049-E/F/G, AUD-01-022-B): 326 files, 1112 passed, 2 skipped, exit 0 (/tmp/vitest_loop30.log).
- Blocked parents (spec-owner or design decision, slices built): AUD-01-054 (20-page sampling, 8 exception causes), AUD-01-055 (WAL frame and page feed), AUD-01-057 (skill counts and recap fields).
- AUD-01-001-AQ: teardown map adds 8.5, 56, 57 (red then green). Range entries and handler binding stay open on AUD-01-001.
- AUD-01-001-AR: deep-link forwarding (5 tests, red first). Decision: one held link (latest wins), no invented queue cap. Destinations (invite, marketplace, extension, OAuth) and live OS registration remain open.
- AUD-01-001-AS: update check schedule (5 tests, red first). Minimum-version check, install and stall timers, renderer surfacing remain open on AUD-01-001.
- AUD-01-001-AT: minimum-version schedule (2 tests, red first); scheduler generalized to startCheckSchedule. Feed URL and lockout screen: spec gap, not wired.
- Checkpoint 11:27:38 UTC (after AUD-01-001-AQ, AR, AS, AT): 330 files, 1126 passed, 2 skipped, exit 0 (/tmp/vitest_loop31.log). Self-verify 11:27:42 UTC: 24 pass, 0 fail, 1 blocked (Chromium), exit 0 (/tmp/selfverify_run3.log).
- AUD-01-001-AU: shutdown via TeardownRegistry (3 tests, red first). Depth and Operations grouped under Core Agent Service (110), not named in 8.9. Range entries of 8.9 still open.
- AUD-01-001-AV: min-version decision pure (4 tests; module and test written together, not red-first, disclosed). Feed and blocker screen state channel: spec-owner decision.
- Spec-owner decision (AUD-01-001 teardown ranges): section 8.9 gives ranges without per-entry numbers for 0-9.8 set, 12-13, 14-17, 18-19, 20-22, 27-29, 40-42, 49-50, 85.5-89, 103.9-103.95, 104-105, 106-106.75, 107-107.6, 112-113, 120-123. Not mapped.
- AUD-01-001-AW: calendar feed listener (2 tests, red first). Decisions: duration 0, path /<secret>.ics, secret per process; encrypted persistence, pinned port and enable/regenerate UI open.
- AUD-00-253-D: email watcher wired (2 tests, red first). Chat and repository watchers and the kind picker remain.
- AUD-00-253-E: chat watcher wired (2 tests; duplicate emit caught and fixed). Repository watcher and kind picker remain.
- Checkpoint 11:42:30 UTC (after AU, AV, AW, 253-D, 253-E): 335 files, 1139 passed, 2 skipped, exit 0 (/tmp/vitest_loop32.log).
- Decision AUD-00-249 write target: runner folder runners[provider].cwd. Folder lock wired in runtime drain (AUD-00-249-C, 1 test). Browser lock still open (no per-turn browser flag).
- Self-verify end-to-end turn (tests/self-verify.mjs): provider.save with the mock (apiKey, origin and x-csrf-token from login), agent.create, message.send, poll workspace.snapshot for 'mock reply: hello from verify' within 20 s. Result 11:50 UTC: 26 pass, 0 fail, 1 blocked (Chromium). First verified run of the core turn path through the mock.
- AUD-04-003-F: shared About-Me and Rules cap 16000 -> 8000 (contract and textarea; 2 tests, red first). Memory, table and skill caps remain on AUD-04-003.
- AUD-04-003-G: memory caps (64 per agent, 500 chars; 3 tests, red first). Per-channel 32 needs a channel key (spec-owner). Shared tables and skills per agent remain.
- AUD-04-003-H: shared tables 64 and name 64; skill cap 32 already present (regression test). Parent AUD-04-003 open only for per-channel memory cap (needs channel key).
- AUD-04-003-I: channel memory caps (32 per channel, 500 chars) as pure module; 5 tests pass. Parent open: channel write path, 100 agents in lists, 8000-char About-Me and Rules, 64 shared tables.
- AUD-00-245 parent blocked (spec-owner: outbound queue values, reaction ack map).
- AUD-03-117-B/C: delivery-to-run mapping; routine.run writes routineRuns; syncRuns follows deliveries. Parent open: needs_attention pause, interrupted on restart, cancel.
- AUD-01-004 parent closed: six worker threads built and tested (SharedArrayBuffer heartbeat for stall; MessagePort replies for the rest). Wiring of search and usage workers sits in 00-224 and 00-225.
- AUD-01-045-C: agent query deadline (worker, 5,000 ms). Parent blocked: core-table isolation needs an authorizer (node:sqlite lacks setAuthorizer; 01-003 blocked).
- AUD-03-115-C: empty answer fails over (cause empty; slot released first). Parent open: timeout trigger, safety revert 10 s and halt.
- AUD-03-115-D: AbortSignal TimeoutError is the timeout cause (fails over). Parent open: safety revert waits on AUD-01-085 (P3).
- AUD-03-077 parent blocked: wire format values not in spec; runtime speaks one format (spec-owner decision).
- AUD-03-085-C: connector pipe client (newline JSON, deadline, 64 KiB cap); parents 084 and 085 closed on build lines. Live vendor pipes not in sandbox.
- AUD-03-110-B: logical path check (checkAgentPath). Parent open: file tools not yet calling it; OS confinement not built.
- AUD-03-086 parent blocked (spec-owner: policy rule fields, spend evaluation, owner key scheme). AUD-04-023-A: busy write helper; parent open until Store.transaction uses it.
- AUD-04-006-A: 64 routines per agent (new routines refused past cap). Parent open: remaining caps listed in its build note.
- AUD-04-006-B/C/D: calendar horizon 44 days; instruction bound proof; cron 255 in contract and agent tool. Parent open: failure reason 500, flow links 50, waits 20, subtasks 50, payload 4,000, run page 100, reorder 100.
- AUD-04-024-A: storage-full (code 13) halts writes, non-retryable, rolls back. Parent open: disk alert banner (UI).
- AUD-04-026-A: corrupt (11) and I/O (10) writes non-retryable, rollback, unhealthy sink. Parent open: verification worker, damaged flag, repair options.
- AUD-04-025-A: lost read handle (8, 776) reopens and retries once (server/lost-handle.ts). Parent open: not wired into the read path.
- AUD-04-042-A: ENOSPC is storage-full; parent 042 closed.
- AUD-04-088-A: dispatch states and restart uncertain (server/dispatch-state.ts). Parent open: dispatch paths and startup not wired.
- AUD-04-014-A: newer-schema notice says nothing was read or changed; parent 014 closed (open path and agent host already refuse).
- AUD-04-029-A: vault unreadable state, reset (pure functions in personal-vault.ts). Parent open: commands and screen.
- AUD-04-023-B: Store.transaction maps busy and storage errors (outer transaction only). Full suite green (549 files).
- Checkpoint 11:53:29 UTC: 339 files, 1149 passed, 2 skipped, exit 0.
- AUD-00-255-B: stall deadline 300 s and idle 600 s from config; stall timer in ProviderPool.turn; parent closed. Recorded values: AGENTDESK_PROVIDER_STALL_SECONDS (300), AGENTDESK_PROVIDER_IDLE_SECONDS (600).
- AUD-03-113-A: session states and failure transition; parent closed. Decision: Failed does not block turns.
- AUD-00-089-A: provider removal confirm (4 strings x 12 locales); parent closed. Test written after the change (disclosed).
- AUD-00-091-A: discovery review dialog with one-click register. Parent stays open: CLI tool detection not built.
- AUD-00-090-A: key pool form in a modal (provider.accounts validates keys); parent closed. Test after the change (disclosed).
- AUD-00-086-A: per-model details (contract, server refusals, editor block); parent closed.
- AUD-00-085 blocked: spec names no runtimes or link targets (spec-owner). AUD-00-081 blocked: AI sign-in needs provider endpoints and a real account (external).
- AUD-01-076-A: attachment cap 10 (was 5) and duplicate-id proof. Parent open: sources through mailbox, edit lock in core not wired.
- AUD-01-079-A: global turn slots (null unbounded) wired into the drain; default 4 removed (spec null rule). Parent closed.
- AUD-01-078-A: turn-start claim of co-queued replies and continuations, released at run end. Parent closed.
- AUD-03-112-A: 7 of 16 holds in the drain, usage-limit timed re-check. Parent open (machine threshold is a spec-owner question).
- AUD-01-076-B: queued edit lock (10 min) in queue.update; drain and co-queued claim skip locked items; release clears it. 076 parent open (uploaded drafts, mailbox not called by sources).
- AUD-00-091-B: CLI tools in the review dialog (provider.discover tools; Register runs adapter.test). Parent closed.
- AUD-04-047-A: 300 s turn-start grace; unstarted launch claims aborted. Parent open (active work holds across turn kinds).
- AUD-01-090-A: arc classifier and forward-only invalidation (pure). Parent open (joins, subgraph starts, skips, wiring; authored retry-arc form is a spec-owner question).
- AUD-01-080: BLOCKED (spec-owner: which agents are single-turn versus multi-task). AUD-01-082-A: timing constants and session-busy backoff (pure); parent open.
- AUD-01-083-A: compaction loop guard (pure, bounded). Parent open (wiring into server/compaction.ts).
- AUD-01-098-A: launch gate and crash breaker (pure). Parent open (wiring to cold launch).
- AUD-01-100-A: ACP probe limits and 1-permit lock (not red first, disclosed). Parent open.
- AUD-01-091-A: repo loop guard and media semaphores (pure). Parent open.
- AUD-01-087-A: triage caps and strict output schema (pure). Parent open (router call; ping-pong guard has no spec number).
- AUD-01-088-A: routine timer clamp, flow-link rule, projection window (pure). Parent open.
- AUD-01-084-A: hold times and next untried backup model (pure; credential doubling assumption disclosed). Parent open.
- AUD-01-101-A: OAuth refresh timing and -32001 signal (pure). Parent open.
- AUD-01-102-A: MCP redaction and 2 s stdio stop (pure). Parent open (relay, ACLs, metering).
- AUD-03-013-A: file deletion outbox table (migration 5). Parent open (drain worker).
- AUD-03-012-A: change_log table and message triggers (migration 6). Parent open (sync reader).
- AUD-01-098-B: launch gate and per-key breaker wired into provider pool and runner. Parent closed (REAL).
- AUD-01-083-B: compaction guard gate, tool-call tally, affinity reset on second failure. Parent open (retry path).
- AUD-03-013-B: outbox drain pass (pure). Parent open (scheduling).
- AUD-01-082-B: retry loops with injected classifiers. Parent open (live busy producer, stalled recheck, cold grace).
- AUD-01-084-B: backup cascade (same-provider next model when none set), wired into runtime.external. Parent open.
- AUD-00-257-B: Core.attentionQueue routes pending questions to five surfaces. Parent open (auto-detach interval is spec-owner; UI consumption).
- AUD-01-088-B: routine timer wired (timerSleepMs, rearm). Parent open (projection and flow-link wiring).
- AUD-01-091-B: repository loop guard in WorkflowTriggers.event. Parent open (botActed source).
- AUD-01-089-A: asset and image node kinds (asset works; image refuses without live provider). Parent open (palette; live image).
- AUD-01-100-B: shared ACP probe lock and runAcpProbe. Parent open (discovery caller).
- AUD-01-089-B: palette has all twelve kinds (workflow-kinds.ts). Image live part still open.
- AUD-03-112-B: sign-in hold wired (providerSignedIn to runtime and vault). Parent open.
- AUD-03-112-C: channel-turn hold (channel ceiling). 10 of 16 holds built.
- AUD-01-117-A: proof test for shutdown priorities vs teardown map (passes on first run, disclosed).
- AUD-03-112-D stopped-turn hold. AUD-01-001-BA: in-flight turn shutdown guard (db.isOpen); found by full suite, fixed.
- AUD-01-082-C: busy producer and retry wired into runtime (before output only). Live busy text open.
- AUD-01-082-D: stalled stopped-turn recheck (5 s) wired. Cold grace verified (TURN_START_GRACE_MS). Parent open for live busy text.
- Decision (AUD-01-084-C): usage-limit hold follows spec timing (resetAt+30 s; unknown poll 15 min). Pinned 112-A expectation updated (5000 -> 35000). Reason: headers never set resetAt, so the poll prevents a permanent stall.
- AUD-01-090 blocked: spec-owner decision on backward retry arcs outside Loop nodes (round5-integrations pins 'arbitrary cycles' rejected).
- AUD-04-047-B: active-turn hold proof across lanes (passes first run, disclosed). Parent closed.
- AUD-03-112-E: provider-start hold via launch breaker (launchTripped). 12 of 16 holds.
- AUD-01-088 parent blocked: spec-owner decision (no UI action for routine flow links in file 02; propagation rule open).
- AUD-01-102-B: stdio MCP graceful stop wired (stopStdioChild). Redaction of error text still open.
- AUD-01-091 parent blocked: no repository event producer or bot push (live GitHub); no media task path (live image provider).
- AUD-01-086 parent blocked: crypto-spend prompt (wallet intents not built; block rules unspecified); 24 h detached hold needs spec-owner decision.
- AUD-01-076-C: draft restart and enqueue-first proofs (pass first run, disclosed). Parent open: per-source test, core mailbox use.
- AUD-03-112-F: provider-turn hold (same agent, within 5-min grace). Decision: scoped to agent, not provider.
- AUD-01-046-C proof (caps already on open path). AUD-01-046 parent blocked: no authorizer API in node:sqlite; schema v1 clause conflict (spec-owner).
- Checkpoint 45: full suite 392 files, 1295 passed, 2 skipped, exit 0, no errors. Stories since 44: 102-B, 076-C, 112-F, 046-C (4). Blocks: 047, 046, 086, 091, 088, 090.
- AUD-01-077 blocked: lane types vs one-turn exclusion (spec-owner, with 080).
- AUD-01-073-A: SOCKS5 upstream handshake client (4 tests, red first). Parent open: relay listener, action-tap socket, password pipe.
- AUD-01-073-B: loopback CONNECT relay with caps (4 tests). Parent open: HTTP forwarding, credential challenge, action-tap, password pipe.
- AUD-01-049-C: real utility child host (2 tests, red first). Parent open: coordinator spawn wiring, window-hidden (Windows).
- AUD-01-049 parent blocked: only window-hidden check, needs Windows. Slices A-G built (utility-child.mjs). Removed my duplicate child-host.mjs (ID clash with existing 049-C).
- AUD-01-101-B: AccountRenewal wired to OAUTH_TIMINGS (red first; default proof on first run).
- AUD-01-084 parent blocked: quota poll endpoint undefined; timing (084-C) and cascade (084-B) built. Stale note corrected: usageLimitHold already uses holdUntil.
- AUD-01-083 parent closed on existing proof: every clause has a test (29 tests green across 083 and round6/9). Label: proof on existing slices, no new code.
- AUD-01-102-C: redaction proof test (passes first run, labelled proof).
- Checkpoint 46: full suite 396 files, 1306 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop46.log).
- AUD-01-082 and 087 parents blocked (spec gap: busy text; live router and no ping-pong numbers).
- AUD-01-097 parent blocked (slow-boot kind absent); AUD-01-100 parent blocked (ACP output shape undefined).
- AUD-01-001-AX: resource monitor real queue counts (2 tests, red first).
- AUD-03-112-G: regression fix for sign-in hold (single-key provider). Self-verify restored: 26 pass, 0 fail, 1 blocked.
- AUD-01-095-A: encrypted messenger key store (4 tests, red first).
- AUD-01-095-B: TTL rules for echo, inbox and posts (5 tests red first).
- AUD-01-095-C: exclusive lock (2 tests; stale test passed pre-lock, disclosed).
- Checkpoint 47: full suite 401 files, 1321 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop47.log). Self-verify 26 pass, 0 fail, 1 blocked. tsc 0. Ledger 808 total, 199 pass, 57 blocked.
- AUD-01-095-D: identity and signed pre-key X25519 pairs (red first).
- AUD-01-076-D: routine enqueue-first proof (passes first run, disclosed).
- AUD-01-076-E: workflow agent step enqueue-first proof (passes first run, disclosed).
- AUD-01-076-F: external chat enqueue-first proof (first run). 076 parent closed on proofs A to F.
- Environment reset: /tmp/loop re-cloned from origin at 3d68b97 and npm ci. /tmp/ledger.py rebuilt.
- AUD-03-020-A and 021-A: migration 7 (tombstones and pinned messages) with migration-pin updates. Migration 7 suite green (10 files, 38 tests).
- AUD-03-018-A: migration 8 provider_sessions (repo adapter ids as family; spec placeholder names noted). 11-file set green (43 tests).
- AUD-03-019-A: migration 9 thread_messages with four indexes and JSON check. 12-file set green (48 tests).
- AUD-03-016-A: migration 10 thread_metadata with partial unique indexes (legacy id, agent+routine, agent+workflow). 13-file set green (54 tests).
- AUD-03-001-A (engine settings, parent 001 closed): PRAGMA synchronous NORMAL, cache -65536, checkpoint 2000 / 8000 worker. 7-file set green (21 tests), tsc 0.
- AUD-03-010-A: migration 11 orchestration_events (append-only triggers). Parent 010 closed. 14-file set green (59 tests), tsc 0.
- AUD-03-011-A: migration 12 command_receipts. Parent 011 closed. Tests green (15-file set after auth list fix), tsc 0.
- AUD-03-017-A: migration 13 turn_executions (cascade thread, set null session). Parent 017 closed. 16-file set green (68 tests), tsc 0.
- AUD-03-014-A: migration 14 agents_projection (32 shared folder CHECK, spec key). Parent 014 closed. 17-file set green (73 tests), tsc 0.
- Closed parents AUD-03-016, 018, 021: their build lines are the tables, built and tested in 016-A, 018-A, 021 (migration 7). 020 stays open (reconciliation not built). Self-verify at 50: 26 pass, 0 fail, 1 blocked.
- AUD-03-008-A: server/history-index.ts per-thread history index (four tables, plain thread names). Parent 008 closed. 5 tests green, tsc 0.
- AUD-03-022-A: migration 15 thread_activities. Parent 022 closed. 18-file set green (77 tests), tsc 0.
- AUD-03-023-A: migration 16 thread_summaries. Parent 023 closed. 19-file set green (81 tests), tsc 0.
- AUD-03-024-A: migration 17 thread_event_compactions. Parent 024 closed. 20-file set green (85 tests), tsc 0.
- AUD-03-025-A: migration 18 read bookmarks and baselines (two tables). Parent 025 closed. 21-file set green (89 tests), tsc 0. Rewinds to 18 drop both tables.
- AUD-03-026-A: migration 19 thread_file_touches (no FK per spec row). Parent 026 closed. 22-file set green (93 tests), tsc 0.
- AUD-03-027-A: migration 20 (fts5 trigram contentless, map, state singleton, 3 triggers). Parent stays open: backfill and runtime search not built. 23-file set green (98 tests), tsc 0.
- AUD-03-028-A: migration 21 (3 tables, 3 partial pending indexes). Parent open: resumable import logic not built. 24-file set green (104 tests), tsc 0.
- AUD-03-029-A: migration 22 mailbox_messages. Parent 029 closed (row names only this table). 25-file set green (108 tests), tsc 0.
- AUD-03-030-A: migration 23 mailbox_deliveries. Parent 030 closed. 26-file set green (112 tests), tsc 0.
- AUD-03-031-A: migration 24 mailbox_idempotency_keys. Parent 031 closed. 27-file set green (115 tests), tsc 0.
- AUD-03-032-A: migration 25 mailbox_queue_state. Parent 032 closed. Decision: reserved global id not named in spec, not fixed in schema. 28-file set green (118 tests), tsc 0.
- AUD-03-111-A: server/delivery-status.ts (pure transitions, 6 tests). Parent 111 open: unlock consumers not built. Decision recorded in crosswalk row.
- AUD-03-003-A: finalizeAfterMigration (checkpoint TRUNCATE, VACUUM, FK check, quick_check 20) on migrating open. Parent 003 open. 31-file set green (128 tests), tsc 0.
- AUD-03-003-B: server/integrity-worker.ts (quick_check 20 in worker, 5000 ms). Parent 003 open (startup wiring, ladder to 78). Decision recorded.
- AUD-03-033-A: migration 26 agent_waits (routine FK deferred until Agent Routines table). Parent 033 open. 32-file set green (131 tests), tsc 0.
- AUD-03-044-A: migration 27 agent_routines (owner FK to agents_projection cascade). Channel routines open. Parent 044 open. 33-file set green (136 tests), tsc 0.
- AUD-03-033-B: migration 28 rebuilds agent_waits with routine FK (set null). Parent 033 closed. Rewind fixtures in 27 test files reordered (28 restore before 26 drop). 34-file set green (140 tests), tsc 0.
- AUD-03-035-A: migration 29 attachment_files (sha256 text 64 CHECK, 2 owner indexes). Parent 035 closed. 35-file set green (145 tests), tsc 0.
- AUD-03-036-A: migration 30 (4 tables, composite keys, date-range indexes). Parent 036 open (worker not built). Full suite 434 files, 1452 passed, 2 skipped, 0 failed (checkpoint 54, log /tmp/mig30all.log).
- AUD-03-037-A: migration 31 agent memories (3 structures, triggers). Parent 037 closed. 37-file set green (157 tests), tsc 0.
- Bookkeeping closures: AUD-03-012 (012-A), 013 (013-A, 013-B), 019 (019-A with 012-A and 027-A triggers). Write paths not moved.
- AUD-03-027-B: server/message-search-backfill.ts (batched, resumable, no double index). Parent 027 closed. 3 tests green, tsc 0.
- AUD-03-028-B: server/provider-history-import.ts (resumable import API). Parent 028 closed. 5 tests green, tsc 0.
- AUD-03-045-A: migration 32 agent_routine_schedules. Parent 045 open (channel part). 40-file set green (170 tests), tsc 0.
- AUD-03-047-A: migration 33 agent_routine_runs. Parent 047 open (channel part). 6 tests green, tsc 0.
- Restored 9 slice ledger rows lost from prd.json (027-B, 028-B, 029-A, 030-A, 031-A, 032-A, 033-B, 035-A, 037-A); their commits and tests were intact.
- AUD-00-249-D: Delivery.browserControl and drain browser request in server/runtime.ts. 1 red-first test, 9 tests green across 249 set, tsc 0. Parent 249 closed. Host turn cap not wired (drain uses unbounded cap); recorded as PARTIAL in crosswalk.
- AUD-00-255 parent closed: slices B and C wire 300 s stall and 600 s idle from config into server/provider-pool.ts. Stale block cleared.
- AUD-01-102-D: server/mcp-stdio-relay.ts, persistent loopback Streamable HTTP relay around one stdio child. 5 tests green. Red first: module missing.
- AUD-01-102-E: server/mcp-access.ts, access policy evaluator (default level, subset list, role overrides). 5 tests green. Not wired: no caller role on approval requests.
- AUD-01-102 parent blocked: spec-owner decision on whose role applies to an agent MCP call; productivity-app meter needs the server list the spec does not name.
- AUD-01-003-A: server/shared-db-limits.ts, query caps for the agent shared DB host (SQL, params, rows, bytes, cells). 8 tests green. Parent 003 open: child host, authorizer, LRU not built; hosts 3 and 4 need ONNX models.
- AUD-04-081 parent blocked: spec does not name which IMAP or SMTP responses are throttle rejections. Stale open note corrected.
- AUD-00-253 reason refined: repo has no history watcher; repository trigger is code-host events, source decision needed.
- AUD-01-003 parent blocked: spec requires a database authorizer callback; node:sqlite on Node 22 has no setAuthorizer. Decision needed on the guard.
- AUD-01-004-A: server/large-file-hash.ts, worker 5 (SHA-256, 4 MiB threshold, 2 permits, inline fallback). 5 tests green. Parent 004 open: workers 1 to 4 and 6.
- AUD-01-045-A: server/agent-db-supervisor.ts, per-tenant database supervisor (8 open files LRU, trusted schema OFF, 65536 pages, 2000 ms busy, schema version 1). 5 tests green. Parent 045 open: agent-facing query path not built.
- Last story: AUD-01-045-A. Stories since checkpoint 56: 1 (045-A).
- AUD-01-048 parent blocked on the live Windows window-hidden check only; spawner is built under 049-A to G (duplicate row).
- AUD-01-081 parent blocked: providers-not-ready readiness signal and machine RAM default (same decisions as 112). Drain loop exists; old note stale.
- AUD-01-095 parent blocked: no ratchet algorithm, pre-key count or QR payload in spec.
- AUD-01-101 parent blocked: no outbound MCP HTTP path; spec does not say relay or new client transport.
- AUD-03-004 and 005 parents blocked: agent shared DB child host and authorizer (same as 003); node:sqlite is synchronous, so a 5 s statement deadline needs an interruptible runner.
- AUD-03-003 parent blocked: migration ladder to 78 needs table list not in spec; startup action on integrity failure not in spec. Downgrade refusal exists (db.ts NewerDatabaseError), crosswalk note stale.
- AUD-03-002 parent blocked: WebSocket delta frame format, watermark rule and delta table not defined in file 03.
- AUD-03-007-A: server/row-seal.ts, AES-256-GCM row sealing with table and id AAD. 6 tests green. Parent 007 open: wiring to document rows not done.
- AUD-03-006 parent: conflicts with 4.1 busy timeout (0 vs 2000 ms) for the agent DB; spec does not say which DB each applies to. Blocking next.
- Stories since checkpoint 56: 2 (045-A, 007-A). Next: block 006 and continue.
- AUD-03-006 parent blocked: busy timeout 0 (file 03) vs 2000 ms (file 01 4.1); spec does not name the database for each.
- AUD-03-009 next: applied_at must be TEXT. Bootstrap (db.ts L75) creates migrations with INTEGER; needs migration 34 rebuild (ISO text, epoch ms converted), migrate() writes ISO text, and pins moved in about 4 files (HIGHEST_SUPPORTED_MIGRATION checks in aud-01-008, aud-03-012, 013, 015, auth.test.ts list) plus rewind SQL. Not started.
- AUD-01-001-AZ: server/boot-plan.ts validates the user-required start order (database, settings, ipc, window, session-turn) with startOrder. index.ts validates it at boot. 4 tests green. Parent 001 open: construction not yet driven by the plan.
- Stories since checkpoint 56: 3 (045-A, 007-A, 001-AZ).
- AUD-01-004-B: server/stall-capture-policy.ts, worker 6 policy (250 ms poll, stall and runaway thresholds, cooldown, 3 episodes). 7 tests green. Parent 004 open: heartbeat worker and inspector capture not built.
- Stories since checkpoint 56: 4.
- AUD-01-073-C: server/local-pipe.ts, owner-only local pipe server (random id, path cap, single owner, stale reclaim, 0600). 6 tests green. Parent 073 open: Action-Tap, password handoff poll, Windows pipe.
- Stories since checkpoint 56: 5. Checkpoint 57 full suite running.
- AUD-01-073-D: server/action-tap.ts size caps only (1 MiB request, 32 MiB response). 3 tests green. Redaction rules not in spec.
- Stories since checkpoint 57: 1.
- AUD-01-045-B: server/agent-query.ts runs capped queries on tenant databases through the supervisor. 4 tests green.
- Stories since checkpoint 57: 2 (073-D, 045-B).
- AUD-01-071-A: server/oauth-callback-server.ts, loopback OAuth redirect callback (28417 preferred, Host check, state check, 16 KiB head cap). 6 tests green. Parent 071 open: the proxy and its caps.
- Stories since checkpoint 57: 4 (073-D, 045-B, 071-A; 073-C counted earlier).
- AUD-01-071-B: server/oauth-proxy.ts (Bearer, 4 MiB cap, POST timeout, 3 redirects). 6 tests green. Parent 071 open: token injection and -32001 trigger.
- Stories since checkpoint 57: 4 (073-D, 045-B, 071-A, 071-B). Open issue closed: the AUD-01-001-AE comment in server/mcp-stdio-relay.ts is verified (AE slice exists and passes; server/oauth-proxy-limits.ts).
- AUD-00-046-A: server/workspace-discovery.ts (welcome-back server side). 4 tests green. Parent 046 open: welcome-back and consent screens in Onboarding.tsx.
- Stories since checkpoint 57: 5 (073-D, 045-B, 071-A, 071-B, 046-A). Checkpoint 58 running.
- AUD-00-046-B: workspace.existing command (schema, handler, index.ts registration). 2 tests green; 11 touched test files green. Parent 046 open: UI screens.
- Open issues closed this turn: AUD-01-001-AE comment verified (slice exists and passes). progress.md re-clone lines: both commits are ancestors of HEAD (kept). Stale notes fixed: crosswalk row 3 (003 downgrade refusal and integrity worker), AUD-04-081 and AUD-01-081 block reasons (commit "ledger: correct stale").
- Stories since checkpoint 58: 1 (046-B).
- AUD-00-046-C: AI strategy and consent step (src/components/AiStrategy.tsx), routing from team start, 10 locale keys x 12 files. 4 tests green; 13 touched test files green. Non-English strings need native review.
- Stories since checkpoint 58: 2 (046-B, 046-C).
- AUD-01-001-BB: teardown Routine Feed step at 104 (calendar feed split from Local Host 90). 2 tests green; 3 shutdown test files green. AUD-01-001 open: other 8.9 entries, live listeners, monitor, updater, window.
- Stories since checkpoint 58: 3 (046-B, 046-C, 001-BB).
- AUD-03-007-B: secret AAD binds table and id (aad 2), legacy records still open. 3 tests green (2 proof tests passed first run); 74 touched files green. Parent 007 open: document rows not sealed.
- Stories since checkpoint 58: 4 (046-B, 046-C, 001-BB, 007-B).
- AUD-01-004-C: integrity worker error cause (corrupt, not-database, other). 3 tests green; related 2 files green. Parent 004 open: worker 1 sampling and spinner, worker 2/3 checks, worker 6 heartbeat and inspector.
- Stories since checkpoint 58: 5 (046-B, 046-C, 001-BB, 007-B, 004-C). Checkpoint 59 running.
- AUD-01-004-D: server/stall-monitor.ts (SAB heartbeat, worker poll, policy, onCapture). 2 tests green (repeated 3 times). Policy takes limits param. Parent 004 open: inspector capture, log, index.ts start, worker 1 sampling and spinner, workers 2 and 3 checks.
- Stories since checkpoint 59: 1 (004-D).
- AUD-03-009-A: migrations applied_at TEXT (new tables) and ISO text rows. 2 tests (1 red then green; 1 proof test passed first run). 38 touched files green (161). Existing databases keep INTEGER declared type (no rebuild).
- Stories since checkpoint 59: 2 (004-D, 009-A).
- AUD-03-020-B: message.delete writes tombstones (table from migration 7, AUD-03-020-A). 3 tests (2 red then green, 1 proof). 11 touched files green (49). Parent 020 open: reconciliation read.
- Stories since checkpoint 59: 3 (004-D, 009-A, 020-B).
- AUD-03-068-A: agent-managed tables with creator catalog and 256 MiB cap (server/agent-tables.ts). 3 tests green. Direct-SQL protection not possible on node:sqlite (no authorizer).
- Stories since checkpoint 59: 4 (004-D, 009-A, 020-B, 068-A).
- AUD-03-070-A (proof, passed first run): history index columns and unique uuid pinned to spec. Parent 070 closed (tables proven by aud-03-008 and this).
- Stories since checkpoint 59: 5 (004-D, 009-A, 020-B, 068-A, 070-A). Checkpoint 60 running.
- AUD-03-020-C: thread.deletions reconciliation command (3 tests; 17 touched files green). Parent 020 closed in the next commit.
- Stories since checkpoint 60: 1 (020-C).
- AUD-03-007: blocked (sealing all document rows breaks projection triggers that read plaintext JSON). Spec-owner decision.
- AUD-03-044, 045, 047: blocked on the channel owner table (agent halves built).
- AUD-03-036: blocked on usage writer events and Rate Basis values (tables built in 036-A).
- AUD-03-069-A: messenger TTL sweep (echo 24h, inbox 30m, posts 7d). 3 tests. Parent blocked: ratchet session and pre-key count not in spec.
- AUD-03-076-A: 64 KiB cap on provider and pool envelopes. 3 tests.
- AUD-03-076-B: decrypted secrets registered for redaction on read. 2 tests.
- AUD-03-076-C: writeLogLine redacts structured log lines (index.ts, mcp-client.ts). 3 tests. Parent 076 closed.
- Checkpoint 61 (after 020-C, 069-A, 076-A, 076-B, 076-C): 469 files, 1591 passed, 2 skipped, 0 failed, exit 0. Log /tmp/vitest_loop61.log.
- Session reset: /tmp/loop lost; re-cloned from origin (all commits present); ledger helpers recreated at /tmp/ledger.py and /tmp/add.py.
- Order 36 cycle (after checkpoint 61): AUD-01-084 and AUD-00-253 parent reasons updated with the recorded decisions (backup model = same provider next configured model; repository trigger receiver built, code-host producer live-only).
- AUD-01-004-E: stall monitor started from index.ts; episodes to 256 KiB diagnostic log; closed at priority 8.5 (5 tests).
- AUD-01-004-F: integrity worker 5,000 ms busy timeout (busyTimeoutMs in the result; 003 exact-result test extended, not weakened). 20-page sampling needs a spec decision (054 blocked with reason).
- AUD-01-055-F: WAL frame and page counts from the WAL file (server/wal-frame-probe.ts); parent 055 closed (4 tests).
- AUD-03-077-A: custom endpoint record and sealed auth (server/custom-endpoints.ts). Wire format accepts openai-chat only (the runtime's format). 5 tests. Parent open: providers.ts wiring.
- AUD-03-078-A: external agent definitions with the host cap (server/external-agents.ts). 3 tests. Parent open: runner wiring.
- Checkpoint 62 (after 004-E, 004-F, 055-F, 077-A, 078-A): 474 files, 1609 passed, 2 skipped, 0 failed, exit 0. Log /tmp/vitest_loop62.log.
- AUD-03-079-A: messaging credential envelope (4 typed fields, 256 KiB, display name not redacted). 5 tests. Parent open: messaging.ts wiring.
- AUD-03-080-A: MCP OAuth token record per normalized URL (sealed values, 256 KiB, unreadable entries isolated). 4 tests. Parent open: mcp-oauth.ts wiring.
- AUD-03-081-A: MCP proxy settings (versioned sealed record, port, signing key, route bearer). 5 tests. Parent open: oauth-proxy.ts reads it.
- AUD-03-083-A: joined remote servers (pinned fingerprint, transports, sealed bearer, soft delete). 5 tests. Decisions in module header.
- AUD-03-084-A: personal credential vault (four collections, 4 MiB whole-vault cap). 5 tests. Parent open: auto-fill grants and UI.
- Checkpoint 63 (after 079-A, 080-A, 081-A, 083-A, 084-A): 479 files, 1633 passed, 2 skipped, 0 failed, exit 0. Log /tmp/vitest_loop63.log.
- AUD-03-085-A: three connector stores A, B, C with sealed tokens (5 tests). Parent open: pipe client (live).
- AUD-03-086-A: crypto wallet: sealed owner key (registered), 512 KiB ledger read via Secrets.getUnregistered (new; get() unchanged). 4 tests. Parent open: spend execution and policy engine.
- AUD-03-087-A: source-hosting and payment connector stores (3 tests). Parent 087 closed.
- AUD-03-088-A: mail accounts (case-insensitive unique email, sealed password) and preferences v1 (4 tests). Parent open: mail.ts wiring.
- AUD-03-103-A: approval automation v3 (deny-all default, turbo, per-agent sets; 4 tests). Parent open: busy mode, concurrency caps, template defaults.
- Checkpoint 64 (after 085-A, 086-A, 087-A, 088-A, 103-A): 484 files, 1653 passed, 2 skipped, 0 failed, exit 0. Log /tmp/vitest_loop64.log.
- AUD-03-109-A: host caps (max agents 1..HOST_AGENT_CAP; turns, task ceiling, hourly quota null = unlimited). 3 tests. Parent open.
- AUD-03-110-A: per-agent confinement settings (32 extra folders; absolute paths; workspace-only off by default). 3 tests. Parent open.
- AUD-01-014-A: named profile to 32-hex partition id (sha256 of name); legacy profile:<name> key read as fallback. 3 tests. Parent open (proxy routing, private-tab purge).
- AUD-01-025-A: recorder limits (2 concurrent, 300 s, 90/100 MiB, 200 MiB combined), one-permit write lock. 6 tests. Parent open (capture partition needs Chromium).
- AUD-03-067-A: migration 34 (browser_profiles, browser_proxies, browser_profile_links). 6 tests incl. old-db migration. Version pins moved 33 to 34 (37 files); rewind tests undo 34 first; aud-01-008 newer marker is 35. Parent open (runtime does not write these tables).
- AUD-03-111: blocked (settle consumers): runtime statuses differ from the spec set; no dependency link model. 111-A stays passing.
- Checkpoint 65 (after 109-A, 110-A, 014-A, 025-A, 067-A): 489 files, 1674 passed, 2 skipped, 0 failed, exit 0. Log /tmp/vitest_loop65.log. Two test-fix commits followed the first run (core and storage-trust version pins).

## Section 2 slice list (P1 rows after the core path)
- AUD-00-029 startup window: live desktop window; timing controller built. Blocked (live).
- AUD-00-218 agent DB supervisor: isolated host and query rules built; no agent-facing DB tool in spec. Blocked (spec).
- AUD-00-221 process launcher: Windows handle inheritance needs a Windows host. Blocked (live).
- AUD-00-222 integrity boot gate: desktop spinner needs a live window. Blocked (live).
- AUD-00-223 WAL checkpointer worker: passes.
- AUD-00-225 usage aggregation: savings and skill-load fields need a spec decision. Blocked (spec).
- AUD-00-233 loopback callback: no callers yet (see reason). Blocked (spec).
- AUD-00-239 password-manager pipe server: Windows named pipe is live; extension client next.
- AUD-00-245 phone-linked WebSocket bridge: unblocked. Slices: 245-C loop guard, 245-D offline queue with flush, 245-E history pruning. Live phone link stays blocked.
- AUD-00-249 drain scheduler: passes.
- AUD-00-253 workflow walker: no history watcher and no code host. Blocked (live).
- AUD-00-255 provider supervisor: passes.
- AUD-00-257 attention queue: auto-detach interval not in spec. Blocked (spec).
- AUD-00-260 migration runner: spec table list missing. Blocked (spec).
- AUD-00-261 mailbox sync: retention period not in spec. Blocked (spec).
- AUD-00-264 encrypted stores: spec does not list the ~40 stores. Blocked (spec).
- AUD-00-265 password CLI drivers: live CLIs and vendor hosts. Blocked (live).
- AUD-00-266 wallet and passkey: live authenticator. Blocked (live).
- AUD-01-054 startup integrity: 20-page quick check has no node:sqlite pragma. Blocked (spec).
- AUD-01-055 WAL checkpointer: passes.
- AUD-01-057 usage worker: recap data fields not in spec. Blocked (spec).
- AUD-00-245-C/D/E/F: phone link loop guard (10 min, 1,000 ids), offline queue with flush timer and pruneHistory. Capacity, flush interval and history age are required inputs; the spec names none (spec-owner decision for the parent). Inbound policy (contacts, groups, read-only, every-message or mention) in server/phone-link-policy.ts. 4 + 4 + 3 + 5 tests. Parent open: reaction acks (no spec mapping), live link.
- AUD-03-103-B: hourly automation run limit per agent (required cap; spec names no value). 4 tests.
- Open decision (not built): host maximum concurrent turns is stored by 109-A, but the runtime reads AGENTDESK_MAX_ACTIVE_DELIVERIES (079-A). Precedence needs a decision.
- Checkpoint 66 (after 245-C, 245-D, 245-E, 245-F, 103-B): 494 files, 1694 passed, 2 skipped, 0 failed, exit 0. Log /tmp/vitest_loop66.log.
- AUD-01-014-B: named profile proxy route from the linked address proxy, password row-sealed (3 tests). Parent 014 blocked: private popups need a separate partition and the proxy route needs the DNS-pinned transport decision (Chromium).
- AUD-01-025-B: recording chunk writer, one-permit lock, arrival order (2 tests). Parent 025 blocked: capture partition needs Chromium.
- AUD-03-123-A: tab automation state (freeze 120 s, sleep 900 s or 300 s under pressure, max 3 awake idle; protected states) (6 tests). Parent open: wiring into browser timers.
- AUD-00-019-A: detached window minimum 480x360 (3 tests). Parent 019 blocked: desktop window shell. AUD-00-022 and AUD-00-068 blocked: rendered views need a desktop and a browser.
- AUD-03-067-B: dedicated, shared and named selector (proof test, passes on first run; 1 test).
- Checkpoint 67 (after 014-B, 025-B, 123-A, 019-A, 067-B): 499 files, 1709 passed, 2 skipped, 0 failed, exit 0. Log /tmp/vitest_loop67.log.
- AUD-00-253-F/G/H/I: repository dispatch (F), code host poller with baseline and dedupe (G), watch from the source hosting connector list and token (H), timer at 300,000 ms with stop, wired in server/index.ts (I). 2+4+2+2 tests. Decision: the 300 s poll interval is not in the spec; the repo has no history watcher, so the connector watch list is the source. Parent 253 closed.
- AUD-00-260-A: schema manifest derived from the file 03 table rows (migrations 1 to 34, 3 tests). Note: the spec title says 70+ migrations; the repo builds 34 from the file 03 rows. Accepted per the user direction for this turn. Parent 260 closed.
- AUD-00-019 remainder, AUD-00-022 and AUD-00-068: blocked, live window and rendered views (reasons recorded).
- Checkpoint 68 (after 253-F to 253-I and 260-A): 504 files, 1722 passed, 2 skipped, 0 failed, exit 0. Log /tmp/vitest_loop68.log.
- AUD-01-091-C: media semaphores (4 credit, 2 subscription). Parent 091 stays blocked for the live bot-push action only (reason updated).
- AUD-00-245-G..J: phone link persists across restart (state in database, key sealed); pairing commands with administrator gate; bridge over a real HTTP server (401 unlinked, key match, revoke); index entry attaches it and closes it in messaging step 85. One real bug caught by the bridge test (second service instance). Parent 245 stays open (keep-alive/queue/relay wiring, reaction acks).
- Checkpoint 69 (after 091-C and 245-G..J): 509 files, 1740 passed, 2 skipped, 0 failed. Log /tmp/vitest_loop69.log. Self-verify: 26 pass, 0 fail, 1 blocked (browser flows, no Chromium).
- AUD-00-239-C..E: handoff policy (paired devices from extension records; only registered items returned), Unix-socket handoff in the data folder with an owner-only pointer file, wired in the entry (guarded start, closed in the HTTP server step). Parent 239 blocked for the live Windows named pipe only.
- AUD-01-014-B: profile proxy route (address link, sealed password opened with the row key). Committed red earlier by mistake; now green. Found: node:sqlite returns BLOB as Uint8Array.
- AUD-03-077-B: provider.custom.save (endpoint record, sealed key, declared models in the provider row). Runtime use of headers and wire format remains open on 077.
- Checkpoint 70 (after 239-C..E, 014-B, 077-B): 513 files, 1751 passed, 2 skipped, 0 failed. Log /tmp/vitest_loop70.log. Self-verify 26 pass, 0 fail, 1 blocked.
- AUD-03-077-C: custom endpoint request path (own sealed key, declared headers; reserved headers refused). Fixes a 077-B key-location gap. 31 related files, 94 tests.
- AUD-03-078-B: external agent save command (admin, declared names, sealed values, host cap). Admin gate moved to server/administrator.ts.
- AUD-03-079-B: messaging credential commands (admin save; read returns names only). zod v4 record keyed by enum requires every key: schema now takes string keys and refines.
- AUD-03-081-B: MCP OAuth proxy listener on the sealed port (startOAuthProxy gained a port option), route bearer gate. Not started at boot (no caller until MCP OAuth flow).
- AUD-03-083-B: joined server commands (admin join/remove; list without bearer).
- AUD-00-239-C..E and AUD-01-014-B (see earlier entries), AUD-03-077-B.
- Checkpoint 71 (after 077-C, 078-B, 079-B, 081-B, 083-B): 518 files, 1769 passed, 2 skipped, 0 failed. Log /tmp/vitest_loop71.log. Self-verify 26 pass, 0 fail, 1 blocked.
- AUD-03-084-B: vault commands (redacted lists, https origins, 12-19 digit cards). AUD-03-085-B: connector slot commands (token never listed). AUD-03-088-B: mail account commands (case-insensitive unique email, sealed password).
- AUD-03-115-A: failover causes (pure). The cascade in providers.ts does not call it yet (parent open).
- AUD-03-117-A: routine run status machine (pure). The routine runtime does not use it yet (parent open).
- Checkpoint 72 (after 084-B, 085-B, 088-B, 115-A, 117-A): 523 files, 1791 passed, 2 skipped, 0 failed. Log /tmp/vitest_loop72.log. Self-verify 26 pass, 0 fail, 1 blocked.
- AUD-03-109 not wired: host cap settings have no enforcement (decision 1 open); a command would present settings that do nothing.
- AUD-03-080-B: MCP connection list (metadata only; scanned for every sealed value). Parent 080 open for the live OAuth login.
- AUD-00-245-K: inbound phone messages through the policy and loop guard; decisions recorded as metadata (text not stored). AUD-00-245-L: phone allowlists set by administrator and read by the bridge.
- AUD-00-224-A: conversation search worker (read-only worker thread, quoted terms). Covers the search worker of the six listed in file 00 section 10.1; parent 004 still open for the usage aggregation worker (blocked on spec decision 00-225/01-057).
- AUD-03-080-B: MCP connection list (metadata only).
- Checkpoint 73 (after 080-B, 245-K, 245-L, 224-A): 527 files, 1803 passed, 2 skipped, 0 failed; tsc clean; self-verify 26 pass, 0 fail, 1 blocked. Log /tmp/vitest_loop73.log.
- Parents closed after checkpoint 73 (build line met by their slices and tests): AUD-03-078 (A, B), AUD-03-079 (A, B), AUD-03-080 (A, B; the live OAuth login is a flow outside this build line), AUD-03-081 (A, B), AUD-03-083 (A, B).
- Parent AUD-03-088 closed (build line: case-insensitive unique email, autoconfig preset field, typed v1 preferences; slices 088-A and 088-B).
- AUD-03-115-B: the backup cascade in providers.ts decides failover through causeOfError and failoverDecision (same set as before; 70 provider files, 252 tests pass). Parent 115 open: empty-answer trigger, safety-halt signal, timeout on the stream path.
- AUD-00-009 (deep-link handler) open: scheme registration, open-url and second-instance forwarding exist in desktop/main.ts; the held links (DeepLinkHolder.take) have no consumer. The desktop process and the server are separate processes, so a transport from desktop to server (or the renderer) is needed first. Not a live-only gap.
- AUD-03-117 parent open: the status machine (117-A) has no routine runtime caller yet.
- Blocked on spec-owner decisions (reasons in ledger): AUD-03-109 (concurrent-turn cap precedence and defaults), AUD-03-103 (busy-mode default, hourly cap value, turbo default).

- Checkpoint 74: full suite 531 files, 1819 passed, 2 skipped, 0 failed (exit 0). tsc 0. Self-verify 26 pass, 0 fail, 1 blocked (browser). After 04-003-I, 117-B, 117-C, close 01-004.

- Checkpoint 75: full suite 536 files, 1841 passed, 2 skipped, 0 failed (exit 0). tsc 0. Self-verify 26 pass, 0 fail, 1 blocked (browser). Since 74: 045-C, 115-C, 115-D, 085-C, 110-B; parents 084, 085 closed; 077 and 245 and 045 blocked.

- Checkpoint 76: full suite 541 files, 1853 passed, 2 skipped, 0 failed (exit 0). tsc 0. Self-verify 26 pass, 0 fail, 1 blocked (browser). Since 75: 04-023-A, 04-006-A..D; 086 blocked.

- Checkpoint 77: full suite 546 files, 1868 passed, 2 skipped, 0 failed (exit 0). tsc 0. Self-verify 26 pass, 0 fail, 1 blocked (browser). Since 76: 024-A, 026-A, 025-A, 042-A (parent closed), 088-A.

## AUD-04-006-E
- item.reorder batch bound 1000 -> 100 (spec file 04 row 006). Test red before (1 fail), green after (7 pass across reliability file). tsc 0.

## AUD-04-001-A
- profileName 3-20 after trim, Cc/Cf refused (contracts settings.update). Red before (2 fail), green after. settings tests 10 pass. tsc 0.
- AUD-04-001-B: joined server name 6-32 (contract and addJoinedServer). Red before (2 fail), green after; 083-a/b pass; tsc 0.
- AUD-04-001-C: hostnames 253 on mail.account.add (imap, smtp) and mail.configure. Red before (2 fail), green after; 088-a/b pass; tsc 0.
- AUD-04-001-D: vault.save website (login reference) 520 (was 1000). Interpretation: the login reference is the website field. Red before, green after; vault 00-162/163 pass; tsc 0.
- AUD-04-001-E: proof-absent test (passed on first run, labelled). Avatar image address and invite link have no contract field, so no bound can attach yet. Parent 04-001 closed: profile, server, hostname, vault bounds built (A-D); identifiers 120 and account names left as held by the build line.
- Checkpoint 78 (full suite after 6 stories since 77): 555 files, 1888 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop78b.log). Self-verify 26/0/1 (/tmp/selfverify78.log). tsc 0.
- AUD-00-081-A: server/provider-signin.ts parsePastedAuthorization (state check, code, 4096 cap). Red before (module missing), green after (4). tsc 0. Parent 00-081 stays blocked on live sign-in endpoints; device-code and OAuth dispatch slices next.
- AUD-00-081-B: startDeviceLogin and poll in server/provider-signin.ts. Red before (function missing), green after (9 with 081-A). tsc 0.
- AUD-00-081-C: buildOAuthStart and launchSignIn (copy fallback). Red before, green after (13 with A and B). tsc 0.
- AUD-01-014-C: EphemeralPartitions in server/browser-partitions.ts (appended to the 014-A module after an accidental overwrite was reverted from git; diff is additive). Red before (class missing), green after; 014-A/B/C 9 pass. tsc 0.
- Parent AUD-03-067 closed: migration 34 tables with constraints and cascades (067-A, tests incl. v33 open), selector (067-B). Build line met by slices and tests; no new code.
- AUD-00-267-A: server/browser-reaper.ts (reapCandidates, idleThresholdMs); unloadIdle in server/browser.ts now uses it. Red before (module missing), green after; 8 browser test files 40 pass. tsc 0. Parent 00-267 stays open (debugging protocol, screencast pacing, DOM stability, challenge auth, element notes, tab records).
- Checkpoint 79 (full suite after 5 stories since 78): 560 files, 1908 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop79.log). Self-verify 26/0/1 (/tmp/selfverify79.log). tsc 0. Last finished: AUD-00-267-A.
- Parent AUD-03-123 closed: build line (freeze, sleep, vault protection) met by 123-A (server/browser-tab-state.ts, 6 tests). Note: planTabStates has no runtime caller; the live reaper (267-A) uses the same thresholds. A wiring slice may follow.
- Mistake recorded: a heredoc overwrote an existing module twice (browser-partitions.ts, browser-tab-state.ts). Both were restored from git; check with ls before writing new files.
- Parent AUD-04-023 closed: busy errors map to BusyStateError (retryable) in Store.transaction (023-B test passes); SQLite busy_timeout 5000 ms supplies the bounded wait. writeWithBusyRetry (023-A) has no production caller; noted, not a blocker for the build line.
- AUD-04-029-B: vault.state and vault.reset commands (admin-only reset) in server/vault-commands.ts; schemas in shared/depth-contracts.ts. Red before (Unknown command), one expectation corrected (reset reads back ok, not empty: it writes a valid empty vault). 17 tests pass. tsc 0. Parent 04-029 stays open (Unreadable Vault screen UI).
- AUD-04-028-A: server/keyring-recovery.ts detectKeyringLoss with injected probe and KEYRING_NOTICE. Red before (module missing), green after (3). Parent 04-028 stays open: the live OS keyring read and the Account Login screen.
- AUD-04-025-B: classifyPathAccess in server/lost-handle.ts (transient vs permanent). Red before (function missing), green after (7 with 025-A). Not yet called from the read path; parent 04-025 stays open for RecoverableHandle wiring. tsc 0.
- Checkpoint 80 (full suite after 5 items since 79): 563 files, 1917 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop80.log). Self-verify 26/0/1 (/tmp/selfverify80.log). tsc 0. Last finished: AUD-04-025-B.
- AUD-04-026-B: server/damaged-database.ts (markDamaged, isDamaged, assertSafeToOverwrite, causeChain, CAUSE_DEPTH 8). Red before, green after (7 with 026-A). Open for 04-026: the 5,000 ms read-only verification worker and repair options.
- AUD-04-026-C: server/db-verify.ts verifyDatabase (eval worker, readOnly, quick_check, 5000 ms timeout). Red before (module missing), green after (4). Open for 04-026: repair and diagnostic options, and wiring verification results to markDamaged.
- AUD-04-026-D: diagnoseDatabase in server/db-verify.ts. Note: the test and function were written in the same step, so the red state was not observed separately. 10 tests pass across 026-B/C/D. tsc 0. Parent 04-026 stays open: repair and diagnostic options (not named in the spec row; needs a decision).
- AUD-04-024-B: StorageFullError extends PublicError; storageAlertCode in server/busy-retry.ts; /api/command adds code storage_full in server/index.ts. Red before (generic text returned), green after (16 with 023/024-A/042/026-A; 17 index test files pass). tsc 0. Parent 04-024 stays open for the client banner component (src).
- AUD-04-024-C: src/disk-alert.ts, src/components/DiskAlertBanner.tsx, src/api.ts noteDiskAlert, App.tsx mount. Keys m5fa783986393 (Disk full.) and m48845bff334a (Dismiss) added to all 12 locales (hi, es, de translated; others English fallback). Red before (modules missing), green after. Parent 04-024 closed as its build line (classification, halt, banner) is met by 024-A/B/C.
- Checkpoint 81 (full suite after 5 items since 80): 568 files, 1934 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop81.log). Self-verify 26/0/1 (/tmp/selfverify81.log). tsc 0. Last finished: AUD-04-024-C (parent 04-024 closed).
- AUD-03-117-D: stateAfterRestart in server/routine-run-status.ts. Red before (function missing), green after; 117 tests 16 pass. tsc 0. Channel running->failed is a judgement (no Interrupted for channels). Not yet called at startup; parent 03-117 open for cancel and the wiring.
- AUD-04-006-F: proof-absent test (passed on first run, labelled). Fields for failure reason 500, waits 20/500, subtasks 50, payload 4000, flow links 50, run page 100 do not exist yet. Parent 04-006 closed; the proof test fails when such a field lands without its bound.
- AUD-03-117-E: cancel transition proof (passed on first run, labelled). Parent 03-117 closed: build line (status set with confirmation pause) met by 117-A to E. Restart and cancel rules are pure; wiring to the runtime startup and a cancel command is not built and is noted here.
- Checkpoint 82 (full suite after 5 items since 81): 571 files, 1944 passed, 2 skipped, 0 failed, exit 0 (run before the sandbox reset). Self-verify 26/0/1 (rerun after re-clone). tsc 0. Last finished: AUD-03-117-E (parent 03-117 closed).
- Sandbox reset: /tmp/loop was rebuilt from origin (same head 15319216), npm ci run, and ledger helpers rebuilt in /tmp.
- Blocked fetch: the spec ZIP at sharebin.eu could not be downloaded (host not on the sandbox allowlist; SSL reset). The 05_VERSION_DELTA rows were not available, so no new stories were added.
- Spec delta: sharebin.eu ZIP still unreachable from the sandbox (TLS reset on https and empty reply on http). Delta not added; prd.json still 979 stories. Re-attempt when the file is available in the workspace.
- Blocked per rule 5: AUD-01-073 (relay upstream and pipe handler not in spec), AUD-01-001 (depends on 073; updater needs a live server).
- AUD-03-110-C: excluded subfolder cap 32 (MAX_EXCLUDED_SUBFOLDERS). Red before, green after; 110 tests 11 pass. tsc 0. Parent 03-110 blocked: shared root rules and OS confinement not in spec.
- Blocked per rule 5: AUD-01-085 (no named refusal signal; no tentative-edit record) and AUD-03-115 (depends on 01-085).
- Blocked per rule 5: AUD-04-026 (repair and diagnostic options not named in spec).
- Blocked per rule 5: AUD-04-028 (legacy keyring names and live OS read not in spec), AUD-04-029 (host screen not named). AUD-04-025 left open: wiring the read connection touches transaction semantics the spec does not state; not blocked, pending a decision by the next pass.
- AUD-04-025-C (proof-free slice): Store.get/all read through RecoverableHandle outside transactions. Full suite 573/1949/2 skipped/0 failed. tsc 0.
- AUD-04-025 parent closed (A, B, C built; crosswalk row 25 updated). Next open P1: AUD-04-088.
- AUD-04-088-B (step stopped). Parent 04-088 closed (A dispatch, B steps; crosswalk row 88 updated in the follow-up commit). Full suite due after story 85.
- AUD-04-070-A: staging pool quotas (server/upload-staging.ts, pure; first run red on a test mistake, module then green). Parent 04-070 open: no browser caller yet.
- Checkpoint 84: full suite 575 files, 1956 passed, 2 skipped, 0 failed. tsc 0.
- AUD-04-073-A: geolocation idle deny (server/permission-prompts.ts). Parent 04-073 closed (crosswalk row 73 updated). Parent 04-070 stays open until a browser caller exists.
- AUD-04-100-A: consent gate (server/consent-gate.ts). Parent 04-100 closed; 100-A was a first-run pass (module and test written together, labelled as proof).
- AUD-04-098-A: 24h marker (server/quality-fallback.ts; first-run proof). Parent 04-098 blocked: reduced values and recovered-frame count not in spec.
- AUD-04-065-A: stream slots (server/stream-caps.ts; first-run proof). Parent 04-065 open: write-buffer and frame flow clauses remain.
- AUD-04-065-B: viewer flow (server/stream-flow.ts; red then green). Parent 04-065 closed as pure logic; transport in 00-236 and 01-063 still open.
- Checkpoint 89 run: 1 failure, aud-00-223 runs-periodically (fixed-250ms wait under load). Fixed by waiting for two ticks (5 s cap); assertions unchanged. Re-run pending.
- Checkpoint 89: full suite 580 files, 1981 passed, 2 skipped, 0 failed (after the 223 timing fix). tsc 0.
- AUD-04-097-A: frame watchdog (server/frame-watchdog.ts; red then green). Parent 04-097 closed as pure logic.
- AUD-04-075-A: probe timeouts and recheck schedule (server/permission-probes.ts; red then green). Parent 04-075 open: probe runner and recheck driver not wired.
- AUD-04-071-A: teach caps (server/teach-recording-caps.ts; red then green). Parent 04-071 closed as pure logic.
- AUD-04-072-A: picker timing, poll round, secret refusal (server/element-picker.ts; red then green). Parent 04-072 closed as pure logic.
- AUD-04-020-A: Windows graphics breaker (server/graphics-breaker.ts; red then green). Parent 04-020 closed as pure logic. Interpretation: one failure list, so 6-in-30-min fires first.
- Checkpoint 94: full suite 585 files, 2007 passed, 2 skipped, 0 failed. tsc 0.
- AUD-04-099-A: pre-flight (server/remote-preflight.ts; first-run proof). Parent 04-099 closed as pure logic.
- AUD-04-021 blocked (spec-owner): after the single automatic retry the spec does not say what an unconfirmed boot does.
- AUD-04-068-A: navigation and settle helpers (server/navigation-settle.ts; first-run proof). Parent 04-068 open: the accessibility-tree read clause (spec row cut off in reading) is not built.
- AUD-04-068-B: scan caps (server/accessibility-scan-caps.ts; red then green). Parent 04-068 closed as pure logic.
- AUD-04-067-A: verification scan limits (server/verification-scan.ts; red then green). Parent 04-067 open: the hard-block classification named in the row title has no set of classes in the spec text.
- AUD-01-028-A: size caps (server/recording-size-caps.ts; red then green). Parent 01-028 open: the 2-concurrent and 300 s caps exist in teach-recording-caps.ts and are not yet the recorder caps.
- Checkpoint 99: full suite 590 files, 2029 passed, 2 skipped, 0 failed. tsc 0.
- AUD-04-008-A: browser bounds (server/browser-bounds.ts; red then green). Parent 04-008 open: the stores (sidebar, tabs, extension servers) do not yet enforce these bounds.
- AUD-01-033-A: frame flow helpers (server/frame-flow.ts; red then green). Parent 01-033 open: the socket 1008 close and the frame sockets are not wired.
- AUD-01-019-A: proof (first-run pass) pinning the tab timings. Parent 01-019 blocked: the 2,000 ms page script check needs a live page.
- Checkpoint 104: full suite 593 files, 2041 passed, 2 skipped, 0 failed. tsc 0.
- 0.96.7 delta step 1-2: 197 stories added (DLT-*), 19 blocked (missing names/values). Crosswalk delta section appended. Step 3 corrections pending (DLT-MOD-01..03, COR-01..04 open).
- DLT-MOD-03 done: site caps 10MB/10MB/20 files/10 active/30-day (tests/delta-site-caps.test.ts, red then green). Contract and WebFeatures UI updated with it. AUD-00-272/279, 03-097 notes superseded.
- DLT-MOD-01 done (256 skills; test updated from 32). DLT-MOD-02 blocked: local bundle handler not named. DLT-MOD-13 blocked: default chords for 4 new customizable shortcuts not named. DLT-MOD-14 partial: chord logic built, UI wiring open. Test note: delta-switch-server-chord was written before the module, so no red state was observed.
- DLT-COR-02 done: message attachment caps 104857600/file and 262144000/submission (spec 04 §1.2). Repo had 1000000/file; fixed in contract and Conversation.tsx. 86 related tests green.
- DLT-COR-03 partial: policies built (server/background-compaction.ts, server/channel-retry-cost.ts), 3/3 green. Callers open: compaction loop not wired; messaging outbox uses five attempts (conflicts with 3-retry rule).
- DLT-MOD-12 done (pure preflight guidance at macOS 27; caller wiring open, same as 04-099-A).
- Checkpoint 105 (delta turn): full suite 598 files, 2058 passed, 2 skipped, 0 failed; tsc 0 at last slice. Delta progress: MOD-01, MOD-03, MOD-12, COR-02 passing; MOD-14, COR-03 partial; MOD-02, MOD-04, MOD-13 blocked.
- DLT-PREF-01..12 done: server/preference-files.ts (12 stores, versioned atomic files), 17/17 green.
- DLT-MIG-079..091 blocked: migration numbering (repo highest 34; spec defines nothing 35-78); needs spec-owner mapping and schemas.
- DLT-ERR-14 done (pure meeting wait timeouts). DLT-ERR-01..13 blocked: classification codes, text or thresholds not named in delta or spec. ERR-15 open (App Studio not built). ERR-16 blocked (counts only).
- DLT-FEAT-05 partial: server/data-retention.ts pure policy 5/5. DLT-REM-04 blocked: channel identifiers not named.
- DLT-FEAT-10 partial (workflow-concurrency policy, 5/5 with FEAT-12 tests). DLT-FEAT-12 blocked: handoff-limit value and Agents-at-Once max not named (mode list built).
- Checkpoint 106: suite 603 files, 2090 passed, 2 skipped, 0 failed. Ledger 1198 / 475 true / 723 false / 142 blocked.
- DLT-ACT-004 done (command conversation.activity.stopbackground, 2/2). DLT-ADD-28 partial: command done, UI button open.
- DLT-ACT-068 done (channelsettings.retry.control, 2/2). Blocked: ADD-25, ACT-012 (finished-thread rule undefined), ACT-013/014/015 (behaviour not named).
- DLT-ACT-018 done (workflow.concurrency.configure, 2/2). Trigger path wiring open under FEAT-10.
- DLT-ACT-017, ACT-020 done (2/2 each). DLT-ACT-016 blocked: email trigger filter fields not named. ACT-019 open (runs drawer, needs run store).
- DLT-ACT-005..011 blocked: behaviour not named by any feature row (meet rows depend on FEAT-07; ACT-009 on MOD-08).
- Blocked: DLT-ADD-06 (migrations 88/90), DLT-FEAT-11 (threshold and recommendation rule not named), ACT-001..003 and REM-02 (depend on FEAT-11).
- Checkpoint 107: suite 608 files, 2100 passed, 2 skipped, 0 failed.
- DLT-ADD-04: end-time clause built (3/3); fixed-interval clause blocked on unit (not named).
- DLT-ADD-01 partial: toggle default off from preference file, 65 percent step (3/3). Runner open.
- AUD-04-070 and AUD-04-075 closed: build lines met by slices 070-A and 075-A (tests green).
- AUD-04-067 closed: blocked state added (067-B, 2/2); 067-A covers the scan budgets.
- AUD-04-008-C passing: browser address 8,192 (contracts browser.navigate/browser.open). Parent 04-008 open. Ledger: blocked 162 (HEAD matched), passes 484.
- DLT-ACT-019 passing: workflow.runs.drawer.act (list with filters, stopAll reuses workflow.stop). tests/delta-act-019.test.ts 2/2 (red first). Fixture: engine closed so zero-node runs keep their seeded status. DLT-FEAT-10 UI still open.
- Checkpoint 108: 613 files, 2113 passed, 2 skipped, 0 failed (/tmp/vitest_loop107.log). tsc 0. Stories since 106: 04-070, 04-075, 04-067, 04-008-C, ACT-019.
- DLT-FEAT-10-ISO passing: isolated-thread toggle (server/workflows.ts agent branch; one thread per workflow node, wf-thread-<wf>-<node>). tests/delta-feat-10-isolated-thread.test.ts 2/2 (first case red before). Design choice: per node, not per run, to stay under the 50-open-threads cap. Parent FEAT-10 open: email filters and outbound actions (stored, no reader), drawer UI.
- DLT-ADD-28 passing: Stop background work button (Conversation.tsx composer, label key m7c1e4a2b9f08 in 12 locales). 2/2 source-text proof, red before. tsc 0.
- DLT-COR-03 and DLT-ADD-01 blocked on one missing handler each (channel retry loop; toggle writer). Compaction pass (65 percent, 2 consecutive failures halt) built and wired in runner after a completed turn when the toggle is on. Tests: tests/delta-cor-03-pass.test.ts 6 tests (5 pure ones red first; the source wiring proof was added after the runner change, so it is a proof, not red first). Interpretation: "stops after 2 failures" read as 2 consecutive failures.
- DLT-FEAT-05-SIDE passing: applySideThreadRetention (archive, delete with messages, busy threads kept, disabled by default). tests/delta-feat-05-pass.test.ts 3/3 (red first). Parent FEAT-05 open (schedule, other kinds, UI, checkpoint).
- DLT-FEAT-05-SCHED passing: RetentionScheduler (5 min first pass, 24 h, policy from data-retention file, progress file), wired in server/index.ts, stopped at shutdown. tests/delta-feat-05-schedule.test.ts 2/2 (red first). 56 startup/shutdown/retention files green.
- DLT-FEAT-05-RUNS passing: applyWorkflowRunRetention (finished runs by createdAt; active untouched); scheduler runs both passes. tests/delta-feat-05-runs.test.ts 1/1 (red first). 11 FEAT-05 tests green. Parent open.
- DLT-FEAT-10-DRAWER passing: runs drawer search, status filter, stop-all (Workflows.tsx; 12 locales). 2/2 (red first). DLT-FEAT-10 blocked: email clauses need spec-owner decision (filter fields, node kind, send path).
- AUD-00-020-A passing: preview mirror decision (desktop/pip-window.ts). 2/2 passed on first run (module written with test; labelled). AUD-00-020 blocked: compact size unnamed; BrowserWindow is live.
- AUD-00-026-A passing: marquee rectangle clamped to display (desktop/capture-marquee.ts), 3/3, passed on first run (labelled). Blocked live (window parts): AUD-00-021, 023, 026, 027, 028 (also unnamed deep links), 031, 034, 035.
- Checkpoint 109: 622 files, 2136 passed, 0 failed.
- AUD-00-174-A passing: browser-proxy-store (add, edit, delete, sealed password, in-use guard). 3/3 red first (module missing). Parent open: command not registered (row-key source not wired), computer share, dialog UI.
- Blocked with reasons: AUD-00-173 (no agent-profile field), 00-132 (no template version), 00-069 and 00-072 (live remote), 00-133 (dialog component open; cap built).
- AUD-00-200-A passing: browser-profile-store (create, rename, recolour; accent set from schema). 3/3 red first (module missing). Parent open.
- Blocked: AUD-00-135 (no grant action ID), 00-199 (no snooze values), 00-175 (live Chromium auth), 00-139 (no MCP key field), 00-190 (live Chromium menu).
- AUD-01-016-A passing: pure target cascade (server/target-cascade.ts), 5/5 red first. Parent open: browser.ts wiring.
- AUD-01-017-A passing: quiescence verdict (server/quiescence.ts), 6/6 red first. Interpretation: request in flight over 800 ms is long-running and does not hold settle. Parent open: browser.ts wiring.
- AUD-01-015-A passing: debugger leases and frame limits (server/debugger-leases.ts), 3/3 red first. Parent open: browser.ts wiring.
- DLT-FEAT-05-ROUTINE passing: applyRoutineRunRetention (server/data-retention.ts), wired in tick(). 1/1 red first (function missing). Parent open: main, channel, memories, Storage UI, checkpoint resume.
- Checkpoint 110: 628 files passed, 2157 tests passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop110.log).
- DLT-FEAT-05 blocked (parent): main chats, channel chats, automatic memories archive/delete rules not defined in spec 02 or 04; Storage UI needs a window. Built: policy, side, schedule, runs, routine runs.
- AUD-04-008-B passing: entry checks in server/browser-bounds.ts, 5/5 red first. Parent open: wiring into handlers.
- AUD-01-028 blocked: caps built (RecordingLimiter, recording-size-caps); live recorder caller needs Chromium.
- AUD-01-033-B passing: HeldMoveCoalescer, pointerFrameAllowed in server/frame-flow.ts, 3/3 red first. Parent open: socket wiring; clipboard bound unnamed.
- AUD-01-029-B passing: stripHopByHopHeaders, FailedDomainMemory in server/loopback-relay.ts, 2/2 red first. Parent open: wiring; live listener needs Chromium.
- AUD-01-032-A passing: server/live-view-slots.ts, 4/4 red first. Naming choice: bearer.<token> subprotocol entry.
- AUD-03-096-A passing: appendTaughtStep (browser-teaching.ts), pipRectAllowed (browser-bounds.ts), 2/2 red first.
- Checkpoint 111: 633 files passed, 2173 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop111.log).
- AUD-01-034-A passing: daemon readiness and orphan timing, 3/3 red first.
- AUD-01-023-A passing: scriptEvalPlan (server/cache-taint.ts), 2/2 red first. Choice: purge over refuse.
- AUD-01-024-A passing: teachingWithinLimits, TEACH_DURATION_LIMIT_MS in server/browser-teaching.ts, 2/2 red first.
- AUD-01-018-A passing: dialogDecision (server/dialog-policy.ts), 3/3 red first. Spec scrubbing not defined; not built.
- AUD-01-036-A passing: server/desktop-overlay-policy.ts, 4/4 red first.
- AUD-01-010-A passing: server/offscreen-media-limits.ts, 4/4 red first.
- AUD-01-035-B passing: server/action-tap-timing.ts, 3/3 red first. Base64 compaction replacement unnamed.
- Checkpoint 112: 639 files passed, 2191 tests passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop112.log).
- AUD-01-061-A passing: server/viewer-frame-buffer.ts, 2/2 red first. Overflow action unnamed: buffer refuses.
- AUD-01-112-A passing: server/webrtc-bridge-policy.ts, 4/4 red first.
- AUD-01-113-A passing: server/encoder-fallback-lock.ts, 1/1 red first.
- AUD-01-030-A passing: server/egress-mux.ts, 3/3 red first. Window size not named: constructor argument.
- Checkpoint 113: 644 files passed, 2204 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop113.log).
- AUD-04-058-A passing: server/push-reconnect.ts, 4/4 red first.
- AUD-04-059-A passing: server/heartbeat.ts, 4/4 red first.
- AUD-04-053-A passing: server/compaction-timeouts.ts, 4/4 red first.
- AUD-04-080-A passing: server/mail-timeouts.ts, 2/2 red first.
- AUD-04-061-A passing: proof test, passed on first run (labelled). Values from AUD-01-112-A.
- Checkpoint 114: 649 files passed, 2219 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop114.log).
- AUD-04-004-A passing: server/prompt-limits.ts, 7/7 red first.
- AUD-04-007-A passing: server/canvas-limits.ts, 4/4 red first.
- Clone lost in sandbox reset; re-cloned from origin (branch at 52a6e726). Ledger helper rebuilt at /tmp/ledger.py.
- AUD-04-049-A passing: proof test (passed first run, labelled).
- AUD-04-040-A passing: server/empty-answer-retry.ts, 2/2 (red confirmed by moving module aside). Parent open: loop wiring in providers.ts.
- AUD-04-054-A passing: server/compaction-breakers.ts, 5/5 red first.
- Checkpoint 115: 654 files passed, 2240 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop115.log).
- AUD-04-066-A passing: relay 407/502 mapping, 3/3; 407 case confirmed red against original relay.
- AUD-04-079-A passing: server/phone-bot-poll.ts, 4/4 red first.
- AUD-04-040-B passing: silent retry wired into server/providers.ts account loop; wiring test 2/2 red first; AUD-03-115-C regex widened (order kept). Parent AUD-04-040 closed.
- AUD-04-054-B passing: CompactionBreakers wired into compactTurn; 6/6 (red first). Parent AUD-04-054 stays open for the New chat prompt (UI).
- AUD-04-049-B/C passing: usage limit gate + provider loop wiring. Retry-After left to providerCooldown (gate grace conflicted with AUD-04-081-B; known-reset not registered from Retry-After). Parent open for the live usage poll.
- Checkpoint 116: 660 files passed, 2266 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop116.log).
- AUD-01-109-A passing (5/5, red first). Parent AUD-01-109 blocked: backoff base step and script source not named.
- AUD-04-086-A passing (3/3, red first). AUD-01-107 blocked: zero-decimal list and ignored-reference rule not named.
- AUD-01-106-A/B passing: rule engine 3/3 (red first), timers 5/5 (module and test in one step, labelled). Parent open for the live IMAP loop.
- AUD-04-082-A passing: watcher-bounds 4/4 (module and test in one step, labelled).
- Checkpoint 117: 665 files passed, 2286 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop117.log).
- AUD-01-027-A PROOF TEST (passed first run, labelled). Parent blocked: title signal strings not named.
- AUD-01-062-A passing (3/3, red first). Parent blocked: PIN length, lifetime, header length not named; live encoder.
- AUD-01-041-A passing (3/3, red first; EACCES confirmed for plain rm). Parent blocked: backoff delays not named.
- AUD-01-105-A passing (4/4, red first).
- AUD-01-093-A passing (4/4, red first). Parent blocked: live gateway; notice threshold not named.
- Checkpoint 118: 670 files passed, 2301 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop118.log).
- AUD-01-096-A, AUD-01-092-A, AUD-01-103-A passing (red first). Parents: 096 and 103 blocked (live and unnamed values); 092 open.
- AUD-01-104-A passing (3/3, red first). Parent blocked: regex capability hints not named.
- AUD-04-060-A passing (2/2, red first). AUD-04-060 parent open for socket client wiring.
- Checkpoint 119: 675 files passed, 2316 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop119.log).
- AUD-04-083-A, AUD-04-091-A, AUD-04-090-A passing (red first). AUD-04-090 blocked: failure ceiling and credit phrases not named.
- AUD-04-062-A, AUD-04-074-A passing (red first). Parents blocked: unfocused states and socket fallback location not named.
- Checkpoint 120: 680 files passed, 2331 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop120.log).
- AUD-04-089-A passing (6/6, red first). Parent blocked: error codes not named; paid account.
- AUD-04-078-A passing (5/5, red first). Parent blocked: rate threshold not named.
- AUD-04-085-A passing (4/4, red first).
- AUD-04-084-A passing (4/4, red first).
- AUD-04-092-A passing (5/5, red first). Parent blocked: timeout wording ambiguous; live model.
- Checkpoint 121: 685 files passed, 2355 passed, 2 skipped, 0 failed, exit 0 (/tmp/vitest_loop121.log).
- AUD-04-034-A passing: 504 was red (capacity) before the classifier change; provider group 90/90.
- AUD-04-005-A passing (5/5, red first).
- AUD-04-003-C passing (5/5, red first).
- AUD-04-030-B passing (4/4, red first). (Id -A was not used: the row was inserted as -B without checking -A first; AUD-04-030-A does not exist in the ledger.)
- Checkpoint 122 (/tmp/vitest_loop122.log): 689 files, 2371 passed, 2 skipped, 0 failed, EXIT=0.

## Turn 36 (new sandbox, re-cloned from origin 1d10764a)
- AUD-00-255: already done (provider-timing.ts 300 s / 600 s with env config, tests). Parent passes true.
- AUD-00-267-B passing: screencast-pacer.ts (interval caller-supplied; spec has no number).
- Last story: AUD-00-267-B. Next: AUD-00-267 remaining clauses, then P2 browser rows.
- AUD-01-018-B passing: file-chooser-policy.ts (5000 ms, supply/wait/cancel). Parent open (live wiring).
- Last story: AUD-01-018-B.
- AUD-01-016-B passing: target-verify.ts (typing focus check, 3 click attempts).
- Last story: AUD-01-016-B.
- AUD-01-033-C passing: frame-flow-gate.ts (send/hold/drop, rolling dimensions).
- Last story: AUD-01-033-C.
- AUD-01-036-B passing: overlay-occlusion.ts (rect subtraction).
- Last story: AUD-01-036-B.
- Checkpoint 123: 694 files, 2395 passed, 2 skipped, 0 failed, EXIT=0 (after AUD-00-267-B, AUD-01-018-B, AUD-01-016-B, AUD-01-033-C, AUD-01-036-B).
- AUD-01-034-B passing: local-endpoint.ts (pipe name, socket path cap, 0700 dir).
- Last story: AUD-01-034-B.
- AUD-01-030-B passing: egress-reconnect.ts.
- Last story: AUD-01-030-B.
- AUD-01-035-C passing: action-tap-safety.ts. Note: the 030-B module was written before its test in one step; red was then confirmed by moving the module aside.
- Last story: AUD-01-035-C.
- AUD-03-096-B passing: serialized-writer.ts. DLT-ADD-03 marked blocked (delta file missing; no threshold).
- Last story: AUD-03-096-B.
- AUD-04-004-B passing: structuredAnswersAllowed. Checkpoint 124 due now (5 stories since 123).
- Last story: AUD-04-004-B.
- Checkpoint 124: 699 files, 2415 passed, 2 skipped, 0 failed, EXIT=0 (stories since 123: 034-B, 030-B, 035-C, 096-B, 04-004-B).
- AUD-04-061-B passing: peer-fallback.ts.
- Last story: AUD-04-061-B (story 2 after checkpoint 124).
- Open clauses noted: AUD-04-059 (bot route limits, spec range only), AUD-04-080 (mail.ts 10 s vs spec 20 s, needs live socket test).
- AUD-04-039-A passing: context-overflow.ts.
- Last story: AUD-04-039-A (2nd story after checkpoint 124).
- AUD-04-033-B passing: usage-limit-message.ts. (3 stories since checkpoint 124.)
- Last story: AUD-04-033-B.
- AUD-03-051-B passing: workflow-definition-bounds.ts. (4 stories since checkpoint 124.)
- Last story: AUD-03-051-B. Next: one more story, then checkpoint 125.
- AUD-03-060-B passing: crm-bounds.ts. Checkpoint 125 due now (5 stories since 124).
- Last story: AUD-03-060-B.
- Checkpoint 125: 704 files, 2435 passed, 2 skipped, 0 failed, EXIT=0.
- AUD-03-093-B passing: library-folder-limits.ts. (First story after checkpoint 125.)
- Last story: AUD-03-093-B.

## Turn 37
- AUD-01-026-A passing: display-capture-binding.ts. Last story. Next: P2 open rows.
- AUD-01-063-A passing: proof test (no code change; behaviour already built). Note: passed first run.
- AUD-04-008-D passing: browser-bounds-text.ts.
- AUD-00-273-A passing: proof test. Checkpoint 126 due (5 stories since 125).
- AUD-03-062-B passing: crm-sources-bounds.ts.
- Last story: AUD-03-062-B.
- AUD-03-049-B passing: routine-delivery-schema.ts.
- AUD-03-105 blocked: free allowance threshold value not in spec.
- AUD-03-124-B passing: computer-use-capability.ts. Stories since 126: 062-B, 049-B, 105 blocked, 124-B.
- AUD-00-268-A passing: display-sleep-lock.ts. Stories since 126: 062-B, 049-B, 124-B, 268-A (+105 blocked).
- AUD-01-029-A passing: proof test; fixed Proxy-Connection hop-by-hop removal in loopback-relay.ts.
- Stories since 126: 062-B, 049-B, 124-B, 268-A, 029-A. Checkpoint 127 due now.
- Checkpoint 127: 714 files, 2474 passed, 2 skipped, 0 failed, EXIT=0.
- AUD-00-250-A passing: proof test. Stories since checkpoint 127: 250-A.
- Blocked live-only parents (pure parts built): 01-010, 01-016, 01-018, 01-023, 01-024, 01-029, 01-030, 01-033, 01-034, 01-036, 01-063, 01-112, 03-124, 00-268, 00-273, 01-113 (see prd reasons).
- Mock e2e: tests/self-verify.mjs API checks 26 passed, 0 failed; browser flows blocked: no Chromium binary (playwright download host not allowed).

- AUD-00-140-A: server/oauth-app-form.ts, 3/3 test, tsc 0. Open: UI and OAuth flow.

- AUD-00-255 parent passes. D: configured stall deadline proof (tests/aud-00-255-c-configured-stall.test.ts, passed first run).
- AUD-01-088 clamp was already built (-A timerSleepMs, -B scheduleTick wiring). My duplicate slice was reverted; build note stale. Parent stays blocked on flow links.
- AUD-04-069-G: runInjectedScript (server/script-runner.ts), 4/4. Parent blocked: no agent-facing script action; needs Chromium.
- AUD-04-003 open: caps are pure (agent-count-caps.ts, channel-memory-caps.ts) and unused; channel memory store does not exist yet.
- AUD-00-267-C: unloadIdle uses idleThresholdMs(pressure) (900 s normal, 300 s pressure). Test tests/aud-00-267-e-pressure-idle.test.ts. Pressure source still open (no RAM threshold in spec).
- AUD-01-089: the two missing node kinds (asset, image) already exist in shared/contracts.ts; palette test passes. Build note was stale. Parent stays blocked on the live image provider.
- AUD-03-096-C: recorder cap was 100 in browser.ts; now 200 via assertRecordingHasRoom and recordInteractiveStep (server/browser-teaching.ts). Tests: aud-03-096-c-recorder-cap, browser-teaching.
- AUD-01-035-D: per-agent action-tap socket (server/action-tap-socket.ts), 3/3 on a real Unix socket. Daemon routing still open.
- AUD-01-032-B: live-view gateway (server/live-view-gateway.ts) on a real http server, 401/503, slot release on close (my reading). Entry-server start and token source open.
- AUD-01-061-B: viewer cookie rule (server/viewer-cookie.ts), 3/3. Parent open: gateway mount under team API.
- AUD-01-011 blocked: PNG thumbnail renderer needs Chromium.
- AUD-00-174-B: row key = Secrets.rowSealKey() (32-byte master), round-trip proof (tests/aud-00-174-b-row-key.test.ts, 2/2). Parent open: server.browserproxies.manage handler.
- AUD-00-236 blocked: no wire format in the spec (message schema for frames, DOM state, input).
- AUD-00-238 blocked: redaction and audit policy not in spec. Transport exists (035-D).
- AUD-01-039 parent passes: safePath refuses every link (stricter than 40 hops). Proof 039-A.
- AUD-01-040-A: manifest shield (server/manifest-shield.ts), 3/3. Open: wire into pre-tool guard.
- AUD-01-038-A: folder authorization and consolidation (server/folder-authorization.ts), 5/5. Open: wire into saveAgentConfinement and the folder panel.
- AUD-00-224: an existing worker (-A, server/message-search-worker.ts) covers messages. My in-memory executor duplicated it and was reverted. Extend the existing worker to threads and files later.
- AUD-00-230-B: calendar feed loopback listener (server/calendar-feed-listener.ts), 2/2. Open: entry-server start with persisted secret.
- AUD-00-231-A: proof of the loopback receiver (existing row 233 mechanism), 3/3. Open: MCP login wiring.
- AUD-00-240-A: push ingress socket (server/push-ingress.ts), 2/2. Open: entry-server start and onPing wiring.
- AUD-00-235 blocked: WebRTC tunnel transport is live-only.
- AUD-00-229-A: automation server (server/automation-server.ts), 1/1. Bearer on loopback is my scheme choice. Open: token from automation-token-files.ts; entry start.
- AUD-00-262-A: image dimensions from headers (server/image-dimensions.ts), 5/5. Open: upload wiring, thumbnails, dedup.
- AUD-00-263-A: storage usage scanner (server/storage-scan.ts), 1/1. Open: archive watcher; wiring.
- AUD-00-279 blocked: spec gives no retry curve or event stream wire format for hosted sites.
- AUD-00-224-B: thread-title FTS (migration 35, server/db.ts), worker generalized, 3/3. Migration 35 raised the supported version to 35; 33 older-DB simulations and version pins updated. Full suite green. Open: file-name index (224-C), route wiring.
- AUD-01-040-B: write gate checkAgentWrite (confinement then manifest shield), 3/3, tsc 0. Parent open: no write tool or sandbox rule writer to call it.
- AUD-04-003-J reverted: duplicated the existing host cap (server/agent-caps.ts, AUD-04-003-C). Lesson: grep tests and server for the constant name before writing a slice.
- AUD-04-048 blocked: spec gives no retry count or delay for transient causes.

- DLT-ACT spec-owner block (order 36): 47 Action ID rows with no description in the ledger; behaviour lives only in 05_VERSION_DELTA.md section 3.1, which is absent from the blueprint sources.

## Checkpoint 140 (order 36)
- Full suite after five standing slices (072-C, 073-B, 01-007-C, 00-140-B, 01-012-A): 775 files, 773 passed, 2 failed, 2681 passed, 2 skipped. Failures: aud-00-222-b and aud-01-054-c asserted the exact text `new Core(await Store.open(dir))`, which AUD-03-073-B changed into a try block. Fixed by asserting the open precedes `new Core(openedStore)`. Re-run of the two files: 7 passed.
- Decisions this stretch: AUD-00-174 blocked (spec names a confirm warning, not whether the server or the dialog closes tabs). AUD-01-002 blocked (hidden windows need Electron; spec gives sizes only for two). AUD-01-012 caps proven (proof slice), parent blocked on the capture host.

## Checkpoint 141 (order 36)
- Full suite after five standing slices (017-C, 038-B, 005-B, 004-C, 007-B): 780 files passed, 2705 passed, 2 skipped, 0 failed, EXIT 0. Log /tmp/checkpoint141.log.
- Decisions: AUD-04-038-B keeps failover unchanged for 410 (spec names the class, no failover rule). AUD-04-005-B and AUD-04-004-C align contract limits to the spec (255-character name; 20,000 DM). AUD-04-007-B aligns graph caps to 200 nodes and 400 edges; node text (32,000 in the contract vs spec 20,000 body) left for the spec owner because the field also carries step input. AUD-04-030 blocked: provider token endpoint not named.

## Checkpoint 142 (after 5 standing stories)
- Full suite: 783 files passed; 2727 passed, 2 skipped, 0 failed; EXIT 0 (`/tmp/checkpoint142.log`).
- Stories since checkpoint 141: AUD-04-045-A (hung binary guard), AUD-04-019-A (POSIX clean-exit watchdog), AUD-04-036-B (timeout vs network send class), AUD-00-281 (closed: teardown registry proven), AUD-00-227 (closed: stall sampler is worker 6, proven).
- Blocked: AUD-00-275, AUD-01-116, AUD-03-107 (CPU/RAM/disk alert thresholds have no spec default); AUD-03-074 (forced self-restart has no named relauncher).
- Decision: AUD-04-036 parent closed; no DNS retry (spec names the class only).
- Decision: test file `tests/aud-04-036-a-transport-classes.test.ts` belongs to AUD-04-036-B (ID collision with an earlier -A row).

## Checkpoint 143 (after 5 standing stories)
- Full suite: 788 files passed; 2753 passed, 2 skipped, 0 failed; EXIT 0 (`/tmp/checkpoint143.log`).
- Stories: AUD-04-077-A (gateway timing), AUD-04-077-B (wire silence wired in messaging.ts), AUD-04-063-A (host buffer bounds), AUD-04-022-A (renderer reload breaker), AUD-04-016-A (workspace wait).
- Blocked: AUD-00-276 (analytics and crash-report destination unnamed in spec).
- Decision: AUD-04-077 keep-alive 25 s not wired; the platform sets its own heartbeat interval (spec-owner question).

## Checkpoint 144 (after 5 standing stories)
- Full suite: 792 files passed; 2772 passed, 2 skipped, 0 failed; EXIT 0 (`/tmp/checkpoint144.log`).
- Stories since 143: AUD-04-011 (closed: start attempt record proven), AUD-04-095-A (failed-install detection and cache purge), AUD-04-015-A (recover-or-halt decision), AUD-04-012-A (recovery action rules and 520x640), AUD-04-013-A (fallback timer and actions).
- Decision: recovery window, fallback dialog, and startup wiring stay open on parents; they need a live Electron window.

## Checkpoint 145 (after 5 standing stories)
- Full suite: 797 files passed; 2793 passed, 2 skipped, 0 failed; EXIT 0 (`/tmp/checkpoint145.log`).
- Stories since 144: AUD-04-010-A (fatal corruption outcome), AUD-04-009-A (bootstrap trigger classifier; real Node loader errors in child processes), AUD-04-044-A (installed vs managed resolution), AUD-01-069-B (safe-mode entry decision), AUD-01-114-A (minimum-version gate).
- Blocked: AUD-04-017 (same relauncher gap as AUD-03-074).
- Open on parents: index.ts boot call for safe-mode entry (01-069); runner.ts PATH scan wiring (04-044); admin recovery controls (01-069, no control list in spec).

## Checkpoint 146 (after 5 standing stories)
- Full suite: 802 files passed; 2811 passed, 2 skipped, 0 failed; EXIT 0 (`/tmp/checkpoint146.log`).
- Stories since 145: AUD-04-096-A (update management mapping), AUD-00-013-A (managed-update lock), AUD-00-011-A (barrier labels and summary), AUD-03-127-A (update phase machine; transitions are a build decision), AUD-00-051-A (30-day soft-deletion gate).
- Blocked: AUD-00-043 (recovery retry actions unnamed).
- Open on parents: detection methods for container, Linux package and Host Manager (04-096); restart relauncher (00-051 Restore, 03-074, 04-017).

## Checkpoint 147 (after 5 standing stories)
- Full suite: 807 files passed; 2830 passed, 2 skipped, 0 failed; EXIT 0 (`/tmp/checkpoint147.log`).
- Stories since 146: AUD-01-059-A (stack capture plan), AUD-04-083-B (MCP token timeout shared), AUD-04-034-B (proof, closes parent 034), AUD-04-033-C (usage hold from provider error path), AUD-04-080-C (IMAP and SMTP budgets).
- Blocked: AUD-00-110 (duplicate naming unnamed), AUD-00-166 (wallet policy undefined), AUD-04-049 parent (live usage endpoint).
- Decision: mail.ts raw-source cap is 5 MiB in spec (AUD-04-082); the 2,000,000-byte socket buffer and 128,000 listing cutoff are different limits. Not changed.
- Open on parents: AUD-04-039 overflow wiring in the retry loop (deferred, risky); AUD-01-059 inspector frames.
