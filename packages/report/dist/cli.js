#!/usr/bin/env node
// Standalone generator: tsx src/cli.ts <report.json> <out.html> [--release]
import { readFileSync, writeFileSync } from "node:fs";
import { renderProofHtml } from "./render.js";
const [inp, out] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!inp || !out) {
    console.error("usage: cli <report.json> <out.html> [--release]");
    process.exit(2);
}
const release = process.argv.includes("--release") || process.env.EXQ_RELEASE === "1";
try {
    writeFileSync(out, renderProofHtml(JSON.parse(readFileSync(inp, "utf8")), { release }));
}
catch (e) {
    console.error(e.message);
    process.exit(2);
}
