// Rules about what each event's own evidence must contain. Used by the verifier (D1), by import, and by every operation that
// relies on an earlier event, so a malformed attestation cannot authorize anything merely because it carries a valid anchor.
import { eventHash, parseRequestText } from "./events.js";
import { ORIGINAL_STOPPED_CHECK, REQUIRED_RECOVER_CHECKS, REQUIRED_TEST_CHECKS, testSpecDigest } from "./runner.js";
import { sha256Hex, utf8 } from "./util.js";
const KNOWN_TEST = new Set(REQUIRED_TEST_CHECKS);
const KNOWN_RECOVER = new Set([...REQUIRED_RECOVER_CHECKS, ORIGINAL_STOPPED_CHECK]);
const v = (message) => ({ code: "EXQ-811", message });
/** Null when the event's evidence is complete and self-consistent. */
export function checkEvidence(p) {
    const e = p.event;
    const ids = e.checks.map((c) => c.id);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup)
        return v(`duplicate check identifier "${dup}" (contradictory evidence)`);
    const have = new Map(e.checks.map((c) => [c.id, c.passed]));
    const failed = e.checks.filter((c) => !c.passed).map((c) => c.id);
    if (e.type === "DEPOSIT") {
        if (ids.length !== 1 || ids[0] !== "smoke-test")
            return v("DEPOSIT must carry exactly the smoke-test check");
    }
    if (e.type === "TEST") {
        const unknown = ids.find((id) => !KNOWN_TEST.has(id));
        if (unknown)
            return v(`TEST carries an unknown check "${unknown}"`);
        if (e.testSpecDigest !== testSpecDigest())
            return v("TEST does not name this release's pinned test-spec digest");
        if (e.result === "PASS") {
            const missing = REQUIRED_TEST_CHECKS.filter((id) => !have.has(id));
            if (missing.length)
                return v(`TEST PASS lacks required checks: ${missing.join(", ")}`);
            if (failed.length)
                return v(`TEST PASS carries failed checks: ${failed.join(", ")}`);
        }
        else if (e.result === "FAIL") {
            if (!failed.length)
                return v("TEST FAIL names no failed check");
        }
        else
            return v("TEST must be PASS or FAIL");
    }
    if (e.type === "REQUEST") {
        if (ids.length)
            return v("REQUEST must not carry checks");
        if (!p.request)
            return v("REQUEST lacks its signed request text");
        const r = parseRequestText(p.request.text);
        if (!r)
            return v("REQUEST text is malformed (needs deposit, PASS reference, 32-hex nonce, reason)");
        if (r.depositId !== e.depositId)
            return v("REQUEST text names a different deposit than the event");
        if (r.passEventHash !== e.relatedEventHash)
            return v("REQUEST text cites a different PASS than the event's relatedEventHash");
        if (e.envelopeHash !== sha256Hex(utf8(p.request.text)))
            return v("REQUEST event does not commit to its request text");
    }
    if (e.type === "RELEASE") {
        if (e.result === "APPROVE") {
            for (const id of ["request-signature", "commitment-recheck"])
                if (have.get(id) !== true)
                    return v(`RELEASE APPROVE lacks a passed "${id}" check`);
        }
        else if (ids.length)
            return v("RELEASE DECLINE must not carry checks");
    }
    if (e.type === "RECOVER") {
        const unknown = ids.find((id) => !KNOWN_RECOVER.has(id));
        if (unknown)
            return v(`RECOVER carries an unknown check "${unknown}"`);
        if (e.testSpecDigest !== testSpecDigest())
            return v("RECOVER does not name this release's pinned test-spec digest");
        if (e.result === "PASS") {
            const missing = REQUIRED_RECOVER_CHECKS.filter((id) => !have.has(id));
            if (missing.length)
                return v(`RECOVER PASS lacks required checks: ${missing.join(", ")}`);
            if (failed.length)
                return v(`RECOVER PASS carries failed checks: ${failed.join(", ")}`);
        }
        else if (e.result === "FAIL") {
            if (!failed.length)
                return v("RECOVER FAIL names no failed check");
        }
        else
            return v("RECOVER must be PASS or FAIL");
    }
    return null;
}
/** A RECOVER that does not carry a passed original-service-stopped check cannot back the claim "restored with the original stopped". */
export const originalStoppedProven = (p) => p.event.type === "RECOVER" && p.event.result === "PASS" && p.event.checks.some((c) => c.id === ORIGINAL_STOPPED_CHECK && c.passed);
export const proofLabel = (p) => `${p.event.type} ${eventHash(p.event).slice(0, 10)}…`;
