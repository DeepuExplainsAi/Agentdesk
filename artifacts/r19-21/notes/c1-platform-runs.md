# C1 — leftover scan: how to run the platform variants

Status: the macOS and Windows variants have NOT run. Do not mark C1 passing until both are recorded here.

Test file: tests/runner-leftover-scan.test.ts (the file keeps the skipped variants; nothing was removed).

## Every machine (once)
    npm ci          # Node 22 or newer (node:sqlite)

## macOS (run on a Mac, in the repo root)
    npx vitest run tests/runner-leftover-scan.test.ts --reporter=verbose
Expected: "the macOS ps scan finds a process started with the turn marker" passes.
Expected: one printed line starting "SKIPPED here (platform darwin): the Windows refusal…" and the Windows test shown as skipped.
Record: the output lines, Mac model and macOS version, Node version, commit.

## Windows (run in PowerShell in the repo root)
    npx vitest run tests/runner-leftover-scan.test.ts --reporter=verbose
Expected: "Windows has no marker scan, so CLI turns are refused before any leftover can exist" passes
(turnMarkedProcesses returns undefined; assertTurnSupported throws LIFETIME_UNSUPPORTED).
The macOS test is skipped with its SKIPPED line.
Record: the output lines, Windows version, Node version, commit.

## Still unverified after both runs
- That a clean finish on win32 does not raise GROUP_LIMITATION (turnMarkedProcesses returns undefined there).
- That refusal happens before any work starts when there is no lifetime anchor.
These need a turn run on Windows, not only the unit assertion.

## Linux (this host), last run
2 passed, 2 skipped. Skip lines printed with the reasons above.
