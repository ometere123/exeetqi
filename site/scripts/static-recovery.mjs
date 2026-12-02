import { open, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { MAX_BUNDLE_BYTES, parseBundle, validateRelPath } from "../../packages/core/dist/index.js";

export const manifestPath = "exeetqi.recovery.json";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const utf8 = new TextDecoder("utf-8", { fatal: true });

export function checkStaticRecovery(bundleBytes) {
  const { files, contentDigest } = parseBundle(bundleBytes);
  const entries = new Map(files.map(({ path, data }) => [path, data]));
  const manifestBytes = entries.get(manifestPath);
  if (!manifestBytes || manifestBytes.length > 16384) throw Error("A recovery manifest of at most 16 KiB is required.");
  const spec = JSON.parse(utf8.decode(manifestBytes));
  if (spec?.schema !== "exeetqi.static-recovery.v1" || !Array.isArray(spec.checks) || spec.checks.length < 1 || spec.checks.length > 16) {
    throw Error("Use the static recovery schema with 1–16 application checks.");
  }
  const ids = new Set();
  const results = spec.checks.map((check) => {
    if (typeof check?.id !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(check.id) || ids.has(check.id)) throw Error("Recovery check IDs must be unique lowercase identifiers.");
    ids.add(check.id);
    if (typeof check.path !== "string" || check.path === manifestPath) throw Error("Choose a package file other than the manifest itself.");
    validateRelPath(check.path);
    const file = entries.get(check.path);
    if (check.kind === "file-sha256" && typeof check.expected === "string" && /^[a-f0-9]{64}$/.test(check.expected)) {
      return { id: check.id, kind: check.kind, passed: !!file && digest(file) === check.expected };
    }
    if (check.kind === "utf8-includes" && typeof check.expected === "string" && check.expected.length > 0 && check.expected.length <= 512) {
      let passed = false;
      try { passed = !!file && utf8.decode(file).includes(check.expected); } catch { /* Binary files fail text checks. */ }
      return { id: check.id, kind: check.kind, passed };
    }
    throw Error("Unsupported recovery check or invalid expected value.");
  });
  return { schema: "exeetqi.static-recovery-report.v1", contentDigest, manifestDigest: digest(manifestBytes),
    result: results.every((check) => check.passed) ? "PASS" : "FAIL", checks: results };
}

async function readPackage(path) {
  const file = await open(path, "r");
  try {
    const { size } = await file.stat();
    if (size < 1 || size > MAX_BUNDLE_BYTES) throw Error("Package is outside the supported size limit.");
    const bytes = Buffer.alloc(size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    if (offset !== size) throw Error("Package size changed while reading.");
    return bytes.subarray(0, size);
  } finally { await file.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 4) throw Error("Usage: node site/scripts/static-recovery.mjs VALIDATED_PACKAGE_JSON REPORT_JSON");
    const result = checkStaticRecovery(await readPackage(process.argv[2]));
    await writeFile(process.argv[3], JSON.stringify(result, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    console.log(`Static file checks: ${result.result}. Application code was not executed.`);
    if (result.result !== "PASS") process.exitCode = 2;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
