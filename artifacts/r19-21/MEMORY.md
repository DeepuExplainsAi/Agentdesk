# Memory (always loaded) — R19 + R20 + R21 batch

- Goal: the batch in the user's last message; closures C1–C3 first; then R19, R20, R21.
- Branch: the branch named in the session note (PR #4 draft). Push only to that branch.
- Current item: see artifacts/r19-21/progress.md (last block).
- Run command: `bash scripts/r19-21/init.sh` (build, start app on fresh data dir, basic check).
- Feature list: artifacts/r19-21/feature-list.json (passes/evidence only change).
- Notes per topic: artifacts/r19-21/notes/<topic>-<date>.md. Raw logs: artifacts/r19-21/logs/.
- Secrets: none in notes. Desktop master key lives in the OS store via safeStorage.
- Naming: this batch's R19–R21 are not the roadmap PACK 4–6 labels in plans/feature-packs-r16-r25.md.
