# Phone and browser companion

The web manifest and original icons support browser installation where available. General settings → Phone and browser companion offers the browser install prompt when the browser exposes it; it stays disabled otherwise. You may also use the browser's own install menu. The service worker caches only a generic offline/reconnect page and original icons, **not** authenticated HTML, API responses, private messages or token publications. Offline is a safe shell, not offline chat. Browser EventSource reconnects transient interruptions; visibility/online events refresh missed changes and recreate a closed stream.

## Secure access from a phone

- Use a trusted TLS reverse proxy with a fixed `AGENTDESK_PUBLIC_ORIGIN=https://your-exact-host`. Forward the correct Host and `X-Forwarded-Proto: https`, and firewall direct access to the backend. Remote clients are refused without a fixed HTTPS public origin and HTTPS forwarding. The Arena preview origin remains explicitly allowed for this development environment.
- A private VPN/mesh network can limit who reaches the reverse proxy. It does **not** remove the HTTPS/secure-context requirement for push, installation and protected browser APIs. A reviewed TLS tunnel is another operator choice; no tunnel/relay is provisioned automatically.
- Protect owner bootstrap before exposing the proxy. Existing password/session/CSRF/role policy remains authoritative. Never treat a forwarded header from an arbitrary Internet client as proof of TLS; only the trusted proxy may reach the backend.

## Push

The server generates VAPID keys once and encrypts them in local Secrets storage. Settings offers subscribe, safe generic test and revocation per device. Only known HTTPS browser push-service hosts are accepted, never a user-supplied arbitrary callback. Subscriptions are encrypted; device listings omit endpoint/auth material. Notifications carry a generic workspace-ready notice, not message text. Existing user notification rules and server-local quiet hours apply. HTTP 404/410 removes expired subscriptions. Configure private host `AGENTDESK_PUSH_SUBJECT` to a valid operator contact URI for an actual deployment.

Tests use a push delivery fixture and verify ownership, endpoint refusal, revocation and quiet hours. Real browser push-provider delivery remains **untested against the real service**. Current registration controls are owner-only; other user roles do not gain subscriptions implicitly. No native phone client, email-code service or hosted relay is implied.

## Browser extension

Load the original `extension/` folder as an unpacked Manifest V3 extension, or use its CI ZIP. It requests permission for the specific server only after the user pairs. On the server create a two-minute single-use code; enter it and the HTTPS server origin in the extension. The bearer token is retained in browser extension-local storage, not the page or synced storage. Revoke it from server settings to invalidate it; forgetting it locally does not revoke the server credential.

The quick panel sends deliberate text/selection to an agent and displays the dedicated companion thread. Whole-page reads require an exact origin grant saved by the owner on the server; removing a grant immediately denies subsequent reads. Content is capped and marked untrusted. Browser restricted pages cannot be captured. This is an explicitly invoked companion, **not** an autonomous browser-control tool, general browsing history reader or background crawler. Active-tab extraction is user-gesture driven; no broad site access is granted automatically.
