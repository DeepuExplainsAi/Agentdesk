# R16 behaviour gap matrix — analysis before implementation

Baseline: implementation commit `5fb6f6c` plus review receipts `e931cc1`.
This is a source-level gap check, not a parity or acceptance claim. Existing
REAL entries in `docs/FEATURE-MATRIX.md` are narrower than completion of the
whole corresponding section below. Reuse those implementations.

Planning status: the initial access limitation is superseded. The behavior-only
requirements below extend the baseline gap check. Implementation acceptance
comes only from our own rendered journeys, durable data and quality-gate receipts;
labels and planned requirements do not establish successful operation.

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

## Behavioral refinements — implementation requirements

These rows refine the baseline, not certify completion. Existing checkpoints
remain the only implementation evidence. Unactivated control effects, external
service success, native capability and cross-device behavior are not inferred
from labels. Recheck the applicable rows before each E–N implementation; reuse
existing scoped stores, authorization and adapters.

| area | requirement                                                                                                               | existing surface / gap                                                       | next implementation or verification                                                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| A    | Pending questions survive navigation; submitted answer survives provider failure                                          | Persisted questions and deliveries exist                                     | Add rate-limit/error recovery journey without resubmitting the answer twice                                    |
| B    | Peer exchange summary expands separately from final attributed synthesis                                                  | Correlated exchanges implemented                                             | Preserve peer scope while switching agents during work; no completion inferred from queued status              |
| C/D  | Compact page preview, open-page thumbnails, expanded browser, maximize/restore and return-to-chat are distinct operations | Existing browser and panel launcher                                          | Verify focus, active tab, takeover ownership and page state through each transition                            |
| C    | Explicit teaching consent differs from optional passive browsing learning                                                 | Reviewed teach-to-skill exists; passive learning not built                   | Keep passive learning Coming soon; never retain typed secrets or silently record all browsing                  |
| D    | Empty terminal is not proof of an agent shell session                                                                     | Owner command jobs implemented                                               | Keep owner jobs distinct from provider-internal shell output; no fabricated transcript                         |
| E    | Agent name, short title and long behavior instructions remain independently editable                                      | Existing editor fields                                                       | Verify separate persistence, validation and dirty-draft/error recovery                                         |
| E    | Model identity survives panel remount and page reload; availability differs from selection                                | Searchable picker implemented; rendered reload regression passes locally     | Fix the root cause before marking E complete; preserve configured identifiers verbatim                         |
| E    | Backup summary distinguishes ordered failover from confirmation-first policy                                              | Ordered backup editor in progress; confirmation-first policy not implemented | State actual automatic/manual semantics; confirmation-first remains Coming soon until enforced in runner       |
| E    | Voice settings distinguish per-agent override from inherited personal defaults                                            | Effective per-agent booleans in progress                                     | Document current boolean semantics; do not label a fixed boolean as inherited Default                          |
| E    | Skills distinguish all/local/enabled; local revisions differ from catalog descriptions                                    | Existing local/catalog stores plus scoped filters in progress                | Verify origin, revisions, assignment counts, toggles and creation persist independently per agent              |
| E/H  | File summary reports stored bytes as well as file count; collections use appropriate units                                | Agent-scoped list counts in progress                                         | Derive bytes from authorized library records; distinguish unavailable/error from empty                         |
| F    | Per-step queue, elapsed run, stop, result and copy-result are independent from global run/pause                           | Workflow engine exists; canvas controls partial                              | Test queued-to-running-to-terminal transitions, stop and repeated run; no false success while queued           |
| F    | Output body can inherit prior node input when empty                                                                       | Existing graph executor                                                      | Verify explicit title/body overrides and empty-body behavior with typed edges                                  |
| F    | Toolbar controls have persisted semantics, including text/notes and graph overview                                        | Canvas tools partial                                                         | Audit each enabled tool; absent tools remain Coming soon, not decorative clickable controls                    |
| G    | Unknown cost and missing cache data remain unknown even when token totals exist                                           | Reported-usage aggregation exists                                            | No zero-cost inference; preserve independent cache denominators and collection/update timestamps               |
| H    | Empty filtered library differs from an empty workspace; folder scope survives view changes                                | Existing library filters                                                     | Test folder/recent/unfiled/search/list-grid transitions with real attachments                                  |
| I    | App details expose actual connection status, metadata, connect action and return navigation                               | Existing marketplace/connection editor                                       | Gap-check details route and category/search back-navigation; do not infer successful connection from a button  |
| I    | Installing an agent template can require explicit computer-use permission                                                 | Existing template grants and permissions                                     | Require consent before capability use, retain denial as valid outcome                                          |
| J    | Runtime availability, account sign-in, API-key presence and enabled use are separate states                               | Provider adapters have distinct capabilities                                 | Render truthful per-adapter state, install failure and recovery; never imply native login from saved key alone |
| J    | Cache mode/retention is provider-specific                                                                                 | Prompt-cache controls vary                                                   | Expose only supported/effective adapter behavior; unknown capabilities stay disabled                           |
| J    | Runtime removal preserves agents, history and account configuration                                                       | Existing runtime operations need scoped verification                         | Separate runtime uninstall from credential/config deletion; no owner cleanup without authorization             |
| J    | Local discovery includes opt-in scan, endpoint/folder rows, registry and custom process agents                            | Existing provider discovery partial                                          | Validate each add/remove/rescan; no network-wide scanning or external account calls in fixtures                |
| J    | Device-code login has connecting/cancel, code entry, expiry and failure recovery                                          | Native login adapters partial                                                | Use fake CLI fixtures only; QR display is not authentication success                                           |
| K    | Notification categories, preview privacy, test delivery, sound preview and device-away routing are distinct               | Browser notifications partly implemented; cross-device relay absent          | Test actual browser effects; cross-device routing remains Coming soon                                          |
| K    | Speech engines/downloads, preferred languages, reply voice/speed and conversation silence/PTT are separate settings       | Browser speech exists; local bundled engines absent                          | Preserve platform limitations; no downloaded-offline-engine claim from browser speech                          |
| K    | Profile includes sessions, activity, frequent collaborators and model usage                                               | Sessions/usage exist; profile aggregation partial                            | Compute from actual account-authorized events; no fabricated insights or referral credits                      |
| K/N  | Mobile pairing transport and permanent-link management are separate from phone-store promotion                            | Local companion exists; managed relay/store setup absent                     | Show real local setup only; no native phone-app acceptance or managed relay claim                              |
| K    | Startup/restore/background and update download/install options must have native effects                                   | Desktop shell partial                                                        | Unsupported platform controls remain disabled with reason; no persisted-only fake operation                    |
| L    | Default limits distinguish global threads, per-agent threads and total agents                                             | Current concurrency/defaults partial                                         | Verify actual enforcement and per-agent overrides; credits require real ledger, never invented balance         |
| L    | Memory count/review interval, skill-learning policy and browsing-learning consent are distinct                            | Memory store exists; automated policy partial                                | Bound actual review work; keep unbuilt policy disabled and explicit                                            |
| L    | Browser profile/proxy assignment, secret calendar-feed reveal and sites are independent                                   | Existing profiles/routines/sites                                             | Verify ownership, redaction and permission boundaries; feed URLs are secrets                                   |
| L    | Storage shows remeasurement, timestamp, free disk, processes, area totals, per-agent usage and largest chats              | Inventory/diagnostics exist; presentation partial                            | Use measured bytes and real process state; log-clear is explicit destructive operation                         |
| L    | Remote control eligibility, local consent and host-component availability are separate                                    | Remote command companion is not full desktop streaming                       | Keep streaming Coming soon; deny on missing host/consent, no fake active session                               |
| L    | Transfer excludes credentials, sign-ins, connector secrets and personal-device preferences unless explicitly reviewed     | Existing portable bundles have defined scope                                 | Retain versioned dry-run/integrity/rollback; document actual collection scope, no silent secret migration      |
| M    | Above-app dock requires platform capability; missing target display has fallback                                          | Native floating dock absent; in-app strip exists                             | Native capability warning and display fallback are required before calling this implemented                    |
| M    | Attention inclusion, finished-work display, idle hide/reveal strip and per-agent membership are separate                  | Disabled native settings                                                     | Build effective lifecycle/window behavior, not preference-only switches                                        |
| N    | Desktop browser use does not establish native mobile application operation                                                | Companion/extension boundaries documented                                    | Test each actual distribution/connection route separately; retain honest Coming soon                           |

### E acceptance refinements

The persisted model-selection regression passes locally at all three widths.
Collection-unit/origin and backup-order/recovery journeys now run locally;
retain sibling-agent isolation and exercise
unsupported speech/transport states. Existing E changes are work in progress,
not delivered acceptance. No F–N implementation is marked complete here.

### E local acceptance checkpoint

Extended existing stores and surfaces without a parallel configuration system.
Model identity, autosave draft/retry, real chat accent and explicit per-agent
browser voice preferences now pass rendered persistence checks. Scoped file
count/bytes, memories, tables and skill local/catalog filters, creation, revisions
and enable state are checked. Ordered backup add/reorder/remove, load/save error
recovery, reload, restart and sibling isolation reuse the compatible runner.

Local gates: 305 units / 58 files, 37 offline contracts, format/hygiene/web/desktop;
12 settings/skill/inventory browser tests and 18 prior-feature regressions (shared
inventory cases overlap); 57 targeted state/viewports / zero findings; 205 enabled
controls / zero failures, 25 disabled excluded. Three-pass host-applied delegated
review and explicit-path rules are in `artifacts/round16/settings/`. No native,
offline speech, real-account or live-provider acceptance is inferred. Advanced
confirmation-first/inherited-default policy stays separate; F–N and packs remain
unfinished. Exact-head hosted verification is tracked on the draft PR.

## F local acceptance checkpoint

Extends the existing run/version/trigger services, not a second executor or queue.
Isolated execution uses matching saved-graph results with scope-safe idempotency;
conditional joins select the latest predecessor and eligible branch, not both
mutually exclusive outcomes. Real queued stop, run/result display, clipboard,
foreground output title/body fallback, activation, persisted note/accent/lock and
node search have actual effects. Unsupported drawing/shapes, external-tool
templates and background/native notification delivery remain in `GAPS.md`.

Local receipts: 311 units / 59 files, 37 offline contracts, format/hygiene/web/desktop,
three expanded workflow journeys and seven inventory regressions; fifteen earlier
workspace browser regressions remain separately reported. Fifteen registered
states / 45 layout combinations have zero findings; 122 distinct enabled controls
have zero failures, 15 disabled excluded. See `artifacts/round16/workflows/`
for exact reproduction and three-pass host-applied delegated review. No live
provider/account, installed-extension, native GUI or native-speaker acceptance.
G–N and packs remain unfinished. Exact-head hosted verification is separate.

## G refinement before implementation

Reuse the existing delivery-reported accounting ledger, filtering/grouping/CSV
helpers and Usage route. Do not create a second billing database or invent a
provider price list. Agent/date scope must apply to message counts as well as
deliveries; scoped editor usage cannot leak workspace-wide message totals.

Add metric/range/agent controls, real refresh with retained error/retry state,
daily reported values with a day-to-breakdown action, cache-aware totals only
when the provider actually reports enough compatible fields, and collection /
snapshot timestamps with explicit provenance. Unknown price is not zero. Missing
cache metadata cannot turn all prompt tokens into uncached input. Multi-request
tool turns must not claim complete cache metrics after a missing reporting round.
Skill-level causal cost attribution and non-delivery direct model calls remain
explicit gaps; assigning a skill to an agent does not prove the skill caused an
entire turn's cost. No G acceptance is claimed by this refinement.

## G local acceptance checkpoint

The existing delivery ledger now carries compatible reported cache fields and
explicit prompt/output/cache completeness through duplicate events, tool rounds,
restart and validated backups. Missing/invalid parts stay unknown in derived
metrics; CSV preserves raw reports and flags. Agent/date filters scope both
messages and deliveries. The agent editor opens a locked scoped panel rather
than the global Usage page. Real refresh error/retry retains prior data and its
last successful timestamp. Daily charts contain actual reported day groups,
clearable day breakdown, provider values, truthful totals and provenance.

A later provider transport failure after tool work now stops for review instead
of automatically replaying tools on a backup and replacing their usage. Ordinary
before-tool fallback remains available. Local HTTP/SSE and rendered regressions
cover the distinction; no real provider or paid account was used.

Local gates: 321 units / 60 files, 37 offline contracts, format/name hygiene,
web/desktop, four rendered browser tests without retries (three expanded
width-specific journeys and the earlier three-width reported-share/accessibility
regression). Nine registered states, 27 layout combinations / zero findings,
92 distinct enabled controls / zero failures; six disabled excluded.
`artifacts/round16/usage/` retains own-app screenshots and three host-applied
review passes, not independent/native/live acceptance. Skill causality,
authoritative budgets/invoices, incompatible cache fields and non-delivery direct
calls remain explicit gaps. H–N and packs are unfinished; exact-head hosted
verification is separate.

## H refinement before implementation

Extend the current message-attachment library and persisted folder assignments,
not a second file store. Wire both search fields to file results, make sidebar
scope changes explicit and resettable, add genuine list/grid rendering and
recoverable loading/move failures. Preserve scoped attachment downloads and
existing skill/connection tabs. File source/kind/timestamps must come from stored
messages and attachments. Folder moves must survive restart and validated
backup, not merely appear changed in the browser.

Expose a truthful Dashboard empty destination; chart/number/note widget creation
remains an explicit disabled Coming soon boundary for pack 8, not a pretend tool
or sample data. The later attachment-pipeline pack will gap-check these existing
capabilities rather than replace them. No H acceptance is claimed yet.

## H local acceptance checkpoint

The existing attachment Library now has shared search, real all/recent/unfiled/
agent scopes, clear/reset, list/grid, locale-aware name/update sort, stored source/
kind/time, identity-scoped reload preferences and explicit folder save/cancel.
Move failures retain drafts and the backend remains unchanged until retry;
refresh failure retains rows. Stable row identity preserves unsaved drafts on
refresh and live attachment updates; stale prior-agent responses cannot replace
the newer scope. Backup migration preserves legacy labels and validates retained
attachment references without a duplicate file store.

Dashboard is a navigable empty page with disabled Coming soon widget creation
and an explicit no-agent-widget-tool disclosure. Pack 8 widgets and the full pack
9 upload/read/create/preview pipeline remain gaps. This is not sample-widget or
mock file-generation acceptance.

Local evidence: 326 units / 61 files, 37 offline contracts, format/hygiene/web/
desktop, three expanded journeys without retries plus the existing Library
shortcut regression. Thirteen registered states, 39 layouts with zero findings;
complete control totals and three host-applied delegated review passes are in
`artifacts/round16/library/`. Hosted verification is separate; I–N and packs remain
unfinished. Prior screenshots and failed/interrupted receipts are preserved.

## I refinement before implementation

Reuse the existing bundled agent/skill templates, connector catalog, installation
commands and owner-granted connection runner. Add category counts and real
category/See-all filtering, explicit search-empty recovery and stable tab/search
preferences. Categories describe actual bundled entries rather than suggesting
unavailable integrations work. Preserve disabled external connectors and all
owner-only credential boundaries.

The current Add custom action searches the document by an English label, which
is fragile under localization. Replace that with a component-owned focus target.
Guard repeat submissions and concurrent installs, retain failed drafts with
visible retry, and verify installed agents/skills and custom connections after
reload in the real UI. No new third-party account integration is implied. No I
acceptance is claimed by this refinement.

## I local acceptance checkpoint

Marketplace now extends existing templates/catalog commands with real category
counts and See-all scope, agent/skill category filtering, shared search, reset/
empty recovery and identity-scoped local reload preferences. Component-owned
refs make Add custom/Configure work in translated UI; returning to Apps does not
replay an old focus request. Constrained inner scrolling preserves the header,
and count buttons wrap at narrow widths.

Custom connection failure retains drafts and selected grants. The real local
version invocation, disable/enable and reload journey uses the existing runner,
not a mocked Connect success. Agent installs coalesce concurrent requests into
one agent/installation; failed creation remains retryable. Skill retry persists
its chosen agent, and pending submission guards prevent dialog replacement.
External account cards stay disabled; no signed remote catalog/account bridge is
implied. Existing versioned local-catalog install/uninstall remains verified.

Local gates: 329 units / 62 files, 37 offline contracts, format/hygiene/web/
desktop, five focused browser tests without retries. Four Marketplace tests
include German focus and three-width recovery; the fifth preserves both existing
versioned bundles at three widths. Fourteen registered states, 42 layouts with
zero findings; complete control totals and review are in
`artifacts/round16/marketplace/`. Hosted verification is separate. J–N and later
packs remain unfinished. Earlier screenshots and failed receipts are preserved.

## J–N local implementation checkpoint

The earlier J–N planning rows are now dispositioned in
[`phase-jn/review/README.md`](phase-jn/review/README.md), with explicit PASS (local)
and anchored STUB rows. This does not supersede the scope of older checkpoints.
The current phase extends existing provider/settings/vault/backup/browser stores;
it does not add native runtime installers, OAuth protocols, billing, pairing,
network transfer, native overlays or a signed update feed.

Current local receipts: 339 units / 65 files, 37 offline contracts, web and desktop
builds, 36 rendered browser journeys without retries. The complete earlier
239-state control audit exposed two failures; both are preserved and dispositioned
rather than relabelled PASS. The broad post-review layout/control reruns and
exact-final-head hosted acceptance remain pending. PR #4 remains draft.

See the current [feature matrix](../../docs/FEATURE-MATRIX.md),
[review dispositions](phase-jn/review/DISPOSITIONS.md) and
[delegated host inspection](phase-jn/review/OCR.md). Private behavior-reference
frames/assets are not part of these receipts.

## OCR review status at head 144d06d (PR #4 update)

| Item | Status | Reason |
| --- | --- | --- |
| Delegated OCR review of the 80-file reviewable set | **Unavailable for this head (not cleared)** | The reviewing tool named in `artifacts/review-hardening/ocr-manifest.json` (`open-code-review` v1.14.9) is not installed in this sandbox and is not published on the npm or PyPI registries reachable from it. Its reviewable set cannot be regenerated here, and the earlier sets were for earlier heads. Host review is required to clear this. |
| Direct read of the code changed in this update | Done, no High or Critical found | `src/browserSendState.ts`, `src/browserFailedMessages.ts`, the 401 path in `src/api.ts`, the browser pane in `src/components/SidePanel.tsx`, `assertTurnSupported()` in `server/runner.ts`, and the `r17FailedClearRetrying` entries in the 12 locale catalogues. This does not clear the rest of the changed files. |
