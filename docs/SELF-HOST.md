# Self-hosting

A non-root `Dockerfile` and `docker-compose.yml` are supplied. Container execution is **verified remotely by CI build/start/health** (run 47340759367 on pushed commit `c9f20ea`); local Docker execution is unrun because the binary/daemon is absent. Static contract tests check non-root user, volume, healthcheck, secret exclusion and demo-safe defaults. This is not a hardened multi-tenant appliance.

```sh
# Protect initial setup before opening access.
docker compose build
docker compose up -d
# Open http://localhost:3001 and create the first owner.
```

Compose binds **127.0.0.1:3001**, drops Linux capabilities, enables no-new-privileges, bounds memory/processes and uses a named `/app/data` volume owned by UID/GID 1000. A fresh named volume gets the image directory's ownership; an existing bind-mounted directory must already be writable by UID 1000. Do not chmod it world-writable. The healthcheck calls `/healthz` and exposes no account data.

`AGENTDESK_SAFE_MODE=1` is the compose default: process runner, subprocess inspection/install, all MCP commands, browser spawning and the offline child provider are disabled by server-side checks. Compatible HTTPS providers can still run. Disabled process-backed actions explain the safe-mode boundary; do not mistake this for a fake successful demo. Set `AGENTDESK_SAFE_MODE=0` only when you deliberately trust the configured host processes and have OS-level containment. Safe mode cannot stop a malicious host operator or reverse a process launched outside this service.

## Secrets and origin

Keep actual `OPENROUTER_API_KEY` only in ignored `.env` on the host; compose interpolates it into the container environment, never the image. `.dockerignore` excludes `.env*`, `.agentdesk`, Git, screenshots and reports. Never publish `docker compose config`, environment dumps or private volumes. The server's environment-managed native-fetch path is unchanged. No vendor call is needed to build/test.

Set `AGENTDESK_PUBLIC_ORIGIN` to the exact browser origin behind a TLS reverse proxy. Configure trusted proxy headers at that boundary; protect bootstrap, limit connections/body size and never trust arbitrary clients to set forwarding headers. Do not publish the service to the Internet merely because auth exists. Read SECURITY-REVIEW and LOCAL-RUN.

A host opt-in is required for local compatible endpoints (`AGENTDESK_ALLOW_LOCAL_PROVIDERS=1`) or non-TLS loopback mail fixtures (`AGENTDESK_ALLOW_LOCAL_MAIL=1`). In a container, loopback is the container itself—not the host. Do not use broad host networking just to bypass the endpoint policy.

## Persistence and shutdown

Back up the named volume while stopped if you need secrets/auth/runtime definitions; it includes the private encryption key and must be handled as a credential backup. The portable workspace bundle excludes those credentials/configurations and disables restored timers. v3 includes customers, mail content/drafts/templates, review/helper data and policies; v2 remains importable. Import requires an empty destination. Agent portable files always reconnect to offline demo, never import a command/provider secret.

SIGTERM stops timers, aborts active turns/side calls, kills tracked process groups, closes browser contexts and waits up to 3 seconds for turn bookkeeping. Queued deliveries remain in SQLite for restart; interrupted active deliveries are stopped with recovery text, not silently reported complete. Compose permits 15 seconds. Side effects already accepted by a remote mail server cannot be rolled back or proven exactly-once after a network failure—inspect before resending.

`AGENTDESK_LOG_REQUESTS=1` enables allow-listed JSON request metadata (event, time, method, status, duration), never body, URL/query, errors or credentials. Logs and SQLite still need disk quotas/rotation. Container runtime keeps development/runtime dependencies because the server executes TypeScript and uses the packaged headless browser; this is explicit, not a claim of a minimal/distroless image.

## Round 7 deployment additions

Terminal is default OFF, and safe mode refuses process/connection invocation. Only deliberately enable the trusted-owner capability described in LOCAL-RUN; a cwd/output cap is not an OS sandbox. Token publications intentionally bypass account sign-in for GET and must contain only data suitable for anyone possessing the link. Do not weaken the publication sandbox CSP or reverse-proxy it onto a less restrictive origin. Account/profile/session controls are local to this instance; hosted email/relay/pairing is not provisioned.

Desktop packages do not replace web deployment: use the same web build without downloading Electron (`ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci`). The container build suppresses the unused Electron binary download, includes runtime browser assets and local help files, and supplies a `/healthz` healthcheck. `.github/workflows/docker.yml` builds/runs an image and checks health in CI. Docker is absent in this sandbox, so there is no local image startup claim. Remote Actions run 47330045959 built/started the image and passed `/healthz`; the first run exposed missing browser fixture/token files, which are now explicitly copied and statically regression-checked. See QA for final run links.

## Round 8 reach, private backups and proxy trust

Remote app access now requires exact fixed HTTPS `AGENTDESK_PUBLIC_ORIGIN`, matching Host and HTTPS forwarding from loopback or an explicit comma-separated `AGENTDESK_TRUSTED_PROXIES` socket-IP allowlist. Firewall direct access; do not trust arbitrary forwarding headers. Public `/healthz` remains a secret-free liveness probe for container bridge health checks. API metrics `/api/metrics` require owner authentication.

PWA, extension pairing/grants, encrypted push subscriptions and owner messaging controls are documented in PHONE and SECURITY-REVIEW. Real external services remain untested; generic webhook outbound target is an explicit host `AGENTDESK_MESSAGING_WEBHOOK_HTTPS` public HTTPS endpoint, not a user-request callback. Never log token-bearing messaging URLs.

Operations settings can schedule daily/weekly portable workspace backups with retention (1–30) and optional encryption. Set an independent private `AGENTDESK_BACKUP_PASSWORD` (at least 16 characters) to enable encryption; never put it in compose source. Restore dry-run validates in an isolated temporary database, not live data. This portable format is not a full authenticated host snapshot and excludes newer/secret collections as documented in GAPS; continue stopped-volume backups for complete recovery.
