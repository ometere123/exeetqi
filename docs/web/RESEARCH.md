# Website research (what was actually opened, 2026-12-01)

**Access:** www.framer.com returns HTTP 429 to plain HTTP clients but opened in a real browser (Playwright/Chromium). Template preview hosts were blocked until the sandbox allowlist was extended (with approval); several previews (Platform, Augment, Korda, Tessera Dev) still rendered blank or were not inspected, so they are not cited. siteinspire.com answered 429 and was not viewed. fontsinuse.com, recent.design, are.na, realtimecolors.com, 21st.dev and tweakcn.com returned their homepages (read as text only); ui.shadcn.com component source was read from raw.githubusercontent.com. The GitHub skill repositories were not opened. Nothing below is invented; where a source was not read it is not used.

## Framer Marketplace: categories browsed
Templates index; categories software, fintech, architecture, documentation (28 templates listed in each). Detail pages and live previews opened for: Fuse, Neue Grafik Arch, Kendi (rendered); Platform, Augment, Korda, Tessera Dev, Systematic (detail pages read, previews blank or absent).

## Three references
### 1. Neue Grafik Arch (architecture portfolio, free) — https://www.framer.com/marketplace/templates/neue-grafik-arch/ · preview https://neuegrafikarchitecture.framer.website/
- Distinct: one oversized, tightly tracked grotesque headline offset on the grid beside a huge numeral "01"; everything else is small, flush-left, same size.
- Principle: hierarchy by scale alone, on a visible column grid, with almost no decoration.
- Translates: folio numerals, offset headline, a bottom caption row of four columns, a header of wordmark / four links / one right label.
- Does not fit: its sparseness (we need dense, inspectable evidence) and photography.
- Reinterpretation: the numeral becomes a case-file / folio number; the caption row becomes the verdict line of the five dimensions.
### 2. Kendi (magazine, free) — https://www.framer.com/marketplace/templates/kendi/ · preview https://kendi.framer.media/
- Distinct: editorial index: a lead entry, then a row of entries with compact metadata (date, author, category).
- Principle: a consistent entry anatomy lets many items scan as one list.
- Translates: the event timeline as an index with one entry anatomy (folio, type, actor, hash, time); single high-contrast header action.
- Does not fit: photography-led cards, rounded image tiles, subscribe form.
- Reinterpretation: the "image" of each entry is its anchor receipt (tx, height) rather than a picture.
### 3. Fuse (fintech SaaS) — https://www.framer.com/marketplace/templates/fuse/ · preview https://fuse-fintech.framer.website/
- Distinct: the real product UI framed in a window under the headline, so the proof is the hero.
- Principle: show the working artifact immediately instead of describing it.
- Translates: the hero shows the actual verifier result for two real cases; five-item header with a quiet utility link and one dark primary action.
- Does not fit: soft gradient glow, centered stock hero, invented dashboard numbers, email capture.
- Reinterpretation: a paper "evidence tag" artifact built from `evidence/report.json` and `evidence/baseline-report.json`, with no glow and no fake metrics.

## Other references actually read
- fontsinuse.com (index by typeface, topic: Architecture, Business/Finance): confirms tight grotesques for institutional and archival work.
- recent.design (branding, print, posters categories): reinforced print-derived layouts over app chrome.
- are.na: "no algorithmic steering" plain editorial UI; restraint as a stance.
- realtimecolors.com: used the idea of judging palette on a real page; contrast measured by script instead.
- shadcn/ui source (MIT): `sheet.tsx` (Radix Dialog; focus trap, Esc, scroll lock) and `tabs.tsx`/`collapsible.tsx` (Radix) kept for behaviour; all styling replaced.
## Licences
shadcn/ui and Radix: MIT. Lucide: ISC. Fonts: Archivo (variable) and Martian Mono, SIL OFL 1.1 (via @fontsource). No Framer asset, image or layout is reused.

## Three directions considered
A. **Custody Tag** (chosen): industrial-Swiss. Concrete grey-white ground, ink black, kraft-tag accent, signal red only for failure. Condensed-to-expanded grotesque, mono labels, numbered folios, punch-hole tag motif. Fits: the product is chain of custody; the five dimensions read as tag fields.
B. Archival Register (the previous identity): cream + teal + serif. Rejected: reads as "notary", and teal/green semantics made success look like a status-page.
C. Night Instrument: dark navy + amber. Rejected: a crypto/security cliché with weak print behaviour.
