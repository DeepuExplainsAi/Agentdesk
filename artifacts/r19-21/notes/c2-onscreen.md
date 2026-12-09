# C2 on-screen check

Run: npx tsx scripts/r19-21/c2-check.mts

- api pid up on 3001; vite on 5173; data dir fresh
- fresh profile: owner created through the first-run form
- onboarding left through "Use my AI subscription"
- setup: CLI runner saved (id runner-3a9f9a88-7822-431f-886b-daf270ed0d25)
- on screen (fresh profile): held-lease line and "Release held lease" button shown
- on screen: released, line gone; audit rows for runner.lease.released: [{"actor":"user-5b339ca9-5315-49bf-b440-65b4c9288d26","target":"runner-3a9f9a88-7822-431f-886b-daf270ed0d25","outcome":"released by operator"}]
- held again before restart
- after restart mid-hold: "Release held lease" count = 0 (expected 0)

Result: PASS
