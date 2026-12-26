# Memory: current state

Last updated: 2026-12-03 (UTC)
Branch: the session branch, PR #4, pr_open. Do not merge.

## Batch 24i status (checkpoint)

Part A (gates, gate fixes first):
- Gate fix ec976ff: vitest theming and round11 failed on literals from batches 24f to 24h. Moved to tokens (tokens.css end block), extension/theme.css copied from tokens.css (scripts/reach-assets.ts source).
- Gate fix dd099f2: settings sweep failed 4 controls (promo Coming soon buttons had reason in title only). Added visible .soon-reason line.

Part B (by-eye lines, probe: scripts/r19-21/by-eye-probes.mts):
- Red record edb2261: gen 2px label/checkbox offset (limit 1px); app gap 0px; prof Sign out 35px below Change password and label gap 0px; prov chip gap 0px and Save 6px below the select band (after criterion change, b336fef).
- Appearance DONE: 7118f60. Palette section margin-top 24px. PASS app gap 24px. Screens: by-eye-app-red.png, by-eye-app-green-app.png.
- Providers PARTIAL: 960934b. Chip fixed (gap 12px). Save still 6px below the select band; row OPEN.
- General OPEN: red only, no fix. Share anonymous numbers label centre 166 vs checkbox 164.
- Profile OPEN: red only, no fix. Sign out 35px below Change password; email to Current password label 0px.

## Batch 24h status (checkpoint)

- Item 1 (Vault banner seam): DONE. Red 707a21a: `vault-seam-probe.mts before` FAIL, largest band step 7.7 at y 255 (max 2); above/below exposure line 40.1 and 33.3. Green 73dfb9b: `.vault-banner` background is one flat tint `rgba(77, 95, 93, 0.06)` instead of the 100deg gradient token. PASS: largest band step 0 at y 235; above/below 28.9 and 28.9. Screens: artifacts/r19-21/screens/vault-seam-before.png, vault-seam-after.png. Measured at 1440 only.
- Item 2 (Schedule empty state over the grid): DONE. Red 8047641: `schedule-probes.mts before` FAIL. Desk: intro over grid 96140px2, 12 cells under intro. Phone: 73360px2, 28 cells. The visible empty state is `.schedule-intro` (absolute, over `.calendar-grid`); the routines `.empty-state` is hidden by a rule in refinements.css. Green dba4f3b: grid renders only when a routine exists; `.schedule-intro` is in normal flow. PASS desk: intro 170..423, grid absent, 0px2; PASS phone: intro 213..475, grid absent, 0px2. Screens: sched-desk-before/after.png, sched-phone-before/after.png.
- Item 3 (390 fresh owner toggle): NOT PRESENT at this head. Probe 7a10abd: `fresh-390-probes.mts before` PASS. No agent: toggle 3..31 of 844. Agent picked: thread open, composer 792..836, toggle 59..87. Screens: fresh390-noagent-before.png, fresh390-agent-before.png.

## Batch 24g status (checkpoint)

- Item 1 (waiting question card vs long answer): DONE. Red b259a4d (`question-probes.mts before`: q-desk FAIL card 120..561 above transcript, 239px of answer visible; q-phone FAIL card 120..584, 126px visible, transcript 154px). Green ad37ed2: question block moved from above the transcript to directly above the composer; `.question-list` max-height `min(var(--question-1), 40vh)`. Run: PASS q-desk (card 470..830, 320px visible), PASS q-phone (card 400..738, 252px visible), PASS question probes. Screens: artifacts/r19-21/screens/q-desk-after.png, q-phone-after.png (before: q-desk-before.png, q-phone-before.png). Note: the card's Skip/Done row sits at its scroll edge at 1440; the card scrolls to reach it.
  Path note: the offline demo has no tool path that creates a question inside a thread, so the probe uses the agent's intro question in Main chat (seed option `conversation: 'main'`).
- Item 2 (context line vs composer growth): OPEN. No red reproduced. `context-probes.mts` (commit 1c5a68a, guard only) PASS on both widths: 0px overlap after a 14-line draft and after 8 attachments. The textarea is pinned at 42px by parity.css and scrolls, so typing does not grow the composer. The overlap the user saw has not been reproduced on these paths; the growth source is still unknown.
- Item 3 (Vault two pale panels): OPEN. No committed red probe. Pixel evidence (screenshot, PIL): at x=700 the banner is (43,52,51) for y 182 to 254 and (39,48,41) for y 255 to 316, a seam at the exposure line. Removing the banner background gives page colour; a solid banner background gives one uniform colour (42,54,52). The seam is therefore in the gradient layer `.vault-banner` (styles.css ~L3138, `--local-design-240`), not a second element. Next: a red probe that samples the banner's top and bottom rows from the screenshot and expects one tone, then a fix to the gradient.

## Batch 24f status (checkpoint, 2026-12-03 UTC)

- Item 1 (install panel): DONE. Red 259b595 (desk 2 promos in sidebar; phone 259x16 px footer over composer, both FAIL). Green 0d89f6a: promos moved to Settings > App behavior; sidebar footer (update strip) hidden at phone widths so it no longer sits over the composer; Settings > Updates stays reachable. Probe `thread-probes.mts after`: footer-desk PASS 0, footer-phone PASS 0 px, PASS thread probes. Screenshots: artifacts/r19-21/screens/thread-desk-after.png, thread-phone-after.png, tp-footer-phone-before.png.
- Item 2 (390 toggle half cut, open on thread): OPEN. Does not reproduce at head: seeded 390 thread shows the toggle top-left; fresh 390 owner lands on Providers, toggle at y 3. No red probe exists. Needs a new repro before any probe.
- Item 3 (reason line contrast): DONE. Red 5344b01: `soon-contrast.mts` FAIL min 5.75:1 over 4 lines, expected >= 7:1. Green a79afae: `.soon-reason` = 50% --text-primary mixed into --text-muted (fallback --text-muted). PASS min 9.3:1 over 4 lines (default dark theme only; light theme not measured). Screenshots: artifacts/r19-21/screens/soon-reason-before.png, soon-reason-after.png.
- Batch 24e Parts A, B, C: still open (see below).
- Gate counts: last full gate run remains on 42f9f16 (see Batch 24e block). Not re-run for this batch.

## Batch 24e status (checkpoint; the last pushed commit is the head of the session branch, see git log)

Part 0 (seeded-thread check path): DONE. Commit 489db9f. scripts/r19-21/thread-seed.mts (openSeededThread: fresh stack, owner, agent.create, thread.create, message.send with the offline demo, clicks the Seeded thread tab) and scripts/r19-21/thread-screens.mts (screenshots at 1440x900 and 390x844). Pass line: the run completed with exit 0 and both screenshots exist: artifacts/r19-21/screens/thread-desk-before.png (seen: user message and DEMO reply on screen) and thread-phone-before.png (exists; not yet viewed in this batch).
Seed facts: the demo reply lands in the thread tab, not in Main chat. The intro question card is only on Main chat. The seed clicks the Seeded thread tab before any measurement.

Observations on the 1440 screenshots (not yet measured; no fix made):
- A2: the install panel (Phone app, Browser extension, Web preview with Download) sits over the bottom of the sidebar at 1440.
- A1: on Main chat the question card occupies the top of the main column (about y 132 to 537 at 1440), above the composer. Not yet tested with a long answer.
- A4: at 1440 with a short thread the context-estimate line sits above the composer and does not overlap it. Not yet tested in a long thread.

Part A (A1 to A7): NOT DONE. No red probe, fix, or before/after pair committed yet except the 1440 and 390 "before" screenshots from Part 0.
Part B (13 by-eye lines): NOT DONE.
Part C (gates on the final head): NOT RUN in this batch.

## Batch 24d status (checkpoint; the last pushed commit is the head of the session branch, see git log)

Gates on 42f9f16 (code unchanged since the sweep on 28ea653): vitest 145 files, 528 passed, 2 skipped, exit 0; tsc exit 0; containment 11 passed, 0 failed, 2 skipped; init.sh exit 0; settings sweep on 28ea653: 538 controls, 0 failures, 0 coverage problems.

Part C (sweep count change 412 to 408), DONE:
- Measured by comparing the per-section `coverage` counts of 3766b12 (412, revision 7ee5b2b) and bace2a9 (408, revision 2e296b5). The only changes: "Local server settings > Storage" 7 to 5 at 100% and 125% (four controls in total), all other sections unchanged.
- The four controls are the Storage buttons "Inspect storage" and "Review cleanup" (both at 100% and 125%). Nothing was removed from the page. The Storage heading spacing (24b A6, `settings-section-label space`) pushed them to y=894, below the 900px viewport. The sweep only measured controls it could hit inside the viewport, so they dropped out. That side effect was NOT intended.
- Red c4f354f: tests/settings-sweep-scroll-measure.test.ts (FAIL: no scrollIntoView in measureMain). Green 28ea653: the sweep scrolls each control inside .settings-content into view before measuring it.
- Sweep on 28ea653: 538 controls, 0 failures, 0 coverage problems, 0 missing. Storage is back to 7 per scale. The total is now 538, not 412, because below-fold controls are measured on every page now (a wider count, not a restored one).

Part A (A1 to A7 from the 24d list): NOT DONE. A1 to A7 were not fixed. Screenshots of the first screen were taken (artifacts/r19-21/screens/b24d-desk-before.png; b24d-phone-before.png) but a fresh owner lands on the Providers page, so no thread, question card, composer or context line is on screen. Checking A1, A3 and A4 needs an agent with a thread (the fake provider and the question-draft-check flow can reach one).
Part B (remaining by-eye lines): NOT DONE. The list is in the 24c section below.

## Batch 24c status (in progress; the last pushed commit is the head of the session branch on origin, see git log)

Done in 24c (red probe commit first, then the green fix; probes in scripts/r19-21/layout-probes.mts):
- A5 coverage: contrast probe now visits all 31 Settings pages (14 Your settings + 17 Local). Red b53511d (FAIL on 10 pages, faintest 1.32:1 Computer Use). Green 83c8855: button:disabled opacity 0.4 to 0.6 (styles.css); disabled blue Grant takes the control fill and primary label; disabled update action label is the primary colour. PASS at 100% on all 31 pages and at 125% (settings-label-contrast-125).
- A5 wording: the failure message no longer says "disabled" (in b53511d).
- A1 and A2 at 125%: billing-activity-header-125 and vault-exposure-line-125 PASS. They were not red at 125% (the defects were already fixed when the 125% variants were added), so no red commit exists for those two scales.
- A6 Storage headings: red in the heading-gap probe commit (FAIL: Storage x2, Routines x1), green in the Storage commit (settings-section-label space on both h3). PASS for both.
- A6 Routines "Make a little routine" gap 0px: NOT fixed. The heading is the list-view empty state, which overlaps the grid. Belongs with F6. A CSS guess was tried and reverted (no effect).
- F7 reason line: red (probe soon-reason-contrast at 4.5:1, FAIL Providers 2.76:1); green def1368 (disabled provider row keeps full opacity; the letter, name and arrow are dimmed instead). PASS on Billing, Voice, Providers, Routines.

Still open from A6 (measured or seen in the by-eye notes):
- Providers: the "Command providers & accounts" chip flush against the heading; "Save provider" at the card edge (seen in screenshot after def1368).
- General: "Share anonymous numbers" label above its checkbox line.
- Appearance: "High contrast" row sits on the "Palette files" heading.
- Profile: labels flush under the email line; "Sign out" wraps to its own row.
- Billing: "Server credits" caption flush under its card.
- Personality, Agent defaults, Memory, Audit log, Remote desktop, Experimental: as listed in the 24b section above.
- Routines: the "Make a little routine" gap (with F6).

Part F (checked on the built app at this head): F1 to F6 NOT CHECKED in this batch. F7 done (def1368).
Part G (head bace2a9): tsc exit 0; containment 11 passed, 0 failed, 2 skipped; init.sh exit 0; vitest 144 files passed, 527 tests passed, 2 skipped; settings sweep on 2e296b5: 408 controls, 0 failures. Counts are also in implementation-plan.md and feature-tracker.md (a450c73).
- The name-hygiene gate failed on memory.md (the branch word was in five lines). Fixed in 57f86b2; the test passes.
- The sweep control count moved from 412 (7ee5b2b) to 408 (2e296b5). Explained in batch 24d (Part C): two Storage buttons per scale fell below the fold; fixed by 28ea653.

## Batch 24b status (in progress; head is the last pushed commit on the session branch on origin, see git log)

Probes: scripts/r19-21/layout-probes.mts measures the built app (fresh owner, real layout) and prints PASS or FAIL with numbers. Usage: `npx tsx scripts/r19-21/layout-probes.mts <before|after> [probe-id ...]`. Screenshots: artifacts/r19-21/screens/layout-<probe>-<section>-<tag>.png (git-ignored). Red commit = probe committed before its fix.

Part A (layout defects from the by-eye pass)
- A1 Billing activity row clipped: red 7459cb1 (FAIL: reason top 740 beside segment bottom 783); green f868774 (reason line takes its own row; the segment and reason were moved apart in AccountPreviews.tsx). Before/after screenshots: layout-billing-activity-header-{before,after}.png. DONE for that defect.
- A2 Vault "Exposed" sentence cut mid-word: red 3350cb3 (FAIL: clipped by 26px); green 122900f (the sentence moved out of the text column to its own full-width row; one line, not cut; R21-13's one-line rule holds). DONE.
- A3 Routines two "New routine" buttons: red (probe committed with A4 red batch, see git log "24b A3 red"); green 5f3f447 (calendar-toolbar copy removed; the page-heading button stays). DONE.
- A4 Permissions repeats Members panel: red (git log "24b A4 red", FAIL: heading Members and access, 1 invite form); green 0a5e32b (Ownership view="permissions": no invite form, no invite link, no audit list). DONE. Note: the Permissions page still shows the page title and the panel heading both "Permissions" (same pattern as Members; not in the by-eye list).
- A5 faint labels: red fa19edd (FAIL: faintest 1.16:1 across 6 sections; message still says "disabled", wording to fix); green 2c344b5 (settings primary buttons take --text-primary; 3:1 PASS). Root cause: the dark .primary label on the settings control fill, not opacity. Coverage: 6 sections only (Invitations, Personality, Agent defaults, Memory, Routines, Members). Other sections not yet measured.
- A6 remaining by-eye defects: ownership heading gap red b04cb08, green 7ee5b2b (DONE for Recent audit records). OPEN, from notes/settings-by-eye.md:
  - General: "Share anonymous numbers" label above its checkbox line (alignment).
  - Appearance: "High contrast" row sits on the "Palette files" heading (spacing).
  - Profile: labels flush under email line; "Sign out" wraps to its own row; "Your devices and sessions" heading tight.
  - Billing: "Server credits" caption flush under its card (spacing).
  - Invitations: headings stack with no gap (Members and access; partly fixed by 7ee5b2b).
  - Local Providers: "Command providers & accounts" chip flush against the heading; "Save provider" at card edge.
  - Personality: "Response style" and "Shared server instructions" labels flush to card and field above.
  - Agent defaults: two checkboxes centred on their own lines with labels detached (alignment); "Try steering" paragraph runs into its reason pill; last line on card bottom border.
  - Memory: policy fieldset border not aligned with column; "Refresh pending proposals" on its bottom edge.
  - Audit log: Refresh button flush under heading; no empty-state line under "Recent audit records".
  - Storage: maintenance block and below unpadded.
  - Remote desktop: address label, field and buttons stacked with no gap.
  - Experimental: two checkboxes about 450px right of their labels (alignment).
  - Members: headings stack (partly fixed by 7ee5b2b).
  Each line needs a red probe, a green fix, and the on-screen check before A6 closes.

Part F (seven defects in the built app): NOT CHECKED in this batch. Each still needs a check at this head before a fix.
Part B (R19-4 clean-profile replay): NOT STARTED.
Part C (question drafts on screen across users): NOT STARTED.
Part D (limit and quota messages on screen, en/de/es/hi): NOT STARTED.
Part E (E1 retry/edit, E2 mid-answer stream break, E3 kill and reopen): NOT STARTED.
Part G (gates on the final head): NOT RUN on the final head. Settings sweep run on 7ee5b2b: PASS, 412 controls (was 414: the duplicate Routines button and the Permissions invite form are gone), 0 failures, 0 coverage problems, 0 missing (artifacts/r19-21/notes/settings-sweep.json). vitest, tsc (tsc ran clean after A4 and A5), containment and init.sh not run on this head.

## Batch 24 status (in progress; the last pushed commit is the head of the session branch on origin, see git log)

Session note: at the start of batch 24 the local clone was at a stale index on 1659170 with 241 phantom changes. Reset with `git reset --mixed the session branch on origin` (no working-tree content lost; backup patch in /tmp). Head is now origin's 45a9bb3 plus batch 24 commits. The sandbox also lost git-ignored screenshots and node_modules; npm ci was re-run and the sweep regenerated all 64 screenshots.

Done in batch 24:
- A1 part 1 (settings sweep fix): 8a3d189 red, a971391 green. The sweep opened "Providers" by clicking the app-rail button, so the real page was never measured. The sweep now clicks inside the settings nav and counts a section as open only when its nav button is active.
- A1 part 2 (disabled reason hook): 435beeb red, 37a1cfb green. Disabled provider rows now carry the shared `soon-reason` class. The sweep found 12 disabled provider cards with no visible reason hook; the reason was on screen.
- 281bbb0: sweep source test tightened (test-only).
- A1 review: d66ac47 writes artifacts/r19-21/notes/settings-by-eye.md with 32 section lines at 100% and 32 at 125%, each with its screenshot name. Re-run sweep on 37a1cfb: 414 controls, 0 failures, 64 of 64 opened.

A1 is NOT done. The review found about 20 spacing, clipping, alignment, contrast and content defects (listed in the notes file). None is fixed yet. A1 stays open until each fix has a red test, a green commit and a re-captured screenshot seen by eye.

Not started in batch 24: A1 fixes, A2 R19-4 clean-profile replay, Part B (B1 question drafts, B2 limit messages on screen), Part C (C1 retry/edit, C2 mid-answer stream break, C3 crash-safe thread index), Part D gates on the final head.

Open rows carried from batch 23: A2 (settings by eye) is now reviewed at 100% and 125% but defects are unfixed; A3 (R19-4 clean replay) not built.

## Batch 23 status

Part A
- A1 R20-9 classification: DONE. Red 30af580; green 01dadb0, 84f1a1f, a8e1ebb (click-through); evidence 8e92bf9.
  - Fresh run on the A1 head: 1405 controls; 1296 a-works; 69 a-already-selected (All tab, Avatar hue 260 option 0, Avatar shape 1; each already pressed before the press, form markup unchanged); 40 b-disabled-with-reason; 0 b-disabled-no-reason; 0 c-real-noop; 0 errors.
  - Correction to the earlier notes: the "230 no-op" figure is not in any file on disk. The run on disk before A1 had 161 no-op rows (7 controls × 23 surfaces). Cause: a pointer press on a select only opens it, so the 92 select rows never changed a value (the four selects work when another option is chosen; scripts/r19-21/no-op-probe.mts, artifacts/r19-21/notes/r20-9-no-op-probe.txt). The other 69 rows were already-selected controls.
  - Decision: a select is now exercised by choosing a different option; a button already pressed/selected is recorded as already-selected, not no-op. Real no-ops are still counted as no-op.
  - R20-9 `passes` true.
- A2 settings by eye, all 32 sections at 100% and 125%: NOT DONE. Reviewed by eye at 100%: General, Appearance, Notifications, Voice (screens settings-sweep-your-settings-{general,appearance,notifications,voice}-100.png). No problems seen; a small spacing tightness above "Palette files" in Appearance (not fixed). Remaining: 28 sections at 100%, all 32 at 125%. The sweep (below) covers mechanics, not the by-eye review. Sweep edge rule NOT changed.
- A3 R19-4 clean-profile replay: NOT DONE. R19-4 `passes` stays false. Why: a clean replay needs a separate page path. `browser.action` and `browser.navigate` (server/browser.ts runProcedure ~L523–575) resolve the page through the agent's saved context, so a clean run means threading a fresh-context page through them with its own tests. The end-to-end run also needs a reachable public target: the fetch guard blocks local pages, and this sandbox only reaches github.com, npm and pypi. Not started in code.
- A4 R21-12 one-zip round trip: DONE. cb68182 (tests/r21-12-zip-roundtrip.test.ts 1/1). R21-12 `passes` true.
- A5 visual-check secret: DONE. 2b5c2a0 red, 7bb2157 green.

Part B (all DONE, each with a red commit first)
- B4 question drafts per signed-in user; logout clears: e2bb2c7 red, b834550 green. On-screen draft check not rerun on the final head.
- B5 stopped turn cancels permission waits; no grant, no action: ca1c92d red, 571d5db green.
- B6 explicit permission resolution shape in restore and import preview: 3982185 red, a1db257 green.
- B7 persistent timeout cancels its exact request, awaits terminal state, never by key: dca18d9 red, 7dfba6f green. Pool `run()` takes a signal; cancelled queued request is removed; in-flight one ends its own child.
- B8 retire the child after an error event or consumer error; next turn waits for the exit: dc42463 red, 55e68f9 red (revised: the first red passed and was not a reproduction), e7b9c16 green.

Part C
- C1 Thinking section: DONE. 58adcfc red, ff346db green, 3375c19 (CSS tokens, on-screen check race fix).
  - Reasoning deltas (`reasoning_content` or `reasoning`) go to a thinking channel and are stored on the message as `reasoning`; the answer never includes them.
  - Open state is kept per turn in browser storage (`agentdesk.thinkingOpen.<messageId>`); default collapsed. Decision: browser storage, not server state.
  - On-screen check scripts/r19-21/thinking-check.mts: PASS (three runs; one earlier run failed on a reload race in the script, fixed by waiting for the saved state). Screenshot artifacts/r19-21/screens/c1-thinking-open.png seen by eye: section open, reasoning readable, answer readable below.
  - Restart is a page reload in the same browser, not a server restart (the state is client-side).
- C2 quota and rate-limit messages: DONE at unit and locale level. aad825b red, a9dc37a green.
  - One plain sentence with the provider name and next step; no status code, no provider body text. The body is read only for a quota or rate code.
  - Decision: the four authored locales are en, de, es, hi (the other eight carry English text, as with the Settings reason copy).
  - Changed an existing assertion: tests/r20-8g-rate-limit.test.ts no longer expects "HTTP 429" in the message; it checks the reason code. Failover now matches the reason code, not the status text.
  - NOT checked on screen. Covered by tests/c2-limit-message.test.ts 5/5 and reach-catalogs.

Part D
- Gates on 3375c19 (see below).
- Documents: this file, implementation-plan.md, feature-tracker.md updated in the docs commit that follows 3375c19.

## Gates (final head 3375c19)

- `npx vitest run`: 142 files passed; 524 tests passed, 2 skipped; exit 0.
- `npx tsc --noEmit -p .`: exit 0.
- `npm run verify-runner-containment`: exit 0. `PASS runner containment: 11 passed, 0 failed, 2 skipped (skips are for other platforms) (5 files)`.
- `bash scripts/r19-21/init.sh`: exit 0. `PASS basic-check: app renders on a fresh profile`.
- Settings sweep (`scripts/r19-21/settings-sweep.mts`) on 3375c19: 400 controls, 0 failures, 64 of 64 section-scales opened, 0 coverage problems, 0 missing. `PASS settings sweep`.

## Feature list (artifacts/r19-21/feature-list.json)

- 17 of 23 `passes: true`: C2, C3, R19-1, R19-6, R20-8a, R20-8b, R20-8c, R20-8d, R20-8e, R20-8f, R20-8g, R20-8h, R20-9, R21-10, R21-11, R21-12, R21-13.
- Still false: R19-2, R19-3, R19-4, R19-5, R20-7, and the rest of the list. R20-7 stays false by rule.
- Note: the feature list's own IDs C2 and C3 are existing items, not batch 23 Part C (C1, C2).

## Known gaps (not done in batch 23)

- A2: 28 sections at 100% and all 32 at 125% not yet reviewed by eye.
- A3: clean-profile replay not built (see A3 above).
- R19-3 stays Coming soon (needs a person with a real provider account).
- R19-5 Windows and macOS installers: host work, skipped.
- B4 on-screen draft check not rerun on the final head.
- C2 not checked on screen.

## Next steps, in order

1. A2: review the remaining 28 sections at 100% and all 32 at 125%; one line per section plus screenshot name; write to artifacts/r19-21/notes/settings-by-eye.md.
2. A3: a clean browser context for teach replay (server/browser.ts), with its own tests; then the replay run.
3. B4: rerun scripts/r19-21/question-draft-check.mts on the final head.

## Batch 24j

Part A (red with no fix before this batch, one commit each):
- A1 Providers Save: red `ff81a1e` (Save bottom 18px below select bottom); fix `22ec9e2` (`.provider-default-form > .field { margin-bottom: 0 }`); green Save bottom 0px. Screens: `artifacts/r19-21/screens/by-eye-prov-red3.png`, `by-eye-prov-green-prov.png`.
- A2 General alignment: red `b428480` (probe now measures the label text span, not the wrapper; FAIL 4.3px vs 1px). Cause: `.general-settings label:has(input[type='checkbox'])` in `src/tokens.css` sets `align-items: flex-start` and the checkbox has `margin-top: 2px`. Fix `c357930` (`align-items: center`, checkbox margin) failed `theming.test.ts` (`margin: 0` shorthand is a non-token declaration); fixed forward in `4bc3f3c` (`margin: var(--size-zero)`). Green 0px. Screens: `by-eye-gen-red4.png`, `by-eye-gen-green-gen.png`.
- A3 Profile: red re-run at head `4bc3f3c`: Sign out 35px below Change password, email-to-label gap 0px (earlier red commit `edb2261`). Fix `5160d50`: Sign out moved into the password form as `type="button"`, `.account-group` flex row, email margin 16px. Green 0px / 16px. Screens: `by-eye-prof-red-prof.png`, `by-eye-prof-green-prof.png`.

Part B (red probe, fix, screens, one commit each):
- B1 Billing caption: red `3afd603` (card-to-caption 0px vs 12px); fix `95c9688` (`.preview-group + p { margin-top: 16px }`); green 16px. Screens: `by-eye-bill-red-bill.png`, `by-eye-bill-green-bill.png`.
- B2 Personality: red `f6fa794` (card-top 1px, select-to-label 0px vs 12px); fix `999a3f9` (`personality-group` class on the card, labels block-level, 16px spacing). Green 17px / 16px. Screens: `by-eye-pers-red-pers.png`, `by-eye-pers-green-pers.png`.
- B3 Agent defaults: red `a0f2667` (checkbox centre 25px from text centre each; steering label to next element 0px); fix `69c9831` (`check-row agent-check` on both labels, 16px below). Green 0px / 16px. Screens: `by-eye-agent-red-agent.png`, `by-eye-agent-green-agent.png`.
- B4 Memory: red `8319e9a` (fieldset 2px vs 1px; Refresh 0px vs 12px); fix `80a1814` (`memory-policy` margin 0, `memory-refresh` margin-bottom 16px). Green 0px / 16px. Screens: `by-eye-mem-red-mem.png`, `by-eye-mem-green-mem.png`.

Sub-defects on the Part B lines NOT fixed in this batch (still open on the by-eye lines):
- Billing: Activity filter row clipping at the bottom edge (not in B1 scope).
- Personality: disabled "Save Personality" contrast (not measured).
- Agent defaults: last line sits close to the card's bottom edge; disabled "Save Agent defaults" contrast.
- Memory: disabled "Add memory" contrast.
- Profile: "Your devices and sessions" heading tight under the card (not in A3 scope).

Gates on code head `80a1814`: vitest 145 files passed, 528 tests passed, 2 skipped (530), exit 0; `npx tsc --noEmit -p .` exit 0; `npm run verify-runner-containment` 11 passed, 0 failed, 2 skipped (5 files), exit 0; `bash scripts/r19-21/init.sh` exit 0 (PASS basic-check); settings sweep 546 controls, 0 failures, exit 0 (`settings-sweep.json` regenerated).

## Batch 24k

Part A
- A1 Billing Activity: red `6125f3e` (filter row to reason line 4px vs 12px; clearance to scroll edge 39.6px after scrolling). Fix `7c74938` (`.billing-preview .preview-heading .soon-reason` margin-top 12px). Green 12px. Screens: `by-eye-bact-red-bact.png`, `by-eye-bact-green-bact.png`.
- A2 Personality disabled Save: measured (`bdf4c48`, `sp` probe). Disabled 5.43:1, enabled 12.56:1, against the 4.5:1 standard. No red, so no fix. OPEN: the threshold is a decision (7:1 would fail).
- A3 Agent defaults card bottom: red `b63b188` (last note to card border 1px vs 12px). Fix `8ad2c98` (`.agent-defaults-note` margin-bottom 12px). Green 13px. Screens: `by-eye-agb-red-agb.png`, `by-eye-agb-green-agb.png`.
- A3 Agent defaults disabled Save contrast: measured in `bdf4c48` (`sad`), 5.43:1 disabled. Same status as A2: OPEN, threshold decision.
- A4 Memory disabled Add memory contrast: measured in `bdf4c48` (`am`), 5.43:1 disabled. Same status as A2: OPEN, threshold decision.
- A5 Profile devices heading: red `99da4c5` (Account card bottom to heading 9px vs 16px). Fix `7f9be94` (`.account-group + section` margin-top 16px). Green 16px. Screens: `by-eye-pdev-red-pdev.png`, `by-eye-pdev-green-pdev.png`.

Part B
- Audit log: red `8b0d24e` (Refresh 0px below heading; no empty-state line). Spacing `323ad10` (`.ownership.audit-only > h2` margin-bottom 12px; Refresh 12px). Empty state `e001198` (`r24kAuditEmpty`, "No audit records yet.", added to all 12 locales; line present). Screens: `by-eye-audit-red-audit.png`, `by-eye-audit-green-audit.png`.
- Remote desktop: red `6ab477c` (label to field 0px; field to button row 0px vs 12px). Fix `f959481` (label flex column gap 12px; button row margin-top 12px). Green 12px / 12px. Screens: `by-eye-rdp-red-rdp.png`, `by-eye-rdp-green-rdp.png`.
- Experimental: red `6ab477c` (checkbox offsets 25px each vs 2px). Fix `013f35d` (`check-row` on both labels). Green 0px each. Screens: `by-eye-exp-red-rdp.png`, `by-eye-exp-green-exp.png`. Copy note "All categories is already showing." (reason line in Connections) is not changed; not a defect in the note.
- Routines: NOT DONE. The note's Routines line has no heading-gap defect. It lists a duplicate "New routine" control and faint "Create Routine". Needs the user to say which defect is meant.

Other
- `994b74a`: memory header no longer names the branch (name-hygiene test flagged the word).

Gates on `994b74a` (code head for batch 24k): vitest 145 files passed, 528 tests passed, 2 skipped (530), exit 0; `npx tsc --noEmit -p .` exit 0; `npm run verify-runner-containment` 11 passed, 0 failed, 2 skipped (5 files), exit 0; `bash scripts/r19-21/init.sh` exit 0 (PASS basic-check); settings sweep 546 controls, 0 failures, exit 0 (`settings-sweep.json` regenerated).

## Batch 24l

Part A (closed as passing, 4.5:1 standard kept; no code change)
- Save Personality: disabled 5.43:1, enabled 12.56:1. Probe `sp`, PASS line in the run that wrote `by-eye-sp-red-ctr.png`. Closed.
- Save Agent defaults: disabled 5.43:1, enabled 12.56:1. Probe `sad`, PASS line in the same run; screen `by-eye-sad-red-ctr.png`. Closed.
- Add memory: disabled 5.43:1, enabled 12.56:1. Probe `am`, PASS line in the same run; screen `by-eye-am-red-ctr.png`. Closed.

Part B (Routines "Create Routine")
- Measured in `ded080a` (probe `cr`, PASS): enabled 12.56:1, disabled with the style forced 5.43:1. Both are above 4.5:1, so no raise was made. Before and after are the same number. Screen `by-eye-cr-red-cr.png`.

Parts C, D, E: OPEN (not started in code this batch).
- C (retry and edit on a turn, 1440 and 390, across restart): a Retry button exists for failed assistant messages (`delivery.retry` in server/core.ts; web in src/components/Conversation.tsx). Edit of a sent message does not exist (queue edit applies only to queued deliveries). No failing fixture exists in server/demo-provider.mjs, so no on-screen proof yet.
- D (provider stream break keeps the partial answer and resumes without repeating text): not built. The demo provider has no break path; no resume command exists.
- E (kill during a turn, reopen, interrupted marker, one Continue): startup recovery exists (server/runtime.ts: running deliveries become `error` with "Interrupted by server restart"; streaming messages become `stopped`). Missing: an interrupted label, a Continue action, and a kill-and-reopen check.

Gates on code head `ded080a` (the last code change in this batch, a probe file; later commits are docs and the sweep file):
- vitest: 145 files passed; 528 tests passed, 2 skipped (530); exit 0.
- `npx tsc --noEmit -p .`: exit 0.
- `npm run verify-runner-containment`: 11 passed, 0 failed, 2 skipped (5 files); exit 0.
- `bash scripts/r19-21/init.sh`: exit 0; PASS basic-check.
- Settings sweep: 546 controls, 0 failures; exit 0; `settings-sweep.json` regenerated.

## Batch 24m A1 (failed-turn Retry, in place)
- Red `1a15b4c`: `tests/batch24m-retry.test.ts` 1 failed: retry returned a new delivery id.
- Fix: `server/core.ts` `delivery.retry` requeues a plain turn (no parent, summary, routine or channel request) on the same delivery; `server/runtime.ts` reuses the failed assistant message id and createdAt.
- `tests/model-context.test.ts` assertion updated from "new delivery" to "same delivery".
- Green: batch24m-retry 1 passed; vitest full 147 files, 533 passed, 2 skipped (535), exit 0; tsc exit 0.
- Screens 1440 and 390 on disk only, not committed per .gitignore (`artifacts/r19-21/screens/batch24m-a1-*-run.png`, check `scripts/r19-21/batch24m-retry-check.mts`): 1 user message, 1 failed answer, 1 Retry before, after retry, after API restart; all PASS.
- Limit: the demo hook `[[demo-fail]]` fails every attempt, so the on-screen retry shows the error again. The successful replacement is proven by the unit test, not by the screenshot.

## Batch 24m A2 (edit last message and resend)
- Red `a1d4dc5`: `tests/batch24m-edit.test.ts` 2 failed: Unknown command for `message.edit`.
- Fix: contract `message.edit` in `shared/contracts.ts`; `replacedBy` on Message and Delivery in `shared/types.ts`; `message.edit` in the allowed set in `server/auth.ts`; case in `server/core.ts` (only the latest unreplaced user turn, not in flight, not routine/channel/continuation) enqueues the edited text as a new turn and marks the old message and delivery `replacedBy`.
- UI: Edit icon on the latest user turn only; inline editor with Cancel and "Save and resend"; "Replaced by an edit" label on the old turn. Keys `mbf7d0f28429a` and `mfc33054ab79c` added to all 12 catalogs; hi, es, de rows added to `scripts/locale-translations.tsv`.
- Green: batch24m-edit 2 passed; vitest full 148 files, 535 passed, 2 skipped (537), exit 0; tsc exit 0; theming 3 of 3.
- Seeded check `scripts/r19-21/batch24m-edit-check.mts`: 1440 and 390, before, after edit, after API restart, all PASS (counts of user bubbles, replaced label, one thread tab, one Edit button). Screens on disk only (`artifacts/r19-21/screens/batch24m-a2-*`).
- Known: "Save and resend" renders as plain text on the orange bubble; not restyled in this item.

## Batch 24m B (stream break, Resume)
- Red `7ed6466`: `tests/batch24m-stream-break.test.ts` 1 failed: stream break ended as `error` (expected `stopped`).
- Fix: `server/demo-provider.mjs` reads `context.resumeSkip`, skips the shown characters, and applies `[[demo-stop-after:N]]` only to a fresh turn. `server/runtime.ts` marks a stream break (`streamBreak` on the close error) as a `stopped` message with the partial text kept, no "Provider error" append, and `delivery.resumable = true`; a resumed run keeps the partial text and passes `resumeSkip`. `server/core.ts` `delivery.resume` requeues the same delivery with `resumed: true`; retry now sets `resumed: false`. Contract, auth lists and `Delivery` fields updated.
- UI: "Response stopped" (existing plain line) plus one "Resume response" button when resumable; key `m2a5c33b0d3c2` in all 12 catalogs and the TSV.
- Green: batch24m-stream-break 1 passed; vitest full 149 files, 536 passed, 2 skipped (538), exit 0; tsc exit 0.
- Seeded check `scripts/r19-21/batch24m-stream-check.mts`: 1440 and 390 PASS. Before Resume: 40 answer characters, one stopped line, one Resume, zero Retry. After Resume: 492 characters, first 40 kept, the 40 shown once, no stopped line, no Resume. Screens on disk only.
- Scope limit: Resume replays the answer only for the offline demo provider (deterministic). A live provider's break is not made resumable in this item and still ends as an error.

## Batch 24m C (crash-safe thread)
- Red `645ab25`: `tests/batch24m-crash.test.ts` 1 failed: recovery set no `resumable` after reopen.
- Fix: `server/runtime.ts` startup recovery sets `resumable` for interrupted demo turns and marks streaming messages `interrupted: true`. `shared/types.ts` `Message.interrupted`. `Conversation.tsx`: the stopped line reads "Interrupted by a restart" for interrupted messages, and the action reads "Continue" (existing key). Key `m8d94a07ad797` added to all 12 catalogs and the TSV.
- Green: batch24m-crash 1 passed; vitest full 150 files, 537 passed, 2 skipped (539), exit 0; tsc exit 0.
- Seeded kill check `scripts/r19-21/batch24m-crash-check.mts`: the API is SIGKILLed while the answer streams (61 characters stored, slow demo pacing 150 ms). 1440 and 390 PASS: after reopen, interrupted label 1, Continue 1, Retry 0, one user message, 61 characters kept. After Continue: stored answer 681 characters, the 61 shown once, label and Continue gone. Screens on disk only.
- Check note: prefix checks use the stored raw text, because the rendered text strips markdown markers.
- Scope limit: Continue is offered only for the offline demo provider. A live provider turn interrupted by a restart shows the interrupted label with no action.

## Batch 24m gates (Part D) on 0cbdb0d
- npx vitest run: 150 files passed; 537 tests passed, 2 skipped (539); exit 0.
- npx tsc --noEmit -p .: exit 0.
- npm run verify-runner-containment: exit 0; 11 passed, 0 failed, 2 skipped (5 files).
- bash scripts/r19-21/init.sh: exit 0; basic-check PASS.
- Settings sweep: 546 controls, 0 failures, exit 0 (notes/settings-sweep.json, revision 0cbdb0d).
- Docs updated: feature-tracker.md (B24L-D and B24L-E done; B24L-C open; B24M rows; B24M-L1 open), implementation-plan.md (batch 24m section).


## Batch 24n (CodeRabbit findings, installers, open rows) on dbe7713

- Part 0 (five CodeRabbit findings on 2efcbe3), one red and one fix commit each:
  - P0-1 layout probes: 9514d17 red, 8e1b6b8 fix. Separate stack per scale. 125% probes ran 3 of 3, all PASS.
  - P0-2 message.edit checks channel members: 5d92c3e red, 743d046 fix.
  - P0-3 Retry dedupe restored: 095cd17 red, 556e151 fix.
  - P0-4 one history boundary for both roles: 3dbac60 red, 1e07966 fix.
  - P0-5 replaced messages skipped in history: 03d2232 red, 5cd1853 fix. Full vitest on 5cd1853: 156 files, 544 passed, 2 skipped, exit 0.
- Part A (installers): one commit per item.
  - A1 workflow on desktop-v* tags and workflow_dispatch: 0addc59 red, a8bd730, 3a9fde1 red, 4a7667e. Run 48730971506 on 4a7667e: all three jobs passed.
  - A2 package excludes artifacts/ images: f9ddb03 red, 0e2ac65, 62593b3 red, 6b058a1. Stage proof: 13,825 files, 160,636,965 bytes, largest 74,892,054 bytes (node_modules/@sparticuz/chromium/bin/chromium.br), 0 artifacts images.
  - A3 README install line: 0cfb4ce red, a0a8e32. Run 48731841279 on a0a8e32: all three jobs passed.
- Part B (open rows):
  - B1 fail-once hook and in-place Retry: 37ae6c8 red, 0529beb fix, f68f66a proof. On screen at 1440 and 390: before 1 error, 1 Retry, 0 answers; after 0 error, 0 Retry, 1 answer. B24L-C closed.
  - B2 Routines one create control: e55526d red (2 controls, 12.56:1 each), 9a59923 fix (1 control, PASS).
  - B3 Storage maintenance padding: 844e42c red (min gap -24px), e2d5655 fix (min gap 9px). The red probe counted two side-by-side buttons as stacked; the fix commit corrects that measurement.
  - B4 Marketplace note copy: 18f8fe0 red, d8a9c7f fix, screen check PASS at 1440.
  - B5 composer growth: dbe7713. Not reproduced: 14-line draft keeps the textarea at 42px (scroll height 328px); the context line stays at 832px.
  - B6 (B24M-L1): open. Resume is only offered for the demo provider after a restart, and a live-provider Resume would repeat the answer.
- Part C gates on dbe7713: vitest 161 files, 561 passed, 2 skipped, exit 0. tsc 0. Containment 11 passed, 0 failed, 2 skipped, exit 0. init.sh 0. Settings sweep 544 controls, 0 failures.
- Open rows: B6 (B24M-L1).


## Batch 24o (carried B6 and contrast, MCP, analytics) on ccf844d

- 0A B6 live-provider continuation: OPEN, not built. Needs a continuation contract and a fake live provider for the screen check.
- 0B contrast rows re-checked with by-eye-probes ids sp, sad, am, cr: all PASS. Enabled 12.56:1, disabled 5.43:1, against 4.5:1. No code change, no commit.
- 0C run 48731841279 artifacts: could not open. Zip downloads are on productionresultssa17.blob.core.windows.net, not an allowed host. README unchanged.
- Item 1 (MCP test lists names before adding): e2c9b45 red, 3722034 fix (mcp.probe). Screens at 1440 and 390 PASS.
- Item 2 (MCP failure log line): 9b22dea red, c4f14a7 fix. App log is API stdout. 1440 PASS.
- Item 3 (failed tool step, one action): 15b4315 red UI (its script had a tsc error fixed in 2c77cd3), 26f4cac fix (run() reloads after errors). 1440 PASS.
- Item 4 (restart and retry once, trace line): 76658ec red, b20a677 fix. 1440 PASS.
- Item 5 (crash-cut turn, one Resume or Close): OPEN, not built.
- Item 6 (network page and polling switch): OPEN, not built.
- Item 7 (analytics interval and sent record): 173bd06 red, ccf844d fix. Record is its own command (analytics.record). 1440 PASS.
- Gates on ccf844d: vitest 165 files, 567 passed, 2 skipped (569), exit 0. tsc 0. Containment 11 passed, 0 failed, 2 skipped, exit 0. init.sh 0. Settings sweep 544 controls, 0 failures.
- Open rows: 24O-0A (B6), 24O-0C (installer names), 24O-5, 24O-6.


## Batch 25 (audit apostrophe, live continuation, crash-cut turn) on a5bd26d

Done, each as red, fix, commit, push:
- 25-A1 audit redaction through apostrophes: red 2895144 (1 failed, stored outcome not scrubbed), fix ef66370. `scrubUrls` matches through apostrophes; `recordAudit` and export scrub target and outcome. Tests: batch25 audit test plus 11 audit and diagnostics tests passed. No screen (server only).
- K1 (0A, live continuation): red recorded in b6dcd97's test file: a dropped HTTP stream threw `TypeError: terminated`, which was not a stream break. Fix b6dcd97: a drop after shown text is a resumable `streamBreak`; `reader.cancel()` in `finally` no longer replaces the error; resume sends the stored partial as the assistant turn with a continue instruction and skips repeated shown text. Tests: batch25-live-continuation 1 passed; 43 related files 200 passed. Screen `scripts/r19-21/batch25-k1-live-check.mts` (run k1b): 10 PASS at 1440 and 390 (120 chars kept, one Resume response, 322/322 chars, 1 visible copy, continue request got 120 partial chars). The 1440 stopped line ends at "sta" because the kept partial ends there, not because of clipping.
- K2 (item 5, crash-cut turn): red in a5bd26d's test file: a live turn cut by a crash reopened with `resumable` false. Fix a5bd26d: restart recovery sets `resumable` for demo turns or for live turns that ran no tools (`workSteps`). Tests: batch25-crash-live, batch24m-crash, K1 test: 4 passed. Screen `scripts/r19-21/batch25-k2-live-crash-check.mts` (run k2a): 4 PASS at 1440 and 390 (SIGKILL mid-stream, 80 chars kept, one Continue, 366/366 chars, 1 visible copy).

Open, not started:
- K3 (item 6, network page and polling switch): the candidate `src/components/Reach.tsx` L120–147 is the Operations backup interval, not a network page. Real surfaces: `src/api.ts` `command` (single client request path; also `fetch` in `authRequest`, `connect`, `Account.tsx`), `EventSource('/api/events')` in `connect`, polling in `src/App.tsx` heartbeat (15 s, `team.heartbeat`), `src/components/Depth.tsx` refetch (2 s), `src/components/ChatInsight.tsx` refetch while a row runs. Needs a client request log, a polling switch gating those timers, a new page with 12-locale keys, and screens at 1440 and 390. Not built.
- K4 (0C, installer names of run 48731841279): retry not yet made in this batch. Earlier attempt failed on the blob host. Leave the README install line alone unless the names are read.
- B1, B2, B3, C1–C3, D1–D5, E1–E7: not started.
- Part F gates: not run on the final head.
- Batch 24n carry-over still open: B4 screenshot (Marketplace toolbar, `soonAllShown`, category All) at 1440 and 390; tracker rows for B1–B5, A2, A3 and P0; the 24n section in this file (this section does not cover it).

Open rows at a5bd26d: K3, K4, B1–B3, C1–C3, D1–D5, E1–E7, F, and the 24n carry-over.

## Batch 25 status at 4d58b77 (supersedes the a5bd26d section above for current state)

Commits, each red then green, pushed in order:
- 25-A1 audit apostrophe: red 2895144, fix ef66370.
- K1 live continuation: b6dcd97 (test and screen script). Full-file rerun and `k1a` visual check still open.
- K2 crash-cut turn: a5bd26d. Screen `k2a` PASS at 1440 and 390.
- K3 network page and polling switch: 3331117. The keep-alive changed to `event: ping` every 20 s (the earlier commit message wrongly called it "a ping, not a change"). Open: the `ping` test on `server/index.ts`, `npm run build`, full vitest. Screens `k3d` PASS at 1440 and 390.
- B1 cancel passes through crash cleanup: d6c63ac (red resolved `{ pid }`).
- B2 stale turn boundary after child exit: test f091507; its fix is the B1 commit d6c63ac (red on d6c63ac~1).
- B3 buffered turn end after cancel: test and fixture 1617d25 (red resolved `{ pid }`).
- C1 gate reads the persistent flag: 8e93f99 (red: ungated persistent test with a plain title returned []; green 5 passed), follow-up 1a1c1c3 (tsc type error in the gate test; 8e93f99 went out with it).
- C2 rate-limit check matches the exact `limitRateBubble` sentence from en.json: a1ac9aa (red FAIL with the old sentence; green PASS).
- C3 click-through surface guard: 7791094. Red: every surface listed the same 61 rows, settings sections never opened. Green: guard unit 3 passed; the run has 0 navigation failures and 295 settings controls. The row stays FAIL: 24 real no-op presses, 4 select timeouts (Dynamic Island, Agent dock), 3 disabled controls with no reason. "Revoke session current" was added to the skip list (it signs the owner out). "Change password" records as a no-op and is open.
- D1 diagnostics names the older turn: 4d58b77. Red before (1440 and 390): 0 notices, FAIL. Green after: 1 notice, PASS; unit 4 passed. Key `diagOlderTurn` in 12 catalogs.

Harness notes:
- `freshOwner` takes an optional viewport (default 1440x900).
- The click-through resets `agentdesk:language` to `en` before each surface. The Appearance language select otherwise changes the UI language.

Open at 4d58b77:
- K1: full-file rerun of `tests/batch25-live-continuation.test.ts`; visual check of `k1a` clip.
- K3: `ping` test, `npm run build`, full vitest.
- K4 (0C): artifact names unreadable (blob host unreachable). README untouched.
- C3: no-op row stays false (24 no-ops listed in the notes).
- D2–D5, E1–E7, F: not started.
- 24n carry-over: B4 screenshot; tracker rows for B1–B5, A2, A3, P0; 24n section in this file.
- 390 screens for 24o items 2, 3–4, 7.

## Batch 25 status at 426b3db (supersedes the 4d58b77 section above)

Commits, each red then green, pushed in order:
- 25-A1 audit apostrophe: red 2895144, fix ef66370.
- K1 live continuation: b6dcd97. Full-file rerun 1 passed. Screen `k1b` PASS at 1440 and 390. Open: `k1a` defect (stopped partial runs on one line and is cut at the bubble edge).
- K2 crash-cut turn: a5bd26d. Screen `k2a` PASS at 1440 and 390.
- K3 network page and polling switch: 3331117; ping split 36a0d8a (keep-alive is `event: ping` every 20 s; the 3331117 message wrongly called it "a ping, not a change"). Build exit 0; 15-file set 65 passed. Screens `k3d` PASS at 1440 and 390.
- B1 cancel passes through crash cleanup: d6c63ac. B2 stale turn boundary: test f091507 (red on d6c63ac~1). B3 buffered turn end after cancel: 1617d25.
- C1 gate reads the persistent flag: 8e93f99, follow-up 1a1c1c3 (tsc fix).
- C2 rate-limit check matches the `limitRateBubble` sentence: a1ac9aa.
- C3 click-through surface guard: 7791094. The row stays false: 24 real no-ops (`tests/r20-9-noop-classification.test.ts` red, assertion unchanged).
- D1 diagnostics names the older turn: 4d58b77. Before 0 notices FAIL; after 1 notice PASS at 1440 and 390.
- CodeRabbit F1 96dd3b7 (typed provider lookup; the 66620b7 tsc failure is not amended). F2 57add10. F3 08a3c06 (the retry-after-dispatch expectation in Batch 24o item 4 is withdrawn; test revised). F4 27b2028.
- D2 latest failure wins the notice: b47012b. Before FAIL, after PASS at 1440 and 390.
- D3 draft scope on expired session: fe122a7. Unit 2 passed.
- D4 reasoning cap 65536: a5c67de. Red 80000 stored, green 3 passed.
- D5 thinking verdict judges every check: 47c7ffd. Verdict 4 passed; thinking-check PASS.
- E1 measurement (row open): 426b3db. The question card does not cover the answer at either size: the timeline ends where the question list starts (1440: 120-439 vs 439-799; 390: 120-369 vs 369-707). The card takes about 40 percent of the viewport. An attempted scroll change measured the same and was reverted; no fix committed.

Gates at 426b3db:
- tsc -p . exit 0.
- vitest: 183 files, 182 passed, 1 failed (`tests/r20-9-noop-classification.test.ts`, the C3 assertion), 606 tests passed, 1 failed, 2 skipped.
- containment: 11 passed, 0 failed, 2 skipped, exit 0.
- `init.sh` exit 0.
- settings sweep: 544 controls, 0 failures.

Open at 426b3db (each needs its own red/green and 1440 and 390 screens where a screen exists):
- E1: card takes about 40% of the viewport; the thread is 249-319 px tall while the card is up at 390; the card's actions clip inside the list.
- E2–E7: not started.
- K1 `k1a` line/clip defect.
- K3 full vitest rerun: done above (1 failure is C3 only).
- K4: artifact names unreadable (blob host unreachable); README untouched; one-line report only.
- C3: no-op row stays false.
- 24n B4 screenshot (Marketplace category toolbar, `soonAllShown`, category All) at 1440 and 390.
- 390 screens for Batch 24o items 2, 3–4, 7.
- Tracker rows for B1–B5, A2, A3, P0; 24n section in this file.
- F1 loose end: a related path was flagged as "noted below" in an earlier reply but never described. Unresolved.
- Part F: root files `implementation-plan.md` and `feature-tracker.md` still lack K3 ping, B1–B3, C1–C3, D1–D5, F1–F4 and D2–D5 rows.

## Batch 25 status at da534f6 (review pass and Part F gates; supersedes the 6fed9a5 section above)

Recovery: the local branch had been left at the base commit 165917009 with 119 modified files. The working tree matched origin/<session branch> at 6fed9a5 for every tracked file; the index and HEAD were reset to origin (mixed reset, no history rewritten). A backup patch of the pre-reset diff was kept at /tmp/pre-reset-vs-base.patch.

Review 6297971002 (PR #4). Note: the nine requested findings do not match the review's nine inline comments. The inline comments are: E1 check readable verdict, surface-guard More-pages selector, event-stream snapshot on reconnect, runtime CLI resume partial, api.ts epoch (valid, fixed), Conversation copied-branch edit, net-log Toggle storage failure, turn-notice latest attempt, ping test mock close. Plus architecture rows: line-cap/stdin (fixed under item 3), crash-backoff stop not cancelling restart, process-group ID reuse on crash recovery. Not yet addressed: all of those except the api.ts epoch.
- 1 persistent CLI error text neutral: 3aff7a9 (red 1 failed; green 3 passed).
- 2 approval question keeps action name and target only: 08e7884 (red 4 failed; green 5 passed). Note: the cron is no longer in the durable question; r21-11 test updated in da534f6.
- 3 retire failed worker before successor (line cap, stdin write): 15e2a80 (red 2 failed; green 12 passed across pool files). Guard for a late write error after exit added in the same commit.
- 4 revoke current session and sign out everywhere clear failed sends: 5dafa78 (red 2 failed; green 21 passed).
- 5 B5 check exits nonzero on failed measurement: 094ff45 (red module missing; green 3 passed). The E1 check already exited 1 on FAIL.
- 6 audit URL match stops at the next scheme: a6a2614 (red 1 failed; green 15 passed across 7 audit files).
- 7 Vault focus cycle is Close dialog and Refresh only at 1440 and 390: no code change; probe committed dbec5f3 (PASS at both sizes).
- 8 live status region: rebutted. Mounted in the main shell (App.tsx Show !settings) and in Settings (Settings.tsx L122), polite, visually hidden, text from snapshot. No change.
- 9 r16QuestionKeys hint: rebutted. All 12 catalogs already say "first pending question"; the handler uses pendingQuestions()[0]. No change.
- api.ts 401 epoch (review; my D3 defect): af95203 (red old-order 'expected typed to be null'; green 23 passed).

E1 (open): measurement commit 5da4028. Before FAIL at 1440 and 390: Done button clipped below the list (first pending card). A flex layout inside the fieldset does not shrink in Chromium, and the card's fixed parts (about 230 px at 390) exceed the 287 px cap at 34vh. Layout changes were reverted. Needs a design choice: list cap versus compact card header versus moving actions out of the fieldset. Thread readability is not the blocker (300 px at 390 with 34vh).

Part F gates at da534f6:
- tsc -p . --noEmit: exit 0.
- vitest run: 189 files, 188 passed, 1 failed (tests/r20-9-noop-classification.test.ts, C3: 24 real no-ops, assertion unchanged). Tests: 621 passed, 1 failed, 2 skipped.
- verify-runner-containment: 11 passed, 0 failed, 2 skipped, exit 0.
- init.sh: exit 0.
- settings sweep: 544 controls, 0 failures.

Still open at da534f6:
- E1 (above). E2–E7: not started.
- K1 k1a clip fix; B4 Marketplace toolbar screenshot at both sizes; 24o 390 screens for items 2, 3–4, 7.
- C3: 24 real no-ops; the assertion stays red until the product defects are fixed.
- K4: artifact names unreadable (blob host unreachable); README Install line in the working tree is generic and carries no exact file names. Left as it is; report only.
- Root files: implementation-plan.md and feature-tracker.md not updated; 24n tracker rows and section not written.
- Review items not yet handled (from the PR's own inline comments): event-stream snapshot on reconnect; runtime CLI resume partial with a stateless provider; Conversation copied-branch edit; net-log Toggle storage failure; turn-notice latest attempt; surface-guard More-pages selector; ping test mock cleanup; crash-backoff stop not cancelling the pending restart; process-group ID reuse on crash recovery.

## Batch 25 status at 48168da (this turn; supersedes the da534f6 section above)

Commits this turn (each pushed, each with red then green evidence and notes under artifacts/r19-21/notes/):
- E1 question card layout: red 1cbe00a; fix 8f49aa5. 1440 PASS (card 340 px, cap 405 px, thread 250 px clear); 390 PASS (card 315 px, cap 380 px, thread 183 px clear). Related units 28 passed. Screens artifacts/r19-21/screens/batch25-e1-{1440,390}-{before,after}-r.png (git-ignored).
- E2 companion (install) block collapsed in Settings > General: 1363c8d. Red 390 FAIL (365 px, install visible) and 1440 FAIL (251 px). Green 390 PASS and 1440 PASS (24 px collapsed, install hidden). round8 reach test opens the block first; passes after build (27.2 s). Related units 27 passed.
- E3 pick agent opens thread, toggle clear of bottom: 400b313. NOT REPRODUCED at 390 and 1440 (thread opens, composer visible, toggle at top 59 px). Probe committed as guard. ROW OPEN.
- E4 context estimate own row: 48a5322. Red 1440 and 390 FAIL (2 px / 1 px gaps). Green 9 px / 9 px at both sizes. E3 probe type fix included.
- E5 one Vault status panel: 5b8f9d8. Red 2 status panels at both sizes; green 1 at both sizes. Bottom notice merged into the banner with the same key.
- E6 one Schedule empty surface: 34cea6f. Red heading visible above empty block at both sizes; green one surface, no heading, no grid at both sizes. 12 schedule-related unit files 84 passed.
- E7 disabled-reason contrast: 48168da. Token 50% to 65% mix (extension/theme.css regenerated). The 24f step never reached provider rows because .provider-list-row small (0,1,1) forced the muted color; scoped rule added. Minimum ratio 5.75:1 before (FAIL against 6.5:1 one-step target), 10.56:1 after at both sizes (PASS). 4.5:1 AA passed before and after. 15 theme/token unit files 45 passed.

Still open at 48168da (one reason each):
- E3: not reproduced in the simple path; needs a reproduction (e.g. pick from another page).
- Part 1 findings 1 (persistent CLI error text; uncommitted test in working tree needs output captured), 2 (approval question shortening), 3 (retire failed worker), 4 (clear failed-send records on every sign-out path), 6 (audit apostrophe), 7 (Vault focus cycle), 8 (live status region), 9 (r16QuestionKeys): not started this turn.
- Part 2 remaining: none (E1–E7 done except E3).
- Part 3: K1 k1a clip fix, B4 Marketplace toolbar screenshots, 24o 390 screens for items 2, 3–4, 7, C3 product no-ops: not started this turn.
- Part 4: nine review items (event-stream snapshot on reconnect, CLI resume partial, copied-branch edit, Toggle storage failure, latest-failure notice, More-pages selector, ping test mock cleanup, crash-backoff stop, process-group ID reuse): not started this turn.
- Part 5 docs (implementation-plan.md, feature-tracker.md, 24n section): not written this turn.
- Part 6 gates: not run at this head.
- K4 (README install names): unreadable artifacts; report only.
- 24n B4 screenshot: pending.

Notes for the next turn: the e2e server serves dist, so run `npm run build` before Playwright runs. `tests/e2e/round8.spec.ts` now opens the companion block before the device push click. A `.provider-list-row small` rule sits in src/parity.css L2394; the E7 rule in src/refinements.css is its override for reason lines.

## Batch 25 status at fb5614a (this turn; supersedes the 48168da section above)

Gates before any change this turn (at 48168da): vitest 189 files, 186 passed, 3 failed (name-hygiene: branch name in memory.md; theming: E1/E2 CSS literals; C3 no-op test); tests 619 passed, 3 failed, 2 skipped. tsc exit 0.

Gate fixes (committed): cb2d76f theming (custom properties for calc, padding-block/inline, --design-29); 2e21352 name-hygiene (branch name removed from memory); 29c78d8 E1 regression (E4 margins 8px to 4px; E1 thread at 390 was 174px after E4, now 184px; E1 PASS at 1440 245px).

Final gates at fb5614a: vitest 189 files, 188 passed, 1 failed (tests/r20-9-noop-classification.test.ts, C3); tests 621 passed, 1 failed, 2 skipped. tsc exit 0. verify-runner-containment 11 passed, 0 failed, 2 skipped. init.sh exit 0. Settings sweep 536 controls, 0 failures (was 544; the E2 collapse hides some controls).

Rows this turn:
- E3: closed as guard. Deep link (?agent=id) PASS at 1440 and 390; Marketplace > Agents > Add agent PASS at 1440 and 390 (95ed8ff). Composer @-mention inserts a name, does not open an agent. Exchange and Delegation rows not probed.
- Part C: finding 1 verified (red captured 50d8f69; fix 3aff7a9 green). Findings 2 (08e7884), 3 (15e2a80), 4 (5dafa78), 6 (a6a2614) were already in history from an earlier turn; their tests pass at head (11 passed, 5 files). Finding 5 094ff45. Finding 7 dbec5f3 probe (no code change). Findings 8 and 9 rebutted earlier. Memory previously said these were not started; that was stale.
- Part D: k1a not reproduced (fb5614a notes batch25-k1a.md). B4 toolbar screens at 1440 and 390 PASS (f39beb1). 24o item 2 and item 7 PASS at 390; item 3 screen at 390; item 4 FAIL at 390 (restart sentence not visible; open) (fb5614a notes batch24o-390.md).
- C3: 24 real no-ops (r20-9-click-through.json, classification c-real-noop, 24 distinct controls). Not started; each needs a red test and fix.

Still open at fb5614a:
- Part D 24o item 4 at 390 (reason above).
- Part C C3 product defects (24 controls; one commit each not started).
- Part E nine review comments: not started this turn.
- Part F root docs (implementation-plan.md, feature-tracker.md, K3/B/C/D/F rows, 24n section): not started this turn.
- E3 exchange and Delegation entries: not probed.
- K4: artifact names unreadable; report only.

## Batch 25 status at 7b26a02 (this turn; supersedes the fb5614a section above)

Part A (24o item 4 at 390): probe `batch24o-item4-placement-check.mts`. Red a40a8de at 390: row 739-863 px, action out of view, toast 769-819 px over the row. Fix 6beb857: the failed approval row is scrolled into view once (block end); `.library-content` (1440) and `.library-workspace` (390) get bottom padding and scroll-padding of 100 px. Green: 390 row 620-744 px, toast clear, action clickable; 1440 row 676-800 px, toast clear. The restart-sentence probe `batch24o-mcp-row-check.mts` still expects a restart after a stop that follows dispatch; `08a3c06` does not retry that case, so that row stays open.

Part B (C3, 24 real no-ops). Done, one probe per group, red before fix, green at 1440 and 390:
- Silent successes show Saved or Up to date: 4d6a9c9 (red), d29bc4a (fix). Covers Refresh operations x2, Save backup schedule x2, Save surface preferences x2, Refresh MCP approvals.
- Downloads show Download started: 0935597 (red), 4aff87f (fix). Covers Export diagnostics x2, Export recorded usage CSV.
- Voice controls disabled with one reason when no voice is installed: (red) then e23873c. Covers Spoken replies voice, Listen, Stop.
- Required-field buttons disabled with reason until filled: (red) then cb6e8ff. Covers Change password, Create invitation link, Add MCP server.
- Cancel on the New agent page leaves the create form: (red) then 7b26a02. Covers Agents Cancel.
Open: More pages Cancel (same header Cancel per the surface; not re-run), Import workflow (file chooser is not visible to the click-through), Thread agent select (Channels), Usage agent select, Schedule filter by agent, Notifications All agents and All conversations. Not classified yet. The C3 test reads the committed click-through JSON, which still records 24 no-ops; it turns green only after the click-through is re-run.

Gates at 7b26a02: vitest 189 files, 188 passed, 1 failed (tests/r20-9-noop-classification.test.ts, stale artifact: 24 no-ops); tests 621 passed, 1 failed, 2 skipped. tsc exit 0. verify-runner-containment 11 passed, 0 failed, 2 skipped. init.sh exit 0. settings sweep 536 controls, 0 failures.

Not started this turn: Part C findings 8 and 9; Part D root docs (implementation-plan.md, feature-tracker.md, 24n rows); E3 exchange and Delegation (guard only, no change).

## Shell order 1 status at b46362c (supersedes the 7b26a02 section above)

Done: 3.1 palette. Probe `batch25-palette-check.mts`: red (main background rgb(21,26,25) and body text green-tinted; muted 5.75:1) then green at 1440 and 390: tinted greys 0; body 12.46:1, muted 5.21:1, disabled 7.64:1. Commit b46362c. Changes: tokens.css (dark modern tokens re-tinted to neutral at the same lightness, 353 declarations; light themes untouched; status-dot green --color-82ac91 kept as a semantic colour), green accent blocks removed, extension/theme.css regenerated, green option removed from the Reach accent select and from the accent type.

Not done, with reasons:
- 3.2 layer scale: mapping prepared from the 40 declarations (overlays: header, dropdown, panel, sheet, dialog, toast, tooltip; local values to canvas). Not committed. The reachable nested pair (side panel, then Settings sheet) already stacks correctly, so no red was reproduced. A nested pair inside a panel (Permissions tab modal, Routines New routine modal) is not reachable from a visible control in this build.
- 3.3 question card: needs a seeded pending question; not measured.
- 3.4 accent containment: the orange right-edge line is visible in the Providers screenshot at 1440 but no element box sits at the right edge; likely a pseudo-element or shadow. Not identified.
- 3.5 action registry: not started.
- 3.6 consolidation: no seventh stylesheet added; no stylesheet deleted.
