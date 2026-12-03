# Capability gaps

Every unavailable integration is labeled “Coming soon” in the UI. This file is the authoritative distinction between the working web slice and desktop/full parity.

- docs/reference | visual comparison | all 36 repository contact sheets are now available and reviewed. Original build predated them. Correction is in progress; docs/PARITY.md tracks remaining mismatches, not full parity.
- Desktop | Tauri/Rust, keyring, native views, background tray, Computer Use | native toolchain unavailable; web-first implementation only.
- Security | remote authentication | local trusted-owner only; do not expose this service publicly. Team role previews are not authorization.
- Queue | steer-while-busy | FIFO queue is implemented; native provider turn/steer is deferred. No steer success is simulated.
- Provider manager | verified runtime downloads, OAuth/device sign-in, account pools, backup failover | coming soon; only fixed demo process and configured OpenAI-compatible HTTP endpoints execute.
- Attachments | model image/file ingestion | attachments persist and download in chat; compatible provider currently sends text history only.
- Channels | model-based routing, @everyone fan-out, summaries and external messaging | lead/first named-member routing and explicit handoffs work; advanced orchestration is coming soon.
- Memories | automatic relevance retrieval and learning | only “Always used” memories are sent to compatible models; reference-only memories remain stored, not automatically retrieved.
- Skills | immutable ZIP bundles/catalog receipts | local text revisions and dual-folder copies/locks work; ZIP bundle import and marketplace remote updates are coming soon.
- Vault | password-manager connectors, secure browser fill, per-agent secret grants | encrypted CRUD only; no reveal or model-access command is exposed.
- MCP servers | host-global transport/OAuth and approval execution | Coming soon; no arbitrary command execution is exposed.
- Browser | native Chromium overlays, persistent cookie profiles, proxying, teach/record, live screencast, Computer Use | working optional headless Chromium snapshot/input/ref pane is provided; contexts are memory-only and per-agent; no vault fill or remote desktop.
- Workflows | loops, drawing, groups, media/asset ports, warm-process reuse, typed answer schemas, remote/schedule/webhook/GitHub/messaging triggers and external output posts | DAG text nodes, agent/model execution, manual trigger, deterministic checks, approvals, local output, revisions and versions work. Cyclic runs are explicitly refused as coming soon.
- Voice | local ONNX dictation/TTS, live voice, speaker profiles and model downloads | Coming soon; optional browser/system speech synthesis is explicitly labeled and may not be offline.
- Settings | native startup/tray/keep-awake, theme/language catalogs, editable shortcut recorder, notification matrix and hosted-server management | Coming soon; only controls with real web behavior are enabled.
- Marketplace | remote catalog, verified/public filtering, OAuth apps and plugin install | original bundled local agent/skill installs work; external app cards are previews only.
- Usage | token counts, quotas and costs | actual delivery activity and provider captured at turn start; legacy deliveries fall back to current agent provider. No fabricated billing or usage estimates.
- Billing | all payments, subscriptions, invoices, transfers and actual credits | explicit preview-only stub; preferences cannot charge or trigger paid execution.
- Team/remote | email/link invitations, role enforcement, per-agent permissions, audit log, WebRTC, host pairing, native mobile, extension and remote desktop | explicit capability=false stubs and read-only UI references. No invitation or QR credential is fabricated. Small-screen web navigation works.
- Experimental Email/CRM | IMAP/SMTP, customer records, payments and Stripe sync | Coming soon; no accounts or records are simulated.
- Full product parity | hidden welcome turns, native instruction-file watch, folders/manual drag sorting, multi-window panes, and many screenshot-specific menus | not implemented; web slice only.
- Chromium security | development headless build uses container isolation and no Chromium process sandbox; contexts separate per agent, but this is not production browser isolation. Do not browse sensitive accounts or deploy publicly.

- docs/reference/01_Sign-in__1.jpg | Email sign-in / inbox code | account delivery is Coming soon; no code is sent and no screenshot email is copied.
- docs/reference/07_Agent-edit-karna__2.jpg | Backup models / Chat color / Reply format / Tables / Folders / Advanced | reference-shaped controls are Coming soon where no supported behavior exists; no native permissions or model tools are granted.
- docs/reference/11_Settings__1.jpg | Transparent window / backdrop / interface size / native speech model | Coming soon; persisted web accent, bubbles and browser speech are distinct from native capabilities.
- docs/reference/11_Settings__2.jpg | Dynamic Island / native dock / login / keep awake / commercial license / referral link | reference-shaped unavailable controls are Coming soon, not fake system integration.
- docs/reference/08_Main_Areas__1.jpg | Library Recent / Not in a folder / agent file filter | Coming soon; attachment listing is real, but native filesystem indexing is not.
- docs/reference/10_Side-panel-browser-files__1.jpg | Terminal | Coming soon; no arbitrary host terminal is exposed.
- docs/reference/12_Server-aur-team__1.jpg | Remote server asleep / host version mismatch / pricing | Coming soon; local-only service must not invent real hosts or transactions.

- OpenRouter live acceptance | server-side streaming / key safety / missing-key error behavior have fixture coverage. Live replies remain unverified: sandbox outbound hosts do not include openrouter.ai. The earlier user-supplied secret is unavailable in the current conversation context; no valid key is claimed configured. Configure it only through the private ignored .env, never through tracked files or logs.
- Usage | Reference-shaped No cost estimate, Totals and Breakdown now use actual local counts. Tokens, daily vendor costs, quota limits, cache metrics and skill attribution are Coming soon; unavailable metrics show a dash rather than fictional values.
- Reference parity | 69 implemented UI states are captured, not every populated screenshot journey. Browser takeover/fullscreen, tool-event timelines, handoff waiting, hosting sleep/version mismatch, inbox and native Computer Use errors still need comparison or explicit native/account boundaries. Exact visual/behavior parity remains unfinished; docs/PARITY.md names the gaps.

- Round 2 onboarding | Inbox-code screen is an explicitly unavailable preview with disabled fields, not simulated email delivery, countdown or verification. Additional-language choices, account restore and OAuth/native provider bootstrap remain Coming soon. No visible reference email or account identity is reproduced.
- Round 2 extension | Removed the Chrome promotion because no extension is implemented. Native download remains a Coming soon action.

- Round 2 sidebar | New folder and custom sidebar tabs are explicit Coming soon previews (no phantom saved folder). Channel search works locally; current channel editor retains purpose and lead fields required by implemented lead routing. Folder moves, notification muting and native new-window action remain unavailable.

- Round 2 chat/agents | Real `agent.message` deliveries are visible on both involved agents with delivery status and recipient navigation. Automatic reply-forwarding, provider-native tool orchestration, task checklist events, per-message persisted reactions and distributed approval/takeover are not implemented. Reactions and native voice entries explicitly say Coming soon. No fake task completion or waiting-for-reply records are seeded to resemble the reference.

- Round 2 settings | Profile heatmap/counts/ranking reflect local persisted messages only, including optional demo records; token totals, provider/model insights, cost and account sharing are unavailable. Appearance remains dark-only; logo color, translucency, font/size controls, backdrop and per-agent/cross-device notification levels remain Coming soon. Native settings are preview-only, with disabled toggles and a visible capability label. Local permissions/audit-log tabs are explicit boundaries, not inferred remote administration.

### Round 2 — Server / team

- Server menu follows the reference grouping with local server, unavailable credit balance, settings and layout switch. Server settings now opens the local settings scope directly. Hiding the only server is Coming soon.
- Add a server opens a labeled plan preview from Team; hosted servers, checkout, relay authentication, subscriptions, sleeping-server retry and protocol negotiation are Coming soon. No sample remote servers, invented version numbers, fake credit balance, copied prices or purchase submission are exposed. This remains a substantial visual/behavior mismatch from the populated hosted-server references.

### Round 3 supported-web boundaries

- Workflow Morning brief / Weekly report templates produce manual local drafts only. No timed news fetching, issue triggers, price scraping or picture generation is implied. Answer new issues, Price watch and Post with a picture remain Coming soon until external tool integrations exist.
- Chat run details display persisted local delivery records only. Provider autonomous tool-call/task events, approval traces and timing spans are Coming soon; no synthetic 4/4 task list is inferred from plain text. File cards are actual local attachments with download links.
- Fullscreen browser is an expanded web panel, not a native browser window or PiP. Owner takeover guards real snapshot clicks/typing; continuous streamed video, OS windows and autonomous provider browser tools remain Coming soon.

### Round 3 provider/mock clarification

- Supersedes earlier missing-key fallback notes: an assigned OpenRouter turn now errors when the key is missing or rejected. It never silently becomes a mock reply. Fresh workspaces can explicitly choose Offline demo; `demo-v1` / `demo-concise` are deterministic fixture modes only.
- Mock context inspection consumes actual enabled assigned skills and always-included memories, but it is not model reasoning or a general tool executor. Live OpenRouter is not tested here; `docs/LOCAL-RUN.md` provides exact local setup and manual checks.

## Round 4 clarifications

- Billing, referral, pricing, team/roles, CRM, email, credits and terminal now have reference-shaped previews, not working account services. No checkout, subscription, money transfer, referral link, customer/email data or host terminal is invented. Roles are not authorization.
- Most individual local-server tabs have no dedicated full-size screenshot in the provided set. Grouped layouts are original adaptations of local General; exact parity is not claimed. Browser remains interactive snapshot view, not a native thumbnail/window implementation.
- Default custom-provider connections require public HTTPS with DNS-pinned public addresses and no redirects. Intentional local HTTP requires host-only `AGENTDESK_ALLOW_LOCAL_PROVIDERS=1`; the preview does not enable it. Browser pages/private subresources, redirects, WebSockets, service workers and oversized resources are blocked; rich/intranet sites may not work.
- Security controls are reviewed for a trusted local-owner process. No public/multi-user authentication, distributed abuse protection, host disk quotas, crash-atomic external side effects or hostile-OS filesystem/browser sandbox is claimed. Bounded request receipts require callers to reuse requestId; see `docs/SECURITY-REVIEW.md`.
- OpenRouter live replies were verified externally by the user. No live-model network test was run in the restricted sandbox, and the verified environment-managed execution path was not rerouted to the new custom-provider transport.
