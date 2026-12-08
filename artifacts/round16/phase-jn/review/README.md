# J–N local evidence checkpoint

PR #4 remains **draft**. The owner alone decides whether to merge. This is not a
merge-ready declaration: post-review full layout/control and exact-final-head
hosted verification are still in progress.

## Reproduce

```sh
npm ci
npm run format:check
npm test
npm run test:depth:offline
npm run build
npm run desktop:build
npx playwright test tests/e2e/{providers-phase,response-style,import-phase,vault-phase,phase-questions,phase-refresh,phase-sidebar,browser-teaching,workflow-steps,usage-accounting,questions}.spec.ts --retries=0 --output=.agentdesk/your-fresh-run/browser
npx tsx scripts/layout-audit.ts --output=.agentdesk/your-fresh-run/layout
npx tsx scripts/click-audit.ts --output=.agentdesk/your-fresh-run/controls
```

Run gates sequentially. Do not rebuild while a browser audit is running. Browser,
provider, login and command tests use disposable local fixtures; do not substitute
a production workspace or real account credentials.

## Current local gates

| Gate                            | Receipt                                                                  | Result                                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Units/contracts                 | [units.txt](units.txt)                                                   | 339 tests / 65 files PASS                                                                                  |
| Offline contracts               | [offline.txt](offline.txt)                                               | 37 PASS                                                                                                    |
| Web / desktop build             | [web-build.txt](web-build.txt), [desktop-build.txt](desktop-build.txt)   | PASS                                                                                                       |
| Browser journeys                | [browser.txt](browser.txt)                                               | 36 PASS, no retries; 1440/1024/390 widths                                                                  |
| Earlier full layout             | [layout-before-review-fixes.json](layout-before-review-fixes.json)       | 717 combinations, zero findings; not the final post-review run                                             |
| Full control discoveries        | [controls-before-review-fixes.json](controls-before-review-fixes.json)   | Complete 239-state / 1,285-enabled-control run, two failures retained                                      |
| Focused helper correction       | [helper-controls.json](helper-controls.json)                             | 63 enabled controls / zero failures                                                                        |
| Focused secure-input correction | [secure-input-control-outcomes.json](secure-input-control-outcomes.json) | State-specific zero-error outcomes; source run's earlier helper failure is not omitted from its scope note |
| Post-review full layout/control | Pending                                                                  | Do not infer PASS from focused reruns                                                                      |
| Delegated host inspection       | [OCR.md](OCR.md)                                                         | Third loop: no remaining High/Critical/Medium in inspected changes; not an independent automated verdict   |

Text log copies normalize ANSI escape sequences and trailing whitespace only.
Original tool output and previous captures remain preserved in the private working
receipt directory. The tracked evidence is available in a fresh checkout.

## Behavior-derived coverage and explicit boundaries

| area                                                              | PASS/FAIL/STUB       | how to run                                                                                                                                                                                                                             | OCR                        |
| ----------------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| J — local providers                                               | PASS (local)         | Providers: custom endpoint create/error/retry, defaults/reload, enabled/assigned-model guard, search/discovery, command-manager refresh. `providers-phase.spec.ts`, `providers.test.ts`.                                               | Host-inspected loop 3      |
| J — vendor runtimes, OAuth/code/QR and independent model switches | STUB                 | Disabled registry/model-switch boundary; see [runtime integration](../../../../GAPS.md#jn-provider-runtime) and [model catalog](../../../../GAPS.md#jn-provider-model-switches). No fake connection.                                   | Explicit boundary reviewed |
| K — settings shells and local controls                            | PASS (local)         | Search personal/workspace settings, bottom shell toggle, three-width registered layouts; phone close/focus journey in `phase-sidebar.spec.ts`.                                                                                         | Host-inspected loop 3      |
| K — paid credits/rewards/native pairing                           | STUB                 | Visible unavailable account features; [commercial integrations](../../../../GAPS.md#jn-commercial). Local usage charts and browser grants are not these services.                                                                      | Explicit boundary reviewed |
| L — response style                                                | PASS (local)         | Workspace Personality: persist live/final; streamed HTTP fixture proves narration and in-app dock stripe change without discarding final/error/question data. `response-style.spec.ts`.                                                | Host-inspected loop 3      |
| L — vault metadata and host-approved login                        | PASS (local)         | Typed tabs/counts/New split; save/refresh-only recovery; secure input uses exact-origin host approval rather than agent-readable values. `vault-phase.spec.ts`, secure-input audit.                                                    | Host-inspected loop 3      |
| L — agent-readable key files                                      | STUB                 | Disabled API-key file/grant capability; [key-file extension](../../../../GAPS.md#jn-key-files).                                                                                                                                        | Explicit boundary reviewed |
| L — local JSON import                                             | PASS (local)         | Fresh destination: invalid input, preview settings/items without writes, cancel, apply/revalidation, refresh-only recovery, reload. `import-phase.spec.ts`, `import-preview.test.ts`.                                                  | Host-inspected loop 3      |
| L — converters and live transfer                                  | STUB                 | Disabled folder/ZIP/cloud converters and separate transfer wizard; [converters](../../../../GAPS.md#jn-import-converters), [network transfer](../../../../GAPS.md#jn-network-transfer).                                                | Explicit boundary reviewed |
| M — in-app dock signals                                           | PASS (local)         | Actual working/needs-you state and navigation; final style suppresses only working stripe. `response-style.spec.ts`, registered controls.                                                                                              | Host-inspected loop 3      |
| M — separate native dock/island                                   | STUB                 | Disabled size/opacity/display/edge/per-agent native controls; [native dock](../../../../GAPS.md#jn-native-dock). Electron/TypeScript preserved.                                                                                        | Explicit boundary reviewed |
| N — mobile/store/extension/update release feeds                   | STUB                 | Disabled distribution/pairing/release controls; [account integration](../../../../GAPS.md#jn-commercial), [release feed](../../../../GAPS.md#jn-updates). No installed-extension/native-update acceptance.                             | Explicit boundary reviewed |
| Questions                                                         | PASS (local)         | Lettered choices/hints, Skip/Done terminal states, first-question empty↑ cycle, pinned tabs over settings, polite dynamic status/focus. `questions.spec.ts`, `phase-questions.spec.ts`.                                                | Host-inspected loop 3      |
| Threads                                                           | PASS (local)         | Needs-you/Working/Waiting/Ready by conversation; busy delete disabled with explanation. `thread-activity.test.ts`, registered `phase-thread-groups`.                                                                                   | Host-inspected loop 3      |
| Coordination / active browser message                             | PASS (local fixture) | Existing authorized mention/recipient routing retained; inline send targets displayed agent, preserves an unacknowledged identity across pane remount and stays in browser. `browser-teaching.spec.ts`.                                | Host-inspected loop 3      |
| Browser recording / human handoff / replay                        | PASS (local fixture) | Persisted REC timestamp, Take over/return, local human-check pause, Back to chat, reviewed parameterized lessons and replay. `browser-teaching.spec.ts`, teaching unit tests.                                                          | Host-inspected loop 3      |
| Per-skill attributed thumbnails                                   | STUB                 | Disabled lesson capture boundary; [skill thumbnails](../../../../GAPS.md#jn-skill-thumbnails). Explicit live-tab thumbnail is a different feature.                                                                                     | Explicit boundary reviewed |
| Workflows retained behavior                                       | PASS (local fixture) | Global pause/resume, isolated run/queued skeleton/timer/Stop, typed edges, node selection/copy/duplicate/lock/delete, add/text/sticky, trigger/manual run, empty-output input chain. `workflow-steps.spec.ts`, registered full matrix. | Host-inspected loop 3      |

## Review and visual inspection

See [DISPOSITIONS.md](DISPOSITIONS.md) for all seven inline findings, the three
summary findings, their regressions and the registered-audit discoveries.

Representative current screenshots were opened and inspected, not just generated:
provider detail at 1440, import/settings at 1024, and question/settings, inline
browser messaging and typed vault at 390. They are in [screenshots/](screenshots/).
No reference-product image/frame/asset is included. Owner-supplied recordings were
reviewed privately for behavior only; no native/live/provider-quality acceptance
is inferred from them.
