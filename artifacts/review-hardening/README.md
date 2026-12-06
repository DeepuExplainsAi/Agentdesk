# Review remediation and bounded audit

## Part 1 — completed locally

The full disposition table is [part1-triage.md](part1-triage.md). It maps all 19 inline findings, all supplemental review findings/questions/nits, all 14 follow-up minor findings, and the repeated architecture concerns/proposals. Valid issues were fixed; duplicate reports are linked to the same fixes. The automated suggestion to create a new PR was rejected because this task stays on draft PR 3.

### Local verification

| Area                                                     | PASS/FAIL/STUB | How to run / evidence                                                                                                                              |
| -------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Formatting                                               | PASS           | `npm run format:check`; logs/format.txt                                                                                                            |
| Name hygiene                                             | PASS           | `npx vitest run tests/name-hygiene.test.ts`; tracked and new non-ignored files, no exclusions added                                                |
| Full units                                               | PASS           | `npm test`: 248 tests / 50 files; logs/units.txt                                                                                                   |
| Offline depth                                            | PASS           | `npm run test:depth:offline`: 37 tests; logs/offline.txt                                                                                           |
| Web build / type connections                             | PASS           | `npm run build`; logs/build.txt; existing chunk-size advisory, not suppressed                                                                      |
| Desktop compilation/bundle                               | PASS           | `npm run desktop:build`; logs/desktop-build.txt; not a native desktop GUI test                                                                     |
| Focused real browser UI                                  | PASS           | Run the six specs below with `npx playwright test … --retries=0`; logs/browser.txt and logs/final-browser.txt                                      |
| Real services / signed native installers / new hosted CI | STUB           | Not exercised or certified in this local remediation; no provider/account calls made                                                               |
| Whole-app layout and all-control audit rerun             | STUB           | Prior evidence preserved, not relabeled as new coverage. This task ran focused responsive and behavioral regressions, not another whole-app sweep. |

Browser specs: `round11-sweep`, `round13-surfaces`, `round14-details`, `round14-team`, `user-walkthrough`, `review-hardening`, all under `tests/e2e/`.

First focused run: 11/11 passed without retries. Separate recovery run: 1/1 passed. After screenshot review corrected a stale selected-member display, the final affected Team + recovery run passed 2/2 without retries. These are 12 distinct tests, not 14 unique tests. Initial and recovery runs plus final affected rerun are separate receipts, not one all-spec final-head run.

### What a user actually did in the browser

- Created a real disposable owner and agent from onboarding, sent an offline demo message, reloaded, and verified persisted chat at desktop/tablet/phone widths.
- Created, edited, filtered, exported, reimported and deleted local customers through rendered controls; verified downloaded CSV and save/reload. Native required validation, keyboard dialog cancel and returned focus remained covered.
- Synced a loopback mail fixture, selected/read a message, typed tags while its read response was held, saved, synced/reloaded and filtered at three widths. Each viewport starts with cleared manual tags and checks persistence for the exact message.
- Used authenticated isolated member sessions for presence, typing, read receipts and pair privacy; verified all four read-only write commands return 403. Submitted through the actual Team form. Held a committed response while selecting another peer and typing a new draft, then verified it survived. Lost a committed response and retried: client ID stayed identical and storage contained exactly one message. A failed poll showed feedback, reset the peer and recovered without page errors. Member selector and rendered thread remain in sync after polling.
- Expanded an actual quiet-only conversation with no regular messages, read the visible answer, searched it inline and reloaded. Pending suppression and sidebar preview behavior remain separate. Opened persisted work-step details and quiet answers at three widths, including Arabic RTL and genuine reported-zero limit fixtures.
- Opened the runner manager, injected one local 503 status response, saw a translated error with the panel intact, then saw polling recover. A response fixture exposed the pinned-action label so its visible/enabled Install / update branch could be checked without invoking installation or making a provider call.

Representative screenshots were opened and inspected: Team retry/recovery, phone mail, tablet trace/quiet grouping, expanded quiet-only history and scrolled runner status/action. Fresh captures are under `screenshots/` and `rerun-captures/`; historical captures outside this directory were restored after archiving rerun output. Captures contain disposable fixture data only.

### Deliberate limits

Native runners are owner-trusted executables, not sandboxed: the native protocol requires pre-action enforcement of `toolsAllowed: false`. Unreviewed command adapters are now refused for tool-less calls; live adapter behavior is not certified. A single over-budget peer reply supplies an excerpt; wholly omitted replies remain eligible. Legacy cursor migration favors one historical replay over silent loss. CSV spreadsheet-protective apostrophes remain on import and the import size limit is 1 MB. New status/feedback strings have translations in all catalogs; unrelated previously disclosed catalog limitations remain.

## Part 2 — historical Batch 1 checkpoint

The latest owner instruction supersedes the stop below. All five module reviews are now documented in `ocr-batch1.md` through `ocr-batch5.md`; see `completion.md` for final gates and remaining acceptance boundaries.

Completed shared-module Batch 1 using successfully installed OCR delegation rules, with no High/Critical finding identified. See [ocr-batch1.md](ocr-batch1.md), exact returned rules and [ocr-manifest.json](ocr-manifest.json). This is manual delegated review, not an API-backed scanner result. Stopped before server Batch 2; no audit-only application code fixes.
