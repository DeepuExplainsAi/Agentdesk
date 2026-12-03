# Task: visual parity pass (do this before any new feature)

The first build was made without seeing the reference, so the look is off. Fix that now.

1. Open every image in docs/reference (36 contact sheets, 6 screens each, filename printed above each screen). Read DESIGN-TOKENS.md.
2. Make a table in docs/PARITY.md: screen | what the reference shows | what our app shows | fix. Cover: sign-in/onboarding, main interface, left rail and pages, sidebar/agent list, agent create/edit, chat and message, side panel (browser/files), settings, server/team.
3. Run the app, take a screenshot per screen (Playwright), compare with the sheet, fix layout, spacing, colors, fonts, icons placement, button labels and behaviour. Repeat until each screen matches.
4. Rules: original code, original logo/name/avatars. Do not copy OpenBot's name, logo, or the email visible in screenshots. Never import or bundle docs/reference images in the app (keep them out of the build output). Missing behaviour: Coming soon stub + line in GAPS.md.
5. Provider: use OpenRouter for real model replies. The key is in a local .env (OPENROUTER_API_KEY), which must be gitignored. Never commit, log or print it. Keep the mock provider as fallback when the key is absent.
6. Update PROGRESS.md with parity % per screen. Commit often.
