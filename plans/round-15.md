# Round 15 — close PR #3 for merge (review-tool closure, no new features)

Stay on your current session branch and PR #3. No new branch, no new PR. Keep the PR draft; do not merge.

This round has one goal: make PR #3 merge-ready. Follow this file literally; deviations must be recorded in DECISIONS.md first.

## Part 1 — CodeRabbit full closure

1. List every actionable comment from the LATEST CodeRabbit review on PR #3, including any re-review posted after your last push. Table: comment | file:line | status (fixed in <commit> / rebutted: reason / still open).
2. These two structural findings MUST be fixed, not rebutted:
   - a) Tool-event protocol keys open steps by name only. Overlapping same-name invocations can close the wrong step or throw. Add an invocation identifier to the protocol in docs/API.md and key open steps by it (or explicitly forbid overlapping outstanding invocations per runner), and make terminal-event handling safe when no matching open step exists.
   - b) Provider idle/drain must count direct runner calls (Depth.ask, workflow model steps) that have no persisted delivery. Track active runner calls by provider at the runner entrypoint and use that tracking for both the idle check and the release drain.
3. Fix every other still-valid comment. Rebut invalid ones with a one-line reason each. Never weaken tests, assertions or thresholds.
4. Re-request the CodeRabbit review. Repeat fix/rebut loops until: zero new actionable comments OR every thread is resolved (fixed or rebutted). Maximum 3 review loops; report loop count.
5. After each loop: full gates (format, name hygiene, full unit suite, offline contracts, web + desktop builds, functional browser set, targeted layouts). Hosted checks must be SUCCESS at the final head; link all runs. The windows-latest runtime.test.ts "runtime timeout" failure must be root-caused and fixed, not retried or given a longer timeout.

## Part 2 — OCR standing rule

1. Rerun the delegation-mode OCR only on files changed in this round. Append findings to the existing batch tables in artifacts/review-hardening/.
2. Fix new High/Critical findings in the same round. Report: files scanned | findings by severity | fixed in commit.
3. Keep the rule from round 14: every future round runs OCR on its changed files before delivery.

## Part 3 — Deviation note

Round 14 said stop after OCR Batch 1 and ask. You ran all 5 batches without asking. From now on: plan-file steps are followed literally; if you believe a deviation is necessary, write it to DECISIONS.md and wait for approval in the next round. For this round only, the completed batches are accepted as-is — do not rerun them.

## Part 4 — Final report (comment on PR #3)

- Final head SHA + hosted check links.
- The full CodeRabbit table (Part 1.1) with final statuses.
- OCR rerun summary (Part 2.2).
- One line: "merge-ready: yes/no" + why.
- Do NOT merge. Do not claim anything you did not run. No attribution trailers, no reference-product or builder names anywhere.

## Part 5 — Production bar (standing, every round)

1. Code production-grade: fully typed, no dead/stub/pass-through code, no TODOs, explicit error handling and recovery, no console-only failures.
2. OCR delegation-mode runs on every changed file before delivery. Fix all High/Critical before reporting. Report OCR status in the final table.
3. "Complete" means every surface real: no mock-only paths where a real implementation is feasible offline.

## Part 6 — How future rounds come

Feature rounds are plain-text behaviour descriptions: what the screen shows, what each button does, states and error paths. Build from the text with your own implementation. Do not copy any existing product's code, assets or pixel design. Same gates always: tests, builds, OCR, hosted checks; merge only on owner approval.
