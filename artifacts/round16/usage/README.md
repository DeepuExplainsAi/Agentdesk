# R16 G — reported usage accounting

Local implementation and verification of the existing delivery ledger and Usage
page. No second billing store, invented prices or paid-provider calls.

## Verification

| area                      | PASS/FAIL/STUB      | how to run                                                                                                                                                                                    | OCR                                                                                                                                  |
| ------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Source gates              | PASS                | `npm test` — 321 tests / 60 files; `npm run test:depth:offline` — 37 contracts; `npm run format:check`; `npx vitest run tests/name-hygiene.test.ts`; `npm run build`; `npm run desktop:build` | Three host-applied delegated passes; final changed-file rules/manifest accompany this checkpoint                                     |
| Accounting                | PASS                | `npx vitest run tests/usage-accounting.test.ts tests/providers.test.ts tests/model-context.test.ts tests/usage.test.ts`                                                                       | Missing-round, subset, invalid-counter and post-tool-failover regressions; restart and validated backup                              |
| Rendered journeys         | PASS                | `npx playwright test tests/e2e/usage-accounting.spec.ts tests/e2e/round11-sweep.spec.ts --grep='reported usage'`                                                                              | Four tests without retries: three expanded width-specific journeys plus the existing three-width cost-share/accessibility regression |
| Registered controls       | PASS                | `npm run click:audit -- --only='^((empty\|populated)-usage\|usage-.*\|agent-usage)$' --output=.agentdesk/usage-controls`                                                                      | Nine states complete; 92 distinct enabled controls, zero failures; six disabled excluded                                             |
| Responsive layouts        | PASS                | `npm run layout:audit -- --only='^((empty\|populated)-usage\|usage-.*\|agent-usage)$' --capture --output=.agentdesk/usage-layouts`                                                            | 27 state/viewport combinations, zero findings; representative own-app screenshots inspected                                          |
| Skill/billing attribution | STUB                | Skill remains disabled with a disclosure; compare `GAPS.md` R11-ATTRIBUTION                                                                                                                   | No causal skill cost, account balance/invoice or direct-model-call attribution is fabricated                                         |
| Hosted exact head         | Pending publication | Follow the existing draft PR checks after push                                                                                                                                                | Not inferred from local PASS                                                                                                         |

Use a fresh output directory for reruns so earlier evidence is preserved.
The control crawl measures visible/persisted effects, not every possible workflow;
it does not establish native, hostile multi-tenant or real-account acceptance.

## Contract

- Agent and inclusive UTC date filters apply to retained deliveries and messages.
  Cost/token/range/agent preferences survive reload and are scoped to the signed-in
  identity and agent panel. Agent settings opens a locked agent-bound Usage panel.
- Refresh retains the prior snapshot and successful-update timestamp on failure;
  its visible retry loads the real workspace snapshot. The footer start time is
  the earliest retained event for the agent scope, independent of the date filter;
  update time is the last successful snapshot load by this view.
- Daily bars represent actual retained day groups, not fabricated zero-filled
  periods. Selecting a day narrows the breakdown and offers a clear-day action.
  Cost shares retain the selected report-range denominator and disclose coverage.
- Compatible `prompt_tokens_details.cached_tokens` and `cache_creation_tokens`
  are inclusive subsets of prompt tokens. Processed tokens are prompt plus output;
  without-cache-read tokens subtract cached input. Uncached input subtracts both
  cached input and cache creation. Hit rate is cached input / prompt, unknown for
  a zero or incomplete denominator. Missing cache creation is never inferred zero.
- Duplicate counters within one request replace; distinct tool requests add.
  Any missing/invalid request-level part prevents a complete derived total.
  CSV preserves raw partial counters with explicit completeness markers.
- A provider failure after tool activity stops for explicit review/retry instead
  of automatically replaying earlier tool work and replacing its accounting.
  Ordinary before-tool backup failover remains covered by its existing tests.
- Known partial cost is a report, not a bill. Legacy and incompatible providers,
  missing skill causality and non-delivery direct calls remain explicit gaps.

All screenshots here are this application's disposable local fixture UI. Earlier
screenshots and receipts were preserved. Twelve catalogs contain authored labels;
no native-speaker or live-provider validation is claimed. The private-value
comparison command refused to initialize in this checkout and did not claim
clearance; the separately passing name-hygiene gate is not secret certification.

See `REVIEW.md`, `controls.json`, `layouts.json`, `gates/`, `screenshots/` and
`layouts/`. Web rebuild bytes were compared to the audited bundle and matched.
