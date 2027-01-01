# Batch 25 review findings, captured output

## Finding 1: persistent CLI error text is neutral (fix in 3aff7a9)
Red (server/runner.ts restored to 3aff7a9~1 for one run; vitest tests/batch25-persistent-error-text.test.ts):
  FAIL  a persistent provider error event fails the turn with the neutral message, not its own text (POSIX only)
  AssertionError: expected 'token sk-LEAK-123 at 10.9.8.7' to be 'Runner reported an error'
  Tests 1 failed (1)
Green at head (same test): Tests 1 passed (1). File restored from git afterwards (git status clean for server/).
