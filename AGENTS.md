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
