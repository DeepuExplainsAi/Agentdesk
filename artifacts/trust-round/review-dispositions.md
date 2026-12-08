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
