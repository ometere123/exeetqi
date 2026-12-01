// Visits every route in a real browser, follows every internal link (including #fragments, after client-side tab handling) and lists external links.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const out = path.resolve(import.meta.dirname, "../out");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".png": "image/png", ".txt": "text/plain", ".md": "text/plain", ".exq": "application/json", ".qoreseal": "text/plain" };
const server = createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, "http://x").pathname); let f = path.join(out, p); if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, "index.html"); if (!existsSync(f)) { res.writeHead(404); return res.end("nf"); } res.writeHead(200, { "content-type": types[path.extname(f)] ?? "application/octet-stream" }); res.end(readFileSync(f)); }).listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
const routes = ["/", "/guide/", "/lifecycle/", "/evidence/", "/reproduce/", "/downloads/", "/limits/"];
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const internal = new Map(), external = new Map();
for (const r of routes) {
  const p = await ctx.newPage(); await p.goto(base + r); await p.waitForLoadState("networkidle");
  const hrefs = await p.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")));
  for (const h of hrefs) { if (h.startsWith("#") || h.startsWith("mailto:")) continue; const u = new URL(h, base + r); (u.origin === base ? internal : external).set(u.href, r); }
  await p.close();
}
const bad = [];
for (const [href, from] of internal) {
  if (/\.download$/.test(new URL(href).pathname)) { const r = await ctx.request.get(href); if (!r.ok()) bad.push(`${from} -> ${href}: HTTP ${r.status()}`); continue; }
  const p = await ctx.newPage(); const resp = await p.goto(href, { waitUntil: "load" }).catch(() => null); await p.waitForTimeout(400);
  const u = new URL(href);
  if (!resp || resp.status() >= 400) bad.push(`${from} -> ${u.pathname}${u.hash}: HTTP ${resp?.status()}`);
  else if (u.hash && u.pathname.endsWith("/") ) { const ok = await p.evaluate((id) => !!document.getElementById(id), u.hash.slice(1)); if (!ok) bad.push(`${from} -> ${u.pathname}${u.hash}: fragment target not found`); }
  await p.close();
}
await b.close(); server.close();
console.log(JSON.stringify({ internalChecked: internal.size, internalBroken: bad, external: [...external.keys()].sort() }, null, 1));
if (bad.length) { console.error("link check FAILED"); process.exit(1); }
