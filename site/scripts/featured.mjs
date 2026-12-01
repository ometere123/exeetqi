// Renders the 1200x630 featured image from the live report (no invented data).
import { createRequire } from "node:module"; import { readFileSync, writeFileSync } from "node:fs"; import path from "node:path";
const require = createRequire(import.meta.url); const { chromium } = require("playwright");
const root = path.resolve(import.meta.dirname, "../.."); const r = JSON.parse(readFileSync(path.join(root, "evidence/report.json"), "utf8"));
const f = (n) => `file://${path.join(root, "packages/report/assets/fonts", n)}`;
const tone = { VALID: "ring", ATTESTED: "ring", VERIFIED: "solid", REPRODUCED: "solid", FAIL: "fail", UNVERIFIED: "unv", "NOT RUN": "nr" };
const dims = [["1", "Math valid", r.dimensions.d1.state], ["2", "Registered identity", r.dimensions.d2.state], ["3", "Chain anchoring", r.dimensions.d3.state], ["4", "Trustee attestation", r.dimensions.d4.state], ["5", "Independently reproduced", r.dimensions.d5.state]];
const html = `<!doctype html><meta charset=utf-8><style>
@font-face{font-family:N;font-weight:600;src:url(${f("newsreader-600.woff2")})}@font-face{font-family:N;font-style:italic;font-weight:500;src:url(${f("newsreader-500i.woff2")})}@font-face{font-family:M;font-weight:500;src:url(${f("dm-mono-500.woff2")})}
body{margin:0;width:1200px;height:630px;background:#F3EEE2;color:#172F37;font-family:N,Georgia,serif;display:grid;grid-template-columns:1fr 440px;gap:48px;padding:56px 64px;box-sizing:border-box;border-top:14px solid #172F37}
h1{font-size:68px;line-height:1.02;margin:12px 0 0;letter-spacing:-.01em}h1 em{color:#0A5C57;font-weight:500}
.k{font:500 15px M,monospace;letter-spacing:.16em;text-transform:uppercase;color:#41565C}
.p{background:#FBF8F0;border:2px solid #172F37;padding:22px;align-self:end}.row{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid #B9B09A;font:16px system-ui,sans-serif}
.s{font:500 13px M,monospace;letter-spacing:.08em;padding:3px 10px;border:2px solid #0A5C57;color:#0A5C57;text-transform:uppercase}.solid{background:#0A5C57;color:#FBF8F0}.ring{box-shadow:inset 0 0 0 2px #FBF8F0,inset 0 0 0 3px #0A5C57}
.foot{font:500 12.5px M,monospace;color:#41565C;margin-top:12px;letter-spacing:.04em}
</style><div><div class=k>Exeetqi · Register of evidence</div><h1>Your business should survive the failure of its software supplier. <em>Prove it today.</em></h1><div class=foot style="margin-top:28px">Post-quantum software continuity on QoreChain testnet</div></div>
<div class=p><div class=k style="margin-bottom:6px">${r.caseId} · ${r.events.length} anchored events</div>${dims.map(([n, t, s]) => `<div class=row><span>D${n} ${t}</span><span class="s ${tone[s]}">${s}</span></div>`).join("")}<div class=foot>produced by exeetqi verify --chain --reproduce</div></div>`;
const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1200, height: 630 } }); await pg.setContent(html); await pg.waitForTimeout(300);
const buf = await pg.screenshot(); writeFileSync(path.join(root, "docs/featured-image.png"), buf); writeFileSync(path.join(root, "site/public/featured.png"), buf); await b.close(); console.log("featured image written");
