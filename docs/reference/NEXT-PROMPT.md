Round 8 (LONG RUN, REACH: real agent CLIs, messaging, PWA, extension, languages): work autonomously for as long as you can. Same rules as before (original code only, no third-party product code/assets copied, no reference images in the app, no key in repo, `.env` ignored, tokens only). Stay on the current branch and the open PR; do not merge, no new PR. No "Co-authored-by" trailers and no tool/vendor names in commit messages (public command-line tool names are fine inside adapter definitions and docs).

NEVER STOP AT A CHECKPOINT. After each commit, start the next item. Do not ask me anything. Stop only when the DONE list is true or you are truly blocked (say exactly what blocks you). If context runs low, write a "Resume here" list in PROGRESS.md and keep going.

SETUP: git fetch origin docs-reference:refs/remotes/origin/docs-reference && git checkout origin/docs-reference -- docs/reference

Plan first: plans/round-8.md, every item with an acceptance test. Remaining "Coming soon" are 53; billing, hosted-server purchase and credits stay disabled on purpose. Everything else below must become real, tested with fixtures, and honestly labelled "untested against the real service" where a real account is needed.

A. REAL AGENT COMMAND-LINE ADAPTERS (using the runner you already built)
Write adapter definitions as data + small parsers for the public non-interactive/streaming modes of these tools, each with a recorded-sample fixture test (sample JSON-lines output you write yourself in the documented shape): Claude Code (`claude -p --output-format stream-json`, resume by session id), Codex (`codex exec --json`, resume), OpenCode (`opencode run`, server/ACP mode if documented), Gemini CLI (`gemini -p`), Grok CLI, Cursor CLI, Cline, Kimi, GitHub Copilot CLI, Mistral Vibe, and a generic ACP (agent client protocol over stdio) adapter. For each: detect installed binary and version, sign-in state check, model list, start/stream/stop/resume, map events to text, tool-call, plan, usage, error, finish; unknown events are kept as raw collapsible entries, never crash. Use only public documentation knowledge; if you are unsure of a flag, make it configurable in the adapter file and document it in docs/ADAPTERS.md with "unverified flag" markers. Provider manager UI shows each adapter with detected/missing/needs sign-in and a "test connection" button that runs a harmless prompt.

B. MESSAGING CONNECTORS (agent replies in external chats)
1. Telegram (Bot API, long polling), Slack (Socket Mode), Discord (gateway bot), generic inbound/outbound webhook, each as a connector with: token stored encrypted, which agent answers, allowed senders list, thread mapping to conversations, attachments in/out with size limits, rate limiting, typing indicator, "stop" command, audit log. Test all against local fixture servers that imitate the documented API shapes. Mark real-service status "untested".
2. Connection screen with honest states and a safe "send test message".

C. PHONE: INSTALLABLE WEB APP (PWA)
Manifest, original icons, service worker with offline shell, install prompt, mobile-first navigation already audited, web push notifications (VAPID keys generated on the server, subscription per device, revocable list of devices, quiet hours respected), background-safe reconnect for the event stream. Tests with the service worker and a push fixture. docs/PHONE.md: how to reach the server securely from a phone (reverse proxy + TLS, Tailscale-style private network, or a tunnel), with the server refusing remote access unless a fixed public origin and HTTPS are configured.

D. BROWSER EXTENSION (original code)
Manifest V3 extension in `extension/`: pairs with the server using a one-time code, shows a quick side panel chat with an agent, "send this page/selection to an agent", and lets an agent read the active tab only after a per-site grant by the owner. Server routes for pairing, grants and revocation; tests with a fixture and a headless Chromium loading the unpacked extension. CI job builds a zip artifact.

E. LANGUAGES AND THEME CONTROLS
1. Real i18n framework (message catalogs, plurals, number/date formats, RTL-ready), all strings moved out of components, English + Hindi + Spanish + German catalogs, language picker, test that every key exists in every catalog and no hard-coded user-visible strings remain (a lint-style test).
2. Appearance: light/dark/system theme and accent choices implemented as token sets (no new visual design), interface zoom, font size, reduced motion, high contrast. These must flow through the single token file so a later restyle only swaps tokens. Test contrast ratios for every token set.

F. RESILIENCE AND OPERATIONS
1. Read the result of the "Unsigned desktop installers" workflow on this repo (a tag build was started); fix anything that failed on Windows/macOS/Linux (read the logs via the CI artifacts in your own run, or reproduce locally). The workflow must produce installable artifacts on all three systems and a headless smoke test.
2. Auto-update channel design for the desktop app: signed update manifest file generated in CI, update check with a rollback, documented in docs/DESKTOP.md (signing keys are not stored in the repo).
3. Backup scheduler (daily/weekly, retention, encrypted option), restore dry-run, integrity check command. Server metrics endpoint (owner only) and a status page screen (queue depth, provider errors, disk use).
4. Load test: 50 concurrent streaming conversations on the fake provider; no event loss, bounded memory, ordered delivery. Report numbers.

G. QUALITY
1. All new screens/states added to the layout audit (3 sizes) and click-everything crawl; zero findings. Accessibility audit on every new screen.
2. Update SECURITY-REVIEW.md (connectors, push, extension, remote access, adapters, updates), QA.md, PARITY.md, GAPS.md, ADAPTERS.md, PHONE.md, DESKTOP.md, LOCAL-RUN.md, SELF-HOST.md, PROGRESS.md with real numbers; "claimed" where not run. Report Coming-soon count before/after.

H. KEYS
OPENROUTER_API_KEY and any connector tokens only in ignored `.env` or encrypted storage. Use fixtures. Never print or copy a key.

DONE LIST: A-F done with tests or listed in GAPS.md with a concrete reason; `npm run check` passes; full E2E passes; npm audit zero; CI workflows green (report run links); Coming-soon count reported; final commit pushed.
