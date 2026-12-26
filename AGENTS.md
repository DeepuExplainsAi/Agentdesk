Read plans/ROADMAP.md before every task; it wins on conflicts

# Required verification for future changes

The user requires user-like end-to-end verification whenever building or changing this app, not only compilation or unit-test counts.

- Keep work on the active session branch and existing PR unless the current session instructions say otherwise. Never merge without authorization.
- Start from a disposable local workspace. Exercise the real rendered browser UI: open pages and menus, click enabled controls, fill and submit forms, cancel/reopen, navigate back, reload, and verify persisted results. Include keyboard/focus, narrow-screen navigation and error/empty/disabled states.
- Run the registered all-control click audit and responsive layout matrix for broad UI changes; add missing controls/states and meaningful multi-step journeys. Documented intentional no-op selections (for example, the already selected option) are exempt; any other click with no visible or persisted effect is a failure, not a pass merely because a request was sent.
- Inspect representative screenshots after automated checks. Verify save/reload and user-visible outcomes, not just hidden DOM nodes or HTTP200 responses. Test related regressions after fixes.
- Run hygiene checks over both tracked and new non-ignored files, and stage intended files before the final publication check. Run format, full units, web and desktop build checks. Build before browser runs; never clear/rebuild dist while a browser suite is active. Parallel browser runs must use distinct output directories and disposable servers.
- Clearly distinguish completed vs interrupted coverage, unique controls vs state visits, expected disabled/validation outcomes vs successful operations, and local fixtures vs real-service acceptance. Report every untested boundary. Do not claim that an AI-driven browser audit is a human tester or that an automated crawl proves every possible user action.
- Never use or expose real private credentials, make external account/provider calls, or execute destructive actions against the user's workspace merely for testing. Keep unsupported services disabled and document exact authorized owner-only verification steps instead.
- Preserve prior evidence; save fresh receipts separately, fix failures without relaxing assertions, update the current draft PR, and do not label incomplete checks as complete.

## Additional standing rules from main

## Quality bar (every round, no exceptions)

- Real production software: every screen, button, state and error path real, typed, persisted, recoverable. No stubs, no TODOs, no mock-only paths where an offline real one is feasible, no dead code.
- Build from behaviour descriptions with your own design and code. The app should feel like a finished, professional multi-agent workspace: agents are persistent teammates that coordinate (ask the user, message each other, work in a browser, learn skills, run on schedules and workflows).
- Test like a user: click every journey in the real app, check persistence after reload, validation, failure and recovery, three viewport widths, keyboard use. Add a regression test for every bug (red before, green after). Run the full gates: format, name hygiene, full unit suite, offline contracts, web and desktop builds, browser journeys, layouts, then hosted checks green on the exact final head.
- Always use Alibaba Open Code Review (`@alibaba-group/open-code-review`, `ocr`) in delegation mode on every changed file before delivery, and read every CodeRabbit comment. Delegated rules require host-applied inspection; do not describe them as an independent automated review verdict or substitute an unrelated OCR tool. If installation or execution is blocked, report the exact blocker and do not claim OCR passed. Fix every valid High/Critical/Medium finding yourself, rerun gates and OCR, repeat until clean. Do not weaken tests or raise timeouts to hide a failure; find the root cause.
- Do not stop mid-round. Finish end to end, then post one final table: area | PASS/FAIL/STUB | how to run it | OCR result. Never claim what you did not run.

## Hard rules

- Same branch and PR as the current round unless the plan says otherwise. No merge, no branch deletion, no history rewrite without the owner's explicit word.
- Never print, log or commit secrets. No provider network calls from the sandbox unless a plan allows it. No live-PASS claims without evidence.
- Clean-room: no copied code, assets or pixel design from any other product; do not name any reference product or builder tool in files, commits or PR text. No attribution trailers. Author is DeepuExplainsAi.
- Unbuilt features are honest "Coming soon" placeholders with a GAPS.md row (see ROADMAP); built features are fully real. Delete nothing (files, branches, history, reference material) without the owner's explicit yes; reference cleanup happens only after the owner declares feature-complete. The final product is entirely the owner's own.
- Reference recordings, if the owner links them, are for understanding behaviour only. Download them outside the repo, never commit them.

## Honest unfinished work

(how the app grows)

- A feature that is not built yet shows as an honest "Coming soon" item (visible, disabled or toast) with a row in `GAPS.md`: where | element | planned round. Never fake behaviour, never fake data, never mark it REAL. When a round builds it, replace the placeholder with the real thing, remove the GAPS row and update FEATURE-MATRIX. Fill the app in step by step this way.
- A feature you did build must be fully real (no half-working buttons). "No stubs" in the quality bar applies to built features; unbuilt ones use the honest placeholder above.

## Current owner override

PR #3 was merged by explicit owner authorization. The current phase uses the active session branch, based on merge commit `165917009fd13ce694930e4e324fb8201d3560d3`, and a new draft PR to main. Implement R16 J–N in roadmap order with the behavior-derived gap checklist; preserve earlier features and all standing verification rules. Keep this phase's PR draft: do not mark ready, merge, delete branches or rewrite history. Record baseline merge health, then require exact-final-head hosted green, Alibaba OCR on every changed file, review dispositions and one assembled evidence comment/table before reporting merge readiness. Stop the affected thread of work on a genuine blocker and report exactly what blocks it. Electron + TypeScript remain the stack; do not change the desktop framework.
