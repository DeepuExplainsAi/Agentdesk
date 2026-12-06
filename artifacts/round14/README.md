# Round 14 — draft depth implementation, acceptance incomplete

This is not a full behaviour-parity PASS. Source changes and the dependency-free contracts are reviewable; application integration and visual acceptance remain unverified.

## Executed

- `npm ci --offline --ignore-scripts`: blocked, empty package cache. No dependency download was attempted as a workaround.
- `npm run test:depth:offline`: PASS,37tests. Includes deterministic routing rules, strict routing replies, resume precedence, reply cursor packets, consent/challenge helpers, private-popup URL sanitizing, trace shapes/order, quiet preview rules, fake-CLI pin/activation/rollback, account renewal/revocation, team state/persistence, twelve-language persistence/RTL, and reported-limit validation.
- `node scripts/depth-offline-checks.mjs`: TypeScript syntax and tracked naming check only. See checks.json. This does not validate types or JSX.
- `git diff --check`: PASS at receipt preparation.

## Attempted but blocked

| Gate | Actual observation |
| --- | --- |
| Format | exit127: formatter not installed |
| Full unit suite | exit127: unit runner not installed |
| Build / type checking | exit127: compiler not installed |
| Focused browser | exit127: browser harness not installed |
| Targeted layout | exit127: script runner not installed |
| Current-value private scan | exit1: no local private environment file/value available; no clearance claimed |

No provider or external account requests were made. Loopback/local fake data and fake executables are test mechanisms, not real-service acceptance. The only remote operations authorized for delivery are source push and the new draft PR.

## Missing visual evidence

**Zero before captures; zero after captures.** No screenshots or layout results were fabricated or reused from the earlier round. `tests/e2e/round14-depth.spec.ts` is authored, not executed. It targets seven surfaces at1440/1024/390 and language reload checks. Its before mode must be run against the merged baseline source, not against the modified implementation. Baseline source is commit639f9b9.

The seven registered capture surfaces are chat, appearance, team, browser, runtime manager, account approval and usage. These captures alone will not prove all depth rules: run the fixture integration/unit tests as well. Trace/quiet interactive UI and real managed-popups still need explicit review.

## Remaining locale scope

Twelve language choices persist and Arabic selects RTL. Eight added catalogs have complete keys, authored common labels and a visible English-fallback disclosure. Most existing prose remains English in those eight catalogs. `config/locale-coverage.json` records the fallback count. This is not full translation acceptance; no user names, messages, documents or protocol values are translated.

## Finish locally after dependencies are made available

1. Restore dependencies from a trusted local cache/artifact, then `npm ci --offline`. Do not infer a successful install from this draft receipt.
2. `npm run format` then `npm run format:check` (formatting has not been executed here).
3. `npm run test:depth:offline`, `npm test`, `npm run build`, `npm run desktop:build`.
4. `npm run test:e2e -- tests/e2e/round14-depth.spec.ts --retries=0`.
5. `npm run layout:audit -- '--only=populated-agents|settings-appearance|populated-team|browser-populated|command-provider-manager|mcp-agent-approval|populated-usage'`.
6. Capture the same surfaces/widths from the separate merged-baseline source with `ROUND14_CAPTURE=before`, preserving the current branch; copy only fixture captures back. Capture current source after. Do not label modified-source captures as before.
7. Finish and review all eight prose translations and RTL layouts. Re-run catalog/interpolation tests and the persistent setter in the browser.
8. Where a private value actually exists locally, run `npm run verify:private`; never introduce or upload a credential merely to make a scan green. Current-value, OCR, remote history and independent publication clearance are separate scopes.

Draft status is intentional. Do not merge or treat the new mechanics as accepted until the blocked gates and specific GAPS rows close.
