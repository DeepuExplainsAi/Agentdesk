# Batch 25 K1 k1a: stopped partial wrap (not reproduced)

Run: scripts/r19-21/batch25-k1-live-check.mts repro (all 10 checks PASS at 1440 and 390).
- The stopped partial is 120 characters (three 40-character chunks), shownChars=120. It ends mid-word ("the stopped sta") because the fake provider breaks there, not because of CSS.
- Computed chain at 1440: .message-text white-space pre-wrap, overflow-wrap anywhere, overflow visible, width 762px. No line clamp, no nowrap, no fixed height in any stylesheet for the bubble.
- 1440: the 120-character partial fits on one line of the bubble width (screen batch25-k1-1440-stopped-repro.png).
- 390: the same partial wraps onto three lines inside the bubble (screen batch25-k1-390-stopped-repro.png).
Verdict: the wrap behaves at both sizes; the earlier k1a observation came from the provider cut point, not a CSS clip. Row closed as not reproduced; the K1 check is the guard.
