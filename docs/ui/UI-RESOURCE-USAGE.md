# UI resource usage (what was actually reachable)

Tested from the cloud container on 2026-12-01 through the egress proxy.

| Resource | Result |
|---|---|
| ui.shadcn.com, beui.dev, rareui.com, 21st.dev, tweakcn.com, fontsinuse.com, are.na, siteinspire.com, recent.design, fontinlogo.com, realtimecolors.com, nist.gov | **Blocked** (CONNECT tunnel 403). Not viewed. No screenshots or observations from them are claimed. |
| github.com (HTML), api.github.com | Blocked (403) |
| raw.githubusercontent.com | Reachable. Read shadcn-ui/ui `badge.tsx`, `button.tsx`, `LICENSE.md` (MIT) and tweakcn `README`, `LICENSE` (Apache-2.0). Read only; no code copied into `proof.html` (it uses no library). |
| registry.npmjs.org | Reachable. Installed `@fontsource/newsreader`, `@fontsource/dm-mono`, zod, vitest, tsx, subset-font, axe-core. |
| Web search | Available (secondary sources only, see below). |

## Art-direction research actually done (web search; secondary sources, no primary texts opened)
Three traditions, deliberately not tech sites. Principles only; no layout or asset copied.

1. **Archival finding aids** (UW-Madison contents-list guidelines; C&RL "Inviting Knowledge" information-design article; NIST Judson finding aid). Space/density: dense but ruled, indentation encodes level. Type/hierarchy: numbered units, labelled sections, header not repeated. Contrast/colour: monochrome, paper. Rhythm: register rows of constant structure. Surface: no ornament, only rules. *Taken:* register ledger, folio numbering, ruled rows.
2. **Tufte, scientific documentation** (edwardtufte.com sparkline notes; data-ink and small-multiples chapters, per search results). Space/density: high data density per area. Type/hierarchy: words and data share one line. Contrast/colour: colour only where it carries meaning. Rhythm: repeated small multiples. Surface: remove chartjunk. *Taken:* every pixel is data; the chain/timeline is the real event list, not an illustration; repeated identical card structure.
3. **Swiss / International Typographic Style** (Müller-Brockmann grid, per Wikipedia and Smashing Magazine summaries). Space: generous white space around a strict grid. Type: flush-left, ragged-right, few sizes. Contrast: high, restrained palette. Rhythm: modular, asymmetric. Surface: objective, impersonal. *Taken:* 4/8 px scale, flush-left, one accent system, no decoration.

Not verified: that these summaries match the primary books. Calibration-certificate layout: search found nothing usable; nothing is claimed from it.

## Licences
- Newsreader (Production Type, SIL OFL 1.1) and DM Mono (The DM Mono Project Authors, SIL OFL 1.1), via `@fontsource/*`. Subsetted to ASCII plus a few punctuation marks (allowed by OFL; names not reserved-font-name conflicts are kept as-is, files are renamed). Licence texts: `packages/report/assets/fonts/`.
- Icons are original inline SVG paths.

## Not available
Playwright/Chromium: available and used. Lighthouse: not run (W1 not built).
