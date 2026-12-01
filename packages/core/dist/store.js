// Case folder: confirmed event proofs (.exq) and envelopes (.qoreseal) for one case, plus exchange-folder import/export.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { EXIT, fail } from "./errors.js";
import { checkProofMath, eventHash, parseProof, proofBytes } from "./events.js";
import { fingerprintOf } from "./vault.js";
import { atomicWrite, sha256Hex, unb64 } from "./util.js";
import { z } from "zod";
export const RosterSchema = z.object({
    chainId: z.string().optional(),
    parties: z.array(z.object({ role: z.enum(["vendor", "trustee", "customer"]), address: z.string().regex(/^qor1[0-9a-z]+$/), fingerprint: z.string().regex(/^[0-9a-f]{8,64}$/) }).strict()).min(1),
}).strict();
export function loadRoster(file) {
    if (!existsSync(file))
        fail("EXQ-806", `roster file not found: ${file}`, EXIT.VALIDATION);
    const r = RosterSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (!r.success)
        fail("EXQ-806", `roster invalid: ${r.error.issues[0]?.message}`, EXIT.VALIDATION);
    return r.data;
}
const ACTOR_ROLE = { DEPOSIT: "vendor", TEST: "trustee", REQUEST: "customer", RELEASE: "trustee", RECOVER: "customer" };
export class CaseStore {
    dir;
    constructor(dir) {
        this.dir = dir;
        mkdirSync(join(dir, "events"), { recursive: true, mode: 0o700 });
        mkdirSync(join(dir, "envelopes"), { recursive: true, mode: 0o700 });
    }
    proofs() {
        const ps = readdirSync(join(this.dir, "events")).filter((f) => f.endsWith(".exq")).sort().map((f) => parseProof(readFileSync(join(this.dir, "events", f))));
        return ps;
    }
    head() { const p = this.proofs(); return p[p.length - 1]; }
    add(p) {
        const n = this.proofs().length;
        const f = join(this.dir, "events", `${String(n).padStart(2, "0")}-${p.event.type}-${eventHash(p.event).slice(0, 8)}.exq`);
        atomicWrite(f, proofBytes(p), 0o600);
        return f;
    }
    has(hash) { return this.proofs().some((p) => eventHash(p.event) === hash); }
    saveEnvelope(bytes) { const h = sha256Hex(bytes); atomicWrite(join(this.dir, "envelopes", `${h}.qoreseal`), "qoreseal:" + Buffer.from(bytes).toString("base64url"), 0o600); return h; }
    envelope(hash) {
        const f = join(this.dir, "envelopes", `${hash}.qoreseal`);
        if (!existsSync(f))
            return null;
        const t = readFileSync(f, "utf8").trim();
        return new Uint8Array(Buffer.from(t.replace(/^qoreseal:/, ""), "base64url"));
    }
    latest(type, pred = () => true) { return [...this.proofs()].reverse().find((p) => p.event.type === type && pred(p)); }
    find(ref) { return this.proofs().find((p) => { const h = eventHash(p.event); return h.startsWith(ref) || p.event.depositId.startsWith(ref) || p.event.opId === ref; }); }
}
export function assertRoleAndRoster(p, roster) {
    const party = roster.parties.find((x) => x.address === p.event.actor);
    if (!party)
        fail("EXQ-801", `actor ${p.event.actor} is not in the pinned roster`, EXIT.AUTH);
    if (party.role !== ACTOR_ROLE[p.event.type])
        fail("EXQ-801", `${p.event.type} must be signed by the ${ACTOR_ROLE[p.event.type]}, not the ${party.role}`, EXIT.AUTH);
    if (party.fingerprint !== fingerprintOf(unb64(p.signerKeys.pqPublicKey)))
        fail("EXQ-801", `signer key fingerprint differs from the pinned roster for ${p.event.actor}`, EXIT.AUTH);
}
/** Why `p` is not a legal next event after `head` (null when legal). code EXQ-802 = broken chain, EXQ-803 = illegal transition. */
export function checkTransition(head, p) {
    const e = p.event;
    if (head === undefined)
        return e.prevEventHash !== null || e.type !== "DEPOSIT" ? { code: "EXQ-802", message: "first event must be a DEPOSIT with no previous hash" } : null;
    if (e.prevEventHash !== eventHash(head.event))
        return { code: "EXQ-802", message: "prevEventHash does not match the previous event" };
    if (e.caseId !== head.event.caseId || e.chainId !== head.event.chainId)
        return { code: "EXQ-802", message: "event belongs to a different case or chain" };
    const h = head.event;
    const ok = e.type === "DEPOSIT" ||
        (e.type === "TEST" && h.type === "DEPOSIT" && e.depositId === h.depositId && e.relatedEventHash === eventHash(h)) ||
        (e.type === "REQUEST" && h.type === "TEST" && h.result === "PASS" && e.depositId === h.depositId && e.relatedEventHash === eventHash(h)) ||
        (e.type === "RELEASE" && h.type === "REQUEST" && e.depositId === h.depositId && e.relatedEventHash === eventHash(h)) ||
        (e.type === "RECOVER" && ((h.type === "RELEASE" && h.result === "APPROVE" && e.relatedEventHash === eventHash(h)) || (h.type === "RECOVER" && h.result === "FAIL")) && e.depositId === h.depositId);
    return ok ? null : { code: "EXQ-803", message: `${e.type} is not a legal transition after ${h.type}${h.result ? " " + h.result : ""}` };
}
export function assertLinkAndTransition(store, p) {
    const bad = checkTransition(store.head(), p);
    if (bad)
        fail(bad.code, bad.message, bad.code === "EXQ-802" ? EXIT.CRYPTO : EXIT.AUTH);
}
export function validateIncoming(store, p, roster) {
    const m = checkProofMath(p);
    if (!m.ok)
        fail("EXQ-802", `proof maths failed: ${m.problems.map((x) => x.id + ": " + x.detail).join("; ")}`, EXIT.CRYPTO);
    if (!p.anchor)
        fail("EXQ-802", "proof is not anchored; only confirmed events are exchanged", EXIT.CHAIN);
    assertRoleAndRoster(p, roster);
    assertLinkAndTransition(store, p);
}
/** Write a case's confirmed proofs and envelopes to an exchange folder. */
export function exportCase(store, caseId, outDir) {
    const dest = join(outDir, caseId);
    mkdirSync(join(dest, "envelopes"), { recursive: true });
    const written = [];
    for (const f of readdirSync(join(store.dir, "events"))) {
        copyFileSync(join(store.dir, "events", f), join(dest, f));
        written.push(join(dest, f));
    }
    for (const f of readdirSync(join(store.dir, "envelopes"))) {
        copyFileSync(join(store.dir, "envelopes", f), join(dest, "envelopes", f));
        written.push(join(dest, "envelopes", f));
    }
    return written;
}
/** Validate then import every new event (in order) and envelope from a file or a case folder. Returns imported hashes. */
export function importFrom(store, src, roster) {
    const files = [];
    if (statSync(src).isDirectory()) {
        for (const f of readdirSync(src).sort())
            if (f.endsWith(".exq"))
                files.push(join(src, f));
        const env = join(src, "envelopes");
        if (existsSync(env))
            for (const f of readdirSync(env))
                if (f.endsWith(".qoreseal")) {
                    const bytes = new Uint8Array(Buffer.from(readFileSync(join(env, f), "utf8").trim().replace(/^qoreseal:/, ""), "base64url"));
                    if (sha256Hex(bytes) !== basename(f, ".qoreseal"))
                        fail("EXQ-802", `envelope ${f} does not match its hash name`, EXIT.CRYPTO);
                    store.saveEnvelope(bytes);
                }
    }
    else
        files.push(src);
    const added = [];
    for (const f of files) {
        const p = parseProof(readFileSync(f));
        if (store.has(eventHash(p.event)))
            continue;
        validateIncoming(store, p, roster);
        store.add(p);
        added.push(eventHash(p.event));
    }
    return added;
}
void sha256Hex;
