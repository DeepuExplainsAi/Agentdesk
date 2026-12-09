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
