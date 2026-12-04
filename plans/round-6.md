# Round 6 — depth

Reference `8b7c207`. Fixed branch and PR #1; original code/assets, tokenized existing style, no secret/provider calls, no arbitrary shell. Baseline: **142 case-insensitive “Coming soon” occurrences in src/**/*.ts(x)** (113 matching source lines). Count occurrences with the same scope at delivery, not docs or generated output.

## Plan / acceptance ledger

| Item | Build and acceptance test                                                                                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1   | Bounded argv JSONL child runner: session, delta/tool/plan/error/finish, stop and restart recovery; fixture child and persisted event assertions                                 |
| A2   | Node fixture: queue, steer, stop, crash/retry/resume; integrated Runtime test                                                                                                   |
| A3   | Owner provider definitions/detection/version/model/sign-in commands; locked SHA256 atomic installer; local HTTP fixture, mismatch and refusal tests                             |
| A4   | Owner custom endpoints/commands; explicit host-opt-in loopback server discovery and model listing; fixture models tests                                                         |
| A5   | Ordered model backups and encrypted account pool with visible retry notes; primary failure/account rotation fixture                                                             |
| A6   | Window-budget compaction preserving originals, visible marker, composer meter; threshold/original history test                                                                  |
| B1   | Bounded short-lived helper with nested result card; parent/helper completion and recursion limit test                                                                           |
| B2   | Persisted live plan and tool event cards from runner; event validation/update test                                                                                              |
| B3   | Side-question model call without history insertion; history-count invariant test                                                                                                |
| B4   | Model-proposed agent draft with editable review before save, bundled templates; proposal/save tests                                                                             |
| B5   | Secret-free single-agent bundle, hidden agents, tombstones, server communication allowlist; roundtrip and denial tests                                                          |
| B6   | Model-proposed memory/skill review, explicit owner approval/rejection; no auto-save test                                                                                        |
| B7   | Task owner/delegation, shared history, stop/resume/reassign/archive/restore with server state rules; transition tests                                                           |
| B8   | Shared validated HTTP/CLI/MCP command surface and API docs; contract registry completeness test                                                                                 |
| C1   | Quiet routine metadata, failure/retry, token iCal/webhook; signed-token rejection, escaping and retry tests                                                                     |
| C2   | Workflow folders/version restore/input-output history and persistent approval; restart approval test                                                                            |
| C3   | Local customers CRUD, robust CSV, notes/tags/search; quoted cells, formula-safe export and CRUD tests                                                                           |
| C4   | Hash-pinned local bundle catalog, install/uninstall/version/update; tamper/ownership tests                                                                                      |
| C5   | MCP account/grant/revocable per-agent allow controls; remote OAuth needs reviewed transport/issuer; document concrete boundary if not safely available, test implemented grants |
| D1   | Non-root container/compose/health/data/env config, safe mode blocking all process/MCP/browser entry points; tests and build if runtime available                                |
| D2   | Limits/logging/shutdown/persisted queue; redaction and shutdown/reopen tests                                                                                                    |
| E    | Encrypted mail config, fixture IMAP/SMTP folders/read/send/drafts/model suggestions/templates; local protocol fixture tests; real servers explicitly untested                   |
| F1   | Register every new screen in shared catalog, full 3-size layout and click audit zero                                                                                            |
| F2   | Bounded Chromium use/retry on resource failure with clear diagnostics, never hide product assertion failures                                                                    |
| F3   | Update threat review for processes/endpoints/import/API/email/container                                                                                                         |
| F4   | QA/PARITY/GAPS/LOCAL-RUN/PROGRESS and before/after counts; only actual results marked PASS                                                                                      |
| G    | Ignored environment key untouched; fixtures only; no credential logging or inherited child keys                                                                                 |

## Delivery gate

`npm run check`, complete E2E/crawl, full layout at three sizes, zero dependency audit, count below 142, honest explicit gaps, final commit pushed on same branch/PR without merging. Work continues until these gates pass or a genuine blocker is recorded.

## Implementation / evidence ledger

All feature code and regression tests are implemented; acceptance is limited to the actual fixture-supported scope below. Aggregate unit suite: **112/112 tests in 22 files PASS**. The full 150-state × 3-size layout gate now passes **450/450, zero findings** and clean feature/browser suite passes **25/25**. Full all-state click now passes **150 states / 667 enabled / 97 disabled / zero failures**. Enclosing full E2E **26/26 PASS (34.0m)** and final aggregate **PASS**: **112 tests / 22 files**, format/type/build, **81 smoke-layout combinations / zero findings**. This is final signoff for the explicitly documented fixture-supported scope.

| Items       | Implementation and executed unit evidence                                                                                                                 | Explicit remaining boundary                                                                                  |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| A1/A2/B2    | `server/runner.ts`, runtime dispatch and live cards; depth real-child send/queue/steer/stop/crash/reopen/resume and event tests                           | One bounded JSONL invocation per delivery; native vendor adapters not supplied                               |
| A3          | data definitions, plain version/models inspection, encrypted env, SHA256 atomic installer; local download/mismatch/refusal test                           | Production lock intentionally empty: no reviewed publisher releases/provenance; no vendor install claimed    |
| A4/A5       | custom endpoint/native-fetch preservation, fixed-port discovery fixture, encrypted pools, local HTTP 429 rotation and 503 model fallback with chat notice | Real local servers/external accounts not used; host opt-in required for loopback                             |
| A6          | `server/compaction.ts`, runner + compatible context and composer estimate; compaction preserves originals test                                            | Bounded labeled extractive summary, text estimate rather than exact tokenizer                                |
| B1/B3/B4/B6 | `server/depth.ts`, editable proposal sections, helper/side-call invariants and owner-only review decisions                                                | Explicitly invoked short-lived helper; no recursive autonomous tool loop; per-agent background review opt-in |
| B5/B7       | portable skill/memory files, secret exclusions, tombstones/final-recipient policy and task transitions tested                                             | Imports default to demo; hidden agents are not a separate security boundary                                  |
| B8          | registry and literal-UI command contracts, dedicated `local_http` bridge test, `docs/API.md`                                                              | Authorization unchanged; browser account/password requirements not bypassed                                  |
| C1          | token routine calendar/webhook, quiet comparison, notice/retry fixture tests                                                                              | Running single-host scheduler; iCal exposes next occurrence, not hosted sync                                 |
| C2          | real engine restart approval, folder/version/step IO test                                                                                                 | No distributed execution/lease service                                                                       |
| C3/C4       | customer quoted CSV/formula/transactional-refusal tests; hash catalog tamper/ownership/update tests                                                       | Local data/catalog; no payments or remote signed publisher service                                           |
| C5          | local PKCE issuer, two encrypted accounts, one-use state, grant/always-allow/revoke and stale-approval refusal tests                                      | No external issuer/refresh/remote MCP transport; trusted stdio receives selected access token                |
| D1          | static container/compose assertions, safe-mode process/MCP/browser tests                                                                                  | Docker binary/daemon absent; image build/run **unverified**, not PASS                                        |
| D2          | structured logger redaction, existing request quotas/body-limit fixtures, queue SQLite reopen and tracked child shutdown tests                            | OS isolation/resource quotas and production review remain operator responsibilities                          |
| E           | real loopback IMAP/SMTP fixture, encrypted settings/draft/template/suggestion/send/refusal tests                                                          | Real mail servers **untested**; no STARTTLS/complex MIME/attachment/OAuth support                            |
| F1/F2       | 150 registered screens; serial browser execution, bounded launch retry; detector regressions retained                                                     | Full layout 450/450 zero findings; full click 667 enabled / zero failures; no product assertions bypassed    |
| F3/F4/G     | API/self-host/security/QA/parity/gaps/run docs, ignored environment, fixture-only calls, audits zero                                                      | Final metrics/signoff complete; same-branch delivery only                                                    |

## Final delivery gates

- A1–A6, B1–B8, C1–C5, D1–D2, E and F/G: real fixture-supported implementation/tests above; exact remaining boundaries in `GAPS.md` rather than implied external success.
- `npm run check`: **PASS**, final `/tmp/round6-check-post-final.log`.
- Full E2E: **26/26 PASS**, no retries/skips; full crawl **667 enabled / 97 disabled / zero failures** across all **150 states**.
- Full layout: **450/450 combinations / zero findings** at 1440×900, 1024×768 and 390×844.
- All/production dependency audits: **zero vulnerabilities**.
- Coming-soon source occurrence count: **142 before → 130 after**, same case-insensitive TS/TSX scope.
- Docker build/start: **claimed by configuration, not run** because Docker/daemon is absent; static tests pass. Real mail remains **untested**. No live keys used/disclosed.
- Final change set stays on `arena/cc634776-agentdesk` and existing PR #1; no merge/new PR, no attribution trailers or vendor/tool names in commit messages.
