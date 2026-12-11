# Implementation plan

## Goal

Make AgentDesk a reliable local app where an owner runs agents safely, sees what they did, and can trust every control on screen.

## Finished product

A single owner runs AgentDesk on one computer. Agents answer in chat, use a provider process that stays up between turns, and ask before any risky tool runs. A message sent while a tool is running is kept and delivered. Saved secrets stay in the OS secure store and never reach chat, a model or an export. The owner can export a diagnostics zip with no prompt text, file contents or keys. Every visible control either works, saves, or shows a one-line reason that it is not available. Installers and sign-in that need a person stay listed as blocked, with the reason.

## Phases, in order

### Phase 1: Runner and provider reliability
Gap closed: provider processes crash, leak, or reuse dead children.
- R19-1: one provider process serves many turns, with backoff restart.
  - Tests: persistent-run test, on-screen process check.
  - Gate: vitest, tsc, containment, init, on-screen check.
- R19-2: install, update and remove a provider runtime in the app.
  - Tests: uninstall test, install checksum test.
  - Gate: vitest, tsc, containment, init.
- R20-8a: a session that is not loaded resumes once, then one honest error.
  - Tests: engine test with a fake provider, two cases.
  - Gate: vitest, tsc, containment, init.
- R20-8f: a failed download names the reason and the next step.
  - Tests: download-failure test.
  - Gate: vitest, tsc, containment, init.
- R20-8g: a rate limit shows as a turn status.
  - Tests: unit test (done, 3/3); on-screen check done (ba1749f, screenshot seen by eye).
  - Gate: vitest, tsc, containment, init, on-screen check.
- C2: release a held provider lease with one button.
  - Tests: on-screen check.
  - Gate: vitest, tsc, containment, init, on-screen check.
- C3: save merges into the stored map.
  - Tests: browser-failed-messages test.
  - Gate: vitest, tsc, containment, init.

Order rule: Phase 1 closes when every non-blocked item has a passing test, a commit, and its gate green.

### Phase 2: Chat and question flow
Gap closed: messages, drafts and long chats lose state or land in the wrong place.
- R20-8b: a message sent during a tool call is queued, delivered after the tool result, stored.
  - Tests: engine queue test; on-screen queue check.
  - Gate: vitest, tsc, containment, init, on-screen check.
- R20-8c: typed text in a question card survives a reload.
  - Tests: on-screen draft check (red then green).
  - Gate: vitest, tsc, containment, init, on-screen check.
- R20-8d: a delisted model stays saved on the agent.
  - Tests: delist test.
  - Gate: vitest, tsc, containment, init.
- R20-8e: a long chat opens at the newest message.
  - Tests: on-screen long-chat check.
  - Gate: vitest, tsc, containment, init, on-screen check.
- R20-8h: an unchanged backup model survives delisting.
  - Tests: backup-model test.
  - Gate: vitest, tsc, containment, init.
- R20-9: click-through on a fresh profile; every visible control pressed and recorded. Status: done (batch 23 A1, 8e92bf9). Real no-ops 0; 69 controls were already selected before the press (classified), and the 92 select rows were never changed by the old press; the click-through now picks another option for a select.
  - Tests: click-audit run with counts.
  - Gate: vitest, tsc, containment, init, click-audit record.

Order rule: Phase 2 starts after Phase 1 closes.

### Phase 3: Safety, audit and secrets
Gap closed: risky tools run without an owner decision, and secrets can leak into logs or exports.
- R21-10: one append-only audit log for file reads, network requests and tool use.
  - Tests: audit tests per writer.
  - Gate: vitest, tsc, containment, init.
- R21-11: one permission gate: allow once, always for the session, deny.
  - Tests: engine permission test; on-screen permission check.
  - Gate: vitest, tsc, containment, init, on-screen check.
- R21-12: diagnostics export with redaction and a one-turn view.
  - Tests: diagnostics and command tests; zip round trip (tests/r21-12-zip-roundtrip.test.ts); on-screen one-turn view with real turn data.
  - Gate: vitest, tsc, containment, init, on-screen check. Done: passes true (batch 23).
- R21-13: secrets in the OS store, one vault line on what is exposed.
  - Tests: secure-store test; secret-in-errors test; on-screen vault check.
  - Gate: vitest, tsc, containment, init, on-screen check.

Order rule: Phase 3 starts after Phase 2 closes.

### Phase 4: Install, release and measurement
Gap closed: installs and releases need host access, and analytics must stay opt-in.
- R19-4: browser tabs as separate views with their own profile. Open: clean-profile teach replay (needs a separate page path through browser.action and browser.navigate).
  - Tests: browser-partition test; clean-profile replay test (open).
  - Gate: vitest, tsc, containment, init.
- R19-6: anonymous analytics, opt-in, one install id.
  - Tests: analytics tests; on-screen opt-in check.
  - Gate: vitest, tsc, containment, init, on-screen check.
- C1: leftover scan on macOS and Windows.
  - Tests: platform runs on each host (open).
  - Gate: vitest on each platform.
- R19-3 and R19-5: blocked; see feature tracker.

Order rule: Phase 4 items that are blocked do not hold up Phase 5.

### Phase 5: Interface quality
Gap closed: density, type and button edges need a by-eye check at 100% and 125%.
- R20-7: visual pass at 100% and 125%.
  - Tests: Updates measure check; Settings sweep (400 controls, 0 failures at 8e85962, both scopes); by-eye review: not done for every section.
  - Gate: vitest, tsc, containment, init, sweep, by-eye record.

## Gates for every phase

- npx vitest run
- npx tsc --noEmit -p .
- npm run verify-runner-containment
- bash scripts/r19-21/init.sh
- The on-screen checks for the phase, with screenshots seen by eye.
- No leftover processes after the run.

Gate counts on the batch 24d head (42f9f16; code unchanged since the sweep on 28ea653):
- npx vitest run: 145 files passed; 528 tests passed, 2 skipped; exit 0.
- npx tsc --noEmit -p .: exit 0.
- npm run verify-runner-containment: exit 0; 11 passed, 0 failed, 2 skipped (5 files).
- bash scripts/r19-21/init.sh: exit 0; basic-check PASS.
- Settings sweep (scripts/r19-21/settings-sweep.mts) on 28ea653: 538 controls (below-fold controls now measured), 0 failures, 0 coverage problems, 0 missing.

Earlier batch 24c counts (bace2a9):
- npx vitest run: 144 files passed; 527 tests passed, 2 skipped; exit 0.
- npx tsc --noEmit -p .: exit 0.
- npm run verify-runner-containment: exit 0; 11 passed, 0 failed, 2 skipped (5 files).
- bash scripts/r19-21/init.sh: exit 0; basic-check PASS.
- Settings sweep (scripts/r19-21/settings-sweep.mts) on 2e296b5: 408 controls, 0 failures, 0 coverage problems, 0 missing.

## Batch 24m (chat turns, closes the 24l open work)

Status at the batch 24m head 0cbdb0d. Test hooks, retry, edit, stream break and interrupted turn are done. Open items are listed in feature-tracker.md (B24L-C remainder and B24M-L1).

- Part 0 (dev-only test hooks in the offline demo provider): done, 0657fd3 (red 5c6e4b8).
- A1 Failed turn Retry replaces the failed answer in place, across restart, no duplicate thread: done, 2ad3b86 (red 1a15b4c).
- A2 Edit the last message and resend; the old turn is marked replaced: done, db8b629 (red a1d4dc5).
- B Stream break keeps the partial answer with one plain line and one Resume; Resume does not repeat text: done, 00291d5 (red 7ed6466). Demo provider only.
- C Kill during a turn, reopen with an interrupted label and one Continue; no message lost: done, 0cbdb0d (red 645ab25). Demo provider only.
- Live providers: a stream break or an interrupted live turn still has no Resume or Continue action (B24M-L1, open).

Gates on 0cbdb0d:
- npx vitest run: 150 files passed; 537 tests passed, 2 skipped (539); exit 0.
- npx tsc --noEmit -p .: exit 0.
- npm run verify-runner-containment: exit 0; 11 passed, 0 failed, 2 skipped (5 files).
- bash scripts/r19-21/init.sh: exit 0; basic-check PASS.
- Settings sweep (scripts/r19-21/settings-sweep.mts): 546 controls, 0 failures, exit 0; notes/settings-sweep.json revision 0cbdb0d.

## Out of scope for now

- Windows and macOS installers and their signing: a person must run these.
- Linux AppImage release: needs release-host access that is not available here.
- Device-code sign-in to a real provider account: needs a person and a real account.
- External password-manager connectors.
- Hosted team servers and paid credits.

## Batch 24l open work (chat turns)

Status at the batch 24l head. Parts A and B closed as passing (contrast at 4.5:1). Parts C to E are open:

- Retry and edit on a turn (1440 and 390, across restart). Open. Retry exists for failed assistant messages. Edit of a sent message is missing. A failing demo fixture and an on-screen proof are needed.
- Provider stream break keeps the partial answer and resumes without repeating text. Open. No break path in the demo provider and no resume command.
- Crash-safe interrupted turn with one Continue action. Open. Startup recovery already marks running deliveries as errors ("Interrupted by server restart"). Missing: an interrupted label, a Continue action, and a kill-and-reopen check.

Gate for this work: vitest, tsc, containment, init, settings sweep, plus the on-screen checks above.


## Batch 24n (CodeRabbit findings, installers, open rows)

- Part 0: five findings fixed, one red and one fix commit each (see memory.md for hashes).
- Part A: A1 workflow green on run 48730971506; A2 stage proof 13,825 files, 0 artifacts images; A3 README line, green run 48731841279.
- Part B: B1 closes B24L-C; B2, B3, B4 done with red and green probes; B5 not reproduced; B6 open.
- Gates on dbe7713: vitest 161 files, 561 passed, 2 skipped, exit 0; tsc 0; containment 11 passed, 0 failed, 2 skipped; init.sh 0; settings sweep 544 controls, 0 failures.
- Open: B6 (B24M-L1). Needs a live-provider continuation contract before it can close.


## Batch 24o (carried B6 and contrast, MCP, analytics)

- Done: items 1, 2, 3, 4, 7, each with red and fix commits and a screen check (see feature-tracker.md 24O rows).
- Green by measurement, no commit: 0B contrast rows (enabled 12.56:1, disabled 5.43:1).
- Open: 0A B6 live continuation contract; 0C installer file names (artifacts blocked); item 5 crash-cut Resume or Close; item 6 network page and polling switch.
- Gates on ccf844d: vitest 165 files, 567 passed, 2 skipped (569), exit 0; tsc 0; containment 11 passed, 0 failed, 2 skipped, exit 0; init.sh 0; settings sweep 544 controls, 0 failures.
