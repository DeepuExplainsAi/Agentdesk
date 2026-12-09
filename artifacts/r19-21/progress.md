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
