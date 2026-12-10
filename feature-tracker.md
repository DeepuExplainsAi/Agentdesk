# Feature tracker

Status values: done, in progress, open, coming soon, blocked.
Done needs a passing test and a commit. UI items also need a screenshot seen by eye.

| id | feature | phase | status | commit | test | evidence | reason |
|---|---|---|---|---|---|---|---|
| C1 | Leftover scan on macOS and Windows | 4 | open | ef13f87 | tests/runner-leftover-scan.test.ts (Linux 2 passed, 2 skipped) | artifacts/r19-21/notes/c1-platform-runs.md | macOS and Windows runs have not been executed on this host |
| C2 | Release a held provider lease with one button | 1 | done | 2d656d4 | scripts/r19-21/c2-check.mts PASS | artifacts/r19-21/screens/c2-1-held.png seen by eye | — |
| C3 | A save merges into the stored map | 1 | done | 0249d35 | tests/browser-failed-messages.test.ts | — | — |
| R19-1 | One provider process serves many turns | 1 | done | 5e59eab | scripts/r19-21/r19-1-check.mts PASS | artifacts/r19-21/screens/r19-1-process-running.png seen by eye (its keep-one checkbox predates the layout fix; the keep-one check passes at 125%) | — |
| R19-2 | Provider install, update and remove in the app | 1 | in progress | 1aaa985 | tests/runner-uninstall.test.ts 1/1 | — | Install and remove are built and tested; the full on-screen step is not done |
| R19-3 | Sign-in by device code | 4 | blocked | 70ded9c | none yet | — | A person must sign in once with a real provider account |
| R19-4 | Browser tabs as separate views with their own profile | 4 | in progress | 5e59eab | tests/browser-partition.test.ts 1/1 | — | Separate profiles pass; clean-profile replay (A3) not started |
| R19-5 | Installers for Windows, macOS and Linux | 4 | blocked | 70ded9c | tests/update-restart-guard.test.ts 3/3; tests/release-feed.test.ts 2/2 | — | Windows and macOS installers are a person's job; the Linux AppImage needs release-host access not available here |
| R19-6 | Anonymous analytics, opt-in | 4 | done | 60c8472 | tests/analytics.test.ts and tests/analytics-settings.test.ts 7/7 | artifacts/r19-21/notes/r19-6-onscreen.md (opt-in on screen) | — |
| R20-7 | Visual pass at 100% and 125% | 5 | in progress | 26ebd5b | scripts/r19-21/settings-sweep.mts at 8e85962: 400 controls, 0 failures, 32 sections opened at 100% and 125%; at 28ea653: 538 controls (below-fold controls now measured), 0 failures, 0 coverage problems; earlier at 2e296b5: 408 controls; scripts/r19-21/layout-probes.mts settings-label-contrast PASS on all 31 pages at 100% and 125% | artifacts/r19-21/notes/settings-sweep.json; General, Memory, Vault screenshots seen by eye | passes stays false by rule; by-eye pass not finished: open A6 lines (memory.md, batch 24c) and Part F items F1 to F6 not checked |
| R20-8a | Session not loaded resumes once | 1 | done | 4f529c8 | tests/r20-8a-session-resume.test.ts 2/2 (POSIX only) | — | — |
| R20-8b | A message during a tool call is kept | 2 | done | d079096 | tests/r20-8b-queue.test.ts 1/1; scripts/r19-21/queue-check.mts PASS | screenshots r20-8b-queued-during-tool.png and r20-8b-both-replies.png seen by eye | — |
| R20-8c | Typed text in a question card survives | 2 | done | 13f82a8 | scripts/r19-21/question-draft-check.mts PASS (red 4a1c3cf) | r20-8c-after-reload.png seen by eye | — |
| R20-8d | A delisted model stays saved | 2 | done | db1b56b | tests/r20-8d-delist-keeps-model.test.ts 1/1 | — | — |
| R20-8e | A long chat opens at the newest message | 2 | done | 45a7af0 | scripts/r19-21/long-chat-check.mts PASS | r20-8e-long-chat-open.png seen by eye | — |
| R20-8f | A failed download names the reason | 1 | done | 5e59eab | tests/download-failure.test.ts 2/2 | — | — |
| R20-8g | A rate limit shows as a turn status | 1 | done | ba1749f | tests/r20-8g-rate-limit.test.ts 3/3; scripts/r19-21/rate-limit-check.mts PASS (red exit 1, green exit 0) | artifacts/r19-21/screens/r20-8g-rate-limit-status.png seen by eye | — |
| R20-8h | An unchanged backup model survives delisting | 2 | done | da7f760 | tests/r20-8h-backup-model.test.ts 1/1 | — | — |
| R20-9 | Click-through on a fresh profile | 2 | done | 8e92bf9 | tests/r20-9-noop-classification.test.ts 2/2; scripts/r19-21/click-through.mts run on 84f1a1f/a8e1ebb: 1405 controls, 1296 acted, 69 already selected, 40 disabled with reason, 0 real no-ops, 0 errors | artifacts/r19-21/notes/r20-9-click-through.json (classes); probe artifacts/r19-21/notes/r20-9-no-op-probe.txt | — |
| R21-10 | One append-only audit log | 3 | done | 8e6a86c | tests/audit-file.test.ts 2/2 and per-writer tests | — | — |
| R21-11 | One permission gate: allow, ask, deny | 3 | done | be101ba | tests/r21-11-permission.test.ts 4/4; scripts/r19-21/permission-check.mts PASS | r21-11-prompt.png and r21-11-after-deny.png seen by eye | — |
| R21-12 | Diagnostics export with redaction and one-turn view | 3 | done | cb68182 | tests/r21-12-zip-roundtrip.test.ts 1/1; tests/r21-12-diagnostics.test.ts 2/2; tests/r21-12-command.test.ts 1/1 | artifacts/r19-21/screens/r21-12-one-turn-real.png seen by eye | — |
| R21-13 | Secrets in the OS store; one vault line | 3 | done | b5cb4be | tests/r21-13-secure-store.test.ts 2/2; tests/r21-13-no-secret-in-errors.test.ts 3/3; scripts/r19-21/vault-line-check.mts PASS | r21-13-vault-screen.png seen by eye | — |

| B24L-C | Retry and edit of the last turn, across restart, at 1440 and 390 | 2 | open | — | — | — | Retry exists for failed assistant messages; editing a sent message is missing; no on-screen proof yet |
| B24L-D | Provider stream break keeps the partial answer; resume does not repeat it | 2 | open | — | — | — | No break path in the demo provider; no resume command |
| B24L-E | Kill during a turn, reopen, interrupted marker and one Continue action | 1 | open | — | — | — | Startup recovery marks running deliveries as errors; no interrupted label, Continue action or kill-and-reopen check |
