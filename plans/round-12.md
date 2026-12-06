# Round 12 — live provider run

Context: PR #1 is merged into main and the old working branch is deleted. Create a new branch from main (`round-12`) and open one new PR at the end. Work autonomously, decide yourself, note choices in DECISIONS.md, never ask questions. No tool/vendor names in commits, files or PR text. Commit messages: plain sentences, no co-author trailers.

Key: the owner puts an OpenRouter test key in the local `.env` as `OPENROUTER_API_KEY` (free account, no billing). Use ONLY models whose id ends with `:free`. Never print, log, commit or write the key anywhere (reports, screenshots, artifacts). If a free model is rate limited, wait and retry or switch to another `:free` model. If the key is missing, stop that part and write one GAPS.md row.

Do, with real model replies (not the demo provider), and report PASS / FAIL / STUB with command output as evidence. Fix FAILs.

1. Basics: create agent, send message, streamed reply, queue a 2nd message while busy, steer, stop. Restart: history is still there.
2. Agent-to-agent: A sends a task to B, B replies to A, thread visible in both, communication policy enforced.
3. One agent distributes work to 2 others and returns one combined answer (3 agents, real task).
4. Routine: every-minute test routine fires on time, result appears in chat.
5. Memory: write one, a new chat remembers it. Skill: install one, agent uses it.
6. Workflow: trigger -> agent -> condition runs end to end, with a human-approval gate that pauses and resumes.
7. Pre-built agents: install chief-of-staff and dr-eggbot, run each once, show the result.
8. Security: scan the repo, history, artifacts and logs for the key; confirm `.env` is untracked.

Finish: update docs/STATUS.md, PROGRESS.md, GAPS.md, docs/FEATURE-MATRIX.md (rows that now have live evidence). Push the branch, open the PR, give one final table: area | PASS/FAIL/STUB | how to run it myself.
