// Hash-pinned fixture runner. Runs ONLY the pinned Meridian Billing app: sanitized environment, loopback port,
// ephemeral directory, no shell, hard timeouts. It is not a sandbox for arbitrary programs.
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { EXIT, fail } from "./errors.js";
import { PINNED_FIXTURE_FILES, PINNED_FIXTURE_ID } from "./pinned.js";
import { jcs, sha256Hex, sleep } from "./util.js";
export const START_TIMEOUT_MS = 20_000;
export const TOTAL_TIMEOUT_MS = 60_000;
/** Digest of the pinned test specification (what a TEST event must name). */
export const TEST_SPEC = {
    id: "meridian-billing-test-v1",
    fixtureId: PINNED_FIXTURE_ID,
    files: PINNED_FIXTURE_FILES,
    checks: [
        { id: "health", request: "GET /health", expect: { status: 200, body: { status: "ok" } } },
        { id: "invoice-INV-001", request: "GET /invoices/INV-001", expect: { status: 200, body: { id: "INV-001", totalMinor: 8500, currency: "USD" } } },
        { id: "unknown-invoice-404", request: "GET /invoices/INV-404", expect: { status: 404 } },
    ],
};
/** The complete check vector a trustee TEST event must carry. A PASS must contain every id with passed=true. */
export const REQUIRED_TEST_CHECKS = ["envelope-hash", "decrypt", "bundle-valid", "content-digest", "deposit-commitment", "pinned-fixture", "health", "invoice-INV-001", "unknown-invoice-404"];
/** The check vector a customer RECOVER PASS must carry. `original-service-stopped` is reported separately (see evidence-rules). */
export const REQUIRED_RECOVER_CHECKS = ["decrypt", "content-digest", "deposit-commitment", "pinned-fixture", "restored-files", "health", "invoice-INV-001", "unknown-invoice-404"];
export const ORIGINAL_STOPPED_CHECK = "original-service-stopped";
export const testSpecDigest = () => sha256Hex(jcs(TEST_SPEC));
/** Is this exact file set the pinned fixture? */
export function isPinnedFileSet(files) {
    if (files.length !== PINNED_FIXTURE_FILES.length)
        return false;
    const by = new Map(files.map((f) => [f.path, f.data]));
    return PINNED_FIXTURE_FILES.every((p) => { const d = by.get(p.path); return d !== undefined && d.length === p.size && sha256Hex(d) === p.sha256; });
}
function freePort() {
    return new Promise((res, rej) => {
        const s = createServer();
        s.unref();
        s.on("error", rej);
        s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
    });
}
/** Write the files to a fresh temp dir, run the pinned app, perform the pinned checks, stop, delete. */
export async function runPinnedFixture(files) {
    if (!isPinnedFileSet(files))
        fail("EXQ-203", "files are not the pinned Meridian Billing fixture; refusing to run", EXIT.VALIDATION);
    const t0 = Date.now();
    const dir = mkdtempSync(join(tmpdir(), "exq-run-"));
    const checks = [];
    let child;
    let closed;
    try {
        for (const f of files) {
            const p = join(dir, f.path);
            mkdirSync(dirname(p), { recursive: true });
            writeFileSync(p, f.data);
            chmodSync(p, 0o600);
        }
        const port = await freePort();
        child = spawn(process.execPath, ["app.mjs"], {
            cwd: dir, shell: false, stdio: ["ignore", "ignore", "ignore"],
            env: { PORT: String(port), PATH: "", HOME: dir, NODE_OPTIONS: "" },
        });
        let exited = false;
        closed = new Promise((resolve) => child.once("close", () => resolve()));
        child.once("error", () => { exited = true; });
        child.once("exit", () => { exited = true; });
        const deadline = t0 + TOTAL_TIMEOUT_MS;
        const get = async (path) => {
            const ctl = new AbortController();
            const to = setTimeout(() => ctl.abort(), 5000);
            try {
                const r = await fetch(`http://127.0.0.1:${port}${path}`, { signal: ctl.signal });
                return { status: r.status, body: await r.json().catch(() => null) };
            }
            finally {
                clearTimeout(to);
            }
        };
        let up = false;
        const startBy = Math.min(deadline, Date.now() + START_TIMEOUT_MS);
        while (Date.now() < startBy && !exited) {
            try {
                await get("/health");
                up = true;
                break;
            }
            catch {
                await sleep(100);
            }
        }
        if (!up) {
            checks.push({ id: "start", passed: false, detail: exited ? "process exited early" : "did not listen within 20 s" });
            return { passed: false, checks, ms: Date.now() - t0 };
        }
        for (const c of TEST_SPEC.checks) {
            const path = c.request.slice(4);
            try {
                const r = await get(path);
                const exp = c.expect;
                const ok = r.status === exp.status && (exp.body === undefined || Buffer.from(jcs(r.body)).equals(Buffer.from(jcs(exp.body))));
                checks.push({ id: c.id, passed: ok, ...(ok ? {} : { detail: `got ${r.status} ${JSON.stringify(r.body)}` }) });
            }
            catch (e) {
                checks.push({ id: c.id, passed: false, detail: e.message });
            }
        }
        return { passed: checks.every((c) => c.passed), checks, ms: Date.now() - t0 };
    }
    finally {
        if (child?.pid && child.exitCode === null && child.signalCode === null)
            child.kill("SIGKILL");
        await closed;
        rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    }
}
