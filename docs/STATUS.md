# AgentDesk status — user-like verification

Latest local evidence: [../artifacts/user-walkthrough/README.md](../artifacts/user-walkthrough/README.md). The full 187-state crawl observed 1,089 enabled controls with two preserved replay errors; corrected affected states pass 88 controls and the compact-only search control passes a separate explicit UI test. **Do not reinterpret that as one clean final 1,089-control rerun.** The full 561-case responsive matrix has zero findings. The functional suite passes 58/58 without retries, followed by one separately passing additional compact-control regression; 229 unit tests/49 files and 37 offline contracts, builds and format pass.

Real user journeys found and fixed customer export/reimport, browser Reload semantics, native disclosure target size and narrow customer action readability. Actual UI send/read/reload, required/error/cancel/retry and download/import flows are distinguished from a mere rendered-change effect. Root `AGENTS.md` makes this a standing requirement.

Remaining boundaries: no real provider/account/payment or native-GUI acceptance, no private-value clearance, no real managed runtime release and no complete eight-catalog prose translation. The full layout matrix measures registered-state activation, not every async task/state combination; ready-content functional assertions and captures are separate. No merge.

## Previous round records (historical; use the receipt above for current coverage)

# AgentDesk status — Round 14 verification follow-up

**Local fixture gates now execute and pass as scoped below. Full behaviour parity remains unaccepted.**
Current session branch and existing draft PR3 retained; no merge. No external provider/account calls.

| Gate                                       | Current result                                                                                               |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Locked dependencies                        | PASS445 packages; npm ci with scripts skipped                                                                |
| Unit/integration                           | PASS226tests/48files                                                                                         |
| Dependency-free contracts                  | PASS37tests, database reopen/fake-CLI probes included                                                        |
| Build/type checking                        | PASS actual compiler, TSX and production web build                                                           |
| Desktop build                              | PASS compilation/bundle, not native GUI/installers                                                           |
| Format                                     | PASS; artifacts/round14/format.txt                                                                           |
| Depth/Team browser                         | PASS2tests/0retries; independent authenticated sessions                                                      |
| Trace/quiet/limits/RTL and broader browser | PASS51functional browser tests/0retries in one final run, including details/RTL; global crawl/smoke excluded |
| Targeted layout                            | PASS21cases/0findings                                                                                        |
| Before/after captures                      | 21/21; baseline639f9b9 built separately                                                                      |
| Eight new locales                          | Selection/key/RTL mechanics pass; substantial English prose fallback remains                                 |
| Private-value audit                        | Incomplete/exit1; no actual local private value available; no clearance                                      |

## Boundaries before readiness

- Finish/review the eight prose translations. Fixture screenshots and root dir=rtl do not establish full translation quality.
- No fresh complete global control crawl or full layout-smoke matrix. Keep targeted counts scoped.
- Managed runtime registry is intentionally empty; no real native release is certified.
- Native GUI/installers/container execution and exact-head hosted checks are separate. Earlier hosted draft checks failed and are not retroactively green.
- No real provider/account/mail/push/messaging usage or actual-private-value clearance.

Commands, receipts, failed-attempt provenance and baseline method: ../artifacts/round14/README.md.
Changed mechanics: MECHANISM.md; implementation inventory: FEATURE-MATRIX.md; remaining scope: root GAPS R14 rows.
