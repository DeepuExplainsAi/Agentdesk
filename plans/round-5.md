# Round 5 — functionality and ownership

Reference: docs-reference `61eae05`. Same fixed branch/PR; no merge. Preserve visual tokens/style and original artwork. Real credentials only in ignored .env. Provider tests use fixtures. No arbitrary terminal.

## Execution order and acceptance

### A. Identity before shared access

- A1: first-run owner setup; scrypt passwords; login/logout/change password; opaque hashed expiring sessions, HttpOnly/SameSite cookies, secure on HTTPS, rotating CSRF tokens; failed-login rate limits/lockout. Acceptance: setup once, no default account; invalid credentials refused; cookie/session rotation and logout/revocation tests; browser login/logout/password journey.
- A2: owner/admin/member/read-only roles, explicit agent grants, expiring single-use invitation links, audit records and screen. Acceptance: server denies every unauthorized command, filters snapshots by allowed agent/conversation, SSE never leaks protected payload and rechecks revoked sessions/access; members cannot administer, readers cannot write; invitations expire/consume once.
- A3: enumerate API routes in HTTP tests; unauthenticated protected routes refused; CSRF and session-fixation assertions. No implicit anonymous owner cookie. Adapt CLI/test fixtures explicitly rather than introducing an unauthenticated production bypass.
- A4: update SECURITY-REVIEW; retain deployment/native/browser caveats outside coverage.

### B. Real behavior

- B1: persist actual provider usage tokens/cost per delivery, display known totals only. Acceptance: fixture SSE usage; missing usage remains unknown; native OpenRouter endpoint/key transport unchanged.
- B2: steer captured for next compatible/mock provider call; queue remains supported. Acceptance: steer during mock turn is present once in next context, survives persistence.
- B3: bounded type-checked text/image model attachments. Acceptance: fixture request parts, unsupported type/oversize rejection.
- B4: deterministic keyword/BM25 reference-memory retrieval. Acceptance: relevant matches included, unrelated excluded, Always-used preserved.
- B5: bounded ZIP skill bundles with manifest/content hash, traversal/symlink/bomb rejection and modified-file refusal. Acceptance: roundtrip, malicious ZIP and local modification fixtures.
- B6: named mention routing and @everyone fan-out; explicit long-channel summary command. Acceptance: mock deliveries for each intended recipient; summary is actual provider output.
- B7: bounded workflow loops/groups, authenticated secret webhook and schedule triggers. Acceptance: loop cap, group execution, webhook rejection/replay, schedule dedup fixtures.
- B8: owner-approved stdio MCP client (argv only), per-call approval, timeout/output caps. Acceptance: tiny fixture server tools/list/call; refusal before approval, timeout/oversize and no shell expansion.
- B9: real folders and persisted manual order for agents/channels; drag and keyboard controls. Acceptance: CRUD/move/reorder persistence and keyboard E2E.
- B10: feature-detected browser speech recognition/synthesis. Acceptance: browser fixture start/result/stop and unavailable explanation; no native speech claim.
- B11: terminal remains disabled; no arbitrary shell execution.

### C. Reliability

- C1: secret-free whole-workspace backup/restore with strict validation, empty-target restore and file handling. Acceptance: empty DB roundtrip; no credentials/auth/session/secret rows; malformed restore atomic refusal.
- C2: versioned transactional migrations. Acceptance: fixture previous schema upgrade preserves records and is idempotent.
- C3: provider failures clear, persisted and retryable; no secret logging. Acceptance: 401/timeout fixtures and retry controls; no implicit successful mock fallback.
- C4: 200 agents / 50 channels / 20k messages performance fixture. Set explicit list/search budgets and measure; avoid whole-workspace per-turn scans where needed.

### D. UI and audits

- Preserve style; compare remaining settings/pins/roles/local/terminal references after A–C. Record manual estimates honestly.
- Register every new auth/team/backup/MCP/folder screen in both audits. Acceptance: full three-size layout zero, full click inventory no dead controls, all E2E green.

### E/F. Documentation and completion

- Update LOCAL-RUN/RUNBOOK for setup/auth/invites/backups/migrations, QA feature-by-feature with actual executed results, SECURITY-REVIEW and GAPS with precise remaining boundaries.
- Run format/unit/type/build/layout, full E2E including auth/click, dependency audit; fix findings rather than suppress.
- Commit by area and continue immediately; final commit/push same branch/PR. Never read/print/copy a real key or run live provider tests. Do not mark a feature done based on an unexecuted test.

## Status

Implementation is complete for the documented web slice; native/external-service boundaries are explicitly listed in GAPS rather than simulated.

| Item   | Implementation / evidence                                                                                                                                                         |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1–A4  | scrypt owner/session/CSRF/lockout, roles/grants/invites/audit; six auth unit fixtures and actual UI auth journey; security review rewritten                                       |
| B1–B4  | native-fetch reported usage fixture, mock one-shot steer, validated multimodal parts and BM25/shared context fixtures                                                             |
| B5–B6  | malicious ZIP/hash/modified-file roundtrip and real browser ZIP input; mention/@everyone/replay/summary mock fixtures                                                             |
| B7–B8  | bounded structured graph + token/cron fixtures; owner-only argv stdio MCP fixture with approval/refusal/caps                                                                      |
| B9–B11 | folder/order unit + keyboard browser journey; recognition/synthesis fixture + browser; arbitrary terminal remains unavailable                                                     |
| C1     | validated empty-DB roundtrip including attachments/skills/order/workflows/disabled triggers; injected ordinary-failure rollback; actual JSON input browser restore                |
| C2     | populated schema-v1 SQL fixture → v2, preserved record, invalid migration rollback and idempotent reopen                                                                          |
| C3     | persisted/sanitized partial-stream failure, new-delivery retry, HTTP-401/missing-key fixtures and browser errors; search read-loop regression                                     |
| C4     | 200 agents/50 channels/20k messages; final aggregate run 74 ms snapshot and 2 ms search vs 1000/200 ms budgets                                                                    |
| D      | unchanged visual style/tokens; reviewed full-size D references, grouped functional settings/four roles/pins/local data; 127 registered states × three sizes = 381 / zero findings |
| E/F    | LOCAL-RUN/RUNBOOK/SECURITY/GAPS/QA/CAPABILITIES/README updated; key remains ignored, native transport retained; all + production audits zero                                      |

Latest aggregate check passed **89 tests / 20 files, Prettier/type/build and 63 smoke combinations / zero findings**. Actual UI auth/voice/folder/search/ZIP/restore focused suite **3/3 passed**. Complete **23/23 E2E PASS (28.4 minutes)**, including **127 click states / 606 enabled controls / 110 disabled / zero failures**. All DONE acceptance checks passed; final documentation/evidence is delivered on the same branch and PR #1, without merging. Earlier failed/interrupted diagnostics are documented in PROGRESS, not accepted as a passing final suite.
