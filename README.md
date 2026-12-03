# AgentDesk

A local-first AI teammate workspace built with **SolidJS, TypeScript and SQLite**. Chat with per-agent models, manage durable queues and channels, schedule routines, keep memories and skills, and run approval-driven workflows. An offline demo provider works without an account or API key.

> **Web-first preview, not full product parity.** This is a trusted single-owner application. Team/remote access, native desktop features and payments are not implemented. See [capabilities](docs/CAPABILITIES.md) and [known gaps](GAPS.md).

![AgentDesk conversation](artifacts/02-conversation.png)

## Run

Requires Node **22.22+** (built-in `node:sqlite`) and npm. The tested browser runtime is Linux x64; other platforms may require a browser-runtime adaptation.

```sh
npm ci
npm run dev
# Open http://localhost:5173
```

Start empty, create an agent, then send a message. Without a configured key, new agents use the clearly labeled **Offline demo**. With a server-side OpenRouter key, new agents default to OpenRouter; existing agents keep their selected provider. The workspace offers optional demo-workspace seeding; sample data is never added automatically.

```sh
npm run build
npm start
# Production-built UI + API at http://localhost:3001
```

Data lives in `.agentdesk/` (ignored by Git). Keep this folder private. Stop the service before copying it for a complete backup, and include its encryption key. See the [runbook](docs/RUNBOOK.md) for configuration, backup and troubleshooting.

## OpenRouter (optional)

Create the gitignored `.env` file locally with `OPENROUTER_API_KEY` set to your key. Do not use a `VITE_` prefix, paste the key into a chat, or commit it. On POSIX, restrict the file to mode `0600`. Optionally set `OPENROUTER_MODEL` to a model ID; the default is `openrouter/auto`. Restart the server after changing either value.

The key stays server-side and is not stored in SQLite or returned to the browser. Existing agents can select OpenRouter in their model picker once configured. No key means offline demo, including an explicitly demo-attributed fallback for previously OpenRouter-assigned agents. With a key present, failed model requests remain visible errors, not fabricated replies. Provider charges are separate from the application's Coming soon credits UI. Live OpenRouter calls could not be verified in this sandbox because outbound access to that host is restricted; streaming and key handling are covered by local protocol fixtures.

## Validate

```sh
npm run check       # Formatting, 39 unit/integration tests, TypeScript, Vite build
npm run test:e2e    # 10 browser tests; build first, port 3002 must be free
npm audit
```

E2E tests use an isolated data directory with environment-key loading disabled. Reference-driven captures are in `artifacts/parity/`; see [the parity ledger](docs/PARITY.md) for remaining mismatches. The ledger is not a pixel-perfect claim. Automated accessibility audits cover Providers and Settings. See [QA](docs/QA.md) for coverage and limits.

## CLI and MCP

Start the server first. Both adapters use the same validated command dispatcher as the UI and authenticate using its private local token.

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

Original procedural avatars, branding and sample content. No existing third-party application repository was copied. The supplied reference archive could not be retrieved; screenshot-level visual parity is unverified.
