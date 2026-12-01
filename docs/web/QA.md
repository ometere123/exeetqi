# Website redesign: verification record (2026-12-01)

Identity: **Custody Tag** (see style.md). Research: RESEARCH.md. Layout: LAYOUT.md.

## Browser results (Chromium via Playwright 1.63, `site/scripts/browser-check.mjs`)
6 routes x 5 widths (1440, 1024, 768, 390, 360), screenshots in `docs/ui/screenshots/site/`:
- external requests: 0; console errors: 0
- axe (wcag2a/2aa/21a/21aa/22aa + best-practice): 0 violations on all 6 routes
- horizontal overflow: 0 at every width
- interactive targets under 44 px: 0 (inline-sentence links exempt)
- mobile menu (390 px): opens; focus moves inside; body scroll locked; Escape closes; focus returns to the trigger; selecting a link navigates and closes; scroll unlocked; no overflow
- evidence tabs: ArrowRight switches case; baseline panel shows the FAIL
- print PDFs per route generated
Lighthouse was not run (not available in this sandbox). A manual screen-reader pass was not done.

## Critique round (five genuine defects found by looking at real renders, then fixed)
1. Content hidden until scroll: a reveal animation left the case files and chain strip invisible in full-page renders and without JS. Now content is visible by default; only below-the-fold blocks start hidden, and only once JS runs; print and reduced-motion force visible.
2. Nav numerals on the kraft active tag failed contrast (ink-2 on kraft). Now ink on kraft.
3. Evidence tabs: custom panel ids broke `aria-controls`; removed so Radix's ids pair correctly. Heading order (h1 -> h3) corrected.
4. 39 px horizontal overflow between 960 and 1120 px: the six-link nav does not fit; the menu now takes over below 1120 px.
5. Footer links to `proof.html` and `report.json` were Next `Link`s that prefetched static files as routes and 404'd; now plain anchors. Also: decorative ghost numerals and footer wordmark flagged by axe contrast; numerals use ink-2, the wordmark is a CSS pseudo-element.
A second pass found no further material defects at the inspected widths.

## Before / after
`docs/ui/screenshots/critique/before-site-home-1440px.png` (Register of Evidence) vs `after-site-home-1440px-custody-tag.png`.

## Files changed
New: `docs/web/{RESEARCH,style,LAYOUT,QA}.md`, `site/lib/site.ts`, `site/lib/format.ts`, components `site-header`, `site-footer`, `case-tag`, `chain-strip`, `case-tabs`, `event-index`, `page-title`, `reveal`.
Rewritten: `site/app/{layout,page,globals.css}`, all five route pages, `components/{ui/button,stamp,hash-value,checks,dimension-ledger}`, `scripts/prebuild.mjs` (fonts), `scripts/browser-check.mjs` (menu/tab tests, scroll-through).
Removed: `shell.tsx`, `nav.tsx`, `chain-spine.tsx`. Evidence, data flow and build refusal are unchanged.
## proof.html
Restyled to the same Custody Tag tokens (Archivo + Martian Mono subsets embedded, concrete/ink/kraft palette, red hatch only for FAIL). Re-rendered from the committed `report.json` files, so the published data is unchanged. Real-output checks on 7 states x 5 widths: 0 external requests, 0 axe violations, 0 overflow, 0 small targets. Two defects found and fixed in the process: fail-check text contrast on the tinted FAIL row, and a 38 px skip link.
