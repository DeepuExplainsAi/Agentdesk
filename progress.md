# Progress log (build loop)

Format: one entry per story: id, result, commit, focused test result, typecheck result.

## Setup
- prd.json created from the audit backlog: 633 stories (9 review, 624 audit rows). P4 (8) and RV-07 are blocked. Counts at creation: passes true 8, passes false 625, blocked 9.
- Planning files: task_plan.md, findings.md, progress.md.
- Base: origin head 9175072.
- RV-05: PASS. Test tests/batch25-e1-exit-status.test.ts: 2 passed on first run (E1 already exits 1 on failure; NOT REPRODUCED absent from E1). tsc in the same commit.
- RV-08: PASS. Test tests/batch25-pending-status-region.test.ts: 3 passed on first run (source guard: always-mounted polite region, snapshot-fed name and count, no focus call).
- RV-09: PASS. Test tests/batch25-question-keys-hint.test.ts: 3 passed after one fix to my own locale count (12 files, not 13; the first run failed on that count, not on product text). Every locale has the up arrow and 1 to 4; English names the first pending question.
- RV-07: BLOCKED (passes false). Guard test tests/batch25-vault-fieldset-guard.test.ts passes (2 tests). The live focus check needs Chromium, which is not installed and cannot be downloaded in this sandbox.
- RV-01, RV-02, RV-03, RV-04, RV-06: PASS (verified, existing tests). Focused run at 9175072: 12 test files passed, exit 0 (batch25-b5-verdict, batch25-audit-apostrophe, batch25-persistent-error-text, batch25-pool-retire-before-successor, batch25-pool-buffered-end, batch25-pool-cleanup-cancel, batch25-pool-exit-cancel, provider-pool, batch25-session-end-clears, batch25-permission-question-text, audit-url-redaction, browser-failed-messages). Code was already correct; no product change was needed.
- Checkpoint after 8 passing stories: full unit suite 194 files, 1 failed (name-hygiene, forbidden word in planning files), 634 passed, 2 skipped, 637 total. Fixed in task_plan.md (incident note). name-hygiene re-run: 1 passed.
- Checkpoint after the name-hygiene fix (14:42 UTC): full unit suite 194 files passed, 635 tests passed, 2 skipped (637 total), exit 0, 136 s. Typecheck exit 0 (last run with RV-07).
- Stopped here for the turn. Next story to take: AUD-00-029 (P1, startup database integrity check window). It needs a desktop window and is probably UNPROVEN here; take the next P1 story whose clause is testable in Node, and do not stub.
- AUD-04-032 slice A: PASS. tests/aud-04-032-retry-after.test.ts 6 passed (red first: missing module; then a fix that requires letters before an HTTP date, because Date.parse accepted '-3'). Decision: maximum wait 300000 ms (5 minutes), jitter 0 to 1000 ms positive. Story split: AUD-04-032-W is slice B.
- AUD-04-032-W (slice B): PASS. Red first: 2 of 4 failed (no retryAfterMs). After: providerFailure takes the Retry-After header for 429 and 503 and sets retryAfterMs; both response sites pass the header. tests/aud-04-032-w-provider-retry.test.ts 4 passed; r20-8g-rate-limit, c2-limit-message, provider-failure-neutral and the slice A test also pass (5 files, 20 tests).
- AUD-04-032: PASS (both slices). The consumer, the cooldown hold, stays open as AUD-04-081.
- AUD-04-003 slice A: PASS. Red first: title 121 accepted (cap was 200), model 160 rejected (cap was 120). After: title 120, model 160 in shared/contracts.ts agentFields. Six related files pass (33 tests). Story stays open for the description and service tier fields, split as AUD-04-003-B (both fields absent from the agent model).
- AUD-04-069 slice A (idle unload): PASS for the idle clause only. Red first: constant not exported. After: 900000 ms. tests/aud-04-idle-tab-timeout.test.ts plus round9-mechanisms.test.ts: 18 passed. Story stays open for the other clauses.
- AUD-04-002 slice A: PASS for the active-invitation cap only. Red first: 101st invitation accepted. After: refused at 100 active. tests/aud-04-002-invite-cap.test.ts (3 tests) and tests/auth.test.ts pass (11 tests together). Story stays open for members, permanent links and sessions.
- Checkpoint after five stories (15:10 UTC): full unit suite 199 files passed, 652 tests passed, 2 skipped (654 total), exit 0, 139 s. Typecheck exit 0 on the last story.
- Stopped at this checkpoint for the turn. Next story: AUD-04-003-B (agent description and service tier fields), or AUD-04-002 (member cap, permanent link cap, session cap). Both are open in prd.json.
- AUD-04-003-B: PASS. Red first: 6 of 9 failed (fields absent). After: 9 passed in tests/aud-04-003-b-agent-fields.test.ts and tests/aud-04-003-agent-caps.test.ts. No SQL migration: agents are documents. Parent AUD-04-003 stays open.
- AUD-04-002 slices B and D: PASS. Red first: member 101st accepted, 11th session kept. After: 14 tests across tests/aud-04-002-b-team-caps.test.ts, tests/aud-04-002-invite-cap.test.ts, tests/auth.test.ts pass. Member cap is enforced at accept (inside the save transaction). Session cap drops the oldest session for that member. Clause 5 (permanent links) is blocked as AUD-04-002-C: the spec names the link but not its model.
