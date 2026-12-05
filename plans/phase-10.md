# Phase 10 — durable knowledge and secrets

- Agent-scoped memory CRUD and inclusion policy; always-used memories become compatible-provider context.
- Original local SKILL.md revisions, explicit per-agent assignment, dual provider-folder copies and lock hashes; refuse overwriting modified files.
- Vault CRUD stores AES-GCM ciphertext separately from metadata; no reveal command or snapshot leakage.
- Library MCP configuration is a clearly labeled unavailable integration, not a fake connection.
- Tests: memory ownership, dual copies, modified-file refusal, encrypted vault metadata and deletion.
