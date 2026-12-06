# R15 verification receipt

## Scope

Review closure only on the current session branch and existing draft PR3. No new features, reference analysis, branch/PR, merge, deletion or timeout increase. Completed historical OCR batches remain intact; this round appends changed-file findings only. The plan's round boundary remains in force: R16 waits for owner “merge / next”.

## Changes and regressions

- Mandatory invocation identity and direct-call drain were already fixed in c449b1b. New real-process tests exercise overlapping same-name IDs, unmatched terminal reports, legacy names equal to IDs, unknown successful outcomes, and two concurrent synthetic calls through actual Depth.ask/workflow paths with no persisted deliveries. Registered hold/idle callbacks reject new direct calls and drain success/abort/error/pre-spawn-error paths.
- R15 found and fixed two additional Medium defects: ID/name key aliasing (eace41f), and missing `unknown` label registration causing snapshot rendering to throw and leave completed responses visibly running (efad5ab). The latter has all twelve authored translations and an exhaustive persisted-outcome/locale regression.
- A new rendered test sends through the real UI to the local JSON-lines child, checks completed response text and five independently attributed work steps, then reloads and checks persistence. This is not an external CLI/provider certification.
- Initial mixed-invocation tests had identical terminal outcomes and did not catch the aliasing mutation. Different outcomes now catch it; the old-key mutation fails, restored code passes. Original runtime integration assertions and deadlines are unchanged.

## Local gates

| area                       | PASS/FAIL/STUB                                               | how to run it                                                                                                                 | OCR result                                                                                               |
| -------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Format and name hygiene    | PASS                                                         | `npm run format:check`; `npx vitest run tests/name-hygiene.test.ts` (also included in full units)                             | Changed files delegated; no unresolved Critical/High/Medium                                              |
| Full units                 | PASS — 256 tests / 52 files                                  | `npm test`                                                                                                                    | New source/tests inspected against delegated rules                                                       |
| Offline contracts          | PASS — 37                                                    | `npm run test:depth:offline`                                                                                                  | Fixture/local mechanics only                                                                             |
| Web/type and desktop build | PASS                                                         | `npm run build && npm run desktop:build`                                                                                      | No generated bundle source tracked                                                                       |
| Functional browser set     | PASS — 14 tests, zero retries                                | Seven specs listed below with `--retries=0`                                                                                   | Rendered outcomes, errors, keyboard interactions and persistence; not counts alone                       |
| Targeted layouts           | PASS — 33 state/viewport cases, zero findings                | Targeted layout command below                                                                                                 | Registry/trace paths checked; representative screenshots inspected                                       |
| Targeted controls          | PASS — 2 states, 13 distinct enabled controls, zero failures | `npm run click:audit -- --only='^agent-tools-(policies-tasks\|memory-review)$' --output=artifacts/review-hardening/r15/click` | Intentional already-selected no-ops remain classified                                                    |
| External/native acceptance | STUB / untested                                              | Existing owner-authorized live/native runbooks                                                                                | No real credentials, external account/provider calls, signed installers or native-GUI acceptance claimed |

Targeted layout command:

```sh
npm run layout:audit -- --only='^(agent-tools-|command-provider-(configured|manager)|depth-disclosures-)' --output=artifacts/review-hardening/r15/layout
```

Functional browser command:

```sh
npx playwright test tests/e2e/runner-closure.spec.ts tests/e2e/round11-sweep.spec.ts tests/e2e/round13-surfaces.spec.ts tests/e2e/round14-details.spec.ts tests/e2e/round14-team.spec.ts tests/e2e/user-walkthrough.spec.ts tests/e2e/review-hardening.spec.ts --retries=0 --output=.agentdesk/r15/playwright-final
```

The initial full browser run was **13 passed / 1 failed**: the new runner regression exposed the missing `unknown` label. That failure and its screenshot are preserved. After the fix, the focused test and then the complete 14-test set passed. A debug attempt additionally exposed a test's capitalization mismatch with existing lowercase status labels; expectations now match the authored labels without removing any outcome assertion. No failed run is counted as a successful rerun.

Screenshots: `browser/runner-invocations.png` shows the completed real-child response and independent done/error/unknown outcomes after reload. Inspected this and representative phone provider-manager / tablet trace-layout captures. Fresh browser evidence was copied under `browser/rerun/` before restoring historical tracked captures; prior receipts were not replaced. Full geometry results are in `layout/results.json`. The companion test still uses an explicit browser-API prompt shim; real unpacked-extension acceptance is a separate hosted job.

## Changed-file OCR

`ocr delegate rule --format json` supplied rules for **19 changed source/protocol/test/catalog/registry files**; `ocr-source-rules.json` is the exact payload, `ocr-manifest.json` records their content hashes. Manual host-agent application, not an external model scan. Reviewed correctness, invocation namespaces and transitions, nullable terminal handling, counter ownership/finally cleanup, hold-before-spawn, abort/failure paths, truthful protocol text, authored locale values, and regression effectiveness. Two Medium findings were found during the round before post-fix delegation and fixed; final delegated source review found 0 Critical / 0 High / 0 Medium / 0 Low additional findings. No claim of proof of absence.

Changed narrative/evidence paths receive a separate final artifact delegation payload before publication. Logs are normalized only for ANSI/trailing whitespace; original transient outputs remain in the ignored workspace. Binary screenshots are non-executable evidence reviewed by representative visual checks plus metadata/path inventory, not a textual code scan. Existing Batches 1–5 were not rerun. Append tables are in `../ocr-batch2.md`, `../ocr-batch3.md`, `../ocr-batch4.md`.

## Review and hosted publication boundary

`closure.md` maps every original review item, including 19 inline findings, 27 supplemental entries, scope questions/nits, all 14 follow-up minors and architecture duplicates. All 19 original threads were replied to with commit/evidence mappings and resolved. Review request loop 1 was acknowledged as triggered; acknowledgment is not an independent clean review. Final re-review findings, final loop count, exact pushed SHA and every exact-head hosted job conclusion/link are posted on PR3 only after fresh API verification. Earlier green checks are never substituted for the final head. No merge-ready claim is made merely from local tests or a requested review.

## External blocker — not a completed merge-ready round

**merge-ready: no.** PR3 is still draft and reports CONFLICTING / DIRTY against current main. Non-mutating merge preview identified an add/add AGENTS.md conflict after missing shallow history was fetched. The current session did not merge/rebase/switch branches or delete anything. Synchronizing main into this branch requires explicit owner authorization under the no-merge rule. A workflow-dispatch attempt also returned HTTP403 Resource not accessible by integration. Fresh desktop/extension checks are missing, not green; only container health has run on the R15 source head.

Two CodeRabbit review requests were issued. The original 19 threads were resolved with evidence, but fresh independent review completion is not claimed. The final PR comment records the latest observed state and exact pushed SHA/check URLs. Earlier green hosted jobs are not evidence for this head. DECISIONS.md records the blocked action and approval boundary. R16 remains unstarted.
