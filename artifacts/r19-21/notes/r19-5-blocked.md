# R19-5 — what this host built and what it did not

Built here:
- Update restart guard: desktop/update-manager.ts launch() waits for zero pending questions and refuses when the count cannot be read (tests/update-restart-guard.test.ts, 3/3).
- Release feed tool: scripts/release-feed.mts signs one feed entry from a key file named in AGENTDESK_RELEASE_PRIVATE_KEY_FILE (tests/release-feed.test.ts, 2/2).

Not built here:
- Linux AppImage. The desktop build step runs; electron-builder then needs the Electron binary from a GitHub release asset host (release-assets.githubusercontent.com). That host returns 000 from this sandbox, so the download cannot complete.
  Step a person runs on a machine with internet access:
    npm ci
    npm run desktop:build
    npx electron-builder --linux AppImage --config desktop/electron-builder.yml --publish never
- Windows installer (nsis): needs a Windows host with the same commands and `--win nsis`.
- macOS installer (dmg): needs a Mac with `--mac dmg`. Signing and notarisation need the owner's certificates.
- Signed release feed: a person runs
    AGENTDESK_RELEASE_PRIVATE_KEY_FILE=<release key outside the repo> npx tsx scripts/release-feed.mts <artifact> <version> <platform> <https-url>
  The key file is never in the repository.
- The desktop app does not yet pass a real count of waiting questions. Until it does, launch() refuses every time, and the error text is shown.
