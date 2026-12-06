# Continuation: local PC commands without hosted CI

build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM.

Run [RELEASE-CHECK.md](RELEASE-CHECK.md) for exact Windows PowerShell and macOS/Linux setup, strict serial tests, report completeness checks, enabled rotation/preview/language journeys, unsigned per-OS packaging, container health and installed extension steps. These steps do not require hosted CI to be available. Local fixture results do not certify real OS/device/account/signing acceptance; record each command actually run against the exact SHA.

The three account-free controls are implemented and locally accepted on frozen3dcc186, including the host-volume fix: complete check191unit/42files/153smoke0, desktopbuild,43full browser/178statecrawl,534layouts0 and both audits0. Durable evidence/logs: artifacts/round9-verification.json. No previous-SHA browser substitution. Their old disabled/manual-only status is superseded. These automated Linux results do not mark any native-PC/manual checklist below executed. Existing real account/native/device checklists below still apply to those distinct services, not to these controls.

---

# External and native acceptance checklist

These are owner-executed checks, **untested against the real service** unless a dated result is recorded separately. Fixtures prove local boundaries, not account interoperability. Missing translations, missing workflow semantics or an unimplemented adapter mapping are implementation debt, not an account blocker. Round 9 aggregate acceptance is still pending; see PROGRESS.

## Provider accounts and native command releases

- Blocker: no signed-in real provider accounts or installed reviewed native CLI releases in this environment. Existing native-fetch environment-managed transport is preserved; do not disclose, paste or commit the private key.
- Owner: start the app with the existing ignored environment file; open Providers, select the intended provider/model, send a harmless prompt, stop a turn, reload and confirm persisted output. Expected: actual provider response and usage where reported, no credential in response bodies, snapshots or logs. Missing costs remain unknown.
- For **each** configured public adapter, open Command providers & accounts, inspect the exact executable/version and authentication status, configure the release's reviewed model argv if no mapping is supplied, then run the harmless test. Create a chat with that provider, set instructions, add a memory, send two turns, reload, and resume only if the adapter reports a session and has a reviewed resume mapping. Expected: literal argv, app context supplied as bounded prompt data, actual native model/session identity, no claimed auth or model success from mere detection. Unknown model/resume mappings refuse instead of guessing. `docs/ADAPTERS.md` lists default mapping uncertainty.
- Live steering: only opt-in generic JSONL bridges that acknowledge `steer-ack` support in-turn steering. For a native turn without that capability, send while busy and verify fallback to the persisted queue; no second execution of an accepted steer. The local actual-child fixture covers the acknowledged bridge.

## Messaging services

- Blocker: real Telegram bot/chat, Slack bot plus Socket Mode app credential and Discord bot/channel credentials are not configured here.
- Owner: configure encrypted credentials and an explicit sender allowlist in External messaging. Send one allowed message and one denied message; replay the same event; stop a running reply; receive and send a UTF-8 text attachment within the stated size bound. Expected: one delivery for the replayed event, denied sender not queued, attachment contents match, and no untrusted media host fetched.
- Disconnect the provider after a reply completes, restart this app, restore the connection and flush the pending outbox. Expected: the durable encrypted payload retries with its original idempotency key and transitions to delivered only after service acknowledgement. Some services do not guarantee remote deduplication; do not claim cross-service exactly-once delivery.
- Restart a Discord gateway session and force a heartbeat ACK failure. Expected: resume/reconnect state and no duplicate inbound work. Verify this against the currently deployed service protocol before production use.

## Browser login and hostile pages

- Blocker: real account CAPTCHA, passkey, MFA and account-specific login behavior require an owner-controlled account/browser interaction.
- Owner: open the site's actual login page in the agent browser; request host login using fresh password and submit refs. Choose an exact-origin saved login or enter a one-use value in the secure host card. Expected: no secret tool result, capture paused while filling, one submit only, field cleared and page scanned before capture resumes. Do not use a high-value account for first acceptance.
- Navigate the tab to a different origin before approving the card. Expected: approval refused, not submitted to the new origin. Repeat the same secure card or retry after a submit. Expected: expired/used/no-retry refusal.
- Test a CAPTCHA/passkey page. Expected: takeover required. During takeover, every agent inspect/input/close tool refuses; the owner can act, then explicitly return control. A hostile site can exfiltrate anything typed into it; origin review is not a guarantee that the site is benign.

## Phone, browser extension, microphone and OS devices

- Blocker: real phone/browser push delivery, browser installation/enterprise policy, microphone/speaker and OS permissions cannot be certified by the local headless fixture.
- Phone: deploy behind a trusted configured HTTPS origin, install from the phone browser, enable push, send a test, revoke the device and retry. Expected: one real notification before revocation; no notification after; offline shell contains no cached private API/chat data.
- Extension: load the unpacked `extension/` directory in a separate supported browser, pair using a one-use code from General settings, grant exactly one HTTPS origin and the matching browser host permission. Request a read of that site, then another site. Expected: only the granted site can be read; a navigated-away tab or revoked grant refuses even if a request was already in flight. Revoke the device and confirm subsequent polls fail. No browser-history permission or implicit broad grant is expected.
- Microphone/voice: explicitly allow the real device, start/stop capture and playback and deny permission once. Expected: real permission/error state, not a simulated recording/transcript. Native whole-desktop control/streaming stays disabled without a separately reviewed OS capture/input service and explicit grants; a web permission toggle does not implement that service.

## Installed desktop and signed updates

- Blocker: real clean-user Windows/macOS/Linux installations, OS keyring/tray/notifications/autostart, code signing/notarization and an operator-provisioned public trust root/release feed are not available in this workspace. Unsigned CI installers are not production-signed releases.
- Install the final CI artifact on each OS as an ordinary user; start, create an owner, restart, test notification, tray show/quit and autostart on/off. Expected: same persistent workspace, keyring downgrade refusal if sealed storage is locked, no renderer Node access or external navigation, and an actual OS preference change.
- Updates are disabled in web/unpackaged builds or without both `AGENTDESK_UPDATE_URL` (HTTPS manifest) and `AGENTDESK_UPDATE_PUBLIC_KEY_FILE` (independently provisioned public verification key). Set those host startup values outside the renderer. The signing private key belongs only to the protected release environment, never this repository or a renderer request.
- Publish a canonical signed manifest for the matching `platform-architecture`, with the monotonic numeric version `major * 1000000 + minor * 1000 + patch`, HTTPS installer URL, exact size and SHA-256. Use an owner login, open Settings → Updates, check and stage. Expected: signature/platform/downgrade/hash/size refusal on tampered fixtures, no arbitrary renderer-supplied URL/key/argv.
- Install: click install, complete the native installer, reopen the packaged app at that version. Expected: launching/staging alone does **not** mark installation successful; confirmation occurs only on startup at the matching version. A cancelled installer remains unconfirmed. macOS opens the reviewed DMG; the owner still completes its installation. Linux AppImage installation/location management remains a native owner step, not an automatic file replacement claim.
- Rollback: first confirm **two** signed releases through this updater so a previous verified installer is retained. Then click rollback, complete the prior installer and restart it. Expected: previous artifact rechecked before launch; older app startup confirms the rollback. There is no rollback to an initial installer that was never retained and confirmed, no database schema downgrade guarantee and no crash-atomic whole-application replacement claim. Back up the stopped data volume before a release downgrade.
- The account-free updater fixture launches real child installers that alter an installed version file 2 → 3 → 2. It does not certify native installer UI, file locks, OS signing, distribution or data migrations.

## Intentionally unavailable commercial services

Billing, credit purchases/balances and hosted server purchase remain disabled: no payment processor, billing ledger, commercial license authority or hosting provisioning backend is connected. Expected: disabled controls with a concrete explanation and no purchase, balance or integration-success record fabricated locally.

## Stopped data-volume recovery and external prerequisites

- Account-free implementation: `docs/HOST-VOLUME.md` and `tests/host-volume.test.ts` cover an encrypted stopped data directory, credentials, owner password and managed-file recovery. The web scheduler remains a portable workspace export, not this host operation.
- Blocker: actual OS keyring migration, external environment/startup configuration, separately located browser volumes and clean-machine native file permissions cannot be certified by a local temporary-directory fixture. No whole-OS image or live/crash-atomic snapshot is implemented.
- Stop all writers; follow the host-volume backup and fresh-directory restore commands with an independent privately held password. In a separately isolated test installation, restore required external configuration and the original OS keyring through the platform's protected process. Start offline, sign in as the existing owner, inspect a known skill/managed file and verify the credential-dependent local configuration without displaying any secret. Expected: same records and files, no original-directory mutation, no external job duplicated, explicit refusal if a required OS keyring is unavailable. Rotate restored sessions/tokens before cutover. Never start both copies against live services.

## Final-head CI account prerequisite

- Observed blocker on source4a01906 (also34064c1/d1e4cf7): hosted CI refused to start every job, citing failed recent account payments or a spending limit. Runs: desktop47508390222, container47508390209 and extension47508390193. No code step ran. Earlier source8e28fe6 passed all3workflows, but is not final-head evidence.
- Owner action: open the repository Actions run and confirm its annotation, then review the hosting account's Billing & plans using its normal authenticated settings. Resolve the payment/limit through the account owner; do not share payment details or tokens in chat. After the account is enabled, rerun all three workflows against the final pushed commit. Expected: matching final SHA, all desktop OS installers/build tests, actual container health and extension worker/package green. Account billing has not been changed by this task.
