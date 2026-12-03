# Run AgentDesk locally

Requires Node.js **22.13+** (built-in SQLite), npm and a supported Chromium platform. Linux browser tests use the bundled Chromium package. This is a trusted local-owner web workspace, **not an authenticated public multi-user service**. Do not expose it to the Internet or store production credentials in a shared preview.

## Install and configure

```sh
git clone https://github.com/DeepuExplainsAi/Agentdesk.git
cd Agentdesk
git checkout arena/cc634776-agentdesk
npm ci
# Create a private local file without printing or putting a key in shell history.
(umask 077; touch .env)
chmod 600 .env
# Open .env in your local editor, not in chat or a tracked configuration file.
${EDITOR:-vi} .env
```

In that private editor, set `OPENROUTER_API_KEY` to your own actual key. Optionally set `OPENROUTER_MODEL` to the exact model ID your account can use; otherwise `openrouter/auto` is used. Do not paste a key into commands, screenshots, issue reports or a commit. `.env` is ignored by Git. OpenRouter's credential is environment-managed: it is not copied into SQLite, exported workspace data or client responses. Restart after any `.env` change.

```sh
npm run build
npm run start
# Open http://localhost:3001 in your local browser.
```

Development alternative (after the same install/configuration):

```sh
npm run dev
# Open http://localhost:5173; browser API calls use the dev proxy.
```

The server binds to all interfaces for sandbox preview compatibility. Restrict access with your host firewall on a local machine. Data is stored in ignored `.agentdesk/` by default. To test without any credentials, explicitly disable env loading and use an isolated workspace:

```sh
AGENTDESK_ENV_FILE=none PORT=3008 AGENTDESK_DATA_DIR=.agentdesk/offline-review npm run start
# Open http://localhost:3008 and explicitly use Offline demo.
```

## Three-step manual check

1. **Configure / select:** start with your private `.env` configured, continue locally, create an agent, open its model picker and select OpenRouter plus the intended model. Provider status reports configuration, not proof of a successful connection. No native CLI install is required by this web implementation.
2. **Send / verify:** send a short message and inspect Run details. It should identify `openrouter-env`, the selected model and a completed turn. A normal provider result must not be marked DEMO. If the service rejects the key, chat displays an error such as `Provider returned HTTP 401`; network/model errors also remain errors, never simulated success. No live provider check was performed in the restricted sandbox.
3. **Verify failure / opt into mock:** stop the server, remove the key line locally in your editor, restart **with the same data directory**, and send to the still-assigned OpenRouter agent. Chat must show `OpenRouter key is missing`, not a demo reply. Restore the key privately if desired. To work offline, explicitly switch the agent to **Offline demo**. Fresh keyless workspaces start with that clearly labeled mock, not a real model. Its `demo-v1` and `demo-concise` entries are two deterministic fixture modes, not distinct live language models.

## Automated checks

```sh
npm run check
npm run test:e2e
```

Provider tests use local HTTP/fetch fixtures for streaming, missing-key and HTTP-401 behavior. They never call live OpenRouter or need a real key. The mock can inspect actual assigned enabled skills and always-included local memories when asked about context; this tests plumbing, not model reasoning, tool execution or semantic compliance.

## Round 4 security boundaries

The user confirmed live OpenRouter replies outside this sandbox. No live request was attempted here; the existing environment-managed OpenRouter request path is retained.

Custom providers now require a **public HTTPS endpoint** by default; private/reserved destinations, mixed DNS answers and redirects are refused, with DNS connection pinning. To intentionally use a trusted local HTTP provider on your own machine, explicitly start the host process with `AGENTDESK_ALLOW_LOCAL_PROVIDERS=1`. This is a network trust override, not a UI option; never enable it on an exposed workspace. E2E/local HTTP fixture tests use it; the Round 4 review preview does not. It does not weaken browser-network restrictions.

HTTP cookie commands require JSON and a same-origin Origin header. Browser calls supply it; CLI/MCP use the private bearer token. API callers may send a top-level `requestId` and must reuse it for an explicit retry; successful mutation receipts are retained up to 24 hours/newest 1,000. This is not a payment-grade exactly-once guarantee. Resource limits and other restrictions are detailed in [SECURITY-REVIEW](SECURITY-REVIEW.md).

Browser redirects, private/intranet pages, WebSockets and service workers are intentionally blocked; this can reduce site compatibility. Do not use sensitive accounts in the serverless Chromium runtime. Local-owner mode and an allowed preview hostname are not multi-user authentication. Restrict host access with a firewall.
