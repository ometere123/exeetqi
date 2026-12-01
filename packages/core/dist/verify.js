// Independent verifier: five dimensions, reported separately, emitted as the shared exeetqi.report.v1 contract.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { bundleFromDir, parseBundle } from "./bundle.js";
import { EXIT, ExqError, fail } from "./errors.js";
import { checkProofMath, eventHash, memoFor, parseProof } from "./events.js";
import { parseReport } from "./contract.js";
import { PINNED_FIXTURE_ID } from "./pinned.js";
import { runPinnedFixture, testSpecDigest } from "./runner.js";
import { checkTransition } from "./store.js";
import { fingerprintOf } from "./vault.js";
import { unb64 } from "./util.js";
export const VERIFIER_VERSION = "exeetqi-verifier/0.1.0";
export const EXPLORER_TX = "https://dashboard.qorechain.io/explorer/tx/";
const pass = (id, label, detail) => ({ id, label, state: "pass", ...(detail ? { detail } : {}) });
const skip = (id, label, detail) => ({ id, label, state: "skipped", detail });
const bad = (id, label, expected, actual, detail) => ({ id, label, state: "fail", expected, actual, ...(detail ? { detail } : {}) });
function loadProofs(dir) {
    if (!existsSync(dir) || !statSync(dir).isDirectory())
        fail("EXQ-800", `not a directory: ${dir}`, EXIT.VALIDATION);
    const files = readdirSync(dir).filter((f) => f.endsWith(".exq")).sort();
    return files.map((f) => parseProof(readFileSync(join(dir, f))));
}
export async function verifyDir(o) {
    const proofs = loadProofs(o.dir);
    const chainWanted = !!o.chain;
    let chainReachable = chainWanted;
    const limits = [];
    const first = proofs[0]?.event;
    const caseId = first?.caseId ?? "(none)", chainId = first?.chainId ?? o.chain?.chainId ?? "(unknown)";
    // ---- D1: maths ----
    const d1 = [];
    if (proofs.length === 0)
        d1.push(pass("no-events", "No events found in this folder; nothing to check"));
    let prev;
    proofs.forEach((p, i) => {
        const m = checkProofMath(p);
        if (m.ok)
            d1.push(pass(`event-${i}-math`, `Event ${i} (${p.event.type}): hash, statement and both signatures are consistent`));
        else
            for (const pr of m.problems)
                d1.push(bad(`event-${i}-${pr.id}`, `Event ${i} (${p.event.type}): ${pr.detail}`, pr.expected, pr.actual));
        const t = checkTransition(prev, p);
        if (t === null)
            d1.push(pass(`event-${i}-link`, `Event ${i}: previous hash and transition are legal`));
        else
            d1.push(bad(`event-${i}-link`, `Event ${i} (${p.event.type}): ${t.message}`, prev ? eventHash(prev.event) : "null", p.event.prevEventHash ?? "null", t.code));
        prev = p;
    });
    const d1State = d1.some((c) => c.state === "fail") ? "FAIL" : "VALID";
    // ---- D2: identity ----
    const d2 = [];
    const signers = new Map();
    proofs.forEach((p) => signers.set(p.event.actor, p));
    for (const [addr, p] of signers) {
        const party = o.roster.parties.find((x) => x.address === addr);
        const fp = fingerprintOf(unb64(p.signerKeys.pqPublicKey));
        if (!party)
            d2.push(bad(`roster-${addr.slice(-6)}`, `Signer ${addr} is in the pinned roster`, "listed in roster", "not listed"));
        else if (party.fingerprint !== fp)
            d2.push(bad(`roster-${addr.slice(-6)}`, `${party.role}: signing key matches the pinned fingerprint`, party.fingerprint, fp));
        else
            d2.push(pass(`roster-${addr.slice(-6)}`, `${party.role} ${addr.slice(0, 10)}…: signing key matches the pinned fingerprint`));
    }
    let d2Chain = "UNVERIFIED";
    const txCache = new Map();
    const d3 = [];
    const confirmedAt = new Map();
    if (chainWanted && proofs.length) {
        try {
            let allMatch = true, anyMismatch = false;
            for (const [addr, p] of signers) {
                const k = await o.chain.pqKey(addr);
                const party = o.roster.parties.find((x) => x.address === addr);
                if (!party)
                    continue;
                if (!k.registered || !k.publicKey) {
                    d2.push(bad(`chain-key-${addr.slice(-6)}`, `${party.role}: ML-DSA-87 key registered on chain`, "registered", "not registered"));
                    allMatch = false;
                    anyMismatch = true;
                    continue;
                }
                if (Buffer.from(k.publicKey).equals(Buffer.from(unb64(p.signerKeys.pqPublicKey))))
                    d2.push(pass(`chain-key-${addr.slice(-6)}`, `${party.role}: signing key equals the key registered on chain`));
                else {
                    allMatch = false;
                    d2.push(skip(`chain-key-${addr.slice(-6)}`, `${party.role}: registered key differs from the signing key`, "The current registry key differs from the key that signed. Historical identity is not established by this check; this is UNVERIFIED, not a pass and not proof of forgery."));
                }
            }
            if (allMatch && !anyMismatch && !d2.some((c) => c.state === "fail"))
                d2Chain = "VERIFIED";
        }
        catch (e) {
            chainReachable = false;
            limits.push(`Chain unreachable during D2: ${e.message}`);
        }
    }
    else if (proofs.length)
        d2.push(skip("chain-key", "Each signer's key equals the on-chain ML-DSA-87 key", "Chain not queried (offline). Not a failure."));
    const d2State = d2.some((c) => c.state === "fail") ? "FAIL" : d2Chain === "VERIFIED" && proofs.length ? "VERIFIED" : "UNVERIFIED";
    // ---- D3: anchoring ----
    let d3State = "UNVERIFIED";
    if (chainWanted && chainReachable && proofs.length) {
        try {
            for (let i = 0; i < proofs.length; i++) {
                const p = proofs[i];
                if (!p.anchor) {
                    d3.push(skip(`event-${i}-tx`, `Event ${i} (${p.event.type}): anchor transaction`, "Proof carries no anchor; the event is not confirmed."));
                    continue;
                }
                const tx = await o.chain.getTx(p.anchor.txHash);
                txCache.set(p.anchor.txHash, tx);
                if (!tx) {
                    d3.push(bad(`event-${i}-tx`, `Event ${i}: anchor transaction exists on chain`, p.anchor.txHash, "not found"));
                    continue;
                }
                const want = memoFor(eventHash(p.event));
                const problems = [];
                if (tx.code !== 0)
                    problems.push(bad(`event-${i}-code`, `Event ${i}: transaction code is 0`, "0", String(tx.code), tx.rawLog));
                if (tx.memo !== want)
                    problems.push(bad(`event-${i}-memo`, `Event ${i}: memo equals exq1:<full event hash>`, want, tx.memo));
                if (!tx.senders.includes(p.event.actor))
                    problems.push(bad(`event-${i}-sender`, `Event ${i}: sender equals the actor`, p.event.actor, tx.senders.join(",") || "none"));
                if (tx.height !== p.anchor.height)
                    problems.push(bad(`event-${i}-height`, `Event ${i}: block height equals the proof's`, String(p.anchor.height), String(tx.height)));
                const hv = tx.events.find((ev) => ev.type === "pqc_hybrid_verify");
                const attr = (k) => hv?.attributes?.find((a) => a.key === k)?.value;
                if (!hv || attr("status") !== "verified" || attr("address") !== p.event.actor)
                    problems.push(bad(`event-${i}-hybrid`, `Event ${i}: chain emitted a hybrid verification event for the actor`, `pqc_hybrid_verify address=${p.event.actor} status=verified`, hv ? `address=${attr("address")} status=${attr("status")}` : "no pqc_hybrid_verify event"));
                if (problems.length)
                    d3.push(...problems);
                else {
                    d3.push(pass(`event-${i}-tx`, `Event ${i} (${p.event.type}): tx ${p.anchor.txHash.slice(0, 10)}… code 0, exact memo, expected sender, hybrid verification event, height ${tx.height}`));
                    confirmedAt.set(p.anchor.txHash, tx.timestamp);
                }
            }
            d3State = d3.some((c) => c.state === "fail") ? "FAIL" : d3.every((c) => c.state === "pass") ? "VERIFIED" : "UNVERIFIED";
        }
        catch (e) {
            chainReachable = false;
            limits.push(`Chain unreachable during D3: ${e.message}`);
            d3.length = 0;
        }
    }
    if (d3State === "UNVERIFIED" && d3.length === 0 && proofs.length)
        d3.push(skip("tx", "Transactions exist with code 0, exact memo and expected sender", chainWanted ? "Chain unreachable. Not a failure." : "Chain not queried (offline). Not a failure."));
    // ---- D4: trustee-attested restoration ----
    const d4 = [];
    let d4State = "NOT RUN";
    const dep = [...proofs].reverse().find((p) => p.event.type === "DEPOSIT");
    const test = dep && [...proofs].reverse().find((p) => p.event.type === "TEST" && p.event.depositId === dep.event.depositId);
    if (d1State === "FAIL")
        d4.push(skip("trustee-pass", "Rostered trustee signed PASS for the exact digest, commitment and test spec", "Not evaluated: dimension 1 failed, so the evidence cannot be trusted."));
    else if (!dep || !test)
        d4.push(skip("trustee-pass", "Rostered trustee signed PASS for the exact digest, commitment and test spec", "No TEST event for the latest deposit."));
    else {
        const e = test.event, d = dep.event;
        const trusteeOk = o.roster.parties.some((x) => x.role === "trustee" && x.address === e.actor) && d.recipientAddress === e.actor;
        const cs = [];
        cs.push(e.result === "PASS" ? pass("test-result", "Trustee's TEST result is PASS") : bad("test-result", "Trustee's TEST result is PASS", "PASS", e.result ?? "null", "Trustee restoration test failed. Failing checks: " + e.checks.filter((c) => !c.passed).map((c) => c.id).join(", ")));
        cs.push(trusteeOk ? pass("trustee-rostered", "TEST signed by the rostered trustee the deposit was sealed to") : bad("trustee-rostered", "TEST signed by the rostered trustee the deposit was sealed to", d.recipientAddress ?? "null", e.actor));
        cs.push(e.contentDigest === d.contentDigest ? pass("test-digest", "TEST names the exact deposited content digest") : bad("test-digest", "TEST names the exact deposited content digest", d.contentDigest ?? "null", e.contentDigest ?? "null"));
        cs.push(e.depositCommitment === d.depositCommitment ? pass("test-commitment", "TEST names the exact deposit commitment") : bad("test-commitment", "TEST names the exact deposit commitment", d.depositCommitment ?? "null", e.depositCommitment ?? "null"));
        cs.push(e.testSpecDigest === testSpecDigest() ? pass("test-spec", "TEST names this verifier's pinned test-spec digest") : bad("test-spec", "TEST names this verifier's pinned test-spec digest", testSpecDigest(), e.testSpecDigest ?? "null"));
        d4.push(...cs);
        d4State = cs.some((c) => c.state === "fail") ? "FAIL" : "ATTESTED";
    }
    // ---- D5: independent reproduction ----
    const d5 = [];
    let d5State = "NOT RUN";
    let reproduceRun = false;
    if (!o.reproduceFixtureDir)
        d5.push(skip("fixture-digest", "Public fixture restored; digest equals the anchored digest", "Reproduction requires --reproduce and the public fixture."));
    else if (!dep)
        d5.push(skip("fixture-digest", "Public fixture restored; digest equals the anchored digest", "No DEPOSIT event to compare against."));
    else {
        reproduceRun = true;
        const { bytes, contentDigest } = bundleFromDir(o.reproduceFixtureDir, PINNED_FIXTURE_ID);
        if (contentDigest !== dep.event.contentDigest) {
            d5.push(bad("fixture-digest", "Public fixture digest equals the anchored content digest", dep.event.contentDigest ?? "null", contentDigest));
            d5State = "FAIL";
        }
        else {
            d5.push(pass("fixture-digest", "Public fixture digest equals the anchored content digest"));
            const run = await runPinnedFixture(parseBundle(bytes).files);
            for (const r of run.checks)
                d5.push(r.passed ? pass(`run-${r.id}`, `Pinned check ${r.id} passes on the public fixture`) : bad(`run-${r.id}`, `Pinned check ${r.id} passes on the public fixture`, "pass", r.detail ?? "fail"));
            d5State = run.passed ? "REPRODUCED" : "FAIL";
        }
    }
    // ---- assemble ----
    const events = proofs.map((p) => {
        const a = p.anchor, e = p.event;
        const at = a ? (confirmedAt.get(a.txHash) ?? a.confirmedAt) : null;
        return {
            type: e.type, actor: e.actor, eventHash: eventHash(e), prevEventHash: e.prevEventHash,
            txHash: a?.txHash ?? null, height: a?.height ?? null, confirmedAt: at ? new Date(at).toISOString() : null,
            explorerUrl: a ? EXPLORER_TX + a.txHash : null, result: e.result, contentDigest: e.contentDigest, depositCommitment: e.depositCommitment,
            anchorState: a ? "CONFIRMED" : "PREPARED",
        };
    });
    if (events.some((e) => e.anchorState !== "CONFIRMED"))
        limits.push("Some events carry no anchor and are not confirmed.");
    limits.push("The roster file was supplied by the person running this verification; its pinning is outside this report.");
    const head = events.length ? { index: events.length - 1, eventHash: events[events.length - 1].eventHash } : null;
    const roleOf = (a) => o.roster.parties.find((x) => x.address === a);
    const report = parseReport({
        schema: "exeetqi.report.v1", generatedAt: (o.now ?? new Date()).toISOString(), mode: "live",
        verifier: { version: VERIFIER_VERSION, chainChecked: chainWanted && chainReachable, reproduceRun },
        caseId, chainId, roster: o.roster.parties.map((p) => ({ role: p.role, address: p.address, fingerprint: p.fingerprint })), head,
        dimensions: { d1: { state: d1State, checks: d1 }, d2: { state: d2State, checks: d2 }, d3: { state: d3State, checks: d3 }, d4: { state: d4State, checks: d4 }, d5: { state: d5State, checks: d5 } },
        events, limits,
    });
    void roleOf;
    const dims = Object.values(report.dimensions);
    const anyFail = dims.some((d) => d.state === "FAIL");
    const exitCode = anyFail ? EXIT.CRYPTO : chainWanted && !(chainReachable) ? EXIT.CHAIN : EXIT.OK;
    return { report, exitCode };
}
void ExqError;
