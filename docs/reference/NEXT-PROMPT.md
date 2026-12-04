Round 6 (LONG RUN, DEPTH): work autonomously for as long as you can. Same rules as before (original code only, no OpenBot names/assets, no reference images in the app, no key in repo, `.env` ignored, no style change, tokens only). Stay on the current branch and the open PR; do not merge, no new PR. Do not add "Co-authored-by" trailers and do not mention any tool or vendor name in commit messages.

NEVER STOP AT A CHECKPOINT. After each commit, start the next item. Do not ask me anything. Stop only when the DONE list is true or you are truly blocked (say exactly what blocks you). If context runs low, write a "Resume here" list in PROGRESS.md and keep going.

SETUP: git fetch origin docs-reference:refs/remotes/origin/docs-reference && git checkout origin/docs-reference -- docs/reference

Plan first: plans/round-6.md with every item below and its acceptance test. Then build all of it. Every item needs real behaviour plus a test; if it truly cannot work in a web sandbox, keep it in GAPS.md with a concrete reason. Goal: replace as many of the ~140 "Coming soon" labels as possible with real working features.

A. REAL PROVIDER RUNNER (biggest item)
1. A provider runner that starts an external command-line agent as a child process (argv only, no shell string), talks to it over stdin/stdout with JSON lines, streams its events into the chat (text deltas, tool calls, plan steps, errors, finish), supports stop, resume of a session, and crash recovery. Provider definitions are data (command, args, env, how to detect it is installed, how to sign in, model list command).
2. Ship a fake command-line agent fixture (a small Node script) and test the whole path with it: send, stream, queue, steer, stop, crash, restart, resume.
3. Provider manager UI: detect installed agents on the machine, show version/status, "install/update" shown honestly (download only from a pinned lock file with sha256 check, atomic install; if the sandbox has no network, test with a local fixture server).
4. Custom OpenAI-compatible endpoints and custom command-line agents added by the owner. Detect local model servers on default local ports (Ollama, LM Studio) and list their models.
5. Backup models and failover: if the primary model errors or is rate limited, retry on the next backup model with a visible note in the chat. Per-provider account pool: several keys/accounts, pick the next when one is limited. Test both.
6. Automatic context compaction: when history nears the model window, summarize older turns, keep a visible marker, keep the original history readable. Context usage meter in the composer.

B. AGENT FEATURES
1. Subagents: an agent can start a short-lived helper agent for a sub-task and get its result back; shown as a nested card in the chat.
2. Plan steps: the model can post a step list that updates live in the chat.
3. Side questions: ask a quick question about the current conversation without adding to its history.
4. Agent templates and prompt-driven creation: describe the agent in one sentence, get proposed name, instructions, avatar, skills; review sections before saving.
5. Agent import/export between workspaces (single agent file with instructions, memories, skills; no secrets). Hidden agents. Deleted-message handling (tombstone, not silent removal). Agent communication policy (who may message whom) enforced on the server.
6. Background memory review: after a conversation the agent proposes memories and skill suggestions; the owner approves or rejects. Never auto-saves without approval.
7. Shared channel chats: one task owner, explicit delegation, shared history, and Stop, Resume, Reassign, Archive, Restore controls with server-side rules and tests.
8. Local scripts API: authenticated HTTP endpoints plus a CLI and MCP surface for everything the UI can do (create agent, send, read, routines). Document in docs/API.md. Contract test that every UI command is reachable from the API.

C. ROUTINES, WORKFLOWS, DATA
1. Routines: quiet runs (no notification unless something changed), failed-run handling with retry and notice, calendar feed as a downloadable iCal URL with a token, webhook trigger with secret.
2. Workflows: folders, versions with restore, run history with per-step input/output, approval nodes that pause and resume after restart.
3. CRM: real customer table (create, edit, import/export CSV, notes, tags, search) stored locally; no payments.
4. Marketplace: install/uninstall of bundled agents and skills with version and update flow; catalog is a local signed-by-hash JSON file.
5. MCP: OAuth-style sign-in flow for a server with several accounts per server, per-agent access grants, tool approval cards (already exist) with an "always allow for this agent" option that the owner can revoke.

D. SELF-HOSTING
1. Dockerfile and docker-compose.yml: non-root user, data volume, healthcheck, env-only secrets. Server "safe mode" flag that disables process spawning, MCP and browser for demos. docs/SELF-HOST.md.
2. Rate limits, request size limits, structured logs without secrets, graceful shutdown with queue persistence. Tests.

E. EMAIL (only the part that works without a real mail account)
Mail page backed by a local test mail server fixture: IMAP/SMTP connection form, folder list, message list/reader, compose, draft autosave, reply suggestions via the selected model, templates. No real credentials stored in plain text (encrypted at rest). Real servers stay "untested" in docs.

F. QUALITY
1. Keep zero layout findings at 3 sizes for every new screen; add them to the layout audit and the click-everything crawl.
2. Fix the Chromium "Target crashed" risk in tests: make browser tests robust (retries, launch flags, skip with a clear reason if the sandbox lacks resources).
3. Update docs/SECURITY-REVIEW.md for child processes, custom endpoints, import, API, email, Docker.
4. Update QA.md, PARITY.md, GAPS.md, LOCAL-RUN.md, PROGRESS.md with real numbers; write "claimed" where not run.

G. KEYS
OPENROUTER_API_KEY only in ignored .env. Use fixtures. Never print or copy a key.

DONE LIST: A1-A6, B1-B8, C1-C5, D1-D2, E, F1-F4 done with tests or listed in GAPS.md with a concrete reason; `npm run check` passes; full E2E passes; npm audit zero; Coming-soon count lower than now (report before/after); final commit pushed.
