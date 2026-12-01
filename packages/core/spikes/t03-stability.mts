import { runPinnedFixture } from "../src/runner.ts";
import { bundleFromDir, parseBundle } from "../src/bundle.ts";
const { bytes } = bundleFromDir(new URL("../../../fixtures/meridian", import.meta.url).pathname, "meridian-billing-v1"); const { files } = parseBundle(bytes);
const ms: number[] = []; let ok = 0;
for (let i = 0; i < 20; i++) { const r = await runPinnedFixture(files); if (r.passed) ok++; ms.push(r.ms); }
console.log(JSON.stringify({ runs: 20, passed: ok, maxMs: Math.max(...ms), medianMs: ms.sort((a,b)=>a-b)[10] }));
