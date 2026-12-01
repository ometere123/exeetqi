// Shared, versioned report contract: the verifier emits it, the report generator and the website consume it.
import { z } from "zod";
export const REPORT_SCHEMA_VERSION = "exeetqi.report.v1";
/** Explorer links must be https on one of these hosts. */
export const ALLOWED_EXPLORER_HOSTS = ["explore.qore.network"];
const hex64 = z.string().regex(/^[0-9a-f]{64}$/, "expected 64 lowercase hex characters");
const txHash = z.string().regex(/^[0-9A-Fa-f]{64}$/, "expected 64 hex characters");
const address = z.string().regex(/^qor1[0-9a-z]{6,90}$/, "expected a qor1 address");
const iso = z.string().datetime({ offset: true });
export function isSafeExplorerUrl(u) {
    try {
        const url = new URL(u);
        return url.protocol === "https:" && !url.username && !url.password && url.port === "" &&
            ALLOWED_EXPLORER_HOSTS.includes(url.hostname) &&
            url.pathname.startsWith("/tx/") && /^[0-9A-Fa-f]{64}$/.test(url.pathname.slice(4));
    }
    catch {
        return false;
    }
}
export const CheckSchema = z.object({
    id: z.string().min(1),
    label: z.string().min(1),
    state: z.enum(["pass", "fail", "skipped"]),
    expected: z.string().optional(),
    actual: z.string().optional(),
    detail: z.string().optional(),
}).strict().superRefine((c, ctx) => {
    if (c.state === "fail" && (c.expected === undefined || c.actual === undefined))
        ctx.addIssue({ code: "custom", message: `failed check "${c.id}" must carry expected and actual` });
});
const dim = (states) => z.object({ state: z.enum(states), checks: z.array(CheckSchema) }).strict();
export const EVENT_TYPES = ["DEPOSIT", "TEST", "REQUEST", "RELEASE", "RECOVER"];
export const EventSchema = z.object({
    type: z.enum(EVENT_TYPES),
    actor: address,
    eventHash: hex64,
    prevEventHash: hex64.nullable(),
    txHash: txHash.nullable(),
    height: z.number().int().nonnegative().nullable(),
    /** Block time of the confirming block (ISO 8601). Null until confirmed. */
    confirmedAt: iso.nullable(),
    explorerUrl: z.string().refine(isSafeExplorerUrl, "explorerUrl must be https on an approved explorer host").nullable(),
    result: z.enum(["PASS", "FAIL", "APPROVE", "DECLINE"]).nullable(),
    contentDigest: hex64.nullable(),
    depositCommitment: hex64.nullable(),
    anchorState: z.enum(["PREPARED", "SIGNED", "BROADCAST", "CONFIRMED", "UNKNOWN", "FAILED"]),
}).strict();
const RESULTS = {
    DEPOSIT: [null], TEST: ["PASS", "FAIL"], REQUEST: [null], RELEASE: ["APPROVE", "DECLINE"], RECOVER: ["PASS", "FAIL"],
};
export const ReportSchema = z.object({
    schema: z.literal(REPORT_SCHEMA_VERSION),
    generatedAt: iso,
    mode: z.enum(["live", "fixture"]),
    fixtureLabel: z.string().optional(),
    verifier: z.object({ version: z.string().min(1), chainChecked: z.boolean(), reproduceRun: z.boolean() }).strict(),
    caseId: z.string().min(1),
    chainId: z.string().min(1),
    roster: z.array(z.object({
        role: z.enum(["vendor", "trustee", "customer"]),
        address,
        fingerprint: z.string().regex(/^[0-9a-f]{8,64}$/),
    }).strict()),
    head: z.object({ index: z.number().int().nonnegative(), eventHash: hex64 }).strict().nullable(),
    dimensions: z.object({
        d1: dim(["VALID", "FAIL"]),
        d2: dim(["VERIFIED", "UNVERIFIED", "FAIL"]),
        d3: dim(["VERIFIED", "UNVERIFIED", "FAIL"]),
        d4: dim(["ATTESTED", "NOT RUN", "FAIL"]),
        d5: dim(["REPRODUCED", "NOT RUN", "FAIL"]),
    }).strict(),
    events: z.array(EventSchema),
    limits: z.array(z.string()),
    baseline: z.object({
        label: z.string(), integrity: z.enum(["PASS", "FAIL"]), restore: z.enum(["PASS", "FAIL"]), detail: z.string(),
    }).strict().optional(),
}).strict().superRefine((r, ctx) => {
    const bad = (message) => ctx.addIssue({ code: "custom", message });
    const POSITIVE = new Set(["VALID", "VERIFIED", "ATTESTED", "REPRODUCED"]);
    // Offline / not-run honesty.
    if (!r.verifier.chainChecked)
        for (const k of ["d2", "d3"])
            if (r.dimensions[k].state === "VERIFIED")
                bad(`${k} is VERIFIED but verifier.chainChecked is false`);
    if (!r.verifier.reproduceRun && r.dimensions.d5.state !== "NOT RUN")
        bad("d5 must be NOT RUN when verifier.reproduceRun is false");
    if (r.mode === "fixture" && !r.fixtureLabel)
        bad("fixture reports need fixtureLabel");
    // A dimension's verdict must agree with its own checks.
    for (const [k, d] of Object.entries(r.dimensions)) {
        const seen = new Set();
        for (const ch of d.checks) {
            if (seen.has(ch.id))
                bad(`${k} has two checks with the same id "${ch.id}"`);
            seen.add(ch.id);
        }
        const failed = d.checks.filter((c) => c.state === "fail").length;
        const skipped = d.checks.filter((c) => c.state === "skipped").length;
        if (d.state === "FAIL" && failed === 0)
            bad(`${k} is FAIL but no check failed`);
        if (d.state !== "FAIL" && failed > 0)
            bad(`${k} is ${d.state} but ${failed} check(s) failed`);
        if (POSITIVE.has(d.state)) {
            if (d.checks.length === 0)
                bad(`${k} is ${d.state} but reports no checks (missing evidence)`);
            if (skipped > 0)
                bad(`${k} is ${d.state} but ${skipped} check(s) were skipped`);
        }
    }
    // Events.
    const roles = new Set(), addrs = new Set();
    for (const p of r.roster) {
        if (roles.has(p.role))
            bad(`duplicate roster role ${p.role}`);
        if (addrs.has(p.address))
            bad(`duplicate roster address ${p.address}`);
        roles.add(p.role);
        addrs.add(p.address);
    }
    const hashes = new Set();
    r.events.forEach((e, i) => {
        const at = `events[${i}]`;
        if (hashes.has(e.eventHash))
            bad(`${at}: duplicate eventHash`);
        hashes.add(e.eventHash);
        if (!RESULTS[e.type].includes(e.result))
            bad(`${at}: result ${e.result} is not valid for ${e.type}`);
        if (e.anchorState === "CONFIRMED") {
            if (!e.txHash || e.height === null || !e.confirmedAt || !e.explorerUrl)
                bad(`${at}: CONFIRMED needs txHash, height, confirmedAt and explorerUrl`);
        }
        else {
            if (e.height !== null || e.confirmedAt !== null)
                bad(`${at}: ${e.anchorState} must not carry height or confirmedAt`);
        }
        if (e.anchorState === "PREPARED" && e.txHash)
            bad(`${at}: PREPARED must not have a txHash`);
        if (["SIGNED", "BROADCAST", "CONFIRMED"].includes(e.anchorState) && !e.txHash)
            bad(`${at}: ${e.anchorState} needs a txHash`);
        const prevOk = i === 0 ? e.prevEventHash === null : e.prevEventHash === r.events[i - 1].eventHash;
        if (!prevOk && r.dimensions.d1.state !== "FAIL")
            bad(`${at}: prevEventHash does not link to the previous event but d1 is not FAIL`);
    });
    if (r.head === null && r.events.length > 0)
        bad("head is null but events exist");
    if (r.head !== null && r.events.length === 0)
        bad("head set but no events");
    if (r.head && r.events.length && r.events[r.events.length - 1].eventHash !== r.head.eventHash)
        bad("head.eventHash must equal the last listed event's eventHash");
    if (r.head && r.head.index !== r.events.length - 1)
        bad("head.index must be events.length - 1");
    // Cross-dimension evidence.
    if (r.dimensions.d2.state === "VERIFIED") {
        if (r.roster.length === 0)
            bad("d2 is VERIFIED but no roster is pinned");
        r.events.forEach((e, i) => { if (!addrs.has(e.actor))
            bad(`d2 is VERIFIED but events[${i}] actor is not in the pinned roster`); });
    }
    if (r.dimensions.d3.state === "VERIFIED") {
        if (r.events.length === 0)
            bad("d3 is VERIFIED but there are no events");
        r.events.forEach((e, i) => { if (e.anchorState !== "CONFIRMED")
            bad(`d3 is VERIFIED but events[${i}] is ${e.anchorState}`); });
    }
    if (r.dimensions.d4.state === "ATTESTED" && !r.events.some((e) => e.type === "TEST" && e.result === "PASS"))
        bad("d4 is ATTESTED but no TEST event with result PASS exists");
    if (r.dimensions.d5.state === "REPRODUCED" && !r.events.some((e) => e.type === "RECOVER" || e.type === "TEST"))
        bad("d5 is REPRODUCED but there is no anchored digest to compare");
});
export function parseReport(input) {
    const res = ReportSchema.safeParse(input);
    if (!res.success) {
        const lines = res.error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`);
        throw new Error(`Invalid ${REPORT_SCHEMA_VERSION} input:\n${lines.join("\n")}`);
    }
    return res.data;
}
