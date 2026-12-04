# Runbook — Round 5

## Runtime and configuration

Use Node 22.13+ with built-in `node:sqlite` (tested on Node 22.22.3/Linux x64). SQLite may print an experimental warning. `npm ci` installs locked dependencies including Linux headless Chromium. Keep dev dependencies: `tsx` runs the service and Chromium is currently a development dependency.

| Variable                          | Default                               | Meaning                                                                                                      |
| --------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `AGENTDESK_DATA_DIR`              | `.agentdesk`                          | Private writable data directory                                                                              |
| `PORT`                            | `3001`                                | Production API/UI port                                                                                       |
| `AGENTDESK_API_URL`               | `http://127.0.0.1:3001`               | Loopback CLI/MCP bridge API                                                                                  |
| `AGENTDESK_PUBLIC_ORIGIN`         | loopback / builder preview host rules | Fixed exact external origin when using a trusted TLS reverse proxy                                           |
| `AGENTDESK_ENV_FILE`              | `.env`                                | Private environment file; `none` disables loading                                                            |
| `OPENROUTER_MODEL`                | `openrouter/auto`                     | Default environment-managed model                                                                            |
| `AGENTDESK_ALLOW_LOCAL_PROVIDERS` | disabled                              | Explicit host-only trust override for local compatible HTTP providers; never enable on an exposed deployment |

`OPENROUTER_API_KEY` belongs only in the ignored private `.env` or protected host environment. Never print/copy it to reports, screenshots, git or chat. File loading does not clear inherited variables. The key is not stored in SQLite or returned to clients. The environment-managed native OpenRouter transport is preserved; mocks/local fixtures do not verify live connectivity.

`npm run build && npm start` serves UI/API together; `npm run dev` uses API 3001 and Vite 5173 with relative API proxy. Both bind all interfaces for preview use. Protect with firewall/TLS/trusted proxy; never trust a preview hostname alone as authentication. Set the fixed public origin for a deliberate public proxy and restrict forwarded headers. Do not run two service instances on one data directory. Stop gracefully with SIGTERM/Ctrl+C.

## Owner setup and access

On first start (including existing pre-auth workspaces), bootstrap the owner in the UI before sharing network access. No defaults exist; the first claimant controls an unclaimed installation. Password minimum is 12 characters; scrypt hashes and opaque hashed sessions are persisted in schema version 2. Sessions are 12 hours, HttpOnly/SameSite=Strict/Secure on HTTPS. Origin/content-type and CSRF are enforced for browser mutations.

Team → Members or Local settings → Permissions manages expiring email-bound single-use invitation links, roles and explicit agent grants. No invitation email is sent. Only owners may grant admin or run host MCP; admins can manage lower roles. Read-only identities cannot write. Whole-channel access requires every participating agent. Revoke access by disabling an account or changing grants. Sessions/grants are rechecked server-side, including SSE notifications. Audit log is persistent but not tamper-proof against the host owner.

Settings → Profile changes password/signs out; password changes revoke sessions. No email password recovery/MFA/SSO is implemented. Do not manually patch a live auth database. If the sole owner loses access, preserve the stopped private directory and recover through a trusted administrative process; there is deliberately no unauthenticated reset endpoint.

The private regenerated `api-token` is a host-owner CLI/MCP bridge credential, usable after owner setup. It is distinct from per-user web sessions. Guard it; transport is restricted to loopback by supplied clients.

## Providers, queues and diagnostics

Provider status means configured, not connected. Compatible endpoints require public HTTPS/public DNS by default, are DNS-pinned and reject redirects/private addresses. Only a host explicitly opting into trusted local providers permits loopback HTTP fixtures. This does not relax the browser transport restrictions.

Compatible request context includes bounded recent history, steering once at the next call, relevant BM25 memories, Always-used memories, enabled skills and validated text/image attachments. Models must support vision for image parts. There is no arbitrary binary/PDF ingestion. Actual API-reported token/cost usage is stored on deliveries; absent data remains unknown. Direct-model workflow nodes without delivery rows do not fabricate delivery accounting.

Four runtime lanes/concurrency and durable per-conversation queues are retained. A restarted in-flight delivery is stopped, not silently replayed. Provider errors persist visibly in chat/delivery records; partial output is retained with a sanitized error. Retry creates a new delivery with the original text/attachments/reply context; do not claim an external call was never charged just because it failed. Unexpected error bodies/keys are not logged or returned.

Schedules require the process to remain running. Missed routine ticks collapse; workflow scheduled occurrences deduplicate by occurrence. Webhooks require `X-Webhook-Token`, bounded JSON containing a unique `requestId`, and `/hooks/<trigger-id>` from Triggers. Reusing that ID reuses the workflow run. Tokens are shown once, stored hashed and rotated when re-enabled. Do not put credentials in URLs/logs. Structured loops are limited to 10 iterations, depth 3, expanded 300 nodes/1,000 edges; arbitrary cycles are refused.

## Host MCP and browser safeguards

Owner-added MCP uses absolute executable + JSON argv, not a shell string. It is **trusted host execution, not a sandbox**. Initialization/tool discovery launches the configured process; each actual tool call needs a single-use approval. Filtered environment, dedicated working directory, 10-second timeout, 262,144 combined output-byte cap and process-group termination apply. Do not put credentials in argv or add untrusted binaries. Disabled/removed server approvals cannot execute successfully. Remote transports/OAuth/autonomous model invocation are unavailable.

The browser routes network through bounded public DNS-pinned transport; private addresses, redirects, WebSocket and service workers are blocked. Contexts are ephemeral/per-agent; no vault fill or persistent login profiles. Container Chromium lacks its OS process sandbox: do not browse sensitive accounts. Browser speech is optional vendor/system functionality, not guaranteed offline. Native arbitrary terminal execution stays unavailable.

## Backup and recovery

### Portable secret-free content backup

1. Export in Settings → General (also Local Import/Storage/Transfer). Treat the JSON as sensitive plaintext.
2. Start a **fresh empty** destination directory and create its owner; do not create demo data/agents yet.
3. Import the version-3 bundle. Validation checks checksum, schema, duplicates, references, file paths and empty destination. Managed skill files are created exclusively, never overwrite existing ones.
4. Verify agents/messages/attachments/skills/workflows/order/usage. Queued/running work restores stopped; timers restore disabled. Reconnect providers, rotate webhook tokens and re-enable schedules only after review.

Portable contents: workspace records, messages/attachments/deliveries, skills/memories, workflows/versions/runs, organization, preferences and disabled trigger metadata. Excludes auth/users/sessions/invites/audit, vault/provider configurations/credentials, browser profiles/cookies, MCP commands/approvals, receipts and arbitrary files. User-entered secrets in prompts are not redacted. Maximum import is 48 MB (JSON parser max 64 MB). SHA-256 detects corruption, not attacker-authenticated provenance.

Ordinary I/O/DB failure rolls back DB writes and cleans files created by that restore. A kill/OS crash can leave orphan files; preserve failed state, investigate and restore to another fresh directory. Empty directories may remain. No cross-filesystem crash-atomic transaction is claimed.

### Complete host disaster recovery

Stop the service; copy the **entire private directory** including SQLite DB/WAL/SHM, encryption key, managed skill workspace and auth records to restricted encrypted storage. Do not copy only a live database. Restore privately, preserve permissions, set `AGENTDESK_DATA_DIR`, then start and verify. The API token regenerates; reconnect host clients. Losing `secret-storage.key` makes encrypted records unrecoverable. Backing up key+DB together is not protection from an attacker reading that backup.

### Migrations

`Store` applies numbered SQL migrations inside transactions on startup. Version 1 is the prior workspace schema; version 2 adds auth/session/audit tables. Applied versions are never rerun; failed migration rolls back and must be investigated, not bypassed by deleting migration records. The upgrade fixture starts from actual version-1 SQL with a persisted record, verifies preservation/new empty auth tables and repeated reopen, and injects invalid SQL to verify rollback. Before upgrading, take a stopped full-directory backup. Roll back application versions only with a compatible pre-upgrade backup; do not downgrade schema in place.

## Troubleshooting

- **401:** sign in; session expired/revoked or owner not bootstrapped. Local clients require the current private host token after setup.
- **403:** verify exact host/origin/HTTPS forwarding, CSRF, role and agent/channel grants. Do not disable authorization to fix a client.
- **Lockout / 429:** stop retry storms and wait for the relevant window. Do not trust X-Forwarded-For to create new quotas.
- **Provider failure:** read chat error, check configuration/model/account privately, then Retry. No automatic mock fallback exists. Sandbox egress restrictions are not an invalid-key diagnosis.
- **Restore refused:** use an empty directory; preserve locally modified files and inspect bundle/version/size. Do not force overwrite.
- **Skill modified-file refusal:** review/stash local changes before deliberate supported overwrite; ZIP import does not silently force.
- **Port 3002 busy:** stop the identified previous E2E process; tests never reuse an arbitrary existing server.
- **Database integrity/migration failure:** stop, preserve the directory/logs without secrets, restore a known-good complete backup. Never rewrite live migrations.
- **Chromium unsupported:** check Linux architecture/temp extraction; other features do not require browser pane availability.

## Validation / captures

`npm run check`, `npm run test:e2e`, `npm run layout:audit`, `npm audit`, `npm audit --omit=dev`. All providers/MCP/webhooks are tested with explicit local fixtures; no real credentials are required. Layout/click catalog creates disposable authenticated workspaces and separately covers anonymous setup/login/invite states. Do not run seeding/rollback scripts against personal data. Performance fixture is 200 agents, 50 channels, 20k messages with local 1,000 ms snapshot / 200 ms indexed conversation search budgets, not a distributed SLA. Current actual totals live in QA/PROGRESS; older captures and percentages are historical.

## Round 6 recovery notes

- Read SELF-HOST and API for safe mode, non-root volumes and exact process protocol. Compose defaults safe mode on; demo child/MCP/browser/runner execution is intentionally refused, not simulated successful.
- Stopped/crashed command sessions keep identifiers for explicit resume; queued main deliveries persist across restart. Side/helper calls do not silently resume or write main history. SIGTERM kills tracked detached groups and aborts side/main calls before bounded bookkeeping drain.
- Mail is tested only on local wire fixtures. After ambiguous SMTP failure, inspect the server/sent state before retry; never infer the message was not accepted. Credentials are encrypted in the local secret store; a stopped-volume backup needs the matching private key. Portable v3 includes local mail/customer content but not account credentials and still accepts v2 imports.
- Reconnect expired MCP accounts; remove accounts or clear/revoke agent/tool grants to stop automatic approvals. Host stdio binaries are trusted code execution even for inspection/listing. No token refresh daemon or remote MCP transport is supplied.
- Do not edit the catalog or provider lock and call it a verified vendor update. Pins are operator-reviewed local integrity data, not publisher signatures. No vendor downloads are pinned by default.
