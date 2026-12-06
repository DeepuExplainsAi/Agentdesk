# Round 16 — behaviour map of the reference workspace app (text only, clean-room)

Source: three owner screen recordings (about 26 min, 8 min, 32 s) of a running reference app. Everything below is behaviour only: what is on screen, what a click opens, how agents coordinate. Build it with your own design, code, names, logo and avatars. Do not copy code, assets or pixel design. Do not name the reference product anywhere (code, commits, PR text, docs). Keep the current AgentDesk look and tokens; this file defines features, not styling.

Videos (private, not in the repo, never commit them): cloud folder `AgentDesk-refs/` — `ref-video-1-full-walkthrough.mp4`, `ref-video-2-agents-browser-skills.mp4`, `ref-video-3-side-panel-menu.mp4`, plus `keyframes/ref*-sheet-NN.jpg` (contact sheets with timestamps). If you can open them, watch them fully; if not, use this text.

## Round 16 task (analysis first, then build)

1. **Gap matrix (no code yet):** for every row of sections A–N below write: feature | exists in AgentDesk (file/route) | gap | planned work. Save as `artifacts/round16/gap-matrix.md`. Reuse and extend existing code; never duplicate.
2. **Order of building:** A (needs-you cards) → B (delegation + replies) → C (agent browser, takeover, teach-to-skill) → D (right panel) → E (agent settings panel) → F (workflows canvas) → G (usage) → H (library/dashboard) → I (marketplace) → J (provider pages) → K (user settings) → L (workspace settings) → M (agent dock) → N (import/mobile/extension promos). Packs R16–R25 in `feature-specs-ad.md` overlap this; do the gap check, build each capability once.
3. Do not stop between sections. Finish every section end to end (real UI, persistence, validation, error recovery), run gates and OCR on changed files, then deliver one final table: area | PASS/FAIL/STUB | how to run | OCR result. Merge only on owner approval.

## A. Agent asks the user ("needs you")

- Sidebar has filters All / Unread / Needs you (count badge). An agent that asks a question gets a badge on its row.
- Conversation shows a card "<Agent> needs you": the question, 3–4 lettered options (A–D) each with a one-line hint, a free-text "Something else" row, Skip and Done buttons, hint "Press 1 on an empty message to answer with keys". Picking an option sends it as the user's reply. Header tab strip shows an extra "Questions" tab.
- New agents ask one intro question on creation. Agents wait for the answer; the thread shows "Waiting for your answer · <elapsed>".

## B. Agent-to-agent delegation

- An agent has tools: list agents, send message to agent. Sending shows a line "Messaged N agents" and a card "Waiting for replies n/N" listing each peer with Working / Replied and its last line.
- Replies come back as a visible "Update from <peer>" block with the peer's face. Both threads record the exchange. Chain works (lead → writer → reviewer → lead) and the lead then posts a combined answer with a bullet breakdown.
- A lead can also create a routine on request ("every weekday 9 AM ask Writer for…"): it answers with what was set up (routine id, schedule, timezone) and runs it once now.

## C. Agent browser, takeover, teach-to-skill

- Agent browser opens as a pane/overlay with tab strip, address bar, "Back to chat" button, a status banner "<Agent> records your steps" during teaching and a take-over indicator. Thread shows "<Agent> opened 2 pages in the browser" with Open pages / Hide.
- Human check (captcha-like page): agent stops, user takes control, solves it, hands back.
- Teach mode: user performs steps in the browser; a recording attachment appears in chat; user says "learn this as a skill"; agent summarizes what it learned, saves a skill ("Skill saved"), and can replay it on request with different input (e.g. same search, new keywords). Results come back with links.
- Mini browser thumbnail of the agent's current page can sit in the side panel.

## D. Conversation side panel

- A "..."/panel button opens a menu: Open Browser, Open Files, Open Threads, Open Terminal, Open Agent settings. Each opens a docked panel on the right with its own header; "Big picture" overview and "Ask about this chat" (side question without polluting the thread) also live there. Terminal panel shows the agent's shell output.

## E. Agent settings panel

Title, one-line description, long instructions, model picker row, Backup models (ordered failover), chat colour, voice conversation toggle, spoken replies toggle, then collapsible lists with counts: Instructions, Memories, Skills (opens a Skills dialog: All/Local/Enabled tabs, per-skill toggle, Create skill), Files, Tables, Routines. Model picker: provider icon column, search, models grouped by company, "free" tags, Effort selector (Low/Medium/High).

## F. Workflows canvas

- "All workflows" list; Start-from-template grid: Morning brief, Answer new issues, Weekly report, Price watch, Post with a picture, Blank canvas.
- Canvas nodes: Trigger (Schedule: daily / every day / at 8 AM; also manual), Agent (prompt text, agent chip, model chip, Run step button, result area with Stop while running, queued indicator), Output (Notification with title and body "from input when empty"). Typed ports and connectors, node toolbar (duplicate, copy, lock, delete), bottom toolbar (select, hand, pen, colour, shape, note, search, Add node), zoom %, fit view.
- Header: workflow name tab, Paused/Active toggle, Run workflow, "Run now" on the trigger. Autosave.

## G. Usage

Header filters: All agents, metric (Cost / Tokens), range (30 days), refresh. Daily cost chart with "No cost estimate" state, per-provider rows, Totals (tokens without cache, cache hit rate, processed tokens, cached input, uncached input, cache creation, output, user messages, completed assistant messages), Breakdown tabs Model | Agent | Day | Skill with columns cost, share, tokens, cache hit rate. "About these estimates" explainer. Footer "Collection started … · Updated …".

## H. Library and Dashboard

Library: sidebar All files / Recent / Not in a folder / per-agent folders; view toggles; search; empty state "No files yet — files you attach and files agents make show here". Dashboard: empty state "Ask an agent to add a chart, a number or a note to the Dashboard."

## I. Marketplace

Left tabs Apps | Agents | Skills; Apps: search, "Add custom", categories with counts (Productivity, Documents, Design, Research, …) each with See all, rows of cards with Connect. Agents tab: ready-made agents (e.g. chief of staff) with Add. Skills tab: categories (Design, Research, Data & analytics, Automation, …) with cards and Add.

## J. Provider pages

Providers list: Default provider selector, Connected (installed ones), Other providers (Not downloaded), Search providers, custom provider and local detection (scan again, ACP registry search, custom agents, other model-server addresses, extra agent folders). Detail page per provider: status chip, Sign-in block (Download / Connect / Log in with code / Reconnect / Restart), API key, Runtime version + Check for updates, Environment variables, models list with per-model toggles and search, "Default for new agents", Use toggle, Delete. Login-with-code dialog: QR code, steps, code field, Continue, expiry note.

## K. User settings (per person, per computer)

General (send shortcut, sort chats, show agent steps, compact message actions, external links, analytics), Appearance (theme, logo colour, chat colour, bubbles, backdrop, language, interface size/font, code font, motion), Notifications (what you hear about, updates, exceptions, between devices), Voice, Keyboard; Account: Profile (activity heatmap, insights, model usage bar, email, sessions with Disconnect), Billing, Invite friends (link + copy), Mobile connect; This computer: App behavior, Dynamic island, Agent dock, Computer use, Updates (version, channel, restart, auto-download).

## L. Workspace settings

General, Providers, Personality (response style), Agent defaults (timezone, threads at same time, parallel threads, credits, local scripts, new chats, plan before long tasks, steering, git commit credit), Memory, Vault (Saved items by type, New item), Browser profiles (profiles, proxy, assign), Routines (calendar feed URL), Sites, Members, Permissions, Audit log (filter + search), Storage (usage bar by area, per-agent usage, largest chats, clean up logs), Remote desktop, Import (three sources: another assistant app, another export format, another computer via live transfer), Transfer, Experimental.

## M. Agent dock

Always-on floating strip of agents (separate from the main window). Settings: show dock, position, display, screen edge, size slider, hide when not in use, show strip at edge, show finished work, show agents with new messages, per-agent toggles. Dynamic island sibling setting.

## N. Promos and extras

Sidebar promo card "Your agents, in your pocket" (iPhone/Android buttons) and "Add to Chrome"; update chip; mobile connect.

## Standing rules (unchanged)

Follow `plans/round-14-review-ocr.md` and the standing rules in the owner's pack (review-first, CodeRabbit triage, production bar, real UI verification, same gates, gap-check first, no copying, no merge without approval, DECISIONS.md for assumptions).
