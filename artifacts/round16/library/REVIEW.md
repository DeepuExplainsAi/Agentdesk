# R16 H — changed-scope delegated review

The existing message attachment store and folder metadata remain authoritative.
This is not a second file store or a claim that the later attachment-pipeline
pack is complete. OCR explicit-path delegation rules are applied by the host
agent; rule resolution is not an independent review verdict. Solid lifecycle
rules, rather than React hook syntax, govern the components.

## Pass 1 — contracts and persistence

File kind and source come from persisted attachment/message data. Folder update
time comes from the stored assignment, with message creation time for legacy
records. The seven-day scope and reserved unfiled sentinel are shared constants.
Folder mutation trims input, bounds its length and rejects the sentinel as a new
name. Invalid attachment indices cannot write metadata. Download authorization
and the existing file endpoint are reused, not replaced with host-path access.

Validated backups retain folder metadata and timestamps and accept older bundles
without this collection. Reference validation uses a message-to-attachment-count
Map, not repeated full-message searches. A red-before/green-after regression
found orphan metadata after history removal. Export now excludes references to
purged attachments, and restore rejects malformed references before mutation.
Legacy virtual folder names, including whitespace, are preserved by backup;
restore does not apply the newer mutation normalization to existing data.

## Pass 2 — rendered lifecycle and recovery

Both workspace search fields share one query. Sidebar all/recent/unfiled/agent
choices update actual attachment results; clear filters resets all scopes.
List/grid, name/update sort and identity-scoped view/filter preferences survive
reload. The agent-bound side panel cannot broaden its locked agent scope.
Actual attachment downloads remain ordinary authorized same-origin links.

Requests have sequence and unmount guards. Agent switches clear prior-agent rows
immediately; delayed prior responses cannot replace the new scope. A held-response
browser regression exercises this ordering. Failed refresh retains prior rows
with an alert and retry. Save failure retains the editable draft and leaves the
backend unchanged; successful retry and reload confirm the persisted folder.

Two genuine draft-loss regressions failed before their fixes: a successful
refresh recreated object-keyed rows, and a live attachment update cleared all
rows. Rows now use stable message/index keys, persisted updates synchronize only
pristine drafts, and same-agent live updates retain still-existing rows. Removed
attachments are pruned, while a scope switch deliberately creates a new view.

The selected rail tooltip obscured Library text and is suppressed for the
already-named destination. Three-width rendered assertions verify that boundary.
A registered layout run found the Skills import header covering the last agent
at mobile width. The header now grows/wraps instead of retaining a fixed height;
its three-width targeted regression passes, with screenshots inspected.

## Pass 3 — audit replay and truthful boundaries

The all-control crawl exposed fixture replay inheriting the empty-search state's
saved preferences and waiting for a deliberately hidden file. The fixture now
resets only Library preferences before establishing its named initial state;
the dedicated browser journey still checks real preference persistence. No app
assertion, timeout, enabled-control check or geometry threshold was relaxed.
The first concurrent audit attempt exhausted memory in the presence of stale
disposable audit servers. Those processes were stopped without deleting files;
its interrupted/failing evidence is retained and not counted as passing coverage.
Subsequent final runs are sequential and use fresh output directories.

Dashboard is a real navigable empty page, not a widget implementation. Its
widget-creation control is disabled and explicitly discloses that no agent widget
tool exists yet. The placeholder registry now includes this documented boundary
and tests both the disabled control and its GAPS entry. The later widget and
full attachment-generation/preview packs remain unfinished.

The existing global Library-shortcut regression initially had an ambiguous
status locator because a waiting-question status and the conflict toast now
coexist. It now scopes the unchanged conflict-content assertion to the actual
status toast. Conflict validation, saved keyboard binding, navigation and reload
all pass without retries; the initial failure is preserved separately.

The current PR review snapshot has 34 resolved threads / 74 inline comments;
all inline bodies and resolution states are unchanged from the preceding
checkpoint. Eight review summaries and five bot conversation bodies are also
unchanged. Their earlier triage remains applicable; no new bot finding was
silently discarded.

Final receipts and counts are recorded in README.md and the accompanying gates,
controls, layouts and changed-file manifest. Hosted status is checked separately
against the pushed head and is never inferred from local gates. No live provider,
paid account, native GUI, hostile multi-tenant, native-speaker or private-value
clearance is claimed. The catalog and name-hygiene gates are not substitutes for
those owner-only acceptance boundaries. Earlier evidence is preserved.
