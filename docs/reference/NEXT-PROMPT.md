Round 5 (LONG RUN, FUNCTIONALITY): work autonomously for as long as you can. Same rules as before (original code only, no OpenBot names/assets, no reference images in the app, no key in repo, `.env` ignored). Stay on the current branch and the open PR; do not merge, no new PR. Do not change the visual style: the final look change is a separate later round. All colors/fonts/spacing stay in the token file.

NEVER STOP AT A CHECKPOINT. After each commit, immediately start the next item. Do not write "stop at this checkpoint". Do not ask me anything. Stop only when every item in the DONE list is true, or you are truly blocked (then say exactly what blocks you). If context runs low, update PROGRESS.md with a "Resume here" list and keep going.

SETUP: git fetch origin docs-reference:refs/remotes/origin/docs-reference && git checkout origin/docs-reference -- docs/reference

GOAL: the look is at ~75-85%. Now turn "Coming soon" into real working features wherever the web sandbox allows. Plan first: write plans/round-5.md listing every item below with an acceptance test, then build all of it. Read GAPS.md; every row there that can be built in a web app must be built. Rows that truly need native/desktop stay Coming soon and stay listed.

A. SIGN-IN AND OWNERSHIP (required before this can be sold)
1. Real authentication: email + password (argon2 or scrypt), secure session cookie (HttpOnly, SameSite, CSRF token), login/logout/change password, rate limit and lockout on failed logins. First run creates the owner account. No default password.
2. Roles: owner / admin / member / read-only, enforced on the server for every command and every SSE event. Per-agent access. Invitation by link with expiry (no email sending needed; show the link). Audit log table and a screen that reads it.
3. Tests: unauthenticated access to every API route is refused; member cannot do admin commands; read-only cannot write; session fixation and CSRF tests.
4. Update docs/SECURITY-REVIEW.md. Remove the "do not expose to the Internet" limitation only for what is now actually covered, keep the rest honest.

B. REAL AGENT BEHAVIOUR
1. Real OpenRouter usage: store prompt/completion tokens and cost from the API response per delivery. Usage screen and Credits-style summary show these real numbers (no invented ones).
2. Steer-while-busy: a message sent while a turn runs can be queued (works already) or "steer" (inserted into the next provider call). Implement for compatible providers, with a test on the mock provider.
3. Attachments go to the model: images as image parts for vision models, text files as text. Size limits and type checks.
4. Memories: automatic relevance retrieval (simple keyword/BM25 or embeddings via OpenRouter if a key exists, else BM25) for reference-only memories. Test it.
5. Skills: ZIP bundle import/export with path-traversal and size protection, content hash, modified-file refusal. Test with a malicious zip.
6. Channels: @everyone fan-out and routing by mention; summaries of long channels. Test on the mock provider.
7. Workflows: loops and groups; webhook and schedule triggers (webhook with secret token). Tests.
8. MCP servers: real stdio MCP client for servers the owner explicitly adds, with approval prompt per tool call, timeout, output size cap, no shell string execution (argv only). Test with a tiny local MCP server fixture.
9. Folders and manual drag sorting of agents/channels, with keyboard alternative.
10. Voice: browser speech recognition and speech synthesis, clearly labeled as browser-based.
11. Terminal: stays Coming soon unless you can make it safe; do NOT run arbitrary host shell.

C. RELIABILITY
1. Backup/restore: export and import the whole workspace (secret-free), with a test that restores into an empty database.
2. Migrations: versioned schema migrations with a test that upgrades from the previous schema.
3. Error handling: every failed provider call shows a clear message and is retryable; no silent failures; server logs without secrets.
4. Performance: a seeded database with 200 agents, 50 channels, 20k messages; chat list and search stay fast (set a budget, test it).

D. REMAINING VISUAL ROWS (smaller batch, after A-C)
Raise rows still below 80% that are not pure Coming-soon shells: settings tabs (73%), pins popup (60%), roles screen (60%), other local settings tabs (60%), terminal prompt surface. Compare against docs/reference/full/ui-tour and real-run. Keep the layout audit at zero findings (3 sizes) and the click-everything E2E green; new screens must be added to both.

E. DOCS
docs/LOCAL-RUN.md and docs/RUNBOOK.md updated for auth, backup, migrations. docs/QA.md: one table per feature with how it was tested. PROGRESS.md honest, with real numbers, "claimed" only where not run.

F. KEYS
OPENROUTER_API_KEY only in ignored .env. Sandbox network is restricted; test with the mock provider and fixtures. Never print or copy a key.

DONE LIST (stop only when all true): A1-A4 done with tests; B1-B10 done or listed in GAPS.md with a concrete reason; C1-C4 done; D rows raised; `npm run check` passes (unit tests, build, Prettier, layout audit); E2E passes including auth and the click-everything crawl; npm audit zero; SECURITY-REVIEW.md, QA.md, LOCAL-RUN.md, PROGRESS.md updated; final commit pushed.
