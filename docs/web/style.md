# Exeetqi web style (design authority for `site/`)

**Concept: Custody Tag.** An evidence-room logic: every claim is a tagged item with a number, an owner and a receipt. Industrial-Swiss composition (visible 12-column grid, huge condensed headlines, small flush-left captions) with a kraft evidence-tag accent. Verdicts are shape-coded; success is *ink*, not green.

## Type (self-hosted, OFL)
- **Archivo Variable** (wght 100-900, wdth 62-125). Display: wdth 70, wght 800, uppercase, tracking -0.015em, line-height 0.92. Body: wdth 100, wght 400/500, 17/1.55 (16/1.5 below 640 px).
- **Martian Mono** 400/500: labels, hashes, folios. 11-13 px uppercase labels, tracking +0.08em. Hashes 13 px.
- Scale (px): 11, 13, 15, 17, 22, 32, 52, 88, clamp(64, 11vw, 168) for page titles. Weights used: 400, 500, 800.
- Fallbacks: `Archivo, "Helvetica Neue", Arial, sans-serif`; mono `"Martian Mono", ui-monospace, Menlo, Consolas, monospace`.

## Colour (contrast measured against WCAG formula, see UI QA)
| Token | Hex | Role |
|---|---|---|
| `--bg` concrete | #E7E5DF | page |
| `--sheet` | #F4F3EF | raised surfaces |
| `--ink` | #0D0D0C | text, rules, success fill |
| `--ink-2` | #4A4A45 | secondary text (>= 7:1 on bg) |
| `--line` | #B8B5AB | hairlines |
| `--tag` kraft | #D9B26A | the one brand accent: tag fills, active nav, highlights (ink text only) |
| `--fail` | #C8300B | failure only; white text on it >= 5:1 |
| `--graphite` | #1B1B19 | inverted blocks (limits, footer) |
Success never uses green. Teal, purple and gradients are banned.

## Status system (shape + text + icon; colour is redundant)
VERIFIED / REPRODUCED: solid ink, white check. VALID / ATTESTED: bone fill, double ink ring, check. FAIL: red hatch, thick border, cross. UNVERIFIED: dashed ink outline, "?". NOT RUN: dotted grey outline, dash.

## Space, grid, shape
Spacing 4/8/12/16/24/32/48/64/96/144. Container 1360 max, 24 px gutter (16 below 640). 12 columns, 24 gap. Radii 0 everywhere except the tag punch-hole (full circle) and focus ring. Borders: 1 px `--line` hairlines, 2 px ink section rules. No shadows; depth comes from rules and inverted blocks.
Breakpoints: 640, 960, 1280.

## Components
- **Header:** 72 px, sticky, `--bg` with 1 px bottom rule that darkens on scroll; wordmark (condensed, with punch-hole mark), numbered nav `01 Overview ... 06 Limits` (active = kraft tag), right: "Verify" (ink button) and "Source" (text link, external). Below 960 px: wordmark + a 44 px menu button.
- **Mobile menu:** full-height Radix Dialog panel sliding from the right (180 ms), huge numbered links, close button, Esc closes, focus trapped and restored, closes on navigation, body scroll locked by Radix.
- **Buttons:** 44 px min, square, mono 12 px uppercase; primary ink fill, secondary 2 px ink outline; hover inverts; focus: 3 px ink ring with 3 px concrete gap.
- **Tag (artifact):** sheet fill, 2 px ink border, punch-hole circle top-left, mono header line, field rows.
- **Footer:** graphite, giant clipped wordmark, four link groups (Product, Evidence, Source, Limits), one-line testnet notice, licence.
## Motion
120-200 ms ease-out only: nav tag slide, menu panel, tab underline, hash copy confirmation, a single line-draw on the chain strip when it first enters view (CSS, 600 ms). Reveal: 8 px fade-up once, 180 ms. `prefers-reduced-motion`: all transitions and the line-draw disabled.
## Accessibility
4.5:1 text, 3:1 UI, visible focus, 44 px targets (inline sentence links exempt), landmarks, skip link, no colour-only status, keyboard-operable menu/tabs/collapsibles, print stylesheet.
## Banned
Gradients, glow, glass, purple/teal/green success, rounded cards, three-column icon grids, stock imagery, emoji, fake metrics/testimonials/logos, decorative floating shapes, parallax.
