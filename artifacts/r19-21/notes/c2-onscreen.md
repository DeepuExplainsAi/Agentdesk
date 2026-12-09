# C2 on-screen check

Run: npx tsx scripts/r19-21/c2-check.mts

- api: own ready line for port 35103; web port 36929 chosen free
- web: own dev-server line for its port
- fresh profile: owner created through the first-run form
- onboarding left through "Use my AI subscription"
- setup: CLI runner saved (id runner-616522d9-b610-4a73-8ac8-438feba94d29)
- on screen (fresh profile): held-lease line and "Release held lease" button shown
- release row: actor=user-78c416de-cd0d-4d11-9bd1-524e78fbdeb8 target=runner-616522d9-b610-4a73-8ac8-438feba94d29 decision=allowed; problems=[]
- held again before restart
- api restarted on port 35103: its own ready line
- after restart mid-hold: "Release held lease" count = 0 (expected 0)

Result: PASS
