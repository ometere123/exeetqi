// Case folder: confirmed event proofs (.exq) and envelopes (.qoreseal) for one case, plus exchange-folder import/export.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { EXIT, fail } from "./errors.js";
import { checkProofMath, depositIdOf, eventHash, parseProof, proofBytes } from "./events.js";
import { verifyAnchorOnChain } from "./anchor-check.js";
import { checkEvidence } from "./evidence-rules.js";
import { fingerprintOf } from "./vault.js";
import { atomicWrite, sha256Hex, unb64 } from "./util.js";
export const MAX_PROOF_BYTES = 1024 * 1024, MAX_ENVELOPE_BYTES = 6 * 1024 * 1024, MAX_CASE_ENTRIES = 200;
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
export const ACTOR_ROLE = { DEPOSIT: "vendor", TEST: "trustee", REQUEST: "customer", RELEASE: "trustee", RECOVER: "customer" };
export function readBounded(file, max) {
    if (statSync(file).size > max)
        fail("EXQ-809", `${file} is larger than ${max} bytes; refusing to read`, EXIT.VALIDATION);
    return readFileSync(file);
}
export function decodeEnvelopeText(text) { return new Uint8Array(Buffer.from(text.trim().replace(/^qoreseal:/, ""), "base64url")); }
export class CaseStore {
    dir;
    constructor(dir) {
        this.dir = dir;
        mkdirSync(join(dir, "events"), { recursive: true, mode: 0o700 });
        mkdirSync(join(dir, "envelopes"), { recursive: true, mode: 0o700 });
    }
    proofs() {
        const ps = readdirSync(join(this.dir, "events")).filter((f) => f.endsWith(".exq")).sort().map((f) => parseProof(readBounded(join(this.dir, "events", f), MAX_PROOF_BYTES)));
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
    /** An event is "chain-verified" when its anchor was checked against the chain by this profile (import or own confirmation). */
    markVerified(hash, info) { atomicWrite(join(this.dir, "events", ".verified", `${hash}.json`), JSON.stringify(info), 0o600); }
    isVerified(hash) { return existsSync(join(this.dir, "events", ".verified", `${hash}.json`)); }
    /** Refuses to use events whose anchors were never checked against the chain for a security-sensitive operation. */
    requireVerified(...ps) {
        for (const p of ps) {
            if (!p)
                continue;
            if (!this.isVerified(eventHash(p.event)))
                fail("EXQ-807", `${p.event.type} ${eventHash(p.event).slice(0, 10)}... was imported without chain verification of its anchor; re-import it with the chain reachable before acting on it`, EXIT.CRYPTO);
            // A valid anchor is not enough: the event's own evidence (check vector, request fields) must also be complete and consistent.
            const bad = checkEvidence(p);
            if (bad)
                fail(bad.code, `${p.event.type} ${eventHash(p.event).slice(0, 10)}... cannot authorize an operation: ${bad.message}`, EXIT.CRYPTO);
        }
    }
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
/** Why `p` is not a legal next event after `history` (null when legal). EXQ-802 = broken chain, EXQ-803 = illegal transition or inconsistent lifecycle fields. */
export function checkTransition(history, p) {
    const e = p.event;
    const head = history[history.length - 1];
    const bad = (m) => ({ code: "EXQ-803", message: m });
    if (head === undefined) {
        if (e.prevEventHash !== null || e.type !== "DEPOSIT")
            return { code: "EXQ-802", message: "first event must be a DEPOSIT with no previous hash" };
    }
    else {
        if (e.prevEventHash !== eventHash(head.event))
            return { code: "EXQ-802", message: "prevEventHash does not match the previous event" };
        if (e.caseId !== head.event.caseId || e.chainId !== head.event.chainId)
            return { code: "EXQ-802", message: "event belongs to a different case or chain" };
    }
    const h = head?.event;
    const dep = e.type === "DEPOSIT" ? undefined : [...history].reverse().find((x) => x.event.type === "DEPOSIT" && x.event.depositId === e.depositId)?.event;
    if (e.type === "DEPOSIT") {
        if (!e.depositCommitment || !e.contentDigest || !e.envelopeHash || !e.recipientAddress)
            return bad("DEPOSIT must carry contentDigest, depositCommitment, envelopeHash and recipientAddress");
        if (e.depositId !== depositIdOf(e.caseId, e.depositCommitment))
            return bad("depositId does not equal SHA-256(domain || caseId || depositCommitment)");
        return null;
    }
    if (!h || !dep)
        return bad(`${e.type} refers to a deposit that is not in this case`);
    const ok = (e.type === "TEST" && h.type === "DEPOSIT" && e.relatedEventHash === eventHash(h)) ||
        (e.type === "REQUEST" && h.type === "TEST" && h.result === "PASS" && e.relatedEventHash === eventHash(h)) ||
        (e.type === "RELEASE" && h.type === "REQUEST" && e.relatedEventHash === eventHash(h)) ||
        (e.type === "RECOVER" && ((h.type === "RELEASE" && h.result === "APPROVE" && e.relatedEventHash === eventHash(h)) || (h.type === "RECOVER" && h.result === "FAIL")));
    if (!ok || e.depositId !== h.depositId)
        return bad(`${e.type} is not a legal transition after ${h.type}${h.result ? " " + h.result : ""}`);
    if (e.type === "TEST") {
        if (e.actor !== dep.recipientAddress)
            return bad("TEST must be signed by the trustee the deposit was sealed to");
        if (e.depositCommitment !== dep.depositCommitment)
            return bad("TEST does not name the deposit's commitment");
        if (e.result === "PASS" && e.contentDigest !== dep.contentDigest)
            return bad("TEST PASS names a different content digest than the deposit");
        if (!e.testSpecDigest)
            return bad("TEST must name the test-spec digest");
    }
    if (e.type === "REQUEST" && e.contentDigest !== h.contentDigest)
        return bad("REQUEST names a different content digest than the PASS it cites");
    if (e.type === "RELEASE") {
        if (e.actor !== dep.recipientAddress)
            return bad("RELEASE must be signed by the trustee the deposit was sealed to");
        if (e.depositCommitment !== dep.depositCommitment || e.contentDigest !== dep.contentDigest)
            return bad("RELEASE does not match the deposit's commitment and digest");
        if (e.result === "APPROVE" && (e.recipientAddress !== h.actor || !e.envelopeHash))
            return bad("RELEASE APPROVE must name the requesting customer and carry the release envelope hash");
        if (e.result === "DECLINE" && e.envelopeHash !== null)
            return bad("RELEASE DECLINE must not carry an envelope");
    }
    if (e.type === "RECOVER") {
        const rel = [...history].reverse().find((x) => x.event.type === "RELEASE" && x.event.depositId === e.depositId && x.event.result === "APPROVE")?.event;
        if (!rel)
            return bad("RECOVER without an approved RELEASE");
        if (e.actor !== rel.recipientAddress)
            return bad("RECOVER must be signed by the customer the release was sealed to");
        if (e.depositCommitment !== dep.depositCommitment || e.envelopeHash !== rel.envelopeHash)
            return bad("RECOVER does not match the deposit commitment and release envelope");
        if (e.result === "PASS" && e.contentDigest !== dep.contentDigest)
            return bad("RECOVER PASS names a different content digest than the deposit");
    }
    return null;
}
export function assertLinkAndTransition(store, p) {
    const bad = checkTransition(store.proofs(), p);
    if (bad)
        fail(bad.code, bad.message, bad.code === "EXQ-802" ? EXIT.CRYPTO : EXIT.AUTH);
}
/** Static validation (schema, maths, roster, role, legal transition). Anchor genuineness is checked separately against the chain. */
export function validateIncoming(store, p, roster) {
    const m = checkProofMath(p);
    if (!m.ok)
        fail("EXQ-802", `proof maths failed: ${m.problems.map((x) => x.id + ": " + x.detail).join("; ")}`, EXIT.CRYPTO);
    if (!p.anchor)
        fail("EXQ-802", "proof is not anchored; only confirmed events are exchanged", EXIT.CHAIN);
    if (roster.chainId && p.event.chainId !== roster.chainId)
        fail("EXQ-812", `event is for chain ${p.event.chainId} but the pinned roster is for ${roster.chainId}`, EXIT.CRYPTO);
    const bad = checkEvidence(p);
    if (bad)
        fail(bad.code, `${p.event.type}: ${bad.message}`, EXIT.CRYPTO);
    assertRoleAndRoster(p, roster);
    assertLinkAndTransition(store, p);
}
/** Write a case's confirmed proofs and envelopes to an exchange folder. */
export function exportCase(store, caseId, outDir) {
    const dest = join(outDir, caseId);
    mkdirSync(join(dest, "envelopes"), { recursive: true });
    const written = [];
    for (const f of readdirSync(join(store.dir, "events")))
        if (f.endsWith(".exq")) {
            copyFileSync(join(store.dir, "events", f), join(dest, f));
            written.push(join(dest, f));
        }
    for (const f of readdirSync(join(store.dir, "envelopes"))) {
        copyFileSync(join(store.dir, "envelopes", f), join(dest, "envelopes", f));
        written.push(join(dest, "envelopes", f));
    }
    return written;
}
/** Validate, check each anchor against the chain, then import every new event (in order) and envelope from a file or a case folder. */
export async function importFrom(store, src, roster, opts = {}) {
    if (!opts.chain && !opts.allowUnverified)
        fail("EXQ-808", "importing requires the chain to check anchors; pass a chain or explicitly allow unverified import (such events cannot authorize any operation)", EXIT.CHAIN);
    const files = [];
    if (statSync(src).isDirectory()) {
        const names = readdirSync(src).sort();
        if (names.length > MAX_CASE_ENTRIES)
            fail("EXQ-809", `more than ${MAX_CASE_ENTRIES} entries in ${src}`, EXIT.VALIDATION);
        for (const f of names)
            if (f.endsWith(".exq"))
                files.push(join(src, f));
        const env = join(src, "envelopes");
        if (existsSync(env)) {
            const en = readdirSync(env);
            if (en.length > MAX_CASE_ENTRIES)
                fail("EXQ-809", "too many envelopes", EXIT.VALIDATION);
            for (const f of en)
                if (/^[0-9a-f]{64}\.qoreseal$/.test(f)) {
                    const bytes = decodeEnvelopeText(readBounded(join(env, f), MAX_ENVELOPE_BYTES * 2).toString("utf8"));
                    if (bytes.length > MAX_ENVELOPE_BYTES)
                        fail("EXQ-809", `envelope ${f} exceeds 6 MiB`, EXIT.VALIDATION);
                    if (sha256Hex(bytes) !== basename(f, ".qoreseal"))
                        fail("EXQ-802", `envelope ${f} does not match its hash name`, EXIT.CRYPTO);
                    store.saveEnvelope(bytes);
                }
        }
    }
    else
        files.push(src);
    const added = [];
    for (const f of files) {
        const p = parseProof(readBounded(f, MAX_PROOF_BYTES));
        const h = eventHash(p.event);
        if (store.has(h)) {
            if (opts.chain && !store.isVerified(h)) {
                const v = await verifyAnchorOnChain(opts.chain, p);
                if (v.ok)
                    store.markVerified(h, { height: p.anchor.height, at: new Date().toISOString() });
            }
            continue;
        }
        validateIncoming(store, p, roster);
        if (opts.chain && p.event.chainId !== opts.chain.chainId)
            fail("EXQ-812", `event is for chain ${p.event.chainId} but the connected chain is ${opts.chain.chainId}`, EXIT.CRYPTO);
        let verified = false;
        if (opts.chain) {
            const v = await verifyAnchorOnChain(opts.chain, p);
            if (!v.ok)
                fail("EXQ-810", `anchor of ${p.event.type} ${h.slice(0, 10)}... is not genuine on chain: ${v.problems.map((c) => c.label + (c.expected ? ` (expected ${c.expected}, actual ${c.actual})` : "")).join("; ")}`, EXIT.CRYPTO);
            verified = true;
        }
        store.add(p);
        if (verified)
            store.markVerified(h, { height: p.anchor.height, at: new Date().toISOString() });
        added.push(h);
    }
    return added;
}
