Round 9 (LONG RUN: same behaviour inside every control, leftovers, new look, clean names). Work autonomously for as long as you can. Same rules as before: original code only, no third-party product code/assets copied, no reference images in the app, no key in repo, `.env` ignored, design values only in the token file. Stay on the current branch and the open PR; do not merge, no new PR. No "Co-authored-by" trailers in any commit.

NEVER STOP AT A CHECKPOINT. After each commit, start the next item. Do not ask me anything. Stop only when the DONE list is true or you are truly blocked (say exactly what blocks you). If context runs low, write a "Resume here" list in PROGRESS.md and keep going.

SETUP: git fetch origin docs-reference:refs/remotes/origin/docs-reference && git checkout origin/docs-reference -- docs/reference

Plan first: plans/round-9.md, every item with an acceptance test. Report the Coming-soon count (all recursive matches, catalogs included) before and after. Moving a string elsewhere is not completion.

A. NAME HYGIENE (do this first, one commit)
1. No file in the repo, no new commit message, no PR text, no report may contain the name of the building tool/agent/vendor, the product being studied, or its company. Replace such words in PROGRESS.md, docs/QA.md, docs/RUNBOOK.md, docs/SECURITY-REVIEW.md, plans/*.md and anywhere else with neutral wording ("builder", "reference", or nothing). Add a test that greps tracked files (except docs/reference, which I remove later) for a forbidden-word list kept in `scripts/forbidden-words.txt` and fails on a match. Put these words in the list: arena, openbot, nightly-labs, plus the names of the provider vendors only where they appear as a claim about copied code. Commit messages from now on: plain sentences, no tool names.
2. Author name on commits stays the repo owner's configured identity. Do not add any trailer.

B. SAME INNER MECHANISM FOR EVERY CONTROL (the most important part)
Goal: when a user clicks, types, drags or presses a key, the same chain of work must happen inside as in the product being cloned: same state change, same stored record, same request, same side effect, same order. Only the code differs.
1. Extend the click-everything crawler so that for every enabled control it records the observable effect: UI state diff, server request made, database rows changed, files written, event emitted. Write `docs/MECHANISM.md` generated from it: control | what it did inside | test id. Any control whose click changes nothing and is not marked disabled-with-reason is a FAIL and must be fixed or disabled with a concrete reason.
2. For each flow below, write a test that asserts the inner steps in order (not just the final text on screen). Fix whatever is shallow:
 a. Send message: optimistic entry, idempotent client id, enqueue in the database, busy agent -> steer into the running turn (fall back to queue on failure), drain by lane, streamed text saved to the database BEFORE the screen event, reload shows the same, stop interrupts the turn, edited queue item is held while editing.
 b. Agent-to-agent: list teammates, send to teammate, delivery lands in the teammate's queue, reply returns into the sender's chat as an "update from" item, policy blocks forbidden pairs, no ack loops, delegate before refusing out-of-profile work.
 c. Channel: `@everyone`, `@Name`, reply-to-task, single-member and explicit recipient route WITHOUT calling a model; everything else asks the lead in a separate tool-less call; assignment caps per request and per channel; channel agent tools; history budgets and compaction notice.
 d. Browser: each agent has its own profile and tabs (shared / only-this-agent / named profile), page snapshot returns element refs, click/type use the ref and re-check owner, takeover, focus and stale ref before acting, takeover blocks every agent tool including close, "I'm done" hands back, idle tabs freeze/unload, deleting an agent closes its tabs and clears its private session.
 e. Secrets: saved login filled by the host so the agent never sees the value, secure input card when none saved, capture protection while filling, field cleared and page scanned after submit, no retry of secrets, takeover for captcha/passkey, vault tools never return secrets.
 f. Workflows: save 400 ms after last edit, one save at a time, revision conflict reloads, typed ports and the three connection refusal messages, loop badges, run = copy of graph, pass loop re-runs only nodes with fresher inputs, reuse of still-valid earlier answers, condition yes/no with skipped branch, approval pauses and resumes, stop, retry of failed steps only, version kinds auto/restore/run and a cap of 50, webhook trigger with signature, timestamp window, duplicate delivery id and body cap.
 g. Routines: once/hourly/daily/weekly/monthly/yearly/cron, due list re-read before run (pause/delete not missed), quiet runs, timezone.
 h. Memories and skills: always-used vs used-when-relevant, learned vs added, undo on delete; skill install copies into both skill folders with a lock file, disable moves to a disabled folder, confined agents cannot write skill folders.
 i. Providers: add provider, key encrypted and never returned to the screen, model list, per-agent provider/model/effort, "after this turn" badge, backup model failover, usage windows and rings.
 j. Roles: owner/admin/member + per-agent access none/view/chat/manage enforced on the SERVER for every route, 404 for none, audit entries.
3. Anything that cannot be done on the web (real mic, real desktop control, real third-party accounts) stays disabled with a concrete reason and a row in GAPS.md.

C. LEFTOVERS FROM GAPS.md
Take every row in GAPS.md that is possible without a real external account or a real PC and make it real with a fixture test: native CLI flag/model/history/resume mappings for each adapter, messaging media in/out, replay protection and outbox with retry, autonomous extension reads under per-site grant, installed-app updater integration and rollback, remaining translation gaps (all four catalogs complete, no English fallbacks in visible UI), the remaining placeholder strings. Billing, hosted-server purchase and credits stay disabled on purpose with a clear message. Rows that truly need an account or a PC stay, with the exact blocker and a manual check list in docs/MANUAL-CHECKS.md (what the owner must click, expected result).

D. NEW LOOK (design values only, nothing in components changes except through tokens and the avatar/logo modules)
1. Original palette: a new dark and a new light theme with a different hue family from the current one, and a different accent system. Both pass contrast tests.
2. New typeface pair (licensed, bundled locally), new type scale, new radius/spacing/density scale, new elevation and border treatment.
3. New original logo mark and wordmark (SVG), favicon, app icons, PWA icons, desktop icons.
4. New avatar generator: different shapes, faces and textures than now, deterministic from id, with the same editor controls (style, shape, eyes, color, random, reset). No existing avatar code reused.
5. New icon treatment (stroke weight, size, filled active state) through one icon wrapper.
6. Layout variations that do not change behaviour: rail width and label style, sidebar card style, composer shape, message bubble style presets, empty-state illustrations (original), onboarding screens redrawn.
7. Keep every audit clean: layout audit at the three sizes, click crawl, accessibility, contrast. The restyle must be one token swap plus the logo/avatar/icon modules; show that with a test that flips between the old and new token set and passes both.
8. Update docs/THEMING.md. Do not copy colors or shapes from the reference images; do not mention the reference in the UI.

E. QUALITY
1. All new states in the layout audit (3 sizes), click crawl, accessibility audit: zero findings.
2. Update SECURITY-REVIEW.md, QA.md, PARITY.md, GAPS.md, MECHANISM.md, MANUAL-CHECKS.md, THEMING.md, PROGRESS.md with real numbers; write "claimed" where a check was not run.
3. CI workflows (desktop, container, extension) green on the final head; report run links.
4. npm audit zero, no key anywhere, `.env` ignored, forbidden-word test green.

DONE LIST: A done; B tests exist for every flow a-j and MECHANISM.md has no unexplained no-op control; C done or each row has a concrete blocker; D done with the flip test; `npm run check` passes; full E2E passes; npm audit zero; CI green with links; Coming-soon count before/after; final commit pushed.
