# Round 12 addendum

Read with plans/round-12.md. PR #2 (live runner) is open; keep working on the current session branch and PR #2. No merge, no new PR, no attribution trailers, no vendor/tool names in commits or files.

## Part 0: three UI fixes first (from the owner's live review)

1. **Marketplace > Apps tab:** connector card grid. Each card: icon + name + short description + Connect button. Groups: messaging (4), password managers (3), then storage / code / design for the rest. Connectors that need an external account are visible but honestly disabled, with one GAPS.md row each. Original names and icons only; no third-party logos.
2. **CRM:** table view with Customers and Payments tabs, sortable columns, Add filter, Columns chooser, Export CSV. Payments stays an honest empty/disabled state if no payment backend exists.
3. **Settings > General:** fix the tight/overlapping control rows (checkbox row spacing). Verify at 1440, 1024 and 390.

Evidence for each: before/after captures and updated MECHANISM.md rows. Add or extend browser tests and the layout audit for the new surfaces.

## Part 1: Round 12 live run, with these findings from the owner's machine

The owner ran `npm run verify:live` twice with a real key from a network that reaches the provider. Real model replies came back. Six of seven scenarios passed each time, but a different one failed each time:

- Run 1: `basics` FAIL, "Could not observe streaming before stop".
- Run 2: `three-agent-combination` FAIL, provider HTTP 429 (free-model rate limit).
- Every scenario passed in at least one run. `verify:private` PASS.

Your sandbox cannot reach the provider (ECONNRESET), so you cannot reproduce this live. Do not claim live PASS. Do this offline instead:

1. Make the runner robust to free-model limits: on HTTP 429 or an empty/errored turn before any side effect, wait with backoff and retry the same scenario up to 3 times, recording every attempt in the report. A retry must never hide a real failure: a scenario passes only if its assertions hold on one attempt.
2. `basics`: do not depend on the model being slow. Prove "streaming observed before stop" with a deterministic path (a fake provider fixture in unit tests) and keep the live check as best effort with a clear reason string. Also record which step failed (stream, queue, steer, stop, reopen).
3. Report the model digest and attempt count per scenario in `artifacts/round12/live.json`.
4. Add a GAPS.md row: a single run with all seven PASS must be done on an unrestricted machine; give the exact commands (`npm ci`, `npm run build`, `npm run verify:live`, `npm run verify:private`).
5. Keep the key out of everything. Never print or commit it.

## Finish

Update docs/STATUS.md, PROGRESS.md, GAPS.md, docs/FEATURE-MATRIX.md and MECHANISM.md. Push to the branch. Give one final table: area | PASS/FAIL/STUB | how to run it myself.
