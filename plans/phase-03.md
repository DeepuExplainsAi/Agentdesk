# Phase 3 — provider runner

- Spawn a fixed original demo provider subprocess over newline-delimited JSON; never use shell commands from clients.
- Per-conversation exclusion, four concurrent lanes; coalesced stream writes before SSE notification.
- Interrupt kills the process; persist stopped/error/complete states; recover interrupted deliveries at boot.
- Optional sample workspace command, explicitly requested by the owner.
- Tests: actual child process stream, cancellation and persistence-before-events.
