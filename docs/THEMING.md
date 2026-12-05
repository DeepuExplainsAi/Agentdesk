# Change AgentDesk's theme in under ten minutes

## One source of design values

`src/tokens.css` is the **only application design-token file**. It is loaded before the structural styles in `src/index.tsx`. All palette literals, CSS font families/weights/sizes, radii, spacing/dimensions, shadows and fixed layout transforms live there. The three structural stylesheets (`styles.css`, `parity.css`, `refinements.css`) consume variables; they do not define a second palette. CSS-wide keywords such as `inherit` stay as keywords because storing `inherit` in a root custom property changes its CSS semantics.

The migration preserves the audited reference layouts rather than deleting historical overrides. `--design-*` values are shared compound compatibility tokens (for example a four-sided padding); `--local-design-*` declarations are element-scoped formulas. Scoped formulas must stay on their selector: avatar hue, marketplace hue and computed element sizes cannot resolve on `:root` without losing per-element input. They still live in the **same token file**. Responsive viewport breakpoints and SVG/path coordinates are structural constraints/artwork, not a parallel design palette. User-selected hue, saved accent, activity intensity and canvas node/pan positions are runtime data; components supply those inputs, not fixed paint formulas.

## 1. Palette (three minutes)

Open the first `:root` block in `src/tokens.css`. Search these semantic entries:

| Token                            | Purpose                       |
| -------------------------------- | ----------------------------- |
| `--surface-canvas`               | Calendar/conversation surface |
| `--surface-rail`                 | Outer navigation              |
| `--surface-popover`              | Model/server/pins menus       |
| `--surface-raised`               | Cards/raised surfaces         |
| `--surface-control`              | Inputs and row boundaries     |
| `--text-primary`, `--text-muted` | Primary/muted labels          |
| `--accent-primary`               | Default chat accent           |
| `--brand-primary`                | Original logo color           |

Edit their values **in that file**, then adjust the neighboring `--color-*` compatibility shades as desired. Those named hex suffixes are stable identifiers, not a requirement to keep their original value. For a complete palette replacement, search the token file for the old shade and change its declaration once. Do not paste new colors into a component or structural CSS. A user's existing saved chat accent intentionally overrides the default; choose a new accent in Appearance or use a fresh workspace to review the default.

## 2. Font and density (two minutes)

Change `--font-body` and `--font-legacy` in the same file (both can use the same stack). Inter Variable is locally bundled from its licensed package; no remote font requests. Add a new licensed local font import in `src/index.tsx` if needed. `--size-*` values are shared dimensions; edit an individual `--design-*` compound if only one padding/radius arrangement should change. To find a consumer, search for that variable name in `src/*.css`. Do not indiscriminately change a shared size if you only want to alter one control. Shadows and outline/border formulas are also in this file.

## 3. Logo / icons / avatars (two minutes)

All identity artwork lives in **`src/assets/`**:

- `Logo.tsx`: one original mark used by onboarding and the rail. Replace its markup (or import your own SVG from this folder); retain the `logo-symbol` class and accessible parent labels. Style its paint/size using `tokens.css`, not inline literals.
- `Icon.tsx`: the central icon registry and stroke token. Generic dependency icons are accessed only through this registry.
- `Avatar.tsx` and `avatar-shapes.ts`: the original twelve deterministic silhouettes and renderer. Shape IDs 0–11 are persisted, so keep their stable meaning or migrate stored IDs deliberately.
- `src/components/Icon.tsx` and `Avatar.tsx` are compatibility re-exports, not separate artwork.

Do not use reference screenshots as runtime assets. No downloaded logo, traced avatar or screenshot identity is part of the UI.

## 4. Verify (two minutes)

```sh
npx vitest run tests/theming.test.ts tests/avatar.test.ts
npm run build
npm run test:e2e
```

The theming test rejects hex literals and functional color expressions in application/server/shared source and the HTML entry point outside `tokens.css`, and checks CSS design declarations use variables. It also verifies the central assets entry points. Review the app at desktop and narrow widths: themeability does not by itself certify color contrast or exact pixel parity.

The standalone browser playground HTML also lives in `src/assets/`. The server injects the same token file into that isolated page; there is no second embedded CSS palette. New workspace accents default to a CSS token reference, while explicit user choices remain validated color data.

Round 4 account/integration/server layouts use `src/round4.css` for structure and consume only `src/tokens.css` design values. The existing source-color and CSS-design-value guards cover this stylesheet too. No reference image is a runtime asset.

## Original token set (Round 9)

The final `ORIGINAL HARBOR TOKEN SWAP` section is the default visual layer. It maps the compatibility shades to tidal slate and parchment, with copper, sea and moss accents. Persisted accent IDs remain stable for compatibility; their labels are not a claim about the actual new hue. Layout, density, borders, elevation, typography and bubble paint live in this one stylesheet. New headings consume the bundled Newsreader Variable face and body text consumes Manrope Variable; licenses are in `docs/font-licenses/`. The older bundled font remains only for the reversible comparison layer. No remote font request is made.

For an in-browser comparison, set `document.documentElement.dataset.design = 'classic'`; remove that attribute to restore the default. This changes CSS token selection only, not workspace records, event handlers, providers, queueing or permissions. `tests/e2e/round9.spec.ts` exercises this flip and theme/size accessibility and geometry. Its executed coverage/results are recorded in QA, not inferred from the existence of the test.

The folded beacon, etched-enamel avatar geometry and shared filled-active icon treatment are original artwork. Mark and wordmark SVGs are in `public/`; favicon and PWA icons derive from the same identity. `desktop/icon.ts` reads the three identity palette tokens when generating raster icons; `scripts/reach-assets.ts` regenerates both PWA and desktop assets. The tray resizes the generated icon instead of retaining an older independent mark. Avatar faces and textures use a stable hash of the supplied agent ID; saved hue and shape overrides remain intact. Artwork does not duplicate the old generator.

## Script coverage and later audit fixes

The locally bundled Devanagari variable font provides Hindi glyph coverage after Manrope/Newsreader in the font stacks. Its license is stored in `docs/font-licenses/Devanagari-OFL.txt`. No font is fetched by the browser. Thread-strip labels retain intrinsic width and scroll instead of overlapping at tablet width. The latest focused15-state/viewport audit passed; final full-registry acceptance remains pending. The earlier36-case classic/new flip passed both themes, all three sizes and three surfaces; later changes require the final repeat.

The toolbar segment buttons also retain intrinsic label width through the token file; existing strips scroll instead of shrinking Spanish/German/Hindi filters into neighboring text. The expanded all4locale/2width journey exposed the Spanish vault overlap and passes after this correction. No command values or handlers change with this rule. Current full browser repeat passes40tests, including the36-case classic/modern flip; full525capture acceptance passes0findings, with525unique files present. Desktop appearance, tablet permissions and narrow secure-input samples were reviewed; no claim of manually reviewing every capture.

## Continuation surfaces

The task-preview stack has a token-defined bounded scrolling region so multiple pending tasks do not displace the composer off screen. Each checklist wraps task text and retains normal keyboard-scrollable approve/cancel buttons. Onboarding’s existing language-choice treatment now wraps four real keyboard-activatable choices; the selected mark uses the existing icon wrapper. All new design declarations live in `src/tokens.css`; components contain behavior/catalog bindings only. Focused12state/viewport checks pass; full final-source3dcc186 acceptance is534/534captures0findings, with every exact registry/size pair and unique nonempty file validated. Full43browser tests pass, including classic/modern flip and all-new-state three-width axe/geometry with two simultaneous previews. Desktop/narrow continuation captures were sampled (paths in artifacts/round9-verification.json); not all534images were manually reviewed. The earlier525-capture figures above are historical. No design declarations moved outside tokens or new behavioral redesign was introduced for verification.
