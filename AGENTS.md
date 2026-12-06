# AgentDesk — read this before every task or round

1. Read `plans/ROADMAP.md` first, every session, even if you read it before. It sets the order of work and the rules that win over everything else. Do the first unfinished step. Owner messages may be one line ("next"); the rest of the instructions live in `plans/`.
2. Then read the plan file for that step, `plans/round-14-review-ocr.md` (OCR + review standing rule) and the STANDING RULES block at the top of `plans/feature-packs-r16-r25.md`.

## Quality bar (every round, no exceptions)
- Real production software: every screen, button, state and error path real, typed, persisted, recoverable. No stubs, no TODOs, no mock-only paths where an offline real one is feasible, no dead code.
- Build from behaviour descriptions with your own design and code. The app should feel like a finished, professional multi-agent workspace: agents are persistent teammates that coordinate (ask the user, message each other, work in a browser, learn skills, run on schedules and workflows).
- Test like a user: click every journey in the real app, check persistence after reload, validation, failure and recovery, three viewport widths, keyboard use. Add a regression test for every bug (red before, green after). Run the full gates: format, name hygiene, full unit suite, offline contracts, web and desktop builds, browser journeys, layouts, then hosted checks green on the exact final head.
- Run OCR (delegation mode) on every changed file and read every CodeRabbit comment. Fix every valid High/Critical/Medium finding yourself, rerun gates and OCR, repeat until clean. Do not weaken tests or raise timeouts to hide a failure; find the root cause.
- Do not stop mid-round. Finish end to end, then post one final table: area | PASS/FAIL/STUB | how to run it | OCR result. Never claim what you did not run.

## Hard rules
- Same branch and PR as the current round unless the plan says otherwise. No merge, no branch deletion, no history rewrite without the owner's explicit word.
- Never print, log or commit secrets. No provider network calls from the sandbox unless a plan allows it. No live-PASS claims without evidence.
- Clean-room: no copied code, assets or pixel design from any other product; do not name any reference product or builder tool in files, commits or PR text. No attribution trailers. Author is DeepuExplainsAi.
- Unbuilt features are honest "Coming soon" placeholders with a GAPS.md row (see ROADMAP); built features are fully real. Delete nothing (files, branches, history, reference material) without the owner's explicit yes; reference cleanup happens only after the owner declares feature-complete. The final product is entirely the owner's own.
- Reference recordings, if the owner links them, are for understanding behaviour only. Download them outside the repo, never commit them.
