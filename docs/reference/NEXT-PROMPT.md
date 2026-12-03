Round 2: close the visual gaps.
1. Run: git fetch origin docs-reference:refs/remotes/origin/docs-reference && git checkout origin/docs-reference -- docs/reference
   Full-size screens are in docs/reference/full/ui-tour (90, 12 sections) and docs/reference/full/real-run (65, 13 folders).
2. First: remove the "Your agents, in Chrome / Add to Chrome" promo card from the UI (we have no extension), or mark it Coming soon. Confirm avatars are original shapes (12 distinct silhouettes, not traced from the screenshots). Then open docs/PARITY.md and its "Resume here" note; raise the lowest rows first (settings tabs at 15-30%, onboarding 45%, profile, server menu).
   Also open docs/PARITY.md. For every row not marked "match", open the full-size screens of that section (not the contact sheet), compare pixel by pixel in your head: layout, spacing, colors, font sizes, icon placement, labels, hover/active/empty states, dialogs, and what each button does.
3. Fix one section at a time in this order: onboarding/sign-in, main interface, left rail pages, sidebar and agent list, agent create/edit, chat and composer, side panel (browser/files), settings, server/team. After each section: Playwright screenshot, update docs/PARITY.md, commit.
4. Skills, settings and agent-to-agent pages must follow the spec behaviour. Missing behaviour = Coming soon stub + GAPS.md line.
5. Do not copy OpenBot name, logo, avatars or the email in the screenshots. Never bundle docs/reference in the app or build output. Keep OPENROUTER_API_KEY only in the gitignored .env.
6. When done, update PROGRESS.md honestly (parity % per screen, remaining gaps), run all tests, and stop. Do not merge or open a new PR.
7. Theming: every color, font, radius, spacing and shadow must come from ONE design-token file (CSS variables). No hard-coded colors in components. Logo, icons and avatars must live in one assets folder so they can be swapped later. Do not change the look now; only make it swappable.
