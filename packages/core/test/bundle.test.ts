import { expect, it } from "vitest";
import { bundleFromFiles, jcs, parseBundle } from "../src/index.js";

const make = (...paths: string[]) =>
  bundleFromFiles(paths.map((path) => ({ path, data: new Uint8Array([42]) })), "custody-only-v1");

it.each(["../login.js", "vendor/NUL.txt", "vendor/cover.txt:stream", "vendor/data. ", "vendor/COM¹.txt"])(
  "rejects the nonportable path %s",
  (path) => expect(() => make(path)).toThrow(/unsafe path/),
);

it("rejects collisions between directories and files across platforms", () => {
  for (const paths of [["pages", "pages/index.html"], ["Docs/a", "docs/b"], ["a", "A"]]) {
    expect(() => make(...paths)).toThrow(/conflicting path/);
  }
});

it("checks path uniqueness and base64 encoding on import", () => {
  const { bundle } = make("public/index.html");
  expect(() => parseBundle(jcs({
    ...bundle,
    files: [...bundle.files, ...bundle.files],
    manifest: { ...bundle.manifest, files: [...bundle.manifest.files, ...bundle.manifest.files] },
  }))).toThrow(/conflicting path/);
  bundle.files[0]!.base64 += "!";
  expect(() => parseBundle(jcs(bundle))).toThrow(/manifest entry/);
});
