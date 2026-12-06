# Round 11 addendum (read with the Round 11 prompt)

1. **Round 10 still applies.** Do plans/round-10.md too (Chromium + extension tests, final gate, CI check, docs/STATUS.md, hygiene report). Round 11 does not replace it.
2. **Repo is now PUBLIC.** Never add new third-party screenshots, names, logos, emails or keys. Do not ship reference images in the app bundle. Hygiene report must list where build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM and docs-reference images live.
3. **Outside readers.** Keep docs/STATUS.md (max 60 lines) current, and add a 10-line README.md at the root: what this is, which branch holds the work, and pointers to docs/STATUS.md, PROGRESS.md, GAPS.md, docs/FEATURE-MATRIX.md.
4. **Visible progress.** Commit and push to the same branch after every checklist section, and update PROGRESS.md each time. No big-bang commit at the end.
5. **Desktop wrapper.** The first spec said Tauri/Rust; the prompt says Electron. Pick one that matches what already exists in the repo, and record the choice in DECISIONS.md. Do not build both.
6. **Honesty.** No percentages. REAL needs a passing test; anything needing a real account or device is a GAPS.md row with exact owner steps.
7. **Stop rule.** Stop when every FEATURE-MATRIX row is REAL or has a GAPS.md row, then give the final table once.
