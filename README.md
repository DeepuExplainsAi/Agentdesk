# AgentDesk

A local-first AI teammate workspace built with **SolidJS, TypeScript and SQLite**. Chat with per-agent models, manage durable queues and channels, schedule routines, keep memories and skills, and run approval-driven workflows. An offline demo provider works without an external provider account or API key; the workspace itself requires owner/member sign-in.

> **Web-first preview, not full product parity.** Email/password sign-in, server-enforced roles, per-agent grants, invitation links and audit records are implemented. Native desktop/hosted relay features and payments are not. This is not a production security certification. See [capabilities](docs/CAPABILITIES.md) and [known gaps](GAPS.md).

![AgentDesk conversation](artifacts/02-conversation.png)

## Run

Requires Node **22.22+** (built-in `node:sqlite`) and npm. The tested browser runtime is Linux x64; other platforms may require a browser-runtime adaptation.

```sh
npm ci
npm run dev
# Open http://localhost:5173
```

Create the first owner with an email and unique password (at least 12 characters), then create an agent and send a message. Protect first-run setup before sharing the host. Without a configured key, new agents use the clearly labeled **Offline demo**. With a server-side OpenRouter key, new agents default to OpenRouter; existing agents keep their selected provider. The workspace offers optional demo-workspace seeding; sample data is never added automatically.

```sh
npm run build
npm start
# Production-built UI + API at http://localhost:3001
```

Data lives in `.agentdesk/` (ignored by Git). Keep this folder private. Stop the service before copying it for a complete backup, and include its encryption key. See the [runbook](docs/RUNBOOK.md) for configuration, backup and troubleshooting.

## OpenRouter (optional)

Create the gitignored `.env` file locally with `OPENROUTER_API_KEY` set to your key. Do not use a `VITE_` prefix, paste the key into a chat, or commit it. On POSIX, restrict the file to mode `0600`. Optionally set `OPENROUTER_MODEL` to a model ID; the default is `openrouter/auto`. Restart the server after changing either value.

The key stays server-side and is not stored in SQLite or returned to the browser. Existing agents can select OpenRouter in their model picker once configured. Fresh keyless workspaces explicitly use offline demo. Previously OpenRouter-assigned agents show a missing-key error instead of silently falling back; failed model requests are visible and retryable, never fabricated replies. Reported tokens/cost are stored on deliveries and shown in Usage; missing data remains unknown. These are not a paid balance or payment service. The user verified live OpenRouter externally; no live request was made in this sandbox because outbound access to that host is restricted; streaming and key handling are covered by local protocol fixtures.

## Validate

```sh
npm run check       # Formatting, unit/integration tests, TypeScript, Vite, layout smoke
npm run test:e2e    # Auth, features, layout and full click crawl; build first, port 3002 free
npm audit
```

E2E tests use an isolated data directory with environment-key loading disabled. Reference-driven captures are in `artifacts/parity/`; see [the parity ledger](docs/PARITY.md) for remaining mismatches. The ledger is not a pixel-perfect claim. Automated accessibility audits cover Providers and Settings. See [QA](docs/QA.md) for coverage and limits.

## Workspace features

Round 5 adds next-call steering, validated model text/image attachments, BM25 reference memories, bounded ZIP skills, mention/@everyone channel deliveries and summaries, structured workflow loops/groups with secret webhooks/cron, owner-approved argv-only stdio MCP, folders/drag/keyboard order and labeled browser dictation/read-aloud. The arbitrary host terminal remains unavailable.

Export/import a version-3 sensitive plaintext, secret-free workspace bundle from Settings → General or Local Import/Transfer. Restore only into a fresh empty workspace after owner setup; auth/vault/provider/MCP credentials are excluded, timers disabled and pending work stopped. Numbered SQLite migrations apply automatically. Keep full stopped-directory backups for complete host recovery. See the runbook for crash/restore limitations.

## CLI and MCP

Start the server and bootstrap its owner first. Both adapters use the same validated command dispatcher as the UI and authenticate using its private local token.

```sh
npm run cli -- list
npm run cli -- run "Ada" "Help me plan my next step" --wait
npm run cli -- call agent.create '{"name":"Ada","title":"Research"}'
npm run cli -- schema
npm run mcp  # newline-delimited JSON-RPC over stdio
```

For an MCP client, launch `node_modules/.bin/tsx scripts/mcp.ts` directly from this repository so npm's banner does not enter the protocol stream. MCP clients receive privileged local-owner command access; connect only trusted clients.

## Structure

- `shared/`: TypeScript types, Zod command contracts, original bundled catalog.
- `server/`: SQLite store, core dispatcher, subprocess runtime, HTTP providers, scheduler, encrypted secrets, browser and workflow engines.
- `src/`: SolidJS UI; no database or secret-key access.
- `scripts/`: CLI, stdio MCP and development orchestration.
- `tests/`: unit/integration and production-browser end-to-end tests.
- `plans/`, [PROGRESS.md](PROGRESS.md), [DECISIONS.md](DECISIONS.md): phase plans, results and architectural choices.

Original procedural avatars, branding and sample content. No existing third-party application repository was copied. Supplied repository references are documentation only, never runtime assets. Exact product/pixel parity is not claimed. See [local setup](docs/LOCAL-RUN.md), [current QA](docs/QA.md), [security limits](docs/SECURITY-REVIEW.md) and [progress](PROGRESS.md).

## Round 6 depth

Owner-trusted JSONL command providers now stream real plan/tool/session events, with bounded execution, stop/resume/recovery and encrypted explicit child environments. Custom compatible endpoints support encrypted account pools and ordered model backups; original environment-managed OpenRouter native fetch remains intact. Workspace tools add helper/side calls, editable agent proposals and transfer, opt-in memory review and server-enforced communication/shared-task controls. Local customer CRUD/CSV, fixture-tested encrypted mail configuration and draft/compose, versioned hash-pinned bundles, routine token feeds/hooks and workflow history are implemented.

See [automation API](docs/API.md), [self-hosting/safe mode](docs/SELF-HOST.md), [Round 6 plan](plans/round-6.md) and [capability boundaries](GAPS.md). The shipped installer lock has no unverified vendor binaries. Mail is protocol-fixture tested, not real-account certified. Docker execution is unverified when no daemon is available. Current Round 6 acceptance results are recorded in QA/PROGRESS, not inferred from earlier rounds.
