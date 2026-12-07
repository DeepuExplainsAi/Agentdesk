# R16 F — isolated workflow steps and canvas checkpoint

Extends the existing graph schema, immutable run/version records, executor,
trigger service, note nodes and viewport. No second workflow queue, scheduler,
result store or notification transport is introduced.

## Implemented behavior

- Trigger **Run now** starts the workflow. Prompt/agent/model/output **Run step**
  executes only that node. Completed direct inputs must belong to the current
  saved expanded graph; missing/stale inputs fail instead of implicitly running
  unrelated nodes. Request IDs cannot be reused across execution scopes.
- Conditional joins use the latest available predecessor result. Only eligible
  branch outputs become input; a join does not require both mutually exclusive
  condition outcomes. The UI and server share the branch-selection helper, with
  authoritative graph-digest validation remaining on the server.
- Real queued/running/stopped state, elapsed time, inline stop and clipboard
  results use durable runs and actual owning deliveries. Isolated execution
  leaves history closed so narrow-screen inline controls stay reachable.
- Explicit output destinations: stored result or foreground in-app notice. A
  configured title is retained; a nonblank authored body overrides input and a
  blank body uses input. Untouched legacy output nodes retain concatenation.
- Active/paused is a revisioned persisted setting. Paused prevents automatic
  schedule/webhook starts, not manual runs. Re-enabling retains the existing
  single-overdue-occurrence behavior.
- Persisted notes, selected-node accent and lock state; copy/duplicate/delete,
  pan/select, zoom/fit, searchable nodes and saved agent/model display reuse
  existing mechanisms. Search results occupy their own row rather than covering
  graph ports. Zoom cannot shrink interactive targets below the audit minimum.
- Drawing and shapes remain explicitly disabled Coming-soon items with individual
  `GAPS.md` entries. External-tool templates remain disabled without configured
  accounts/grants; manual local draft templates do not invent external data.

## Reproduction

```sh
npm run format:check
npx vitest run tests/name-hygiene.test.ts
npm test
npm run test:depth:offline
npm run build
npm run desktop:build
npx playwright test tests/e2e/workflow-steps.spec.ts --retries=0
npx playwright test tests/e2e/workspace.spec.ts --retries=0
npm run layout:audit -- --only='workflow|populated-workflows|empty-workflows' --capture --output=.agentdesk/round16/workflows/layouts-reproduction
npm run click:audit -- --only='workflow|populated-workflows|empty-workflows' --output=.agentdesk/round16/workflows/controls-reproduction
```

Run browser gates sequentially on constrained hosts; do not rebuild their static
bundle while they run. All workspaces and HTTP streams in these tests are
compatible disposable local fixtures. No timeout, audit threshold, permission
boundary or assertion was relaxed.

## Evidence status

The initial four executor/activation tests have a historical **3 failing / 1
passing** baseline and then **4 passing** extension result. A subsequently found
conditional-join bug has its own **1 failing / 4 passing** regression before the
shared selector fix. Current acceptance additionally requires that regression,
rendered journeys, full local gates and complete registered audits.

Final local receipts pass: **311 units / 59 files**, **37 offline contracts**,
format/name hygiene and web/desktop builds. **Three expanded rendered journeys**
pass without retries at 1440, 1024 and 390, including the conditional join.
**Seven inventory regressions** also pass. A separate earlier invocation passed
**fifteen existing workspace regressions** (plus the three earlier versions of
these workflow journeys); overlapping journey tests are not additive coverage.

The complete final registry has **15 states / 45 state-viewports / zero geometry
findings**, and **122 distinct enabled controls / zero failures**, excluding
**15 disabled controls**. This is a targeted audit, not a whole-app or
every-possible-action claim. The connector-aware crawl completes every state;
earlier partial/failing and pre-join reports remain separately preserved.

Small normalized gate receipts, final targeted audit results and selected own-app
screenshots are adjacent. Large traces, intermediate failures and
all additional captures remain in `.agentdesk/round16/workflows/`. Existing
historical evidence remains at its original paths with original bytes; fresh
workspace regression captures were copied separately before restoring those bytes.
New journey screenshots use each test's distinct output directory.

## Boundaries

Stored graph digests prove graph identity, not fresh external data or unchanged
agent configuration. Step execution deliberately reuses completed direct results;
it is not automatic upstream regeneration. Model steps use the selected agent's
stored model, not an independent node-level override.

Notification means a foreground in-app notice while the canvas is open, not
background/native delivery. No real account/provider, native desktop GUI,
installed-extension or native-speaker acceptance is inferred. Drawing/shapes,
background delivery and unsupported external-tool templates remain explicit gaps.
G–N and the later packs remain unfinished; this is not whole-request merge-ready.
