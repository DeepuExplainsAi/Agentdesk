# Findings

## Review findings (verified against code at 9175072)
- RV-01 runner error: server/runner.ts L781-783 neutral text; tests/batch25-persistent-error-text.test.ts passes.
- RV-02 approval question: server/agent-tools.ts L174-193 keeps host or short kind/ref only; tests/batch25-permission-question-text.test.ts passes.
- RV-03 worker retirement: server/provider-pool.ts L260-264, L299-302, L316-319; tests/batch25-pool-retire-before-successor.test.ts and the provider-pool tests pass.
- RV-04 sign-out: src/session-end.ts and src/browserFailedMessages.ts endSessionAfter; tests/batch25-session-end-clears.test.ts passes.
- RV-05 E1 script: scripts/r19-21/batch25-e1-question-check.mts ends with process.exit(ok ? 0 : 1); NOT REPRODUCED is only in scripts/r19-21/b5-verdict.mjs (its own test exists).
- RV-06 audit scrub: server/audit.ts L26-30; tests/batch25-audit-apostrophe.test.ts covers storage and export, including the adjacent quoted URL.
- RV-07 Vault focus: fieldset guard at src/components/Knowledge.tsx L897 (disabled when saving or applied). Live check scripts/r19-21/batch25-r7-vault-focus-check.mts needs Chromium, not installed. Blocked.
- RV-08 status region: src/components/PendingQuestionTabs.tsx L18-27, always mounted, polite, atomic, no focus call.
- RV-09 hint: r16QuestionKeys in src/locales/*.json names the first pending question with the up arrow and 1 to 4 (ja uses 1〜4).

## Environment
- No Chromium. Playwright is installed but cannot fetch a browser. Live browser checks cannot run here.
- Node-only vitest (no jsdom). Component rendering tests are not available without a new dependency; source-level guard tests are used instead and are labelled as guards.
- Workspace checkout /home/user/Agentdesk is stale (local 1659170); all work is in /tmp/loop, a clean clone of origin.
