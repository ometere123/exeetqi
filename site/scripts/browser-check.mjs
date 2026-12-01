// Real-browser checks for the static export in out/: screenshots, zero external requests, axe, overflow, 44px targets, tab order.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const axeSrc = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "out");
if (!existsSync(path.join(out, "index.html"))) { console.error("site/out is missing: run the build first; nothing to inspect"); process.exit(1); }
const shots = path.resolve(root, "../docs/ui/screenshots/site"); mkdirSync(shots, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".txt": "text/plain" };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); let f = path.join(out, p);
  if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!existsSync(f)) { res.writeHead(404); return res.end("nf"); }
  res.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); res.end(readFileSync(f));
}).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const routes = ["/", "/guide/", "/lifecycle/", "/evidence/", "/reproduce/", "/downloads/", "/limits/"];
const widths = [1440, 1024, 768, 390, 360];
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox"] } : {});
const R = { external: [], axe: {}, overflow: {}, small: {}, tab: {}, consoleErrors: [] };
for (const route of routes) for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: w >= 1024 ? 1 : 2 });
  const page = await ctx.newPage();
  page.on("request", (r) => { const u = r.url(); if (!u.startsWith(base) && !u.startsWith("data:")) R.external.push(u); });
  page.on("console", (m) => { if (m.type() === "error") R.consoleErrors.push(`${route}@${w}: ${m.text()}`); });
  await page.goto(base + route); await page.waitForLoadState("networkidle");
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } window.scrollTo(0, 0); await new Promise((r) => setTimeout(r, 700)); });
  const key = `${route}@${w}`;
  R.overflow[key] = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  R.small[key] = await page.evaluate(() => [...document.querySelectorAll("a[href],button,summary,[role=button]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44) && !e.classList.contains("sr-only") && !(e.tagName === "A" && e.closest("p") && e.closest("p").textContent.trim().length > e.textContent.trim().length + 20) && !e.closest(".skip"); }).map((e) => `${e.tagName}:${(e.textContent || "").trim().slice(0, 24)}:${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  const name = route === "/" ? "home" : route.replaceAll("/", "");
  await page.screenshot({ path: path.join(shots, `site-${name}-${w}px.png`), fullPage: true });
  if (w === 1440) {
    await page.addScriptTag({ content: axeSrc });
    const a = await page.evaluate(() => axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }));
    R.axe[route] = a.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, sample: v.nodes[0]?.html.slice(0, 140) }));
    const order = []; for (let i = 0; i < 8; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return `${e.tagName}:${(e.textContent || "").trim().slice(0, 16)}|${cs.outlineStyle} ${cs.outlineWidth}`; })); }
    R.tab[route] = order;
    await page.pdf({ path: path.join(shots, `site-${name}-print.pdf`), format: "A4", printBackground: true });
  }
  await ctx.close();
}
// Mobile menu behaviour + evidence tabs (keyboard)
const behave = { menu: {}, tabs: {} };
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); const page = await ctx.newPage();
  await page.goto(base + "/"); await page.waitForLoadState("networkidle");
  const trigger = page.getByRole("button", { name: "Open menu" });
  await trigger.click(); await page.waitForTimeout(250);
  behave.menu.opens = await page.getByRole("dialog").isVisible();
  behave.menu.focusInside = await page.evaluate(() => !!document.activeElement.closest("[role=dialog]"));
  behave.menu.bodyLocked = await page.evaluate(() => getComputedStyle(document.body).overflow === "hidden" || document.body.hasAttribute("data-scroll-locked"));
  await page.keyboard.press("Escape"); await page.waitForTimeout(300);
  behave.menu.escapeCloses = !(await page.getByRole("dialog").isVisible().catch(() => false));
  behave.menu.focusReturned = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") === "Open menu");
  await trigger.click(); await page.waitForTimeout(250);
  await page.getByRole("dialog").getByRole("link", { name: /Evidence/ }).click(); await page.waitForURL("**/evidence/"); await page.waitForTimeout(300);
  behave.menu.navigates = page.url().endsWith("/evidence/");
  behave.menu.closesAfterNav = !(await page.getByRole("dialog").isVisible().catch(() => false));
  behave.menu.scrollUnlocked = await page.evaluate(() => getComputedStyle(document.body).overflow !== "hidden" && !document.body.hasAttribute("data-scroll-locked"));
  behave.menu.noHorizontalOverflow = (await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) === 0;
  await ctx.close();
  const c2 = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p2 = await c2.newPage();
  await p2.goto(base + "/evidence/"); await p2.waitForLoadState("networkidle");
  const tabs = p2.getByRole("tab"); behave.tabs.count = await tabs.count();
  await tabs.first().focus(); await p2.keyboard.press("ArrowRight"); await p2.waitForTimeout(200);
  behave.tabs.arrowSwitches = (await tabs.nth(1).getAttribute("aria-selected")) === "true";
  behave.tabs.baselineHasFail = (await p2.locator("[role=tabpanel][data-state=active]").innerText()).includes("FAIL");
  await c2.close();
  const c3 = await browser.newContext({ viewport: { width: 1440, height: 900 } }); const p3 = await c3.newPage();
  await p3.goto(base + "/guide/"); await p3.waitForLoadState("networkidle");
  const seats = p3.getByRole("tab"); behave.tabs.seats = (await seats.count()) === 4;
  await seats.first().focus(); await p3.keyboard.press("ArrowRight"); await p3.waitForTimeout(200);
  behave.tabs.seatArrow = (await seats.nth(1).getAttribute("aria-selected")) === "true";
  behave.tabs.demoBanner = await p3.getByText("Nothing on this site sends a transaction").first().isVisible();
  behave.tabs.liveSeparated = (await p3.locator("[role=tabpanel][data-state=active]").innerText()).toLowerCase().includes("doing it live");
  await c3.close();
}
R.behaviour = behave;
const behaveBad = [...Object.entries(behave.menu), ...Object.entries(behave.tabs)].filter(([k, v]) => v === false);
await browser.close(); server.close();
writeFileSync(path.join(shots, "site-checks.json"), JSON.stringify(R, null, 2));
const small = Object.entries(R.small).filter(([, v]) => v.length), axeBad = Object.entries(R.axe).filter(([, v]) => v.length), ov = Object.entries(R.overflow).filter(([, v]) => v > 0);
console.log(JSON.stringify({ behaviour: behave, behaveBad, external: R.external, consoleErrors: R.consoleErrors, axeViolations: axeBad, overflow: ov, smallTargets: small.slice(0, 6) }, null, 1));
if (behaveBad.length || R.external.length || axeBad.length || ov.length || R.consoleErrors.length) { console.error("site browser checks FAILED"); process.exit(1); }
