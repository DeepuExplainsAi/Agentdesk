# Capability gaps

Every unavailable integration is labeled “Coming soon” in the UI. This file is the authoritative distinction between the working web slice and desktop/full parity.

- Reference archive | visual comparison | reference host is not allowed by sandbox network policy; no screenshot-level parity can be claimed.
- Desktop | Tauri/Rust, keyring, native views, background tray, Computer Use | native toolchain unavailable; web-first implementation only.
- Security | remote authentication | local trusted-owner only; do not expose this service publicly. Team role previews are not authorization.
- Queue | steer-while-busy | FIFO queue is implemented; native provider turn/steer is deferred. No steer success is simulated.
- Provider manager | verified runtime downloads, OAuth/device sign-in, account pools, backup failover | coming soon; only fixed demo process and configured OpenAI-compatible HTTP endpoints execute.
- Attachments | model image/file ingestion | attachments persist and download in chat; compatible provider currently sends text history only.
