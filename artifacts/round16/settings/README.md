# R16 E — scoped agent settings checkpoint

Extends the existing editor, knowledge store, provider registry and ordered
failover runner. No parallel configuration store or invented model-price catalog.

## Implemented behavior

- Searchable provider-grouped model picker and effort selector. Model IDs use a
  JSON pair (including separator characters), remain selected after reload, and
  unavailable saved IDs remain visible rather than silently selecting another.
- Validated per-agent chat accent and explicit voice/spoken-reply booleans,
  preserved through restart and backup. Chat accents affect actual user bubbles.
  Automatic speech reads only new completed replies in the selected chat.
- Serialized autosave with saving/saved/error state, retained draft and retry;
  existing identity, title and instructions remain independently persisted.
- Scoped disclosure counts and previews for instructions, memories, skills,
  files, tables and routines. File summaries include measured stored bytes;
  failed collection reads stay unavailable and expose retry, not a fake zero.
- Skills All/Local/Enabled filters use server-derived installation provenance;
  local revisions are shown. Creation preselects the current agent, while
  assignment, toggle and editor flows reuse existing durable skill files.
- Owner-only ordered compatible-HTTP backup editor: add, reorder, remove,
  distinct-model validation, load retry, save failure recovery and reload.
  Scope changes cannot seed a new agent's draft from a retained resource value.

## Reproduction

```sh
npm run format:check
npx vitest run tests/name-hygiene.test.ts
npm test
npm run test:depth:offline
npm run build
npm run desktop:build
npx playwright test tests/e2e/agent-settings.spec.ts tests/e2e/audit-inventory.spec.ts --retries=0
npx playwright test tests/e2e/questions.spec.ts tests/e2e/delegation.spec.ts tests/e2e/browser-teaching.spec.ts tests/e2e/conversation-panels.spec.ts --retries=0
npm run layout:audit -- --only='^(agent-(settings|model-picker|backups-.+|instructions|memories|skills(-.+)?|files|tables|routines|usage|apps|permissions|folders|advanced)|new-agent)$' --output=.agentdesk/round16/settings/layouts-reproduction
npm run click:audit -- --only='^(agent-(settings|model-picker|backups-.+|instructions|memories|skills(-.+)?|files|tables|routines|usage|apps|permissions|folders|advanced)|new-agent)$' --output=.agentdesk/round16/settings/controls-reproduction
```

Run browser jobs sequentially on resource-constrained hosts. No timeout, assertion,
coverage threshold or permission boundary was relaxed. All app state and HTTP
providers in these tests are disposable local fixtures, not real accounts.

## Evidence status

Final local receipts: **305 units / 58 files**, **37 offline contracts**, format,
name hygiene and web/desktop builds pass. **12 settings/skills/inventory browser
tests** pass with no retries; the retained A–D run adds **18 browser regressions**.
The inventory tests overlap between the two runs and must not be added as unique
coverage. **19 registered states / 57 state-viewports** have zero geometry findings.
The targeted all-control run completes all 19 states: **205 distinct enabled
controls / zero failures**, with **25 disabled controls excluded**. This is a
targeted crawl, not a whole-app or every-possible-action claim.

Small normalized gate receipts, full targeted results and selected own-app
screenshots are adjacent. Narrow settings, local-skill state, explicit chat accent,
empty/sibling backup state and the model picker were visually inspected. The
first overloaded parallel browser consolidation exceeded the unchanged deadline;
running the same set with less competing browser work passed. Earlier locator,
selection and audit failures remain separately preserved. `REVIEW.md` records the
three review passes. Exact-head hosted verification is tracked in the draft PR.

Fresh large traces/captures and intermediate failures are retained in the ignored
`.agentdesk/round16/settings/` workspace. Existing historical evidence stays at
its original paths with unchanged bytes; new regression captures were copied to
that checkpoint workspace before restoring historical bytes.

## Boundaries

Explicit per-agent voice booleans are not inherited personal defaults. Browser
speech can use vendor network services; no real microphone, offline speech engine,
provider-native audio transport, live provider/model quality, installed-extension,
native GUI or native-speaker acceptance is claimed. Automatic ordered fallback
is real; confirmation-first fallback remains a separate Coming-soon policy in
`GAPS.md`. Configured model prices/availability are not invented. Marketplace
catalog provenance uses the installation ledger; copied authored templates are
local skills, not a claim of remote signed provenance.

F–N and the later packs remain unfinished. This checkpoint is not full-round
completion or authorization to merge the draft PR.
