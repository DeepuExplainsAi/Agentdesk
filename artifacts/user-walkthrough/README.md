# User-like verification follow-up

**Completed local verification, with failures and retests preserved. Not a blanket behaviour-parity, real-account or native-GUI PASS.**

The user's standing requirement is now recorded in root `AGENTS.md`: whenever building/changing this app, exercise the rendered UI like a user and verify outcomes, not only compilation or green test counts. This follow-up actually completed the previously excluded all-control crawl and full responsive registry, added multi-step user journeys, found real defects, fixed them and retested them.

## Exact executed results

| Check                                      | Actual result                                                                                                    | Evidence                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Entire registered click crawl              | **187/187 states completed; 1,089 distinct enabled controls; 193 disabled/read-only keys; 2 replay failures**    | `click/results.json`, `click/run.txt`, `click/MECHANISM.md`                               |
| Corrected affected-state click retest      | **2/2 states; 88 enabled controls; 0 failures**                                                                  | `click-retest/results.json`, `logs/click-retest.txt`                                      |
| Explicit previously missed compact control | **1 browser test PASS, 0 retries**: collapse sidebar → Expand sidebar search → focus/search → only Atlas remains | `logs/compact.txt`, `journeys/compact-sidebar-search.png`                                 |
| Full responsive registry                   | **187 states × 3 widths = 561/561 unique cases; 0 findings; 561 screenshots**                                    | `layout/results.json`, `logs/layout.txt`, `layout/*.png`                                  |
| Full functional browser suite              | **58/58 PASS, 0 retries, 13.2 minutes**                                                                          | `logs/functional.txt`                                                                     |
| Focused new browser checks                 | **7/7 PASS, 0 retries**, also included in the 58                                                                 | `logs/journeys.txt`                                                                       |
| Full unit/integration suite                | **229/229 PASS, 49 files**                                                                                       | `logs/unit.txt`                                                                           |
| Dependency-free contracts                  | **37/37 PASS**                                                                                                   | `logs/offline.txt`                                                                        |
| Web, compiler and desktop bundle           | **PASS**                                                                                                         | `logs/build.txt`, `logs/desktop.txt`; desktop compilation is not native GUI certification |
| Formatting                                 | **PASS**                                                                                                         | `logs/format.txt`                                                                         |

The final compact-control regression was added and run after the 58-test suite. These are **58 in one full functional run plus one separately passing additional test**, not a claimed single 59-test run. Application/runtime code was unchanged for that supplement and the hosted hygiene follow-up. `full-pipeline-inputs.sha256` records the 283 pipeline inputs; `source-inputs.sha256` records the final inputs including the additional compact test and the subsequent strengthened name-hygiene guard. Only these two test files differ; application/runtime inputs are unchanged.

**Important click-crawl qualification:** the original full crawl remains marked FAIL in its raw receipt. It was not relabeled or overwritten. The two affected states were rerun after corrections; the compact control absent from their corrected initial state was explicitly exercised in a separate real-app regression. The entire 1,089-control crawl was **not rerun from scratch after the fixes**. The 88-control retest is not added to 1,089 as a new unique-control total.

## Real defects found and corrected

1. **CRM export could not be imported back into the app.** The default visible export had `name,email,tags,notes,updatedAt`, while the importer only accepted `name,email,notes,tags`. A new contract test failed with the header error, and a UI-first desktop journey downloaded the edited customer's CSV, deleted the customer, reloaded, imported that exact download and failed to restore it. The importer now validates known, unique selected columns with required Name, supports legacy files, supplies defaults for omitted fields and validates every row before writing. New view exports encode tags as JSON arrays so embedded commas/semicolons survive. Imports create fresh IDs/timestamps; they do not overwrite record identity. Formula-safe quoting remains enforced. Default round-trip, selected-column/legacy compatibility and transactional rejection have three new passing contract tests. Actual browser round-trips pass at all three widths, including an exact re-opened tag-field assertion for `semi;colon`.
2. **Embedded browser Reload page did not reload.** The button called screenshot capture (`browser.view`) instead of navigation. A deterministic browser regression observed the local origin's page-load count remain 1 after clicking it. The button now calls the real reload action; the same test verifies an increased actual origin load count and a changed rendered screenshot. An incidental rendered change during the first broad crawl had not established this semantic guarantee.
3. **Native disclosure targets were omitted from target-size coverage.** The inventories now include native `summary`, and geometry measures its click target. This was a coverage omission, not a proven Schedule target-size defect: the interrupted attempt's `empty-schedule-error.png` identifies a state-open/capture error. Native disclosures now share the existing 24px minimum-target invariant. The final full matrix has zero findings; a detector regression proves a deliberately tiny disclosure is rejected.
4. **Phone customer actions were visually hard to read.** Screenshot review showed ordinary customer names broken into very short fragments in the Actions column. A scoped minimum inline width keeps actions readable inside the table's existing horizontal scroller. The journey asserts at least 160px for the action group. `before/390-customer-narrow-actions.png` and the final `journeys/390-customer.png` preserve the comparison; the phone table capture is intentionally scrolled to the Actions end, not a claim that all columns fit at once.

## Actual multi-step user interactions

The new onboarding/customer journeys use **no command-API state seeding**. Each starts at the real owner form in a disposable workspace and performs:

- Empty required-form submission, owner creation, onboarding, named agent creation, an explicitly labeled offline demo chat, reload and visible history verification.
- Customer modal open, Tab focus containment, Escape/cancel and focus return; required-name validation; create → close → row content → reload.
- Edit with an injected local 503 save failure → visible error → draft retained → old row unchanged → real UI retry → saved row; the notice is dismissible.
- Search/no results/clear; field filter/match/no match/clear; open Columns, verify required Name is disabled, hide/re-show **every optional column** and verify its sort control disappears/reappears.
- Actual CSV download and byte-content assertions → delete → reload and absence → import that downloaded file → restored content → reload → reopen and verify exact tags.
- Payments tab and a genuinely disabled Connect control with its unavailable-backend explanation.

These run at widths **1440, 1024 and 390**. The responsive registry uses **1440×900, 1024×768 and 390×844**.

The 58-test functional run also exercises authentication/sign-out/protected routes, queue hold/edit/cancel/stop, pinning and isolated channels/threads, memories, routines, vault, workflow edits/autosave/conflicts/run/approval/history, bundles and real file inputs, mail IMAP/SMTP fixtures, browser interactions, MCP/account fixtures, local runner/connection fixtures, shortcuts, drafts, voice fixtures, offline shell/service worker, pairing/revocation, permissions and read-only refusal, routing/resume, trace/quiet/RTL, billing boundaries and accessibility. The authenticated Team test was strengthened to **submit a direct message through the visible UI**, verify it in the recipient's authenticated state and retain it after reload, in addition to privacy/read/typing/draft-switch checks.

## Harness errors and interrupted attempts — not hidden

- First full crawl: a visible desktop sidebar briefly lacked loaded agent rows; the helper mistook this for a hidden sidebar and compacted it, so a compact-only control disappeared on replay. It now checks the sidebar container rather than an unloaded row. A delayed-row regression verifies it does not toggle. The compact search itself additionally passes an explicit real-app regression.
- First full crawl: live snapshots replaced the test-only attribute on the secure-input Submit control. A first corrected-state attempt then exposed the same issue on repeated Reply/Approve controls. The crawler now uses accessible names and a verified matching ordinal for duplicates, falling back rather than guessing when counts differ. Both task approvals and all three Reply controls pass the final retest; Submit correctly triggers native required validation when empty.
- That intermediate retest also exposed the real Reload defect above. `click-retest-attempt/results.json` retains **88 controls / 3 failures**; it is not the final result.
- The first responsive attempt was deliberately stopped after **41 completed cases and one finding**, while investigating the initial finding and improving disclosure coverage, before starting the entire final matrix. The saved Schedule error frame classifies that finding as a state-open/capture error; its underlying cause was not established and it is **not** evidence of an undersized target. `layout-before-partial/partial-summary.json` explicitly says INTERRUPTED. Chromium shutdown errors in that attempt's log came from the intentional stop, not additional application defects. Detached disposable fixture servers were closed. The final 561-case matrix was a fresh complete run.
- Audits now support separate output directories, retain incremental completion/status information and keep fresh evidence separate from historical receipts. No application assertion was disabled and no failure was turned green merely because a request was sent.

Receipt correction: an earlier progress update incorrectly attributed that first Schedule finding to target size. Final evidence review caught the error-frame classification; this report and `layout-before-partial/partial-summary.json` correct it. The complete final matrix and the independent deliberate-small-target detector test remain passing.

## Hosted publication check caught an additional hygiene gap

The first published-head installer jobs failed **at the unit gate, before packaging**, on a newly tracked `AGENTS.md` policy line. Container health and companion ZIP checks passed. The local name-hygiene test had only used tracked files, so the initial untracked policy file was outside its input set. The policy wording is corrected; the test now includes both cached and new **non-ignored** files, without adding any exemption or scanning ignored private workspaces. A deliberate untracked probe passed the old guard and failed the strengthened guard; the probe was removed before the final clean full-unit rerun. See `hosted-first-attempt.json` and `logs/hygiene-untracked-*.txt`. Final hosted-head results are recorded separately on PR3 to avoid a recursive receipt-only commit loop.

## Screenshot review and interpretation

Representative images were actually opened and inspected: before/after phone customer actions, desktop/tablet/phone error-and-draft forms, phone and desktop chat, disabled payments, real browser reload, and phone browser/Team/trace/quiet captures. Visual inspection led to the action-width correction; it was not only a geometry-test pass.

`functional-captures/` contains **27 fresh images from this follow-up's functional run**, copied before restoring historical round14 artifact paths. They include ready embedded-browser content, the scrolled Team section, visible expanded tool steps, quiet grouping and Arabic RTL. The 561 broad layout images capture registered-state activation; some asynchronous browser states can still show a loading frame, and some long pages require scrolling. They are geometry evidence, not proof that a complete semantic task finished. Ready-content assertions, user interactions and these additional functional captures provide that separate evidence. No claim is made that every screenshot or possible state combination received a human review.

## Boundaries — still not accepted

- The crawler de-duplicates identical control keys across states and replays controls independently. Disabled/read-only controls, native validation, already-selected controls, one-option selects, file choosers, notices and successful persisted operations are distinct outcomes. A rendered change can be an error, not semantic success.
- These are AI-driven real-browser interactions against local/disposable fixtures, not a claim that a human tester did the work or that every input/state/concurrency/device combination is proven.
- No real external provider/account/payment/push service was accepted. Explicit offline demo replies and protocol/CLI fixtures are not real service responses. No private credential is required or granted security clearance here.
- Web and desktop builds do not certify interactive native GUI behavior or real downloaded runtimes. Managed native release availability remains separate.
- Eight added locale catalogs still contain disclosed English prose fallback. Arabic direction/persistence and selected layouts pass; complete translation quality is not claimed.
- Existing draft PR3 is retained; no merge is authorized by these test results.

Text receipt copies have ANSI color codes/trailing terminal whitespace removed for readability; error text and results are retained. Original terminal outputs remain in the ignored `.agentdesk/user-walkthrough/` workspace.

## Reproduce

```sh
npm test
npm run test:depth:offline
npm run build
npm run desktop:build
npm run click:audit -- --output=artifacts/user-walkthrough/click
npm run click:audit -- --only='^(task-preview-pending|browser-secure-input)$' --output=artifacts/user-walkthrough/click-retest
npm run layout:audit -- --output=artifacts/user-walkthrough/layout
npx playwright test --grep-invert 'every distinct enabled button/menu item|registered layout smoke states' --retries=0 --output=.agentdesk/user-walkthrough/functional-output
npm run format:check
sha256sum -c artifacts/user-walkthrough/source-inputs.sha256
```

The current functional command includes the additional compact regression (59 tests); the preserved full-browser receipt predates that added browser test and is the 58-test run described above. The later hygiene change is a unit-test-only input change, not a browser/application change. Build before browser runs; do not rebuild/clear dist during them. Use separate output paths and disposable fixtures for independent runs. The full responsive matrix replaces, rather than silently reusing, the older targeted 21-case acceptance.
