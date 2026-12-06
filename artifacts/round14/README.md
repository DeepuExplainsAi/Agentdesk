# Round 14 — local verification follow-up

**Not a full behaviour-parity or external-service PASS.** The original missing-dependency blocker is resolved. This receipt replaces the initial draft's unexecuted application gates; historical failed attempts are retained below rather than relabeled as successes.

## Executed gates

| Gate                               | Actual result                                                            | Receipt                                                    |
| ---------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------- |
| Locked dependencies                | PASS,445 packages; npm ci --ignore-scripts --no-audit --no-fund          | Dependency scripts intentionally not run                   |
| Full unit/integration suite        | PASS,226 tests/48 files                                                  | unit-tests.txt                                             |
| Dependency-free contracts          | PASS,37 tests                                                            | offline-tests.txt                                          |
| Web build                          | PASS, TypeScript noEmit plus production Vite                             | build.txt                                                  |
| Desktop compilation/bundle         | PASS                                                                     | desktop-build.txt; not a native GUI/installer run          |
| Formatting                         | PASS                                                                     | format.txt                                                 |
| Functional browser regressions     | PASS,51 tests/0 retries in one final stable-source run                   | browser-regressions.txt; global crawl/smoke tests excluded |
| Focused depth/team browser         | PASS,2 tests/0 retries; also included in the51                           | focused-browser.txt                                        |
| Trace/quiet/reported limits/Arabic | PASS at three widths; steps stay visible across real snapshots           | trace-visibility.txt; details/                             |
| Targeted layouts                   | PASS,21 states/viewports,0 findings                                      | layout-results.json, layout.txt                            |
| Baseline captures                  | PASS,21 captures                                                         | before/results.json                                        |
| Candidate surfaces                 | PASS,21 captures; geometry/axe clean                                     | after/results.json                                         |
| Private-value scan                 | Exit1, audit could not complete; no actual local private value available | private-audit.txt; **no clearance**                        |

The final51-test functional run includes the depth, authenticated Team, trace/quiet/limits/Arabic and corrected prior-round regressions. Details/RTL add six screenshots. Do not infer a complete global control crawl or full layout-smoke matrix from the targeted21count.

## What was actually verified

- Routing rules/strict lead replies, serialized Core fan-out/idempotency, per-member roots/assignments, latest-request resume and cursor-frozen packets. Added literal Unicode/regex-name regressions.
- Actual local Chromium page: visible consent rejection only, human focus excludes automatic actions, challenges report checking/needs-user without solving, popup opener/adoption, scrubbed metadata and private-profile save refusal.
- Persisted trace ordering and database reopen;200-step cap and reverse completion; no argument values in stored shapes. Quiet completion finalizes suppression and preserves unread; preview contracts exclude pending/quiet messages.
- Fake executable activation/pin hashes/tamper/blocklist/hold/rollback; no real downloadable runtime is supplied.
- Loopback HTTP refresh before invoking an actual MCP fixture child; child sees the refreshed account fingerprint, another account stays unchanged, mismatched member target is refused, sign-out sends best-effort revocation and removes local secrets. Refresh/sign-out race and malformed/network/invalid-grant outcomes have separate contract tests.
- Three real authenticated local sessions: private direct message isolation, dedupe, busy/typing, read-only refusal, UI read cursor, peer-switch draft clearing and reload persistence. Ledger tests additionally cover expiry and database reopen.
- All catalog/interpolation checks; eight added language choices reload with root lang/dir and Arabic RTL. This proves selection mechanics, **not full prose translation**.
- Reported-limit contracts reject missing/invalid/stale/future reports and retain a genuine zero. No real provider allowance or billing quota is invented.

No external provider or account calls were made. Dependency downloads and source-control delivery are not real-service acceptance. Local fixtures use disposable accounts, processes and ignored databases; no private credential is required.

## Capture provenance and scope

Baseline:639f9b95e2640f9d44a2bf2860dfdb790793e5ed, extracted using git archive to ignored .agentdesk/r14-baseline, with its **own npm run build**. Only the capture test/catalog/server/geometry harness was copied after that build. No source-branch switch, no candidate UI labeled as before.

Seven surfaces at1440/1024/390: chat, appearance, team, browser, runtime manager, account approval and usage. Candidate Team capture scrolls to the new direct-thread section so the added control is actually visible; baseline has no such section. Other screen state/fixture content is local, not real account data. Geometry and axe assertions are automated checks, not proof of semantic completeness. Details/RTL captures, when successful, are additional fixture checks and are not included in the21surface total.

## Bugs and failed attempts, preserved

1. The initial dependency-free syntax receipt missed a real TSX missing brace in TeamDepth. Actual compiler/build found it; corrected and rebuilt. The refreshed syntax-only receipt remains checks.json with its explicit limitation; the actual application compiler is the authoritative TSX/type gate.
2. Formatting shared tokens drifted the generated extension theme. Regenerated via scripts/reach-assets.ts, then the exact-source test passed.
3. Trace duration had an unextracted literal unit. Extracted into all12catalogs; did not relax the localization guard. Full units now pass.
4. The capture harness initially referenced an unregistered state, then attempted to reopen an existing busy browser fixture tab. Registered depth-chat and reset fixture tabs between viewport visits; no forced clicks or skipped checks.
5. The first broad browser run was stopped during the exhaustive global control crawl. It was **not completed or passed**. The functional regression command excludes that crawl and the global layout-smoke test; targeted layouts are separate.
6. One parallel Playwright run cleared another run's output scratch directory, causing ENOENT trace errors in the usage test. Subsequent parallel runs use separate ignored output directories; the affected test is rerun rather than counting the failed attempt as PASS.
7. The old command fixture reported tools even when toolsAllowed=false, causing the automatic review fixture to be correctly rejected. Made the fixture honor the protocol and added a deliberately noncompliant mode to verify refusal. The application guard is unchanged.
8. The locale journey expected an obsolete connector description removed in the previous round. Updated to the current authored description, retaining all language/machine-value/accessibility checks.
9. New UI harnesses initially assumed selected-page persistence on reload or ignored the phone sidebar overlay. Tests now explicitly navigate back to Team/select chat after resize; no application assertions or layout detectors were disabled.

10. A production rebuild was incorrectly started while the first broad browser run was active. Clearing dist interrupted a continuation fixture navigation. The affected scenario passed when rerun against a stable build; final51-test browser verification passed without concurrent builds.
11. The CRM regression expected the old customer-count label. Updated to the current explicit local-customer label while retaining the real API count, create and persistence assertions.
12. Screenshot inspection caught a genuine UI issue missed by DOM-count assertions: unrelated snapshots collapsed expanded run details. Disclosure choices are now retained by message/run ID across snapshot replacements and reset on conversation changes. The browser test forces a real snapshot refresh and asserts step visibility after both refresh and accessibility analysis.

13. A later full functional run exposed a real mail-tag draft race: the async mark-read response replaced a newer manual tag edit. Initialize the tag draft before awaiting the read and ignore stale selection responses. The regression deliberately delays the read response, edits tags, then verifies the edit survives, saves and persists through IMAP fixture sync. It failed against the old build and passed against the fixed build; the entire51-test final functional run then passed.

## Reproduce

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run format:check
npm run test:depth:offline
npm test
npm run build
npm run desktop:build
npx playwright test --retries=0 --grep-invert 'every distinct enabled button/menu item|registered layout smoke states'
npm run layout:audit -- '--only=^(depth-chat|settings-appearance|populated-team|browser-populated|command-provider-manager|mcp-agent-approval|populated-usage)$'
```

Run Playwright serially, or provide a unique --output directory per parallel invocation. Baseline mode must run against the separately built baseline, never this candidate.

## Still not accepted

- Eight added catalogs retain substantial English prose with a visible fallback disclosure; full translation remains incomplete (config/locale-coverage.json).
- No complete fresh global enabled-control crawl/full smoke-layout matrix; targeted counts are not global coverage.
- No actual private-value clearance; unknown-secret/OCR/remote-log/publication review remains independent.
- Managed runtime registry intentionally empty. Native desktop GUI/installers and container build/health were not executed locally; Electron binary/Docker are absent here. Hosted checks on the original draft failed; a source fix does not retroactively clear those checks.
- No real provider, mail, authorization, push, messaging or account acceptance. Draft PR remains open; no merge.
