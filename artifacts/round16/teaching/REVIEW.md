# R16 C changed-file delegated review

Host-agent review against the emitted `ocr delegate rule --format json` rules,
not an independent reviewer verdict. This extends the accepted earlier batches.
Scope: browser/tool/auth/backup/runtime snapshot changes, shared procedure and
command schemas, chat/browser/teach/thumbnail UI, twelve authored locale catalogs,
styles, registered audit states, actual-Chromium units and rendered journeys.
Generated application/fixture screenshots are not reference material.

## Review passes and dispositions

1. Recording, replay and permission lifecycle: read the changed handlers, callers,
   schemas, grant checks and existing protected-input/transport boundary.
2. Restart/backup, concurrent operations and UI lifecycle: read persistence and
   asynchronous state handling, add security/durability regressions and fix issues.
3. Rendered screenshots, audit receipts and final source/staged scope: completed.
   Final verified-source gates exited zero; see README and normalized receipts.

| severity | finding                                                                                                                                 | disposition / evidence                                                                                                                                                                                     |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Medium   | A snapshot refresh could close the teach editor and reset Hide even though the selected agent/tab had not changed                       | Memoize identity before the effect. The first rendered journey timed out after Teach; unchanged timeout now reaches the entire flow.                                                                       |
| Medium   | Stop recording could omit a concurrently accepted final action, then the action could resurrect the old active recording                | Serialize accepted actions and teach transitions per tab. Preserve the genuine two-step-versus-three-step rendered failure; concurrent action/stop unit requires all three steps and inactive final state. |
| Medium   | A narrow side-panel stacking context put the app rail above the teach dialog, hiding its left edge despite passing rectangular geometry | Screenshot inspection, explicit left-edge hit-test red, portal-mounted dialog green at three widths. Original occluded capture retained under regressions. No threshold relaxed.                           |
| Medium   | Two overlapping replays could overwrite the transient reviewed target reference                                                         | One replay lease per tab, released in finally; concurrent replay rejected before navigation and repeated replay succeeds.                                                                                  |
| Medium   | A skill disabled or altered during navigation could still run the previously loaded procedure                                           | Effective grant and exact content rechecks before navigation, each step and action dispatch; route-time revoke regression confirms no input.                                                               |
| Medium   | Recorded example input could be copied unnecessarily into a reusable parameterized skill                                                | Parameterized typing-step text is blanked in the saved skill; replay requires exactly the reviewed names. Ordinary reviewed lesson text remains visible for explicit review.                               |
| Medium   | Stopping after navigation could replace the recording's starting URL with the last page                                                 | Preserve the starting URL; regression navigates start to finish and checks the saved recording origin path.                                                                                                |
| Medium   | Recording summary could appear in main chat when teaching from a separate thread                                                        | Carry validated conversation scope from the pane into the recording, retaining it on stop; actual-Chromium thread summary regression.                                                                      |
| Medium   | Stale asynchronous editor completion could populate another selected tab/agent's draft                                                  | Guard completion/error/loading state by memoized identity generation and invalidate on cleanup.                                                                                                            |

Additional cross-feature checks in pass 3 found the browser header overflowed in
the long-fixture narrow dock, and its expanded-state collapse action duplicated
Back to chat. Registered geometry first reported negative top edges; the bounded
two-row header in the final cascade passes all fifteen combinations. A new
expanded-mode assertion first saw two identically named buttons; collapse now has
its own authored label. Parameterized lessons no longer generate routines lacking
required values; adding parameters disables an existing linked routine without
removing it. The stricter existing theme gate also caught a two-token shorthand;
individual tokenized axes now pass without changing the test.

## Security and product boundaries

- New lessons require effective manage permission. Learning reuses `skill.save`
  and real revisioned local skill files; no alternate skill store or execution queue.
- Agent replay requires an enabled skill granted to that tab's agent, exact input
  names, reviewed unique selectors, an active focused tab, no takeover/protected
  capture, and a cleared human-check inspection before each step. Protected
  fields still use the existing native/one-use secure-input boundary; tests prove
  rejected fixture values are not recorded or typed. No human-check bypass.
- Web page text is not promoted into a skill or trusted instructions. A user must
  save/review the lesson first. A bounded attachment lists action kinds, not typed
  values; it points the user back to the complete review. Summary insertion is
  idempotent by recording session and durable in the normal transcript.
- A skill can submit forms and cause site effects. Owner review is required;
  selectors, navigation and site content can change. Rejection is not success.
  Replay errors require a fresh deliberate replay after fixing the cause.
- Result metadata uses the real resulting page title and a query/fragment-free URL.
  No synthetic search results. The local HTTP provider is a deterministic fixture,
  not evidence of a live model's autonomous skill-learning quality.
- Browser thumbnail uses the existing protected capture API on explicit refresh;
  it is not a hidden background recorder or a claim of native browser integration.
- No native GUI, real account/provider, installed browser extension, native-speaker
  or Arabic visual acceptance claim. C is not completion of D–N or the later packs.

Final gate counts are in README; emitted rule manifests are resolution receipts,
not independent verdicts. After these three host-applied passes there is no open
High/Critical/Medium finding in this changed scope. Not a whole-repository review.
Rules naming a different UI framework were applied by intent to Solid reactive
lifecycle/cleanup; no unrelated framework migration was performed.

The enabled-control crawl found Open pages did nothing when the browser pane was
already selected. That control is now explicitly disabled/expanded for the active
pane, rather than manufacturing a notice or relaxing the crawl. A rendered
assertion checks that state. Changing pages/closing the pane re-enables real Open
pages navigation. Final reviewed-source audit must supersede the preserved
93-control/one-dead-click receipt; it is not reported as a pass.

Waiting for the recording pane to be fully ready exposed an empty Type on page
submission in the control crawl. The server correctly rejected it, but the UI had
left the empty action enabled. Empty owner typing is now disabled and Enter on an
empty owner input does not dispatch. The real focused-field/nonempty typing journey
is retained. The crawl waits for the actual screenshot/ready owner controls rather
than counting transient loading-disabled inputs as coverage. A recording-stop modal
state is registered too, supplementing the real multi-step stop test.

Agent-tool replay also carries its persisted delivery ID (not a model-chosen
identity). The per-step authorization callback rejects stopped/non-running or
newly tool-less deliveries, so an interrupted model turn cannot keep typing after
the current in-flight browser action. A navigation-time stopped-turn regression
uses an ordinary target and confirms the value is never entered. Standalone owner
replay remains an explicit separate command, not an invented running model turn.

Replay challenge inspection is shared by agent skills, owner-started lessons and
scheduled lesson automation; only direct deliberate owner interaction can solve a
check. Starting a new recording from main chat also resets its conversation scope
instead of inheriting a previous thread. Both boundaries have focused regressions.
