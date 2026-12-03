# Phase 6 — providers

- Demo provider always ready; owner-configured OpenAI-compatible endpoints with model discovery and actual SSE streaming.
- AES-256-GCM host secret storage; keys never in snapshots or errors; validated endpoint URLs, bounded responses/timeouts.
- Provider catalog clearly distinguishes unavailable native CLI installs from working custom endpoints.
- Assigned providers cannot be removed/disabled. Native downloads, account pools, failover are explicit gaps.
- Test encrypted roundtrip, redaction, malformed URL and endpoint streaming with a local HTTP fixture.
