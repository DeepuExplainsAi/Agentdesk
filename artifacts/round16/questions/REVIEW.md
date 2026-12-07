# Structured questions — changed-file delegated review

This is the host agent's application of `ocr delegate rule --format json`, not
an independent model verdict or a whole-repository audit. Existing accepted OCR
batches are retained; this adds the R16 A scope only. No API key or live provider.

## Scope and rules

- Server/shared: contracts/types, question persistence, answer transaction,
  runtime/provider/tool control flow, snapshot/answer authority and backup restore.
- UI: App sidebar/filter, Conversation scope/keyboard, Questions cards, API identity,
  tokens/styles and the generated extension theme.
- Tests/scripts: question lifecycle, local HTTP tool loop, real three-width browser
  journeys, radio inventory, catalog states and control observer changes.
- Documentation/locales/evidence: GAPS, DECISIONS, feature matrix, gap matrix,
  authored question labels in all twelve catalogs and actual generated receipts.

Read the changed files/diffs against delegated correctness, security, concurrency,
resource lifecycle, maintainability, test, JSON-key and TS rules. This Solid app
uses Solid lifecycle/reactivity, not React hooks. Existing wider-module `any` and
legacy nested conditionals are not new architectural changes; backup test bundle
mutation uses dynamic serialized records intentionally. No copied reference assets.

## Finding dispositions (three local review/fix passes)

| severity | file / issue                                                                    | disposition and regression                                                                                                                                                                     |
| -------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Medium   | `Questions.tsx`: snapshot objects remounted draft cards                         | Key by stable question ID; `question-draft-red.txt`; browser types custom answer then updates another agent and verifies draft retained                                                        |
| Medium   | `Conversation.tsx`: object identity reset the Questions history toggle          | Memoized agent/conversation scope; repeated snapshot refresh retains resolved cards; three-width browser regression                                                                            |
| Medium   | `App.tsx`: no Needs-you matches offered create-first-agent                      | Treat every non-All tab as filtered; `empty-filter-red.txt`; browser resolves all questions, checks Clear filters restores existing rows                                                       |
| Medium   | `core.ts`: rotation left resolved questions in main conversation                | Move resolved questions beside messages/deliveries in the rotation transaction; focused red/green and reopen regression                                                                        |
| Medium   | `backup.ts`: questions omitted from export                                      | Add validated collection, additive old-v3 migration only after checksum verification, resolution/reference validation; red/green export/restore/explicit-answer/replay/invalid-reference tests |
| Medium   | `runtime.ts`: ordinary answer continuation lacked the original question context | Persist actual question/options/hints as assistant transcript text before holding; local HTTP request regression first red then green verifies next request includes the question and hint     |
| Medium   | `click-audit.ts`: checked radio reported dead-click                             | Classify radio role and already-checked selection only; browser inventory red/green verifies alternative radios still execute and checkboxes are never exempted                                |
| Medium   | `Questions.tsx`: viewer presentation needed actual grant checks                 | Server remains authority; disabled fields and composer shortcut use effective per-agent chat/manage capability; authenticated viewer UI + direct HTTP403 checks                                |

Verification review after fixes: no open High/Critical/Medium finding in this changed
scope. This is not an assertion that unrelated files contain no bugs. No assertions,
timeouts or thresholds were weakened. The original red receipts and initial audit
failures remain alongside the corrected runs. The selected-radio audit's initial
failure is an expected no-op classification bug, not a pass; use the verified run.

## Important semantics / boundaries

- `ask_user` persists a question and holds the original turn; a user answer or skip
  atomically creates one ordinary continuation turn. It does not restore an exact
  provider-specific in-memory tool stack. Its question context is durable transcript.
- Intro questions are only for newly created agents, not a forced migration of old
  workspaces. They do not prevent an owner from composing unrelated work.
- A view-only identity cannot answer even through direct API requests. Snapshot
  visibility includes conversation membership and restricted administrator grants.
- Backup restore never runs restored work automatically. An explicit pending
  question answer is a new user action and may enqueue work.
- No native-speaker/Arabic visual, native GUI, live account/provider, signed release,
  private-value clearance or full R16 B–N/packs acceptance is claimed.
- Reference recordings were not accessed. The host is outside the explicit outbound
  allowlist (not an observed HTTP failure); successful metadata searches for the
  exact planned folder/filenames and supplied basenames returned no matches.

## Screenshot inspection

Inspected actual narrow failed-save and desktop resolved captures. The selected
radio and error remain visible/readable at 390 px, with no horizontal overflow;
Done remains available for retry. Desktop resolved history has the recorded answer
and actual demo-labelled transcript. The narrow final resolved screenshot shows
sidebar navigation after Clear filters, not the question card; the failed-save
capture and registered-state screenshots provide the narrow card evidence.
