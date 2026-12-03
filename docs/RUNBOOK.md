# Runbook

## Environment

Use Node 22.22 or later with built-in `node:sqlite` (tested on Node 22.22.3/Linux x64). SQLite may print an experimental warning. `npm ci` installs the locked dependencies, including the bundled headless Chromium package; no Playwright browser download is required on the tested Linux environment. Keep dev dependencies installed: `tsx` runs the service and the current browser runtime is a development dependency.

| Variable             | Default                 | Meaning                                                                |
| -------------------- | ----------------------- | ---------------------------------------------------------------------- |
| `AGENTDESK_DATA_DIR` | `.agentdesk`            | Private writable data directory, relative to process working directory |
| `PORT`               | `3001`                  | API/production UI port                                                 |
| `AGENTDESK_API_URL`  | `http://127.0.0.1:3001` | CLI/MCP loopback API base URL                                          |

`npm run dev` starts the API on 3001 and Vite on 5173. Vite proxies relative `/api` calls to the API; browser code never calls sandbox localhost directly. If changing the development API port, update `vite.config.ts`'s proxy target too. `npm start` serves the built `dist/` UI and API together. Servers bind to `0.0.0.0` for the workspace preview, but **must not be exposed as a public service**. Stop with Ctrl+C/SIGTERM; do not run two server instances against one data directory.

The server loads a private local `.env` on startup. `OPENROUTER_API_KEY` enables the read-only environment-managed OpenRouter provider; `OPENROUTER_MODEL` defaults to `openrouter/auto`. The key is held only in process memory, not copied into the database or browser state. A key does not prove connectivity. Do not print `.env`, include it in screenshots, or copy its contents into reports. Restrict permissions and exclude it from source control and ordinary backups. Restart after edits.

`AGENTDESK_ENV_FILE=none` disables automatic file loading for isolated tests/captures (already set for E2E). It does not clear variables already inherited from the process environment. Test fixtures pass explicit provider options and never need a real key.

## Reference captures

Build first. Start a server with a **new empty** `AGENTDESK_DATA_DIR` and `AGENTDESK_ENV_FILE=none`, for example on port 3003. In a separate terminal run `npx tsx scripts/parity.ts` (or set `AGENTDESK_PARITY_URL` for another port). The script begins with onboarding, deliberately seeds the optional demo only in that isolated workspace, and writes PNGs and `captures.json` to `artifacts/parity/`. Do not rerun it against a populated personal workspace or delete personal data to reset it. For repeat captures choose a new isolated data directory. Current comparison details and per-screen estimates live in `docs/PARITY.md` and `PROGRESS.md`.

## Local-owner security boundary

Host/origin and cross-site checks protect API calls. A same-origin browser session receives an HttpOnly, SameSite=Strict cookie. CLI/MCP read the generated `api-token` file and use Bearer authentication; they restrict token transport to loopback addresses. The token changes on restart.

This is **not user authentication**: a reachable allowed-host session endpoint grants local-owner access. The preview's platform access boundary is outside this application. Do not configure a public proxy, share access with untrusted people, or treat role previews as authorization. Provider endpoints and browser navigation can reach the host network; no SSRF isolation or tenant boundary is promised.

The data directory is mode 0700 and `secret-storage.key` is mode 0600 on POSIX. Provider keys and vault values are AES-256-GCM encrypted with per-record AAD; the host key resides beside the database. This protects against a database-only disclosure, **not a compromised host or a backup containing both files**. Chats, attachments, memories, skill files and other workspace data are not encrypted at rest. Do not paste secrets into ordinary chats or instructions. Use full-disk encryption and restrictive backup permissions.

The headless browser runs without a Chromium process sandbox in this container. Web security/site isolation remain enabled, contexts are ephemeral and separated per agent, sensitive-field typing is guarded, and downloads/popups are disabled/closed. These are usability safeguards, not a secure browsing enclave. Do not log in to sensitive accounts. Native vault fill and persistent browser profiles are unavailable.

## Providers and execution

The offline demo launches the fixed `server/demo-provider.mjs` subprocess and simulates a response. It does not access the network or execute generated code. A configured OpenAI-compatible HTTP endpoint supports model discovery and streamed chat. Only configure trusted endpoints: instructions, text history, Always-used memories and enabled skills can be sent there. Attachments are stored but not ingested by the provider. OAuth, arbitrary local provider executable installation and MCP tool execution are unavailable.

The runner uses four lanes and durable per-conversation queues. On restart, previously running deliveries become stopped rather than silently replaying partial work. Queued work can resume while the server runs. Routines need a running server; missed ticks collapse rather than generating an unbounded catch-up burst. Workflow approvals pause until an owner explicitly decides.

## Backup and recovery

1. Stop AgentDesk gracefully and confirm it has exited.
2. Copy the **entire** private data directory to restricted storage, including `agentdesk.db`, any WAL/SHM files, `secret-storage.key`, `Agents/` and skill workspace files.
3. Restore into a private directory, preserve permissions, then set `AGENTDESK_DATA_DIR` before starting.
4. The API token regenerates; restart/reconnect CLI and browser clients if needed.

Do not copy only the SQLite database while writes are active. Do not delete or regenerate `secret-storage.key` when encrypted records exist: losing it makes those secrets unrecoverable. The UI's JSON export intentionally excludes vault/provider secrets, browser cookies, delivery state and workspace files; it is a portable content export, **not a full backup**. Import/restore of that JSON is not implemented.

## Troubleshooting

- **Unsupported `node:sqlite` / Vite engine errors:** use Node 22.22+ and reinstall with `npm ci`.
- **CLI cannot find token:** start the server and use the same working/data directory; set `AGENTDESK_API_URL` if production port differs.
- **403 from API:** use localhost/127.0.0.1 or the workspace preview, with matching browser origin. Arbitrary hostnames and cross-site requests are intentionally rejected.
- **Chromium unavailable:** the bundled runtime is Linux-oriented and extracts shared libraries under the system temporary directory. Check writable temp space, architecture and `tar`. Other platforms need a compatible launcher. Other app features do not require opening the browser pane.
- **External page/provider unreachable:** this workspace restricts outbound network hosts. The offline demo and browser playground remain usable. A successful local fixture test does not verify a real vendor account.
- **Skill overwrite refused:** local copies were modified; review/stash differences before forcing an overwrite through the supported skill action.
- **Port 3002 in use during E2E:** stop the other service. E2E intentionally does not reuse an existing server and retains its ignored test data for debugging.
- **Database integrity failure:** stop, preserve the directory, restore a known-good complete backup. Do not delete migrations or rewrite a live database.
