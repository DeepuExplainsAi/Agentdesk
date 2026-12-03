# Final QA — 2026-12-03

## Repeatable commands

```sh
npm ci
npm run check
npm run test:e2e
npm audit
```

Validated on Node 22.22.3/Linux x64. `npm run check` includes consistent Prettier formatting, 36 tests across 12 Vitest files, TypeScript type-checking and Vite production bundling. E2E uses an isolated production server, one serial worker and a unique ignored SQLite directory. Nine Playwright tests cover:

1. Empty workspace, create agent, stream response, reload persistence.
2. Queue hold/edit, stop and pin.
3. Create channel and navigate an isolated thread.
4. Memory/routine forms and encrypted vault entry.
5. Execute an actual demo model workflow, approve, inspect versions.
6. Install catalog template, persist settings, smoke-check key pages.
7. Real nested Chromium pane and 390px mobile navigation.
8. axe audits of Providers and Settings (WCAG 2 A/AA and 2.1 AA tags).
9. HTTP command rejection for unauthenticated, foreign-origin, invalid-host and malformed inputs.

Unit/integration coverage includes persistence, non-destructive partial patches, schema validation, FIFO/dedup/cancellation/recovery, real NDJSON subprocesses, real HTTP/SSE fixtures, encryption/AAD, cron/timezones, skills, MCP protocol, real Chromium refs/takeover and concurrent-page deduplication, immutable workflow revisions/approvals, settings/catalog and unavailable team capability flags.

## Screenshots

`artifacts/01-workspace.png` through `09-mobile.png` show the workspace, conversation, schedule, workflow, marketplace, providers, settings, browser and mobile views. These use generated test data, not user content. Conversation, workflow, settings, browser and mobile captures were visually reviewed for layout; screenshots are not pixel-diff baselines. The supplied reference URL could not be retrieved (final fetch HTTP 500), so visual parity against the archive is **unverified**.

## Limits

No vendor credentials, actual payment, invitation relay, native package, remote session, OAuth flow or external MCP tool was tested or enabled. Compatible provider execution was verified against a local HTTP fixture, not a paid vendor account. Automated axe coverage of two views is not a whole-application accessibility certification; manual screen-reader, keyboard and cross-browser audits remain future work. Tests do not constitute a production security audit or load test. See the runbook's local-owner and unsandboxed-browser warnings before deployment.
