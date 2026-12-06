# Round 13 — pending hygiene + UI parity fixes

Create a new branch from main (`round-13`), one new PR at the end. Work autonomously, decide yourself, DECISIONS.md for choices, no checkpoints, never stop at a checkpoint. If paused, continue when I type "continue".

Note: live provider verification (round-12) is owner-PC work now — do not re-attempt provider network calls; the verify:live runner is already built.

## Part A (release hygiene — do first)

1. `git rm -r docs/reference` (all reference images and guide files). They were build-time visual references; the public repo must not ship them.
2. Update every doc linking to docs/reference (STATUS.md, RELEASE-CHECK.md, MANUAL-CHECKS.md, PROGRESS.md, hygiene reports): replace links with a one-line note "build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM". Normal commit, no history rewrite.
3. Verify: `git grep -il "docs/reference"` is empty on the new head; the name-hygiene test passes. Report (not delete) any other tracked files that must not ship publicly.

## Part B (UI parity fixes from the owner's live review of the running app)

4. Marketplace Apps tab: connector card grid — one card per connector with icon, name, short description, Connect/Configure button. Groups: messaging (4), password managers (3), storage/code/design (rest). External ones stay visible but honestly disabled with "external account service not connected" + one GAPS.md row each; local custom HTTP/command keep working. Original names and icons only — never third-party logos.
5. CRM: table view — Customers and Payments tabs, sortable columns, Add filter, Columns chooser, Export CSV (import already works). Data stays local.
6. Email page: folder sidebar with unread counts, tag chips on messages, 3-column reader at wide width — real inbox layout polish. Plain-text reader stays; no real-mail claims.
7. Settings > General: fix tight/overlapping control rows (checkbox rows spacing).

## Part C (evidence)

8. Before/after captures at 1440/1024/390 for each changed surface; updated MECHANISM.md rows for changed controls; focused browser tests; then fast gates (format, unit, name-hygiene) + layout audit for the three touched surfaces. Push, open one PR, report the new head with a short before/after table.
