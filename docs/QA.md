# Final QA — 2026-12-03

## Expanded Round 4 — final result

**Final serial sequence passed against the corrected production build:**

| Check                  | Result                                                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `npm run check`        | PASS: 66/66 unit/integration tests in 15 files, Prettier, TypeScript, Vite and 54 clean layout smoke combinations |
| `npm run layout:audit` | PASS: 118 states × 3 sizes = 354/354 combinations, zero findings                                                  |
| `npm run test:e2e`     | PASS: 20/20 tests (26.2m), including the full click inventory and layout/detector/notice/fixture regressions      |
| Full click inventory   | 558 distinct enabled controls; 122 disabled controls recorded; zero failures across 118 registered states         |
| Dependency audits      | `npm audit` and production-only audit: zero vulnerabilities                                                       |

All 354 captures were manually reviewed on labeled sheets and targeted originals. After the final header-toggle correction, 278 captures were pixel-identical to that set; all 76 changed captures were inspected again. The final click report contains no observed page exceptions, console errors or failed/error HTTP requests. These are bounded registered-state checks, not proofs over arbitrary data or future UI branches. See [layout methodology](LAYOUT-AUDIT.md), [click methodology](CLICK-AUDIT.md), [current parity ledger](PARITY.md) and [security review](SECURITY-REVIEW.md).

The prior complete diagnostic found one real no-op among 558 enabled controls: clicking the agent title while settings was already open. It now toggles the panel and exposes expanded state. The subsequent complete check/layout/20-E2E sequence passed; earlier partial runs and focused replays are not acceptance substitutes. Stale diagnostic error screenshots were moved to ignored scratch storage, not included as final failing evidence.

OpenRouter's environment-managed execution branch is unchanged; real replies were externally confirmed by the user. This sandbox used only isolated fixtures, no actual credential or live provider request. Unsupported native/account/payment/integration functionality remains explicit and is not promoted by these results.

## Historical initial Round 4 validation result

**66/66 unit/integration tests in 15 files, 15/15 production-browser E2E tests (2.1m), TypeScript/Vite build and full Prettier check pass. `npm audit`: 0 vulnerabilities.** No live provider request was made. The user confirms OpenRouter real replies outside this sandbox; its environment-managed execution branch still uses the existing native fetch path.

- 21 focused security-review tests cover SQL/inherited commands, managed paths/symlinks, attachment size/base64/filename limits (including a full 1 MB valid file), immutable message replay, credential allowlisting, public errors, export exclusions, DNS/address/pinning policy, Origin/JSON/token handling, request quotas and request replay/concurrency.
- Chromium integration additionally verifies private page/subresource/WebSocket attempts never reach a listening local sentinel. Local playground/ownership tests continue to pass.
- New E2E: real compatible HTTP fixture returns malicious model HTML/JavaScript link; rendering is inert text with no executable descendants or side effect. New E2E also verifies Skills retains agent-settings context and account/CRM previews do not invent backend data.
- Full existing mock queue/edit/stop/model/memory/skill/routine and HTTP-401 chat walkthroughs still pass. Missing-key/no-fallback fixtures remain unchanged in purpose.
- First E2E run: 10 passed, pricing text assertion failed, serial remainder skipped. Restored the explicit “No payment will be requested” notice and modal focus containment; subsequent **full** 15-test runs passed. This is not a partial-run signoff.
- Final visual capture harness initially depended on hidden dock selectors and left stale model/composer popovers visible; stable accessible sidebar controls and Escape handling corrected those issues, then all 31 layout captures were refreshed. One security E2E image brings the Round 4 manifest to 32 files.
- Full-size manual review and structural estimates are in [PARITY](PARITY.md); findings, trust overrides and unverified limits are in [SECURITY-REVIEW](SECURITY-REVIEW.md). Neither estimates nor passing fixtures certify exact parity, external-site compatibility or production safety.

Older counts below are historical checkpoints, not the current total.

## Historical Round 3 validation result

**44/44 unit/integration tests in 14 files, 13/13 production-browser E2E tests (2.1m), TypeScript/Vite build and full Prettier check pass. `npm audit`: 0 vulnerabilities.** Round 3 per-flow results appear below; older counts are historical. No live OpenRouter test was attempted.

## Repeatable commands

```sh
npm ci
npm run check
npm run test:e2e
npm audit
```

Validated on Node 22.22.3/Linux x64. `npm run check` includes consistent Prettier formatting, 39 tests across 12 Vitest files, TypeScript type-checking and Vite production bundling. E2E uses an isolated production server, one serial worker and a unique ignored SQLite directory. Ten Playwright tests cover:

1. Empty workspace, create agent, stream response, reload persistence.
2. Queue hold/edit, stop and pin.
3. Create channel and navigate an isolated thread.
4. Memory/routine forms and encrypted vault entry.
5. Execute an actual demo model workflow, approve, inspect versions.
6. Install catalog template, persist settings, smoke-check key pages.
7. Real nested Chromium pane and 390px mobile navigation.
8. axe audits of Providers and Settings (WCAG 2 A/AA and 2.1 AA tags).
9. HTTP command rejection for unauthenticated, foreign-origin, invalid-host and malformed inputs.

Unit/integration coverage includes persistence, non-destructive partial patches, schema validation, FIFO/dedup/cancellation/recovery, real NDJSON subprocesses, real HTTP/SSE fixtures, encryption/AAD, cron/timezones, skills, MCP protocol, real Chromium refs/takeover and concurrent-page deduplication, immutable workflow revisions/approvals, settings/catalog and unavailable team capability flags.

## Screenshots

`artifacts/01-workspace.png` through `09-mobile.png` show the workspace, conversation, schedule, workflow, marketplace, providers, settings, browser and mobile views. These use generated test data, not user content. Conversation, workflow, settings, browser and mobile captures were visually reviewed for layout; screenshots are not pixel-diff baselines. The earlier unavailable-archive limitation has been superseded by acquisition and review of all 36 repository reference sheets. The corrected build has 69 dedicated captures in `artifacts/parity/`, linked to references with candid per-screen estimates in `docs/PARITY.md`. This remains a partial parity pass, not exact visual/behavior acceptance.

## Limits

No vendor credentials, actual payment, invitation relay, native package, remote session, OAuth flow or external MCP tool was tested or enabled. Compatible provider execution was verified against a local HTTP fixture, not a paid vendor account. Automated axe coverage of two views is not a whole-application accessibility certification; manual screen-reader, keyboard and cross-browser audits remain future work. Tests do not constitute a production security audit or load test. See the runbook's local-owner and unsandboxed-browser warnings before deployment.

## Reference-pass regression checks

- Chat drafts and pinned filters survive unrelated agent/snapshot updates. The conversation ID is memoized so object-identity changes do not reset local state.
- Inline agent settings autosave. Full-height settings traps Tab/Shift+Tab, responds to Escape, restores prior focus and yields to nested dialogs.
- Environment-managed OpenRouter streaming is tested against a local protocol fixture, including authorization header, immutable endpoint, no secret in snapshots/database, and attributed missing-key demo fallback that retains stored assignment. The server credential is also stripped from browser/offline subprocess environments. Live vendor replies remain unverified in the outbound-restricted sandbox.
- Final QA observed one transient Chromium launch failure; its focused two-test rerun passed. The suite is not configured to hide failures with blanket retries.

## Round 3 — supported-web walkthrough (2026-12-03)

This checkpoint supersedes earlier test counts. Playwright's `round three mock walkthrough` runs the following steps through the real UI against an isolated production server/SQLite workspace. Snapshot reads assert persistence; they do not replace the UI operations. The mock is explicitly labeled Offline demo, not a live model.

| Flow                           | Result                  | Evidence / scope                                                                                                                               |
| ------------------------------ | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Create agent                   | PASS                    | New agent form → named teammate → usable composer; persisted ID verified.                                                                      |
| Send message                   | PASS                    | User message creates a real streaming mock subprocess reply.                                                                                   |
| Queue two messages while busy  | PASS                    | Two composer submissions use Queue message and appear together in FIFO queue.                                                                  |
| Edit a queued message          | PASS                    | Queue edit holds delivery, saves replacement text, then verifies edited delivery completes.                                                    |
| Stop a running turn            | PASS                    | Stop agent produces a stopped message; remaining queue drains.                                                                                 |
| Switch agent model             | PASS                    | Model popover selects `demo-concise`; next completed turn identifies Concise mode. These are deterministic fixture modes, not real LLMs.       |
| Create and use skill           | PASS                    | Library → Skills → create/assign to agent; actual enabled skill content appears in deterministic context inspection.                           |
| Create and use memory          | PASS                    | Memories form assigns an always-used memory; next mock context reply includes its exact saved marker.                                          |
| Create and use routine         | PASS                    | Schedule form → Run now → actual completed delivery plus persisted `lastRun`; prompt consumes assigned skill/memory context.                   |
| Browser expanded geometry      | PASS                    | Expand browser is fixed full viewport; Back to chat returns to side pane. Real page/takeover coverage remains in existing nested-Chromium E2E. |
| Invalid provider credential    | PASS                    | Local HTTP-401 fixture creates a visible assistant error, no completed reply and no DEMO badge. This is not a live OpenRouter call.            |
| Missing OpenRouter credential  | PASS (unit/integration) | Previously assigned agent after env key removal persists an `openrouter-env` error message with setup guidance. No implicit demo rerouting.    |
| Rejected OpenRouter credential | PASS (unit/integration) | Fetch fixture HTTP 401 produces error with no secret/upstream-body leakage or offline fallback.                                                |
| Live OpenRouter                | NOT RUN                 | Explicitly out of scope in the restricted sandbox. Follow `LOCAL-RUN.md` locally.                                                              |

The mock receives actual assigned/enabled skill text and always-included memory text. Its context inspection merely echoes that real input, proving plumbing, not semantic reasoning or autonomous tool use. `demo-concise` is a shorter output mode of the same mock. No behavior is presented as a successful external action.

### Failures found and addressed

- Calendar-first layout initially hid the old page-heading New routine action once populated. Added the same functional action to the visible calendar toolbar; existing routine-form E2E passes.
- New walkthrough selectors initially omitted the shortcut in the New agent accessible name and the helper copy on Use free models. Corrected selectors rather than changing valid UI labels.
- The original new walkthrough waited for Send message even while busy; corrected it to accept Queue message. A subsequent full-suite run revealed a timing race with the deliberately fast mock. E2E starts the subprocess with bounded `AGENTDESK_DEMO_DELAY_MS=120` pacing so two queued submissions can be inspected/edited reliably; the default remains 45ms. No production queue API is bypassed or held through a test-only command.
- OpenRouter missing-key behavior was a genuine gap: prior versions silently used the explicitly labeled mock. Round 3 changes that to an actionable chat error for assigned OpenRouter turns. Fresh users can still explicitly choose Offline demo.
- Workflow template graph TypeScript checks caught missing `text` fields during implementation; corrected before successful captures. Browser capture now waits for an actual Chromium screenshot, not an in-flight loading placeholder.

### Reproduce

```sh
npm ci
npm run check
npm run test:e2e
# Optional focused walkthrough, also works from a fresh empty workspace:
npx playwright test --grep 'round three mock|rejected provider credentials'
```

Screenshots are in `artifacts/parity-round3/`, including `qa-mock-context.png` and `qa-provider-error.png`; these use generated local fixtures only. All visual estimates remain manual/partial, not a pixel-diff acceptance score. Theme and identity guards are in `tests/theming.test.ts` and `tests/avatar.test.ts`.
