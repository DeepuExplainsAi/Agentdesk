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
| R19-4 | Browser tabs as separate views with their own profile | 4 | in progress | 5e59eab | tests/browser-partition.test.ts 1/1 | — | Separate profiles pass; clean-profile teach replay not done: replay steps run through the tab's own page, so it needs a separate page path with tests |
| R19-5 | Installers for Windows, macOS and Linux | 4 | blocked | 70ded9c | tests/update-restart-guard.test.ts 3/3; tests/release-feed.test.ts 2/2 | — | Windows and macOS installers are a person's job; the Linux AppImage needs release-host access not available here |
| R19-6 | Anonymous analytics, opt-in | 4 | done | 60c8472 | tests/analytics.test.ts and tests/analytics-settings.test.ts 7/7 | artifacts/r19-21/notes/r19-6-onscreen.md (opt-in on screen) | — |
| R20-7 | Visual pass at 100% and 125% | 5 | in progress | 46502ee | scripts/r19-21/updates-buttons-check.mts PASS at 100% and 125% | updates button screenshots seen by eye; Settings sweep 208 controls, 0 failures | A by-eye pass over every section is not finished |
| R20-8a | Session not loaded resumes once | 1 | done | 4f529c8 | tests/r20-8a-session-resume.test.ts 2/2 (POSIX only) | — | — |
| R20-8b | A message during a tool call is kept | 2 | done | d079096 | tests/r20-8b-queue.test.ts 1/1; scripts/r19-21/queue-check.mts PASS | screenshots r20-8b-queued-during-tool.png and r20-8b-both-replies.png seen by eye | — |
| R20-8c | Typed text in a question card survives | 2 | done | 13f82a8 | scripts/r19-21/question-draft-check.mts PASS (red 4a1c3cf) | r20-8c-after-reload.png seen by eye | — |
| R20-8d | A delisted model stays saved | 2 | done | db1b56b | tests/r20-8d-delist-keeps-model.test.ts 1/1 | — | — |
| R20-8e | A long chat opens at the newest message | 2 | done | 45a7af0 | scripts/r19-21/long-chat-check.mts PASS | r20-8e-long-chat-open.png seen by eye | — |
| R20-8f | A failed download names the reason | 1 | done | 5e59eab | tests/download-failure.test.ts 2/2 | — | — |
| R20-8g | A rate limit shows as a turn status | 1 | in progress | 03a5ccd | tests/r20-8g-rate-limit.test.ts 3/3; scripts/r19-21/rate-limit-check.mts FAILS on the turn notice | artifacts/r19-21/screens/r20-8g-rate-limit-status.png (seen by eye) | The 429 sentence shows on screen; the turn notice still says to check provider settings, not to wait |
| R20-8h | An unchanged backup model survives delisting | 2 | done | da7f760 | tests/r20-8h-backup-model.test.ts 1/1 | — | — |
| R20-9 | Click-through on a fresh profile | 2 | in progress | 03a5ccd | scripts/r19-21/click-through.mts: 1405 recorded, 0 error, 0 disabled without reason, 161 no-op | artifacts/r19-21/notes/r20-9-click-through.md | 161 no-op controls are not yet classified one by one; the run does not pass
| R21-10 | One append-only audit log | 3 | done | 8e6a86c | tests/audit-file.test.ts 2/2 and per-writer tests | — | — |
| R21-11 | One permission gate: allow, ask, deny | 3 | done | be101ba | tests/r21-11-permission.test.ts 4/4; scripts/r19-21/permission-check.mts PASS | r21-11-prompt.png and r21-11-after-deny.png seen by eye | — |
| R21-12 | Diagnostics export with redaction and one-turn view | 3 | in progress | b6dc697 | tests/r21-12-diagnostics.test.ts 2/2; tests/r21-12-command.test.ts 1/1; scripts/r19-21/diagnostics-check.mts PASS; scripts/r19-21/diagnostics-turn-check.mts written, not run | r21-12-diagnostics-panel.png seen by eye; one-turn view seen with no turns only | The one-turn list has not been seen with real turn data |
| R21-13 | Secrets in the OS store; one vault line | 3 | done | b5cb4be | tests/r21-13-secure-store.test.ts 2/2; tests/r21-13-no-secret-in-errors.test.ts 3/3; scripts/r19-21/vault-line-check.mts PASS | r21-13-vault-screen.png seen by eye | — |
