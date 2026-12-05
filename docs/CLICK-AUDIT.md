# Click inventory — Round 5

## Reproduce

```sh
npm run build
npm run click:audit
# Disposable focused replay; writes an ignored separate subset report.
npx tsx scripts/click-audit.ts --only='menu-more-pages|settings-voice'
npm run test:e2e
```

The E2E suite calls the same `runClickAudit` implementation over the full registered state catalog. Evidence is [`artifacts/click-audit/results.json`](../artifacts/click-audit/results.json). Final counts and the completed-run result are recorded in QA/PROGRESS; an interrupted or focused report must not be described as a successful full run.

## Final executed result

Full Round 5 E2E passed **23/23 (28.4 minutes)**. Its complete click crawl covered **127 states, 606 enabled controls and 110 disabled controls, zero failures**. Sign-out and import lifecycle defects found by earlier diagnostics were repaired and covered by actual UI/file-input regressions.

## What is exercised

Chromium inventories rendered buttons, role=button/menuitem and links in each registered foreground state at 1440×900. It excludes controls hidden by an overlay, records disabled controls separately, and reopens the state before each independent action. Browser scrolling reaches ordinary scroll-region controls; there are no force clicks or production test bypass endpoints.

Equivalent repeated instances are deduplicated by semantic surface, owner landmark, accessible/text label, stable CSS classes and occurrence. Settings content is additionally scoped by its current heading. Shared rail/sidebar actions need not be repeated for every state, while identically named actions in different content surfaces remain distinct. This covers the explicit catalog of reachable UI branches, not arbitrary future records, every possible combination of data or a guarantee of complete product behavior. Layout at all three widths is a separate audit.

A successful action must produce an observable rendered/storage/input change, actual non-GET request, download/file chooser/window, real clipboard write, browser speech call or native form-validation event. A selected navigation/filter control may remain selected; focus or hover alone does not count. A MutationObserver records newly displayed/changed visible status notices at mutation time, preserving evidence even if the 4.5-second toast expires while the test host is busy. Pre-existing notices do not count. A synthetic E2E checks this distinction.

Page exceptions, console errors, failed requests (except intentional browser-aborted navigation), HTTP errors and actions without an effect fail the run. Expected unavailable features must explain their boundary or be disabled, not send failing network requests. This inventory detects dead controls; it does not replace the existing workflow-specific assertions about persistence, authorization boundaries, queue ordering or correctness of command results.

## Fixture isolation

Each state has a disposable ignored workspace, an explicitly bootstrapped fixture owner and explicitly generated optional-demo records. Anonymous setup/login/invite states use a separate profile; fixture recovery authenticates again after logout. New team/folder/MCP/trigger surfaces share the same catalog as the full layout audit. No `.env`, real provider credential or user database is read. Between actions, the test waits for queued/running deliveries **and direct workflow model steps** to settle, closes fixture browser tabs and restores the three SQLite tables directly from a baseline in its own disposable database. This preserves fixture IDs across delete/run actions without introducing a reset endpoint in the app. Skills/files are confined to that disposable root. The regular app still uses its actual HTTP command boundary, SQLite storage, subprocess and browser implementations.

Run the full crawl without overlapping separate browser diagnostics on this constrained host. A terminated browser is a failed/interrupted run, never a successful control check.

## Failures repaired during earlier passes

- Sidebar/dock agent navigation now returns from non-Agent rail pages to the actual conversation; empty Threads creation links return to the real creation form.
- More pages popover positioning no longer leaves its Workflows item above the viewport.
- Today/current language/browser-tab selection has explicit selected semantics rather than appearing to be an inert action.
- Unsupported repeated sign-in attempts give visible feedback, and native-preview rows do not incorrectly disable their explanatory buttons through an ancestor attribute.
- Browser navigation has native required-address validation. Workflow Import opens an actual file chooser and unavailable tool templates show a notice.
- Harness repairs wait for pending deliveries before fixture rollback, observe real speech/clipboard effects and retain short-lived notices without counting focus as success.

Full behavioral correctness for native services, hosting, billing, remote access and third-party integrations is not claimed. Those remain explicit future-placeholder boundaries.

The final all-state sweep also caught a header-specific no-op: clicking the agent title with its settings already open simply reopened the same state. The header now truly toggles the settings panel and exposes `aria-expanded`. A focused replay of the entire agent-settings state passed **65 distinct controls / zero failures**; the subsequent complete serial rerun passed: **558 enabled controls / 122 disabled controls / zero failures**, included in the **20/20 passing E2E suite (26.2m)**.

## Final completed run

`artifacts/click-audit/results.json` records the full final run at `2026-12-03T20:35:56.687Z`: **118 registered states, 558 distinct enabled controls, 122 disabled controls, zero failures**. The inventory completed in 22.8 minutes inside the full 20-test E2E suite; the entire suite passed in 26.2 minutes. No focused-run result is used in place of this full acceptance. Disabled controls are documented boundaries, not claimed successful integrations.
