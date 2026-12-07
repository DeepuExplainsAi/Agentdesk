# R16 I — Marketplace discovery and recoverable installs

Extends the existing authored templates, hash-pinned connection catalog,
installation records and owner-granted connection runner. No remote service or
duplicate catalog/install database is invented.

| area                                 | PASS/FAIL/STUB | how to run it                                                                                                                           | OCR result                                                                                                                                             |
| ------------------------------------ | -------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Source gates                         | PASS           | `npm test` — 329 tests / 62 files; offline contracts — 37; format/name hygiene; web and desktop builds                                  | Three host-applied delegated passes; explicit changed-file rules and hashes                                                                            |
| Discovery                            | PASS           | Open Marketplace: Apps / Agents / Skills; category counts, See all, shared search, clear filters and reload                             | Categories describe actual bundled entries; empty results are recoverable                                                                              |
| Rendered recovery                    | PASS           | `npx playwright test tests/e2e/marketplace.spec.ts --retries=0`                                                                         | German focus/return regression plus three width-specific journeys; connection/agent/skill failure/retry, selected grants and pending-dialog protection |
| Existing versioned catalog           | PASS           | `npx playwright test tests/e2e/live-templates.spec.ts --retries=0`                                                                      | Both authored bundles install/uninstall at three widths, reload, accessibility/geometry and unchanged delivery count                                   |
| Install identity                     | PASS           | `npx vitest run tests/settings.test.ts tests/marketplace.test.ts`                                                                       | Concurrent installs create one agent; failed-create retry; disabled/re-enabled connection remains untested until a successful actual invocation        |
| Registered controls                  | PASS           | `npm run click:audit -- --only='^((empty\|populated)-marketplace\|marketplace-.*)$' --output=.agentdesk/marketplace-controls`           | 14 states complete; 88 distinct enabled controls, zero failures; 14 disabled excluded                                                                  |
| Responsive layout                    | PASS           | `npm run layout:audit -- --only='^((empty\|populated)-marketplace\|marketplace-.*)$' --capture --output=.agentdesk/marketplace-layouts` | 42 combinations, zero findings; own-app screenshots inspected at three widths                                                                          |
| Remote marketplace / account bridges | STUB           | Inspect disabled external service cards and GAPS.md                                                                                     | No external OAuth/account success, signed remote catalog or verified publisher/update service is fabricated                                            |

Five focused browser tests pass without retries: four Marketplace tests and the
existing versioned-catalog journey. The count is not five per width or a claim
that every historical browser test ran. Use fresh output directories for reruns.
The crawl counts distinct enabled controls, not all possible timing interleavings.

## Behavior

- Apps display actual search-filtered group counts and See-all scope, with all-
  category/reset recovery. Unsupported external services remain disabled; local
  HTTP/command entries configure the real owner-granted runner.
- Agents and skills use the existing authored templates. Skill categories are
  metadata for those entries, not fabricated remote packages. Selected tab,
  category and search persist by authenticated identity in local preferences.
- Add custom and Configure focus their own component fields in any language,
  not an English document selector. Returning to Apps does not replay a stale
  focus request. The main header stays visible while the catalog scrolls.
- Invalid JSON and failed requests retain the custom draft. Busy controls prevent
  repeat submission. A genuine local version command verifies saved invocation;
  disable/enable and reload verify real persisted connection/grant state.
- Agent install failures have visible retry; existing installations open instead
  of duplicating. Concurrent requests coalesce per workspace/template, and a
  failure releases the in-flight entry so retry remains available.
- Skill failure retains its selected teammate. While a submitted request is held,
  save/cancel/target are guarded and Escape cannot dismiss that pending dialog.
  Successful retry assigns a real persisted skill and is checked after reload.
- Connection-load failure is explicit and retryable. Guards reject stale/unmounted
  responses; no credentials are copied into preferences, snapshots or evidence.

## Verification boundaries

The final complete control/layout run is separate from the earlier failing
layout/focus/grant runs. Those failures are preserved privately. Category wrapping
and constrained scroll fixes do not weaken geometry assertions or raise timeouts.
The rebuilt web bundle matches all 29 audited files. The versioned-catalog test
now writes screenshots to its own output directory, preserving historical PNGs.

Three host-applied delegated review passes are described in REVIEW.md; OCR rules
are not an independent verdict. Exact-head hosted checks are recorded on the
existing draft PR after publication, never inferred from local PASS. J–N and
later packs remain unfinished. No merge, paid provider/account request, native
GUI, hostile multi-tenant isolation, native-speaker validation or private-value
clearance is claimed. Catalog/name hygiene is not secret certification.
