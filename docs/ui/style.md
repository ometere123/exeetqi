# Exeetqi UI style (governs `packages/report`)

**Direction: "Register of Evidence".** A notarial/archival register crossed with an instrument datasheet: warm paper, ink, ruled rows, numbered folios. Chosen over (a) dark security-console (crypto/cyber cliché), (b) soft SaaS cards (generic), (c) pure monochrome terminal (hides the four-way status distinction). Fits the product: the page is a record to be inspected, five dimensions are five register lines, the chain is an ordered list, and limits are a printed notice that cannot be collapsed.

## Type
- Headings: Newsreader 600 (OFL, embedded subset), fallback Iowan Old Style, Palatino, Georgia, serif. h1 `clamp(32px,6vw,52px)/1.05`, tracking -0.01em; h2 26/1.15 (23 at ≤520px); event title 20.
- Body: system-ui stack, 16/1.55, 400. Labels 13-14.
- Data (hashes, labels, stamps): DM Mono 400/500 (OFL, embedded), 11-14 px; labels uppercase, tracking .08-.14em. `font-variant-numeric: tabular-nums` on body.

## Colour (contrast measured, WCAG formula)
| Token | Hex | Use | Ratio |
|---|---|---|---|
| paper | #F3EEE2 | page | ink on paper 12.11 |
| sheet | #FBF8F0 | cards | ink2 on sheet 7.30 |
| ink | #172F37 | text, rules (spec ink) | |
| ink2 | #41565C | secondary text | 6.69 on paper |
| teal | #0A5C57 | affirmative, links | 7.38 on sheet, 6.76 on paper |
| rust | #9A2B1C | fail | 6.63 on paper; white on #7E2013 9.99 |
| ochre | #774A00 | unverified | 7.16 on sheet |
| slate | #525C60 | not run | 5.93 on paper |
Limits panel: paper on ink 12.11; gold #E7C46A on ink 8.34. Light only (`color-scheme: light`).

## Status system (shape + text + icon; colour is redundant)
| State | Treatment |
|---|---|
| VERIFIED, REPRODUCED | solid teal fill, check icon |
| VALID, ATTESTED | paper fill, double ring, check icon (computed/claimed, not proof) |
| FAIL | rust hatch, thick border, cross icon; row gets left bar and tint; details open by default |
| UNVERIFIED | dashed ochre border, "?" icon (not checked, never "failed") |
| NOT RUN | dotted slate border, dash icon, lighter weight |
Pending/unknown events use the UNVERIFIED treatment ("Pending", "not confirmed"). Print: all stamps become ink-only borders (solid, double, dashed, dotted) so states stay distinct without colour.

## Space, grid, borders
Scale 4/8/12/16/24/32/48/64 px. Container max 1120 px, 16 px gutter (12 at ≤520). Breakpoints 860 and 520. Borders 1px hairline (#B9B09A) for rows, 2px ink for section heads, 0 radius everywhere. No shadows except the focus halo. Surfaces: paper, sheet. No gradients except the fixture banner hatch.

## Interaction
Focus: 3px ink outline, 2px offset, 6px sheet halo. Targets ≥44 px (buttons, summaries, explorer links). Hash: short form `10…6`; "Full" reveals full value (select-all on click); "Copy" with fallback; no-JS and print show the full hash. Motion: only a 120 ms background transition, disabled under `prefers-reduced-motion: reduce`.

## Data visualisation
The chain is the actual ordered event list with a ruled spine; node square = confirmed, dashed = pending, filled rust = failed. No invented metrics or decorative charts. Linkage verdicts are not drawn (page never verifies).

## Print
A4, 14 mm margin, white ground, ink only, full hashes, details expanded, banner and limits retained, rows not split.

## Prohibited
Single "verified" badge; colour-only status; green-for-everything; stock imagery; lock/shield/blockchain-cube iconography; glassmorphism; gradients as decoration; remote assets; claiming verification in the page.
