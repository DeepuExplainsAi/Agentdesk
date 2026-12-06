# Round 12 — live verification runbook

## Observed result in this workspace

The live run is **STUB**, not PASS. Three unauthenticated catalog requests failed with `ECONNRESET` before any credential was sent. The provider endpoint is outside this sandbox's outbound host allowlist. No generation request, live model reply, paid model, demo substitute, proxy or relay was used. Do not interpret local fixtures, installed templates or successful builds as live acceptance.

Machine-readable observations: `../artifacts/round12/live.json`. Actual command summaries: `../artifacts/round12/commands.txt`. Exact-value audit: `../artifacts/round12/security.json`. The source commit in each report identifies that observation; later narrative/evidence commits do not change the live runner.

## Run all seven scenarios on an unrestricted owner machine

1. Use Node22.12+ and Python3. Run `npm ci && npm run build` from the repository root.
2. Enter the replacement credential privately into the existing ignored `.env` using a local editor. Use the environment variable expected by `server/providers.ts`; never put the value in a command argument, screenshot or report. On a POSIX host, `chmod 600 .env`. Rotate the value previously shared in chat. Do not commit, upload or attach this file.
3. Allow direct outbound HTTPS from this machine to the configured environment-managed provider's catalog and generation endpoint. This sandbox cannot change its outbound allowlist. Do not relay requests through another service or put the credential into hosted workflow settings.
4. Run `npm run verify:live`. It needs no running server, login, browser or existing workspace. Allow several minutes: the routine deliberately waits for two actual minute boundaries. Read the process exit code: **0 PASS; 1 FAIL; 2 STUB**. All seven scenarios must report PASS before describing this round as live-accepted.
5. Run `npm run verify:private`. Expected: PASS, a positive private-value comparison count, zero matches outside `.env`, and the file ignored/untracked. Inspect only the sanitized reports, not private configuration.
6. Keep `.agentdesk/live-verification/` private and ignored. It contains isolated local conversation state and an encryption key, but the provider credential is held only in process memory from `.env`, never copied into that store. The runner does not modify the owner's ordinary workspace or start a public listener.

The runner discovers up to three zero-priced, tool-capable models with IDs ending in `:free`. It guards each generation request before the credential is sent. It never uses automatic paid routing or fallback to the offline provider. An explicit HTTP429 before any text or tool side effect waits15seconds and retries up to two times, switching among eligible free models. After text or a tool action is emitted, it refuses a blind replay to avoid duplicate work. Exhausted limits and semantic failures remain FAIL. Missing credentials, unavailable catalog/network or no eligible free model remain STUB.

The owner application itself retains its existing independent provider defaults. This verification command's free-only guard does not globally change those defaults: do not start a separate live conversation using automatic routing. If testing the normal UI later, explicitly choose a currently available `:free` model first.

## Scenario observations required for PASS

| Area            | What the runner actually checks                                                                                                                                                                                                                                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Basics          | Native event-stream response, nonempty persisted reply, observed busy turn, second turn queued while busy, persisted steering followed on the next turn, streaming stop, and a separate process reopening every saved user/system/assistant message with unchanged content hashes/status. Steering is not misrepresented as mid-token transport control. |
| Agent-to-agent  | Communication policy first denies a disallowed pair; a real model then calls the delegate tool for the allowed peer. Its actual reply and return update must exist in both conversation records.                                                                                                                                                         |
| Three agents    | The lead makes two actual delegate calls to different peers; both real replies return. A separate explicit owner continuation asks the lead for one combined answer containing both results. Automatic resumption/orchestration is not claimed.                                                                                                          |
| Routine         | The actual scheduler interval, without manual ticking or an advanced clock, creates two successive every-minute deliveries within11seconds of their due time; both real results appear in agent chat. The test routine is then disabled.                                                                                                                 |
| Memory / skill  | A new chat recalls a random value present only in saved memory. A catalog skill is installed and assigned with a random verification marker added to its content; the reply must contain that marker, which is absent from the user prompt. This checks supplied guidance behavior, not hidden model reasoning.                                          |
| Workflow        | A valid signed trigger starts trigger→agent→condition→approval→output. The real answer selects the branch; the run remains paused before an explicit owner approval command, then resumes to done. The generated hook credential is private and never reported.                                                                                          |
| Prebuilt agents | Install `chief-of-staff` and `dr-eggbot` from the hash-verified original local catalog; explicitly bind each to the selected free model before sending; require one actual nonempty reply each. Installation alone is not live acceptance.                                                                                                               |

These are core/runtime integration observations, not browser automation, native-device acceptance, independent security review or account-side billing verification. A provider model can fail to follow instructions or support the advertised tool protocol; such a run must not be promoted to PASS manually.

## Local regression commands

- `npm test` — includes ten new guard/template/scanner contract tests. These are offline tests, not live replies.
- `npx playwright test tests/e2e/live-templates.spec.ts --retries=0` — local catalog install/update visibility/reload/uninstall at three widths, accessibility/geometry and no new model delivery. Fixture server explicitly ignores the private environment file.
- `npm run format:check && npm run build && npm run desktop:build`.
- `npm run verify:private` — read-only exact-value scan across repository files, ignored/generated data, artifacts/logs, metadata and all locally stored history objects, plus this session's command logs. Only the root `.env` is an allowed match location. No secret value is printed.

## Audit boundaries

The scanner compares actual current local values, not just key-shaped patterns; one private value was available in this run. It does not clear unknown credentials, remote-only objects, images via OCR, external-service logs, platform chat/tool invocation records or targets of unfollowed symlinks. Use `python3 scripts/scan-private-values.py --stdout` for a final read-only receipt without modifying the stored report. It never deletes evidence or rewrites history. Sharing a key in chat requires rotation even when the filesystem audit passes. A separate independent publication/security review remains outstanding.
