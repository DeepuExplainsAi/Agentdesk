# Round 13 — bounded local evidence

No provider network calls or live verification command were run this round. Owner-reported two six-of-seven runs do not satisfy a single all-seven acceptance. GAPS R13-LIVE remains STUB.

| Surface          | Before                                                                     | After                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Marketplace Apps | Local configuration/catalog presentation without required categorized grid | 14original cards;4messaging,3password managers;12honest disabled external controls;2local Configure flows             |
| CRM              | Local records without required table workflow                              | Customers/Payments tabs, sortable table, filter, Columns, current-view CSV; Payments honest disabled state            |
| Email            | Basic existing folder/reader surface                                       | Explicitly local unread counts/read persistence, tag chips, wide three-column plaintext reader; rules below workspace |
| General          | Tight control/checkbox row spacing                                         | Scoped checkbox grid and control spacing                                                                              |

`before/` and `after/` each contain12captures (four surfaces ×1440/1024/390) and a structured results receipt. Before captures were made before these UI changes. After receipt includes geometry and accessibility checks at all12views; no findings. Four final captures were opened for manual review (Email/Marketplace/General desktop and CRM phone); all three-width controls also have functional assertions. These are synthetic local fixtures, never real inbox/account/model screenshots.

## Fresh gates

-218unit tests in46files PASS; naming guard included;10additional units this round (5UI/local-read/CSV and5runner safety/stop).

- Web and desktop builds PASS.
- Focused browser2tests,0retries PASS: four-surface interactions and retained local template lifecycle, three widths each.
- Layout42state/viewport cases,0findings: layout-surfaces.json39cases plus layout-apps.json3cases. This is targeted coverage, not the full183-state registry.
- Control crawl13surface states:119distinct enabled/7disabled controls; Apps1state:37distinct enabled/12disabled. Both zero failures. Counts are distinct within each subset, not globally deduplicated. Structured results: controls-surfaces.json and controls-apps.json; updated rows in docs/MECHANISM.md.
- Format/name/private receipts and exact rerun commands: commands.txt and security.json. Privacy is exact-value local scope, not unknown-secret/OCR/remote certification.

## Retained failures and fixes

An initial after-capture run found a real inherited280px mail sidebar spilling its grid track. Scoped width/min-width override fixed it, then all12views passed. An expanded browser assertion initially waited for the wrong export accessible name; corrected the test to the actual Export customers CSV control, bounded waits and cleanup, then passed. Locale contracts caught untranslated new registry descriptions and stale generated companion CSS; authored translations/generated shared styles were corrected before final gates. No detector or application assertion was weakened.

Historical full-layout/full-crawl/CI receipts elsewhere are not relabeled as fresh Round13 coverage. No full browser suite or hosted result is claimed by this evidence folder. Private local state/build/dependency outputs remain ignored.
