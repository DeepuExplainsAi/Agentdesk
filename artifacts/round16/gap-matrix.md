# R16 behaviour gap matrix — analysis before implementation

Baseline: implementation commit `5fb6f6c` plus review receipts `e931cc1`.
This is a source-level gap check, not a parity or acceptance claim. Existing
REAL entries in `docs/FEATURE-MATRIX.md` are narrower than completion of the
whole corresponding section below. Reuse those implementations.

The three linked recordings are on a host outside this sandbox's permitted
outbound hosts. They have not been downloaded, watched, sampled or inspected;
no video-derived evidence is claimed. This matrix uses the owner's written
A–N specification, which explicitly permits that fallback. No recordings or
reference frames are stored in the repository.

Reference-access clarification: the hostname is excluded by the session's explicit
outbound allowlist; no HTTP download was attempted and no HTTP failure is claimed.
The enabled cloud-file connector was queried for the exact planned folder/neutral
filenames and the three supplied recording basenames: both successful searches
returned zero matches, no next page and no incomplete-search flag. This does not
prove the account contains no other recordings. Written-spec work continues.

| section / feature                                              | exists (file/route)                                                                      | gap                                                                                                     | work                                                                                                        |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| A — All / Unread / Needs you filters and counts                | `src/App.tsx`, agent sidebar supports sorting/unread flags                               | No persisted agent question collection or needs-you filter                                              | Extend existing sidebar with actual pending-question counts; retain independent unread state                |
| A — question card, lettered options and hints                  | Conversation message rendering in `src/components/Conversation.tsx`                      | No structured agent-to-user question protocol/card                                                      | Add validated persisted questions, scoped by agent/conversation, plus real agent tool                       |
| A — custom answer, Skip / Done, keyboard                       | Existing message composer                                                                | No atomic answer/skip lifecycle or keyboard option selection                                            | Add idempotent completion and question answer messages; scoped keyboard handling and visible errors         |
| A — Questions tab, intro, waiting elapsed                      | Existing main/thread tabs                                                                | No question tab, intro question or waiting state                                                        | Create one deterministic intro per newly created agent, render pending/resolved questions with elapsed time |
| B — list agents / send message tools                           | `server/agent-tools.ts`, `server/depth.ts`, `server/runtime.ts`                          | Basic tools and returned system updates exist; no grouped request/reply progress card                   | Extend current delivery/sender ledger, not a second messaging queue                                         |
| B — chain replies and lead summary                             | `server/runtime.ts` returns successful delegate result to sender; communication policies | Return is visible but lead is not automatically resumed to synthesize every chain                       | Add bounded continuation policy and correlated exchange lifecycle; retain authorization at each hop         |
| B — routine creation, timezone and run once                    | `server/routines.ts`, `routine-depth.ts`, `Schedule.tsx`                                 | CRUD/run-now works; agent tool orchestration/confirmation needs checking                                | Reuse cron/timezone validation and run command; expose exact created metadata                               |
| C — browser pane, tabs, address, back to chat                  | `SidePanel.tsx:BrowserPane`, `server/browser.ts`                                         | Existing browser and side-panel close; exact activity count/banner incomplete                           | Extend tab activity presentation; retain ownership and origin policy                                        |
| C — human challenge / takeover / return                        | `server/browser.ts`, `browser-login.ts`, `browser-depth.ts`                              | Local challenge/report/takeover implemented; external sites unverified                                  | Reuse state machine and add rendered stop/return regression, never automate bypass                          |
| C — record teaching, attachment, learn skill                   | `WebVoice.tsx:TeachControls`, `server/browser-depth.ts`, `skill-bundle.ts`               | Teaching and skills exist; full natural-language learn/replay handoff incomplete                        | Connect recorded steps to parameterized validated skill and explicit replay results                         |
| C — browser thumbnail                                          | Browser screenshot/stream in `SidePanel.tsx`                                             | No separate compact side-panel current-page thumbnail                                                   | Reuse protected capture API; no capture during secure input                                                 |
| D — panel launcher and Browser/Files/Threads/Terminal/Settings | `SidePanel.tsx`, conversation header                                                     | Present                                                                                                 | Reuse and exercise open/close/navigation/persistence; do not duplicate                                      |
| D — overview / side question                                   | `Depth.tsx:AgentDepth`, `server/depth.ts:agent.question`                                 | Commands exist; need verify docking and isolation from main thread                                      | Extend launcher only where missing; side answers stay outside main conversation                             |
| E — identity, instructions, model, effort                      | `AgentEditor.tsx`, `shared/contracts.ts`, `server/core.ts`                               | Persisted fields exist; model picker is grouped select rather than searchable dialog                    | Reuse editor fields, add searchable accessible model selection and honest reported metadata                 |
| E — ordered backup models                                      | `Depth.tsx`, `server/backup-depth.ts`                                                    | Existing fallback configuration and execution                                                           | Reuse and add end-to-end failover/order verification                                                        |
| E — per-agent chat colour / voice toggles                      | Agent colour avatar; `WebVoice.tsx`; chat-colour editor link disabled                    | Chat bubble colour not implemented per agent; voice preferences partly global/browser-bound             | Keep colour Coming soon until effective; persist scoped voice settings only if used                         |
| E — Instructions/Memories/Skills/Files/Tables/Routines counts  | `SidePanel.tsx`, `Knowledge.tsx`, `WebFeatures.tsx`, `Schedule.tsx`                      | Existing subpanels; unified count/collapsible presentation incomplete                                   | Compose current collections with agent-scoped counts and Skills All/Local/Enabled filters                   |
| F — workflow list and template start grid                      | `Workflows.tsx`, `shared/catalog.ts`, `server/workflows.ts`                              | Existing list/templates; exact six behaviour templates not all present                                  | Extend existing templates with validated local graphs                                                       |
| F — typed trigger/agent/output nodes, runs and stop            | `Workflows.tsx`, `server/workflows.ts`, `workflow-triggers.ts`                           | Existing graph execution, approvals, branch/loop; per-node queued/result affordance needs check         | Extend node rendering and current run state without parallel executor                                       |
| F — connectors, copy/duplicate/lock/delete                     | `Workflows.tsx`, graph contracts                                                         | Existing canvas/edges; toolbar operations vary                                                          | Gap-test each operation; persist graph changes and reject invalid ports                                     |
| F — hand/select/pen/colour/shape/note/search/zoom/fit          | Existing canvas pan/zoom/select/note                                                     | Freehand/shape/colour/search tools not all implemented                                                  | Explicit Coming soon for absent tools; build only with persisted graph semantics                            |
| F — active/paused, run trigger, autosave                       | `Workflows.tsx`, `workflow-triggers.ts`                                                  | Existing save revisions and triggers                                                                    | Verify dirty/error recovery and conflict-safe reload; preserve no lost edits                                |
| G — agent / metric / range / refresh filters                   | `Usage.tsx`, `shared/usage.ts`                                                           | Date filters and scoped agent use exist; global agent/metric picker and refresh presentation incomplete | Extend current real reported-delivery aggregation                                                           |
| G — daily chart and provider cost rows                         | `Usage.tsx`                                                                              | Daily expansion is textual, costs only when reported                                                    | Add chart only from actual recorded costs; retain No cost estimate                                          |
| G — token/cache/message totals                                 | `Usage.tsx`, `Delivery.usage`                                                            | Prompt/completion/message totals exist; cache metrics absent from payload                               | Unknown must remain unknown; extend adapters only for genuinely reported fields                             |
| G — Model/Agent/Day/Skill breakdown                            | `shared/usage.ts`, `Usage.tsx`                                                           | Agent/provider/model/day supported; skill attribution unavailable                                       | Add Skill only with real attribution, otherwise Coming soon                                                 |
| G — estimates explanation and collection timestamps            | Existing coverage disclosure                                                             | Collection-start/updated footer incomplete                                                              | Derive timestamps from recorded data, explain scope and missing direct-call attribution                     |
| H — file library folders/search/recent/views                   | `Knowledge.tsx:Library`, `WebFeatures.tsx:FileLibrary`                                   | Existing file list/filter; exact sidebar/view-toggle coverage partial                                   | Extend single library state and retain original attachments/downloads                                       |
| H — dashboard empty state and agent contributions              | `WorkspacePages.tsx` generic fallback                                                    | No dashboard-specific persisted chart/number/note collection                                            | Honest Coming soon first; later validated data-backed widgets and agent tool                                |
| I — Apps/Agents/Skills search/categories                       | `Marketplace.tsx`, `shared/catalog.ts`, `config/connections.json`                        | Present locally; not all external connectors are operational                                            | Reuse catalog, counts and install commands; never mark an unsupported connector connected                   |
| I — custom app / Connect / Add actions                         | `WebFeatures.tsx:Connections`, `server/mcp-client.ts`, `Marketplace.tsx`                 | Custom local MCP works; many catalog connectors disclosed unavailable                                   | Verify real installed/grant state and keep Coming soon for unsupported bridges                              |
| J — default / connected / other provider search                | `Providers.tsx`, `Depth.tsx:RunnerManager`                                               | Provider list/search/default and local runner management exist                                          | Consolidate presentation without a second registry                                                          |
| J — registry/local scan/custom/model-server folders            | `server/runner.ts`, `server/adapters.ts`, `Providers.tsx`                                | Custom command/HTTP supported; managed registry intentionally empty; extra folders partial              | No invented runtime download; report exact unsupported source                                               |
| J — detail sign-in / API key / versions / env / models         | `Providers.tsx`, `RunnerManager`, `server/secrets.ts`                                    | Existing encrypted keys/env/detection; device-code login protocol not generally implemented             | Reuse real controls; unsupported login methods Coming soon with explicit registry dependency                |
| J — login code dialog / QR / expiry                            | Existing account OAuth paths, not generic provider login                                 | No provider-independent device grant                                                                    | Implement only against configured validated device protocol and local fixture; no fabricated sign-in        |
| K — General / Appearance / Notifications / Voice / Keyboard    | `Settings.tsx`, `Reach.tsx`, `WebVoice.tsx`, `LocalPreferences.tsx`                      | Many persisted effective preferences; some native-only entries disabled                                 | Audit actual effects vs stored-only settings; disclose unsupported host actions                             |
| K — Profile heatmap/insights/models/email/sessions             | `ProfileActivity.tsx`, `Account.tsx`, `WebFeatures.tsx:Sessions`                         | Most local account/activity data present; authoritative account metrics absent                          | Reuse real ledger, session disconnect; no invented subscription or activity                                 |
| K — Billing / invitations / mobile connect                     | `AccountPreviews.tsx`, `Reach.tsx:CompanionPanel`, auth invites                          | Billing explicitly preview; local invitations and companion pairing work                                | Keep billing Coming soon; distinguish hosted account from workspace invitation                              |
| K — app behaviour / island / dock / computer use / updates     | `NativeSettings.tsx`, desktop bridge, `DesktopUpdates`                                   | Web placeholders for native overlay/settings; some desktop bridge actions work                          | Implement only effective capability; honest Coming soon for missing native overlay/update service           |
| L — settings shell/general/providers/personality/defaults      | `Settings.tsx`, `LocalSettingsPreview.tsx`, `WorkspaceData.tsx`                          | Shell exists; some settings preview-only or not applied at execution                                    | Complete effective settings before vault/import extensions, preserve dirty edits and validation             |
| L — memory/vault/profiles/sites                                | `Knowledge.tsx`, `WebFeatures.tsx`, `server/secrets.ts`, `browser-login.ts`              | Encrypted vault and isolated profiles/sites exist; typed items/read-audit/grants partial                | Extend current encrypted storage; never expose values in snapshot; no duplicate vault                       |
| L — routine calendar feed                                      | `server/routine-depth.ts`, `Schedule.tsx`                                                | Implemented local calendar feed                                                                         | Verify URL access scope and reloaded schedule/timezone                                                      |
| L — members/permissions/audit search                           | `Team.tsx`, `Organization.tsx`, `server/organization.ts`                                 | Existing roles/grants/audit; filter/search presentation incomplete                                      | Extend persisted audit query and authority checks                                                           |
| L — storage area/per-agent/largest chats/log cleanup           | `WebFeatures.tsx:StorageManager`, `server/web-features.ts`                               | Storage diagnostics/cleanup planning exist; detailed breakdown partial                                  | Add accurate sizes and recovery; execute no destructive cleanup without owner authorization                 |
| L — remote desktop                                             | `server/remote-access.ts`, `Reach.tsx`                                                   | Remote companion/authorized command capabilities, not general desktop streaming                         | Keep general remote desktop Coming soon; no false live-screen claim                                         |
| L — import/transfer/experimental                               | `WorkspaceData.tsx`, `server/depth.ts`, `backup-depth.ts`, `organization.ts`             | Local validated bundles/manual transfer present; live remote transfer incomplete                        | Extend existing versioned import, dry-run/rollback; disclose absent live transfer                           |
| M — separate always-on dock                                    | `NativeSettings.tsx`, desktop files                                                      | Settings placeholder; no separate always-on dock window                                                 | Coming soon until real desktop window, accessibility, display placement and persisted preferences work      |
| M — edge/size/hide/finished/unread/per-agent rules             | Disabled dock rows in `NativeSettings.tsx`                                               | Not effective                                                                                           | Build on global status pill first; do not pretend local preference alone is a native dock                   |
| N — mobile/extension promo, update chip                        | `src/App.tsx`, `Reach.tsx:CompanionPanel`, extension package                             | Local companion/extension support exists; store URLs and native distribution not configured             | Link actual local setup/download only; unsupported stores Coming soon                                       |

## Pack overlap/order check

| pack                                           | baseline overlap                                                                                 | remaining work / dependency                                                                                                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 — global status pill                         | No effective global overlay; native island is not it                                             | Persist per-person placement, settings and real agent lifecycle; before schedule extension                                                                                                                                      |
| 2 — workspaces                                 | Single workspace and manual transfer                                                             | True isolated local/remote workspace switcher; no duplicate server store                                                                                                                                                        |
| 3 — workspace settings A                       | Shell, defaults/provider/storage partial                                                         | Extend shell/effects before vault or import packs                                                                                                                                                                               |
| 4 — workspace settings B                       | Vault, profiles, sites, memory, grants partial                                                   | Extend encrypted current features after pack 3                                                                                                                                                                                  |
| 5 — import/transfer/people/desktop/experiments | `WorkspaceData.tsx`, `server/depth.ts`, `backup-depth.ts`, `organization.ts`, `remote-access.ts` | Existing validated bundles, invites and gated experiments; foreign-profile discovery, comprehensive checksummed workspace transfer, contact directory and desktop streaming remain partial/absent. Extend after settings shell. |
| 6 — marketplace                                | `Marketplace.tsx`, `Connections`, `server/local-catalog.ts`, `shared/catalog.ts`                 | Local templates/MCP/skills exist; supported connector tool use, versioned category catalog and uninstall journeys need extension. No invented Connected state.                                                                  |
| 7 — calendar/routines                          | `Schedule.tsx`, `routines.ts`, `routine-depth.ts`                                                | Cron, timezone, pause/run/calendar feed exist; calendar day status/conflicts, missed-run policy and pill/notification integration need extension after pack 1.                                                                  |
| 8 — usage/dashboard                            | `Usage.tsx`, `shared/usage.ts`                                                                   | Reported usage totals exist; accurate budget denominator, configurable gauges and persisted dashboard widget/tool collection absent. No fabricated percentages.                                                                 |
| 9 — library/attachment pipeline                | `Knowledge.tsx:Library`, `WebFeatures.tsx:FileLibrary`, composer attachments/model content       | Existing attachment extraction, search/download and folders; upload duplicate policy, agent-created attribution, unified typed preview/rename/move and file-read tool need extension.                                           |
| 10 — polish                                    | `Settings.tsx`, `WebVoice.tsx`, `user-behavior.ts`, in-app agent strip, locale catalogs          | Effective voice and several preferences exist; unified persisted notification feed, editable shortcut conflicts, favourite dock and complete translation/RTL pass remain. Native always-on dock is not the in-app strip.        |

## Verification plan

Build in A→N order. Record each newly effective capability in
`docs/FEATURE-MATRIX.md`; add absent visible capabilities to the explicit
`where | element | planned round` ledger in `GAPS.md`. After A–D, E–H and I–N:
real persisted/error browser journeys at three widths, registered controls and
layouts, full local gates, delegated review on every changed path. Exact-head
hosted checks and latest CodeRabbit dispositions remain separate requirements.

## C implementation checkpoint

The original analysis matrix above is retained. The teaching checkpoint now
connects the actual browser recorder to conversation-scoped safe attachments,
reviewed parameterized lessons, real skill revisions, the provider tool loop and
new-input replay. Current-page thumbnails reuse protected capture. Agent replay
checks active turns, permissions, unique selectors, takeover, protected fields and
human checks. Automatic replay, including an owner-started lesson, cannot solve a
human check. Parameterized lessons require explicit values and do not create an
unusable automatic routine; older linked routines are disabled when parameters
are added, without removing history.

Verified local receipts: `artifacts/round16/teaching/README.md` and `REVIEW.md`.
296 units / 56 files, 37 offline contracts, format/web/desktop builds, 13 rendered
browser tests (no retries), 21 targeted layouts / zero findings and 106 distinct
enabled controls / zero failures. Tests are compatible local HTTP/page fixtures,
not real account or autonomous live-model acceptance. D–N / packs remain open.

## D implementation checkpoint (acceptance running)

Extended the existing launcher, browser/files/threads/settings and owner terminal;
no duplicate panel system. Big picture and Ask about this chat are docked. Side
answers use the selected conversation, persist separately from chat messages,
validate restore scope, recover interrupted work as errors and recheck permission
before returning. The existing modal reuses the same scoped component. The owner
terminal now associates/filter jobs by optional agent id while retaining global
jobs. Actual allowlisted child output is tested; no provider-internal shell-log
integration or autonomous model command capability is claimed.

The three-width rendered journey passes its launcher/keyboard, scoped answer,
transport failure/draft recovery, overview, terminal output, file download,
browser/settings, reload and sibling-isolation assertions. Final consolidated
A–D gates and registered panel/browser audits are running. See
`artifacts/round16/panels/README.md`; do not treat this as E–N / packs completion.

### D final local acceptance

The later release verification supersedes the running note above: 301 units / 57
files, 37 offline contracts, format/web/desktop builds, 16 rendered browser tests
(no retries), 48 registered panel/browser state/viewports with zero findings and
150 distinct enabled controls with zero failures. Twelve disabled controls are
not successful operations. Detailed receipts and boundaries are in
`artifacts/round16/panels/`. Retained side answers block destructive scope edits;
archive/hide preserves both history and backup references. Expanded-browser
controls remain accessible after the new menu action. E–N and packs remain open.
