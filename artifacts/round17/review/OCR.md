# R17 delegated file inspection

> **Historical, not current-head clearance:** this table describes the bounded
> host inspection before the automated review and follow-up changes. Several
> recorded hashes are now stale, and the additional follow-up/evidence files
> have not received a complete per-file inspection. Zero findings below is not
> a current-head OCR result; current OCR and automated re-review remain pending.

OCR 1.14.9 delegation rules were resolved in five batches and applied by the
host agent to the changed code/diffs and their interacting paths. This is not an
independent automated review or an acceptance verdict. Code uses Solid, so
React-specific hook guidance is applied only where analogous lifecycle rules
exist. No external provider call, credential or reference asset was used.

Scope: current R17 patch against `22b4ff9644c9b7aedbb2a69260afad5864941242`.
Earlier PR changes retain their historical review receipts. Exact inspected bytes
are recorded in [PER-FILE.json](PER-FILE.json); later edits invalidate that file's
hash until reinspection. The report and manifest themselves are plain review
metadata inspected for truthful scope/no sensitive content (no recursive self-hash).

## Findings and limitations

Valid findings were corrected with red/green regressions and tracked in
[DISPOSITIONS.md](DISPOSITIONS.md). Remaining implementation/acceptance gaps in
[the ledger](../gap-matrix.md) are not rebutted by zero code-review severity counts.
Full browser/layout/control and exact-final-head hosted/automated review receipts
are separate gates. No claim of merge readiness is made here.

Per-file remaining findings at these hashes: **0 High / 0 Critical / 0 Medium**.
This is bounded host inspection, not proof that no latent defect exists.

| file                                              | High | Critical | Medium | inspection                                                                                                                                       |
| ------------------------------------------------- | ---: | -------: | -----: | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DECISIONS.md`                                    |    0 |        0 |      0 | Assumptions distinguish local fixtures/native support, validation/payment, serialization/persistent reuse.                                       |
| `GAPS.md`                                         |    0 |        0 |      0 | Unfinished required and optional capabilities remain explicit blockers; earlier model-switch row reconciled.                                     |
| `PROGRESS.md`                                     |    0 |        0 |      0 | Historical acceptance separated from R17 incomplete gates; neutral narrative naming.                                                             |
| `artifacts/round16/gap-matrix.md`                 |    0 |        0 |      0 | Historical checkpoint preserved and new-round acceptance explicitly distinguished.                                                               |
| `artifacts/round16/phase-jn/review/README.md`     |    0 |        0 |      0 | Links and historical gate counts inspected; no claim that old receipts accept current changes.                                                   |
| `artifacts/round17/gap-matrix.md`                 |    0 |        0 |      0 | Initial inventory preserved; current classifications include required PARTIAL blockers and explicit subtotals.                                   |
| `artifacts/round17/review/DISPOSITIONS.md`        |    0 |        0 |      0 | Inherited/fresh host findings, red-green receipts and test changes distinguished from automated review clearance.                                |
| `artifacts/round17/review/rules-docs-assets.json` |    0 |        0 |      0 | Actual local delegation-rule receipt; inspected as metadata, not an independent review verdict.                                                  |
| `artifacts/round17/review/rules-server.json`      |    0 |        0 |      0 | Actual local delegation-rule receipt; inspected as metadata, not an independent review verdict.                                                  |
| `artifacts/round17/review/rules-shared.json`      |    0 |        0 |      0 | Actual local delegation-rule receipt; inspected as metadata, not an independent review verdict.                                                  |
| `artifacts/round17/review/rules-tests.json`       |    0 |        0 |      0 | Actual local delegation-rule receipt; inspected as metadata, not an independent review verdict.                                                  |
| `artifacts/round17/review/rules-ui.json`          |    0 |        0 |      0 | Actual local delegation-rule receipt; inspected as metadata, not an independent review verdict.                                                  |
| `config/locale-coverage.json`                     |    0 |        0 |      0 | Fallback counts recomputed from actual catalog equality; no full prose translation claim.                                                        |
| `docs/FEATURE-MATRIX.md`                          |    0 |        0 |      0 | R17 delta scoped to implemented mechanisms; unresolved scope points at current ledger.                                                           |
| `extension/theme.css`                             |    0 |        0 |      0 | Regenerated from the authored token source; equality assertion unchanged.                                                                        |
| `server/auth.ts`                                  |    0 |        0 |      0 | Owner-only authorization covers every new provider command; restricted-role regression retained.                                                 |
| `server/backup.ts`                                |    0 |        0 |      0 | Subset checksum/dependencies and managed paths revalidated; destination collisions and semantic defaults reject before writes.                   |
| `server/compaction.ts`                            |    0 |        0 |      0 | Running lifecycle published and cleared in finally; model-limit bypass retained; browser visibility remains a gap.                               |
| `server/core.ts`                                  |    0 |        0 |      0 | Disabled models validated; implicit defaults choose enabled models; live agent limit and explicit preferences preserved.                         |
| `server/depth.ts`                                 |    0 |        0 |      0 | Background timer unref/close cleanup; quoted local reviews require approval; side-call instruction context is bounded.                           |
| `server/memory-reviews.ts`                        |    0 |        0 |      0 | Own global gate, deterministic signature/reset, turn/idle threshold, pending deduplication and owner-only proposal lifecycle inspected.          |
| `server/model-context.ts`                         |    0 |        0 |      0 | Memory depth consumed by bounded retrieval; quoted shared-table data remains marked untrusted.                                                   |
| `server/provider-preferences.ts`                  |    0 |        0 |      0 | Bounded discovery before transactional encrypted writes; endpoint/capacity rechecked after await; assignment/model/owner constraints.            |
| `server/provider-queue.ts`                        |    0 |        0 |      0 | FIFO lease with queued abort removal, idempotent release and independent-provider progress; not persistent process reuse.                        |
| `server/providers.ts`                             |    0 |        0 |      0 | Assigned-key failure closed; account secrets removed on deletion; disabled backups and endpoint changes guarded.                                 |
| `server/runner.ts`                                |    0 |        0 |      0 | One lease wraps all CLI entry paths; finally releases counts and lane; cancellation/drain and shared instructions preserved.                     |
| `server/runtime.ts`                               |    0 |        0 |      0 | Effective host/global/per-agent concurrency gates; scheduling, held providers and completion cleanup retained.                                   |
| `server/settings.ts`                              |    0 |        0 |      0 | Shared semantic validation; monotonic policy revision; schemas validate finite integer bounds and provider defaults.                             |
| `server/web-features.ts`                          |    0 |        0 |      0 | Inventory labels match actual byte basis; cleanup authority unchanged; disabled connections rejected before any invocation.                      |
| `shared/contracts.ts`                             |    0 |        0 |      0 | Validated bounded optional settings and selected-import shape; prior commands retained.                                                          |
| `shared/depth-contracts.ts`                       |    0 |        0 |      0 | New commands use strict bounded IDs/models, trimmed key length, integer context bounds and enum policy.                                          |
| `shared/surfaces.ts`                              |    0 |        0 |      0 | Schema defaults/bounds, shared projection, transition-only completion expiry and hidden-agent exclusion inspected.                               |
| `shared/types.ts`                                 |    0 |        0 |      0 | Additive optional delivery lifecycle/model availability fields preserve old snapshots.                                                           |
| `src/App.tsx`                                     |    0 |        0 |      0 | Single feed/timer with cleanup; actual dock visibility/selection/signals and Updates navigation; native behavior not claimed.                    |
| `src/components/Channels.tsx`                     |    0 |        0 |      0 | Last delivery tool/error/context label is escaped text; existing grouped landing/ask-bar behavior retained.                                      |
| `src/components/Conversation.tsx`                 |    0 |        0 |      0 | Compacting indicator checks matching running conversation; persisted messages/errors and narration untouched.                                    |
| `src/components/LocalPreferences.tsx`             |    0 |        0 |      0 | Bounded numeric/timezone defaults sent to validated command; busy/error handling and disabled spending/attribution reasons.                      |
| `src/components/LocalSettingsPreview.tsx`         |    0 |        0 |      0 | Actual connection command gate and persisted switches; address copy has manual fallback; streaming disabled.                                     |
| `src/components/MemoryPreferences.tsx`            |    0 |        0 |      0 | Numeric inputs, explicit local-proposal explanation, owner approval/reject and refresh/error controls inspected.                                 |
| `src/components/ModelPicker.tsx`                  |    0 |        0 |      0 | Disabled models excluded from visible choices and selected-pair validity check.                                                                  |
| `src/components/NativeSettings.tsx`               |    0 |        0 |      0 | Companion controls route to honest preview only; unsupported native sections retain disabled behavior.                                           |
| `src/components/ProviderPreferences.tsx`          |    0 |        0 |      0 | Mutation success separated from refresh failure; refresh-only recovery prevents account-add replay; keys never read back.                        |
| `src/components/Providers.tsx`                    |    0 |        0 |      0 | Exactly one preference form in selected detail; retained catalog toggles use guarded server mutation.                                            |
| `src/components/Schedule.tsx`                     |    0 |        0 |      0 | Existing routine timezone wins; workspace default used only for a new routine.                                                                   |
| `src/components/Settings.tsx`                     |    0 |        0 |      0 | Keyed grouped tab branches remount imperative components; searches, pinned questions and shell routing retained.                                 |
| `src/components/SidePanel.tsx`                    |    0 |        0 |      0 | Focus and close completion require operation generation; A-C-A late completion regression.                                                       |
| `src/components/SidebarPromos.tsx`                |    0 |        0 |      0 | Per-origin local dismissal persistence; no invented installation links; unavailable actions have concrete reasons.                               |
| `src/components/SurfacePreferences.tsx`           |    0 |        0 |      0 | Validated persisted draft, busy/error handling, keyboard sliders, per-agent preview; unsupported native choices disabled.                        |
| `src/components/WebFeatures.tsx`                  |    0 |        0 |      0 | Freed-byte result shown only after confirmed real cleanup; inventory basis and absent release feed explicit.                                     |
| `src/components/WorkspaceData.tsx`                |    0 |        0 |      0 | Selection review invalidated on edits; subset revalidated before apply; success recovery does not replay import; transport disabled.             |
| `src/layout-fixes.css`                            |    0 |        0 |      0 | Announcement bounded without deleting accessible text; companion labels scoped and token-based; motion reduction retained.                       |
| `src/locales/ar.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/de.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/en.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/es.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/fr.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/hi.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/it.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/ja.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/ko.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/pt.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/ru.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/locales/zh.json`                             |    0 |        0 |      0 | Catalog key/placeholder parity and old values preserved; authored hi/es/de entries or explicit English fallback, not full translation.           |
| `src/surface-feed.ts`                             |    0 |        0 |      0 | Single module-root projection; app-owned clock interval has cleanup; no per-surface competing feed.                                              |
| `src/tokens.css`                                  |    0 |        0 |      0 | New companion design declarations centralized; no separate palette.                                                                              |
| `tests/auth.test.ts`                              |    0 |        0 |      0 | Owner-only authorization includes new provider preferences/account/model commands.                                                               |
| `tests/e2e/round17-recovery.spec.ts`              |    0 |        0 |      0 | Real UI bounded live announcements/focus at 1024/390 and delayed close/new capture authority.                                                    |
| `tests/e2e/round17-settings.spec.ts`              |    0 |        0 |      0 | Real UI refused-key/no-save, per-account model/context persistence, injected refresh failure/no replay, companion reload/tabs/update navigation. |
| `tests/import-preview.test.ts`                    |    0 |        0 |      0 | Red-green skill collision, selection dependencies, no-write preflight and invalid-default restore regressions.                                   |
| `tests/memory-reviews.test.ts`                    |    0 |        0 |      0 | Approval/idle/reset validation plus frozen-clock and global-off regressions; fixture output only.                                                |
| `tests/provider-compaction.test.ts`               |    0 |        0 |      0 | Observable running/compacting transition, finally cleanup, failure and model-limit bypass verified.                                              |
| `tests/provider-preferences.test.ts`              |    0 |        0 |      0 | Refusal no-save, sequence/model assignment, no key exposure, deletion cleanup, enabled implicit model and fail-closed credentials.               |
| `tests/provider-queue.test.ts`                    |    0 |        0 |      0 | FIFO non-overlap, independent provider, cancellation, double-release and lane reuse regression.                                                  |
| `tests/round6-connections.test.ts`                |    0 |        0 |      0 | Local fixture adds authenticated model discovery required before legacy key-pool save; failover assertions retained.                             |
| `tests/round7-web.test.ts`                        |    0 |        0 |      0 | Experimental-off regression proves invocation refused without HTTP request; prior grants/encryption assertions retained.                         |
| `tests/runner-closure.test.ts`                    |    0 |        0 |      0 | Existing drain/start/cancel assertions preserved under requested same-provider serialization; no timeout relaxed.                                |
| `tests/surfaces.test.ts`                          |    0 |        0 |      0 | Shared question/unread/working/completion projection, expiry/style gating and schema bounds.                                                     |
| `tests/workspace-defaults.test.ts`                |    0 |        0 |      0 | Persisted defaults/validation, explicit overrides, live agent cap and actual runtime scheduling gate.                                            |
| `artifacts/round17/review/OCR.md`                 |    0 |        0 |      0 | Scope and severity report checked; no recursive self-hash.                                                                                       |
| `artifacts/round17/review/PER-FILE.json`          |    0 |        0 |      0 | File hashes and severity fields generated from this bounded inspection; no recursive self-hash.                                                  |
