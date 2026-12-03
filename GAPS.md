# Capability gaps

Every unavailable integration is labeled “Coming soon” in the UI. This file is the authoritative distinction between the working web slice and desktop/full parity.

- Reference archive | visual comparison | reference host is outside the permitted outbound hosts; final page-fetch attempt returned HTTP 500. The archive was not retrieved, so no screenshot-level parity can be claimed.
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
