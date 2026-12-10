# Memory: current state

Last updated: 2026-12-03 (UTC)
Branch: arena/bd385eda-agentdesk, PR #4, pr_open. Do not merge.

## Batch 24 status (in progress; the last pushed commit is the head of origin/arena/bd385eda-agentdesk, see git log)

Session note: at the start of batch 24 the local clone was at a stale index on 1659170 with 241 phantom changes. Reset with `git reset --mixed origin/arena/bd385eda-agentdesk` (no working-tree content lost; backup patch in /tmp). Head is now origin's 45a9bb3 plus batch 24 commits. The sandbox also lost git-ignored screenshots and node_modules; npm ci was re-run and the sweep regenerated all 64 screenshots.

Done in batch 24:
- A1 part 1 (settings sweep fix): 8a3d189 red, a971391 green. The sweep opened "Providers" by clicking the app-rail button, so the real page was never measured. The sweep now clicks inside the settings nav and counts a section as open only when its nav button is active.
- A1 part 2 (disabled reason hook): 435beeb red, 37a1cfb green. Disabled provider rows now carry the shared `soon-reason` class. The sweep found 12 disabled provider cards with no visible reason hook; the reason was on screen.
- 281bbb0: sweep source test tightened (test-only).
- A1 review: d66ac47 writes artifacts/r19-21/notes/settings-by-eye.md with 32 section lines at 100% and 32 at 125%, each with its screenshot name. Re-run sweep on 37a1cfb: 414 controls, 0 failures, 64 of 64 opened.

A1 is NOT done. The review found about 20 spacing, clipping, alignment, contrast and content defects (listed in the notes file). None is fixed yet. A1 stays open until each fix has a red test, a green commit and a re-captured screenshot seen by eye.

Not started in batch 24: A1 fixes, A2 R19-4 clean-profile replay, Part B (B1 question drafts, B2 limit messages on screen), Part C (C1 retry/edit, C2 mid-answer stream break, C3 crash-safe thread index), Part D gates on the final head.

Open rows carried from batch 23: A2 (settings by eye) is now reviewed at 100% and 125% but defects are unfixed; A3 (R19-4 clean replay) not built.

## Batch 23 status

Part A
- A1 R20-9 classification: DONE. Red 30af580; green 01dadb0, 84f1a1f, a8e1ebb (click-through); evidence 8e92bf9.
  - Fresh run on the A1 head: 1405 controls; 1296 a-works; 69 a-already-selected (All tab, Avatar hue 260 option 0, Avatar shape 1; each already pressed before the press, form markup unchanged); 40 b-disabled-with-reason; 0 b-disabled-no-reason; 0 c-real-noop; 0 errors.
  - Correction to the earlier notes: the "230 no-op" figure is not in any file on disk. The run on disk before A1 had 161 no-op rows (7 controls × 23 surfaces). Cause: a pointer press on a select only opens it, so the 92 select rows never changed a value (the four selects work when another option is chosen; scripts/r19-21/no-op-probe.mts, artifacts/r19-21/notes/r20-9-no-op-probe.txt). The other 69 rows were already-selected controls.
  - Decision: a select is now exercised by choosing a different option; a button already pressed/selected is recorded as already-selected, not no-op. Real no-ops are still counted as no-op.
  - R20-9 `passes` true.
- A2 settings by eye, all 32 sections at 100% and 125%: NOT DONE. Reviewed by eye at 100%: General, Appearance, Notifications, Voice (screens settings-sweep-your-settings-{general,appearance,notifications,voice}-100.png). No problems seen; a small spacing tightness above "Palette files" in Appearance (not fixed). Remaining: 28 sections at 100%, all 32 at 125%. The sweep (below) covers mechanics, not the by-eye review. Sweep edge rule NOT changed.
- A3 R19-4 clean-profile replay: NOT DONE. R19-4 `passes` stays false. Why: a clean replay needs a separate page path. `browser.action` and `browser.navigate` (server/browser.ts runProcedure ~L523–575) resolve the page through the agent's saved context, so a clean run means threading a fresh-context page through them with its own tests. The end-to-end run also needs a reachable public target: the fetch guard blocks local pages, and this sandbox only reaches github.com, npm and pypi. Not started in code.
- A4 R21-12 one-zip round trip: DONE. cb68182 (tests/r21-12-zip-roundtrip.test.ts 1/1). R21-12 `passes` true.
- A5 visual-check secret: DONE. 2b5c2a0 red, 7bb2157 green.

Part B (all DONE, each with a red commit first)
- B4 question drafts per signed-in user; logout clears: e2bb2c7 red, b834550 green. On-screen draft check not rerun on the final head.
- B5 stopped turn cancels permission waits; no grant, no action: ca1c92d red, 571d5db green.
- B6 explicit permission resolution shape in restore and import preview: 3982185 red, a1db257 green.
- B7 persistent timeout cancels its exact request, awaits terminal state, never by key: dca18d9 red, 7dfba6f green. Pool `run()` takes a signal; cancelled queued request is removed; in-flight one ends its own child.
- B8 retire the child after an error event or consumer error; next turn waits for the exit: dc42463 red, 55e68f9 red (revised: the first red passed and was not a reproduction), e7b9c16 green.

Part C
- C1 Thinking section: DONE. 58adcfc red, ff346db green, 3375c19 (CSS tokens, on-screen check race fix).
  - Reasoning deltas (`reasoning_content` or `reasoning`) go to a thinking channel and are stored on the message as `reasoning`; the answer never includes them.
  - Open state is kept per turn in browser storage (`agentdesk.thinkingOpen.<messageId>`); default collapsed. Decision: browser storage, not server state.
  - On-screen check scripts/r19-21/thinking-check.mts: PASS (three runs; one earlier run failed on a reload race in the script, fixed by waiting for the saved state). Screenshot artifacts/r19-21/screens/c1-thinking-open.png seen by eye: section open, reasoning readable, answer readable below.
  - Restart is a page reload in the same browser, not a server restart (the state is client-side).
- C2 quota and rate-limit messages: DONE at unit and locale level. aad825b red, a9dc37a green.
  - One plain sentence with the provider name and next step; no status code, no provider body text. The body is read only for a quota or rate code.
  - Decision: the four authored locales are en, de, es, hi (the other eight carry English text, as with the Settings reason copy).
  - Changed an existing assertion: tests/r20-8g-rate-limit.test.ts no longer expects "HTTP 429" in the message; it checks the reason code. Failover now matches the reason code, not the status text.
  - NOT checked on screen. Covered by tests/c2-limit-message.test.ts 5/5 and reach-catalogs.

Part D
- Gates on 3375c19 (see below).
- Documents: this file, implementation-plan.md, feature-tracker.md updated in the docs commit that follows 3375c19.

## Gates (final head 3375c19)

- `npx vitest run`: 142 files passed; 524 tests passed, 2 skipped; exit 0.
- `npx tsc --noEmit -p .`: exit 0.
- `npm run verify-runner-containment`: exit 0. `PASS runner containment: 11 passed, 0 failed, 2 skipped (skips are for other platforms) (5 files)`.
- `bash scripts/r19-21/init.sh`: exit 0. `PASS basic-check: app renders on a fresh profile`.
- Settings sweep (`scripts/r19-21/settings-sweep.mts`) on 3375c19: 400 controls, 0 failures, 64 of 64 section-scales opened, 0 coverage problems, 0 missing. `PASS settings sweep`.

## Feature list (artifacts/r19-21/feature-list.json)

- 17 of 23 `passes: true`: C2, C3, R19-1, R19-6, R20-8a, R20-8b, R20-8c, R20-8d, R20-8e, R20-8f, R20-8g, R20-8h, R20-9, R21-10, R21-11, R21-12, R21-13.
- Still false: R19-2, R19-3, R19-4, R19-5, R20-7, and the rest of the list. R20-7 stays false by rule.
- Note: the feature list's own IDs C2 and C3 are existing items, not batch 23 Part C (C1, C2).

## Known gaps (not done in batch 23)

- A2: 28 sections at 100% and all 32 at 125% not yet reviewed by eye.
- A3: clean-profile replay not built (see A3 above).
- R19-3 stays Coming soon (needs a person with a real provider account).
- R19-5 Windows and macOS installers: host work, skipped.
- B4 on-screen draft check not rerun on the final head.
- C2 not checked on screen.

## Next steps, in order

1. A2: review the remaining 28 sections at 100% and all 32 at 125%; one line per section plus screenshot name; write to artifacts/r19-21/notes/settings-by-eye.md.
2. A3: a clean browser context for teach replay (server/browser.ts), with its own tests; then the replay run.
3. B4: rerun scripts/r19-21/question-draft-check.mts on the final head.
