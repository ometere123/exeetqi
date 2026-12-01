import { lstatSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { join, posix, sep } from "node:path";
import { z } from "zod";
import { EXIT, fail } from "./errors.js";
import { b64, jcs, sha256Hex, unb64 } from "./util.js";
export const BUNDLE_SCHEMA = "exeetqi.bundle.v1";
export const MAX_FILES = 200;
export const MAX_BUNDLE_BYTES = 5 * 1024 * 1024;
export const BundleSchema = z.object({
    schema: z.literal(BUNDLE_SCHEMA),
    manifest: z.object({
        fixtureId: z.string().min(1),
        files: z.array(z.object({ path: z.string(), size: z.number().int().nonnegative(), sha256: z.string().regex(/^[0-9a-f]{64}$/) }).strict()),
    }).strict(),
    files: z.array(z.object({ path: z.string(), base64: z.string() }).strict()),
}).strict();
export function validateRelPath(p) {
    if (p.length === 0 || p.length > 200 || p.includes("\0") || p.includes("\\") || p.startsWith("/") || /^[A-Za-z]:/.test(p))
        fail("EXQ-202", `unsafe path: ${JSON.stringify(p)}`, EXIT.VALIDATION);
    for (const seg of p.split("/"))
        if (seg === "" || seg === "." || seg === "..")
            fail("EXQ-202", `unsafe path: ${JSON.stringify(p)}`, EXIT.VALIDATION);
    if (posix.normalize(p) !== p)
        fail("EXQ-202", `unsafe path: ${JSON.stringify(p)}`, EXIT.VALIDATION);
}
/** Read a directory into a canonical bundle. Regular files only; symlinks, bad paths, duplicates and size overflow are refused. */
export function bundleFromDir(dir, fixtureId) {
    const root = realpathSync(dir);
    const found = [];
    const walk = (abs, rel) => {
        for (const name of readdirSync(abs).sort()) {
            const a = join(abs, name), r = rel ? `${rel}/${name}` : name;
            const st = lstatSync(a);
            if (st.isSymbolicLink())
                fail("EXQ-202", `symlink refused: ${r}`, EXIT.VALIDATION);
            if (st.isDirectory())
                walk(a, r);
            else if (st.isFile()) {
                validateRelPath(r);
                found.push({ path: r, data: readFileSync(a) });
            }
            else
                fail("EXQ-202", `not a regular file: ${r}`, EXIT.VALIDATION);
            if (found.length > MAX_FILES)
                fail("EXQ-201", `more than ${MAX_FILES} files`, EXIT.VALIDATION);
        }
    };
    walk(root, "");
    return bundleFromFiles(found.map((f) => ({ path: f.path, data: new Uint8Array(f.data) })), fixtureId);
}
export function bundleFromFiles(files, fixtureId) {
    const seen = new Set();
    let total = 0;
    for (const f of files) {
        validateRelPath(f.path);
        if (seen.has(f.path))
            fail("EXQ-202", `duplicate path: ${f.path}`, EXIT.VALIDATION);
        seen.add(f.path);
        total += f.data.length;
    }
    if (files.length > MAX_FILES)
        fail("EXQ-201", `more than ${MAX_FILES} files`, EXIT.VALIDATION);
    if (total > MAX_BUNDLE_BYTES)
        fail("EXQ-201", `bundle larger than ${MAX_BUNDLE_BYTES} bytes`, EXIT.VALIDATION);
    const sorted = [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    const bundle = {
        schema: BUNDLE_SCHEMA,
        manifest: { fixtureId, files: sorted.map((f) => ({ path: f.path, size: f.data.length, sha256: sha256Hex(f.data) })) },
        files: sorted.map((f) => ({ path: f.path, base64: b64(f.data) })),
    };
    const bytes = jcs(bundle);
    if (bytes.length > MAX_BUNDLE_BYTES)
        fail("EXQ-201", "encoded bundle exceeds 5 MiB", EXIT.VALIDATION);
    return { bundle, bytes, contentDigest: sha256Hex(bytes) };
}
/** Parse + fully validate a bundle (schema, paths, sizes, per-file hashes). Throws on any inconsistency. */
export function parseBundle(bytes) {
    if (bytes.length > MAX_BUNDLE_BYTES)
        fail("EXQ-201", "bundle exceeds 5 MiB", EXIT.VALIDATION);
    const parsed = BundleSchema.safeParse(JSON.parse(Buffer.from(bytes).toString("utf8")));
    if (!parsed.success)
        fail("EXQ-201", `bundle schema invalid: ${parsed.error.issues[0]?.message}`, EXIT.VALIDATION);
    const bundle = parsed.data;
    const again = jcs(bundle);
    if (Buffer.compare(Buffer.from(again), Buffer.from(bytes)) !== 0)
        fail("EXQ-201", "bundle bytes are not canonical", EXIT.VALIDATION);
    if (bundle.files.length !== bundle.manifest.files.length)
        fail("EXQ-201", "manifest/file count mismatch", EXIT.VALIDATION);
    const files = bundle.files.map((f, i) => {
        validateRelPath(f.path);
        const m = bundle.manifest.files[i];
        const data = unb64(f.base64);
        if (m.path !== f.path || m.size !== data.length || m.sha256 !== sha256Hex(data))
            fail("EXQ-201", `file ${f.path} does not match its manifest entry`, EXIT.VALIDATION);
        return { path: f.path, data };
    });
    return { bundle, files, contentDigest: sha256Hex(bytes) };
}
void sep;
