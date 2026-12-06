# Round 14 — CodeRabbit fixes + OCR audit (this file wins on conflict with other round-14 notes)

Stay on your current session branch and PR #3. No new branch, no new PR, no merge.
If this file is not in your checkout, run `git fetch origin main` and read it via `git show origin/main:plans/round-14-review-ocr.md`.

## Part 1 — Fix CodeRabbit review

1. Read every CodeRabbit comment on PR #3 (inline comments, review summaries, issue comments).
2. Write a table: comment | file:line | valid / invalid / already fixed | action.
3. Fix only the valid ones. For invalid ones write a one-line reason. Never weaken tests, assertions or thresholds.
4. Run the usual gates: format, name hygiene, `npm test`, web + desktop builds, focused browser tests for touched UI.

## Part 2 — OCR audit (Alibaba Open Code Review, delegation mode, no API key)

1. `npm install -g @alibaba-group/open-code-review`. If the install fails, report the exact error and skip Part 2. Do not fake OCR output.
2. `ocr delegate preview --format json --from main --to HEAD` to list files under review.
3. Split the repo into 4–5 batches by module (server, shared, src UI, scripts/tests, desktop/extension). Never read everything at once.
4. Per batch: `ocr delegate rule --format json <file-paths>`, then read those files and diffs yourself against the OCR rules.
5. Look for:
   - cross-round conflicts (later rounds weakening or breaking earlier logic)
   - memory leaks, race conditions, unhandled promise/async errors in TypeScript/Node
   - security issues, hardcoded or leaked secrets
   - dead or duplicate code across rounds
   - broken TypeScript connections (types, imports, API shapes)
6. Do Batch 1 only. Report High and Critical only: file | line | exact reason | proposed fix. Then STOP and ask before Batch 2.
7. Do not change code for Part 2 findings until the owner approves. Part 1 fixes are allowed now.

## Standing rule for every future round

Before delivery run OCR (delegation mode) on the files you changed. Fix High/Critical findings. Put the OCR result in the final table: area | PASS/FAIL/STUB | how to run it.

## Unchanged rules

Never print or commit secrets. No provider network calls from the sandbox. No live PASS claim without evidence. No attribution trailers. The reference product name and builder name must not appear in new files, commits or PR text.
