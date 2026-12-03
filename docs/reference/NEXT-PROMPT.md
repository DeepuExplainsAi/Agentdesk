Round 4 (LONG RUN): work autonomously for as long as you can. Same rules as before. Stay on the current branch and the open PR; do not merge, no new PR.

NEVER STOP AT A CHECKPOINT. After each commit, immediately start the next item. Do not write "stop at this checkpoint". Do not ask me anything. Stop only when every item in the DONE list is true, or you are truly blocked (then say exactly what blocks you). If context runs low, update PROGRESS.md with a "Resume here" list and keep going.

SETUP: git fetch origin docs-reference:refs/remotes/origin/docs-reference && git checkout origin/docs-reference -- docs/reference

A. OVERLAP / LAYOUT BUG HUNT (do this first, I saw text sitting on top of text)
1. Write scripts/layout-audit.ts (Playwright). For EVERY screen/state you can reach (all rail pages, all settings tabs, every dialog, menu, popover, agent editor, onboarding, browser pane, empty and populated states) at 3 sizes: 1440x900, 1024x768, 390x844.
2. Per screen automatically detect: text elements whose bounding boxes intersect other text; text clipped or overflowing its parent (scrollWidth > clientWidth with overflow hidden); elements outside the viewport; buttons smaller than 24px; z-index overlays covering content; horizontal page scroll. Fail the run if any is found.
3. Also take a screenshot of every screen and LOOK at each one yourself. Fix everything: ellipsis for long text, min-widths, wrapping, correct z-index. Re-run until zero findings. Make it part of npm run check (fast subset) and the E2E suite. Write results to docs/LAYOUT-AUDIT.md.

B. VISUAL PARITY (big batch, all of it)
Take every row below 80% in PROGRESS.md and docs/PARITY.md (billing, invite friends, server team/roles/pricing, browser terminal, every local settings tab, CRM, email, credits, onboarding states, workflows, schedule, usage, library, marketplace, threads, channels, agent-to-agent). Open the full-size screens (docs/reference/full/ui-tour and full/real-run), match layout, spacing, hierarchy, labels, empty states, hover/active states. Backend-only content stays "Coming soon" but the screen must look like the reference. Then compare the 10 main screens again (chat, sidebar, new agent, agent settings, skills, model picker, settings general, providers, composer menu, browser pane). Recapture, update docs/PARITY.md, commit per area.

C. BEHAVIOUR
Everything clickable must do something real or show an honest Coming soon. Write an E2E that clicks EVERY button and menu item in the app once and fails on dead clicks, console errors or failed requests. Fix all failures.

D. SECURITY SELF-REVIEW
docs/SECURITY-REVIEW.md: SQL injection, path traversal (attachments, skills, workspace folders), shell/subprocess execution, SSRF in custom provider URLs, secret leaks (logs, exports, API, errors), CSRF/origin checks, idempotency, rate limits, XSS from model output. Fix every high and medium finding with a test. List what you could not verify.

E. KEYS
OPENROUTER_API_KEY only in ignored .env. The OpenRouter path was verified outside your sandbox (real reply received); do not change it.

DONE LIST (stop only when all true): zero layout-audit findings at 3 sizes; no row under 70% except pure Coming-soon shells that match the reference; click-everything E2E passes; SECURITY-REVIEW.md written and findings fixed; npm run check and all E2E pass; PROGRESS.md and docs/PARITY.md updated honestly.
