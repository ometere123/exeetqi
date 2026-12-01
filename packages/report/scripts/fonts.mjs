import subsetFont from "subset-font";
import { readFileSync, writeFileSync } from "node:fs";
const text = Array.from({length:95},(_, i)=>String.fromCharCode(32+i)).join("") + "—–…·×→←↑↓‘’“”•§¶≠≈✓✕°";
const src = [
  ["newsreader-600","node_modules/@fontsource/newsreader/files/newsreader-latin-600-normal.woff2"],
  ["newsreader-500i","node_modules/@fontsource/newsreader/files/newsreader-latin-500-italic.woff2"],
  ["dm-mono-400","node_modules/@fontsource/dm-mono/files/dm-mono-latin-400-normal.woff2"],
  ["dm-mono-500","node_modules/@fontsource/dm-mono/files/dm-mono-latin-500-normal.woff2"],
];
for (const [n,p] of src) {
  const out = await subsetFont(readFileSync(p), text, { targetFormat: "woff2" });
  writeFileSync(`assets/fonts/${n}.woff2`, out); console.log(n, out.length);
}
