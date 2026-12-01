// @ts-nocheck
// TEST-ONLY in-memory inputs for unit tests of the renderer. Never written to disk, never shipped, never rendered into a deliverable.
import { createHash } from "node:crypto";
const sha = (s) => createHash("sha256").update(s).digest("hex");
const addr = (s) => "qor1" + sha("addr:" + s).slice(0, 38).replace(/[bio1]/g, "q");
const A = { vendor: addr("vendor"), trustee: addr("trustee"), customer: addr("customer") };
const roster = Object.entries(A).map(([role, address]) => ({ role, address, fingerprint: sha("fp:" + role).slice(0, 16) }));
const caseId = "meridian-demo", chainId = "qorechain-diana";
const contentDigest = sha("bundle:meridian"), depositCommitment = sha("deposit:" + contentDigest + caseId);
const base = { schema: "exeetqi.report.v1", generatedAt: "2026-12-01T12:00:00Z", mode: "fixture", fixtureLabel: "", verifier: { version: "0.0.0-fixture", chainChecked: true, reproduceRun: true }, caseId, chainId, roster };
const ck = (id, label, state = "pass", extra = {}) => ({ id, label, state, ...extra });
function chain(spec, opts = {}) {
  let prev = null; const events = [];
  spec.forEach((s, i) => {
    const eventHash = sha("event:" + i + s.type + (opts.salt || ""));
    const ok = (s.anchorState ?? "CONFIRMED") === "CONFIRMED";
    const tx = s.anchorState === "PREPARED" ? null : sha("tx:" + i).toUpperCase();
    events.push({ type: s.type, actor: A[s.by], eventHash, prevEventHash: prev, txHash: tx, height: ok ? 41800 + i * 3 : null,
      confirmedAt: ok ? `2026-12-01T10:0${i}:00Z` : null, explorerUrl: tx ? `https://explore.qore.network/tx/${tx}?network=testnet` : null, result: s.result ?? null,
      contentDigest: s.digest === undefined ? contentDigest : s.digest, depositCommitment: s.type === "DEPOSIT" ? depositCommitment : null, anchorState: s.anchorState ?? "CONFIRMED" });
    prev = eventHash;
  });
  return { events, head: events.length ? { index: events.length - 1, eventHash: events.at(-1).eventHash } : null };
}
const full = [{ type: "DEPOSIT", by: "vendor" }, { type: "TEST", by: "trustee", result: "PASS" }, { type: "REQUEST", by: "customer" }, { type: "RELEASE", by: "trustee", result: "APPROVE" }, { type: "RECOVER", by: "customer", result: "PASS" }];
const d1ok = { state: "VALID", checks: [ck("jcs-bytes", "Canonical JSON bytes re-derive"), ck("event-hash", "Every eventHash matches its fields"), ck("prev-link", "prevEventHash links each event to its predecessor"), ck("commitment", "depositCommitment = SHA-256(domain || salt || contentDigest || chainId || caseId)"), ck("signature-math", "Signature maths consistent")] };
const lim = ["Fixture lifecycle only; no real package is represented."];
const out = {};
out["all-pass"] = { ...base, fixtureLabel: "all-pass", ...chain(full), dimensions: { d1: d1ok,
  d2: { state: "VERIFIED", checks: [ck("roster-key", "Each signer's ML-DSA key equals the on-chain key for its pinned address")] },
  d3: { state: "VERIFIED", checks: [ck("tx-exists", "Transaction exists, code 0"), ck("memo", "Memo equals exq1:<eventHash>"), ck("sender", "Sender equals actor")] },
  d4: { state: "ATTESTED", checks: [ck("trustee-pass", "Rostered trustee signed PASS for the exact digest, commitment and test spec")] },
  d5: { state: "REPRODUCED", checks: [ck("fixture-digest", "Public fixture restored; digest equals anchored digest")] } }, limits: lim,
  baseline: { label: "Plain encrypted archive missing its config file", integrity: "PASS", restore: "FAIL", detail: "Integrity passes; the service cannot run. Exeetqi marks this FAIL at the trustee test." } };
out["chain-unreachable"] = { ...base, fixtureLabel: "chain-unreachable", verifier: { version: "0.0.0-fixture", chainChecked: false, reproduceRun: false }, ...chain(full), dimensions: { d1: d1ok,
  d2: { state: "UNVERIFIED", checks: [ck("roster-key", "Each signer's key equals the on-chain key", "skipped", { detail: "Chain not queried (offline). Not a failure." })] },
  d3: { state: "UNVERIFIED", checks: [ck("tx-exists", "Transaction exists, code 0, exact memo, sender", "skipped", { detail: "Chain not queried (offline). Not a failure." })] },
  d4: { state: "ATTESTED", checks: [ck("trustee-pass", "Trustee-signed PASS names the exact digest (maths only)")] },
  d5: { state: "NOT RUN", checks: [ck("fixture-digest", "Reproduction requires --reproduce", "skipped")] } }, limits: lim };
const t = chain(full, { salt: "" });
out["tampered"] = { ...base, fixtureLabel: "tampered", ...t, dimensions: { d1: { state: "FAIL", checks: [d1ok.checks[0], ck("event-hash", "Every eventHash matches its fields", "fail", { expected: sha("event:1TEST"), actual: sha("event:1TEST-altered"), detail: "Event 1 (TEST): a field was altered after hashing." }), ck("prev-link", "prevEventHash links each event to its predecessor", "fail", { expected: t.events[1].eventHash, actual: sha("forged-prev") })] },
  d2: { state: "UNVERIFIED", checks: [] }, d3: { state: "UNVERIFIED", checks: [] }, d4: { state: "NOT RUN", checks: [] }, d5: { state: "NOT RUN", checks: [] } }, verifier: { version: "0.0.0-fixture", chainChecked: false, reproduceRun: false }, limits: lim };
const tf = [{ type: "DEPOSIT", by: "vendor" }, { type: "TEST", by: "trustee", result: "FAIL", digest: contentDigest }];
const tfc = chain(tf);
out["trustee-fail"] = { ...base, fixtureLabel: "trustee-fail", ...tfc, dimensions: { d1: d1ok, d2: { state: "VERIFIED", checks: [ck("roster-key", "Signer keys equal on-chain keys")] }, d3: { state: "VERIFIED", checks: [ck("tx-exists", "Transactions exist, exact memo, sender")] },
  d4: { state: "FAIL", checks: [ck("trustee-pass", "Rostered trustee signed PASS for the exact digest", "fail", { expected: "TEST result PASS", actual: "TEST result FAIL", detail: "Trustee restoration test failed: /invoices/INV-001 returned 404." })] },
  d5: { state: "NOT RUN", checks: [] } }, verifier: { version: "0.0.0-fixture", chainChecked: true, reproduceRun: false }, limits: lim };
out["empty"] = { ...base, fixtureLabel: "empty", verifier: { version: "0.0.0-fixture", chainChecked: false, reproduceRun: false }, head: null, events: [], dimensions: { d1: { state: "VALID", checks: [ck("no-events", "No events found in this folder; nothing to check")] }, d2: { state: "UNVERIFIED", checks: [] }, d3: { state: "UNVERIFIED", checks: [] }, d4: { state: "NOT RUN", checks: [] }, d5: { state: "NOT RUN", checks: [] } }, limits: [] };
const pend = chain([{ type: "DEPOSIT", by: "vendor" }, { type: "TEST", by: "trustee", result: "PASS", anchorState: "UNKNOWN" }, { type: "REQUEST", by: "customer", anchorState: "SIGNED" }]);
out["pending"] = { ...base, fixtureLabel: "pending", ...pend, dimensions: { d1: d1ok, d2: { state: "VERIFIED", checks: [ck("roster-key", "Signer keys equal on-chain keys")] },
  d3: { state: "UNVERIFIED", checks: [ck("tx-exists", "Event 1 (TEST): anchor UNKNOWN after 90 s", "skipped", { detail: "Operation unresolved; run resume. Not a failure." }), ck("tx-exists-2", "Event 2 (REQUEST): signed, not broadcast", "skipped")] },
  d4: { state: "ATTESTED", checks: [ck("trustee-pass", "Trustee-signed PASS names the exact digest (maths only)")] }, d5: { state: "NOT RUN", checks: [] } }, verifier: { version: "0.0.0-fixture", chainChecked: true, reproduceRun: false }, limits: lim };
export const cases = () => structuredClone(out);
