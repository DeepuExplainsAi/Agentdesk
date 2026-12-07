# R16 H — attachment Library and truthful Dashboard

Extends the existing message attachments and persisted virtual-folder metadata.
No duplicate file store, invented agent output or fake widget data.

| area                     | PASS/FAIL/STUB      | how to run it                                                                                                                                                                                 | OCR result                                                                                                                                                   |
| ------------------------ | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Source gates             | PASS                | `npm test` — 326 tests / 61 files; `npm run test:depth:offline` — 37 contracts; `npm run format:check`; `npx vitest run tests/name-hygiene.test.ts`; `npm run build`; `npm run desktop:build` | Three host-applied delegated passes; explicit changed-file rules and hashes accompany this checkpoint                                                        |
| Metadata / backup        | PASS                | `npx vitest run tests/library.test.ts tests/round7-web.test.ts`                                                                                                                               | Four Library regressions plus existing web contracts; restart, legacy migration, orphan rejection and retained-name backup                                   |
| Real rendered journey    | PASS                | `npx playwright test tests/e2e/library.spec.ts --retries=0`                                                                                                                                   | Three tests at 1440/1024/390; upload in chat, exact download bytes, search, scopes, keyboard sort, move failure/retry, reload and delayed-response isolation |
| Related navigation       | PASS                | `npx playwright test tests/e2e/round7.spec.ts --grep='recorded shortcuts' --retries=0`                                                                                                        | Existing global Library shortcut, conflict validation and persistence regression                                                                             |
| Registered controls      | PASS                | `npm run click:audit -- --only='^((empty\|populated)-(library\|dashboard)\|library-.*\|agent-folders)$' --output=.agentdesk/library-controls`                                                 | 13 states complete; 109 distinct enabled controls, zero failures; 8 disabled excluded                                                                        |
| Responsive layout        | PASS                | `npm run layout:audit -- --only='^((empty\|populated)-(library\|dashboard)\|library-.*\|agent-folders)$' --capture --output=.agentdesk/library-layouts`                                       | 39 combinations, zero findings; representative own-app screenshots inspected                                                                                 |
| Dashboard widgets        | STUB                | Open Dashboard: empty guidance, disabled Coming soon control and explicit no-widget-tool disclosure                                                                                           | Manual/agent chart, number and note creation remain pack 8; no agent tool is fabricated                                                                      |
| Full attachment pipeline | STUB                | See GAPS.md and pack 9                                                                                                                                                                        | Automatic agent-output ingestion, agent read/create, richer folders/counts and three-kind preview not accepted by this checkpoint                            |
| Exact-head hosted checks | Pending publication | Follow checks on the existing draft PR after push                                                                                                                                             | Never inferred from local PASS                                                                                                                               |

Use fresh output paths for reruns. The crawl measures visible/persisted effects,
not every possible workflow or every cross-state timing interleaving.

## User-visible contract

- Two Library search fields share the same query; names, virtual folders and MIME
  kinds are searchable with locale-aware nonmutating name/update sorting.
- All files, recent seven days, unfiled and per-agent scopes use actual retained
  attachments. Clear file filters resets search and scope. Folder assignments
  are virtual labels, not arbitrary host filesystem access or folder creation.
- List/grid, sorting, search and scope preferences persist by signed-in identity;
  the side-panel agent scope stays locked. Preferences are local, not cloud sync.
- Failed refresh retains the previous rows with an alert and visible retry.
  Sequence/unmount guards reject stale responses. Switching agents clears old
  rows before loading, so previous-agent attachments cannot remain on failure.
- Folder edits have explicit save/cancel. Failure retains drafts and does not
  change the backend. Refresh and same-agent live attachment updates preserve
  unsaved drafts for retained rows. Navigation/filtering away is not a draft store.
- Source, kind, size and updated time come from existing messages/assignments;
  assistant attachment attribution is not proof of automatic file generation.
- Backups preserve valid folder metadata and legacy virtual names, drop metadata
  for purged attachments, reject invalid references before applying a restore,
  and migrate older backups without this collection. Actual file bytes still
  live in the existing attachment mechanism and authorized download endpoint.

## Evidence and limits

Three host-applied delegated review passes are described in REVIEW.md. OCR rules
are not an independent verdict. The original refresh/live-draft, orphan-backup,
selected-tooltip and mobile-header regressions are preserved privately, along
with interrupted/resource-constrained attempts and the fixture-replay failure.
The final clean matrix is a fresh complete run, not a union relabelled as clean.
The rebuilt bundle was compared with the audited 29-file bundle and is identical.

All screenshots are this application's local disposable fixture UI. No real
provider/account request, paid service, native GUI, hostile multi-tenant,
native-speaker or private-value clearance is claimed. Catalog/name hygiene is
not secret certification. Existing evidence remains intact. I–N and subsequent
packs remain unfinished. No merge is authorized or performed.
