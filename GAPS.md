# Capability gaps

Every unavailable integration is labeled “Coming soon” in the UI. This file is the authoritative distinction between the working web slice and desktop/full parity.

- Reference archive | visual comparison | reference host is not allowed by sandbox network policy; no screenshot-level parity can be claimed.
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
