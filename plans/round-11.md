# Round 11 — complete surface parity sweep

Fixed session branch, existing PR1; no merge/new branch/PR or identity change. Work autonomously, record choices in DECISIONS; do not stop at checkpoints. Original implementation/assets only; no reference branding/content or private values in runtime UI/evidence.

## Inventory and disposition

Create docs/FEATURE-MATRIX.md with stable IDs for every item below: REAL / PARTIAL / STUB / MISSING, implementation paths, observed tests, concrete gaps. REAL means actual persisted/local behavior, not certified external interoperability. PARTIAL/MISSING account-free work must be implemented, never reclassified as an account blocker. Every unresolved boundary must be explicitly disabled with a reason and a concrete GAPS row; native store application is out of scope.

- [x] Rail: agents; tasks/threads; schedule; workflows; usage; library; CRM; email; dashboard; marketplace; settings; server settings; credits.
- [x] Agent settings: instructions; skills; memories; permissions; folders; routines; notifications; browser profile; model/reasoning.
- [x] Channels: lead routing; fan-out; archive/restore.
- [x] Routines: cron; webhook; quiet/failed runs; calendar feed.
- [x] Workflows: canvas; versions/restore; triggers; approvals; typed answers.
- [x] Agent import/export/transfer between servers, validation and ownership.
- [x] Server settings: members; invites; roles; notification matrix; experimental switches; providers; MCP.
- [x] Vault: encrypted storage, grant/host-only boundary, redaction and actual use.
- [x] Composer: queue; steering; stop; attachments; mentions; retry/edit/reload identity.
- [x] Browser pane: tabs; profiles; takeover; teach mode; live view; secure input.
- [x] Terminal: default-off host switch, argv allowlist, limits/kill/audit/safe mode.
- [x] Voice: dictation; spoken replies; live cycle; permission/failure/interrupt states.
- [x] Auth: login; roles; sessions; audit.
- [x] Backup/restore: online/export versus stopped-volume encrypted recovery boundaries.
- [x] Docker/self-host: isolated build/start/health and deployment commands.
- [x] Phone: every rail page and new dialog usable at390; PWA manifest/install/offline shell.
- [x] Theming: light/dark, palette file import/export, token-only geometry/appearance.
- [x] Extension side panel: local-server connection, chat, task updates, authorization/revocation.
- [x] Desktop wrapper: tray; single instance; keyring-backed secrets; CSP; window-state recovery.
- [x] Generic provider CLI: literal stdio JSON-lines child process, bounded protocol, fake-CLI CI fixtures; exact real-login owner instructions.

## Execute in order

1. Inspect source, tests, current GAPS and matching reference images for every touched page/settings tab. Log reference paths and control/state/layout mismatches, not copied text/artwork.
2. Inventory all requested subitems and silent placeholders in FEATURE-MATRIX; distinguish existing implementation from new observed evidence.
3. Implement buildable deficits in order: composer/queue; channel routing; routine failures/quiet; workflow triggers/versions; server completeness; transfer; vault; browser depth; email depth; usage; translations; palette files; all-page phone layout; extension chat/tasks; desktop boundaries; generic CLI adapter. Add tests per change.
4. Reference comparison must include notification server All/Needs me/Nothing policy, per-agent override, desktop/previews toggles, test/system-settings action, finish/action sound choices. Unsupported native actions disabled with exact reason, not notices masquerading as completed actions.
5. Add exact owner-only native/account/device procedures per unresolved capability in GAPS, not blanket implementation excuses. No live service success without actual evidence.
6. Freeze final runtime/tests, run unit/check/build/desktop and feature browser fixtures; layouts1440/1024/390 for every new surface; full registered crawl and full browser/layout suites. Regenerate MECHANISM from real observations, never manual fabricated rows. Serial heavy gates only.
7. Reconcile every PARTIAL/MISSING row to REAL or a concrete GAPS row with an honest disabled boundary. Update final tables in PROGRESS and FEATURE-MATRIX, preserve exact-source evidence, hygiene/identity/no trailers; push current branch and update PR1. Stop only with one final table, no merge/release.

## Final disposition

All requested contracts inventoried and tested to explicit local boundaries; external/device acceptance is not checked as physically completed. FEATURE-MATRIX has87REAL/5externalPARTIAL/1commerceSTUB/0MISSING. Unsupported OS-settings launch is separately disabled. Exact owner steps are in GAPS. Source dec1442:198units/43files, web/desktop builds, full48browser/0retries including complete182-state crawl, full546layouts/0findings and165smoke/0findings accepted. Export/deadline/visual candidates retained and corrected; entire final suite and matrix rerun after the last source change. No detector/assertion/performance threshold weakened. Evidence `artifacts/round11/verification.json`; exact delivery-head hosted checks go in existing PR1 without recursive receipt commits. No PR merge/release or real-account/native-device certification.
