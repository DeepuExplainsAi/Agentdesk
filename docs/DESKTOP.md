# Desktop shell — unsigned first implementation

## Build and run

Use Node 22+, `npm ci`, `npm run build`, `npm run desktop:build`, then `npm run desktop:start`. Electron's binary download requires access to its release distribution. `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci` permits web-only builds without that binary. Web development, tests and production serving do not import Electron.

`npm run desktop:package` uses `desktop/electron-builder.yml` to create an unsigned DMG, NSIS EXE or AppImage for the current OS in ignored `desktop-installers/`. No signing identity, telemetry, paid account or automatic update feed is provided. Run `.github/workflows/desktop-build.yml` manually or push a `desktop-v*` tag outside this fixed session branch. The workflow installs the browser test runtime, runs unit tests/web build/desktop compilation, runs an Xvfb start-and-health smoke on Linux, and uploads unsigned installers. **Desktop workflow execution, GUI launch and installers are claimed/unverified here:** this sandbox has no downloaded Electron runtime or Xvfb (nor a local Docker binary); the attempted binary installer failed with a network fetch error. Compilation and security unit tests are separate evidence, not installer verification. The built server bundle was also started under ordinary Node with a disposable directory: actual random-loopback `/healthz`, `/api/session` and web-root checks passed. That is not an Electron utility-process or GUI launch.

## Runtime design

- One instance; second launch shows/focuses the current window. Closing the window hides it to the original procedural tray icon; tray Open/Quit remain available.
- A utility process imports the same bundled server, binds **127.0.0.1 on port 0**, reports its actual port, and stores state in `app.getPath('userData')/data`. It does not read repository `.env`. Local owner setup/password authentication is unchanged.
- A bounded private IPC message transfers the master key, not argv/log output. `safeStorage` seals it via the OS backend. Linux `basic_text` is rejected as a keyring. If a keyring is unavailable for a new workspace, existing encrypted-file storage is used, with a local file key; that fallback is not protection against another process running as the same OS user.
- Existing `adk1` file keys migrate only after a successful seal/decrypt roundtrip. A previously sealed workspace refuses to open while the keyring is locked rather than silently rotating the key and losing access.
- Context isolation, sandboxed renderer, no Node integration, denied new windows/external navigation, same-origin-root navigation restriction, no remote content, CSP from the same server, denied renderer OS permission requests. Native autostart and notification are the only two IPC operations and validate the originating main frame.
- General settings expose desktop autostart and a native notification test. macOS/Windows use login item settings; Linux writes/removes an escaped per-user XDG autostart file. Autostart on an unpackaged development binary is not a production installation guarantee.
- Local native notifications are available while the shell runs, not remote push. Browser speech recognition and microphone use may be unavailable in the shell because OS permission requests are deliberately denied; browser-based voice remains available in a supporting web browser.

## Known packaging boundary

The Linux x64 managed browser is a production dependency. Non-Linux development/CI uses a separately installed Playwright Chromium (`npx playwright install chromium`). Non-Linux installers do **not** claim to provision that browser automatically on the target user's machine; managed browser automation needs that runtime installed or a future reviewed packaged browser distribution. Core chat/server use does not require launching Chromium. Windows process termination kills the immediate process, not a guaranteed Job Object tree. No OS process sandbox or signed updater is implemented.

## Signing a release

Before distributing publicly: choose a release version; review dependency/license manifests; build on each target OS; test first run, upgrade, key migration, tray, login item, notification and uninstall under a real desktop account. For macOS supply a Developer ID certificate/password via CI secrets (`CSC_LINK`, `CSC_KEY_PASSWORD`), configure notarization with your signing team's credentials, enable hardened runtime/entitlements as required, notarize and staple, and verify Gatekeeper on a clean machine. For Windows supply your Authenticode certificate or managed signing service through protected CI secrets, sign/timestamp binaries and installer, and verify the publisher on a clean machine. Never put signing material in source. Linux packages require independently published checksums/signatures and distribution-specific trust instructions. Only add an update feed after authenticated release metadata and update rollback protections are reviewed.
