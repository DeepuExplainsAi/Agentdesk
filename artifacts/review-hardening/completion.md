# Review and CI completion receipt

## Scope and remediations

Continued on the existing session branch and draft PR3, with no new branch/PR or merge. The latest instruction supersedes the historical Batch 1 stop. All five module reviews are complete: shared (previous report), server, UI/locales/styles, scripts/tests/config/docs/evidence, desktop/extension. See `ocr-batch1.md` through `ocr-batch5.md`, exact delegated rule payloads and `ocr-completion-manifest.json`.

Two High findings identified during Batches 2–5 were fixed: persisted grant/session revocation was not reloaded for queued channel sends; and the agent workspace-tools dialog fetched a runner-only response instead of its saved policy/review/helper/task data. Detailed `file | line | reason | fix` tables are in the batch reports. No unresolved High/Critical finding remains in this bounded review; this is not a proof of absence or a full native/live-service security certification.

The Windows runtime fix waits for child `close` after drained stdio and awaits each child stdout write. The original runtime integration test and timeout are unchanged. The deterministic regression fails when the parent is mutated back to `exit`; its preserved failure receipt is expected test effectiveness evidence, not a current product failure. All five hosted jobs, including Windows installers, passed on `0a822f002a7bb4f11d479fb518062307b7efd547`; `../ci-audit/windows-head-checks.json` records those exact-head results. The final pushed remediation head receives a fresh independent CI gate: final SHA, URLs and conclusions are posted on PR3 and in the final response only after every job completes successfully. Earlier green CI is never substituted for that gate.

## Fresh local verification

- Full units: **253 tests / 51 files**, passed. Offline depth: **37 contracts**, passed.
- Format and tracked/new-file name hygiene passed. Web/type build and desktop compilation/bundle passed. Existing build advisories were not suppressed.
- Final stable-source browser run: **13 tests, zero retries**, all passed across the six specs below. A separate earlier focused rerun passed both regression tests; it is not counted as two more unique final tests.
- Targeted workspace-tools geometry: **21/21 registered cases**, zero findings. Targeted policy/review click inventory: **2 states, 13 distinct enabled controls**, zero errors. Already-selected no-op controls remain explicitly classified. These targeted results do not erase the historical full-crawl failures or imply a fresh whole-app crawl.
- Opened and visually inspected representative fresh captures: persisted workspace review, phone customer actions inside the horizontal table scroller, and tablet work-step/quiet/reported-limit display. Browser tests assert visible results, drafts/errors, keyboard cancellation and persistence, not just network responses or counts.
- Final browser interactions: actual owner/agent onboarding; offline streamed response and reload; customer create/edit/search/filter/CSV export-delete-reimport and error-draft retry at three widths; held mail-read/tag edit race and sync/reload; authenticated direct-thread privacy, idempotent lost-response retry and peer-draft preservation; quiet disclosure/search; trace/limits/RTL; palette/settings; companion panel chat/tasks/revoke with an explicit browser-API prompt shim; restored workspace-tools policy save/reload and persisted review records.

Evidence is under `../ci-audit/logs`, `../ci-audit/final-browser`, `../ci-audit/tools-layout` and `../ci-audit/tools-click`. Fresh captures were archived separately, then historical captures were restored. Source/test gates completed before final evidence-only formatting; no application code changed after the successful full browser run.

## Reproduce

- `npm run format:check`
- `npx vitest run tests/name-hygiene.test.ts`
- `npm test`
- `npm run test:depth:offline`
- `npm run build && npm run desktop:build`
- `npx playwright test tests/e2e/round11-sweep.spec.ts tests/e2e/round13-surfaces.spec.ts tests/e2e/round14-details.spec.ts tests/e2e/round14-team.spec.ts tests/e2e/user-walkthrough.spec.ts tests/e2e/review-hardening.spec.ts --retries=0`
- `npm run layout:audit -- --only='^agent-tools-' --output=artifacts/ci-audit/tools-layout`
- `npm run click:audit -- --only='^agent-tools-(policies-tasks|memory-review)$' --output=artifacts/ci-audit/tools-click`
- Review: `ocr delegate preview --format json --from main --to HEAD`, then `ocr delegate rule --format json <paths from manifest>`, manually inspect that module's files/patch against the returned rules. Fresh changed-file delegation also covers these remediations, tests and reports.
- Exact CI: `gh pr checks 3`; independently compare `gh pr view 3 --json headRefOid` with `git rev-parse HEAD` and query that commit's check runs. No merging is part of verification.

## Acceptance boundaries

The local standalone companion smoke command failed before execution because its full Chromium browser channel is absent. Preserve `extension-local-unavailable.txt`; do not call it a local PASS. The rendered companion-panel regression uses a browser-API prompt shim, and the hosted zip job independently runs the real unpacked-extension smoke with an installed browser. Final delivery requires that job to pass on the exact final head.

Hosted unsigned packages and compilation do not certify native GUI/keyring behavior on every OS, signed installers/updates, live external provider/account/payment integration or full translation of the eight fallback catalogs. No real credentials or external account/provider calls were used, and no private-value clearance is claimed. Those boundaries remain STUB, with owner-authorized checks described in the existing local-run/live-verification documentation.
