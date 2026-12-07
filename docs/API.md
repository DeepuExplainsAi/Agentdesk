# Local automation API

All workspace mutations use the same Zod command registry in `shared/contracts.ts` (including `shared/depth-contracts.ts`). HTTP, the UI, CLI `call` and stdio tools share this registry. A contract test scans literal UI command calls and verifies registry membership and generated tool schemas. This is a command-coverage contract, not proof of every input permutation.

## Identity and transport

- Browser: first-run setup / login via `POST /api/auth/setup|login`; HttpOnly session cookie, exact Origin and `X-CSRF-Token` from `GET /api/session`. Use TLS when shared. No default password; protect setup.
- Host scripts: the running server writes a mode-0600 `api-token` under `AGENTDESK_DATA_DIR`. CLI reads it without printing it; token authentication is refused until an owner exists. This is an **owner credential**. CLI restricts its destination to loopback; do not copy it into a browser or remote URL.
- POST `/api/command`: JSON `{command, input, requestId}`; response `{result}` or sanitized `{error}`. Actor-scoped request IDs provide bounded persistent mutation receipts; reuse with different input is refused. Use fresh IDs for intentional new work.
- GET `/api/schema`: authenticated input JSON schemas for the entire command registry. CLI `schema` generates the same schema locally.
- GET `/api/events`: authenticated SSE change notifications, no workspace payload. Re-fetch authorized snapshots after an event. Sessions/grants are revalidated.

## CLI and stdio

```sh
npm run cli -- list
npm run cli -- call agent.create '{"name":"Research helper","instructions":"Check supplied evidence carefully"}'
npm run cli -- call workspace.snapshot '{}'
npm run cli -- call message.send '{"agentId":"USE-RETURNED-ID","clientMessageId":"unique-task-1","text":"Review this plan"}'
npm run cli -- call routine.run '{"id":"USE-RETURNED-ID","requestId":"manual-run-1"}'
npm run cli -- http /api/team/list '{}'
npm run cli -- schema
npm run mcp
```

The IDs above are explanatory strings: substitute IDs actually returned by your workspace. The stdio server uses JSON-RPC `initialize`, `tools/list`, `tools/call`; each command becomes a tool name with `.` replaced by `_`. `local_http` additionally exposes bounded dedicated account/team/session routes; it cannot contact an arbitrary URL. CLI `http <path> '<JSON>' [GET]` exposes those same dedicated routes. Account/password operations retain their own identity requirements: a host token does not turn into a user's password session or bypass validation. Bootstrap/login remain browser-oriented; passwords are not stored by scripts.

Dedicated team routes: POST `/api/team/list|invite|update`; owner/admin server checks still apply, and only the owner may grant admin status. Dedicated account routes: POST `/api/auth/setup|login|accept|logout|password`.

## Command families

| Family                             | Operations                                                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| workspace/settings                 | snapshot, backup/restore, preferences, actual storage, optional explicitly seeded demo                                                                  |
| agent/message/thread/queue/channel | CRUD, hidden flag, send/steer/stop/retry, tombstones, search/pins/reactions, mention routing, summaries                                                 |
| runner/provider                    | owner definitions, bounded inspect/sign-in, pinned install, persisted session resume; custom endpoints, pools, ordered backups, loopback discovery      |
| agent depth                        | `agent.question`, `agent.helper`, `agent.propose`, `agent.review`, `review.decide`, `agent.portable`, `agent.import`, `agent.policy`, `channel.control` |
| routine/workflow                   | schedules, run/retry, quiet/token options; graph/version restore, approvals, folder/history, webhook/cron                                               |
| customer/catalog                   | local CRUD, CSV/search; hash-pinned bundled install/update/uninstall                                                                                    |
| mail                               | encrypted configuration, sync, draft, send, model suggestion, templates; fixture-tested protocols only                                                  |
| mcp                                | owner stdio server/tool/approval; explicit agent grants, PKCE authorization-code accounts, revocable always-allow tools                                 |
| knowledge/browser                  | memories, hashed skill bundles, encrypted vault; restricted ephemeral browser service                                                                   |

`depth.list` is an administrator-only bounded view of feature metadata/content, **not** credentials, runner environment or OAuth verifiers/tokens. Some records contain private conversation/mail content; treat responses and backups as sensitive. Ordinary members do not get these administrative capabilities merely by learning a command name.

## Token-only integrations

- `routine.options {id,token:true}` rotates an unguessable credential and returns a next-occurrence iCal path plus `/routine-hooks/:id`. Calendar GET puts the credential in its URL: keep it private, including browser/history/proxy logs. Routine webhooks POST a bounded `{requestId}` with `X-Webhook-Token`; retries reuse the request ID.
- Workflow webhooks use the existing `/hooks/:id`, separate hash-stored tokens and small JSON payloads. No ambient browser session is accepted as a webhook credential.
- `/healthz` is intentionally unauthenticated and returns only `{ok:true}`. `/api/health` remains authenticated.

The callback also requires the owner browser session. Sessions use SameSite=Strict: an external cross-site redirect may not carry that cookie, so automatic external callback interoperability is **unverified**; use the explicit owner-side authorization-code exchange as the tested path rather than weakening session policy. The local issuer fixture tests PKCE/state/token exchange, not external account consent.

## Process protocol

Owner adds an absolute executable + argv, encrypted environment and explicit model IDs. `versionArgs`, `modelsArgs`, optional `signInArgs` append to the configured argv. Inspection supports plain text; a sign-in command may return instructions/link, never bypass real account authorization. Vendor-native adapters are not shipped or claimed verified.

Runner stdin: one UTF-8 JSON line `{type:"send",sessionId?,prompt,steering,model,instructions,history,memory,toolsAllowed:boolean,context?:{peerReplies:string}}`. History carries validated text/image content. Stdout JSON lines: `session {id}`, `delta {text}`, `plan {steps:[{id,text,status}]}`, `tool {name,callId?,status,text}`, `error`, `finish`. Plan statuses: pending/running/done/error. Tool events are descriptors, not permission to execute host commands. Exactly one bounded invocation per delivery; session identifiers persist for later resume. EOF without a successful finish/exit is an error. Stop kills the process group; interrupted deliveries remain stopped/retryable across restart; queued deliveries persist.

The shipped `tests/fixtures/command-agent.mjs` demonstrates the protocol without external accounts. Limits: 120 s and 1 MB combined stdout/stderr per turn; inspection 10 s / 64 KB. Explicit owner processes can read the host as that OS user: **not a sandbox**.

### Runner tool and peer-context boundary

Tool events may carry a stable `callId` per invocation. Overlapping invocations must use distinct IDs, stable across requested/running/terminal updates. Invocation IDs and legacy names are separate namespaces; identical text in those two fields does not join their steps. Legacy name-only events must serialize invocations of the same name; requested/running updates are nonterminal. Unmatched terminal events are accepted as terminal-only reports, not dereferenced blindly. Successful runs with no reported tool outcome record `unknown`, not an invented failure. Runner trace labels are fixed, not free-form titles.

Peer replies travel in `context.peerReplies` as quoted untrusted conversation data, not `instructions`. Native runners must honor `toolsAllowed: false` before actions; they are trusted host programs, not sandboxed binaries. ACP permission requests are canceled for tool-less calls. Other command adapters without reviewed prevention are refused before spawn for tool-less calls. `runner.status` is an owner-only nonpersistent narrow status read.

### Isolated workflow execution

`workflow.run` accepts `{ id, requestId, nodeId? }`. Omit `nodeId` to execute the
saved workflow. A selected trigger/prompt/agent/model/output step executes alone;
the canvas trigger's **Run now** intentionally omits `nodeId` to start the whole
workflow. Repeating a request ID returns the existing run only for the same scope;
reusing it for another scope is refused.

Direct inputs for isolated execution must be completed results from a successful
run of the same saved expanded graph. Missing, stale or wrong-branch results are
refused; the executor does not run upstream or unrelated nodes implicitly. Run
metadata includes `targetNodeId`, `initialInput` and `sourceGraphDigest` when
applicable. A digest proves graph identity, not external-source freshness.
`workflow.stop` still takes the actual run ID and stops its queued/running work.

New output nodes may set `outputMode: "result" | "notification"` and a bounded
`outputTitle`. An explicit nonblank body overrides input; a blank body uses input.
Legacy nodes with no output mode retain their concatenation behavior until edited.
Notification means a foreground in-app notice while the canvas is open, not a
native/background delivery guarantee. Graph node `color` uses the existing chat
accent enum. These fields and isolated-run metadata survive validated backup;
restoring a running record stops it instead of executing it.

`workflow.save`'s existing `paused` flag now prevents automatic schedule/webhook
starts. It does not prevent an explicit manual run. Resuming preserves the
existing single-overdue-occurrence scheduling policy.
