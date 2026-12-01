import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, renameSync, writeFileSync, openSync, fsyncSync, closeSync, rmSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import * as canon from "canonicalize";
const canonicalize = (canon.default ?? canon.canonicalize ?? canon);
export const sha256 = (...parts) => {
    const h = createHash("sha256");
    for (const p of parts)
        h.update(typeof p === "string" ? Buffer.from(p, "utf8") : p);
    return h.digest();
};
export const sha256Hex = (...parts) => Buffer.from(sha256(...parts)).toString("hex");
export const toHex = (b) => Buffer.from(b).toString("hex");
export const fromHex = (s) => new Uint8Array(Buffer.from(s, "hex"));
export const b64 = (b) => Buffer.from(b).toString("base64");
export const unb64 = (s) => new Uint8Array(Buffer.from(s, "base64"));
export const utf8 = (s) => new Uint8Array(Buffer.from(s, "utf8"));
export const randomHex = (n) => randomBytes(n).toString("hex");
export const uuid = () => randomUUID();
/** RFC 8785 JSON Canonicalization Scheme (reviewed package, no custom canonicalization). */
export function jcs(value) {
    const s = canonicalize(value);
    if (s === undefined)
        throw new Error("value is not canonicalizable");
    return utf8(s);
}
export const jcsString = (value) => Buffer.from(jcs(value)).toString("utf8");
/** Write via temp file + fsync + atomic rename. Secrets use mode 0600. */
export function atomicWrite(path, data, mode = 0o600) {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    const tmp = `${path}.${randomUUID()}.tmp`;
    const fd = openSync(tmp, "wx", mode);
    try {
        try {
            writeFileSync(fd, data);
            fsyncSync(fd);
        }
        finally {
            closeSync(fd);
        }
        renameSync(tmp, path);
    }
    finally {
        rmSync(tmp, { force: true });
    }
}
export const ensureDir = (p) => { if (!existsSync(p))
    mkdirSync(p, { recursive: true, mode: 0o700 }); };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
