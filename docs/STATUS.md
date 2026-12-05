# AgentDesk status

**Web build complete. Owner-only acceptance remains listed below.**
AgentDesk is an original web-first AI workspace: agents, persisted chats/queues,
threads/channels, workflows/routines, knowledge, provider adapters and a browser pane.
SolidJS/TypeScript frontend; Node 22.12+ (22.x), Express and SQLite/WAL backend.
Designed for a trusted owner, not certified for hostile public multi-tenant use.
Real providers require owner configuration; the offline demo is explicitly labeled.

## Run locally

From the repository root, use Node 22.12+ and `npm ci`, then `npm run build`
and `npm start`. Open `http://localhost:3001`, create the first owner and an agent.
Keep production credentials in the ignored `.env` or protected host configuration;
never paste them into reports. Do not expose first-owner setup publicly.
For development use `npm run dev` (frontend port 5173, backend port 3001).
Exact isolated PowerShell/macOS/Linux commands: [RELEASE-CHECK.md](RELEASE-CHECK.md).

## Evidence and boundaries

PASS below means accepted local fixture evidence, not real-service certification.
STUB means intentionally disabled or owner-only acceptance not established here.
Runtime/test/build inputs remain identical to accepted source `3dcc186`.
Round 10 changed documentation/evidence only, so accepted heavy gates were not rerun.
Full heavy gates were not rerun; the unchanged name guard now passes after a documentation-only correction.

| area                                              | PASS/FAIL/STUB | how to run                                                                                          |
| ------------------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------- |
| Web build / desktop compilation                   | PASS           | `npm run build`; `npm run desktop:build`                                                            |
| Unit / browser behavior (retained acceptance)     | PASS           | `npm test`; `npx playwright test --retries=0` (191 units; 43 browser tests)                         |
| Control mechanisms / geometry (retained)          | PASS           | `npm run click:audit`; `npm run layout:audit` (178 states; 534 captures; zero findings)             |
| Rotation / approved task preview / four languages | PASS           | See RELEASE-CHECK section 3; actual persistence, HTTP grants and browser fixtures                   |
| Repository name guard                             | PASS           | `npx vitest run tests/name-hygiene.test.ts`; original plan retained byte-for-byte in reference docs |
| Extension worker/panel (hosted)                   | PASS           | CI run 47523639565; local install blocked; `node --import tsx scripts/extension-smoke.ts`           |
| Hosted container health                           | PASS           | CI run 47523639515; exact delivery-head results in PR1                                              |
| Hosted desktop packaging                          | FAIL           | Initial run 47523639562 failed plan-name guard; docs corrected, rerun required                      |
| Billing / hosted purchase / credits               | STUB           | Intentionally disabled; no money or purchase success fabricated                                     |

Local extension installation failed with `ECONNRESET` before TLS at the browser download
host, outside this sandbox's allowed egress. Worker/panel launch still lacks its
full Chromium executable; hosted full-browser worker/panel validation did pass.
Evidence: `artifacts/round9-verification.json`, `artifacts/round10/`, and
[whole-repo/history hygiene report](reference/round10-hygiene.md).
Screenshots are reference-only in `docs/reference/` and `docs/reference/full/`;
text grep does not inspect emails/branding inside image pixels.

## Owner-only checks before public use

- Native installers: clean-user Windows/macOS/Linux install, reopen, tray, autostart and device checks.
- Keyring: real OS migration/recovery, stopped-volume backup/restore and protected external secrets.
- Signing: production certificates, notarization, trusted update feed and rollback acceptance.
- Real accounts: providers, messaging/mail, browser sites, phone/push and installed extension interoperability.
- Security: independent review, source/history/image publication review and intentional retained fixture/author emails.
- Billing: resolve hosted account prerequisites; product payments remain disabled until genuinely implemented.
- Procedures/expected results: [MANUAL-CHECKS.md](MANUAL-CHECKS.md) and [RELEASE-CHECK.md](RELEASE-CHECK.md).
