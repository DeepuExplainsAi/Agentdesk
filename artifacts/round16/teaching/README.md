# R16 C — reviewed browser teaching (local verification checkpoint)

Gap check extended the existing browser pane, action recorder, protected capture,
skill revision store, agent tool loop and backup format. No duplicate browser,
skill database, queue, or external service. Current AgentDesk design/tokens retained.

## Owner workflow

1. Open an agent's browser. Open pages in chat returns to the actual tab pane;
   Back to chat closes it. Take over before interacting with the screenshot.
2. Teach a task → Start recording. Click an ordinary input in the actual page,
   type using the browser input, submit using Press Enter on page. The banner
   identifies the recording agent. Teach a task → Stop recording.
3. Review selectors and steps; name the lesson. Parameter map values are zero-based
   indexes of typing steps, for example `{"query":1}`. Save reviewed lesson saves
   the procedure. Non-parameterized lessons retain the existing disabled daily
   routine; parameterized lessons require explicit replay values and do not create
   an unusable automatic routine. Editing a linked lesson to add parameters disables
   that routine without deleting its history. JSON/parameter errors remain in
   the dialog, not an optimistic success state.
4. Back to chat shows the durable summary attachment in the recording's conversation.
   Ask the agent to learn the reviewed lesson. `browser_lessons` exposes only its
   lessons and granted procedure skills; `browser_learn_skill` validates the
   lesson and uses the real `skill.save` revision/file path. Save as skill is an
   explicit owner UI alternative. The assistant response is actual provider output.
5. Ask for replay with different named inputs, or use the lesson's reviewed input
   fields and Replay. Enabled skill grants, focus, protected fields, human checks
   and takeover are enforced. Result metadata is the actual page title and a
   query/fragment-free link. Unreachable or changed targets are failures.
6. For a human check, take over, solve it yourself and Return to agent. Start a
   fresh replay deliberately; the app never claims or attempts automatic solving.
7. The side-panel launcher offers an explicit thumbnail refresh. This uses the
   same protected capture API, not a background recorder.

## Verification

- `npx vitest run tests/browser-teaching.test.ts`: five actual-Chromium cases,
  including parameterized agent-tool replay, idempotent thread attachment,
  concurrent action/stop and replay exclusion, changed/ambiguous selectors,
  missing inputs, takeover, disabled/cross-agent grants, protected fields,
  navigation-time revocation, restart and validated backup/restore.
- `npx playwright test tests/e2e/browser-teaching.spec.ts --retries=0`: three-width
  real rendered record/review/invalid-save/recovery, chat learn and new-input replay,
  reload, edit/manual replay, visible human-check refusal, owner solve/return,
  Hide/Open pages, current-page thumbnail, keyboard and dialog-occlusion assertions.
- Final verified-source process exited zero: **296 units / 56 files**, **37 offline
  contracts**, format/name hygiene, compiler/web build and desktop build all pass.
  **13 browser tests** pass with zero retries: eleven browser/questions/delegation
  tests plus the two prerequisite-compatible workspace journeys. The serial older
  walkthrough needs its onboarding/agent-creation prerequisite; isolated selection
  without that prerequisite is preserved as a harness failure, not an app defect.
- **21 state/viewport combinations, zero geometry findings** across seven registered
  browser states and three widths; **106 distinct enabled controls, zero failures**
  in the targeted registered crawl. Seven disabled controls are not successful
  operations. Dynamic nonempty owner typing and invalid/error/recovery branches
  are exercised by the rendered teaching journeys, not added to that crawl count.
- Final receipts: `gates/`, `layout-verified/`, `controls-verified/`. Earlier red or
  intermediate runs remain preserved; their counts are not additive. Fresh related
  screenshots are in `compatibility-final/`, with historical originals retained.
- `REVIEW.md` documents delegated review and genuine bugs. Original occlusion red
  capture is preserved in `regressions/`; green app/fixture captures in `journeys/`.

The compatible local HTTP provider emits deterministic tool requests. This is
not live model/account/site acceptance. No real credentials, signed release,
native GUI, installed extension, native-speaker or Arabic visual acceptance.
D–N and later packs remain in progress; this checkpoint is not merge-ready.
