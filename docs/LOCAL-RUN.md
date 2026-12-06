# Run AgentDesk locally

Requires Node.js **22.13+** (built-in SQLite), npm and a supported Chromium platform. Tested on Node 22.22.3/Linux x64. The original web application now requires authentication; it is not a certified managed hosting product. See [SECURITY-REVIEW](SECURITY-REVIEW.md) before shared deployment.

## Install and private provider configuration

```sh
git clone https://github.com/DeepuExplainsAi/Agentdesk.git
cd Agentdesk
npm ci
(umask 077; touch .env)
chmod 600 .env
${EDITOR:-vi} .env
```

In that private editor only, set your actual `OPENROUTER_API_KEY`. Optionally set `OPENROUTER_MODEL` to the exact model ID your account can use (default `openrouter/auto`). Do not paste keys into chat, shell commands/history, screenshots, reports or tracked configuration. `.env` is ignored. The native server fetch transport remains environment-managed: the credential is not copied into SQLite, exports or browser responses. Restart after changes.

```sh
npm run build
npm run start
# Open http://localhost:3001
```

Development: `npm run dev` starts API 3001 and Vite 5173; browser calls use the relative API proxy. Both bind to `0.0.0.0` for preview compatibility. Use a firewall; do not assume loopback-only listening. For a fixed public reverse-proxy deployment, set `AGENTDESK_PUBLIC_ORIGIN` to its exact HTTPS origin and configure trusted proxy/TLS forwarding. Protect first-run setup and follow the residual security limits.

## First owner, sessions and members

1. On a new **or pre-Round-5** data directory, open the UI and create the owner with your email and a unique password of at least 12 characters. There is no default account/password. Whoever first reaches an unclaimed installation can become its owner: keep setup private.
2. Sign in with email/password thereafter. HttpOnly, SameSite=Strict sessions expire after 12 hours; HTTPS cookies are Secure. Browser requests include session-bound CSRF automatically. Settings → Profile contains password change/sign out. Password change revokes sessions; sign in again if prompted. There is no password-reset email service.
3. Team → Members (or Settings → Local server settings → Members/Permissions): create an expiring invitation link for a specific email, role and allowed agents. Share the link privately. The recipient accepts with that email and a password. No email is sent; each link is single-use and time-limited.
4. Owner/admin can manage members within their role limits. Members can chat only with explicitly granted agents; read-only users can view/search permitted conversations but cannot write. A channel requires access to all its agents. Only the owner can configure/approve host MCP executables. Local settings → Audit log displays persisted security records.
5. Local CLI/MCP bridge access requires the private host `api-token` file and a bootstrapped owner. This is a deliberate owner credential, not a browser bootstrap bypass. Guard the data directory.

## Verify a provider without inventing success

- Create/select an agent and choose OpenRouter plus an allowed model. A configured provider is not proof of connectivity. Send a short message and inspect Run details for the captured provider/model and completed delivery. Real responses are not marked DEMO.
- When reported by the API, prompt/completion tokens and USD cost appear in delivery details, Usage and Credits-style activity. Missing usage/cost remains unknown, not zero/estimated billing. There is no paid credit balance or payment backend.
- A missing key or rejected credential produces a visible provider error and Retry control; it never silently changes to demo. Explicitly choose **Offline demo** for deterministic fixtures. The two mock modes are not two real language models.
- The user verified live OpenRouter outside this sandbox. This sandbox only exercises mock/native-fetch/local HTTP fixtures because egress excludes the provider host; no live call is claimed here.

For an isolated keyless workspace:

```sh
AGENTDESK_ENV_FILE=none PORT=3008 AGENTDESK_DATA_DIR=.agentdesk/offline-review npm run start
```

Create its owner, then explicitly use the offline demo. `AGENTDESK_ENV_FILE=none` disables file loading, not already-inherited environment variables.

## Supported Round 5 behavior

- Queue or steer a busy agent (Busy mode in agent settings). Steering is one-shot context for the next compatible/mock provider call, not an edit of an already-streaming request.
- Up to five attachments, 1 MB each: UTF-8 text and validated PNG/JPEG/WebP. Compatible models receive text/image parts; select a vision-capable model for images. PDF/arbitrary binary ingestion is refused.
- Reference memories use deterministic BM25 retrieval; Always-used memories remain included. Skills have ZIP import/export, bounded paths/sizes and SHA-256; locally modified managed copies are not silently overwritten.
- Channels route named mentions and `@everyone` to real deliveries; Summarize channel requests actual provider output. Loops/groups are bounded structured workflow nodes, not arbitrary graph cycles. Triggers supports cron/timezone schedules (server must stay running) and rotating secret-token webhooks.
- Library → MCP servers: owner explicitly supplies an absolute executable path and JSON argv array. Only add trusted programs: these are host processes, not sandboxed plugins. Each tool call needs approval; initialization/tool discovery also starts the executable. Timeout/output caps and filtered environment apply. The separate terminal stays unavailable.
- New chat → New folder opens folders/order management: drag to sort or use Move up/down with keyboard. Browser dictation/read-aloud are feature-detected and labeled; browser vendors may process speech online. No native speech model is downloaded.

## Backup, restore and migrations

Settings → General → Export JSON exports a version-3 workspace bundle (v2 import retained), including agents/channels/threads, messages and embedded attachments, deliveries with reported usage, memories/skills, workflows/versions/runs, folders/order and disabled trigger metadata. Local Import/Storage/Transfer expose the same portable content actions.

**Sensitive plaintext content; secret-free is not content redaction.** Auth/accounts/sessions/invites/audit, vault, provider credentials/configuration, MCP executable configuration/approvals, browser cookies/profiles and arbitrary host files are excluded. Prompts may contain secrets you typed. Protect the exported file.

To restore: choose a fresh `AGENTDESK_DATA_DIR`, start the service, create its owner, then Import backup **before** creating agents or optional demo data. Restore refuses nonempty workspaces, invalid checksums/schema/references and existing managed skill files. Running/queued work becomes stopped; routines/triggers are disabled. Reconnect providers privately, rotate webhook tokens, review and re-enable timers deliberately. Ordinary restore failure rolls back DB writes and cleans newly created skill files. A process/OS crash can leave orphan files: preserve the directory, investigate and retry into a new directory.

Startup applies numbered SQLite migrations transactionally and only once; Round 5 adds schema version 2 for authentication and audit. No manual SQL migration command is needed. Before upgrading, stop the service and copy the full private data directory to restricted storage. Full disaster recovery (including encrypted secrets/auth) requires the entire stopped directory and host key, not the portable bundle. Never delete/recreate the encryption key to fix an error.

## Tests

```sh
npm run check
npm run test:e2e
npm run layout:audit
npm audit
```

Fixtures never need a real provider credential. The 200-agent / 50-channel / 20,000-message test asserts a 1,000 ms snapshot and 200 ms indexed conversation search budget; results are local fixture timings, not an Internet-scale SLA. See [QA](QA.md), [RUNBOOK](RUNBOOK.md) and [GAPS](../GAPS.md).

## Round 6 depth features

See [API](API.md) for all shared commands, CLI/stdio use and the command-runner protocol; [SELF-HOST](SELF-HOST.md) for container/safe-mode instructions. Provider settings → **Command providers & accounts** configures owner-trusted absolute executables/argv/environment, detection, custom endpoint pools and ordered backup models. Explicit local model discovery requires `AGENTDESK_ALLOW_LOCAL_PROVIDERS=1`. The current install lock contains no vendor artifacts; local atomic installer tests do not imply a vendor was installed.

Conversation **Workspace tools** opens side questions/helpers, review-before-save prompt creation, secret-free agent transfer, opt-in memory review and explicit communication/task controls. Hidden agents are persisted; message deletion leaves a tombstone. Plans/tool descriptors are actual runner events, not fabricated traces. Helpers/reviews may use the selected paid provider; only enable background review deliberately. Context window estimates default to 16k and can be changed per agent in the provider manager.

CRM stores real local customer records and supports notes/tags/search plus quoted CSV import/formula-safe export. Marketplace's **Versioned local catalog** verifies bundled bytes against a local SHA-256 file and refuses update/removal of edited content. This is not an external publisher signature.

Email has an encrypted connection form, folder/message plain-text reader, compose, autosaved drafts, templates and explicit selected-model reply suggestions. Only local IMAP/SMTP fixtures were tested. Public connections require direct verified TLS; non-TLS localhost fixtures require `AGENTDESK_ALLOW_LOCAL_MAIL=1`. Do not configure a real account expecting STARTTLS, complex MIME, attachment handling or mail OAuth. No test sends to a real mailbox.

Routine options include quiet-unless-changed, failed-run retry and rotating token URLs for a next-run calendar feed and webhook. Keep token URLs private and rotate after disclosure. Workflow folders, existing version restore, persisted approval pause/resume and per-step input/output history are available. v3 portable backup now includes customers, mail content/drafts/templates, policies and review/helper records; v2 bundles remain importable. Credentials/process definitions and session state remain excluded and must be reconfigured deliberately.

MCP accounts use authorization-code + PKCE with owner-entered issuer endpoints and registered redirect URI. Multiple accounts are encrypted; select one explicitly for a call. The callback can return to `/api/mcp/oauth/callback`, or an owner can exchange the returned code in the UI. No automatic refresh: reconnect expired accounts. Agent/tool grants and always-allow rules are explicit and revocable. Owner-trusted stdio processes receive only the selected account token, not server environment credentials.

## Round 7 web features

Library lists real message attachments. Recent means seven days; agent and folder-label filters compose. Folder assignment does not grant host filesystem access. Local server settings → Storage inventories actual managed files; Review cleanup only enables for eligible trash/stale partial files and requires a fresh owner-confirmed plan.

Agent Tables stores shared column/row data, with explicit agent read/write grants and bounded CSV import/export. The host API exposes `table.list/save/rows/csv/delete` via the existing `/api/command` schema; administrator edits can omit agentId, while agent-context reads/writes enforce grants. A readable bounded table sample is untrusted model context. No autonomous model-side table mutation tool is claimed. Memories expose the per-memory automatic relevance toggle.

Sidebar → Edit sidebar tabs → Manage saved tabs stores named built-in filters/query per account. Manual sidebar agent drag and saved-tab drag persist; existing management Move up/down and unread controls remain; agent order/unread are server workspace state, not a cross-device per-account read receipt system. Keyboard and notification matrix/quiet-hour preferences are account-scoped. Usage filters dates/agent and groups provider/model/day using recorded delivery telemetry; missing costs/tokens stay unknown, and CSV is local export.

Local server settings → Sites accepts a selected static directory (index.html required, 100 files/2 MB). Token links are served by this instance and can be switched off; there is no upload to an external host. Marketplace → Apps has the hash-pinned local catalog and owner HTTP/argv configuration plus explicit agent grants. Successful invocation, not saving a form, establishes connected status.

Chat → Browser voice conversation uses speech APIs only when the browser exposes them. Start or hold Push to talk, receive a model turn, and hear system/browser synthesis; continuous mode listens again after playback. Interrupt stops recognition/playback and pending model work. Browser-vendor speech services may require Internet/permission and are not offline transcription. Teach a task in the browser pane records ordinary pane actions into editable JSON, saves a disabled routine and replays reviewed selectors; use the included playground before external sites.

Profile → sessions lists your real devices/sessions and supports revoke/sign out everywhere. Invitations are local single-use links; there is no email delivery, public referral reward, pairing relay or account recovery service. Browser profiles are explicit encrypted server-browser state snapshots and must be treated as passwords.

### Optional trusted owner terminal

OFF by default. For a deliberately restricted host, set `AGENTDESK_TERMINAL=1` and `AGENTDESK_TERMINAL_ALLOWLIST` to a JSON array of exact `{ "command": "/absolute/path/to/executable", "args": ["--version"] }` entries before starting the server. The terminal runs literal argv in a dedicated workspace with a limited environment. `AGENTDESK_TERMINAL_MODE=free` deliberately permits arbitrary owner-trusted executables; it is **not sandboxed OS execution**. Output 64 KB, runtime 30 seconds, concurrency two, explicit kill/audit. `AGENTDESK_SAFE_MODE=1` wins over either mode. Do not expose owner credentials to untrusted users. See SECURITY-REVIEW and DESKTOP for boundaries.

## Round 7 executed verification

Fixture-only acceptance: 127 unit/integration tests, full 30-test browser suite, 167-state click crawl (686 enabled/130 disabled, zero failures), and zero-vulnerability all/production dependency audits. Desktop TypeScript/build and ordinary-Node bundle health checks pass; native GUI/keyring/installers are not executed here. See QA for final matrix/recheck evidence, DESKTOP for build prerequisites and GAPS for actual unsupported controls. Browser voice tests stub speech APIs, not a real microphone test.

## Round 8 command adapters and reach

See ADAPTERS for public adapter IDs/argv and every unverified flag. Runner definitions may set `adapterId`; use an absolute executable and optional prefix argv (for example a host-reviewed Node script), never a shell string. Real-service tests can incur provider usage. Audits explicitly disable real PATH discovery so a click crawl cannot accidentally call a paid installed tool.

General settings exposes operations, phone/extension/push and external messaging; Appearance exposes token controls and explicitly partial language choices. Local connector secrets are encrypted; fixtures do not contact real accounts. Owner-only `/api/metrics` and `operations.integrity`/`operations.dryrun` use the common authenticated boundary. `AGENTDESK_MAX_ACTIVE_DELIVERIES` is a host-only concurrency limit (default 4, bounded 1–64); 50-stream numbers use a fake provider, not 50 live model calls. PHONE documents exact HTTPS/proxy requirements and safe install instructions.
