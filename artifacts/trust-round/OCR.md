# Trust-round bounded delegated inspection

OCR 1.14.9 delegation rules were resolved and applied by the host to the local
follow-up diff, tests and metadata listed below. This is not independent review,
and it is not an assessment of every changed file on the overall pull request.
The table records earlier inspection only: files have changed since it was recorded;
the required full-PR current-hash OCR gate remains incomplete. The named
unavailable product capabilities in the gap matrix remain blockers.

| File                                                       | SHA-256                                                            | Inspection scope                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------- |
| `server/backup.ts`                                         | `91d7b31bc6fb60a8b41aba84ac31642d2ba786178a0d4f33c593516e7e1d7058` | code diff and interactions                        |
| `server/db.ts`                                             | `d08dd8aa2078c48ed25d3c653ef0f38c24a4301bbac309d051952f5f2cb97672` | code diff and interactions                        |
| `server/provider-preferences.ts`                           | `b15caec0dfcd3d3db3069834493f10d06a83bcb61cf85b6972edf9e50f8b9b1b` | code diff and interactions                        |
| `server/runner.ts`                                         | `f09dcde8b2b2a32dff17edfe8a860a57185c5b720ef62a1201f35d58d10f1819` | code diff and interactions                        |
| `tests/provider-preferences.test.ts`                       | `f607976912addf5cfc12fcb967a34760d650c143511252a1840908810a481fea` | fixture / regression assertions                   |
| `tests/runner-config.test.ts`                              | `5513ce364df2265b1a2a9e35aa27fe96619c47be0cf8ddb2a4040f31b461a193` | fixture / regression assertions                   |
| `tests/storage-trust.test.ts`                              | `99703fc3dc58ba390855b484eba52837d746db57d4f69c0ac79e591f2449f1dc` | fixture / regression assertions                   |
| `tests/fixtures/runner-config.mjs`                         | `04e4d6f0449eb6311ac4b393256faf9857ec41c20585fbbb61a60faa52536e2b` | fixture / regression assertions                   |
| `DECISIONS.md`                                             | `ae5d174a9e2120f7294a7ddccd99f45ba5084a529bd95321659c8e680457b5e6` | scope and evidence metadata                       |
| `GAPS.md`                                                  | `789b04cadd4c7500f328505e3a8cc09880994e30104e8a0ee0a178ae5d41c009` | scope and evidence metadata                       |
| `PROGRESS.md`                                              | `dd36387548fcb67909c1c30b903afcff41a8c2cdedac578c799980941f447b48` | scope and evidence metadata                       |
| `artifacts/trust-round/gap-matrix.md`                      | `a18a0c1f7fd203ff1d45071a7fd36b3b655b135320716fba1bdd1f1fcb0093f6` | scope and evidence metadata                       |
| `artifacts/trust-round/review-dispositions.md`             | `c76e166a4bd6a03cedaaa9b477904fbc63e3de65c973f49bd8d583181f98b0c6` | scope and evidence metadata                       |
| `artifacts/trust-round/evidence/focused-green.txt`         | `fbbc39937c78e53f6736298a8b0966353a97b90cab15380731d2f4801ac3768e` | scope and evidence metadata                       |
| `artifacts/trust-round/evidence/import-red.txt`            | `5deab0dfd1a49d9d7727df4fd18b12120ffb0e99a7e38a6d227a4b4b9d1e8d78` | scope and evidence metadata                       |
| `artifacts/trust-round/evidence/review-red.txt`            | `efd941a9df3086336e52474bb47e2995b3de3ca68cedf336835e545dd71ada97` | scope and evidence metadata                       |
| `artifacts/trust-round/evidence/storage-red.txt`           | `d5ee18a592dd11534314e75eda2c8ebb03927e7a53905ebff4f4c7449c4b9aca` | scope and evidence metadata                       |
| `tests/storage-cleanup.test.ts`                            | `01a0dd6292369e94b56ebaf785351cd050d653391e9b038243c31e2926795654` | startup failure cleanup regression or its receipt |
| `artifacts/trust-round/evidence/storage-cleanup-red.txt`   | `e5a78f50e28435ffc9942a1c2684b5a8539c894e7c877e012bb628e6752700ac` | startup failure cleanup regression or its receipt |
| `artifacts/trust-round/evidence/storage-cleanup-green.txt` | `fb8e664890ac0fd0f2e74a7aa8b2e11fe4301a517c08f25b70ef7cdb3a808c3e` | startup failure cleanup regression or its receipt |

This report itself is review metadata and has no recursive self-hash.
Any later file change invalidates the corresponding entry.
