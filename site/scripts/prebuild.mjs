// Fails the build when the evidence is missing or invalid. Copies fonts and the published evidence into public/.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";
import { parseReport } from "@exeetqi/core/contract";

const root = new URL("../../", import.meta.url).pathname;
const ev = join(root, "evidence");
const need = ["report.json", "proof.html", "meridian-demo", "RECEIPTS.md", "baseline-report.json", "baseline-demo"].map((f) => join(ev, f));
for (const f of need) if (!existsSync(f)) { console.error(`BUILD REFUSED: ${relative(root, f)} is missing. The site never ships placeholder results.`); process.exit(1); }
let report;
try { report = parseReport(JSON.parse(readFileSync(join(ev, "report.json"), "utf8"))); } catch (e) { console.error(`BUILD REFUSED: evidence/report.json is invalid:\n${e.message}`); process.exit(1); }
if (report.mode !== "live") { console.error("BUILD REFUSED: evidence/report.json is not a live report."); process.exit(1); }

const pub = new URL("../public/", import.meta.url).pathname;
mkdirSync(join(pub, "fonts"), { recursive: true });
for (const f of readdirSync(join(root, "packages/report/assets/fonts")).filter((x) => x.endsWith(".woff2") || x.startsWith("LICENSE"))) cpSync(join(root, "packages/report/assets/fonts", f), join(pub, "fonts", f));
rmSync(join(pub, "evidence"), { recursive: true, force: true });
cpSync(ev, join(pub, "evidence"), { recursive: true });
const files = [];
const walk = (d) => { for (const n of readdirSync(d).sort()) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
walk(join(pub, "evidence"));
const manifest = files.filter((p) => !p.endsWith("MANIFEST.json")).map((p) => ({ path: relative(join(pub, "evidence"), p), bytes: statSync(p).size, sha256: createHash("sha256").update(readFileSync(p)).digest("hex") }));
writeFileSync(join(pub, "evidence", "MANIFEST.json"), JSON.stringify({ generatedFrom: "evidence/", files: manifest }, null, 2));
console.log(`prebuild ok: live report for case ${report.caseId}, ${report.events.length} events, ${manifest.length} public files`);
