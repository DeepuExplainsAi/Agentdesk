# R16 D — docked conversation tools

Local gates complete. Exact-head hosted results will be linked in the PR
checkpoint after publication. E–N and the later packs are unfinished.

## Final local receipts

- Format, **301 units / 57 files**, **37 offline contracts**, compiler/web build
  and desktop build passed in one sequential release-verification process.
- **16 rendered browser tests** passed without retries: fourteen A–D/browser
  regressions plus two prerequisite-compatible legacy workspace journeys.
- **48 state/viewport combinations, zero geometry findings** across sixteen
  registered panel/browser states and three widths; **150 distinct enabled
  controls, zero failures**, with twelve disabled controls excluded from success.
- Final normalized logs are in `gates/`, geometry/control reports in `layout/`
  and `controls/`. Earlier failures are retained and not added to final counts.
  Fresh related captures are in `compatibility-captures/`; historical originals
  were restored after preserving the new captures.
- Three host-applied delegated review passes, final rule-resolution receipt and
  changed-scope findings are in `REVIEW.md`. A rule manifest is not an independent
  external clean-review verdict.

## Gap check and implementation

The existing launcher, file links, threads, browser, settings editor, owner
terminal and tool-free `Depth.ask` were extended rather than duplicated.

- The launcher now opens **Big picture** and **Ask about this chat** in the dock.
  A labelled Panel menu button returns to the launcher from any destination.
- Side questions now use the selected conversation, not always the agent's main
  chat. Overview requests summarize its objective, decisions, open questions and
  next steps, explicitly distinguishing facts from assumptions. Answers depend
  on the configured provider; the test fixture does not establish model quality.
- Side answers are durable agent/conversation-scoped records, not user or
  assistant chat messages. They are shared with other authorized viewers of
  that conversation, not private per-person notes. The last 50 are listed;
  older records are retained, not deleted. No side call becomes scheduled work.
- Input, kind, status, result and timestamps have validated backup schemas.
  Restore rejects foreign conversation references before changing the target.
  Threads/agents with retained side answers cannot be deleted, and their channel
  membership cannot be removed; archive/hide remains available so references and
  backup recoverability are preserved. This includes pending calls.
  Older backups migrate with an empty side-answer collection. Interrupted calls
  reopen as errors, never automatically resume. Failed calls retain a safe
  retry message; provider error details are not stored in side history.
- Side calls reuse the existing bounded, tool-free provider route with a fresh
  synthetic conversation. They do not insert messages or deliveries. Permission
  and conversation ownership are rechecked before an answer is returned.
  View-only accounts can list answers but cannot invoke provider work.
- The owner terminal now tags optional agent-scoped jobs and filters the docked
  job list. The global owner-terminal view retains existing jobs. It remains
  host-opt-in, allowlisted, owner-only and **not an OS security sandbox**.
  Tested output is from an actual allowlisted local executable. This is not a
  claim that provider-internal shell logs are exposed: those remain a separate
  unbuilt transcript integration, not fabricated terminal output.
- The legacy side-question modal uses the same docked answer component, with its
  actual conversation scope. Existing helpers remain separate operations.
- New labels are translated across the existing twelve locale dictionaries;
  translation presence is not native-speaker or Arabic visual acceptance.

## Regressions and journeys

`tests/side-questions.test.ts` covers selected-thread isolation, no thread
pollution, no-tools delivery construction, durable restart and backup, invalid
restore, safe failure, interrupted calls, empty provider output, foreign scope,
conversation retirement, view/chat grants, revoked access before delivery and
non-destructive scope changes that preserve restorable references.

`tests/e2e/conversation-panels.spec.ts` uses a disposable authenticated workspace,
a compatible local HTTP provider fixture and an actual allowlisted child process.
At 1440, 1024 and 390px it clicks the launcher and thread selector, submits by
keyboard, verifies the scoped answer, forces a transport failure, retains and
resubmits the draft, generates an overview, runs a command and checks actual
output, verifies a second agent cannot see that job, downloads a file, opens the
browser/settings, reloads, recovers durable answers and verifies sibling isolation.

The initial rendered recovery check caught a real bug: snapshot refreshes reset
the question draft. A memoized scope token now changes only on actual agent,
conversation or mode changes. Scope changes and unmount also prevent stale
requests from changing the current draft. Red evidence is retained in
`regressions/draft-lost-red.png` and the gate logs.

An earlier test harness incorrectly read `.length` on a structured geometry
report; it now asserts `.findings` without changing the geometry assertion.
The backend regression was also rerun with the old main-chat history selection
and correct SQL message fixtures: it fails on the missing selected-thread marker,
then passes with conversation scoping restored.

The consolidated C regression also exposed an expanded-browser header regression:
placing the new Panel menu before a full-width tab row pushed collapse controls
under the page pane. Keeping the tab row first restores the two-row header. The
original teaching journey is unchanged; the failing screenshot is retained as
`regressions/expanded-header-occlusion-red.png`. No timeout was increased.

## How to run

```sh
npx vitest run tests/side-questions.test.ts tests/theming.test.ts
npm run build
npx playwright test tests/e2e/conversation-panels.spec.ts --retries=0
npx tsx scripts/layout-audit.ts --only='^panel-' --output=artifacts/round16/panels/layout
npx tsx scripts/click-audit.ts --only='^panel-' --output=artifacts/round16/panels/controls
```

The consolidated checkpoint additionally reruns A–C browser regressions and the
prerequisite-compatible workspace journeys. Registered panel/browser audits are
targeted coverage, not a whole-repository or every-possible-action claim.
Representative journey screenshots were inspected at all three widths.

## Acceptance boundary

No live provider/account, native GUI, provider-internal shell transcript,
installed extension, native-speaker or Arabic visual acceptance. No secrets,
reference recordings or reference screenshots are included. Earlier evidence is
retained; fresh compatibility captures are stored separately when older suites
rewrite their historical screenshot paths.
