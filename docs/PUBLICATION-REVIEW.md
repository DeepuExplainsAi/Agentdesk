# Publication review — Round 13

build-time visual references removed before release; behaviour sources remain in FEATURE-MATRIX/GAPS/MECHANISM.

The requested reference tree was removed in a normal commit (201 files); no history was rewritten. The naming guard no longer exempts that retired tree. Earlier commits, remote objects and old build artifacts can still contain historical material: deleting current tracked files is not a history clearance.

## Other tracked material requiring owner review, not deletion

The owner requested a report rather than more deletions. These items remain unchanged except explicitly updated current evidence.

| Material                                                                           | Publication risk / owner decision                                                                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `artifacts/` screenshots and historical audit receipts                             | Approximately 774 tracked PNG files / 65 MB at initial review. These are local fixture/UI evidence, not the removed reference assets. Review pixels manually (the private scanner has no OCR), stale UI, test identities and whether these belong in a source release or external evidence archive. New 24 Round 13 captures add to that count. |
| `docs/MECHANISM.md` and historical structured audit results                        | Existing mechanism report was about 8 MB before this round's targeted update. It contains content-free local row/file identifiers, internal endpoint names and fixture actions. Useful engineering evidence, excessive for an end-user bundle; decide packaging policy. Retain honest historical scope.                                         |
| `plans/`, `PROGRESS.md`, `GAPS.md`, `DECISIONS.md`, handoffs and security receipts | Internal acceptance history, prior failures and operator procedures are not end-user documentation. Review audience, project naming, stale historical instructions and repository links. No secret values are intentionally included; do not treat exact-value scanning as broad publication approval.                                          |
| `tests/fixtures/`, sample configs and audit tools                                  | Synthetic credentials, loopback-only endpoints and local bypass flags are test mechanisms, not production defaults. Keep out of a minimal binary payload unless needed; retain source tests. Verify release allowlists and no test mode in production.                                                                                          |
| Generated companion theme/catalogs and original app icons                          | Authored/shared-source generated assets are required runtime inputs, not reference art. Keep while validating actual release bundles; do not delete solely because binary/generated.                                                                                                                                                            |
| `LICENSE` / attribution and dependency packaging                                   | Owner must independently confirm release rights, dependency notices, final application name and unsigned-platform disclosure. No legal or store certification is established here.                                                                                                                                                              |

No additional tracked material was deleted on the basis of this report. The ignored environment file, private local state, dependency cache and build directories are not source publication assets. Keep them ignored; review separately before making an installer/archive public. Never upload them as review evidence.

## Bounded checks

- Retired reference-path tracked grep: expected empty. Naming test: `npx vitest run tests/name-hygiene.test.ts`.
- `npm run verify:private`: offline comparison of current private values across local files, locally stored history and session logs. Zero matches outside the allowed ignored environment file are required; unknown credentials, OCR, remote-only history and platform records are outside scope.
- A clean current tree does not remove old remotely published content. No rewrite, cleanup or force push is authorized by this task.
