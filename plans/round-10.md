# Round 10 (last) — task for the build agent

Same fixed session branch, existing PR #1. No merge, no new PR/branch, no identity change. Do not ask questions; decide, note in DECISIONS.md, continue.

Only these remain. Do each, give evidence (command output), and do not change shipped behaviour unless a test finds a real bug.

1. **Extension:** install the full Chromium for the browser tests (for example `npx playwright install chromium`, with deps if allowed). Run the extension worker/panel tests that failed last time (`artifacts/round9-continuation/extension-prerequisite.txt`). Report PASS/FAIL. Fix real bugs only. If the install is impossible, write the exact reason.
2. **Final gate:** re-run `npm run check`, the full E2E, the crawl and the layout audit on the final head. If the code did not change, say so and do not re-run what is already accepted. Update `artifacts/round9-verification.json`.
3. **Hosted CI:** check `gh run list` for the final head. If jobs start now, wait and report results; fix failures. If still blocked by payment, record it once and move on.
4. **docs/STATUS.md**, at most 60 lines: what the app is, how to run it, a table `area | PASS/FAIL/STUB | how to run`, and the owner-only checks (native installers, keyring, signing, real accounts, security review, billing). Another AI must understand the project from this file alone.
5. **Hygiene before any public use:** grep the whole repo and history for the two literal names specified in build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM, emails, keys. Report counts and where the supplied reference screenshots live. Delete nothing; only report.
6. Update PROGRESS.md and GAPS.md. State clearly: web build complete, owner-only items listed. Push to the same branch.

Stop after that and give one final table.
