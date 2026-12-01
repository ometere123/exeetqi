import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseReport, type Report } from "@exeetqi/core/contract";

/** Build-time only. The build fails (never falls back to placeholders) when the evidence is missing or not a live report. */
export function loadReport(file = "report.json"): Report {
  const f = path.resolve(process.cwd(), "../evidence", file);
  if (!existsSync(f)) throw new Error(`evidence/${file} is missing: refusing to build without real evidence`);
  const r = parseReport(JSON.parse(readFileSync(f, "utf8")));
  if (r.mode !== "live") throw new Error(`evidence/${file} is not a live report`);
  return r;
}
export function loadManifest(): { path: string; bytes: number; sha256: string }[] {
  const f = path.resolve(process.cwd(), "public/evidence/MANIFEST.json");
  if (!existsSync(f)) throw new Error("run prebuild first: public/evidence/MANIFEST.json missing");
  return JSON.parse(readFileSync(f, "utf8")).files;
}
