// Subsets the OFL fonts embedded in proof.html (ASCII + a few punctuation marks). Run after changing fonts.
import subsetFont from "subset-font";
import { readFileSync, writeFileSync } from "node:fs";
const text = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("") + "—–…·×→←↑↓‘’“”•§¶≠≈✓✕°‖";
const nm = new URL("../../../node_modules/", import.meta.url).pathname;
const src = [
  ["archivo-wdth", nm + "@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2"],
  ["martian-mono-400", nm + "@fontsource/martian-mono/files/martian-mono-latin-400-normal.woff2"],
  ["martian-mono-500", nm + "@fontsource/martian-mono/files/martian-mono-latin-500-normal.woff2"],
];
for (const [n, p] of src) {
  const out = await subsetFont(readFileSync(p), text, { targetFormat: "woff2" });
  writeFileSync(new URL(`../assets/fonts/${n}.woff2`, import.meta.url), out); console.log(n, out.length);
}
