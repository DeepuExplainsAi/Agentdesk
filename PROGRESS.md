# AgentDesk build progress

Web-first implementation in the prescribed order. Percentages describe the **web slice**, not full product parity; see GAPS.md for omissions.

| Phase | Scope | Status | Web slice |
|---|---|---|---|
| 1 | Core / SQLite / agents | Complete (web core) | 100% |
| 4 | App shell | Complete (initial shell) | 90% |
| 2 | Chat / queue | Complete (FIFO web slice) | 85% |
| 3 | Provider runner | Complete (demo subprocess) | 90% |
| 6 | Providers | Complete (compatible HTTP slice) | 65% |
| 7 | Channels / threads | Complete (lead/mention routing) | 75% |
| 8 | Routines | Complete (server timer) | 90% |
| 10 | Memories / skills / vault | Complete (local CRUD slice) | 75% |
| 5 | CLI / MCP | Complete (shared API adapters) | 100% |
| 9 | Browser | Complete (Chromium snapshot slice) | 70% |
| 11 | Workflows | Complete (DAG web slice) | 75% |
| 12 | Settings / voice / marketplace | Complete (web preferences/catalog) | 70% |
| 13 | Team / remote | Pending | 0% |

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

Next: phase 13 team/remote capability boundaries and final browser QA.
