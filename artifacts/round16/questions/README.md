# R16 A checkpoint — structured questions

Round 16 remains in progress. This is A only, not B–N or packs acceptance.
No merge; no live-service or native-GUI acceptance claim.

| area                             | PASS/FAIL/STUB      | how to run it                                                                                                                                                                           | OCR result                                                                                                             |
| -------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Persisted questions and recovery | PASS, local         | `npx vitest run tests/questions.test.ts` — 11 tests including actual local HTTP tool-loop, pause/answer, transaction rollback, restart, channel routing, authority, rotation and backup | Changed-file delegated rules applied; findings/dispositions in REVIEW.md                                               |
| Full units                       | PASS                | `npm test` — 280 tests / 54 files                                                                                                                                                       | No open High/Critical/Medium finding in changed scope                                                                  |
| Format, hygiene, contracts       | PASS                | `npm run format:check`; `npx vitest run tests/name-hygiene.test.ts`; `npm run test:depth:offline` — 37 contracts                                                                        | Delegated review, not independent tool verdict                                                                         |
| Web / desktop builds             | PASS                | `npm run build`; `npm run desktop:build`                                                                                                                                                | Native launch/signing untested                                                                                         |
| Real rendered journeys           | PASS                | Playwright questions, audit-inventory, review-hardening, round14-team and runner-closure specs — **13 passed**, no retry in this run                                                    | Three widths, actual error/retry/draft/answer/reload/viewer denial plus related regressions                            |
| Registered controls              | PASS, targeted      | click audit `--only='questions-'`: pending/answered run **66** distinct enabled controls, selected run **54**, zero failures in verified runs                                           | Runs overlap; **do not add these counts**. Selected includes enabled Done; already-checked radio is a documented no-op |
| Responsive geometry              | PASS, targeted      | layout audit pending/answered + related chat/team: **12 combinations**, selected: **3**, zero findings                                                                                  | Not full application matrix                                                                                            |
| Exact-head hosted checks         | PENDING publication | See PR for check URLs belonging to the published checkpoint SHA                                                                                                                         | Local success is not hosted success                                                                                    |
| R16 B–N and packs                | IN PROGRESS         | Gap matrix and GAPS ledger                                                                                                                                                              | Not reviewed/accepted as completed                                                                                     |

Fresh receipts are in `gates/`; test failures before fixes remain red receipts.
`../layout-questions/` retains the initial fixture-subscription activation failures;
use `../layout-questions-verified/` and `../layout-questions-selected/` for the
corrected geometry results. `../controls-questions-selected/` retains the checked
radio classification failure; use `../controls-questions-selected-verified/`.
Prior evidence elsewhere in the repository was preserved; regression captures
from this run are under `../regressions-final/`.

Screenshots were inspected as described in REVIEW.md. Local fixture/demo responses
remain explicitly labelled and are not claims of live agent/model output.

## Published A checkpoint

Implementation `39b5e2e` subsequently passed all five exact-head hosted checks.
PR checkpoint with exact URLs and table:
https://github.com/DeepuExplainsAi/Agentdesk/pull/3#issuecomment-7464464416.
This does not certify subsequent B or whole-round work.
