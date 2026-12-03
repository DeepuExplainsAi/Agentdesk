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
