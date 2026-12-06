# Round 13 addendum — how to combine the open plans

Plans on main: round-12.md, round-12-addendum.md, round-13.md. They overlap. Resolve them like this; this file wins on any conflict.

1. **One branch, one PR.** The live runner exists only on your current session branch (PR #2), not on main. Stay on that branch and PR #2. Do NOT create `round-13`, do NOT open a new PR. Do not merge.
2. **Same work, do it once.** round-12-addendum Part 0 and round-13 Part B are the same three UI fixes (Marketplace Apps cards, CRM table, Settings > General spacing). Do them once, using the round-13 wording (it is the more detailed one). Round-13 item 6 (Email page: folder sidebar with unread counts, tag chips, 3-column reader at wide width) is extra: add it.
3. **Order:** (a) round-13 Part A hygiene (`git rm -r docs/reference`, fix links, verify grep and name-hygiene test); (b) UI fixes, round-13 items 4–7; (c) round-12-addendum Part 1, offline only: runner retry with backoff on 429/empty turns, deterministic fake-provider test for the streaming-before-stop check, per-step failure reason, attempts and model digest in the report, GAPS row for the single all-seven run on an unrestricted machine; (d) round-13 Part C evidence.
4. **No provider network calls** from your sandbox. Live verification is owner-PC work. Do not claim live PASS.
5. **Key:** already in your local `.env`. Never print, log or commit it. Run `npm run verify:private` offline at the end.
6. **Finish:** update STATUS.md, PROGRESS.md, GAPS.md, FEATURE-MATRIX.md, MECHANISM.md. Push to your branch, then give one final table: area | PASS/FAIL/STUB | how to run it myself, plus a short before/after table for the UI surfaces.
