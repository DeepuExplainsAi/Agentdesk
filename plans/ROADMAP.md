# AgentDesk roadmap — read this first in every session

Order of work. Do the first unfinished step. When a step is done, post the final table on the PR and wait for the owner to say merge / next. Never start the next step on your own after a merge-needed stop, and never merge yourself.

1. **R15** — `plans/round-15.md`: make PR #3 merge-ready (CodeRabbit closure, windows runtime test root cause, OCR on changed files).
2. **R16** — `plans/round-16-feature-map.md`: gap matrix, then build sections A–N (behaviour map from the owner's reference recordings).
3. **R17–R25** — `plans/feature-packs-r16-r25.md`: PACK 1–10 (pack numbers there are labelled R16–R25; they follow R16 here). Gap-check each pack against what step 2 already built; build each capability once; skip what exists, extend what is partial. One pack per round, in the listed order (settings shell before vault/import, pill/dock before schedule).

Every round, always:

- Follow `plans/round-14-review-ocr.md` (OCR on changed files before delivery, High/Critical fixed, result in the final table) and the STANDING RULES block at the top of `plans/feature-packs-r16-r25.md`.
- Final table columns: area | PASS/FAIL/STUB | how to run it | OCR result.
- Clean-room: your own design and code; no reference product name, no copied assets or code, in files, commits or PR text. Keep the current AgentDesk look.
- Do not stop mid-round: finish end to end, green hosted checks on the final head, then report.

## Self-fixing rule (overrides any "stop and ask" about review or audit findings)

- Run OCR (delegation mode) on every changed file, and read every CodeRabbit comment on the PR. Fix every valid High, Critical and Medium finding yourself in the same round, without asking. Add a regression test for each real bug.
- After each fix rerun the gates, then rerun OCR on the files you touched. Repeat until OCR shows no High/Critical and CodeRabbit has no open valid comment (max 3 loops, report the loop count).
- Rebut an invalid finding with a one-line reason. Never weaken tests, assertions or thresholds. Never raise a timeout to hide a failure; find the root cause.
- Ask the owner only for: merging, deleting branches, history rewrites, anything touching secrets, or a real conflict between two plan files.

## Honest unfinished work (how the app grows)

- A feature that is not built yet shows as an honest "Coming soon" item (visible, disabled or toast) with a row in `GAPS.md`: where | element | planned round. Never fake behaviour, never fake data, never mark it REAL. When a round builds it, replace the placeholder with the real thing, remove the GAPS row and update FEATURE-MATRIX. Fill the app in step by step this way.
- A feature you did build must be fully real (no half-working buttons). "No stubs" in the quality bar applies to built features; unbuilt ones use the honest placeholder above.

## Reference material and the end goal

- The final product must be completely the owner's own: own name, own look, own content. No reference-product screenshots, recordings or notes remain once the product is feature-complete.
- Until the owner says feature-complete, change nothing about the existing reference material and DELETE NOTHING (files, branches, history, artifacts, docs). Ask the owner and wait for an explicit yes before any deletion.
- Reference recordings are not stored in the repo. Keep them in your own sandbox outside the repo, watch them there, never commit them.
- When the owner declares feature-complete, prepare a cleanup plan (list of every reference file, branch and history item) and wait for approval before executing it.
