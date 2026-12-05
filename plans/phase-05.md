# Phase 5 — CLI and MCP

- Both adapters call the exact same authenticated HTTP command endpoint, not a second database instance.
- CLI list/run/wait/call/schema, local-only token discovery from private data directory.
- Stdio JSON-RPC MCP initialize, ping, tools/list, tools/call; tool schemas generated from shared Zod inputs.
- No secrets on stdout except intentional command output; no shell execution; stdout reserved for JSON-RPC in MCP.
- Tests: schema coverage and protocol success/error/notification handling.
