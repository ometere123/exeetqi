// Renders the 1200x630 featured image from the live report (no invented data), in the Custody Tag identity.
import { createRequire } from "node:module"; import { readFileSync, writeFileSync } from "node:fs"; import path from "node:path";
const require = createRequire(import.meta.url); const { chromium } = require("playwright");
const root = path.resolve(import.meta.dirname, "../.."); const good = JSON.parse(readFileSync(path.join(root, "evidence/report.json"), "utf8")); const base = JSON.parse(readFileSync(path.join(root, "evidence/baseline-report.json"), "utf8"));
const f = (n) => `file://${path.join(root, "packages/report/assets/fonts", n)}`;
const cls = { VALID: "ring", ATTESTED: "ring", VERIFIED: "solid", REPRODUCED: "solid", FAIL: "fail", UNVERIFIED: "unv", "NOT RUN": "nr" };
const rows = [["D1", "d1"], ["D2", "d2"], ["D3", "d3"], ["D4", "d4"], ["D5", "d5"]];
const tag = (r, title, fail) => `<div class="tag ${fail ? "f" : ""}"><i class="hole"></i><div class="k">${r.caseId}</div><div class="t">${title}</div>${rows.map(([l, k]) => `<div class="row"><span>${l}</span><b class="s ${cls[r.dimensions[k].state]}">${r.dimensions[k].state}</b></div>`).join("")}</div>`;
const html = `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(${f("archivo-wdth.woff2")})}@font-face{font-family:M;font-weight:500;src:url(${f("martian-mono-500.woff2")})}
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#E7E5DF;color:#0D0D0C;font-family:A,Arial,sans-serif;padding:48px 56px;display:grid;grid-template-columns:minmax(0,1fr) 520px;gap:32px;border-top:16px solid #0D0D0C}
.k{font:500 13px M,monospace;letter-spacing:.08em;text-transform:uppercase;color:#4A4A45}
h1{font-stretch:70%;font-weight:800;text-transform:uppercase;letter-spacing:-.015em;line-height:.9;font-size:124px;margin:14px 0 0}
.sub{white-space:nowrap;font:500 14px M,monospace;letter-spacing:.04em;margin-top:26px;color:#0D0D0C}.sub b{background:#D9B26A;padding:2px 8px}
.cases{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-self:center}
.tag{position:relative;background:#F4F3EF;border:3px solid #0D0D0C;padding:42px 16px 14px;box-shadow:8px 8px 0 #0D0D0C}.tag.f{box-shadow:8px 8px 0 #C8300B}
.hole{position:absolute;left:16px;top:14px;width:14px;height:14px;border-radius:50%;border:3px solid #0D0D0C;background:#E7E5DF}
.t{font-stretch:70%;font-weight:800;text-transform:uppercase;font-size:24px;line-height:.95;margin:6px 0 12px}
.row{display:flex;justify-content:space-between;align-items:center;border-top:1px solid #B8B5AB;padding:6px 0;font:500 12px M,monospace}
.s{font:500 10px M,monospace;letter-spacing:.06em;padding:2px 6px;border:2px solid #0D0D0C}.solid{background:#0D0D0C;color:#E7E5DF}.ring{background:#F4F3EF;box-shadow:inset 0 0 0 2px #F4F3EF,inset 0 0 0 3px #0D0D0C}
.fail{background:repeating-linear-gradient(135deg,#C8300B 0 5px,#9d2407 5px 10px);color:#fff;border-color:#C8300B}.nr{border-style:dotted;color:#4A4A45;border-color:#4A4A45}
</style><div><div class=k>Exeetqi · QoreChain testnet · real on-chain evidence</div><h1>Survive your supplier.</h1><div class=sub><b>Prove</b> the deposit restores. Verify with no keys.</div></div>
<div class=cases>${tag(base, "Intact. Cannot run.", true)}${tag(good, "Restored. Supplier stopped.", false)}</div>`;
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1200, height: 630 } }); const tmp = path.join(root, "site/.featured-tmp.html"); writeFileSync(tmp, html); await pg.goto("file://" + tmp); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(500);
const buf = await pg.screenshot(); writeFileSync(path.join(root, "docs/featured-image.png"), buf); writeFileSync(path.join(root, "site/public/featured.png"), buf); await b.close(); (await import("node:fs")).unlinkSync(tmp); console.log("featured image", buf.length, "bytes");
