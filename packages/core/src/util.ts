import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, renameSync, writeFileSync, openSync, fsyncSync, closeSync, rmSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import * as canon from "canonicalize";
const canonicalize: (v: unknown) => string | undefined = ((canon as any).default ?? (canon as any).canonicalize ?? canon) as any;

export const sha256 = (...parts: (Uint8Array | string)[]): Uint8Array => {
  const h = createHash("sha256");
  for (const p of parts) h.update(typeof p === "string" ? Buffer.from(p, "utf8") : p);
  return h.digest();
};
export const sha256Hex = (...parts: (Uint8Array | string)[]) => Buffer.from(sha256(...parts)).toString("hex");
export const toHex = (b: Uint8Array) => Buffer.from(b).toString("hex");
export const fromHex = (s: string) => new Uint8Array(Buffer.from(s, "hex"));
export const b64 = (b: Uint8Array) => Buffer.from(b).toString("base64");
export const unb64 = (s: string) => new Uint8Array(Buffer.from(s, "base64"));
export const utf8 = (s: string) => new Uint8Array(Buffer.from(s, "utf8"));
export const randomHex = (n: number) => randomBytes(n).toString("hex");
export const uuid = () => randomUUID();

/** RFC 8785 JSON Canonicalization Scheme (reviewed package, no custom canonicalization). */
export function jcs(value: unknown): Uint8Array {
  const s = canonicalize(value);
  if (s === undefined) throw new Error("value is not canonicalizable");
  return utf8(s);
}
export const jcsString = (value: unknown) => Buffer.from(jcs(value)).toString("utf8");

/** Write via temp file + fsync + atomic rename. Secrets use mode 0600. */
export function atomicWrite(path: string, data: string | Uint8Array, mode = 0o600): void {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const tmp = `${path}.${randomUUID()}.tmp`;
  const fd = openSync(tmp, "wx", mode);
  try {
    try {
      writeFileSync(fd, data);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(tmp, path);
  } finally {
    rmSync(tmp, { force: true });
  }
}
export const ensureDir = (p: string) => { if (!existsSync(p)) mkdirSync(p, { recursive: true, mode: 0o700 }); };
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
