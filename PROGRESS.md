# AgentDesk build progress

## Active expanded Round 4 — 2026-12-03

Expanded reference prompt `0f5c0ee` is in progress; **the new DONE list is not yet satisfied**. No checkpoint stop is intended. Same fixed branch and open PR #1; no merge/new PR.

- Layout runner/catalog implemented: 114 states × 3 sizes = **342 reachable combinations, zero findings** in the latest full run. Full-resolution evidence `artifacts/layout-audit/results.json`, methodology and manual review in `docs/LAYOUT-AUDIT.md`. Fixed settings identity/navigation, calendar/mobile layouts, long names, small targets, side-panel memories, marketplace cards and the offscreen More pages menu. All first-clean captures scanned on labeled overview sheets; suspect views also inspected full-size, then fixes recaptured.
- `npm run check` now includes a production-build 54-combination layout smoke check; E2E includes the same matrix plus a synthetic detector regression test.
- Click inventory/crawler implemented, with fixture rollback between independent actions and explicit selected/disabled/browser-effect semantics. First full run exercised **504 distinct enabled controls** and found 22 app/harness failures. Most have been repaired and replayed; final full rerun still pending. Do not treat the old 15-test result below as validation of this work.
- Fresh `npm run check` reached **66/66 unit/integration tests, build/format and 54/54 smoke layout combinations / zero findings**. The enclosing tool timed out while the subprocess finished, so a clean-exit serial final run is still required. New four settings groups and click observer changes also require the new run.
- Visual follow-ups committed per area: categorized Marketplace, varied workflow diagrams, Library/Threads/Usage hierarchy, account/credits/server scaffolding, richer local General, missing Notifications/Voice/Keyboard reference groups. Main ten compared again. Native/account actions remain honestly unavailable. Security follow-up found no additional high/medium scoped issue; dependency audits report zero vulnerabilities.
- Final validation is now running **serially** (full layout, full check, all 19 E2E), avoiding the resource contention that caused an 8-second click-navigation timeout and expired-notice false failures in interrupted concurrent attempts. Notice observation now has a synthetic regression, and click targets keep real visibility/stability checks with a 20-second budget. `docs/CLICK-AUDIT.md` records boundaries and reproduction.
- OpenRouter's externally verified environment-managed execution path remains unchanged; audits have no actual key and use optional demo fixtures only.

### Live validation follow-up

- The clean serial pass completed **342/0 full layout** and **54/0 smoke + 66 unit tests/build/format**. All 342 resulting captures were scanned again on 29 sheets; suspect pricing/settings/memory views were opened full-size. More source comparisons exposed generic Folders/Tables panes: replaced these with an explicitly ungranted folder-access layout and empty table modal, and registered all four remaining agent-editor branches. The next full matrix is **118 × 3 = 354**, not yet validated.
- The full click sweep is still running against its original build. It found one genuinely unmarked current Usage shortcut (fixed in source) and a **test fixture** workflow race: direct model steps have no delivery row, so delivery-only rollback removed a still-running workflow. Rollback now waits for both deliveries and running workflows. Focused replay of all **40 populated-workflow controls passes, zero failures**. A synthetic regression was added; final all-state rerun still required.
- Do not stop: complete the running inventory, repair any other failures, build final source and rerun full layout/check/all E2E. Full suite is now allowed 60 minutes for the click test rather than truncating a large inventory. No blanket retries or force-click suppression.

### Resume here (active work, not a stopping point)

1. Finish the expanded interaction inventory and full passing rerun; add any newly exposed UI branches to layout coverage.
2. Reopen full-size references for every sub-80 visual row, update captures/ledger honestly, commit per area. Do not inflate unsupported/unreferenced tab estimates.
3. Re-review security controls, add regression tests for any high/medium finding; retain explicit unverified boundaries.
4. Final full layout sweep, `npm run check`, all E2E, dependency audit and docs/PR update. Continue after each commit.

---

## Previous checkpoint — initial Round 4, 2026-12-03

**Requested Round 4 pass finished; exact full-product parity is not claimed.** Stayed on `arena/cc634776-agentdesk` / open PR #1. No merge or new PR. Fetched the delegated reference branch at `478760b`, reviewed full-size sources (ui-tour and real-run), and committed targeted visual areas before the security pass.

- Billing/referrals now use the reference's grouped license/credits/server/activity and link/three-metric/friends hierarchy. CRM is an empty table canvas; email has folder/list/reader panes; credits has a slider summary and six original package-preview cards. Unknown data stays unavailable, with disabled account/payment actions.
- Server/team uses an original avatar group and centered plan card, full-page two-column pricing, and non-editable role reference. Local settings tabs use grouped settings rows; General includes the logo row. Terminal has a compact header and blank prompt surface, explicitly Coming soon with no shell execution.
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
| Local General             | 76%             | Native logo picker, relay connection, privacy control and key rotation Coming soon.                           |
| Other local settings tabs | 60%             | Shared grouped hierarchy; no individual reference for most tabs, native/server actions unavailable.           |
| Terminal                  | 83%             | Reference-shaped prompt surface only; no host shell.                                                          |
| CRM                       | 80%             | Empty customer table and disabled controls; customer/payment backend Coming soon.                             |
| Email                     | 78%             | Folder/list/reader structure; no real messages or IMAP/SMTP connector.                                        |
| Credits                   | 76%             | Original package preview; no real balance, prices or payment.                                                 |
| Main chat / sidebar       | 80%             | Actual optional-demo content differs; no native promotion or fake provider usage.                             |
| New agent                 | 83%             | Working form, original silhouettes; native model-control details differ.                                      |
| Agent settings            | 81%             | Working inline basics/context links; some provider/native preferences unavailable.                            |
| Skills dialog             | 85%             | Working local skills; extra search affordance and actual skill count/content differ.                          |
| Model picker              | 82%             | Configured models work; effort/failover remain Coming soon.                                                   |
| Settings General          | 84%             | Shared row geometry; extra working local export is intentional.                                               |
| Providers                 | 83%             | Actual provider list differs; native CLI install/account flows unavailable.                                   |
| Composer menu             | 80%             | Working attachment/skill routes, explicit unavailable voice/side-question actions.                            |
| Browser pane              | 76% empty state | Interactive snapshot browser differs from static thumbnail; public-network restrictions can break rich sites. |

### Stop / resume

Stopped after validation and documentation. Current isolated review preview: **port 3010**, `.agentdesk/parity-round4`, env loading disabled, optional original demo data only. It is not authenticated public hosting. If asked to continue, read this checkpoint, `docs/PARITY.md`, `GAPS.md` and the security limits first. Remaining exact visual differences and unsupported services are not a completed native/account product. No new feature pass or live-model test is implied.

---

## Historical checkpoint — Round 3, 2026-12-03

**Round 3 pass completed; not exact full-product parity.** Work stayed on `arena/cc634776-agentdesk` and the existing PR. No merge or new PR. Refetched the updated reference prompt and reviewed the full-size sources for each targeted supported-web gap. Each visual area has a capture, ledger entry and commit.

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
| Workflow template chooser              | 82%             | Original card diagrams; external-tool templates explicitly Coming soon.                                                      |
| Workflow blank/populated canvas        | 75%             | Real local DAG editing/runs; node/toolbar styling remains a web adaptation.                                                  |
| Pins popup (empty/populated)           | 87%             | Persisted pins/jump/unpin; exact native positioning/keyboard menus not claimed.                                              |
| Model/provider popovers                | 82%             | Real configured models/search/selection; effort/automatic fallback remain Coming soon.                                       |
| Attachment cards                       | 80%             | Real local download links; native preview/drag workflows differ.                                                             |
| Delivery/tool timeline                 | 70%             | Real persisted provider/model/status/error; external tool-call events are Coming soon, not a fabricated completed checklist. |
| Browser expanded surface               | 80%             | Full-viewport web panel; no OS window/PiP.                                                                                   |
| Browser takeover                       | 80%             | Real isolated snapshot ownership/click/type; not continuous video or autonomous provider browsing.                           |
| Mock queue/model/context/routine flows | PASS            | Deterministic mock only; no live-model semantic compliance claim.                                                            |
| Missing/rejected credentials           | PASS (fixtures) | Actionable errors; live OpenRouter not tested.                                                                               |

### Stop / resume

Stopped after the requested checks. If asked to continue, prioritize remaining supported-web details before new features: canvas node/toolbar density, complete attachment preview states, keyboard dismissal/focus behavior for non-modal popovers and more populated routine/calendar states. Autonomous external tool traces, issue/news/image templates, native windows/voice/permissions, cloud authentication, team/relay hosting, payment, folders/custom tabs and automatic agent reply forwarding remain explicit Coming soon boundaries in `GAPS.md`. No exact match or complete native/account product is claimed.

Current isolated preview: port **3008**, `.agentdesk/parity-round3`, env loading disabled, optional generated review fixtures only. The preview is not authenticated multi-user hosting; do not put sensitive production data there.

---

## Historical checkpoint — Round 2 visual correction pass, 2026-12-03

**Correction pass finished; full product/visual parity is not complete.** Stayed on `arena/cc634776-agentdesk`, retained the existing cumulative PR, no merge or new PR. Each of the nine requested sections was captured, logged and committed in order. Actual reference tree: 89 ui-tour + 52 real-run = 141 full-size PNGs; assets remain documentation-only.

- Removed the Chrome extension promo. Added 12 independent original procedural avatar silhouettes with validated IDs and unit/browser coverage. No reference logo, avatar or screenshot email is used in the UI.
- Refined onboarding, compact shell/list, More/Help, channel/member entry, create/edit/skills, chat actions/actual delivery status, browser launcher, all settings tabs and server menu. Local settings now opens directly from Server settings. Profile activity uses real stored local records, not invented token/cost/account metrics.
- **90 Round 2 captures** in `artifacts/parity-round2/`; manifest `captures.json`, repeatable section script `scripts/parity-round2.ts`. Onboarding recaptured in a fresh isolated workspace and chat recaptured after grammar fixes. Older 69 Round 1 captures are historical, not current acceptance evidence.
- **Validation:** 40/40 unit/integration tests across 13 files (including original silhouette validation); 11/11 production-browser E2E tests; TypeScript/Vite production build and full Prettier check pass. New E2E covers no extension promo, 12 selectable shapes, local/personal settings scopes, local profile boundaries and disabled hosted checkout. An initial new-test failure was a test setup omission (avatar picker closed); corrected by opening Change avatar before asserting choices.
- Exact parity is **not** claimed. Missing services stay Coming soon; no false sign-in, purchases, team membership, permissions or live provider success. Live OpenRouter replies remain unverified in restricted egress; key is not claimed configured. Secret may only be configured in ignored local `.env`, never reconstructed or stored elsewhere.

### Remaining gaps / resume

Stop at this checkpoint unless asked to continue. Prioritize supported web visual gaps: routine calendar/template chooser, pins popup (currently conversation filter), model/provider popovers, attachment/tool timeline, browser fullscreen/takeover geometry. Folder/custom-tab persistence, automatic agent reply forwarding, live voice, account/email authentication, native OS integration, remote/team/relay hosting, billing and checkout remain unavailable. Many local settings tabs have only a navigation reference and intentionally sparse Coming soon content; these have **not** been inflated to 70–80% complete. See `GAPS.md` and the current per-screen ledger in `docs/PARITY.md`.

Preview on port 3006 uses isolated `.agentdesk/parity-round2-2`, optional demo/review fixtures and disabled env loading. Do not reuse historical API 3001 for credential work. Never bundle `docs/reference` in app/build output.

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

The Round 1 per-screen estimates have been superseded by the Round 2 checkpoint at the top of this file and the historical baseline remains in `docs/PARITY.md`.
