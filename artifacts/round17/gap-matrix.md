# R17 settings, surfaces and behavior sweep — analysis ledger

Same branch and draft PR #4. This is a new owner-scoped round, not authorization
to merge or mark ready. Previous round receipts retain their original scope.
Review loops for this round: not started (maximum three).

## Existing-mechanism check and work order

| area                                            | existing mechanism                                     | initial gap / work                                                                                                                                                |
| ----------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prior audit                                     | PendingQuestionTabs, layout geometry scanner           | Bound the announcement box without dropping live semantics or changing scanner thresholds; add a many-agent regression.                                           |
| Prior review                                    | SidePanel close completion; backup preflight           | Use generation authority on completion; reject cross-record skill destination collisions before preview.                                                          |
| J models                                        | provider.save / validateProvider                       | Retain a separate disabled-model catalog and enforce effective availability for current/default/pending assignments.                                              |
| J credentials                                   | encrypted provider pools / model discovery             | Add validated named key accounts, per-agent assignment and account-specific discovery; never expose key material.                                                 |
| J process                                       | runJsonLines / Runtime lanes                           | Share one per-provider execution lease across all agent/routine entry paths; retain cancellation and do not promise unsupported protocol multiplexing.            |
| J context                                       | compactHistory / agent contextWindow                   | Provider-scoped retained size/model-limit policy and visible compaction lifecycle, without removing the per-agent override.                                       |
| J runtime/registry/custom/local                 | RunnerManager, pinned installer, adapters              | Extend existing forms only. Vendor sign-in/runtime removal that cannot retain accounts safely stays disabled with concrete GAPS rows.                             |
| K local settings                                | Settings, appearance, Keyboard, Account, native bridge | Preserve effective existing controls; explicitly register remaining unavailable choices.                                                                          |
| L identity/defaults                             | settings.update, LocalPreferences                      | Add validated effective settings only; numeric fields must enforce real limits, not merely persist inert values.                                                  |
| L memory                                        | memories / review commands                             | Reuse approval lifecycle; register unsupported background scheduling rather than simulate it.                                                                     |
| L vault                                         | encrypted vault / browser secure input                 | Retain invisible-to-agent login path; add explicit file-read grant only with safe, authorized managed-file access.                                                |
| L profiles/routines/sites/members/audit/storage | existing service-specific surfaces                     | Reuse current services; unsupported host/network/publishing or destructive cleanup is visibly unavailable with reasons. No destructive production-workspace test. |
| L import/transfer                               | shared backup validator / WorkspaceData                | Dependency-safe item selection; separate staged transfer explainer with disabled network step.                                                                    |
| M surfaces                                      | in-app dock / NativeSettings / desktop IPC             | One shared event projection for questions/completions/unread; persistent working preview. Native capabilities require shell authority and verified support.       |
| N promos/updates                                | sidebar cards / desktop updater                        | Persist dismissal; link update chip to actual version/channel/release metadata, never manufacture dates/releases.                                                 |

## Ten-check audit (before changes)

| check                    | initial status | disposition required                                                                                 |
| ------------------------ | -------------- | ---------------------------------------------------------------------------------------------------- |
| 1 Questions              | PARTIAL        | Announcement geometry; retain title/hint/terminal actions/up-cycle/pinned tabs/counts.               |
| 2 Workflows              | BUILT          | Existing local graph semantics; unavailable drawing/native notifications remain explicit boundaries. |
| 3 Threads                | PARTIAL        | Add truthful per-row narration/warning and an agent-selected ask composer.                           |
| 4 Coordination           | PARTIAL        | Retain authorized recipient/mention routing and browser inline send; close-generation regression.    |
| 5 Browser loop           | BUILT          | Existing reviewed parameterized local replay, recording clock and manual challenge handoff.          |
| 6 Settings/style         | BUILT          | Existing searchable dual shells and actual presentation preference; keep native boundaries distinct. |
| 7 Vault                  | PARTIAL        | Extend typed catalog/exposure/grants or concrete disabled path; no plaintext in snapshots.           |
| 8 Import                 | PARTIAL        | Item selection and distinct source next steps; network wizard disabled at actual boundary.           |
| 9 Providers              | PARTIAL        | Retained disabled models, accounts and provider context/execution discipline.                        |
| 10 Account/native/update | PARTIAL        | Effective preview/preferences or concrete disabled controls and anchored reasons.                    |

## Required behavior deltas

| delta                                             | initial status | implementation target                                                                                  |
| ------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------ |
| Named validated API-key accounts                  | PARTIAL        | Extend encrypted provider service and existing agent configuration, local HTTP contract/journey tests. |
| Provider context policy and live compaction       | PARTIAL        | Shared context policy and runtime status; model-limit mode bypasses early compaction.                  |
| Single provider process under concurrent triggers | MISSING        | Per-provider execution authority, queued cancellation and actual child-process concurrency regression. |

## Optional deltas (no completion claim)

| delta                                             | status  | boundary / next step                                                                                                                  |
| ------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Folder-local pinned order                         | PARTIAL | Existing folders and pin flag; verify folder-local comparator before extending.                                                       |
| Routine preflight script                          | MISSING | Requires constrained agent-folder execution and exact scheduled-only marker semantics; register disabled settings if not implemented. |
| Notification exceptions                           | PARTIAL | Existing notification levels; kinds/devices/mute-window policy needs common delivery enforcement.                                     |
| Rollout early access                              | MISSING | Requires authoritative rollout metadata and per-server subscription; no fabricated release feed.                                      |
| Per-agent voice                                   | PARTIAL | Existing agent voice toggles and browser voice choice; assignment needs actual speech-path consumption.                               |
| Shared writing style / side-question instructions | PARTIAL | Shared instruction prefix exists; verify all direct-call paths.                                                                       |
| Composer list indentation                         | MISSING | Add only with selection/focus-preserving text edits and keyboard regression.                                                          |
| Startup integrity window                          | PARTIAL | Existing pre-server integrity path; native progress window needs verified shell lifecycle.                                            |
| Update deferral for pending questions             | MISSING | Integrate actual updater installation authority; no claim based on a UI-only toggle.                                                  |

Final status counts, results and per-file delegated inspection remain pending.

## Current implementation after the sweep

These are implementation classifications, **not** completed gate results. The
initial tables above are preserved as the starting inventory. Required PARTIAL
rows remain acceptance blockers; recording a gap does not complete the request.

| area                      | status  | implemented / precise remaining boundary                                                                                                                                                                                                                    |
| ------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| J providers               | PARTIAL | Retained model switches, validated sequential key accounts, account-specific agent models and context policy are implemented. Vendor runtime/code sign-in/registry lifecycle remains incomplete; GAPS.md#jn-provider-runtime.                               |
| K user settings           | PARTIAL | Existing local preferences, appearance, keyboard and sessions retained; notification exceptions and native/commercial integrations remain incomplete; GAPS.md#r17-optional-deltas and #jn-commercial.                                                       |
| L General                 | PARTIAL | Server name works; editable logo and local-access deployment authority remain disabled; GAPS.md#r17-general-and-agent-defaults.                                                                                                                             |
| L Providers / Personality | PARTIAL | Live/final narration and shared instructions work; provider integration boundaries remain as J above.                                                                                                                                                       |
| L Agent defaults          | PARTIAL | Validated concurrency/agent limits, timezone, plan and steer defaults work. Spending, script permission and attribution policies remain incomplete; GAPS.md#r17-general-and-agent-defaults.                                                                 |
| L Memory                  | BUILT   | Bounded relevant retrieval depth; local ten-second background scan proposes quoted completed output after turns/idle; policy/memory changes reset baseline; owner decides. No hidden model call or verified-learning claim.                                 |
| L Vault                   | PARTIAL | Typed grouped metadata and owner-mediated page typing retained. Crypto fields and real agent-readable secret files remain unavailable; GAPS.md#r17-vault-and-profiles.                                                                                      |
| L Browser profiles        | PARTIAL | Context isolation and assignment retained; user-agent, viewport and proxy detail controls remain unbuilt; GAPS.md#r17-vault-and-profiles.                                                                                                                   |
| L Routines                | PARTIAL | Existing schedule/webhook fields, calendar URL, pause/history and no-op completion retained. Cross-timezone date selection/workspace default remains unsafe; GAPS.md#routine-date-timezone-boundary. Scheduled preflight script is a separate optional gap. |
| L Sites                   | BUILT   | Existing list/count/expiry/empty state; publishing explicitly disabled without a configured host.                                                                                                                                                           |
| L Members / permissions   | PARTIAL | Authenticated roles, scoped grants, pending link invitations and tokens retained. No invitation email transport; GAPS.md#jn-commercial.                                                                                                                     |
| L Audit                   | BUILT   | Existing filtered searchable actor/time/change records retained.                                                                                                                                                                                            |
| L Storage                 | PARTIAL | Actual area/per-agent file inventory, serialized largest conversations and confirmed eligible-file cleanup with freed bytes. Active-log retention cleanup remains unbuilt; GAPS.md#r17-storage-and-releases.                                                |
| L Remote desktop          | BUILT   | Current server-origin address with copy/fallback; streaming explicitly unavailable.                                                                                                                                                                         |
| L Import                  | PARTIAL | Three source explanations, validated JSON per-item preview/selection and revalidation; no foreign folder/ZIP/cloud converters; GAPS.md#r17-import-formats-and-process-reuse.                                                                                |
| L Transfer                | BUILT   | Separate three-step explainer/current step; scan/target/transport unavailable at the actual network boundary, as allowed by the brief.                                                                                                                      |
| L Experimental            | BUILT   | Connection toggle gates invocation on the server; memory-proposal switch controls the local review service.                                                                                                                                                 |
| L dual settings shells    | BUILT   | Searchable shells share one overlay with pinned questions retained; keyed tab lifecycle prevents stale component reuse.                                                                                                                                     |
| M dock                    | PARTIAL | Persisted in-app visibility, edge, size, auto-hide/pointer reveal, per-agent/unread/completion preferences and shared events. No native separate window or display targeting; GAPS.md#native-companion-surfaces.                                            |
| M island                  | BUILT   | Persisted multi-agent list, size/opacity and interactive preview; native launch and display/overlay choices explicitly disabled with reason, as permitted.                                                                                                  |
| M event mechanism         | BUILT   | Shared projection for question, unread, working and transition-only temporary completion; no completion guessed from old history.                                                                                                                           |
| N promos                  | BUILT   | Browser/server-origin persisted dismissals; unavailable store targets disabled with reasons.                                                                                                                                                                |
| N updates                 | PARTIAL | Chip opens Updates with actual checked-in version and local-development channel. No configured dated published-release feed; GAPS.md#r17-storage-and-releases.                                                                                              |

### Ten-check audit after changes

| check                         | status  | implementation / remaining boundary                                                                                                                                                                        |
| ----------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Questions                   | BUILT   | Existing protocol and keyboard behavior retained; many-agent announcement bounds and focus regressions pass locally.                                                                                       |
| 2 Workflows                   | BUILT   | Existing global pause, live node state/timer/stop, typed taps, selected toolbar, canvas tools, isolated trigger run and output semantics retained. Full current browser/layout/control acceptance pending. |
| 3 Threads                     | BUILT   | Existing grouped statuses and agent-selected ask bar; rows now expose last turn's active tool, compacting or error state.                                                                                  |
| 4 Coordination                | BUILT   | Existing pinned questions, inline browser composer and authorized inbound routing retained; stale-close generation regression added. External service acceptance is not inferred from local fixtures.      |
| 5 Browser loop                | BUILT   | Existing human handoff, record clock, reviewed parameterized lessons and replay retained.                                                                                                                  |
| 6 Settings / style            | BUILT   | Existing searchable dual shells, real narration/dock presentation and retained instructions; grouped-tab lifecycle corrected.                                                                              |
| 7 Vault                       | PARTIAL | Missing agent-readable file path and crypto type; GAPS.md#r17-vault-and-profiles.                                                                                                                          |
| 8 Import                      | PARTIAL | JSON per-item review works; foreign converters missing; GAPS.md#r17-import-formats-and-process-reuse.                                                                                                      |
| 9 Providers                   | PARTIAL | Four surfaces exist but unsupported runtime/code-login/registry paths remain disabled; GAPS.md#jn-provider-runtime.                                                                                        |
| 10 Account / native / updates | PARTIAL | Existing local account surfaces and working companion preview; billing, native pairing and dated release feed unavailable; GAPS.md#jn-commercial and #r17-storage-and-releases.                            |

### Required deltas after changes

| delta                                     | status  | implementation / remaining boundary                                                                                                                                                                                                                                          |
| ----------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Named validated API-key accounts          | BUILT   | Bounded local-fixture authenticated discovery validates before encrypted writes; sequence and account-model assignment persist. Refused key is not saved. Refresh-only recovery does not replay a successful add.                                                            |
| Provider context policy / live compaction | PARTIAL | Retained 200K default and model-limit bypass work; compacting start/exit emit changes and keep running state. Instantaneous extractive work can finish before a browser refresh: no current real-browser live-compacting acceptance receipt; GAPS.md#r17-context-visibility. |
| Single provider process                   | PARTIAL | One execution lease prevents overlapping same-provider children and supports queued cancellation. Single-shot children are still started per sequential turn, not a persistent multiplexed process; GAPS.md#r17-import-formats-and-process-reuse.                            |

Current audit subtotal: **6 BUILT / 4 PARTIAL / 0 MISSING**. Required-delta
subtotal: **1 BUILT / 2 PARTIAL / 0 MISSING**. Optional statuses above remain
unchanged; no optional completion is claimed. Gate results and final exact-head
review/hosted evidence must be recorded separately.

## Review follow-up correction

Routines are PARTIAL after the scheduled-date timezone review: the new workspace
default is not silently used with a browser-local datetime input; cross-zone
selection still requires a timezone-aware editor. This is a required scope
blocker in addition to the previously recorded partial rows.
