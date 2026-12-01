import { signMessage, verifyMessage, addressFromPublicKey, fromBase64, toHex as sToHex } from "@qorechain/qoresign";
import { z } from "zod";
import { EXIT, fail } from "./errors.js";
import { fingerprintOf } from "./vault.js";
import { b64, jcs, randomHex, sha256Hex, unb64, utf8 } from "./util.js";
export const EVENT_SCHEMA = "exeetqi.event.v1";
const h64 = z.string().regex(/^[0-9a-f]{64}$/);
export const EventBodySchema = z.object({
    schema: z.literal(EVENT_SCHEMA),
    chainId: z.string(), caseId: z.string(), depositId: h64,
    type: z.enum(["DEPOSIT", "TEST", "REQUEST", "RELEASE", "RECOVER"]),
    opId: z.string().uuid(),
    actor: z.string().regex(/^qor1[0-9a-z]+$/),
    prevEventHash: h64.nullable(),
    contentDigest: h64.nullable(), depositCommitment: h64.nullable(), envelopeHash: h64.nullable(),
    relatedEventHash: h64.nullable(),
    result: z.enum(["PASS", "FAIL", "APPROVE", "DECLINE"]).nullable(),
    testSpecDigest: h64.nullable(),
    checks: z.array(z.object({ id: z.string(), passed: z.boolean() }).strict()),
    recipientAddress: z.string().nullable(), keyFingerprint: z.string().nullable(),
    eventSalt: h64,
}).strict();
export const eventBytes = (e) => jcs(e);
export const eventHash = (e) => sha256Hex("exeetqi/event/v1\0", eventBytes(e));
export const memoFor = (hash) => `exq1:${hash}`;
export const statementFor = (e, hash = eventHash(e)) => `Exeetqi event v1 | chain ${e.chainId} | case ${e.caseId} | type ${e.type} | event sha256:${hash}`;
export const depositCommitmentOf = (salt, contentDigest, chainId, caseId) => sha256Hex("exeetqi/deposit/v1\0", salt, contentDigest, chainId, caseId);
export const depositIdOf = (caseId, depositCommitment) => sha256Hex("exeetqi/depositid/v1\0", caseId, depositCommitment);
export const releaseContextOf = (depositCommitment, requestEventHash, customer, caseId) => sha256Hex("exeetqi/release/v1\0", depositCommitment, requestEventHash, customer, caseId);
export function newEvent(p) {
    return EventBodySchema.parse({ schema: EVENT_SCHEMA, opId: p.opId ?? crypto.randomUUID(), eventSalt: randomHex(32), ...p });
}
export function signEvent(acct, chainId, e) {
    const hash = eventHash(e);
    const statement = statementFor(e, hash);
    const signature = signMessage({ chainId, signer: acct.address, data: statement, classicalKey: acct.classical, pqKey: acct.pq });
    return { event: e, statement, signature, signerKeys: { classicalPublicKey: b64(acct.classical.publicKey), pqPublicKey: b64(acct.pq.publicKey) } };
}
export const requestTextFor = (depositId, passEventHash, nonce, reason) => `Exeetqi request v1 | deposit ${depositId} | pass sha256:${passEventHash} | nonce ${nonce} | reason ${reason}`;
export const REQUEST_TEXT_RE = /^Exeetqi request v1 \| deposit ([0-9a-f]{64}) \| pass sha256:([0-9a-f]{64}) \| nonce ([0-9a-f]{32}) \| reason ([^|\r\n]{1,500})$/;
export function parseRequestText(text) { const m = REQUEST_TEXT_RE.exec(text); return m ? { depositId: m[1], passEventHash: m[2], nonce: m[3], reason: m[4] } : null; }
export const ProofSchema = z.object({
    event: EventBodySchema, statement: z.string(),
    signature: z.object({ signatureType: z.string(), classical: z.object({ keyType: z.string(), publicKey: z.string(), signature: z.string() }), pq: z.object({ algorithmId: z.number(), signature: z.string() }).passthrough().optional() }).passthrough(),
    signerKeys: z.object({ classicalPublicKey: z.string(), pqPublicKey: z.string() }).strict(),
    request: z.object({ text: z.string(), signature: z.any() }).strict().optional(),
    anchor: z.object({ txHash: z.string().regex(/^[0-9A-Fa-f]{64}$/), height: z.number().int().nonnegative(), confirmedAt: z.string() }).strict().optional(),
}).strict();
export function parseProof(bytes) {
    let raw;
    try {
        raw = JSON.parse(typeof bytes === "string" ? bytes : Buffer.from(bytes).toString("utf8"));
    }
    catch {
        return fail("EXQ-801", "proof is not JSON", EXIT.AUTH);
    }
    const r = ProofSchema.safeParse(raw);
    if (!r.success)
        return fail("EXQ-801", `proof schema invalid: ${r.error.issues[0]?.path.join(".")}: ${r.error.issues[0]?.message}`, EXIT.AUTH);
    return r.data;
}
export const proofBytes = (p) => jcs(p);
/** D1 maths for one proof: hash recompute, statement, classical key controls actor, both signatures verify. No chain needed. */
export function checkProofMath(p) {
    const problems = [];
    const hash = eventHash(p.event);
    const want = statementFor(p.event, hash);
    if (p.statement !== want)
        problems.push({ id: "statement", expected: want, actual: p.statement, detail: "statement does not match the event" });
    if (p.event.actor && p.statement.startsWith("qorechain-"))
        problems.push({ id: "statement-prefix", expected: "text not starting with qorechain-", actual: p.statement, detail: "reserved prefix" });
    try {
        const classicalPk = unb64(p.signerKeys.classicalPublicKey);
        const derived = addressFromPublicKey(classicalPk, "secp256k1").bech32;
        if (derived !== p.event.actor)
            problems.push({ id: "actor-key", expected: p.event.actor, actual: derived, detail: "signer's classical key does not control the actor address" });
        verifyMessage({ chainId: p.event.chainId, signer: p.event.actor, data: p.statement, signature: p.signature, pqPublicKey: unb64(p.signerKeys.pqPublicKey) });
    }
    catch (e) {
        problems.push({ id: "signature", expected: "valid hybrid signature", actual: e.code ?? e.message, detail: "signature maths failed" });
    }
    if (p.event.type === "REQUEST" && !p.request)
        problems.push({ id: "request-missing", expected: "signed request text and signature", actual: "absent", detail: "a REQUEST event must carry the customer's signed request" });
    if (p.request) {
        try {
            verifyMessage({ chainId: p.event.chainId, signer: p.event.actor, data: p.request.text, signature: p.request.signature, pqPublicKey: unb64(p.signerKeys.pqPublicKey) });
            const rh = sha256Hex(utf8(p.request.text));
            if (p.event.envelopeHash !== rh)
                problems.push({ id: "request-commitment", expected: p.event.envelopeHash ?? "null", actual: rh, detail: "event does not commit to the request text" });
        }
        catch (e) {
            problems.push({ id: "request-signature", expected: "valid hybrid signature", actual: e.code ?? e.message, detail: "request signature failed" });
        }
    }
    void fromBase64;
    void sToHex;
    void fingerprintOf;
    return { ok: problems.length === 0, problems };
}
