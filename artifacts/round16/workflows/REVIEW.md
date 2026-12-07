# R16 F — changed-scope delegated review

Delegation rules are resolved with explicit file paths, including default-excluded
catalogs, tests, CSS and documents. These receipts are applied by the host agent;
they are not an independent model/service verdict. React-specific rules are read
by lifecycle intent for this Solid application, not used to introduce React APIs.

## Pass 1 — execution, persistence and activation

Inspected workflow contracts/types, the existing executor and trigger service,
backup validation and their consumers together.

- The optional node scope uses the existing immutable run ledger. Idempotency
  rejects a request reused for another scope. Only supported node kinds may run
  alone. Missing direct results and results from a different saved expanded graph
  are refused; no sibling nodes are executed to manufacture input. Input length
  is bounded before storing an isolated run.
- Stored digests identify the saved graph, not the freshness of an external data
  source or later agent configuration. Explicit step execution reuses completed
  direct inputs; it does not promise automatic upstream regeneration.
- New output configuration overrides the body, or uses preceding input when the
  authored body is blank. Untouched legacy graphs retain concatenation. Explicit
  body, isolated metadata, valid restore and corrupt-scope atomic refusal have
  regression coverage. Restores do not start work.
- Paused workflows cannot start from automatic schedule/webhook delivery. Manual
  runs remain available. Existing webhook authentication, quotas, replay handling
  and one-overdue-occurrence policy are not replaced.
- Stop uses the owning existing run and its actual delivery, including queued
  work. The queued-stop regression observes the persisted delivery status; a
  notice or dispatched request alone does not establish successful stopping.

## Pass 2 — UI, lifecycle and rendered failures

Inspected asynchronous save/run/activation controls, node rendering, search,
clipboard, notices, CSS tokens and every added locale entry.

- Step execution first flushes the revisioned graph and refuses duplicate UI
  requests. Foreground output notices are seeded against existing completed runs
  so opening the canvas does not replay old notifications. The elapsed timer and
  global keyboard handler are cleaned up on unmount.
- Rendered testing found isolated runs opening history over narrow-screen
  controls. Only whole-workflow runs now open history automatically. Per-node
  stop/results remain inline. The saved agent selector now explicitly selects
  its actual option rather than displaying an empty assignment; the selected
  agent's model is shown from stored data, not a made-up node model override.
- Canvas zoom reduced node-toolbar/result/run targets below their screen-space
  minimum. A zoom-aware minimum fixes the actual rendered targets; audit
  thresholds were not changed. Search results now occupy their own layout row
  rather than covering ports. Selection closes search; Escape dismisses it.
- The control crawl found enabled isolated execution with missing preceding
  results. Those known-missing cases now disable the action and explain why.
  The server still rechecks saved-graph digests, branch scope and authoritative
  availability. Prompt nodes also expose real isolated execution.
- All new strings have authored entries in all twelve catalogs. CSS dimensions
  use the single token source and generated extension CSS stays identical.
- Drawing/shapes are explicitly disabled and documented gaps, not inert enabled
  tools. The placeholder policy enumerates these two keys and additionally
  asserts their disabled markup and individual gap documentation. Its runtime
  and other catalog assertions remain intact.
- The registry fixture saves its graph before mounting the editor; a reload
  avoids racing an older same-ID SSE snapshot against the editor's retained
  draft. This fixes fixture state setup, not an audit exception.

## Pass 3 — branch compatibility and publication inspection

Final inspection found the initial isolated-input selector requiring a matching
result on every edge, including both mutually exclusive condition outcomes at a
join. The new regression failed against that selector (one failing / four passing)
and passes with the shared `workflowInputs` helper. Selection first chooses the
latest predecessor step, then applies branch eligibility; it cannot silently
substitute an older opposite-branch result. Missing predecessor records and an
entirely ineligible branch still refuse execution. Both UI availability and server
input construction reuse the helper; only the server authorizes saved-graph scope.
The rendered extension executes a conditional workflow and then its isolated join
at all three widths. An initial overly broad result locator matched two footers;
it now asserts the actual result paragraph without weakening the expected text.

The expanded conditional state also exposed an existing inventory assumption:
SVG `className` is an animated object rather than a string. Its rendered
regression failed before the fix, then passed with class-attribute normalization.
The test verifies both inventory inclusion and actual connector removal; no
connector, threshold or failure outcome is exempted from the crawl. The complete
fifteen-state inventory is rerun with this fix. All inventory regressions are
included, not just the new narrow case.

Final local gates pass: 311 units / 59 files, 37 offline contracts,
format/hygiene/web/desktop, three expanded workflow journeys and seven inventory
regressions without retries. The fifteen prior workspace browser regressions are
reported separately, not described as rerun on the final isolated-join helper.
All fifteen registered states complete: 45 layout combinations / zero findings,
122 distinct enabled controls / zero failures, 15 disabled controls excluded.

Three host-applied review passes are complete, with no open valid
High/Critical/Medium finding in this changed scope. Explicit path rules and the
changed-file manifest include default-excluded tests, catalogs, documents and
gate reports. Own-app screenshots are capture evidence, not text-rule-reviewed
images. Representative canvas and conditional-result captures were visually
inspected at narrow and wide sizes. Exact-head hosted verification remains a
separate PR checkpoint and is not inferred from these local receipts.

Fetched PR threads contain the same 74 comment IDs/bodies as the E checkpoint;
all 34 threads remain resolved, with no later actionable review. Existing
finding-by-finding dispositions remain in
`artifacts/review-hardening/continuation/review-dispositions.md` and its preceding
ledger. No additional external review request is made beyond the existing
three-loop cap.

No real provider/account, native desktop notification, native GUI, installed
extension or native-speaker acceptance is inferred from local fixtures. Unsupported
external-tool templates, drawing/shapes and background delivery remain explicit
gaps. G–N and the later feature packs are not accepted by this checkpoint.
