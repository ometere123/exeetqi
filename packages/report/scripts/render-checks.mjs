// Real-browser checks: screenshots, zero-external-request proof, axe, print PDF, overflow. Usage: node scripts/render-checks.mjs [outDir]
import { createRequire } from "node:module";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const axeSrc = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const root = path.resolve(import.meta.dirname, "..");
const shots = path.resolve(root, "../../docs/ui/screenshots");
const pages = process.env.PAGES_DIR || path.join(root, "out");
mkdirSync(shots, { recursive: true });
if (!process.env.PAGES_DIR) { console.error("PAGES_DIR is required: a directory of proof html files generated from real verifier output"); process.exit(2); }
const states = readdirSync(pages).filter((f) => f.endsWith(".html") && !f.startsWith("x")).map((f) => f.replace(".html", ""));
if (states.length === 0) { console.error(`No proof html found in ${pages}; refusing to pass with nothing to inspect`); process.exit(1); }
const widths = [1440, 1024, 768, 390, 360];
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox"] } : {});
const results = { external: 0, axe: {}, overflow: {}, smallTargets: {}, tabOrder: {} };
for (const s of states) {
  for (const w of widths) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: w >= 1024 ? 1 : 2 });
    const page = await ctx.newPage();
    const reqs = [];
    await ctx.route("**/*", (route) => { const u = route.request().url(); if (!u.startsWith("file:") && !u.startsWith("data:")) { reqs.push(u); return route.abort(); } return route.continue(); });
    page.on("request", (r) => { const u = r.url(); if (!u.startsWith("file:") && !u.startsWith("data:")) reqs.push(u); });
    await page.goto(pathToFileURL(path.join(pages, `${s}.html`)).href);
    await page.waitForLoadState("load");
    results.external += reqs.length;
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    results.overflow[`${s}@${w}`] = ov;
    if (w === 360 || w === 1440) {
      results.smallTargets[`${s}@${w}`] = await page.evaluate(() => [...document.querySelectorAll("a[href],button,summary")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 44 || r.width < 44) && !e.closest("[hidden]"); }).map((e) => `${e.tagName}:${(e.textContent || "").trim().slice(0, 20)}:${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
    }
    await page.screenshot({ path: path.join(shots, `proof-${s}-${w}px.png`), fullPage: true });
    if (w === 1440) {
      const order = [];
      for (let i = 0; i < 8; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return `${e.tagName}:${(e.textContent || "").trim().slice(0, 18)}|outline:${cs.outlineStyle} ${cs.outlineWidth}`; })); }
      results.tabOrder[s] = order;
      await page.addScriptTag({ content: axeSrc });
      const a = await page.evaluate(() => axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }));
      results.axe[s] = a.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0]?.html.slice(0, 120) }));
      await page.pdf({ path: path.join(shots, `proof-${s}-print.pdf`), format: "A4", printBackground: true });
    }
    await ctx.close();
  }
}
writeFileSync(path.join(shots, "render-checks.json"), JSON.stringify(results, null, 2));
const smallTargets = Object.entries(results.smallTargets).filter(([, v]) => v.length);
const axeBad = Object.entries(results.axe).filter(([, v]) => v.length);
const bad = results.external > 0 || axeBad.length > 0 || Object.values(results.overflow).some((v) => v > 0);
console.log(JSON.stringify({ external: results.external, smallTargets: smallTargets.length, axe: results.axe, overflowNonZero: Object.entries(results.overflow).filter(([, v]) => v > 0) }, null, 1));
await browser.close();
if (bad) { console.error("browser checks FAILED"); process.exit(1); }
