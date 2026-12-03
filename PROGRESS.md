# AgentDesk build progress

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

Phase 13 validation: Team capabilities and invitation preview tested; local-owner and read-only role/access references, mobile web navigation and explicit remote/experimental Coming soon boundaries implemented. This does not implement team authorization or remote access.

Final QA (2026-12-03): 36 unit/integration tests across 12 files; 9 production-browser E2E tests including real nested Chromium, mobile navigation, persisted forms, workflow approval, queue controls, and HTTP authentication/origin/validation boundaries. Providers and Settings pass axe WCAG A/AA and WCAG 2.1 AA automated audits (not a full accessibility certification). TypeScript and Vite production build pass. Nine screenshots in `artifacts/`; original reference archive unavailable (fetch returned HTTP 500), so pixel parity is unverified.

Final fixes: non-destructive partial-update schemas, serialized/trailing snapshot refresh, accessible explicit field labels, browser context/page launch deduplication and lifecycle cleanup, mobile menu behavior, per-turn provider attribution, CLI delivery-specific responses, and streaming UTF-8 decoder reuse. Prettier formatting is consistent across source and docs.

All 13 phases have a working web slice or an explicit Coming soon boundary. Full specification parity is **not** complete. See `GAPS.md`, `docs/CAPABILITIES.md`, and `docs/RUNBOOK.md`. Next product work: authenticated multi-user/remote design and native wrapper/toolchain, then deferred provider/tool integrations; no payment or invitation service has been enabled.

## Reference parity correction — active

Priority changed: visual parity comes before any new product scope. Successfully fetched `docs-reference` into `refs/remotes/origin/docs-reference` without changing this session branch. Read both reference guides and opened all 36 sheets. Source images are documentation only and are not in the Vite dependency graph or build output.

First correction pass: neutral-dark 52px rail / optional 64px server rail / 280px sidebar / 34px header, compact list and pill composer; reference-aligned onboarding and inline creation; right-side autosaving agent settings; compact Skills dialog; full-height user/local settings with search and real navigation; Library files sidebar and Marketplace navigation; native/account controls retain explicit Coming soon boundaries.

Validation: production build and 36 existing unit/integration tests passed. All nine browser tests passed after adapting selectors to corrected labels. Fixed a pre-existing conversation refresh bug that reset drafts/pinned state when an agent object refreshed. First Playwright comparison run captured 61 states in `artifacts/parity/`; subsequent layout corrections need regenerated captures. Percentages will be recorded per captured screen after that comparison, not inferred from old phase completion figures.

Next: regenerate and review parity captures, finish the per-screen ledger, then env-only OpenRouter integration and safety tests. Exact visual/behavior parity is not yet achieved.
