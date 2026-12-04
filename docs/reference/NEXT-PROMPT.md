Round 7 (LONG RUN, FINISH THE WEB APP + DESKTOP START): work autonomously for as long as you can. Same rules as before (original code only, no third-party product names/assets, no reference images in the app, no key in repo, `.env` ignored, no style change, tokens only). Stay on the current branch and the open PR; do not merge, no new PR. No "Co-authored-by" trailers and no tool/vendor names in commit messages.

NEVER STOP AT A CHECKPOINT. After each commit, start the next item. Do not ask me anything. Stop only when the DONE list is true or you are truly blocked (say exactly what blocks you). If context runs low, write a "Resume here" list in PROGRESS.md and keep going.

SETUP: git fetch origin docs-reference:refs/remotes/origin/docs-reference && git checkout origin/docs-reference -- docs/reference

Plan first: plans/round-7.md, every item with an acceptance test. There are 130 "Coming soon" strings left in src. GOAL: every one that can work in a web/self-hosted app becomes a real feature; the rest get a concrete reason in GAPS.md and a clearly disabled control.

A. TURN THE REMAINING WEB-POSSIBLE "COMING SOON" INTO REAL FEATURES (go through `grep -ri "coming soon" src` one by one)
1. Library: recent-file filter, file-folder filters, per-agent library view, storage usage and a real "clean up storage" action (lists what would be deleted, owner confirms, nothing outside the data directory is touched).
2. Shared tables: real table storage with columns, rows, per-agent read/write permission, CSV import/export, API access. Memories: automatic relevance retrieval toggle per memory (already built in a previous round; wire the UI).
3. Sidebar: custom tabs/saved filters, unread handling, drag order. Usage page: per-agent and per-provider breakdown from real recorded usage, date range, CSV export.
4. Keyboard: editable shortcut recorder with conflict detection, stored per user, working globally. Notification matrix: per agent, per channel, per event type, with quiet hours.
5. Published sites: an agent can publish a static folder as a site served by the server under a token/path with an on/off switch, size limit, and audit log. No public internet claims.
6. Public profile / referral link pages: only as local invite-link flows that already exist; remove fake referral wording, replace with the real invitation system, update labels.
7. Voice conversation: browser-based continuous voice loop (speech in, model reply, speech out) with push-to-talk and interrupt. Label it as browser-based.
8. Browser teach mode: record the user's clicks/typing in the agent browser pane as a replayable step list that can be saved as a routine, edited and run again, with a test on a local fixture page.
9. Integrations catalog: the apps/connectors list becomes a real catalog from the local hash-pinned file; each connector has an honest state (connected, needs credentials, unavailable) and a working generic "custom connection" (an owner-supplied HTTP endpoint or command-line tool) with grants per agent.
10. Account service screens (sign-in by emailed code, relay, pairing): keep honest and disabled; but implement the SERVER side that a self-hosted instance can run itself: owner-run account directory, invitation links, device/session list with revoke, and "sign out everywhere". 
11. Terminal: a sandboxed terminal pane for the owner only, behind an explicit per-server switch that is OFF by default, command allow-list mode and free mode, output size limit, kill button, audit log, disabled in safe mode. Tests for the switch and limits.

B. DESKTOP START (Electron wrapper around this same web app; TypeScript only)
1. Add `desktop/` with an Electron main process that starts the existing server on a random local port bound to 127.0.0.1, opens a window, stores data in the OS user-data folder, tray icon with quit/open, single-instance lock, auto-start toggle, system keyring for the owner secrets (fallback to the existing encrypted file), native notifications, and safe defaults (contextIsolation, no remote content, CSP).
2. `.github/workflows/desktop-build.yml`: manual "Run workflow" and tag trigger, matrix Windows/macOS/Linux, builds installers with electron-builder, uploads artifacts, runs the unit tests and a headless smoke test (start the app, check the health endpoint) on Linux via a virtual display. Unsigned builds; document the signing steps in docs/DESKTOP.md.
3. The web app must keep working as before without Electron. Add tests so desktop code cannot break the web build.

C. QUALITY
1. Every new screen/state is added to the layout audit (3 sizes) and the click-everything crawl; zero findings.
2. Docker image: if no docker binary is available, add a static check and a CI workflow `.github/workflows/docker.yml` that builds and starts the image and hits the health endpoint, so it is verified in CI.
3. Update SECURITY-REVIEW.md (terminal, published sites, custom connections, desktop shell, keyring), QA.md, PARITY.md, GAPS.md, LOCAL-RUN.md, SELF-HOST.md, DESKTOP.md, PROGRESS.md with real numbers; "claimed" where not run. Report Coming-soon count before/after.

D. KEYS
OPENROUTER_API_KEY only in ignored `.env`. Use fixtures. Never print or copy a key.

DONE LIST: A1-A11 and B1-B3 done with tests or listed in GAPS.md with a concrete reason; `npm run check` passes; full E2E passes; npm audit zero; Coming-soon count much lower (report numbers); CI workflows committed; final commit pushed.
