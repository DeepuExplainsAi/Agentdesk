# Decisions

- The autonomous brief's web-first direction takes precedence over the later desktop stack descriptions: SolidJS + TypeScript, Node 22 `node:sqlite` in WAL mode. Native Tauri/Rust is deferred until the web implementation is verified. Solid 1.9 is the stable release used, not an unreleased 2.x contract.
- Everything is original implementation in this repository. No third-party application source was consulted. Dependencies provide generic libraries only.
- Reference host `show.todofor.ai` is outside the sandbox's permitted network hosts. No screenshots/spec archive is available locally. Use the attached prose and dark design tokens; visual parity is unverified.
- Keep the session branch fixed. Make phase commits and one cumulative PR, not overlapping phase PRs from the same branch. Do not merge automatically.
- This web build is a trusted single-owner local workspace, not a public multi-user service. Remote/team/native features must not claim secure availability. Analytics is off; no telemetry is implemented.
- Default workspace is empty. Sample teammates, chats, routines, and workflows require explicit demo seeding. Demo output is always labeled; no fabricated live usage, billing, sign-in, downloads, or browser execution.
- Public commands are validated by shared Zod schemas; UI, CLI and MCP use the same dispatch. Persist projections before publishing events. Native CLI execution is not exposed to untrusted input.
- Secret encryption uses AES-256-GCM and a private 0600 host key, with a 0700 data directory. Secrets are never included in workspace snapshots or exports.
