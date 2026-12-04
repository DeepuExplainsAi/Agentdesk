# Round 7 — web completion and desktop start

Reference `eec0fc9`; fixed branch `arena/cc634776-agentdesk`, existing PR #1. Baseline: 130 case-insensitive Coming-soon source occurrences. Original code/assets, current tokens/style, fixtures only and no key output. No merge/new PR or attribution trailers.

| Item | Implementation and acceptance                                                                                                                                                                      |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1   | Real attachment library recent/folder/agent filters, storage inventory and owner-confirmed bounded cleanup; path/symlink/confirmation tests                                                        |
| A2   | Shared tables/columns/rows/agent grants/CSV/common API; denial/roundtrip tests. Wire per-memory relevance toggle with retrieval regression                                                         |
| A3   | Per-user saved sidebar filters/tabs, unread and existing drag order; real usage agent/provider/date/CSV filters; persistence/aggregation tests                                                     |
| A4   | Per-user shortcut recorder/conflicts/global dispatch; notification rules by agent/channel/event/quiet hours; unit and browser fixtures                                                             |
| A5   | Bounded owner static-file publish, token URL/on-off/audit, inert isolated serving; traversal/content/limit/disable tests                                                                           |
| A6   | Replace referral/public profile previews with actual local invitation flow; server role and UI tests                                                                                               |
| A7   | Browser continuous voice/PTT/interrupt/speech output; feature detection and stubbed browser cycle tests, no real microphone claim                                                                  |
| A8   | Browser teach recording/replay/edit/save routine via local fixture; secret input exclusions and replay tests                                                                                       |
| A9   | Hash-pinned connection catalog, endpoint/argv custom connections, encrypted credentials/agent grants; SSRF/safe-mode/auth/fixture tests                                                            |
| A10  | Local account directory, invitations, device/session revocation/sign-out everywhere; auth boundaries and live session tests. External relay/email/pairing disabled with reasons                    |
| A11  | Owner terminal behind default-OFF host capability; allow-list/free trusted process modes, caps/kill/audit/safe-mode; argv/process/refusal/limit tests. Explicitly document host isolation boundary |
| B1   | TypeScript desktop shell, loopback random-port server, user-data, tray/single-instance/autostart/keyring fallback/native notifications/restricted window; static/unit and available runtime smoke  |
| B2   | Manual/tag three-OS unsigned installer build workflow; Linux virtual-display health smoke; signing/build docs. CI execution claimed only if observed                                               |
| B3   | Separate desktop TypeScript/build contracts, web build independence tests                                                                                                                          |
| C1   | Register all new states, full 3-size geometry zero and all-state click/E2E                                                                                                                         |
| C2   | Static container checks plus image build/run/health CI workflow; Docker execution only if available                                                                                                |
| C3   | One-by-one source occurrence disposition; SECURITY/QA/PARITY/GAPS/LOCAL-RUN/SELF-HOST/DESKTOP/PROGRESS with actual numbers and explicit unexecuted claims                                          |
| D    | Ignored environment untouched; no live provider calls or credential logging                                                                                                                        |

## Delivery gates

All web-possible controls work; unsupported controls disabled with concrete reasons. `npm run check`, full E2E/click and full layout pass, both dependency audits zero, source Coming-soon count materially lower. Final commit pushed to the same branch/PR. Continue through diagnostics rather than stopping at checkpoints.

## Executed acceptance ledger

A1–A11 are implemented with fixture-backed unit/API/browser coverage and concrete remaining boundaries in GAPS. B1–B3 source, builds, original artwork, security/static tests and unsigned three-platform workflow are complete; native GUI/utility-process/keyring/installers are explicitly unverified (runtime fetch failed, Xvfb absent; PR-only workflow dispatch 404). No OS-isolation or release claim.

- Full check: 127 tests in 25 files, format/type/web build and 123 smoke-layout combinations pass.
- Full E2E: 30/30 pass (38.8m); click 167 states, 686 enabled/130 disabled, zero failures.
- Full layout: **501/501 combinations pass, zero findings** after isolated-backend/readiness repair; all nine targeted combinations also pass. No failed state was dropped.
- Desktop TypeScript/build/static three tests and ordinary-Node bundled-server health/session/web pass, not native runtime proof.
- Container remote build/start/health passes at pushed c9f20ea (Actions 47340759367); local Docker absent.
- Audits all/production zero. Coming-soon matching source lines 130 → 53, all remaining lines reviewed with explicit concrete dispositions. Ignored environment-managed provider credentials untouched; fixtures only.

Final check repeated after fixture isolation: 127 tests / 25 files, web build/format/type and 123 smoke combinations pass; desktop build and all four feature browser journeys pass (44.7s). Final result table is in docs/QA.md. Delivery includes updated source, documentation and fresh audit evidence on the same branch/PR; no merge or new PR.
