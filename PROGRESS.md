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

The notes above describe the first correction pass; the checkpoint below supersedes its pending capture/test counts. Exact visual/behavior parity is not yet achieved.

## Parity checkpoint — 2026-12-03

- Latest production capture run: **69 states**, `artifacts/parity/captures.json`. Reviewed the generated states and repeated corrections for provider status honesty, unsupported local-settings copy, embedded-page action visibility and reference-shaped usage totals.
- `docs/PARITY.md` now has the requested `screen | reference | ours | status` columns, linked captures, remaining mismatches, and explicit pending populated journeys across all 36 source sheets.
- Current validation: **39 unit/integration tests in 12 files; 10/10 browser E2E tests; production TypeScript/Vite build pass**. E2E includes axe workspace/settings, narrow navigation, draft retention across external refresh, inline autosave and settings focus wrap/Escape.
- OpenRouter is server-side and environment-managed, with fixture-tested streaming, key non-disclosure, read-only endpoint protection and correctly attributed missing-key demo fallback. Existing assignments survive that fallback. Live model replies remain **blocked/unverified** by restricted sandbox egress; no valid key is currently claimed configured. Do not reconstruct or fabricate the earlier key. Only a private ignored local `.env` is authorized for it.

### Per-screen parity estimates

Manual visual/interaction estimates only, not pixel-diff scores. Full details and reference links are in `docs/PARITY.md`. Pending populated reference journeys are **not rated**, not silently counted as complete.

| Screen/state                      | Parity estimate |
| --------------------------------- | --------------- |
| `onboarding-team`                 | 75%             |
| `onboarding-language`             | 45%             |
| `onboarding-sign-in`              | 45%             |
| `onboarding-sign-in-unavailable`  | 45%             |
| `agent-create`                    | 80%             |
| `main-chat`                       | 80%             |
| `server-menu`                     | 55%             |
| `server-rail`                     | 80%             |
| `sidebar-filters`                 | 75%             |
| `sidebar-new-menu`                | 75%             |
| `sidebar-context-menu`            | 75%             |
| `model-picker`                    | 60%             |
| `agent-settings`                  | 75%             |
| `agent-avatar`                    | 75%             |
| `agent-skills`                    | 80%             |
| `agent-skills-local`              | 80%             |
| `agent-skills-enabled`            | 80%             |
| `agent-skills-empty-search`       | 80%             |
| `agent-skills-create`             | 65%             |
| `agent-instructions`              | 65%             |
| `side-panel-launcher`             | 60%             |
| `side-panel-files`                | 60%             |
| `side-panel-threads`              | 60%             |
| `side-panel-terminal-unavailable` | 25%             |
| `side-panel-browser-empty`        | 60%             |
| `page-threads`                    | 65%             |
| `page-schedule`                   | 50%             |
| `page-workflows`                  | 50%             |
| `page-usage`                      | 70%             |
| `page-library`                    | 80%             |
| `page-providers`                  | 70%             |
| `provider-openrouter`             | 55%             |
| `page-marketplace`                | 65%             |
| `marketplace-agents`              | 65%             |
| `marketplace-skills`              | 50%             |
| `settings-general`                | 80%             |
| `settings-appearance`             | 65%             |
| `settings-notifications`          | 45%             |
| `settings-voice`                  | 55%             |
| `settings-keyboard`               | 55%             |
| `settings-profile`                | 35%             |
| `settings-billing`                | 50%             |
| `settings-invite-friends`         | 30%             |
| `settings-mobile-connect`         | 20%             |
| `settings-app-behavior`           | 45%             |
| `settings-dynamic-island`         | 45%             |
| `settings-agent-dock`             | 45%             |
| `settings-computer-use`           | 40%             |
| `settings-updates`                | 45%             |
| `local-general`                   | 65%             |
| `local-providers`                 | 70%             |
| `local-personality`               | 15%             |
| `local-agent-defaults`            | 15%             |
| `local-memory`                    | 50%             |
| `local-vault`                     | 50%             |
| `local-browser-profiles`          | 15%             |
| `local-routines`                  | 45%             |
| `local-sites`                     | 15%             |
| `local-members`                   | 30%             |
| `local-storage`                   | 15%             |
| `local-remote-desktop`            | 15%             |
| `local-import`                    | 15%             |
| `local-transfer`                  | 15%             |
| `local-experimental`              | 15%             |
| `page-email`                      | 25%             |
| `page-crm`                        | 25%             |
| `page-team`                       | 30%             |
| `page-credits`                    | 25%             |
| `mobile-chat`                     | 55%             |

### Resume here

Prioritize the low-estimate visual/behavior screens and uncaptured populated journeys, not new product features. Next: workflow empty-template chooser, chat action/queue/thread states, per-server notifications/appearance controls and browser takeover/fullscreen geometry. Keep native/account/payment/hosting actions honest Coming soon boundaries; do not fake remote state or successful provider replies. Rebuild and use a fresh isolated data directory for another full parity capture. Current capture preview runs on port 3003 using `.agentdesk/parity-review-5`; it contains optional demo data only. Reference assets must stay outside the runtime build. The earlier 13-phase implementation summary does not mean parity acceptance is complete.
