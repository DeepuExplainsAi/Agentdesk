# AgentDesk status

**Round 11 local sweep complete; external owner acceptance remains.**
Original TypeScript/SolidJS workspace, Node22.12+ and SQLite/WAL.
Existing Electron wrapper retained; no second native stack.
Trusted-owner design, not hostile multi-tenant/OS-isolation certification.

## Run

`npm ci && npm run build && npm start`, after protecting first-owner setup.
Credentials belong in ignored `.env`/protected encrypted storage, never reports.
Release/owner-device steps: `RELEASE-CHECK.md`; generic CLI: `ADAPTERS.md`.

## Final observed local evidence

Runtime/test/build source dec1442; later delivery commits change evidence/docs only.

| Area                                                             | Result                                                                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Unit / builds                                                    | PASS:198tests/43files; web and desktop builds                                                                               |
| Full browser suite                                               | PASS:48/48 in one invocation,0retries                                                                                       |
| Full mechanisms                                                  | PASS:182states/1061enabled/161disabled/0failures/0unreachable                                                               |
| Full layouts                                                     | PASS:546captures at1440/1024/390,0findings;165smoke also0                                                                   |
| Features                                                         | Palettes, notification overrides/sounds, mail tags/rules/columns, cost shares, companion chat/tasks/revoke, window recovery |
| Hosted runtime                                                   | PASS:3OS unsigned desktop/Linux smoke, installed companion/package, container health                                        |
| Billing / OS-settings launcher                                   | STUB: disabled with concrete reasons                                                                                        |
| Real accounts / clean-device install / signing / security review | PARTIAL: exact owner steps, never inferred from fixtures/packages                                                           |

Evidence: `../artifacts/round11/verification.json`; [FEATURE-MATRIX.md](FEATURE-MATRIX.md).
Exact final delivery-head hosted checks are in PR1; resolved failures remain documented.
Full scope/history: root `PROGRESS.md`; exact remaining boundaries: root `GAPS.md`.
Reference images stay in `docs/reference/` and `docs/reference/full/`, never runtime assets.
Hygiene: `reference/round11-hygiene.md`; text scans do not clear image pixels/history.
Phone store client is out of scope; PWA shell is not an offline backend/native app.
