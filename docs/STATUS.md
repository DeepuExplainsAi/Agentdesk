# AgentDesk status

**Round 11 local feature sweep implemented; final verification in progress.**
Original web-first workspace on SolidJS/TypeScript, Node22.12+ and SQLite/WAL.
Trusted-owner design, not hostile multi-tenant or OS-isolation certification.

## Run

`npm ci && npm run build && npm start`, then open the printed server address.
Use Node22.12+; protected bootstrap/host configuration, never public first-owner setup.
Credentials remain in ignored `.env`/protected encrypted storage, not reports.
Development: `npm run dev`. Desktop/release procedures: `RELEASE-CHECK.md`.

## Current evidence and boundaries

Round 11 changes runtime code; Round 9/10 heavy results are historical, not this
round's acceptance. Fresh results are being recorded in `PROGRESS.md` and
`artifacts/round11/verification.json`. Full fixture results are not live-account proof.

| Area                                                       | Current disposition                                                                                         |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Palette files / notifications                              | Implemented strict import/export/reset, policy/agent overrides and sounds; unsupported OS launcher disabled |
| Mail tags/rules                                            | Implemented bounded owner-only local labels/rules, UID-reuse protection, real fixture sync                  |
| Companion                                                  | Implemented real backend chat/task updates/retry/revoke; browser API shim is not installed-extension proof  |
| Desktop                                                    | Implemented bounded window recovery and packaged keyring fail-closed; owner-device checks remain            |
| Usage                                                      | Corrected cost share, coverage note, localized reported costs; unavailable metrics never invented           |
| Unit                                                       | 198 tests / 43 files passed; build and desktop compilation passed                                           |
| Browser / full crawl / layouts                             | Running; final counts belong in PROGRESS and verification artifact                                          |
| Billing / hosted purchases                                 | Intentionally disabled; no payment/account backend or fake balance                                          |
| Real accounts / native install / signing / security review | PARTIAL owner acceptance, not inferred from fixtures or unsigned packages                                   |

Every requested contract: [FEATURE-MATRIX.md](FEATURE-MATRIX.md).
Exact owner-PC/account procedures: root `GAPS.md`, `ADAPTERS.md`, `MANUAL-CHECKS.md`.
References remain in `docs/reference/` and `docs/reference/full/`, never runtime assets.
Text guards do not inspect private values/branding inside image pixels or certify history.
Native store app is out of scope; PWA shell is not an offline backend or native app.
