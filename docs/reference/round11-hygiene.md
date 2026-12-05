# Round 11 read-only hygiene snapshot

Re-executed the preserved `round10-hygiene-scan.py` without editing its queries or deleting/rewriting history. Snapshot HEAD `a0173cc5bc0e5e5777efc2d23542d64707bb8ba2`; tree includes ongoing generated audit data and documentation changes. Sanitized counts/paths/object IDs only: [round11-hygiene.json](round11-hygiene.json). No actual email/credential values are printed. Includes all locally stored historical objects, even unreachable ones; remote-only history, symlinks and image OCR are outside scope.

| Scope | Files/objects | Email-pattern occurrences | Credential-shaped occurrences |
| --- | ---: | ---: | ---: |
| tracked | 1311 | 61 | 0 |
| ignoredDependencies | 24261 | 1928 | 20 |
| ignoredWorkspaceData | 62030 | 30 | 0 |
| otherUntracked | 12778 | 5421 | 2 |
| historical blob | 5076 | 349 | 0 |
| historical commit | 135 | 311 | 0 |
| historical tag | 0 | 0 | 0 |

`docs/reference/*.jpg` contains contact sheets; full-size source screenshots are in `docs/reference/full/real-run/` and `docs/reference/full/ui-tour/`. The remote documentation-reference branch retains its own Git objects; no separate checkout is bundled into the app. JSON records actual local image counts. Reference images are comparison inputs, not original runtime artwork. No new third-party screenshot or asset was downloaded. Runtime build import/public/extension directories were checked separately; reference paths are not runtime imports.

This scan includes earlier reports and intentionally retained dictionaries/examples, so literal totals grow; no whole-repository secret-free or public-clearance claim. Emails include fixtures/licenses/Git identities. Current ignored environment supplied 0 exact private values for comparison; zero is vacuous, not a guarantee. Unknown/encrypted credentials and image pixels need private owner review. Never publish private credentials based solely on regex output. Existing original references/history remain intact. Current neutral-name regression is a separate passing gate, not contradicted by reference-only matches.
