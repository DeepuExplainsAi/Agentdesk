# Inherited review findings

| Finding                                                                              | File                                                 | Fix / evidence                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runner definition and environment could come from different edits during compaction  | `server/runner.ts`                                   | Capture environment synchronously with the definition before compaction yields. `tests/runner-config.test.ts` reproduced `old:new` before the fix and asserts `old:old` after a real local child launch.                                     |
| Missing existing agent context window silently changed from 16,000 to 200,000 tokens | `server/provider-preferences.ts`, `server/backup.ts` | Preserve the old fallback for existing missing windows and restore it for old backups; `tests/provider-preferences.test.ts` covers current storage, partial edit and preview/restore. New agents still receive the explicit current default. |

The migration ordering regression is separately covered by
`tests/storage-trust.test.ts`; failed SQL leaves the previous data and version
intact, and a corrupt fixture is not replaced with an empty database. These
focused results are not evidence of automatic backup or full migration recovery.
Full gates, exact-head hosted checks and independent review are pending.

A hosted Windows unit job on `f49a031` failed when the corrupt-database fixture
tried to remove a still-open file (`EBUSY`). SQLite initialization previously
left its connection open when a startup pragma failed. A direct close-on-failure
regression was red before the change and green afterward; the original exception
is preserved. Hosted Windows re-verification is required on the follow-up head.

## Follow-up review 6243126430

- Fixed context display and mode switches retaining each agent's window until an explicit provider-wide size is saved. `tests/provider-preferences.test.ts` proves both legacy and explicit agent fallbacks.
- Fixed restore of an obsolete delivery reference after routine reassignment and agent deletion. `tests/import-preview.test.ts` proves preservation; the existing excluded-delivery test still rejects omitted dependencies.
- The process-handoff architecture concern is valid and **unresolved**: a detached descendant can survive the bounded drain; direct-child serialization is not a process-tree exclusivity guarantee. The existing `tests/round6-depth.test.ts` exercises the detached-pipe limitation (POSIX only). An OS process containment implementation and cross-platform validation remain needed.

## Follow-up review 6243447514

- Fixed selected version-2 import when the optional legacy results collection is absent. `tests/import-preview.test.ts` tests nonempty selection, preview and restore; the excluded-delivery dependency check remains covered.
- Fixed named-account requests advancing the separate rotating-pool cursor. `tests/provider-preferences.test.ts` proves a failed assigned call does not advance that cursor.

## Follow-up review 6243745615

- Fixed credential/endpoint mismatch: the HTTP credential is now captured alongside the provider before the compaction await. A controlled real HTTP regression in `tests/provider-races.test.ts` was red and now passes.
- Fixed stale concurrent pool writes: a later request supersedes earlier in-flight validations. The same test file proves a later clear cannot be undone by a delayed validation. This is process-local ordering, not a distributed lock.

## Runtime round — inherited findings

| Finding                            | Disposition                                                                                                                                                                           | Evidence / limit                                                                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Public model-list transport        | The specific raw-body claim is rebutted: production imports the fetch API, which returns a response with a web-stream reader; both paths now use a typed bounded model-list response. | `tests/provider-public-response.test.ts` exercises production routing with a mocked public response; no live HTTPS vendor claim.                                         |
| Deleted history during preparation | Fixed by fingerprinting persisted conversation rows, retrying one changed snapshot and checking again at dispatch after DNS.                                                          | `tests/history-revision.test.ts`, `tests/provider-history-send.test.ts`, `tests/provider-history-public.test.ts`.                                                        |
| Detached descendant during handoff | Open and valid; no whole-process-tree containment is implemented.                                                                                                                     | `tests/round6-depth.test.ts` documents the bounded pipe-drain limitation, not a termination guarantee; native cross-platform containment and verification remain needed. |

Automated follow-up review 6245541186: fixed endpoint/credential pairing on a
history retry by retaining the original pair; `tests/provider-history-public.test.ts`
reproduces the endpoint change and checks that the original pair is retained.

Automated follow-up review 6245755424: the pending history retry now fails
closed if the endpoint or selected credential state changed, asking the owner to
retry so endpoint and credentials are reselected together; unchanged selections
retain one bounded history retry. `tests/provider-history-public.test.ts` covers
the simultaneous edit and deletion. Reselection is manual, not automatic.

## Follow-up review 6249839346

- Reopened browser pane send completion: fixed by renderer-shared pending/draft state and matching send IDs. The browser regression in `tests/e2e/browser-teaching.spec.ts` fails on `4830f40` and passes after `e64dfc6`, including preservation of edits made while pending and lost-ack retry.
- CLI runner configuration race: fixed by checking the definition and encrypted environment together immediately before spawning and failing closed for manual retry. `tests/runner-config.test.ts` fails on `4830f40` and verifies executable-only, environment-only and combined changes plus a successful retry after `bfbba77`.

These fixes do not establish process-tree containment, supervision or the other open gates.
