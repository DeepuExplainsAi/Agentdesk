# R19-6 on-screen check

Run: npx tsx scripts/r19-21/r19-6-check.mts

- stack: api and web on their own disposable ports (web 45355)
- fresh profile: owner created
- before opt-in: screen says "Anonymous usage numbers | Off. Nothing is stored or sent. | No transport is configured on this install, so nothing leaves this app. | Share anonymous numbers"
- before opt-in: server status optIn=false productNumber=0 transport=not configured
- after opt-in: screen says "Anonymous usage numbers | On. One random install id, and a count of accounts with a successful turn. | Accounts with a successful turn: 0 | No transport is configured on this install, so nothing leaves this app. | Share anonymous numbers"
- after opt-in: server status optIn=true transport=not configured

Result: PASS
