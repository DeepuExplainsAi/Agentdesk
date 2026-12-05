# Round 8 — current layout and interaction evidence

Source `d29633c`, reference `8aafe50`: **172states ×3sizes =516/516combinations, zero findings**. All unique captures exist; full report `artifacts/layout-audit/results.json`. Aggregate and E2E smoke each **138combinations/zero findings**. Full crawl **704distinct enabled/142disabled/zero failures**,41.8minutes, inside full **33/33E2E52.2minutes**. New registered surfaces: operations/backups, phone/extension/push, messaging, public adapters and language/appearance. Five new-surface axe reviews pass in final browser suite.

Parallel diagnostic runs were stopped after memory-pressure setup/navigation timeouts; no failed state/assertion was removed. Real JSX whitespace regressions were restored at110sites; explicit notification permission avoids unsupported private-context push subscriptions; new catalog-boundary test prevents adapter/device label concatenation. Browser gates reran serially on final code. Fresh desktop settings/appearance/adapters/messaging and all five new narrow captures were sampled manually; geometry zero is not all-image manual review, full localization, pixel parity or accessibility certification. Older round numbers below are historical.

---

# Round 6 layout and interaction coverage

The shared catalog now contains **150 states**. Round 5 totals below are historical. The Round 6 aggregate smoke gate has executed **81 combinations with zero findings**; the complete **450-combination** run has now passed with **zero findings**. The all-state click crawl has also passed: **150 states, 667 distinct enabled controls, 97 disabled controls, zero failures** (28.8 minutes inside the full suite). Current executed totals live in `QA.md` and `../PROGRESS.md`.

Fifteen representative new-state desktop captures and fifteen phone captures were reviewed on fresh labeled overview sheets, including configured command forms, editable proposal/review/policy modals, live plan/helper, customer create/edit, raw mail reader/compose, MCP sign-in/approval and workflow folder. This is a sampled visual review, not a claim that all 450 images were manually inspected this round. Full-resolution captures remain in `artifacts/layout-audit/`.

New registered branches cover command definitions/configured inspection, agent tools and editable proposals, memory review, live plans/error/helper, customer create/edit/data, mailbox config/reader/compose/draft/template, versioned local catalog, MCP accounts/grants/approval/PKCE sign-in, and workflow folders. Mail and authorization issuer use disposable local fixtures, not fabricated integrations.

The inherited absolute single-thread shortcut was repaired to stay in thread-strip flow and leave long titles/tools reachable. Closed details explicitly hide non-summary children to match their visual semantics. The geometry detector additionally checks the actual overlap intersection for foreground-popover occlusion: a long background line's visible midpoint cannot prove that its edge is visible. A synthetic regression requires genuine independent overlapping text to keep failing alongside the existing clip/escape/coverage/target tests. The click audit prefers a unique accessible locator when snapshots replace DOM nodes; it still inventories and replays every distinct enabled control and requires actual effects. No product assertions or catalog branches were removed.

---

# Layout audit — Round 5

## Method and current result

`npm run layout:audit` serves the **built production app** in disposable `.agentdesk/layout-*` workspaces. It never opens the user's workspace or `.env`; OpenRouter is stripped from the child environment. Build first (`npm run build`). Optional demo fixtures exist only in the populated audit profile, including an 80-character teammate name, an unbroken title/context, and a long thread name.

The registry in `scripts/audit/catalog.ts` has **127 states**, each visited at **1440×900, 1024×768 and 390×844**. The final full run covered **381/381 reachable combinations with zero geometry findings**. Machine-readable evidence and full-resolution screenshots: [`artifacts/layout-audit/results.json`](../artifacts/layout-audit/results.json). This is coverage of the explicitly registered state branches, not a mathematical proof over arbitrary content or every possible user journey.

Checks include text-line intersections, clipped text, horizontal document scrolling, controls under 24 CSS pixels (including transformed workflow ports), horizontal and vertical viewport escape, and hit-testing of covered controls. Every finding, including an unreachable state or screenshot failure, makes the command exit nonzero. `npm run check` runs the 63-combination smoke subset after building; `tests/e2e/layout.spec.ts` runs that same subset in the E2E suite.

## Round 5 identity and feature coverage

Disposable fixture owners authenticate through the real setup/login routes; there is no production bypass. Separate anonymous profiles cover setup/login/invite. Team grant/invite/audit, populated folders, MCP pending approval and workflow trigger/private-credential surfaces are in the shared layout/click registry. Temporary webhook/invite tokens in fixture captures are disposable credentials for terminated isolated servers, not live user integrations. Final browser jobs run serially rather than overlapping extra Chromium diagnostics in the constrained sandbox.

## What was fixed (historical fixes retained)

- Local General's server-logo row was nested inside its name row. They are now siblings; the logo is a square rather than a stretched flex item.
- Settings navigation scrolls with space for its scope switch; Transfer is no longer hidden behind the footer. Narrow navigation and content have separate scroll regions.
- Calendar toolbar selects no longer force controls onto overlapping rows. On small widths the toolbar wraps above, not over, the weekdays. The routine list is reachable by scrolling the page.
- Minimum 24-pixel controls across icon buttons, swatches and close actions. Workflow ports compensate for zoom, instead of becoming sub-24px screen targets.
- Long agent, channel-member and library labels use bounded ellipsis; full channel-member text is available in its title. Message headers and model names cannot grow into neighboring controls.
- Mobile CRM toolbar, email folders/list/reader, credits, pricing, referral art/metrics, and workflow controls reflow rather than extending out of the viewport.
- Foreground mobile drawers make their background conversation invisible/noninteractive rather than leaving two overlapping sets of text and controls accessible.
- Side-panel memories use a stacked banner instead of squeezing prose into a column of single characters. Featured marketplace cards stack artwork and copy on narrow screens.
- The More pages menu is viewport-anchored and scrollable. The interaction crawler caught its first item entirely above the desktop viewport, which the first detector version missed; vertical/full-escape detection was strengthened rather than masking that failure.

## Manual image review

All **354 final captures** were personally scanned on **30 labeled overview sheets** (12 captures per sheet, final sheet 6), including the additional agent-editor branches. Suspect and newly changed states were also opened at their original resolution: local General, agent Memories, marketplace, channel form, calendar, mobile settings, workflows, browser/chat, Folders, Tables, Routines and mobile Advanced. Earlier review found the stretched logo and squeezed Memories banner even though geometry passed; those were fixed before this final sweep. Overview sheets are scratch material under ignored `.agentdesk/review-final`, not shipped app assets. Full-resolution state images remain in the evidence directory. After the final header-toggle correction, another complete 354-combination run passed. Pixel comparison found 278 captures identical to the already-reviewed set; all 76 changed captures were re-inspected on seven additional sheets.

The full sweep remains necessary: a smoke result does not replace it, and an automated zero is not an exact visual-parity score. Further state additions must be audited and reviewed before extending the coverage claim.

## Deliberate geometry semantics

- Only the foreground dialog is audited while a modal is open. Covered background content is not an overlap bug. Popovers/tooltips similarly occlude background text intentionally; their own layout and controls remain checked.
- Text ranges are clipped by **their own** overflow box and ancestor overflow boxes. Otherwise browser ellipsis creates false intersections with neighboring columns. Ellipsis/line-clamp truncations are counted separately in the JSON, not silently treated as full text.
- Content reachable through an actual scrolling ancestor is not classified as outside the viewport. Hit-testing ignores a control whose center is clipped by that ancestor; ordinary partial scroll rows are not broken controls.
- Workflow nodes live in a transformed, intentionally pannable canvas; off-canvas graph coordinates are excluded from viewport-escape findings. Their visible controls still receive target-size and overlap checks.
- Empty-calendar numbers behind the centered introductory invitation are decorative and hidden; real calendar dates/routines remain present in populated states.
- Pointer is moved away after navigation, except in intentional hover states. This avoids mistaking the rail tooltip left under the mouse for persistent screen content.

## Reproduction

```sh
npm run build
npm run layout:audit
npm run layout:audit:fast
npx tsx scripts/layout-audit.ts --only='local-|settings-|marketplace'
```

Filtered runs write `artifacts/layout-audit-subset/` so they cannot overwrite the published full matrix. Run the full command again after application changes before publishing final evidence. All browser state is isolated per screen; shared localStorage from a previous screen is not allowed to change which UI the next screen starts in.

The expanded visual follow-up was scanned again on 29 labeled sheets, with original-resolution checks of pricing, notification/voice/keyboard settings, memories and Marketplace. This found a pricing checkbox inheriting full-width input styling; fixed its dimensions. Agent Folders now has reference-shaped access groups with explicitly ungranted host access, and Tables uses an honest empty modal rather than a generic side-panel message. Final evidence must be refreshed after these additions.
