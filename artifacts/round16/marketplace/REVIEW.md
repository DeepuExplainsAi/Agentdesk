# R16 I — changed-scope delegated review

OCR delegation supplies explicit-path rules. The host applies them to the
existing Solid components, backend commands, catalogs, tests and receipts. This
is not an independent reviewer or a remote security verdict. Existing template
and connection stores are reused; no duplicate marketplace service is added.

## Pass 1 — install identity and recoverable actions

Five simultaneous agent-template installs originally created five agents. The
new concurrency regression failed before the fix. A per-Core, per-template
in-flight Promise now coalesces those requests into one persisted agent and
installation record. The existing persisted-record check still provides restart
idempotence. The in-flight entry is released on failure as well as success, and
a separate failed-create/retry regression passes. No global cross-workspace
cache, request timeout increase or weakened agent-count assertion is used.

UI install actions have a busy guard and visible error/retry; existing installed
agents open rather than duplicate. Skill assignment keeps its dialog/target on
failure and confirms persisted agent grants after retry/reload. Pending dialogs
cannot be dismissed or retargeted while their submitted request is held, so a
late success cannot clear a newer dialog draft. The held-request test exercises
that boundary, including Escape and disabled controls.

Custom connections still use the owner-granted existing bounded HTTP/argv runner
and encrypted credential mechanism. Local verification invokes only the test
runtime's version command, not a private executable or external account. Form
inputs remain on JSON/server failure, credential input clears only on success,
and controls are guarded during pending mutations. Loading has an explicit
alert/retry, sequence guard and unmount guard. Current rows survive a failed
reload in the mounted component; no cloud/live external-account claim is made.

## Pass 2 — focus, selection and responsive navigation

The old Add custom action searched the document by an English label. Its German
rendered regression failed before the component-owned field reference replaced
that lookup. Configure also uses its own endpoint reference. An explicit Add
custom request focuses the form; returning to Apps must not replay an old focus
request. That second regression also failed before resetting the request on tab
changes. The original helpful configuration notice is retained.

The multi-step journey exposed a selected grant reverting to the placeholder
when refreshed snapshots recreated option nodes. It prevented a valid retry.
Explicit selected bindings now retain the actual agent grant and skill target
across snapshot updates; the journey verifies that value before retry.

A registered layout run found form focus scrolling the main header outside the
viewport. The catalog's percentage minimum height forced it past its flex sibling.
A zero minimum restores the intended inner scrolling region. Its focused German
journey asserts the header stays in view. Category count labels also exposed
narrow-screen overlapping segment text. Buttons now wrap at intrinsic widths;
the three-width targeted category/form/install-error regression has zero findings.

Search, selected tab and category persist by authenticated identity. Invalid
saved tabs/categories fall back to actual catalog categories. Search/category
reset and empty results are explicit for apps, agents and skills. App group counts
reflect the real catalog under the current search. Skills receive metadata
categories for the existing authored content, not invented remote packages.
External service cards remain disabled; no unsupported Connect action succeeds.
A suspected disabled-connection status bug was rebutted by execution: validated
connection saves drop old success metadata. A new baseline-passing contract
asserts that disabling/re-enabling alone stays untested until another actual
version invocation. An initial expectation that re-enabling retained success was
wrong and is preserved privately; no unnecessary backend change was made.

## Pass 3 — catalog compatibility and evidence

The existing versioned local-catalog install/update/uninstall regression retains
all assertions, including accessibility, geometry, reload and unchanged delivery
count at three widths. Its new screenshots use the test output directory instead
of overwriting historical round-12 PNGs. Earlier evidence is preserved.

Audit replay clears only Marketplace preferences before constructing each named
fixture state. Real preference persistence is tested by the dedicated browser
journeys, not inferred from the replay setup. Registered error fixtures fail once
and then permit actual retry. Earlier failures remain separate from the fresh
complete final matrix; no assertion/geometry threshold or timeout was relaxed.

The PR review snapshot still has 34 resolved threads / 74 inline comments.
Bodies and resolution states are identical to the preceding reviewed checkpoint;
no new bot review summary or conversation finding was present at review time.
The previous comment-by-comment triage therefore remains applicable.

Final counts and command receipts accompany README.md, controls.json and
layouts.json. Changed files receive explicit delegated rules and content hashes.
Hosted status is verified separately at the pushed head. There is no claim of
remote catalog signatures, external account/OAuth success, paid requests, native
GUI, hostile multi-tenant isolation, native-speaker acceptance or private-value
clearance. Three host-applied passes do not establish those boundaries.
