# R16 E — changed-scope delegated review

Rules were obtained using `ocr delegate preview --format json` and explicit
`ocr delegate rule --format json <paths>`. Explicit paths include tests, documents,
CSS, catalogs and generated extension CSS even when the default preview excludes
them. These are rule-resolution receipts applied by the host agent, not an
independent model or service clean-review verdict. Solid lifecycle semantics are
reviewed by intent; no React-specific API is introduced into this application.

## Pass 1 — schemas, persistence and model identity

Inspected changed contracts, snapshot provenance, authentication and provider
handlers together with their consumers and backup behavior.

- Agent preferences are schema-validated enums/booleans; partial updates do not
  reset omitted fields. Restart and backup/restore regressions check target and
  sibling records. User-provided CSS is not accepted.
- Existing delimiter-based model pairs could corrupt valid configured model IDs.
  A JSON pair preserves both identifiers exactly. The rendered reload regression
  also caught selected-option initialization: a mount-time assignment did not
  solve it; reactive selected options and an unavailable saved-ID fallback did.
  Earlier failing traces remain preserved. No timeout or assertion was relaxed.
- Backup list/write remain owner-only, require an existing agent and reuse the
  compatible enabled-provider validation. Distinct-model validation prevents an
  ambiguous repeated fallback order. Tests cover owner/admin/member/read-only
  authorization, invalid entries, restart, ordering and sibling isolation.
- Skill origin is derived from installation records. A stored/client provenance
  claim cannot turn authored content into a catalog installation. Local revision
  and installed-origin tests use actual knowledge files and the catalog ledger.

## Pass 2 — asynchronous UI and rendered regressions

Inspected editor autosave, resource lifetimes, voice lifecycle, navigation,
scoped knowledge, CSS and all added locale entries.

- Serialized autosave retains failed drafts, displays an error and retries with
  the current revision instead of treating a dispatched request as saved.
- Backup resources can retain old source values. The guarded saved-model view
  refuses a previous agent's list during a scope change. Failed loads remain
  unavailable, not a fake empty successful configuration; retry is labelled as
  retry. Save errors preserve order and draft; controls disable while saving.
- Memories and their new-item form keep the supplied agent scope; the panel
  remounts scoped memories on an agent change. Skills reuse assignment validation,
  local/catalog filtering, revisioned files and enabled state.
- File units come from authorized stored records. No catch path invents zero
  records or zero bytes. Other collection counts use their existing scoped data.
- Dictation callbacks arriving after cancellation are ignored. Automatic speech
  seeds its seen-message set on conversation change and does not replay old
  history or speak over an active conversation session. Missing browser speech
  support remains explicit rather than a native/offline capability claim.
- Full units caught an unlocalized static revision prefix and stale generated
  companion CSS. The revision is now dynamic and generated CSS equals the single
  authored token source; the strict tests were not weakened.
- The registered crawl found native radio names concatenating block-separated
  title/hint text. Inventory now reads rendered label text, including multiple
  labels; the new rendered regression replaces the DOM node before locating and
  checking it by the inventoried accessible name. The interrupted failing crawl
  is retained separately, not counted as successful coverage.

## Pass 3 — final publication inspection

Final source inspection and all local gates pass. The final rule-resolution
manifest covers every non-image changed path explicitly, including default-excluded
tests, catalogs, documents and gate receipts. Own-app PNGs are visually inspected,
not described as text-rule-reviewed images. No open High/Critical/Medium finding
remains in this changed scope after these three host-applied passes.

The final rendered set passes 12 tests without retries; 18 prior-feature browser
regressions also pass (inventory overlap is not counted twice). The layout and
control reports are complete, not partial: 57 combinations / zero findings and
205 enabled controls / zero failures, 25 disabled excluded. The overloaded
parallel consolidation failure is retained; the unchanged tests passed with less
competing browser work. Historical screenshots retain their original bytes and
new captures remain copied separately.

No additional external review was requested beyond the previously documented
three-loop cap. Retrieved PR state still has all 34 threads resolved; there is no
later actionable review than the existing disposition ledger. Hosted verification
is separate and must be green on the published exact head, not inferred from
these local receipts. Delegation manifests are rule-resolution receipts, not
independent automated verdicts.

The local receipts do not establish real-provider, real-account, native microphone,
installed-extension, native GUI or native-speaker acceptance. Unsupported advanced
policies stay in `GAPS.md`; later sections are not marked complete here.
