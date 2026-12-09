# AD feature packs — R16 se R25 tak (clean-room behaviour specs, paste-ready)

> Numbering rule: R19, R20 and R21 IDs name the batch items in `PROGRESS.md` ("R19 + R20 + R21 batch") and `artifacts/r19-21/feature-list.json`. The "Plan PACK 4–6" headings below are older workspace, import and marketplace specs. They are not part of that batch and carry no R19–R21 ID.

## Kaise use kare (Deepu ke liye)

1. **Pehle R15 bhejo** (`round-15-prompt.md`) — PR #3 close-out. Jab builder "merge-ready: yes" de aur tum merge approval do, tab ye packs shuru.
2. Har round = **STANDING RULES block + ek PACK** copy-paste karke bhejo. Ek round me ek hi pack.
3. Har pack jaan-boojh ke lamba hai — builder poora implement kare, end-to-end real-UI testing + suite testing + OCR/review fixes usi round me kare.
4. Result aane par mujhe batana — main verify karunga aur agla pack tune karunga.

---

## STANDING RULES (har round me ye block sabse upar paste karo)

Follow every standing rule below, plus the standing rule in `plans/round-14-review-ocr.md` (OCR on changed files before delivery, High/Critical fixed, result in the final table).

1. **Review-first:** before writing any new code, re-read the OCR rules file and all open CodeRabbit threads on this PR, and design the implementation so it passes review on the first pass.
2. **CodeRabbit:** when a CodeRabbit review arrives, triage every actionable comment into a table (comment | file:line | fixed-in-commit / rebutted-reason), fix the valid ones, rebut invalid ones with one line, never weaken tests, assertions or thresholds.
3. **Production bar:** fully typed, no stubs, no TODOs, no pass-through dead code, explicit error handling and recovery on every new surface. A feature is complete only when every screen is real.
4. **Real UI verification:** use the real app, not only unit tests — click the journeys yourself, verify persistence, validation, error recovery; inspect representative screenshots; keep red-before/green-after regressions where you fix a bug.
5. **Same gates:** format, name hygiene, full unit suite, offline contracts, web + desktop builds, functional browser set, targeted layouts, hosted checks SUCCESS at the final head.
6. **Gap-check first:** before building, search the codebase for an existing partial implementation of this capability and extend it instead of duplicating. Record the check result in one line.
7. **No copying:** implement from this written spec with your own design and code. Do not copy any other product's code, assets or pixel design; do not reference any external product by name in code, commits or PR text.
8. **No merge** without explicit owner approval. Keep the PR draft until then.
9. If a spec point is ambiguous, choose the most standard interpretation, implement it fully, and record the assumption in DECISIONS.md.

---

## PACK 1 (R16) — Floating status pill (global overlay)

**Goal:** a compact floating pill that stays available over the whole app, giving one-glance status of the active agent and quick access back to the conversation.

**Spec:**

- Pill shows: active agent avatar (its face + color orb), a one-word status (idle / working / waiting / error), and an unread-event count badge.
- States: idle (gentle greeting animation on first show), working (subtle progress shimmer), awaiting-user-input (pulsing outline), error (red dot + count), notification count for finished tasks/new messages.
- Click expands into a small card: latest agent message preview, 2 quick actions (Open thread, Stop), then collapses.
- Draggable along screen edges with magnetic snap; collapsed position persists per user.
- New user-settings page "Status pill": show/hide globally, default position, expand-on-events toggle, badge toggle, size (compact / comfortable).
- The pill is rendered by the main app as a global overlay layer (works on every page, survives page navigation) and must not steal keyboard focus.
- Fully keyboard accessible and screen-reader labelled.

**Acceptance:** pill persists across reload with saved position; every state reachable and tested; settings toggles have red-before/green-after regressions; no layout shift of underlying pages.

**Deliverables:** code + unit tests + browser journeys for all 5 states + settings regressions + artifacts report + OCR table.

---

## PACK 2 (R17) — Workspaces (multi-server) + switcher

**Goal:** the app works against one local workspace by default and supports multiple workspaces (local or remote) with a switcher, exactly like switching accounts, with full data isolation.

**Spec:**

- Bottom-left avatar button opens the workspace menu:
  - "Workspaces" header; each workspace row: avatar, name, ✓ on the active one, chevron › submenu (Switch, Workspace settings, Rename, Remove…, Leave… for remote).
  - "Add remote workspace…" (dialog: label, URL, token; Connect button; spinner; invalid-URL and unreachable error states with Retry).
  - "New workspace on this computer" (name dialog; creates a second local workspace).
  - "New workspace on another computer" (explainer dialog with copyable join code / instructions).
  - "Workspace settings" (opens the settings of the active workspace).
  - "Workspace layout" › (submenu: choose which rail items are visible in this workspace; per-workspace persistence).
- Switching re-scopes the whole UI instantly: agents, threads, files, usage, settings all become workspace-scoped. Active workspace marked with ✓.
- All existing tables gain workspace scoping (migration: backfill everything into the default "Local" workspace).
- Remote offline behaviour: banner "Workspace unreachable — showing last synced data" + Retry; writes queue or are blocked with clear error (pick one, document it).

**Acceptance:** create second workspace → agents/threads isolated; switch back and forth with correct data; remove workspace with confirm dialog (double-confirm for non-empty); remote with bad URL shows the exact error path; every journey really clicked in the browser.

**Deliverables:** code + migration + isolation tests + browser journeys + artifacts + OCR table.

---

## PACK 3 (R18) — Workspace settings A: Identity, Providers, Storage (+ Agent defaults)

**Goal:** the workspace-settings shell with its first pages. This creates the 19-section settings layout that later packs fill in.

**Spec:**

- Settings entry from the workspace menu opens a dedicated settings window/page with left nav, sections (only these are live now; others listed but coming): General | Providers | Agent defaults | Storage | …
- **General:** workspace name (helper text: shown in invitations), logo upload with preview and reset, Save/Cancel with dirty-state guard (confirm on navigate-away), validation (length, file type/size).
- **Providers:** page listing AI provider backends this machine can run: rows with name, status (not installed / checking / ready / sign-in required / error), version, Install / Update / Refresh buttons; installing shows progress and a verify step (run `--version` equivalent); "Default provider" selector at top; after 3 failed starts the auto-retry stops and the row shows "stopped starting this provider automatically — use Refresh"; every state transition persists.
- **Agent defaults:** default model and effort level for new agents; effort chips Low / Medium / High with helper text; also surface the same model+effort selector inside the existing agent-create panel (extend it: a compact "Model" row showing chosen model and effort, opening a picker dialog).
- **Storage:** "See what this workspace keeps on disk, and free space" — usage breakdown by area (messages, files, caches), a "Free up space" action with a breakdown picker and confirm dialog, last-cleaned timestamp.

**Acceptance:** settings shell navigates; logo/name persist after reload; provider row goes through every state with a deterministic offline test harness; agent-create panel shows model+effort and saves; storage numbers correct against fixtures.

**Deliverables:** code + state-machine tests + browser journeys + artifacts + OCR table.

---

## Plan PACK 4 — Workspace settings B: Vault, Browser profiles, Sites, Memory, Personality, Permissions (not in the R19–R21 batch)

**Spec:**

- **Vault:** "Save logins, cards, contact info and API keys for the agents" — items grouped by type; create/edit/delete with masked values; reveal-once with re-auth? (no: simple confirm); per-agent access grants (which agents may use which item, granted/revoked timestamps); encrypted at rest; read-audit log (agent, item, time).
- **Browser profiles:** named profiles with isolated cookies/storage; create, rename, delete (confirm); assign a profile to an agent in agent settings; "clear this profile" action.
- **Sites:** "Static sites that agents published" — list (name, URL, last updated, size), Open, Copy link, Delete (confirm); empty state when none.
- **Memory:** what agents remember across chats — searchable list of memory entries (text, source thread, agent, updated), edit/delete, add manually, toggle memory on/off per agent.
- **Personality:** workspace-wide tone and standing instructions textarea with save; agents inherit unless overridden.
- **Agents (permissions):** "what agents can do when you are not supervising" — grouped toggles (run tools, spend budget, publish sites, send messages on schedules…), each persists, group-level master toggle.

**Acceptance:** every page real CRUD with fixtures; vault encryption verified by a test that reads raw storage; grants enforced in the existing tool-execution path where feasible (document scope).

**Deliverables:** code + tests + journeys + artifacts + OCR table.

---

## Plan PACK 5 — Import, Transfer, People & Members, Remote desktop, Experimental (not in the R19–R21 batch)

**Spec:**

- **Import:** "Move your agents from <foreign assistant A> or <foreign assistant B> to this workspace." Flow: detect local profiles of supported foreign formats → "Reading the profiles…" progress state → per-profile checklist (agents, chats, files counts) → Import selected → results summary (imported / skipped / failed per item, retry for failed). Empty state: "No <A> profiles on this computer." Importers implemented against documented on-disk formats, fully offline.
- **Transfer:** export this workspace to a single bundle file (schema-versioned manifest) and import it on another machine; progress, checksum verify, conflict policy (skip/duplicate), round-trip test exported→imported→verify counts.
- **People & Members:** People = directory of contacts agents interacted with (name, seen-in, last contact); Members = invited humans (invite by email → token link, roles owner/admin/member, revoke, pending state).
- **Remote desktop:** settings page "Configure or connect to this workspace's desktop" — status (not configured / configured / connected), configure dialog (host/display), Connect button, disconnect, help text; connection via existing desktop-control layer.
- **Experimental:** list of feature toggles with short descriptions; enabling persists per workspace; disabling resets; each toggle only gates code that exists.

**Acceptance:** import round-trip with fixture profiles; transfer round-trip with checksum failure test; member invite token lifecycle; toggles persist and actually gate.

**Deliverables:** code + tests + journeys + artifacts + OCR table.

---

## Plan PACK 6 — Marketplace: Apps / Agents / Skills (not in the R19–R21 batch)

**Spec:**

- Marketplace page with tabs **Apps | Agents | Skills**; tagline "Connect the tools and services that your agents work with"; "Add custom" button.
- **Apps:** category chips with counts (e.g., Productivity 84, Communication, Developer tools…); Connect cards (icon, name, one-liner, Connect button). Connect opens a config dialog (API key / webhook URL fields, offline-friendly), card flips to Connected state with Disconnect; installed apps appear in the agent tool picker.
- **Agents:** installable agent templates — Install creates a pre-filled agent (face, color, description, starter tools); card shows "Installed ✓".
- **Skills:** capability packs attachable to agents (per-agent toggle in agent settings); installed skills listed with Remove.
- All catalog data stored locally (bundled JSON catalog, versioned); "Add custom" dialog (name, type, endpoint/command) with validation; uninstall flows everywhere.
- Category page "See all" grid with search + filter; every card reachable by keyboard.

**Acceptance:** connect → agent uses the app tool in a real chat (offline mock service); install agent-template creates a working agent; skill toggle changes agent behaviour; catalog versioning tested.

**Deliverables:** code + catalog fixture tests + journeys + artifacts + OCR table.

---

## PACK 7 (R22) — Schedule (calendar + routines)

**Spec:**

- **Schedule page:** month calendar grid (timezone shown, default UTC, user-toggleable), navigation (prev/next/today), day view list under the grid.
- Scheduled runs render as cards: time, title, one-line preview (e.g., "3 meetings, one clash at 2"), status (done / running / missed / upcoming).
- Create scheduled task: pick agent, what to do (prompt), when (specific time, or natural phrases like "every weekday 7:00 AM"), duration; edit/delete with confirm; conflicts on the same slot highlighted.
- **Routines:** recurring templates (daily/weekly/custom cron) listed separately; pause/resume; "Set it once. Your agents keep their own schedule." as the empty-state tagline.
- A run posts into the agent's thread as a normal conversation turn, bumps the pill badge (Pack 1) and the notifications feed (Pack 10); missed-run policy: retry once, then mark missed with a visible note.

**Acceptance:** scheduler actually fires (fake clock harness) end-to-end: schedule → run → thread message → pill badge; DST/timezone edge tests; conflict highlight; pause works.

**Deliverables:** code + fake-clock tests + journeys + artifacts + OCR table.

---

## PACK 8 (R23) — Usage gauges + Dashboard

**Spec:**

- **Usage page:** two prominent gauges (activity %, budget %) with legend; total cost line; range presets 7 / 30 / 90 days; per-agent breakdown table (agent, runs, tool calls, cost, trend arrow); "About these estimates" explainer dialog; footer "Collection started <date> · Updated <time>"; empty state "No usage recorded in this range."
- **Dashboard page:** widget grid; widget types: chart, number (big stat), note. Agents can add widgets programmatically (a tool action: add_chart/add_number/add_note) and users can add manually; resize (small/wide), remove, reorder; persists per workspace; empty state "Ask an agent to add a chart, a number or a note to the Dashboard."
- Live demo seeds: on first open, offer sample widgets (never fake data without a "sample" watermark).

**Acceptance:** tool-created widget appears live in an open dashboard; gauges compute from real recorded usage (fixture runs); range switching correct; reorder persists.

**Deliverables:** code + tests + journeys + artifacts + OCR table.

---

## PACK 9 (R24) — Library + attachments pipeline

**Spec:**

- **Library page:** sidebar (All files / Recent / folders with counts) + main list (name, size, kind, updated, source: uploaded-by-you / made-by-agent <name>); search; sort.
- Upload: native file-picker button and drag-drop; progress; duplicate-name policy (rename/replace dialog).
- Files agents create (reports, exports, sites assets) land in Library automatically with source attribution.
- Row actions: preview (images/text/PDF), Download, Rename, Move to folder, Delete (confirm). Folder CRUD with confirm on non-empty delete.
- Chat attachments: attach button in thread composer → upload → message shows file chip; agents read attached files through a file-read tool; failed upload shows retryable error chip.

**Acceptance:** upload→attach→agent-reads-file→agent-creates-file→file-in-Library full journey really clicked; preview works for 3 kinds; folder move persists; empty states everywhere.

**Deliverables:** code + tests + journeys + artifacts + OCR table.

---

## PACK 10 (R25) — Polish pack

**Spec:**

- **Notifications center:** feed of events (task done, schedule missed, member joined, error); per-surface toggles (in-app, pill badge, sound) on the existing Notifications settings page; mark read/all read.
- **Keyboard shortcuts page:** every shortcut listed, editable where feasible, conflicts flagged, reset-to-default.
- **Agent dock:** pinned favourite agents strip for one-click thread open; pin/unpin from agent card menu; persists.
- **Voice page:** wire the existing Voice settings tab to real controls (output on/off, speed) that actually affect agent audio where implemented.
- **i18n sweep:** all new surfaces (Packs 1–9) fully translated in the existing 8-language catalog; Arabic RTL layout verified on at least: settings shell, pill card, schedule, marketplace.
- **A11y pass:** focus order, target sizes ≥ standard, aria-labels on all icon-only controls (rail pattern), dialog focus traps.

**Acceptance:** translation keys complete (script check), RTL screenshots verified, shortcut-conflict test, dock persistence.

**Deliverables:** code + tests + journeys + artifacts + OCR table.

---

## Order & dependency notes (Deepu ke liye, bhejne se pehle padh lo)

- PACK 2 (workspaces) se pehle PACK 1 safe hai (pill independent). PACK 3 settings-shell PACK 4/5 ka base hai — order mat badalna.
- PACK 7 pill-badge aur notifications ka use karta hai — 1 ke baad hi.
- Har pack ke baad builder ka final table ye columns rakhe: area | PASS/FAIL/STUB | how to run it | OCR result.
- Merge policy: har pack ka kaam PR #3 par hi (ya builder ki current draft PR par) stack hoga; merge sirf tumhare "merge kar do" par, R15 close-out ke baad se.
