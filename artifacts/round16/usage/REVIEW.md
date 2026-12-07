# R16 G — changed-scope delegated review

Explicit-path OCR delegation rules are resolved for server, shared accounting,
UI/CSS, tests/registry, catalogs, generated extension CSS and documents. Rules
are applied by the host agent, not an independent reviewer or remote verdict.
React lifecycle advice is interpreted for this application's Solid lifecycle.

## Pass 1 — ledger and persistence

The existing delivery ledger remains authoritative. Compatible reported cache
fields are inclusive subsets of prompt tokens, not inferred provider pricing.
Same-request stream counters replace earlier counters using a fixed request base;
separate tool requests add once. An omitted tool-round report cannot retain an
older complete-cache claim. Backup validation preserves the optional fields,
including completeness markers. Legacy records without cache markers remain
unknown. Zero reported cost and zero cache counters remain valid.

A follow-up regression exposed token totals being presented as complete after an
entire unreported tool request. Prompt/output completeness now also crosses
request boundaries and is cleared before a new real request. Actual local HTTP
stream integration covers missing first/last rounds, duplicate events, restart
and validated backup restoration. Raw partial counters remain in CSV with their
completeness markers; derived complete totals are withheld.

## Pass 2 — aggregation and UI boundaries

Per-row subset validation now precedes aggregation: an impossible cache counter
in one record cannot be hidden by a different record's unused prompt tokens.
Its regression failed before the fix. Invalid final wire counters also clear
completeness rather than retaining an earlier complete-total claim; that
regression likewise failed before the fix. Missing cache creation does not
silently become zero. Skill configuration is not causal skill-level billing.
Cost coverage counts reported delivery rows, not a billing-account denominator.

Agent and inclusive UTC-date scope apply to both deliveries and message counts.
The completed-message label now describes completed assistant messages, not
completed delivery rows. Agent editor navigation originally opened the global
Usage page; the rendered scoped assertion failed and now passes with the
existing agent-bound side panel. Disabled scope selection cannot broaden that
panel. Preferences are local to the authenticated identity and agent scope.

Refresh has a visible busy state, catches errors, retains prior data and its last
successful timestamp on failure, and offers retry. Mount refresh and cleanup use
an alive guard. No missing price, empty dataset or unavailable cache value is
presented as zero. Daily values and chart actions use actual recorded groups;
zero/unknown values are labelled rather than given fabricated positive bars.
Large retained event collections use reductions instead of spread arguments.

## Pass 3 — final compatibility and publication

Final provider-path inspection found that a later tool-round transport failure
could restart the whole turn on a backup model, replay earlier tools and replace
their reported usage. Its local integration regression failed before the fix.
Automatic failover now remains available before tool work, but a later failure
stops with a visible review-before-retry error and retains reported partial cost.
Unknown tokens/cache remain unknown after the failed request. The earlier model
fallback gates are retained, not replaced with an always-refuse policy.

Final local gates pass: 321 units / 60 files, 37 offline contracts,
format/name hygiene/web/desktop and four browser tests without retries. The
expanded three-width journeys include keyboard metric changes, CSV bytes,
custom/invalid/empty ranges, failure/retry with unchanged failure timestamp,
reload preferences, scoped message counts and the visible post-tool interruption.
The fourth test preserves the previous three-width cost-share/accessibility
regression. Nine registered states complete: 27 layouts / zero findings,
92 distinct enabled controls / zero failures; six disabled excluded.

The initial timestamp assertion compared rendered inner text to DOM text content;
it now reads and compares the same text representation, retaining the exact
unchanged-timestamp requirement. The old SSE usage test now asserts the added
completeness fields with exact equality instead of dropping that assertion.
Final own-app screenshots were inspected at all three widths. The rebuilt web
bundle is byte-identical to the audited bundle. Existing PNG evidence is intact.

Three host-applied delegated review passes are complete with no open valid
High/Critical/Medium finding in this changed scope. Rule resolution is not an
independent verdict. Changed-file hashes and exact-head hosted status are
recorded separately; hosted PASS is not inferred from these local receipts.

Boundaries retained: skill attribution, authoritative balance/invoices and
non-delivery direct-model calls are unavailable. Browser/HTTP fixtures are local;
no provider account, paid request, native-speaker or independent security
acceptance is inferred. Existing Credits controls and earlier evidence files
are preserved. The private-value comparison command could not initialize in
this checkout and did not claim clearance; name hygiene is a separate gate.
