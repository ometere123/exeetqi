# @exeetqi/report

Generator for the self-contained `proof.html` evidence report.

```
npm install
npm run build:assets      # re-embed CSS/JS/fonts after editing src/style.css, client.js, template.html
npm test
npx tsx src/cli.ts ../../fixtures/ui/all-pass.json out/all-pass.html           # development fixture
npx tsx src/cli.ts report.json proof.html --release                             # refuses fixture input
node scripts/render-checks.mjs  # needs playwright + chromium: screenshots, axe, offline proof, print PDF
```
Library use: `import { renderProofHtml } from "@exeetqi/report"; renderProofHtml(reportJson, { release: true })`.
Fonts: Newsreader and DM Mono (SIL OFL 1.1), subsetted and embedded; licences in `assets/fonts/`.
