# R17 review dispositions — loop 1 worktree

No final clearance is implied. Current owner round allows at most three review
loops. Loop 1 comprises the inherited actionable findings plus delegated host
inspection and fresh local gate findings. The next automated commit review is
pending. Earlier R16 loop counts are historical, not reused as this round's count.

| comment / finding                                                                                         | file                                       | disposition / regression                                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4839428030 stale close completion clears a newer browser capture                                          | src/components/SidePanel.tsx               | Valid; completion now requires the operation generation, including focus request continuations. A → C → A delayed-close/capture browser regression passes. Commit pending.                                                                                      |
| Review summary: distinct skill records collide within a reviewed bundle                                   | server/backup.ts                           | Valid; preflight rejects duplicate managed destinations before preview or writes. Unit was red before fix, green afterward. Commit pending.                                                                                                                     |
| Full prior layout 717 cases / 220 findings                                                                | src/layout-fixes.css                       | Valid; bounded live text preserves complete accessible announcement; deliberate hidden visual truncation no longer grows outside the viewport. New 1024/390 many-agent settings regressions pass. Fresh full audit pending.                                     |
| Host: provider preference form was inserted into list fallback and repeated in detail                     | src/components/Providers.tsx               | Valid; one detail-only form remains, eliminating undefined-provider dereference and duplicate controls. New and existing provider browser journeys are required.                                                                                                |
| Host: resource error would rethrow when read                                                              | src/components/ProviderPreferences.tsx     | Valid; explicit load error and retry, with resolved undefined data instead of throwing through the component tree.                                                                                                                                              |
| Host: legacy named-account bulk commit and pool mutation were separate                                    | server/provider-preferences.ts             | Valid; validation precedes a single transaction covering both account records and legacy pool.                                                                                                                                                                  |
| Host: deleting a provider retained its account credentials; missing key could fall back to anonymous HTTP | server/providers.ts                        | Valid; delete clears associated encrypted account records and policy; selected missing credential fails closed. New regressions pass.                                                                                                                           |
| Host: compacting writes emitted no change event                                                           | server/compaction.ts                       | Valid; enter/exit transitions emit change events. Regression asserts observable compacting transition, open running turn, cleanup and model-limit bypass.                                                                                                       |
| Host: grouped settings Match reused imperative component branches                                         | src/components/Settings.tsx                | Valid; grouped sections are keyed by actual section name, remounting the correct component/persisted draft. Cross App behavior → Dock → Island browser regression added.                                                                                        |
| Existing runner-closure test assumed simultaneous same-provider children                                  | tests/runner-closure.test.ts               | Updated for the requested provider execution lease: retain all prior start/drain/release/error assertions, require the second child NOT to start until the first finishes, then assert its start and drain behavior. No timeout increased or assertion removed. |
| Unit gate: shared companion theme fell behind the token source                                            | extension/theme.css                        | Regenerated from the single authored source using scripts/reach-assets.ts; original equality assertion preserved and passes.                                                                                                                                    |
| Offline gate: eight fallback catalogs lacked new keys                                                     | src/locales/*; config/locale-coverage.json | Additive English fallbacks, preserving authored values and placeholder sets; coverage counts updated. Full translation still not claimed. All 37 offline checks pass.                                                                                           |
| Type gate: demo side-call context omitted required empty skills                                           | server/depth.ts                            | Corrected context shape. No paid call or tool grant introduced. Production build passes.                                                                                                                                                                        |

## Remaining scope, not rebutted findings

The required gaps in GAPS.md are not invalid review comments and are not converted
to PASS by this table. In particular, a serialized single-shot child is not a
persistent multiplexed runtime; native preview settings are not a native dock;
no third-party export converter or agent-readable secret-file grant was added.

| additional loop-1 finding                                                | file                                                        | disposition / regression                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Host: default new-agent model could be disabled                          | server/core.ts                                              | Select the first enabled model for implicit environment/demo defaults. Explicit/default assignments still use normal validation. Provider preferences regression passes.                                                                                                       |
| Host: same-millisecond review policy changes collide                     | server/settings.ts                                          | Replace wall-clock revision with monotonic increment. Frozen-clock regression reproduced failure before fix, then passed; memory baseline semantics preserved.                                                                                                                 |
| Host: imported defaults bypass semantic timezone/count checks            | server/backup.ts; server/settings.ts                        | Share semantic validation between save and restore preflight, before files/DB writes. Invalid timezone and limit below imported count reject in both preview/apply; valid restore remains covered. Red/green regression recorded.                                              |
| Host: successful account add could be replayed after refresh failure     | src/components/ProviderPreferences.tsx                      | Separate committed mutation from refresh failure; clear input after committed add, disable mutation while recovery is pending, expose refresh-only action. Real-browser failure injection was red before fix and green after; exactly one add and two final accounts asserted. |
| Visual inspection: companion checkboxes centered and labels ran together | src/components/SurfacePreferences.tsx; src/layout-fixes.css | Scoped grid/label/checkbox layout uses existing design tokens. Original token assertions caught literal declarations; corrected without changing the test. Fresh screenshots require reinspection after full browser run.                                                      |
| Name gate: branch spelling in a new progress paragraph                   | PROGRESS.md                                                 | Use neutral current-session wording in narratives. Hygiene assertion unchanged and focused rerun passes.                                                                                                                                                                       |
| Browser locators: exact wrapping-label lookup / changing range name      | tests/e2e/round17-settings.spec.ts                          | Use the actual combobox role/name and a stable opacity-name prefix during keyboard adjustment. Preserve all save/reload, no-save-on-refusal, geometry, focus and opacity-value assertions. No timeout raised.                                                                  |

The local extractive background-review service initially treated the legacy
per-turn provider-review flag as an alternate enable switch. That let the new
Experimental switch show Off while the new scanner still proposed. Valid host
finding: the scanner now requires its own global enable flag. A regression with
the legacy flag true/global false reproduced a third unwanted proposal before
the fix and retains only the two prior proposals afterward. Legacy explicitly
requested per-turn provider reviews are a separate existing feature, not a free
extractive scan; no sandbox external call was used. The new refresh-only label
was extracted into all catalogs after the unchanged static-text gate caught it.

## Compositing regression found by the full browser run

The first broad browser attempt failed the unchanged 1440px agent-settings and
browser-teaching journeys at their existing 45-second deadline. It is partial
failed evidence, not a full-suite result. The same agent-settings journey passed
against the prior source at 18.8s, then failed against the new source in an
isolated rerun. Trace showed long screenshot/action stalls rather than an API
error. The companion question wash animated the entire surface border palette.

Changed the wash to a narrow, pointer-transparent pseudo-element animated only
with transform/opacity, retaining reduced-motion support and the traveling signal.
The same unchanged 1440px journey then passed at 18.5s. A source regression now
restricts that keyframe to compositor properties; no timeout/assertion was relaxed.
The edge-strip switch also gates the wash, and preview borders follow the same
preference. Full fresh gates are required after this correction.

Review commands on the current implementation: **2 / maximum 3** so far (both targeted `74d737b`); one automated review completed.
The local/inherited host-disposition work called loop 1 above is not a separate
independent automated review. A request acknowledgement is not a completed review.

A related honesty finding: the conversation's legacy history estimate still
implied 75% compaction at the saved agent size after a provider policy override.
It now labels that number as the saved agent window and explicitly says provider
policy can override it or disable early compaction. The account/context browser
journey checks that model-limit mode no longer leaves the unconditional 75%
claim in the composer. No provider-limit discovery is invented.

## Automated review on 74d737b (owner-round loop 1)

The automated review completed after the prior refresh request. The following
are code changes in the follow-up patch, not claims about the
previously reviewed commit. All fixes still require final-head gates/re-review.

| comment                  | file                                                  | disposition                                                                                                                                                                                           |
| ------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4841045632               | GAPS.md                                               | Corrected unkeyed checksum description; not authentication.                                                                                                                                           |
| 4841045651               | server/backup.ts                                      | Reject a selected routine result whose delivery is absent; regression covers preview and restore.                                                                                                     |
| 4841045667               | server/core.ts                                        | Validate account against the resolved pending provider/model pair; regression covers queued switch.                                                                                                   |
| 4841045681               | server/provider-preferences.ts; shared/contracts.ts   | Preserve catalog entries and accept bounded discovered catalog on edit.                                                                                                                               |
| 4841045696               | server/core.ts; server/providers.ts; server/runner.ts | Preserve applicable disabled models on startup and command-provider edits.                                                                                                                            |
| 4841045706               | server/provider-preferences.ts                        | Separate legacy pool replacement from named accounts, validate before replacement; ten-key/clear regression.                                                                                          |
| 4841045716               | server/providers.ts                                   | Skip incompatible selected-account candidates, continue backups, retain error if none; local HTTP fixture regression.                                                                                 |
| 4841045727               | server/settings.ts                                    | Wake the existing runtime scheduler on concurrency changes; queued two-agent regression.                                                                                                              |
| 4841045738               | server/web-features.ts                                | Use a prototype-free accumulator.                                                                                                                                                                     |
| 4841045750               | src/App.tsx                                           | Make hidden dock focusable as keyboard reveal target.                                                                                                                                                 |
| 4841045766               | server/settings.ts                                    | Bump policy revision only when a review value changes; regression covers memory-depth-only save.                                                                                                      |
| 4841045777               | src/components/NativeSettings.tsx                     | Mount preference editor only after workspace snapshot loads.                                                                                                                                          |
| 4841045784               | src/components/ProviderPreferences.tsx                | Filter disabled or unavailable account models.                                                                                                                                                        |
| 4841045799               | src/components/Providers.tsx                          | Hide owner-only preference editor from other roles with explanation.                                                                                                                                  |
| 4841045811               | src/components/Providers.tsx                          | Disable owner-only model controls for other roles with explanation.                                                                                                                                   |
| 4841045824               | src/components/Providers.tsx                          | Default-model choices exclude disabled models.                                                                                                                                                        |
| 4841045832               | src/components/Schedule.tsx                           | Browser timezone used as default again, preventing the newly introduced default mismatch. Cross-zone manual selection/workspace default remains an explicit routine gap, not claimed fixed generally. |
| 4841045840               | src/App.tsx                                           | Reset Settings tab when question navigation closes the overlay.                                                                                                                                       |
| 4841045847               | src/components/SurfacePreferences.tsx                 | Include excluded agent with fresh completion in dock preview when enabled.                                                                                                                            |
| 4841045863               | src/components/WorkspaceData.tsx; shared/contracts.ts | Omit selection for full imports; raise partial selection bound to cover supported collections.                                                                                                        |
| Review architecture note | server/runner.ts                                      | Retain provider lease until subprocess close, including abort/finish; existing runner focused tests pass. Persistent single-process reuse is still unimplemented.                                     |
| Review performance note  | server/memory-reviews.ts                              | Check review enable before building a full snapshot.                                                                                                                                                  |

The broad unit run after these edits initially failed because three new labels
were not extracted into catalogs. All catalogs now include them (hi/es/de
authored, remaining entries explicit English fallback), and the catalog-focused
regression passes. No assertion or timeout was relaxed.

The earlier fresh companion screenshots were inspected: the provider account
page showed account-specific models and retained context size, while the island
settings showed responsive controls and the native-window unavailable message.
The captured island preview had no displayed agent, so it does not establish a
visual pass for a populated native or in-app companion.

## Automated review on 4c01df1 (owner-round loop 2)

| comment                                | file             | disposition                                                                                                                                                                                                                         |
| -------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4841497007                             | server/backup.ts | Normalize results of deleted routines in export and legacy import; retain selected live-result dependency checks. The actual deleted-agent/old-backup regression was red before the fix.                                            |
| 4841497017                             | server/runner.ts | Wait for direct-child exit, then bound inherited-pipe draining and finalize only after close or bounded cleanup. Detached-descendant fixture was red before the fix and passes after; fixture explicitly terminates its descendant. |
| Review architecture note: skill parent | server/backup.ts | Use the native path implementation's `dirname` for exclusive managed-skill file creation. Existing preview/apply skill regressions pass on this host; Windows-host execution remains a separate hosted check.                       |
| Review architecture note: pipe hang    | server/runner.ts | Same bounded post-exit drain fix as 4841497017; no lease is released before direct-child exit is observed.                                                                                                                          |

The earlier broad sweep was deliberately stopped after this new review arrived;
its partial browser inventory is not a pass. A fresh sweep is required for this
follow-up patch. The focused review regressions pass 25 tests across three files;
red and green receipts are retained. The test reproducing the pipe issue is
skipped on Windows and the platform-specific behavior still requires hosted CI.

## Automated review on 891e148 (owner-round loop 3 of 3)

| comment                                         | file                       | disposition                                                                                                                                                                                                                                                                       |
| ----------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4841692286                                      | tests/round6-depth.test.ts | A separate, shorter watchdog makes the await settle before teardown removes the PID file, so `finally` can terminate the fixture descendant even on regression; existing elapsed assertion and overall timeout remain.                                                            |
| Review architecture note: cancelled preparation | server/runner.ts           | Check the abort signal both after asynchronous compaction and at the subprocess entry point. A pre-aborted direct-call regression was red because `spawn` was invoked; it now passes without launching a child. A dedicated during-compaction integration test remains desirable. |

Three automated review loops have completed; the last findings were addressed in
the subsequent patch but an independent review of that patch is not established.
No additional review request was made, and no no-new-findings claim is made.
The prior browser sweep was stopped after the review returned and is partial,
not a pass. Focused tests pass 26/26 after the fix; a new full run is required.

The first full check after loop 3 passed 354 unit tests and 37 offline tests but
failed TypeScript because the new pre-abort fixture omitted two required
runner-definition arrays. The fixture now supplies both empty arrays, and the
unchanged build passes; a fresh full sweep is running. This test-only correction
does not alter runner behavior or the review-loop count.
