# Decisions

- The autonomous brief's web-first direction takes precedence over the later desktop stack descriptions: SolidJS + TypeScript, Node 22 `node:sqlite` in WAL mode. Native Tauri/Rust is deferred until the web implementation is verified. Solid 1.9 is the stable release used, not an unreleased 2.x contract.
- Everything is original implementation in this repository. No third-party application source was consulted. Dependencies provide generic libraries only.
- Reference host `show.todofor.ai` is outside the sandbox's permitted network hosts. A final fetch attempt returned HTTP 500; no screenshots/spec archive was retrieved locally. Use the attached prose and dark design tokens; visual parity is unverified.
- Keep the session branch fixed. Make phase commits and one cumulative PR, not overlapping phase PRs from the same branch. Do not merge automatically.
- This web build is a trusted single-owner local workspace, not a public multi-user service. Remote/team/native features must not claim secure availability. Analytics is off; no telemetry is implemented.
- Default workspace is empty. Sample teammates, chats, routines, and workflows require explicit demo seeding. Demo output is always labeled; no fabricated live usage, billing, sign-in, downloads, or browser execution.
- Public commands are validated by shared Zod schemas; UI, CLI and MCP use the same dispatch. Persist projections before publishing events. Native CLI execution is not exposed to untrusted input.
- Secret encryption uses AES-256-GCM and a private 0600 host key, with a 0700 data directory. Secrets are never included in workspace snapshots or exports.

- Final QA uses an isolated production server and original demo data. Browser runtime is the bundled Linux headless Chromium via Playwright; it uses container isolation without the Chromium process sandbox. Unsafe web-security/site-isolation flags from the serverless defaults are removed. This is not suitable for sensitive accounts or hostile multi-tenant deployment.
- Team invitation submissions validate input but neither persist recipient details nor send mail. Role/access tables are read-only references. Billing is preview-only and cannot charge.
- A single cumulative final PR represents this fixed-branch session. Formatting all original source at final QA is intentional; phase commits retain the implementation history.

- Reference availability changed in the parity correction: all 36 repository contact sheets were fetched and opened. Their pixels override the earlier inferred visual design. Historic unavailable-reference notes describe only the initial build. The source guides/JPGs remain documentation, never app assets.
- Parity percentages are honest manual visual/interaction estimates, not measured image-diff claims. Native-only visual controls remain labeled Coming soon rather than falsely reporting readiness.

- OpenRouter setup uses server-only `.env` loading and a read-only `openrouter-env` provider descriptor. The API key is held in process memory, never copied into SQLite/encrypted storage, API responses or exports. Existing agents are not silently migrated to a paid provider. New agents default to OpenRouter only when a key is configured; optional seeded demos stay offline. Round 3 supersedes the original missing-key fallback: assigned OpenRouter turns now surface an actionable error instead of implicitly routing to demo. A failed real request is an error, not a silent simulated success.
- Parity regression coverage now includes unsent-draft preservation across snapshot refreshes, inline editor autosave, and full-height settings focus containment/restoration. Nested dialogs own their own Escape/Tab events.

- Round 2 reads full-size reference PNGs in the requested section order. The fetched files number 141 PNGs plus notes; expected counts in NEXT-PROMPT.md do not match the tree. No source image is imported into runtime code. Original avatar outlines are independent sampled radial functions (12 distinct parameter sets), not traced silhouettes. Locally licensed Inter font assets eliminate machine-dependent fallback typography.

- Round 2 server/team uses only the actual local server. Hosting plans are original, disabled previews with no copied prices, fictional protocol failures or invented team membership. Server settings selects local scope directly. Profile heatmap/rankings count stored local messages; unknown token/cost/model/account measurements stay unavailable.
- End-of-pass percentages distinguish primary layout estimates from per-screen behavior and shell-only stubs. Sparse local tabs without full-size content references are not promoted into an invented match. Ninety captures and full regression results are recorded before stopping; this is not exact parity signoff.

- Round 3 consolidates paint/typography/radii/dimensions/shadow values and scoped formulas in `src/tokens.css`, with identity artwork in `src/assets`. CSS-wide keywords and structural viewport/artwork/runtime coordinates are not a second theme. Guard tests scan app/server/shared source for stray colors. Browser playground styling also consumes that same token source.
- For repeatable UI queue QA, E2E opts into bounded 120ms/chunk mock pacing. The normal mock remains 45ms/chunk; no live-provider delays or test-only queue mutations are used by the walkthrough. Mock context inspection is a deterministic inspection of real assigned context, not claimed language-model compliance.
