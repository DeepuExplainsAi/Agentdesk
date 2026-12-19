# R19-5 — what this host built and what it did not

Built here:
- Update restart guard: desktop/update-manager.ts launch() waits for zero pending questions and refuses when the count cannot be read (tests/update-restart-guard.test.ts, 3/3).
- Release feed tool: scripts/release-feed.mts signs one feed entry from a key file named in AGENTDESK_RELEASE_PRIVATE_KEY_FILE (tests/release-feed.test.ts, 2/2).

Not built here:
- Linux AppImage. The desktop build step runs; electron-builder then needs the Electron binary from a GitHub release asset host (release-assets.githubusercontent.com). That host returns 000 from this sandbox, so the download cannot complete.
  Once, before the steps: `npm ci` (installs dependencies; needs registry access).
  Step a person runs on a machine with internet access (in this order; the web build puts dist/ in place before packaging):
    npm run build
    npm run desktop:build
    npx electron-builder --linux AppImage --config desktop/electron-builder.yml --publish never
- Windows installer (nsis): needs a Windows host. Same steps, starting with `npm run build`, then `npm run desktop:build`, then `npx electron-builder --win nsis --config desktop/electron-builder.yml --publish never`.
- macOS installer (dmg): needs a Mac. Same steps, starting with `npm run build`, then `npm run desktop:build`, then `npx electron-builder --mac dmg --config desktop/electron-builder.yml --publish never`. Signing and notarisation need the owner's certificates.
- Signed release feed: a person runs
    AGENTDESK_RELEASE_PRIVATE_KEY_FILE=<release key outside the repo> npx tsx scripts/release-feed.mts <artifact> <version> <platform> <https-url>
  The key file is never in the repository.
- Re-checked at 2d656d4: release-assets.githubusercontent.com still returns 000 from this sandbox, so the Electron binary is not in node_modules and the AppImage cannot be built here.
- The desktop app now passes the real count of waiting questions (659456e; tests/desktop-question-count.test.ts 3/3). Live Electron run not done here: the binary is not downloadable.
