# User-like verification follow-up

The standing user requirement is recorded in `AGENTS.md`: open and exercise the actual UI, verify meaningful outcomes and persistence, inspect representative screenshots, fix defects and retest; build/unit counts alone are insufficient.

- Full crawl completed **187 states / 1,089 distinct enabled controls**, with **2 original replay failures preserved**. Corrected affected states: **88 controls / 0 failures**. The compact-only search control additionally passes an explicit real-app regression; the full 1,089 were not all rerun after fixes.
- Full responsive matrix: **561/561 cases / 0 findings** at desktop, tablet and phone widths.
- Functional browsers: **58/58 / 0 retries** in one run, plus **1 separately passing compact-control test**; not a single 59-test run.
- **229 units / 49 files**, **37 offline contracts**, compiler/web build, desktop bundle and formatting pass.
- Actual fixes: CRM exported-CSV reimport/tag preservation, embedded-browser real reload, native disclosure target sizes, readable phone customer actions. New journeys verify error/draft/retry, cancel/focus, every optional customer column, actual downloads, delete/import/reload and disabled boundaries; authenticated Team now sends through the UI and verifies recipient/persistence.

Authoritative receipts, failed attempts, source manifests, limitations and commands: [`artifacts/user-walkthrough/README.md`](artifacts/user-walkthrough/README.md). Local fixtures only; no real external-account, interactive native-GUI, complete translation or private-value clearance claim. Existing draft PR3 retained; no merge.

## Previous verification record (historical)

# Round 14 — local verification follow-up

Fresh local fixture checks replace the initial blocked-dependency receipt. **Not full behaviour-parity or external-service acceptance.**

| Gate / scope                 | Actual result                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------------------- |
| Dependencies                 | Locked npm ci succeeded,445 packages; install scripts skipped                                        |
| Full units/integration       | PASS226 tests/48 files; plus37 dependency-free contracts                                             |
| Web / desktop compilation    | PASS production web build/typecheck and desktop bundle; no native installer/GUI certification        |
| Format                       | PASS; final receipt in artifacts/round14/format.txt                                                  |
| Depth / Team browser         | PASS2tests/0retries, including authenticated three-member privacy/read-only/UI behavior              |
| Trace / quiet / limits / RTL | Explicit fixture test and additional screenshots; current final browser receipt in artifacts/round14 |
| Targeted geometry            | PASS21states/viewports,0findings                                                                     |
| Before / after               | 21/21 captures; baseline separately built from639f9b9; not reused prior-round images                 |
| Broader browser coverage     | PASS51tests/0retries in one final stable-source run; global crawl/smoke matrix excluded              |
| Locales                      | Twelve-choice/persistence/RTL mechanics verified; eight prose translations remain incomplete         |
| Private audit                | Exit1/no actual local private value; no clearance                                                    |
| Delivery                     | Existing draft PR3 on fixed session branch; no merge                                                 |

Actual JSX/localization bugs and test-harness/fixture mistakes were fixed, not hidden by skipped assertions. Failed-attempt provenance: artifacts/round14/README.md. Source map: docs/MECHANISM.md; remaining scope: GAPS R14 rows.

## Earlier progress (historical)

# Round 13 — targeted UI delivery and offline runner hardening

| Area             | Actual current result                                                                                                                              | Evidence / rerun                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Hygiene first    | PASS201files removed normally; repaired links; obsolete exemption removed; publication risks reported, not more deletions                          | commits6ea26dd; docs/PUBLICATION-REVIEW.md; naming test                       |
| Four UI surfaces | PASS categorized14card catalog; local CRM table workflow; local unread/tag/three-column mail; General checkbox spacing                             | 685ef3f; artifacts/round13/{before,after}; tests/e2e/round13-surfaces.spec.ts |
| Offline runner   | PASS3attempt pre-output safety gate,15/30second backoff, model/step receipts; deterministic runtime stream→stop→reopen                             | ce3a4ab; tests/scenario-attempts.test.ts; no provider network calls           |
| Fast gates       | PASS218units/46files, web and desktop builds; naming guard included                                                                                | artifacts/round13/commands.txt                                                |
| Focused browser  | PASS2tests/0retries; original template lifecycle plus all four new surfaces at1440/1024/390; geometry/axe clean                                    | artifacts/round13/after/results.json                                          |
| Targeted audit   | PASS42layout cases/0findings;13surface states119enabled/7disabled plus1Apps state37enabled/12disabled controls;0failures                           | artifacts/round13/layout-_.json and controls-_.json; subset counts overlap    |
| Security         | PASS:1private value compared;0outside matches;ignored/untracked mode600                                                                            | artifacts/round13/security.json; npm run verify:private                       |
| Live acceptance  | STUB:no sandbox provider calls. Owner two6/7runs is not a single all-seven run; every scenario has passed at least once across those owner reports | GAPS R13-LIVE; docs/LIVE-VERIFICATION.md exact owner commands                 |

Remain on the current session branch and existing PR2; no new PR, merge or release. build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM. Before captures were preserved; real mail sidebar overflow was fixed before after evidence. Current targeted audits do not replace earlier full-suite/hosted receipts, and those older receipts are not fresh evidence for this head.

## Earlier progress (historical scope)

# Round 12 — observed execution, no live acceptance

| Area              | Actual result                                                                                                              | Evidence / rerun                                                                  |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Live scenarios1–7 | STUB:3unauthenticated catalog probes failed ECONNRESET;0generation requests,0live replies                                  | artifacts/round12/live.json; `npm run verify:live` from unrestricted direct HTTPS |
| Local templates   | PASS:original chief-of-staff and dr-eggbot installed/reloaded/uninstalled; explicitly rebound in unit contracts            | config/catalog.json/hash; new unit/browser tests; no live inference               |
| Runner safeguards | PASS:10new offline tests; free-only selection/guards, redaction, bounded waits, catalog install and binary scan boundaries | scripts/verify-live.ts; scripts/live-checks.ts; tests/live-verification.test.ts   |
| Full units/builds | PASS:208tests/44files;web and desktop builds                                                                               | artifacts/round12/commands.txt                                                    |
| Focused browser   | PASS:1test/0retries at1440/1024/390;axe/geometry0findings;three fresh captures opened                                      | tests/e2e/live-templates.spec.ts; artifacts/round12/catalog-*.png                 |
| Security          | PASS:actual1private value compared;0matches outside.env;ignored/untracked/mode600                                          | artifacts/round12/security.json; `npm run verify:private`                         |
| External boundary | STUB:network is outside the sandbox allowlist, not a missing-key or billing diagnosis                                      | GAPS R12-LIVE; docs/LIVE-VERIFICATION.md with exact owner steps                   |

Use the current fixed session branch based on the latest main; branch creation/switching is prohibited by this session. One new PR at the end, no merge/release, no credential upload or external proxy. No model/provider transport, UI layout or existing fixture assertion was weakened. The live runner observes native responses; only its unit tests use offline contracts. Earlier heavy gates below remain historical, not newly rerun Round12 evidence. The three final catalog captures were actually opened and reviewed; controls fit at phone/tablet/desktop sizes. No new reference artwork or third-party templates were copied.

## Earlier progress (superseded above where applicable)

# Round 11 — final local acceptance

Frozen runtime/test/build source **dec1442**. Final documentation/evidence commits do not change those inputs. Same working branch and PR1; no PR merge/release. Verification index: `artifacts/round11/verification.json`;241input hashes: `source-manifest.json`.

| Area                   | Final observed result                                                                                                                                                                    | Evidence / boundary                                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Inventory              | 93contracts:87REAL/5externalPARTIAL/1commerceSTUB/0MISSING                                                                                                                               | FEATURE-MATRIX and exact GAPS owner steps; unsupported OS launcher separately disabled                                                 |
| Unit / builds          | 198tests/43files; web and desktop builds PASS                                                                                                                                            | Fresh frozen-source logs in verification index                                                                                         |
| Browser                | 48/48PASS in one full invocation,0retries                                                                                                                                                | Full registered crawl and all feature/regression journeys included                                                                     |
| Full mechanisms        | 182states/1061enabled/161disabled/0failures/0unreachable PASS                                                                                                                            | Actual generated MECHANISM and row/file/request observations                                                                           |
| Geometry               | 546captures at1440/1024/390,0findings PASS;165smoke also0                                                                                                                                | Full182-state matrix, not just smoke; feature journeys include axe                                                                     |
| New behavior           | Palette files; notification overrides/sounds/native test dispatch; mail tags/rules and3wide/1phone columns; actual cost shares/header; companion chat/task/retry/revoke; window recovery | New unit/browser fixtures; original tokens/catalogs; corrected export independently downloads during a blocked refresh                 |
| Hosted runtime         | Desktop3OS unsigned packages/Linux smoke, installed companion/package and container health PASS                                                                                          | Exact source receipt hosted-runtime.json; final delivery-head receipt in PR1                                                           |
| References / hygiene   | Appearance/notifications/mail/usage references and fresh captures opened; concrete mismatch log; preserved original hash                                                                 | No runtime reference imports or newly downloaded third-party imagery; text scans are not pixel/history clearance                       |
| Unsupported / external | Commerce and OS-settings launcher disabled;5external acceptance rows remainPARTIAL                                                                                                       | Exact owner-PC/keyring/monitor, CLI/account/site/mail/voice/push, signing/update and independent review procedures; no fake acceptance |

The export failure, expanded-smoke deadline and screenshot-discovered mail/header mismatches were retained and resolved, not hidden or relabeled passes. Smoke budget grew from8to15minutes for165isolated cases without weakening assertions, detector, coverage, application performance limits or retries. After the final semantic/structural correction, the **entire48-test suite, complete crawl and full546layouts were rerun on dec1442**; no retained earlier-source heavy gate substitutes for this final acceptance. Earlier interrupted/failed/combined results below are historical only. Real accounts, clean-user devices, signing and independent security review remain unaccepted with exact GAPS procedures.

Delivery candidate3f4ffeb hosted companion/container and Linux/macOS desktop jobs passed, but the Windows communication fixture exceeded its unchanged5second completion deadline. Exact annotations and API403rerun denial are preserved in `artifacts/round11/hosted-delivery-candidate.json`. This is a failed candidate, not a green run. An evidence-only revision triggers fresh existing PR workflows; final exact-head results belong in PR1. Frozen source, tests, thresholds and all complete local acceptance remain unchanged.

## Round 11 execution chronology and earlier history (superseded by the final table above)

# Round 11 — local sweep, current acceptance

Frozen runtime/test/build source `a0173cc5bc0e5e5777efc2d23542d64707bb8ba2` includes the export correction. Earlier implementation `8a30d7c` and remote documentation-only addition `8b78edb` are preserved in history. No remote history rewrite. Work continues on the same working branch and PR1; no PR merge/release.

| Checklist section                                             | Implementation / observed gate                                                                     | Remaining gate or boundary                                                                                                |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Rail, agents, composer, channels                              | Existing persisted contracts inspected; fresh full unit suite passed                               | 47/47 browser suite PASS, no retries; no rewrite of working mechanisms merely for churn                                   |
| Routines/workflows/server/transfer/vault/browser/terminal/CLI | Existing source and actual-child/context/HTTP fixtures pass in 198-test suite                      | Real releases/accounts/devices remain exact GAPS procedures                                                               |
| Palettes/notification overrides/sounds                        | New bounded files/settings/runtime paths; focused unit/browser fixtures                            | Full final-source three-width registry and native OS owner checks                                                         |
| Mail tags/rules                                               | New owner-only deterministic rules/manual labels with raw digest; real mail wire fixtures          | Browser journey PASS at3widths; full frozen-source crawl/layout follows; external mail acceptance separate                |
| Usage costs                                                   | Corrected task-count-as-share bug; reported-cost percentages/coverage/localization; new fixture    | Browser usage journey/axe/geometry PASS at3widths; full frozen-source layout follows                                      |
| Companion                                                     | New chat/task rendering/session credentials/retry/revoke; real HTTP backend fixtures               | Hosted installed worker/panel/package PASS47530491826 on603b564; real accounts remain owner-only                          |
| Desktop                                                       | Existing wrapper retained; added clamped window-state persistence and packaged keyring fail-closed | Desktop compilation and hosted3OS package/Linux smoke PASS47530491808 on603b564; owner-PC/keyring/monitor checks separate |
| Build and units                                               | Web build and desktop build passed; 198 tests / 43 files passed                                    | 47browser PASS,165smoke/0findings; clean frozen-source unit/build/desktop/crawl/full546layout now serial                  |
| Documentation/hygiene                                         | 93-contract FEATURE-MATRIX, reference mismatch log and exact GAPS procedures reconciled            | Final counts/artifact/MECHANISM, preserved history/reference review, exact-head hosted checks                             |

No parity percentages or real-account/native install claim. Current source changes supersede Round 9/10 retained-heavy-gate statements below. Earlier failures and interim counts are retained as history, not current conclusions.

Hosted container build/start/health also PASS47530491810 on603b564. Sanitized exact-head receipt: `artifacts/round11/hosted-implementation.json`. First complete browser suite PASS47/47 with no retries; embedded crawl182states/1061enabled/160disabled/0failures and165smoke combinations/0findings. The last native notification test-route change/build overlapped the first crawl startup, before its affected settings states. To avoid claiming that all early states used the final bundle, a clean frozen-source unit/build/desktop → standalone complete crawl → full546layout pipeline is now running. Its completed reports, not an early accumulating counter, will be the final acceptance. That standalone candidate was subsequently stopped after two Import/Transfer export failures. The direct read-only export fix now bypasses unrelated snapshot refreshes; new blocked-refresh browser regression PASS at3widths, targeted Import/Transfer crawl27enabled/0failures. Failure evidence is retained, not counted as final success. Restart full unit/build/desktop/browser/full-layout gates on the corrected source; only their completed results are final. Full Chromium extension smoke now has fresh hosted evidence; local restricted-download prerequisite is not used as an excuse or represented as a local installed-extension pass.

### Corrected frozen-source crawl complete

Fresh sourcea0173cc:198units/43files PASS, web build PASS, desktop compilation PASS; **complete182statecrawl/1061enabled/160disabled/0failures/0unreachable PASS**. Both Import/Transfer exports observed actual downloads. `docs/MECHANISM.md` and `artifacts/click-audit/results.json` are now regenerated from this completed run. The48-test browser suite continues after its crawl; full546layout follows. No runtime/test/build edits sincea0173cc. `artifacts/round11/source-manifest.json` hashes241inputs. Current runtime hosted3OS desktop47539077562, installed companion47539077458 and container47539077410 allSUCCESS; `hosted-runtime.json` is exact-source, not a retained prior-source substitute. Updated read-only hygiene snapshot also coversa0173cc, with no tracked/history credential-shaped match and no claim that pattern scans or zero available private values certify publication.

### Matrix harness budget correction, no product-code change

The frozen-source full48-test attempt completed **47PASS;1FAIL**: expanded165-case smoke hit its old480000ms test deadline near the end, with no findings in its completed console records. Its report file was not replaced, so the prior165/0 JSON is not claimed as this attempt's result. Details: `artifacts/round11/smoke-budget-failure.json`. The runtime, detectors, assertions, full182-state crawl, state registry and performance limits remain unchanged. Only the smoke harness budget becomes900000ms to fit the grown matrix. Re-run every non-crawl browser test and full546layout; retain the completed exact-runtime182-state crawl rather than repeat an unrelated hour-long unchanged mechanism sweep. Final results will explicitly distinguish this failed attempt from the subsequent accepted runs.

### Screenshot-driven structural correction before final freeze

The47-test non-crawl rerun passed with0retries and165smoke/0findings, but visual review caught two mismatches that geometry cannot detect: usage percentages retained a stale Completed heading, and desktop mail still stacked its folders/list/reader. Corrected localized Share and actual three-column wide mail (compact rule row), keeping a single phone column. Added explicit header/column-count browser assertions. Focused5/5PASS and targeted6layouts/0findings; fresh1440/1024/390 mail and1440usage captures were opened and inspected. The partly completed full layout was stopped, not labeled complete. Freeze this corrected source and repeat the entire unit/build/desktop/full48browser/full546layout pipeline; prior combined coverage is now historical only.

### Final visual-corrected source — full crawl PASS

Source dec1442 (all runtime/test/build inputs frozen):198units/43files, web build and desktop build PASS. Fresh complete182-state crawl nowPASS with1061enabled/161disabled/0failures/0unreachable. The161disabled count is the actual final-source inventory, not the earlier160 snapshot. MECHANISM/report regenerated from this exact corrected source. Full48browser invocation continues through smoke and remaining regressions, then full546layout follows; do not label the in-progress latter stages green. Exact dec1442 hosted3OS desktop47550211952, installed companion47550211891 and container47550211866 allSUCCESS; fresh hygiene snapshot and241input hashes also coverdec1442. All earlier sources/combined/partial results are historical rather than final-source substitutes.

### Final frozen-source full browser invocation PASS

Exact source dec1442 now **48/48PASS in one full browser invocation,0retries/0skips** (1.3hours), including fresh complete182-state1061enabled/161disabled/0failure crawl and165smoke/0findings. All5new feature journeys pass on the final mail/header source.198units/43files and web/desktop builds alsoPASS. Actual passing test lines/unit totals: `artifacts/round11/browser-accepted.txt` and `unit-accepted.txt`; stage metadata `browser-acceptance.json`. The full546layout remains in progress (completed console entries all0 so far); it is not accepted until its final report and process exit. No runtime/test/build changes since dec1442.

## Historical progress (superseded by current section above)

# Round 10 — web build complete; owner-only checks listed

## Round 10 completion — hosted verification PASS

Corrected source/docs head **61e754f** genuinely executed and passed all three workflows: **desktop47524045756** (Windows/macOS/Linux unsigned packages and Linux smoke), **extension47524045772** (full Chromium worker/panel plus package), **container47524045742** (build/start/health). Wait commands all exited0. Raw job/step results and links: `artifacts/round10/hosted-final-source.json` and corresponding job JSON. Earlier billing and plan-guard failures below are historical and resolved for these runs; no billing change was made. This is now real hosted evidence, not a local prerequisite excuse.

**Web build complete; owner-only items remain listed in STATUS.** Original plan retained byte-for-byte in reference documentation, active names neutralized, unchanged naming test PASS; no files/history/original instructions deleted and no assertions weakened. No application/test/build/dependency changes. Therefore accepted191unit/43browser/178statecrawl/534layout0source results were not repeated, as plan item2 requires. Targeted naming and format checks pass. The final evidence/docs-only delivery-head workflows are checked after push and linked in PR1 without another receipt commit. Native clean-user installers/keyring/signing/real accounts/independent security/publication review and disabled product billing remain distinct owner-only acceptance, not implied by hosted package success.

## Round 10 hosted follow-up — newer than the initial handoff below

Hosted execution resumed onbb3e123: **extension worker/panel/package PASS47523639565**, **container build/health PASS47523639515**. Local full-browser download is still blocked, but this is now real hosted extension evidence, not an inferred pass. Desktop47523639562 actually ran and failed only the documented plan-name guard; the prior payment annotation is no longer the final-head diagnosis.

To satisfy both unchanged assertions and preservation: retained the supplied plan **byte-for-byte** as build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM (SHA2567ee6412a5de7f7c72c714bd6bb0fe34ade209823f16ad4a6c569f6d920f4a4d8); active plan only replaces fixed-branch/reference-name literals with neutral wording/links. No file or original instruction, reference image, email, credential or history was deleted. No test exclusion/assertion or shipped behavior changed. The unchanged name guard now **PASS1/1**, log `artifacts/round10/name-guard-fixed.txt`. The initial read-only hygiene snapshot and failure logs remain intact as history.

Rerun hosted desktop on the corrected documentation; exact pushed-head results go in PR1. Retain the accepted191/43/178/534web-source gates under plan item2 because **all runtime/test/build source remains unchanged**. Native clean-user installs/keyring/signing/real accounts/security review and product billing remain owner-only. Web build complete. STATUS is the current standalone handoff; the initial failure dispositions below are historical.

Read and followed the final plan from incominga0b0b2b. Same fixed session branch and existing PR1; no merge/new branch/PR/identity change. Shipped code, tests, dependencies and build inputs **unchanged**. `docs/STATUS.md` is the standalone ≤60-line project handoff. Decisions are recorded in DECISIONS.

| Final area                                          | Result and evidence                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full Chromium installation / extension worker-panel | **FAIL prerequisite**: actual `npx playwright install chromium` exit1, pre-TLS `ECONNRESET` at download host outside allowed egress. Worker/panel launch exit1, missing executable. No extension success claimed. `artifacts/round10/{browser-install,extension}.txt`.                                                                                                                                     |
| Web build / accepted heavy gates                    | **PASS retained, not rerun** under plan item2 because executable/test/build source unchanged from3dcc186, including host-volume.191units/42files,43browser,178statecrawl/1047enabled/161disabled0failures,534captures0findings; desktopbuild and audits0. Equality command/output: `artifacts/round10/source-equality.txt`.                                                                                |
| Current repository name gate                        | **FAIL**: targeted unchanged guard finds only new plan lines3/11. No plan/build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM deletion and no weakened assertion. Do **not** call current aggregate check green. `artifacts/round10/name-guard.txt`.                                                                                            |
| Hosted CI                                           | Incoming-head3workflows all blocked before steps by payment/spending-limit annotation. Recorded once in `artifacts/round10/hosted-ci.json`; pushed delivery-head result is reported in existing PR1 without a recursive evidence-commit cycle. No billing change or hosted green claim.                                                                                                                    |
| Whole repository/history grep                       | Completed read-only snapshot before generated reports:1279tracked files; all4968locally stored blobs/123commits, including unreachable objects; ignored dependency/data files also covered. Counts/paths only, never email/key values. See build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM and JSON. No files/history deleted or rewritten. |

The ignored environment file currently has no assignments, so no actual private values were available for exact comparison. Zero tracked/history credential-shaped regex candidates is **not** a guarantee against unknown secrets. Review retained fixture/author/license emails and reference image pixels privately before public use. Reference image locations/counts are in the hygiene report. Earlier zero-name delivery scans below are historical, not current-head clearance.

**Owner-only items:** clean-user native installers; actual OS keyring/recovery and stopped-volume backup; production signing/notarization/update feed; real provider/messaging/mail/site/phone/device/installed-extension accounts; independent security/publication review; hosted account billing. Product billing/hosted purchase/credits remain deliberately disabled. Exact commands/expected results: RELEASE-CHECK and MANUAL-CHECKS. No publication, merge or security certification authorized.

Evidence index updated: `artifacts/round9-verification.json` → `round10`. This final round is a truthful verification/handoff report, not an assertion that blocked prerequisites or owner-only services passed. Earlier continuation follows as historical accepted executable-source evidence.

---

# Round 9 continuation — implemented and locally accepted

User direction completed locally without waiting for hosted CI. Same fixed session branch and existing PR1 remain open; no merge/new branch/PR/trailers or identity change. Runtime/test/build source **3dcc18670b1194ac6d47acb6aa3e0ab72e47bfd0**, including host-volume portability, was frozen before the complete run. Durable index: `artifacts/round9-verification.json`; command logs: `artifacts/round9-continuation/`.

## Implemented

- **Context rotation:** opt-in75%estimated main-context threshold; atomic original-ID transcript/delivery migration into an owned readable archive. Native session/reported events/extractive summary move with the archive; fresh main context and stable retry identity survive reload. Active/queued/held work, explicit replies and pending steering defer.50-thread cap refuses without partial migration. Retention is not secure erasure or OS isolation.
- **Pre-task preview:** opt-in direct task ≥240characters; persisted held **host-generated checklist**, not a model-authored plan. Zero provider calls before fresh revision-bound approval; edits/reversions invalidate approvals. Restart/cancel/no-call, default-off, no release/steering bypass and no extra grants. Actual HTTP none/view denials and ownership/cap fixtures pass.
- **Onboarding:** all4real catalogs via shared persistent setter, immediate translated UI/document language, selected state and keyboard/reload behavior at desktop/narrow widths. Only generated archive labels localize; custom names remain user text.
- **Future promises:** noncommercial entries replaced with exact current limitations, not fake service completion. Only billing/hosted purchase/credits retain the commercial wording. Guard covers4catalogs/runtime; obsolete unused translation-authoring row also removed. Four catalogs each1936keys,435authored display labels,1896mapped entries per translated locale.
- **Owner PC:** `docs/RELEASE-CHECK.md` contains exact PowerShell/macOS/Linux setup, serial automated gates, live-registry report validation, manual feature journeys, unsigned per-OS packaging, container and installed-extension steps. Portable fixture launcher/owned Windows cleanup implemented; actual Windows/native-device acceptance is not inferred from Linux.

## Final-source executed acceptance

- **Complete check PASS:** format,191unit tests/42files, type/webbuild,153smoke combinations/0findings. Desktop build PASS.
- **7focused browser/axe tests PASS4.0min**,0retries; **12new-state layout cases PASS0findings**, including onboarding and two simultaneous held tasks. Every new continuation surface additionally passes actual axe/geometry at1440/1024/390.
- **43/43full browser tests PASS1.2h**,0failures/skips/retries. Full crawl **178registered states,1047enabled,161disabled,0failures,0unreachable**,54.9min; generated MECHANISM contains observed UI/request/row/file/ordered-event evidence and test IDs. No enabled unexplained no-op accepted. Equivalent controls are globally deduplicated:153distinct outcome screen IDs do not mean only153states were visited. Require fresh full-command success plus completed MECHANISM scope/matching raw totals, not planned metadata alone.
- **534/534full layouts PASS0findings:**178states ×3sizes; live-registry validator requires every exact pair,534unique nonempty capture files and no errors. Desktop/narrow new-state captures sampled; not every image manually reviewed, no pixel-parity claim.
- **Both fresh audits0vulnerabilities**. Durable logs/raw reports, sample paths, source equality, exact recursive baseline comparisons and hygiene results are indexed. No live provider/real-service calls or credentials copied.

## Recursive diagnostic and repository hygiene

Same catalog-inclusive English diagnostic: source158→18matching lines/occurrences from Round9baselinea8c62c2, or53→18from continuation baseline73313cb. Full tracked/unignored delivery text396lines/397occurrences→135lines/150occurrences, or418/446→135/150from continuation baseline. Reference inputs/binaries excluded; generated/historical reports and delivered logs included. The18source occurrences are only17commercial catalog keys plus1hosted-pricing option, not an assertion that service integrations were implemented. Per-file evidence: `artifacts/round9-placeholder-counts.json`. Final actual-private-env-value/private-key-marker/forbidden-name/trailer scans0; `.env` ignored/untracked; configured owner identity preserved.

## Exact boundary and remaining owner checks

All runtime/test/build files are unchanged from frozen3dcc186 after acceptance. Subsequent work is generated evidence, documentation and removal of **one unused authoring TSV row**; no shipped catalog or executable/test changes. Catalog/policy/theming/unit/format validations were repeated for this final evidence tree. Old d1e4cf7/4a01906 browser substitution is no longer used.

The additional local extension-worker/panel command was attempted after acceptance but could not launch: the full installed Chromium executable is absent. This environment only supplied the separate audit browser. The extension worker/panel is **not verified here**; RELEASE-CHECK includes the owner browser-install prerequisite. This is separate from the passing HTTP pairing/revocation fixtures and43-test browser gate. Failure log: `artifacts/round9-continuation/extension-prerequisite.txt`.

Native signed/clean-user installs, real keyrings/devices, real third-party interoperability and independent security review remain **not run**. Hosted final-head green is not claimed; the previously observed pre-job account condition is historical, and hosted CI was neither awaited nor used to defer this continuation. Owner PC commands and expected results are in RELEASE-CHECK/MANUAL-CHECKS. Billing/hosted purchase/credits stay intentionally disabled. No merge or release publication is authorized.

No continuation implementation checkpoint remains. Earlier sections below are historical and do not override the accepted continuation or turn its enabled controls back into deferred GAPS. Longstanding local servers were left intact; disposable acceptance processes exited.

---

## Previous delivery — superseded for changed source

# Round 9 — local acceptance delivered; final hosted CI blocked

Reference63112a9. Fixed session branch, existing PR1 open. Application/UI source **d1e4cf7**; host-only offline archive portability fix **4a01906**, pushed. No merge/new branch/PR or attribution trailer; owner identity unchanged. Durable evidence index: `artifacts/round9-verification.json`.

## Executed evidence and exact revision boundary

- **184unit tests/40files PASS**, format/type/webbuild/desktopbuild PASS and **147smoke combinations/0findings**. Complete check/desktop build was rerun after4a01906 and exited0.
- **40/40full browser tests PASS1.1h, no failures/skips/retries** on d1e4cf7. Includes complete generated **175state /1021enabled /166disabled /0failure /0unreachable crawl PASS51.6min**. No unexplained enabled no-op accepted. Raw JSON and MECHANISM are current full-run evidence, not a focused crawl.
- **525/525layout captures PASS0findings**:175states ×3sizes. All525unique files exist. Desktop appearance, tablet permissions and narrow secure-input captures sampled; not every capture manually reviewed and no pixel-parity claim.
- **21focused browser tests PASS5.1min/retries0**, plus expanded4locale/2width journey PASS1.9min;1925keys each/435authored labels/1885mapped entries. Spanish narrow Vault overlap fixed solely in token stylesheet; no assertion dropped.
- The two source files changed after full browser/capture acceptance are only `server/host-volume.ts` and its test. A demonstrated failing reserved-name regression is fixed by refusing case-insensitive reserved metadata and literal-backslash entries before normalization.3host-volume tests pass afterward and in the complete aggregate. Browser/capture suites were not rerun after that isolated host utility fix; no HTTP/UI/crawler code changed.
- Both fresh dependency audits **0vulnerabilities**. Final private-value/name/marker/env/owner/trailer checks have0findings; no private values recorded. `.env` ignored/untracked. No live provider/service calls or credential copies.
- Recursive English placeholder baselinea8c62c2→source4a01906: source158→53lines/occurrences; alltracked396→348lines/397→350occurrences, catalogs included, reference inputs excluded. Evidence revisionc49b082 recursive full tracked-text count is418matching lines/446occurrences, versus396/397baseline; generated complete mechanism/report text explains the increase. Exact per-file diagnostic: `artifacts/round9-placeholder-counts.json`. Translation or report churn is not feature completion.

## Actual blocker and residual limits — NOT DONE

Hosted workflows on4a01906 all failed **before jobs started**: desktop47508390222, container47508390209, extension47508390193. Annotation explicitly cites recent account payments failed **or** spending limit needs increasing. Same condition blocked d1e4cf7 and34064c1. Earlier8e28fe6green is not final-source evidence. No billing change was made. Final evidence commit triggers are checked and reported in PR1/delivery; no final-head green is claimed.

Owner must resolve the hosted-account condition and rerun all3workflows on the final pushed SHA; MANUAL-CHECKS contains exact checks. Local packaging cannot establish the required3OS/container/extension final-head CI. Native signed installs/keyrings/devices, actual third-party service interoperability and independent review remain not run.

GAPS explicitly records disabled context-rotation/pre-task preview and old onboarding language-picker implementation boundaries; these are not external-account limitations, are not claimed implemented, and do not become completed through lexical changes. Commercial services stay intentionally disabled. Round9 DONE is not declared.

## Resume after the account prerequisite

1. Read the evidence index, QA/GAPS and final PR head. Do not repeat reference setup, create a branch/PR, merge, alter billing, or use old green as final evidence.
2. Resolve disabled preview/runtime-navigation boundaries with their own fixtures if the requested completion scope remains unchanged; never mislabel them as account blockers. Preserve original token-only identity boundaries and environment-managed provider transport.
3. Run changed-source local gates serially (heavy browser gates must not overlap), then rerun all3hosted workflows against the exact final SHA after the owner resolves the account condition. Keep native/device/account checks explicitly untested until actually run.
4. Refresh the index/docs and recursive catalog-inclusive counts honestly, commit with hooks disabled/no trailers under owner identity, push only the fixed session branch and update existing PR1. Do not claim DONE without final-head green.

Completed serial process `final-local-acceptance-ebedde34` exited0; its read-only monitor exited0. Follow-up utility aggregate `final-utility-regression-and-bui-70512c17` exited0. Logs `/tmp/round9-delivery-{focused,check,desktop,e2e,layout}.log` and `/tmp/round9-final-utility-{check,desktop}.log` are diagnostic, not durable deliverables. Reports/captures/audits are in tracked artifacts. Longstanding3001/3003/3006/3008/3010 preserved; no test gate remains active.

---

# Round 8 — final verified delivery

This entry supersedes the older running/resume notes below. Source **d29633c**, reference8aafe50, branch `fixed session branch`, existing PR1. Exact-source serial pipeline exited0: **143tests/29files +format/type/webbuild/desktopbuild;138smoke0findings;33/33E2E52.2min no skips/retries;172states/704enabled/142disabled/0clickfailures41.8min;516/516layout0findings**. All516unique captures present. Seven feature journeys/five new-surface axe reviews pass.

Actual CI source d29633c: desktop [47371695505](https://github.com/DeepuExplainsAi/Agentdesk/actions/runs/47371695505) **all3OS unsigned installers +LinuxXvfbPASS**; extension [47371696158](https://github.com/DeepuExplainsAi/Agentdesk/actions/runs/47371696158) **real unpacked worker/panel +ZIP PASS**; container [47371695478](https://github.com/DeepuExplainsAi/Agentdesk/actions/runs/47371695478) **build/start/healthPASS**. Local Docker/native clean-user acceptance unrun. No merge/tag/newPR.

50concurrent×30ordered chunks,peak50/all50complete491ms/RSS+13,795,328bytes vs256MiBbudget;200agents/50channels/20kmessages snapshot85ms/search1ms. Both npm audits0. unavailable53→14TS/TSX but36retained catalog messages×4 =158recursive lines: relocation, not39implemented capabilities.1177keys each,HI33/ES33/DE32different; full localization remains unfinished.

A–F implemented fixtures or concrete GAPS disposition per DONE rule. GAPS explicitly retains native CLI flags/model/history/resume limitations, messaging media/replay/outbox, autonomous extension read, partial translation/all-token contrast, whole-host backups and updater installed-app/trust-root/rollback work. Real accounts remain untested. No live provider/account call, key copy/output or tracked credential; environment-managed transport preserved. Original code/artwork/tokens, no redesign.

Fresh desktop new settings/appearance/adapters/messaging and five new narrow captures sampled; corrected action-label boundaries confirmed. No all516manual-image/pixel-parity/security-certification claim. Durable `artifacts/round8-verification.json`, QA/PARITY/SECURITY/ADAPTERS/PHONE/DESKTOP/LOCAL-RUN/SELF-HOST and plan updated. Final documentation/evidence commit/push and PR-head checks recorded at delivery; source runtime unchanged since d29633c. Older notes below preserve diagnostics/history, not outstanding processes.

---

# Round 7 — web completion and desktop start delivered (2026-12-03)

Reference `eec0fc9`; fixed branch `fixed session branch`, existing PR #1. A1–A11 implemented with tests and concrete residual boundaries; B1–B3 source/build/static security tests plus unsigned workflow delivered, native runtime/installers explicitly unverified in GAPS/DESKTOP. Original code/artwork and existing style tokens preserved. No key copied, live provider call, merge or new PR.

**Final:** `npm run check` PASS (127 tests / 25 files, build/type/format, 123 smoke combinations); E2E **30/30 PASS**; full layout **501/501 / zero findings**; click **167 states / 686 enabled / 130 disabled / zero failures**; both dependency audits **zero**; unavailable **130 → 53**. Desktop compile/security/bundle-under-Node checks PASS. Container remote build/start/health PASS. Detailed actual evidence and unexecuted native limits: `docs/QA.md`, `plans/round-7.md`, end-of-file Round 7 log. Older Round 6 and earlier sections below are historical.

---

# Round 6 — depth acceptance complete (2026-12-03)

Reference `8b7c207`; fixed branch `fixed session branch`, existing PR #1. Plan and per-item evidence: `plans/round-6.md`; detailed results: `docs/QA.md`. No merge or new PR. Original application code/artwork and existing tokenized visual style retained.

## Implemented scope

- Bounded owner-approved argv-only JSONL process runner, streamed text/plan/tool/error/finish events, persisted sessions, stop/queue/steer/crash/restart/resume; provider definitions/version/model/sign-in inspection, hash-pinned atomic installer fixture, fixed-port local model discovery, encrypted account pools/model fallback, extractive compaction and composer estimate.
- Helpers/live plan cards/non-history side calls; editable proposed agents, secret-free single-agent memory/skill file import/export, hidden agents, tombstones, server communication policies; explicit opt-in background review with owner approval; shared-task owner/delegation/stop/resume/reassign/archive/restore rules. Common authenticated HTTP/CLI/stdio registry plus bounded dedicated account/team routes.
- Quiet/change-aware/token calendar/webhook routines and retry notices; workflow folders/versions/per-step IO/restart approvals; real local customer CRUD/search/CSV; versioned hash-pinned local catalog; PKCE-style encrypted multi-account MCP sign-in, per-agent grants and revocable always-allow approvals.
- Non-root container definitions/volume/healthcheck/env-only secret wiring, server safe mode, bounded requests/allow-listed logs/graceful process shutdown/persisted queues. Real local IMAP/SMTP fixture with encrypted settings, folders/reader/compose/autosave/model suggestions/templates and explicit send. v3 backup preserves new local records, still imports v2 and excludes process/account secrets.

## Final executed evidence

| Gate                           | Result                                                                                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                | **PASS**: Prettier, **112 tests / 22 files**, TypeScript/Vite, **81 smoke-layout combinations / zero findings**; final log `/tmp/round6-check-post-final.log` |
| Complete E2E                   | **26/26 PASS (34.0 minutes)**, no skipped/flaky tests; `/tmp/round6-e2e-full.log`                                                                             |
| Full click crawl               | **150 states / 667 distinct enabled controls / 97 disabled / zero failures**; `artifacts/click-audit/results.json` (28.8 minutes within E2E)                  |
| Full layout                    | **150 states × 3 sizes = 450 combinations / zero findings**; `artifacts/layout-audit/results.json`; `/tmp/round6-layout-full.log`                             |
| Additional feature browser run | **25/25 PASS (5.4 minutes)**; `/tmp/round6-e2e-features-final.log`                                                                                            |
| Dependency audits              | All dependencies and production-only: **zero vulnerabilities**, `/tmp/round6-audit-{all,production}-final.json`                                               |
| Performance fixture            | 200 agents / 50 channels / 20k messages: **59 ms snapshot / 1 ms search**, below 1000/200 ms budgets                                                          |
| unavailable source occurrences | **142 → 130** case-insensitive occurrences in `src/**/*.ts(x)` (12 fewer; same scope)                                                                         |

Fifteen representative new-state desktop and fifteen phone captures were reviewed, not a claim that all 450 screenshots were manually inspected. Actual browser journeys include opt-in pending knowledge review without autosave, live command plan, side/history invariant, helper completion, customer persistence, mail draft autosave and inert raw message reading plus explicit SMTP submission. Account unit tests prove selected credentials reach the actual child by digest, expire correctly and are removed on account deletion. Runner tests cover the minimum 1024-token window, malformed/error events and bounded failure paths.

Diagnostics exposed and fixed inherited absolute thread-strip overlap, closed-details geometry, foreground-popover detector occlusion, stale historical disabled-CRM expectations, selected-state accessibility and replaced-DOM audit locators. Final clean runs above supersede failed/interrupted diagnostics; no states, controls or product assertions were dropped. Browser work was serialized with bounded launch/fresh-worker retries; final E2E needed no retry.

## Honest delivery boundaries

Docker binary/daemon is absent: image build/start is **claimed by configuration, not executed**, while static contracts pass. Production CLI artifact lock is intentionally empty without reviewed publisher pins; no native vendor adapter/install/sign-in is claimed. Local issuer PKCE/manual code exchange is fixture-tested; external callback interoperability, refresh lifecycle and remote MCP transport are not. Real mail servers remain **untested**, with direct TLS/plain-text protocol limits documented. These and native/external-service gaps are concrete in `GAPS.md`, API/SELF-HOST/SECURITY-REVIEW/LOCAL-RUN.

No live provider/mail call, key copy or credential output. `.env` remains ignored/untracked; environment-managed native-fetch transport preserved. This change set is delivered only on the current branch and existing PR #1, without merging.

# Round 5 — acceptance complete (2026-12-03)

Fixed branch `fixed session branch`, existing PR #1; no merge/new PR. Reference `61eae05`; plan `plans/round-5.md`. Earlier rounds below are historical, not current acceptance.

A1–A4, B1–B10 and C1–C4 implemented with fixtures: real owner/scrypt/session/CSRF/roles/grants/invites/audit; reported usage, steering, model attachments, BM25, ZIP skills, channel fan-out/summary, bounded groups/loops + token webhook/cron, owner-approved argv MCP, folders/order and browser speech; portable backup/restore/rollback, versioned migration upgrade, provider retry and performance fixture. Additional web gaps filled: workspace reactions, shared/default instructions, notification filtering/mute, fixed keyboard navigation, local data/transfer/import and actual SQLite byte calculation. Arbitrary terminal remains unavailable; native/external service limits stay documented in GAPS.

## Final executed evidence

- **Full E2E: 23/23 PASS (28.4 minutes)**, including real UI owner setup/sign-out/in/password, security boundaries, queue/steer/workflows/browser, errors/XSS and actual ZIP + JSON restore file inputs (`/tmp/round5-e2e-complete.log`).
- **Complete click crawl: 127 states, 606 enabled controls, 110 disabled controls, zero failures** (`artifacts/click-audit/results.json`). State concurrency is bounded at two; coverage and acceptance assertions were not reduced.
- **Full layout: 127 states × 3 viewports = 381 combinations, zero findings** (`artifacts/layout-audit/results.json`); final lifecycle guards changed no geometry/style.
- **Aggregate `npm run check`: PASS — 89 tests / 20 files, format/type/Vite and 63 layout smoke combinations / zero findings** (`/tmp/round5-check-final-guard.log`; final post-evidence rerun `/tmp/round5-check-complete.log`). Seeded 200 agents / 50 channels / 20k messages: 74 ms snapshot / 2 ms search in the final aggregate, under 1000/200 ms budgets.
- Focused actual-browser guards: **3/3 PASS (19.4 seconds)** (`/tmp/round5-auth-import-final.log`). This adds fixture-stub browser speech coverage, not a real microphone/vendor-recognition claim.
- **Dependency audits: zero vulnerabilities**, both all-dependency and production-only final reruns (`/tmp/round5-audit-{all,production}-final.json`).

Earlier diagnostics found and repaired a Settings cleared-snapshot sign-out error, asynchronous file-input event lifetime, a read-event/search effect loop and brittle onboarding/focus test assumptions. Failed/interrupted diagnostics are not acceptance. Final checks use actual UI controls, no auth bypass or suppressed catalog states.

## Delivery

Final documentation/evidence is committed and pushed to the same branch/PR #1. No live sandbox provider call or key disclosure; environment-managed native-fetch OpenRouter path retained. Backup compensates ordinary failures, not cross-resource crash atomicity; ZIP hashes are not signatures; owner-added stdio MCP executes owner-trusted binaries, not a sandbox. Browser voice may use vendor networks. Native desktop, billing/hosted-account services and arbitrary terminal are not claimed complete. Visual estimates remain subjective; Round 5 introduces no new style.

# AgentDesk build progress

## Expanded Round 4 — completed validation, 2026-12-03

Same branch `fixed session branch` and open PR #1; no merge/new PR. Expanded reference prompt `0f5c0ee` completed for the documented registered web slice. **Final serial validation passed.** This is not exact pixel parity, full native/service functionality or production-security certification.

- **354/354 layout combinations, zero findings**: 118 registered states at 1440×900, 1024×768 and 390×844. Personally reviewed all 354 fresh captures on 30 labeled overview sheets plus targeted full-resolution views. Evidence: `artifacts/layout-audit/results.json`; detector exclusions and manual-review details: `docs/LAYOUT-AUDIT.md`.
- **`npm run check` passed** in the final serial sequence: 66 unit/integration tests across 15 files, TypeScript/Vite, Prettier and 54/54 smoke layout combinations / zero findings. E2E includes the smoke matrix and synthetic overlap/clip/coverage/target/escape, transient-notice and workflow-fixture lifecycle regressions.
- Visual fixes committed by area: local General/navigation, calendar/mobile, long labels, minimum targets, Memories, marketplace, Library/Threads/Usage, workflow diagrams, billing/referrals/credits/server pricing, Notifications/Voice/Keyboard, and Instructions/Folders/Tables/Routines/Advanced agent panes. Full-size build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM comparisons and honest structural estimates are in `docs/PARITY.md`; unsupported services remain unavailable. No fabricated account, money, mailbox, permissions or autonomous tool history.
- Click crawler inventories all registered foreground states, deduplicates equivalent controls and requires actual DOM/storage/command/native-browser effects or honest notices. First diagnostic run exposed selected-state, visibility and harness issues. Follow-up workflow rollback now waits for **both deliveries and direct running workflows**, not delivery rows alone. Focused final replay: **86 enabled controls / zero failures**, including all 40 populated-workflow controls and current Usage shortcut. The first 118-state final sweep completed **558 enabled controls / 122 disabled / one failure**: the already-open agent header was a real no-op. Fixed it to toggle settings with `aria-expanded`; focused 65-control replay passed. Its enclosing suite passed the other **19 E2E**. The complete passing rerun is recorded below; focused evidence is not substituted for it.
- `docs/SECURITY-REVIEW.md` covers SQL/traversal/subprocess/SSRF/secrets/CSRF/idempotency/rates/XSS, fixes/tests and explicit trust/unverified boundaries. No new scoped high/medium finding in the expanded re-review. Full and production dependency audits: zero vulnerabilities.
- OpenRouter's externally verified environment-managed execution path is unchanged. `.env` remains ignored. Audit servers strip real credentials and use disposable optional-demo databases; no live sandbox test was attempted.

### Final acceptance record

- `npm run check`: **PASS**, 66/66 tests in 15 files, format/type/build and 54 smoke combinations with zero findings.
- `npm run layout:audit`: **PASS**, 354/354 combinations, zero findings. All captures reviewed; after the final header toggle, 278 were pixel-identical to the reviewed set and all 76 changed captures were reviewed again.
- `npm run test:e2e`: **20/20 PASS (26.2m)**. Full click inventory: **118 states, 558 distinct enabled controls, 122 disabled controls, zero failures**, no captured page/console/request errors. Final report `artifacts/click-audit/results.json`; 22.8-minute click test included in the full suite, not a substitute focused run.
- `npm audit` and `npm audit --omit=dev`: **zero vulnerabilities**. Security findings/fixes and unverifiable scope remain in `docs/SECURITY-REVIEW.md`.
- Current visual estimates are at least 75% structure for rated supported screens; unavailable/native/local-content-without-reference surfaces remain explicitly unrated unavailable shells. Historical low numbers are not promoted into false measurements. See the current acceptance index and per-area follow-ups in `docs/PARITY.md`.
- All work remains on the fixed branch and existing PR #1. No merge or new PR. OpenRouter environment-managed execution is unchanged; no credential or live sandbox call was used.

The initial diagnostic full click pass had one dead header control (558/1); after the fix, the **complete** serial check/layout/20-E2E sequence was rerun successfully. Earlier interrupted/focused results are historical only.

---

## Previous checkpoint — initial Round 4, 2026-12-03

**Requested Round 4 pass finished; exact full-product parity is not claimed.** Stayed on `fixed session branch` / open PR #1. No merge or new PR. Fetched the delegated reference branch at `478760b`, reviewed full-size sources (ui-tour and real-run), and committed targeted visual areas before the security pass.

- Billing/referrals now use the reference's grouped license/credits/server/activity and link/three-metric/friends hierarchy. CRM is an empty table canvas; email has folder/list/reader panes; credits has a slider summary and six original package-preview cards. Unknown data stays unavailable, with disabled account/payment actions.
- Server/team uses an original avatar group and centered plan card, full-page two-column pricing, and non-editable role reference. Local settings tabs use grouped settings rows; General includes the logo row. Terminal has a compact header and blank prompt surface, explicitly future-placeholder with no shell execution.
- Recompared all ten core views. Fixed the Skills modal's dimensions and retained settings behind it, provider group borders, settings/header geometry, editor typography/dock visibility, composer ordering and Escape dismissal. Screenshots and per-screen estimates are in `docs/PARITY.md`; no measured pixel-diff acceptance is claimed.
- **Security review complete:** `docs/SECURITY-REVIEW.md` records findings/fixes/tests for SQL, traversal, subprocesses, SSRF, secrets, CSRF, idempotency, rate limits and XSS. Identified high/medium application-control gaps have regression coverage. Trusted-owner deployment, hostile-host/Chromium limitations, bounded replay/crash windows and external checks not performed remain explicit.
- **Final validation:** `npm run check` passes (Prettier, **66 unit/integration tests / 15 files**, TypeScript, Vite); **15/15 E2E pass (2.1m)**; `npm audit`: **0 vulnerabilities**; `git diff --check` clean. The first E2E pass caught missing pricing disclaimer wording; the explicit notice was restored and the full suite rerun successfully.
- **32 Round 4 captures**, including rendered malicious-provider-text security evidence; manifest `artifacts/parity-round4/captures.json`. Final sources were recaptured after the initial stale/overlapping popover capture and hidden-dock selector failure; these were capture/UI issues, not silently accepted evidence. Earlier capture sets remain historical evidence.
- **OpenRouter:** user confirms real replies outside this sandbox. Environment-managed native-fetch behavior is retained; only custom endpoints select the new SSRF transport. Sandbox tests use fixtures, not a real credential. `.env` remains ignored; no actual key was read, printed, copied or used in a live test.

### Historical initial Round 4 per-screen estimates

Manual structural estimates, not pixel-diff scores or backend-completeness percentages. These supersede the matching historical rows below. Reference content and actual optional-demo state differ deliberately; original AgentDesk branding/avatars and removal of the prohibited extension promo remain intentional.

| Screen                    | Estimate        | Remaining limitation                                                                                          |
| ------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------- |
| Billing / Invite friends  | 85%             | No account, money, license, referral URL or activity backend.                                                 |
| Server team / pricing     | 77%             | Disabled hosting/license checkout; no real subscription or copied prices.                                     |
| Roles & access            | 60%             | Read-only reference, no dedicated supplied roles screenshot and no multi-user authorization.                  |
| Local General             | 76%             | Native logo picker, relay connection, privacy control and key rotation unavailable.                           |
| Other local settings tabs | 60%             | Shared grouped hierarchy; no individual reference for most tabs, native/server actions unavailable.           |
| Terminal                  | 83%             | Reference-shaped prompt surface only; no host shell.                                                          |
| CRM                       | 80%             | Empty customer table and disabled controls; customer/payment backend unavailable.                             |
| Email                     | 78%             | Folder/list/reader structure; no real messages or IMAP/SMTP connector.                                        |
| Credits                   | 76%             | Original package preview; no real balance, prices or payment.                                                 |
| Main chat / sidebar       | 80%             | Actual optional-demo content differs; no native promotion or fake provider usage.                             |
| New agent                 | 83%             | Working form, original silhouettes; native model-control details differ.                                      |
| Agent settings            | 81%             | Working inline basics/context links; some provider/native preferences unavailable.                            |
| Skills dialog             | 85%             | Working local skills; extra search affordance and actual skill count/content differ.                          |
| Model picker              | 82%             | Configured models work; effort/failover remain unavailable.                                                   |
| Settings General          | 84%             | Shared row geometry; extra working local export is intentional.                                               |
| Providers                 | 83%             | Actual provider list differs; native CLI install/account flows unavailable.                                   |
| Composer menu             | 80%             | Working attachment/skill routes, explicit unavailable voice/side-question actions.                            |
| Browser pane              | 76% empty state | Interactive snapshot browser differs from static thumbnail; public-network restrictions can break rich sites. |

### Stop / resume

Stopped after validation and documentation. Current isolated review preview: **port 3010**, `.agentdesk/parity-round4`, env loading disabled, optional original demo data only. It is not authenticated public hosting. If asked to continue, read this checkpoint, `docs/PARITY.md`, `GAPS.md` and the security limits first. Remaining exact visual differences and unsupported services are not a completed native/account product. No new feature pass or live-model test is implied.

---

## Historical checkpoint — Round 3, 2026-12-03

**Round 3 pass completed; not exact full-product parity.** Work stayed on `fixed session branch` and the existing PR. No merge or new PR. Refetched the updated reference prompt and reviewed the full-size sources for each targeted supported-web gap. Each visual area has a capture, ledger entry and commit.

- Visual fixes: calendar-first schedule with working creation toolbar; original workflow template chooser/dotted canvas; anchored pins popup with jump/unpin instead of filtering the timeline; split provider/model popover with disabled unconfigured models; actual attachment cards/collapsible delivery details; expanded browser panel with ownership controls and return-to-chat.
- **Theming finished:** `src/tokens.css` is the single paint/font/radius/spacing/dimension/shadow/formula source, including the local browser playground. Shared identity assets are under `src/assets/`. Guard tests reject stray source colors and literal CSS design values. `docs/THEMING.md` explains palette/font/logo replacement and runtime geometry exceptions.
- **Behavior verified through Playwright:** create agent, send, queue two while busy, edit queued text, stop running turn, switch mock mode, create/assign/use skill, create/use memory, create/run routine and inspect actual delivery. Bounded mock fixture pacing makes the busy state observable without test-only queue writes. Mock context inspection consumes real assigned records, not invented reasoning. Pass/fail details and corrected failures are in `docs/QA.md`.
- **Credential failure behavior corrected:** assigned OpenRouter turns with a missing key now error in chat; rejected keys remain errors, no silent demo rerouting. Missing/rejected-key unit fixtures and a rendered HTTP-401 chat E2E pass. Live OpenRouter deliberately not attempted. Exact local commands and the three-step manual check are in `docs/LOCAL-RUN.md`.
- **Final validation:** `npm run check` passes (formatting, **44 tests / 14 files**, TypeScript and Vite build); **13/13 E2E pass** (2.1 minutes); `npm audit` reports **0 vulnerabilities**. No reference images are imported or bundled. The local `.env` stays ignored; no actual credential is claimed configured.
- **16 Round 3 screenshots** (including two behavior checks), manifest `artifacts/parity-round3/captures.json`. All targeted visual captures refreshed after token migration. Browser capture uses a genuine local Chromium playground and waits for readiness; no external page is fabricated. Original 90 Round 2 captures are retained as the unchanged-screen baseline.

### Current per-screen updates

Manual visual/interaction estimates, all partial; not measured pixel-diff scores. These supersede the corresponding Round 2 estimates below. Other screens retain their recorded Round 2 estimates/limitations; shell-only tabs remain low and unrated for missing content.

| Screen                                 | Estimate        | Remaining limitation                                                                                                         |
| -------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Schedule calendar                      | 78%             | Actual month/next-run records; no native drawn annotations or invented sample events.                                        |
| Routine create/edit                    | 80%             | Local server timer/Run now works; host must remain running.                                                                  |
| Workflow template chooser              | 82%             | Original card diagrams; external-tool templates explicitly unavailable.                                                      |
| Workflow blank/populated canvas        | 75%             | Real local DAG editing/runs; node/toolbar styling remains a web adaptation.                                                  |
| Pins popup (empty/populated)           | 87%             | Persisted pins/jump/unpin; exact native positioning/keyboard menus not claimed.                                              |
| Model/provider popovers                | 82%             | Real configured models/search/selection; effort/automatic fallback remain unavailable.                                       |
| Attachment cards                       | 80%             | Real local download links; native preview/drag workflows differ.                                                             |
| Delivery/tool timeline                 | 70%             | Real persisted provider/model/status/error; external tool-call events are unavailable, not a fabricated completed checklist. |
| Browser expanded surface               | 80%             | Full-viewport web panel; no OS window/PiP.                                                                                   |
| Browser takeover                       | 80%             | Real isolated snapshot ownership/click/type; not continuous video or autonomous provider browsing.                           |
| Mock queue/model/context/routine flows | PASS            | Deterministic mock only; no live-model semantic compliance claim.                                                            |
| Missing/rejected credentials           | PASS (fixtures) | Actionable errors; live OpenRouter not tested.                                                                               |

### Stop / resume

Stopped after the requested checks. If asked to continue, prioritize remaining supported-web details before new features: canvas node/toolbar density, complete attachment preview states, keyboard dismissal/focus behavior for non-modal popovers and more populated routine/calendar states. Autonomous external tool traces, issue/news/image templates, native windows/voice/permissions, cloud authentication, team/relay hosting, payment, folders/custom tabs and automatic agent reply forwarding remain explicit future-placeholder boundaries in `GAPS.md`. No exact match or complete native/account product is claimed.

Current isolated preview: port **3008**, `.agentdesk/parity-round3`, env loading disabled, optional generated review fixtures only. The preview is not authenticated multi-user hosting; do not put sensitive production data there.

---

## Historical checkpoint — Round 2 visual correction pass, 2026-12-03

**Correction pass finished; full product/visual parity is not complete.** Stayed on `fixed session branch`, retained the existing cumulative PR, no merge or new PR. Each of the nine requested sections was captured, logged and committed in order. Actual reference tree: 89 ui-tour + 52 real-run = 141 full-size PNGs; assets remain documentation-only.

- Removed the Chrome extension promo. Added 12 independent original procedural avatar silhouettes with validated IDs and unit/browser coverage. No reference logo, avatar or screenshot email is used in the UI.
- Refined onboarding, compact shell/list, More/Help, channel/member entry, create/edit/skills, chat actions/actual delivery status, browser launcher, all settings tabs and server menu. Local settings now opens directly from Server settings. Profile activity uses real stored local records, not invented token/cost/account metrics.
- **90 Round 2 captures** in `artifacts/parity-round2/`; manifest `captures.json`, repeatable section script `scripts/parity-round2.ts`. Onboarding recaptured in a fresh isolated workspace and chat recaptured after grammar fixes. Older 69 Round 1 captures are historical, not current acceptance evidence.
- **Validation:** 40/40 unit/integration tests across 13 files (including original silhouette validation); 11/11 production-browser E2E tests; TypeScript/Vite production build and full Prettier check pass. New E2E covers no extension promo, 12 selectable shapes, local/personal settings scopes, local profile boundaries and disabled hosted checkout. An initial new-test failure was a test setup omission (avatar picker closed); corrected by opening Change avatar before asserting choices.
- Exact parity is **not** claimed. Missing services stay future-placeholder; no false sign-in, purchases, team membership, permissions or live provider success. Live OpenRouter replies remain unverified in restricted egress; key is not claimed configured. Secret may only be configured in ignored local `.env`, never reconstructed or stored elsewhere.

### Remaining gaps / resume

Stop at this checkpoint unless asked to continue. Prioritize supported web visual gaps: routine calendar/template chooser, pins popup (currently conversation filter), model/provider popovers, attachment/tool timeline, browser fullscreen/takeover geometry. Folder/custom-tab persistence, automatic agent reply forwarding, live voice, account/email authentication, native OS integration, remote/team/relay hosting, billing and checkout remain unavailable. Many local settings tabs have only a navigation reference and intentionally sparse future-placeholder content; these have **not** been inflated to 70–80% complete. See `GAPS.md` and the current per-screen ledger in `docs/PARITY.md`.

Preview on port 3006 uses isolated `.agentdesk/parity-round2-2`, optional demo/review fixtures and disabled env loading. Do not reuse historical API 3001 for credential work. Never bundle build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM in app/build output.

### Current per-screen estimates

Manual visual/interaction estimates, not pixel-diff scores. All partial. Shell-only percentages do not rate missing content; unsupported populated journeys (live-provider chat, external website runs, native/hosted errors) remain unverified/not rated. Reference/capture links and individual caveats are in `docs/PARITY.md`.

| Screen/state                      | Estimate  |
| --------------------------------- | --------- |
| `onboarding-team`                 | 80%       |
| `onboarding-language`             | 75%       |
| `onboarding-signin`               | 70%       |
| `onboarding-unavailable`          | 70%       |
| `onboarding-code-unavailable`     | 60%       |
| `onboarding-create-empty`         | 80%       |
| `main-chat`                       | 83%       |
| `main-server-rail`                | 83%       |
| `main-compact-sidebar`            | 83%       |
| `main-expanded-sidebar`           | 83%       |
| `left-rail-more`                  | 85%       |
| `left-rail-threads`               | 80%       |
| `left-rail-workflows`             | 50%       |
| `left-rail-schedule`              | 55%       |
| `left-rail-usage`                 | 75%       |
| `left-rail-library`               | 80%       |
| `left-rail-providers`             | 70%       |
| `left-rail-marketplace`           | 75%       |
| `left-rail-crm`                   | 35%       |
| `left-rail-email`                 | 35%       |
| `left-rail-credits`               | 35%       |
| `left-rail-help`                  | 80%       |
| `left-rail-thread-created`        | 80%       |
| `sidebar-new`                     | 80%       |
| `sidebar-folder-unavailable`      | 60%       |
| `sidebar-channel`                 | 80%       |
| `sidebar-channel-search`          | 80%       |
| `sidebar-filters`                 | 80%       |
| `sidebar-edit-tabs`               | 60%       |
| `sidebar-context`                 | 80%       |
| `sidebar-unread`                  | 80%       |
| `editor-create`                   | 80%       |
| `editor-filled`                   | 80%       |
| `editor-created`                  | 80%       |
| `editor-settings`                 | 80%       |
| `editor-twelve-avatars`           | 85%       |
| `editor-settings-lower`           | 80%       |
| `editor-skills`                   | 80%       |
| `editor-skills-local`             | 80%       |
| `editor-skills-enabled`           | 80%       |
| `chat-mention`                    | 78%       |
| `chat-draft`                      | 78%       |
| `chat-add`                        | 78%       |
| `chat-hover`                      | 78%       |
| `chat-more`                       | 78%       |
| `chat-reply`                      | 78%       |
| `chat-pins`                       | 60%       |
| `chat-agent-exchanges`            | 75%       |
| `browser-launcher`                | 85%       |
| `browser-browser-empty`           | 75%       |
| `browser-files`                   | 75%       |
| `browser-threads`                 | 75%       |
| `browser-terminal`                | 25% shell |
| `settings-general`                | 85%       |
| `settings-appearance`             | 75%       |
| `settings-notifications`          | 60%       |
| `settings-voice`                  | 65%       |
| `settings-keyboard`               | 70%       |
| `settings-profile`                | 70%       |
| `settings-billing`                | 45%       |
| `settings-invite-friends`         | 40%       |
| `settings-mobile-connect`         | 25% shell |
| `settings-app-behavior`           | 60%       |
| `settings-dynamic-island`         | 55%       |
| `settings-agent-dock`             | 55%       |
| `settings-computer-use`           | 50%       |
| `settings-updates`                | 55%       |
| `settings-local-general`          | 80%       |
| `settings-local-providers`        | 70%       |
| `settings-local-personality`      | 25% shell |
| `settings-local-agent-defaults`   | 25% shell |
| `settings-local-memory`           | 55%       |
| `settings-local-vault`            | 55%       |
| `settings-local-browser-profiles` | 25% shell |
| `settings-local-routines`         | 50%       |
| `settings-local-sites`            | 25% shell |
| `settings-local-members`          | 35% shell |
| `settings-local-permissions`      | 25% shell |
| `settings-local-audit-log`        | 25% shell |
| `settings-local-storage`          | 25% shell |
| `settings-local-remote-desktop`   | 25% shell |
| `settings-local-import`           | 25% shell |
| `settings-local-transfer`         | 25% shell |
| `settings-local-experimental`     | 25% shell |
| `server-menu`                     | 75%       |
| `server-local-settings`           | 80%       |
| `server-team`                     | 35%       |
| `server-pricing-unavailable`      | 40%       |
| `server-roles-unavailable`        | 30%       |
| `server-remote-unavailable`       | 25% shell |

## Historical implementation and Round 1 notes

The dated results below are retained for history; the checkpoint above supersedes them.

Web-first implementation in the prescribed order. Percentages describe the **web slice**, not full product parity; see GAPS.md for omissions.

| Phase | Scope                          | Status                             | Web slice |
| ----- | ------------------------------ | ---------------------------------- | --------- |
| 1     | Core / SQLite / agents         | Complete (web core)                | 100%      |
| 4     | App shell                      | Complete (initial shell)           | 90%       |
| 2     | Chat / queue                   | Complete (FIFO web slice)          | 85%       |
| 3     | Provider runner                | Complete (demo subprocess)         | 90%       |
| 6     | Providers                      | Complete (compatible HTTP slice)   | 65%       |
| 7     | Channels / threads             | Complete (lead/mention routing)    | 75%       |
| 8     | Routines                       | Complete (server timer)            | 90%       |
| 10    | Memories / skills / vault      | Complete (local CRUD slice)        | 75%       |
| 5     | CLI / MCP                      | Complete (shared API adapters)     | 100%      |
| 9     | Browser                        | Complete (Chromium snapshot slice) | 70%       |
| 11    | Workflows                      | Complete (DAG web slice)           | 75%       |
| 12    | Settings / voice / marketplace | Complete (web preferences/catalog) | 70%       |
| 13    | Team / remote                  | Complete (honest capability UI)    | 25%       |

Phase 1 validation: 5 core tests pass; TypeScript passes; npm audit: 0 vulnerabilities.

Phase 4 validation: production build passes; live preview on 5173. Visual reference unavailable.

Phase 2 validation: 9 tests pass; production build passes.

Phase 3 validation: 11 tests pass; actual subprocess streaming/cancel tested; desktop screenshot captured at 1440×900; no browser errors.

Phase 6 validation: 14 tests pass, including real HTTP/SSE fixture and encryption authentication. Production build passes.

Phase 7 validation: 17 tests pass; production build passes.

Phase 8 validation: 19 tests pass; production build passes; timezone calculations and exactly-once one-shot delivery tested.

Phase 10 validation: 22 tests pass; encrypted vault metadata, dual-folder skill copies, modified-file refusal verified.

Phase 5 validation: 25 tests pass; CLI list and actual stdio MCP initialize succeed; production build passes.

Phase 9 validation: 27 tests pass, including real Chromium navigation, refs, input, screenshot and takeover guard.

Phase 11 validation: 30 tests pass; immutable run snapshots, stale revision refusal and approval state transitions tested.

Phase 12 validation: 33 tests pass; marketplace installs, settings validation, secret-free export verified. Production build passes.

Phase 13 validation: Team capabilities and invitation preview tested; local-owner and read-only role/access references, mobile web navigation and explicit remote/experimental unavailable boundaries implemented. This does not implement team authorization or remote access.

Final QA (2026-12-03): 36 unit/integration tests across 12 files; 9 production-browser E2E tests including real nested Chromium, mobile navigation, persisted forms, workflow approval, queue controls, and HTTP authentication/origin/validation boundaries. Providers and Settings pass axe WCAG A/AA and WCAG 2.1 AA automated audits (not a full accessibility certification). TypeScript and Vite production build pass. Nine screenshots in `artifacts/`; original reference archive unavailable (fetch returned HTTP 500), so pixel parity is unverified.

Final fixes: non-destructive partial-update schemas, serialized/trailing snapshot refresh, accessible explicit field labels, browser context/page launch deduplication and lifecycle cleanup, mobile menu behavior, per-turn provider attribution, CLI delivery-specific responses, and streaming UTF-8 decoder reuse. Prettier formatting is consistent across source and docs.

All 13 phases have a working web slice or an explicit unavailable boundary. Full specification parity is **not** complete. See `GAPS.md`, `docs/CAPABILITIES.md`, and `docs/RUNBOOK.md`. Next product work: authenticated multi-user/remote design and native wrapper/toolchain, then deferred provider/tool integrations; no payment or invitation service has been enabled.

## Reference parity correction — active

Priority changed: visual parity comes before any new product scope. Successfully fetched `docs-reference` into `refs/remotes/origin/docs-reference` without changing this session branch. Read both reference guides and opened all 36 sheets. Source images are documentation only and are not in the Vite dependency graph or build output.

First correction pass: neutral-dark 52px rail / optional 64px server rail / 280px sidebar / 34px header, compact list and pill composer; reference-aligned onboarding and inline creation; right-side autosaving agent settings; compact Skills dialog; full-height user/local settings with search and real navigation; Library files sidebar and Marketplace navigation; native/account controls retain explicit unavailable boundaries.

Validation: production build and 36 existing unit/integration tests passed. All nine browser tests passed after adapting selectors to corrected labels. Fixed a pre-existing conversation refresh bug that reset drafts/pinned state when an agent object refreshed. First Playwright comparison run captured 61 states in `artifacts/parity/`; subsequent layout corrections need regenerated captures. Percentages will be recorded per captured screen after that comparison, not inferred from old phase completion figures.

The notes above describe the first correction pass; the checkpoint below supersedes its pending capture/test counts. Exact visual/behavior parity is not yet achieved.

## Parity checkpoint — 2026-12-03

- Latest production capture run: **69 states**, `artifacts/parity/captures.json`. Reviewed the generated states and repeated corrections for provider status honesty, unsupported local-settings copy, embedded-page action visibility and reference-shaped usage totals.
- `docs/PARITY.md` now has the requested `screen | reference | ours | status` columns, linked captures, remaining mismatches, and explicit pending populated journeys across all 36 source sheets.
- Current validation: **39 unit/integration tests in 12 files; 10/10 browser E2E tests; production TypeScript/Vite build pass**. E2E includes axe workspace/settings, narrow navigation, draft retention across external refresh, inline autosave and settings focus wrap/Escape.
- OpenRouter is server-side and environment-managed, with fixture-tested streaming, key non-disclosure, read-only endpoint protection and correctly attributed missing-key demo fallback. Existing assignments survive that fallback. Live model replies remain **blocked/unverified** by restricted sandbox egress; no valid key is currently claimed configured. Do not reconstruct or fabricate the earlier key. Only a private ignored local `.env` is authorized for it.

The Round 1 per-screen estimates have been superseded by the Round 2 checkpoint at the top of this file and the historical baseline remains in `docs/PARITY.md`.

## Round 5 — active functionality work

Reference updated to `61eae05`; acceptance plan `plans/round-5.md`. Round 4 results above are historical, not validation of changed auth/features. A1–A3 first slice implemented: scrypt owner setup/login/logout/password change; expiring hashed sessions and CSRF, origin/host checks, persistent lockouts/rates; owner/admin/member/read-only deny-by-default authorization and per-agent snapshot/conversation checks; single-use expiring invite links, roles/grants/revocation and audit screen. Focused validation: **6 auth/migration tests passed**, TypeScript/build passed, **1 auth browser E2E passed**. Full audit suite still pending; no public-deployment certification claimed. Continuing B features immediately; no checkpoint stop.

Round 5 B/C implementation in progress: real SSE usage accounting, multimodal text/image parts with MIME/signature checks, BM25 reference memories, one-shot next-call steering; ZIP skill bundles with checksums and unsafe-path/bomb/modified-file refusal; @everyone routing and explicit summaries; structured bounded loops/groups, token-authenticated webhook/schedule triggers; owner-only approved argv MCP client; real folder/order management and browser dictation; secret-free validated backup/empty-workspace restore and retry/search commands. **85 tests currently pass** (including 19 new auth/context/reliability/integration tests); 200-agent/50-channel/20k-message fixture measured **65ms snapshot / 1ms search** against 1000ms/200ms budgets in one run. These are actual fixture results, not live-provider claims. New auth screens and trigger/team states are registered; focused layout review found and fixed oversized inherited auth headings, and a noninteractive rail tooltip intercepting the new Triggers button. Full layout/click/E2E still pending; continuing immediately.

Latest acceptance diagnostics: full layout **127 states × 3 sizes = 381 combinations, zero findings**; aggregate `npm run check` passed **89 tests / 20 files + build/format + 63 clean layout smoke combinations**, seeded snapshot **60 ms / search 1 ms** in that run. The complete click crawl is still running and found a real sign-out lifecycle error in Settings after the snapshot is cleared; guarded the optional snapshot and expanded the auth browser test to use the actual Sign out button. Review also found asynchronous file-input handlers reading `event.currentTarget` after await; captured the element before awaits and added real ZIP/backup file-input E2E. These final guards/new file-input test require the final rebuild and full rerun; do not mark the current diagnostic as passing. Bounded click-state concurrency to two to reduce peak Chromium memory without removing any state or control.

## Round 7 — web completion and desktop start (2026-12-03)

Reference `eec0fc9`, branch `fixed session branch`, PR #1. Implemented real library/storage, shared tables/relevance, saved tabs and recorded usage/CSV, per-user shortcuts/notification matrix/browser tones, token static sites, local invite/session flows, browser voice loop and teach replay, hash-pinned generic HTTP/argv connections, and opt-in bounded owner terminal. Added isolated TypeScript desktop shell/keyring/autostart/notify and unsigned desktop/container CI. No environment-managed provider path was replaced and no live key call made.

Source future-placeholder baseline **130 → 53** matching lines; each remaining line is dispositioned in `docs/ROUND-7-PLACEHOLDERS.md`, with concrete platform/service/style/security boundaries in GAPS. Unsupported controls are disabled. No OS-sandbox, hosted profile/referral, payment, real microphone, signed release or public-hosting success is invented.

Verified before final gates: new backend/security/usage/session tests pass, real local browser recording/replay/profile test passes, four browser feature journeys pass (stub speech cycle, persistent tables/token site, actual agent/tab drag/saved-query filtering, and recorded shortcut conflict/global/persistence behavior), desktop TypeScript/esbuild passes, both bundle health/session/web checks under Node pass, all-dependency audit zero. Earlier fast layout run: 123 combinations, zero findings. Targeted click caught an HTTP fixture pointing at a non-POST web root; fixture was corrected to an actual trusted argv response (not a production bypass).

### Round 7 final verification — complete

- Repeated final `npm run check` **PASS**: 127 tests / 25 files, format/type/web build, 123 smoke combinations / zero findings. Desktop TypeScript/esbuild PASS; all four new feature browser journeys PASS (44.7s). Logs `/tmp/round7-{check,desktop,features}-delivery.log`.
- Full E2E **30/30 PASS (38.8m)**, including all-state click **167 states / 686 enabled / 130 disabled / zero failures**. Full corrected layout **501/501 PASS, zero findings**, all 167 states at 1440×900, 1024×768 and 390×844. Durable reports/captures are tracked in `artifacts/`; final full layout log `/tmp/round7-layout-isolated-full.log`.
- Five initial unreachable fixture states repaired without dropping assertions or weakening production limits: fresh backend/auth per layout state, UUID data directories and deterministic ready playground setup. Targeted 9/9 layouts and three teach enabled controls also pass. No geometry finding remains.
- All/production dependency audits zero; performance fixture 66ms snapshot / 1ms search vs 1000/200ms budgets. unavailable **130 → 53**, every remainder concretely dispositioned. Ignored `.env` and environment-managed provider path untouched, no live secret calls.
- Container actual remote build/start/health **PASS** at `c9f20ea`, run [47340759367](https://github.com/DeepuExplainsAi/Agentdesk/actions/runs/47340759367), 1m20s. No local Docker claim.
- Native GUI/utility-process/keyring/installers **claimed/unverified**: runtime fetch failed, Xvfb absent, PR-only manual workflow dispatch 404. Builds/static tests and ordinary-Node bundle health are not native launch proof. No merge/tag used to bypass the branch restriction. Concrete B1–B3 and host-terminal isolation limits remain in GAPS/DESKTOP.
- Final documentation/evidence delivery is on `fixed session branch`, existing PR #1 only; no merge/new PR. No remaining web implementation/checkpoint task. Native platform/release verification is the explicit external-toolchain boundary, not a claimed completed release.

# Round 8 — active, continue through final gates

Reference `8aafe50`; plan `plans/round-8.md`, baseline 53 unavailable source lines. Initial pushed `9534d18` adds adapters/ACP, messaging/push/extension/backups, token appearance and extracted static JSX catalogs. Focused reach tests (including real HTTP/socket fixture APIs and 50 simultaneous streams) pass; 7 feature E2E pass (48.6s), including five new screen axe reviews, offline worker and real extension route grant/revoke. New layout diagnostics running; full check/E2E/layout not yet claimed. Languages are genuinely partial (core labels translated, longer descriptions English fallback); do not call complete localization done. ADAPTERS/PHONE/DESKTOP/SECURITY document real protocol/toolchain boundaries.

Tag desktop 47346034374 failed; fixed Windows path/mode/checkout assumptions from annotations. PR run 47348527534 actually packaged Linux and Windows and passed Linux Xvfb smoke; macOS capacity queued. Added Intel runner mapping and bounded annotations because full logs redirect to a host unavailable to this sandbox. Extension ZIP first CI green; new headless extension smoke CI awaits next push. Continue: verify new layout states, resolve all diagnostics, finish exact gap ledger and docs, full regression gates, final same-branch push/CI. No checkpoint stop or merge/tag/new PR.

## Round 8 resume here — full acceptance still running, not final signoff

Current pushed `79f11c5` after `e2cb869` (significant JSX whitespace repaired in 110 sites; public secret-free health probe exempted from remote app gate) and `63e4da1` (strict proxy socket-IP/fixed-origin policy, metrics, bounded messaging responses, update-check fixture). No source work is pending outside committed code; current dirty docs/evidence are expected.

- Process `complete-reach-acceptance-11f9dff2`: `/tmp/round8-check-final.log` **PASS 141 tests / 29 files + build/format/type + 138 smoke combinations / zero findings**; full E2E/click now running, `/tmp/round8-e2e-final.log`. Do not interrupt except a real failure. Registry 172 states, so full layout target 516 combinations.
- Process `complete-reach-layout-matrix-dcdf1c95`: full isolated-backend 3-size layout `/tmp/round8-layout-final.log`, still running. Earlier run was stopped after exposing real extraction whitespace regressions (`OpenBrowser` vs `Open Browser`); baseline-sensitive repair restores JSX whitespace, and an actual panel check now returns zero findings. Do not claim old failed/interrupted matrix passed.
- Latest focused feature suite **7/7 PASS (48.6s)**: prior four journeys plus new surface axe, actual offline worker and extension route grant/revoke. Actual loopback HTTP/WebSocket protocol fixtures pass. Load measurement in final aggregate: **50 concurrent streams ×30 chunks, 680ms, 11,816,960-byte RSS growth, peak50**, no text loss/reorder, budget256MiB. Seeded snapshot79ms/search1ms.
- Desktop **all three OS and artifacts PASS** at c446f80 in run47350096347; Linux Xvfb smoke PASS. Later e2cb869 run47352002652 Mac DMG failed `Unable to detach device cleanly … Resource busy` (annotations accessible). Added narrowly owned-output disk-image recovery + one bounded retry in79f11c5; new desktop unit passes **4/4** (total now142 tests, aggregate above ran before this extra build-only test). New run47353544646 pending, observe result. No unrelated disk detachment, failure suppression, tag or merge.
- Container79f11c5 run47353544336 PASS; unpacked extension headless + ZIP run47353544485 PASS. Earlier c446 extension smoke47350096218 PASS. Signing workflow configured but unrun, no signing secret/trust root, no live account calls.
- Partial scope is explicitly documented in current dirty GAPS: plain-text/unverified adapters, external messaging media/outbox/gateway resume, incomplete localization, limited palette contrast coverage, update design/staging rather than installed-app auto-update. Do not call these complete. Four catalogs now1177 keys (105 additional whitespace variants), only33/33/32 translated keys incl variants. Raw recursive unavailable count158 =14 TS/TSX +36 distinct catalog messages ×4; moving strings is not removing gaps. Inventory docs/ROUND-8-PLACEHOLDERS.md.
- Remaining: observe both active full runs, repair failures honestly and rerun affected/full gates as needed; verify latest all-three-OS CI; npm audits all/prod (currently0); update QA/PARITY/plan/PROGRESS/DESKTOP current exact results and GAPS counts; final format/diff/type/build tests as needed; small durable round8 verification index plus fresh captures; commit docs/evidence with hooks disabled, push this branch only, update existingPR1 and verify head/checks. No checkpoint stop.

### Latest live verification — supersedes previous running-process notes

The parallel full layout/E2E/current-check runs were stopped after real navigation/setup timeouts under memory pressure (~3.2GiB used of3.9GiB; three Chromium masters plus six fixture pages). They are **failed/interrupted diagnostics**, not acceptance passes. Disposable tagged orphans were cleaned (no user data/servers deleted), memory returned to ~1.3GiB. Serial process `serial-round-8-acceptance-82ef286a` is now the sole browser acceptance pipeline: check → desktop build → full E2E → full layout. Logs `/tmp/round8-{check,desktop,e2e,layout}-serial.log`. Do not start another browser suite concurrently. Observe actual exits and fix failures; continue without checkpoint stop.

Current CI79f11c5 is all green: desktop47353544646 (all3OS + artifacts/Linux smoke), extension47353544485 (actual unpacked headless worker/panel + ZIP), container47353544336. Earlier final/check141 and latest unit142 are passing partial evidence only; final serial results pending. Dirty docs include precise GAPS, QA pending tables, PHONE/ADAPTERS/native update limits and placeholder inventory158. Full matrix target172×3=516. No feature assertion/state removed.

### Current process correction — push permission regression

The first serial E2E crawl caught a genuine browser-console failure: direct PushManager.subscribe in private Chromium is unsupported. Stopped that run (not a pass), fixed explicit Notification.requestPermission before subscribing; denial now exits with a notice. Added browser denial/no-device/no-console regression to existing reach test. Focused3/3PASS27.8s. Screenshot review also caught cramped operations metrics: corrected five label spaces in all four catalogs. Committed/pushed941f257 (same branch); current CI container47360190249PASS, extension47360189986PASS, desktop47360190022running.

**Only active acceptance**: `final-serial-acceptance-5d7bb96a`, check → desktop build → full E2E → layout; logs `/tmp/round8-{check,desktop,e2e,layout}-complete.log`. Prior serial process stopped. Keep observing/fixing, no checkpoint. Full successful check had142tests/29files/138smoke, but new run is authoritative after permission fix.

### Observed full click pass

Authoritative current941f257 serial full crawl **172 states /704 distinct enabled /142 disabled /zero failures**,37.3minutes. No click error filtering/assertion relaxations. `/tmp/round8-e2e-complete.log` now advancing through embedded138-combination smoke layout before remaining browser journeys; full E2E exit and subsequent516-matrix still pending. Current CI941f257 all three desktop OS47360190022SUCCESS with unsigned EXE/DMG/AppImage +LinuxXvfb; container47360190249SUCCESS; extension47360189986SUCCESS.

`artifacts/round8-verification.json` created, expressly pending E2E/layout until observed. Docs dirty and current, must finalize based on actual exits and fresh screenshot review, commit/push, PATCH existing PR1 (gh pr edit fails on deprecated Projects), verify head/checks; no checkpoint stop. Sole active `final-serial-acceptance-5d7bb96a`.

### Full E2E observed PASS

Current941f257 **33/33PASS47.5minutes**, no skipped/retried/flaky tests. Includes complete click172states704enabled142disabled0failures37.3minutes and138smoke0findings6.1minutes;3new reach browser journeys and all retained regressions pass. `/tmp/round8-e2e-complete.log`. Sole pipeline `final-serial-acceptance-5d7bb96a` now running full layout `/tmp/round8-layout-complete.log`,172×3target516, first45combinations0. Do not restart or overlap another browser suite. Finish actual full matrix, inspect fresh final screenshots, finalize docs/verification/plan, format/diff/secret-ignore/audit, commit/push same branch no attribution, PATCH PR1, verify current source/head/checks.

### Exact-source copy-boundary correction — current authoritative process

Fresh1440 screenshots caught merged new action labels (`Detect and inspectClaude Code`, revoke/test IDs). Added11trailing catalog spaces in all4locales plus an explicit boundary regression (catalog tests3PASS). Corrected stale Team phone/extension preview descriptions without inventing install detection or changing unavailable managed-install control. Committed/pushed**d29633c**. No other application changes intended before final acceptance.

Stopped prior full layout (all observed0, interrupted not fullPASS) to make final evidence exact-source. Previous941f257 E2E33/33PASS47.5min/click172/704/142/0 remains true but now historical. **Sole authoritative process** `final-exact-source-verification-fc77300b`: check → desktop build → fullE2E → full516layout. Logs `/tmp/round8-{check,desktop,e2e,layout}-exact.log`. Expected143tests/29files after new label-boundary unit. No additional browser suite in parallel. All prior processes stopped.

Remaining: observe actual exits and repair real failures only; finalize `artifacts/round8-verification.json`, current QA/PARITY/plan/progress totals and placeholder Team description; final screenshot review desktop+phone; remove stale error diagnostic captures only after full passes; format/diff/audits/secret-ignore; commit/push docs+evidence same branch with hooks disabled; PATCH PR1 and verify current head/checks. No checkpoint stop; do not falsely present previous source pass as final.

### Latest exact-source observed gates

Source d29633c check **143tests/29filesPASS +format/type/build +138smoke0findings**, desktop buildPASS; exact-source full click **172states/699distinct enabled/140disabled/0failures41.8minutes** (record actual inventory, not previous704/142). E2E remaining journeys running after embedded smoke PASS; current `/tmp/round8-e2e-exact.log` through21tests allpass, no failures/retries. Sole process `final-exact-source-verification-fc77300b` still advancing to full516matrix automatically. Current-source CI all3desktopOS47371695505SUCCESS, extension47371696158SUCCESS, container47371695478SUCCESS. Exact performance85ms snapshot/1ms search;50concurrent×30 peak50/all50complete491ms/RSS+13,795,328bytes (budget256MiB). Final docs/verification/push/PR still to do after actual full exits and fresh screenshots.

### Final crawl/E2E totals correction (after actual suite exit)

Source d29633c **33/33PASS52.2minutes**, no skips/retries. Final saved crawl report **172states/704enabled/142disabled/0failures41.8minutes**. Earlier699/140 was read while the report was still accumulating final state outcomes, NOT the final count. Use completed704/142 only. Full layout `/tmp/round8-layout-exact.log` now355lines through narrow viewport, all observed0. Desktop adapter/action-label and messaging screenshots reread fresh; corrected word boundaries visible, no new design. Exact source immutable since d29633c. Keep finalizing after matrix exit.

## R17 combined settings/surfaces sweep — verification in progress

The earlier counts above are historical, not this round's acceptance receipt.
Work remains on the current session branch and draft PR #4. No merge or
ready-for-review operation is authorized.

Implemented locally in this pass: generation-authorized browser close completion;
managed-skill destination collision preflight; bounded question announcements;
validated encrypted named provider key accounts and per-agent exposed models;
retained provider context policy and compaction lifecycle; per-provider execution
serialization; retained model availability; effective timezone/agent/concurrency/
plan/steer defaults; bounded memory retrieval and local background proposals with
owner approval; shared dock/island event projection and persisted previews;
promo dismissal and update-page route; dependency-validated import selection and
separate three-step transfer explanation; storage attribution and real freed-byte
reporting; experimental execution gating and remote address copy.

Required work still incomplete is explicitly listed in
[`GAPS.md`](GAPS.md#r17-remaining-acceptance-boundaries) and the
[`R17 gap matrix`](artifacts/round17/gap-matrix.md). In particular, serialization
is not persistent process reuse, a preview is not a native overlay, discarded-file
cleanup is not active-log rotation, and encrypted key storage is not a plaintext
agent-readable file grant. No merge-ready claim is made by this progress entry.

Fresh full verification is running against the worktree; failed receipts are kept
under ignored `.agentdesk/round17/`. Final head, hosted checks, complete layout/
control results and fresh automated review dispositions remain pending.

### R17 automated review follow-up — still incomplete

The automated review on the previously pushed implementation returned twenty
actionable inline findings and an execution-lease architecture issue. The
follow-up patch contains targeted fixes and the dispositions table; one
scheduling timezone boundary remains explicitly partial. Local format,
351 unit tests, 37 offline contracts, web and desktop builds passed on the
updated source; the full browser/layout/control sweep is still running. Earlier
interrupted attempts are not passes. The existing OCR table describes older
bytes, not the current worktree. Hosted checks and independent review of the
follow-up head remain pending. No readiness claim.

The second automated review found orphaned routine results and inherited runner
pipes could block recovery, plus a portable path issue. Regressions reproduced the
first two before correction; focused tests pass after the fixes. The interrupted
browser sweep is not a pass. A new full-source sweep and a third automated review
remain pending; required scope gaps and the absent private-value audit still block
readiness.

The third automated review identified test-fixture cleanup on a hang and a
cancellation window before command spawning. The subsequent patch adds bounded
fixture cleanup and guards cancellation both after compaction and before spawn;
a direct pre-abort regression reproduced the spawn and passes after correction.
Independent review of the subsequent patch remains pending, as do the full
browser, layout and control results. The review-loop limit is reached; this is
not a readiness claim.

## Trust round

The two inherited runner/context findings and migration-order regression are addressed with focused tests; required trust-round capabilities and full acceptance remain incomplete in `artifacts/trust-round/gap-matrix.md`.

Runtime round: public model-list validation and history-revision races have focused regressions; process-tree containment, native runtime/browser surfaces and complete acceptance remain open.

## R19 + R20 + R21 batch — plan (2026-12-03)

Scope source: the batch message in this session. Naming: resolved. plans/feature-packs-r16-r25.md
now calls its old PACK 4–6 "Plan PACK 4–6" and says they carry no R19–R21 ID. Feature list:
artifacts/r19-21/feature-list.json. Each item: red test, green fix, commit, push, then its
feature item is updated with passes and evidence.

Closures first:

- [ ] C1 Leftover scan on macOS and Windows. Test: a darwin-only test for the `ps` marker scan; a win32-only test for the stated Windows behaviour; the Linux test stays.
- [ ] C2 Manual release of a held lease: one button, one command, actor recorded in the audit log. Test: command test for the record and the refusal to release for non-owners; a UI check in the browser.
- [ ] C3 Save merges into the stored map. Test: a malformed row from another window survives a save (tests/browser-failed-messages.test.ts).

R19 — runtime, browser, packaging:

- [ ] R19-1 One provider process serves many turns; backoff restart; health state. Test: a fixture process reused across two turns, then killed to see the restart delay and the health value.
- [ ] R19-2 Provider install, update, remove: checksum, temp dir, group kill, accounts kept. Test: a local fixture archive with a known checksum; a wrong checksum is refused; remove keeps accounts.
- [ ] R19-3 Device-code sign-in with redacted logs. Test: a local fake device-code server; the code shows, polling stops, no token in logs. No real provider is called.
- [ ] R19-4 Browser tabs as views with separate profiles; take-over; teach replay from a clean profile. Test: two-tab cookie separation and replay in a browser run.
- [ ] R19-5 Build artefacts per OS, release feed, update defers restart while a question waits. Test: Linux artefact built here; Windows and macOS artefacts need their own hosts and are reported open.
- [ ] R19-6 Analytics: anonymous install id, opt-in, one product number. Test: nothing is sent before opt-in; the number counts accounts with a successful turn. No external endpoint is contacted.

R20 — parity and failure polish:

- [ ] R20-7 Visual pass at 100% and 125%, screenshot per surface, viewed by eye.
- [ ] R20-8 Failure behaviours a–h, one behaviour test each.
- [ ] R20-9 Click-through on a fresh profile: every visible control pressed and recorded; each one fixed or made an honest Coming soon.

R21 — trust spine:

- [ ] R21-10 One append-only audit log: time, agent, surface, action, target, decision, outcome, redacted arguments. Test: a record for each risky action; UPDATE and DELETE refused.
- [ ] R21-11 Permission gate in the main process: allow, ask, deny per agent and folder. Test: deny blocks and records; ask shows a prompt and records the answer.
- [ ] R21-12 Diagnostics export with redaction, per-agent usage, what-did-it-do screen. Test: export contains no secret; the screen lists one turn.
- [ ] R21-13 OS secure store, no secret in logs or errors, one vault line. Test: a secret-string scan of log and error output.

Gates at the end of the batch: unit suite, runner suites, `npm run build`, `npx tsc --noEmit`, `npx prettier --check`, the init script basic check, the containment script.

## Inventory crosswalk progress

- Chunk 1 (file 02 Action IDs 1-250): docs/blueprint-crosswalk.md written. Totals: REAL 0, MOCK/STUB 0, MISSING 0, UNPROVEN 250. Phases P1 16, P2 36, P3 187, P5 11.
- Chunk 2 (IDs 251-504): not yet committed.
- Files 00, 01, 03 and 04: not started. Phase definitions P1-P5 as given by the user.

- Chunk 2 (file 02 Action IDs 251-504): written to docs/blueprint-crosswalk.md. File 02 totals: REAL 0, MOCK/STUB 0, MISSING 0, UNPROVEN 504. Phases P1 61, P2 38, P3 393, P4 1, P5 11.

- File 00 group 1 (items 1-100): appended to docs/blueprint-crosswalk.md. UNPROVEN 100. Phases P1 7, P2 7, P3 77, P4 1, P5 8.

- File 00 group 2 (items 101-200): appended. UNPROVEN 100. Phases P1 15, P2 4, P3 75, P4 4, P5 2.

- File 00 group 3 (items 201-281): appended. UNPROVEN 81. Phases P1 16, P2 3, P3 57, P4 1, P5 4. File 00 totals: UNPROVEN 281; P1 38, P2 14, P3 209, P4 6, P5 14.

- Section 1 verification (file 02, 55 IDs): REAL 1, MOCK/STUB 4, MISSING 43, UNPROVEN 7. Control path Yes 1, Partial 17, No 37. Needs a test queue 6. Sections 2-10 and file 00 not yet checked.

- Section 2 screens 2.1 to 2.6 (119 IDs): REAL 0, MOCK/STUB 0, MISSING 93, UNPROVEN 26. Control path Yes 12, Partial 53, No 54. Screen 2.4 (65 IDs): MISSING 49, UNPROVEN 16, no REAL row (no driving test runs in this sandbox). Needs a test queue 26 (file 02 total). Section 3 verified: IDs 1-51 (see the section 3 bullet at the end of this file).

- Section 3 screens 3.1 to 3.6 (51 IDs, printed order): REAL 0, MOCK/STUB 0, MISSING 45, UNPROVEN 6. Control path Yes 7, Partial 16, No 28. Each MISSING row has a build note (45 of 45). Needs a test queue 32 (file 02 total; 6 added in section 3). Chunk commits ce90dfc (IDs 1-20), 6cbef1f (IDs 21-40), 1787dbd (IDs 41-51). Totals block recomputed from the table: File 02 REAL 1, MOCK/STUB 4, MISSING 181, UNPROVEN 318; verified 225 (Yes 20, Partial 86, No 119). Section 4 not started; waiting for the go-ahead.
- Section 4 screen 4.1 Workflows, IDs 1-20 (chunk 1 of 4): MISSING 19, UNPROVEN 1 (workflow.versions.restore, queued), REAL 0. Control path Yes 2, Partial 16, No 2. Every MISSING row has a build note. Commit chunk: 'Section 4: screen 4.1, IDs 1-20'. Rows 21-80 pending.
- Section 4 IDs 21-40 (chunk 2 of 4; 4.1 IDs 21-28, 4.2 IDs 29-39, 4.3 ID 40): MISSING 18, UNPROVEN 2 (workflow.node.condition.configure, workflow.node.approval.configure; the approval row is queued), REAL 0. Control path Yes 1, Partial 16, No 3. Commit chunk: 'Section 4: screens 4.1 to 4.3, IDs 21-40'.
- Section 4 IDs 41-60 (chunk 3 of 4; 4.3 IDs 41-50, 4.4 IDs 51-55, 4.5 IDs 56-60): MISSING 20, UNPROVEN 0, REAL 0. Control path Yes 0, Partial 7, No 13. No new queue rows. Commit chunk: 'Section 4: screens 4.3 to 4.5, IDs 41-60'.
- Section 4 IDs 61-80 (chunk 4 of 4; 4.5 IDs 61-65, 4.6 IDs 66-70, 4.7 IDs 71-74, 4.8 IDs 75-80): MISSING 20, UNPROVEN 0, REAL 0. Control path Yes 0, Partial 11, No 9. No new queue rows. Commit chunk: 'Section 4: screens 4.5 to 4.8, IDs 61-80'.
- Section 4 complete (80 IDs, 4.1 to 4.8): REAL 0, MOCK/STUB 0, MISSING 77, UNPROVEN 3. Control path Yes 3, Partial 50, No 27. Queue 34 rows. Every MISSING row has a build note (77 of 77). Close-out covers the totals block, tray notes (#217, #220) and the build note for #251.
- Section 5 (3 IDs, #306-308): MISSING 3, UNPROVEN 0, REAL 0. Control path Yes 0, Partial 2, No 1. Build notes 3 of 3. Chunk 1 commit: 'Crosswalk verification: sections 5 to 8, IDs 306-325'.
- Section 6 (41 IDs, #309-349): MISSING 41, UNPROVEN 0, REAL 0. Control path Yes 0, Partial 20, No 21. Build notes 41 of 41. Chunk 1 covered #309-325; chunk 2 commit 'Crosswalk verification: sections 5 to 8, IDs 326-345' covered #326-345; chunk 3 commit 'Crosswalk verification: sections 5 to 8, IDs 346-364' covered #346-349.
- Section 7 (10 IDs, #350-359): MISSING 10, UNPROVEN 0, REAL 0. Control path Yes 0, Partial 6, No 4. Build notes 10 of 10.
- Section 8 (5 IDs, #360-364): MISSING 4, UNPROVEN 1 (sidepanel.close, #362, queued), REAL 0. Control path Yes 1, Partial 2, No 2. Build notes 4 of 4.
- Sections 5 to 8 close-out: 59 IDs, REAL 0, MOCK/STUB 0, MISSING 58, UNPROVEN 1. Control path Yes 1, Partial 30, No 28. Queue 35 rows.
- Row 217 (tray open, section 3) Control path changed Yes to Partial, commit 'Crosswalk verification: section 4, ID 217 control path to Partial'.
- Whole table after sections 5 to 8: 364 verified (REAL 1, MOCK/STUB 4, MISSING 316, UNPROVEN 43; Yes 23, Partial 167, No 174). Not checked: 140 (#365-504).
- Section 9.1 (69 IDs, #365-433): REAL 1, MOCK/STUB 22, MISSING 32, UNPROVEN 14. Control path Yes 15, Partial 40, No 14. Chunk commits: 'Crosswalk verification: section 9.1 Personal Settings, IDs 365 to 384' (35a65bd), IDs 385 to 404 (9dbe587), IDs 405 to 424 (dd9cc4c), IDs 425 to 433 (9e538fc). Queue +14.
- Section 9.2 (32 IDs, #434-465): MOCK/STUB 5, MISSING 20, UNPROVEN 7. Control path Yes 7, Partial 20, No 5. Chunk commits: IDs 434 to 453 (db5b8fb), IDs 454 to 465 (5f9b7fa). Queue +7.
- Section 9.3 (16 IDs, #466-481): MISSING 15, UNPROVEN 1 (agentsettings.usage.inspect, #481, queued). Control path Yes 7, Partial 7, No 2. Commit 'Crosswalk verification: section 9.3 agent settings, IDs 466 to 481' (36d89f9). Queue +1.
- Section 9.4 (5 IDs, #482-486): MISSING 5. Control path Yes 0, Partial 2, No 3. Commit 'Crosswalk verification: section 9.4 channel settings, IDs 482 to 486' (e1cd432).
- Section 9 phase correction: #452 (7edc398) and #453 moved to P2, the sandboxed browser phase. #429 and #470 were already P2.
- Sections 9 close-out: 122 IDs, REAL 1, MOCK/STUB 27, MISSING 72, UNPROVEN 22. Control path Yes 29, Partial 69, No 24. Every MISSING row has a build note (72 of 72). Queue 57 rows.
- Whole table after section 9: 486 verified (REAL 2, MOCK/STUB 31, MISSING 388, UNPROVEN 65; Yes 52, Partial 236, No 198). Not checked: 18 (#487-504). Section 10 has not been started.
- Section 10.1 (12 IDs, #487-498): MISSING 12. Control path Yes 3, Partial 6, No 3. Chunk commit 'Crosswalk verification: section 10.1 customizable shortcuts, IDs 487 to 498' (4284fb7). Queue +0.
- Section 10.2 (4 IDs, #499-502): MISSING 3, UNPROVEN 1 (shortcut.fixed.zoom, #502, queued). Control path Yes 1, Partial 3. Chunk commit 'Crosswalk verification: section 10.2 fixed shortcuts, IDs 499 to 502' (253ded6). Queue +1. Phase P2 for 499 and 502.
- Section 10.3 (2 IDs, #503-504): MISSING 2. Control path Yes 1, Partial 1. Chunk commit 'Crosswalk verification: section 10.3 specialized shortcuts, IDs 503 to 504' (513455d). Queue +0.
- Section 10 close-out: 18 IDs, REAL 0, MOCK/STUB 0, MISSING 17, UNPROVEN 1. Control path Yes 5, Partial 10, No 3. Every MISSING row has a build note (17 of 17). Queue 58 rows.
- Whole table after section 10: 504 verified (REAL 2, MOCK/STUB 31, MISSING 405, UNPROVEN 66; Yes 57, Partial 246, No 201). Not checked: 0. File 02 registry complete. File 00 inventory (281 items) not started.

- File 00 part 1 (items 1-100 of 281): graded. REAL 0, MOCK/STUB 2, MISSING 96, UNPROVEN 2. Control path Yes 2, Partial 51, No 47. Phases P1 2, P2 14, P3 63, P4 2, P5 19. Every MISSING row has a Build note (96 of 96). Queue 60 rows (+2: inventory.42, inventory.53).
- File 00 part 1 chunk commits: items 1-14 (a3dad3f), 15-39 (d74fedd), 40-52 (c578fca), 53-69 (abf4eb7), 70-72 (21ac970), 73-100 (6737621). Totals commit d35cb2d. Verification on d35cb2d: npx tsc --noEmit rc 0, 0 errors. npx vitest run at 11:19:51 UTC, 133.74 s: 190 files passed, 625 tests passed, 2 skipped (627 total), matching the baseline. The close-out commit changes docs only.
- The earlier line "File 00 group 1 (items 1-100)" above records the placeholder state before part 1 and is superseded by this entry.
- Items 101 to 281: not started.
- File 00 part 2 (items 101-200 of 281): graded. REAL 0, MOCK/STUB 0, MISSING 100, UNPROVEN 0. Control path Yes 17, Partial 51, No 32. Phases P1 5, P2 12, P3 80, P4 1, P5 2. Every MISSING row has a Build note (100 of 100). Queue unchanged at 60 rows; part 2 has no UNPROVEN rows. 23 phases changed from the placeholder, each with a stated cause in GAPS.md.
- File 00 part 2 chunk commits: items 101-111 (bc724f0); item 110 control path (a8e28ce); items 112-122 (4b49abb); phase fix for 101, 114, 131 (58e40dd); items 123-149 (1cb13b1); items 150-175 (ae78b43); items 176-200, the control path check and group totals (609daf3).
- File 00 part 2 checks at 609daf3: npx tsc --noEmit rc 0, 0 errors, 17 s (11:53:30 UTC). npx vitest run 11:53:49 to 11:56:03 UTC, 134 s: 190 files passed, 625 tests passed, 2 skipped (627 total), rc 0, matching the baseline.
- File 00 part 3 (items 201-281 of 281): graded. REAL 0, MOCK/STUB 0, MISSING 68, UNPROVEN 13. Control path Yes 0, Partial 50, No 31. Phases P1 17, P2 5, P3 53, P4 0, P5 6. Every MISSING row has a Build note (68 of 68). Queue 73 rows (+13: inventory.204, 213, 234, 242, 243, 244, 247, 248, 250, 255, 261, 263, 267).
- File 00 inventory complete: items 1-281 graded, no "Not checked" rows. Spec files 01, 03 and 04 are not started.
- File 00 part 3 commits: rows and group totals for items 201-281 (one commit), then this close-out (a second commit). Hashes are in the final report.
- Pre-flight: local HEAD 1659170 was reset to origin 29996ab with --mixed. Working-tree content kept; pre-reset state saved as a local backup commit, 402ee22.

- Spec file 01 (117 rows, sections 1 to 8): graded in five commits (7b789f0, 8c6d207a, f1572989, f9dfd8ce, 256e7fb) with the Phase B correction at e7658c4. MISSING 110, UNPROVEN 7 (rows 16, 68, 76, 84, 92, 93, 97), REAL 0, MOCK/STUB 0. Phases P1 37, P2 30, P3 40, P5 10. Control path Yes 0, Partial 52, No 65.
- Spec file 03 (127 rows, sections 1 to 5): rows in 39a4f8f, 1c1334e and fd9decf; totals in ec181c7; row 9 build note in cba9d7d. MISSING 127, REAL 0, UNPROVEN 0. Phases P1 62, P2 4, P3 49, P4 5, P5 7. Control path Yes 1 (row 9, the migrations log, MISSING because applied_at is INTEGER where the spec says TEXT), Partial 85, No 41.
- Spec file 04 (100 rows, sections 1 to 10): rows in 8c4203f, 252a70d and 8d0665c; sections 9 and 10 with totals in f83495d. REAL 1 (row 37, provider 500 to 599 classification, tests/provider-failure-neutral.test.ts), MISSING 99, UNPROVEN 0. Phases P1 12, P2 16, P3 54, P5 18. Control path Yes 1 (row 37), Partial 43, No 56.
- Checks for the three files: row numbers run continuously; section counts equal the map for files 03 and 04 (file 01 counts sum to 117); every MISSING row has a Build note; every UNPROVEN row has a question and one queue entry (file 01 rows 16, 68, 76, 84, 92, 93, 97 queued as architecture.N); each totals block matches its rows; no row says "Not checked".
- Legend: the blueprint legend now states that all five spec files are audited.
- Typecheck: npx tsc --noEmit returned 0 errors after Phase C (which covers Phase B) and again after Phase D.
- Full unit suite at f959404 (10:29:00 to 10:31:07 UTC, 126 s, exit 0): 190 files passed; 625 tests passed, 2 skipped (627 total). Matches the baseline; delegation 1440 did not fail in this run.
- Re-run for the final record at aea2742 (14:00 to 14:01 UTC, 141 s, exit 0): 190 files passed; 625 tests passed, 2 skipped (627 total). Typecheck `npx tsc --noEmit` at 13:58 UTC returned exit 0 with no output. The earlier 10:29 run and this re-run agree.
