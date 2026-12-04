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
