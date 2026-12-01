// Independent verifier: five dimensions, reported separately, emitted as the shared exeetqi.report.v1 contract.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { bundleFromDir, parseBundle } from "./bundle.js";
import { EXIT, fail } from "./errors.js";
import { checkProofMath, eventHash, parseProof } from "./events.js";
import { parseReport } from "./contract.js";
import { anchorProblems } from "./anchor-check.js";
import { checkEvidence, originalStoppedProven } from "./evidence-rules.js";
import { PINNED_FIXTURE_ID } from "./pinned.js";
import { REQUIRED_TEST_CHECKS, runPinnedFixture, testSpecDigest } from "./runner.js";
import { ACTOR_ROLE, MAX_CASE_ENTRIES, MAX_PROOF_BYTES, checkTransition, decodeEnvelopeText, readBounded } from "./store.js";
import { fingerprintOf } from "./vault.js";
import { sha256Hex, unb64 } from "./util.js";
export const VERIFIER_VERSION = "exeetqi-verifier/0.3.0";
/** The QoreChain explorer's testnet view of a transaction (the default view is mainnet, which cannot find testnet hashes). */
export const explorerTxUrl = (hash) => `https://explore.qore.network/tx/${hash}?network=testnet`;
const pass = (id, label, detail) => ({ id, label, state: "pass", ...(detail ? { detail } : {}) });
const skip = (id, label, detail) => ({ id, label, state: "skipped", detail });
const bad = (id, label, expected, actual, detail) => ({ id, label, state: "fail", expected, actual, ...(detail ? { detail } : {}) });
function loadProofs(dir) {
    if (!existsSync(dir) || !statSync(dir).isDirectory())
        fail("EXQ-800", `not a directory: ${dir}`, EXIT.VALIDATION);
    const files = readdirSync(dir).filter((f) => f.endsWith(".exq")).sort();
    if (files.length > MAX_CASE_ENTRIES)
        fail("EXQ-809", `more than ${MAX_CASE_ENTRIES} events`, EXIT.VALIDATION);
    return files.map((f) => parseProof(readBounded(join(dir, f), MAX_PROOF_BYTES)));
}
export async function verifyDir(o) {
    const proofs = loadProofs(o.dir);
    if (o.roster.chainId && o.chain && o.roster.chainId !== o.chain.chainId)
        fail("EXQ-812", `the pinned roster is for chain ${o.roster.chainId} but the connected chain is ${o.chain.chainId}`, EXIT.VALIDATION);
    const chainWanted = !!o.chain;
    let chainReachable = chainWanted;
    const limits = [];
    const first = proofs[0]?.event;
    const caseId = first?.caseId ?? "(none)", chainId = first?.chainId ?? o.chain?.chainId ?? "(unknown)";
    // ---- D1: maths, links, lifecycle consistency, supplied ciphertext ----
    const d1 = [];
    if (proofs.length === 0)
        d1.push(pass("no-events", "No events found in this folder; nothing to check"));
    const expectedChain = o.roster.chainId ?? o.chain?.chainId ?? first?.chainId;
    if (proofs.length) {
        const off = proofs.findIndex((p) => p.event.chainId !== expectedChain);
        d1.push(off < 0 ? pass("chain-id", `All ${proofs.length} events name chain ${expectedChain}${o.roster.chainId ? " (the pinned roster's chain)" : ""}`) : bad("chain-id", "Every event names the expected chain", String(expectedChain), `event ${off}: ${proofs[off].event.chainId}`));
    }
    proofs.forEach((p, i) => {
        const ev = checkEvidence(p);
        d1.push(ev === null ? pass(`event-${i}-evidence`, `Event ${i} (${p.event.type}): evidence is complete and self-consistent (check vector, test spec, request fields)`) : bad(`event-${i}-evidence`, `Event ${i} (${p.event.type}): ${ev.message}`, "complete, non-contradictory evidence", ev.message, ev.code));
        if (p.event.type === "RECOVER" && p.event.result === "PASS" && !originalStoppedProven(p))
            limits.push(`Event ${i} (RECOVER) does not record that the original service was stopped; this report makes no claim about it.`);
        const m = checkProofMath(p);
        if (m.ok)
            d1.push(pass(`event-${i}-math`, `Event ${i} (${p.event.type}): hash, statement and both signatures are consistent`));
        else
            for (const pr of m.problems)
                d1.push(bad(`event-${i}-${pr.id}`, `Event ${i} (${p.event.type}): ${pr.detail}`, pr.expected, pr.actual));
        const t = checkTransition(proofs.slice(0, i), p);
        if (t === null)
            d1.push(pass(`event-${i}-link`, `Event ${i}: previous hash, deposit identity, digest, commitment, signer role and transition are consistent`));
        else
            d1.push(bad(`event-${i}-link`, `Event ${i} (${p.event.type}): ${t.message}`, i ? eventHash(proofs[i - 1].event) : "null", p.event.prevEventHash ?? "null", t.code));
        // A DEPOSIT that records a failed vendor smoke test is disclosed, never hidden.
        if (p.event.type === "DEPOSIT" && p.event.checks.some((c) => c.id === "smoke-test" && !c.passed))
            limits.push(`Event ${i} (DEPOSIT) records that the vendor's local smoke test did NOT pass (a baseline deposit).`);
    });
    // Ciphertext supplied next to the events is checked against the anchored envelope hashes; absent ciphertext is reported as absent.
    const envDir = join(o.dir, "envelopes");
    proofs.forEach((p, i) => {
        const e = p.event;
        const isCipher = (e.type === "DEPOSIT" || (e.type === "RELEASE" && e.result === "APPROVE")) && e.envelopeHash;
        if (!isCipher)
            return;
        const f = join(envDir, `${e.envelopeHash}.qoreseal`);
        if (!existsSync(f)) {
            limits.push(`Ciphertext for event ${i} (${e.type}) was not supplied: its envelope hash is anchored but was not independently checked.`);
            return;
        }
        let actual = "unreadable";
        try {
            actual = sha256Hex(decodeEnvelopeText(readBounded(f, 8 * 1024 * 1024).toString("utf8")));
        }
        catch { /* reported below */ }
        d1.push(actual === e.envelopeHash ? pass(`event-${i}-ciphertext`, `Event ${i} (${e.type}): supplied ciphertext hashes to the anchored envelope hash`) : bad(`event-${i}-ciphertext`, `Event ${i} (${e.type}): supplied ciphertext hashes to the anchored envelope hash`, e.envelopeHash, actual));
    });
    if (proofs.some((p) => originalStoppedProven(p)))
        limits.push("The original-service-stopped check is the customer's own signed statement (connection refused at the stated address); no third party observed it.");
    const d1State = d1.some((c) => c.state === "fail") ? "FAIL" : "VALID";
    // ---- D2: identity (every event, not just the last per signer) ----
    const d2 = [];
    proofs.forEach((p, i) => {
        const party = o.roster.parties.find((x) => x.address === p.event.actor);
        const fp = fingerprintOf(unb64(p.signerKeys.pqPublicKey));
        const want = ACTOR_ROLE[p.event.type];
        const lab = `Event ${i} (${p.event.type})`;
        if (!party)
            d2.push(bad(`event-${i}-roster`, `${lab}: signer is in the pinned roster`, "listed in roster", p.event.actor));
        else if (party.role !== want)
            d2.push(bad(`event-${i}-role`, `${lab}: signed by the ${want}`, want, party.role));
        else if (party.fingerprint !== fp)
            d2.push(bad(`event-${i}-key`, `${lab}: signing key matches the pinned fingerprint`, party.fingerprint, fp));
        else
            d2.push(pass(`event-${i}-roster`, `${lab}: ${party.role} ${p.event.actor.slice(0, 10)}…, signing key matches the pinned fingerprint`));
    });
    let allChainKeysMatch = false;
    if (chainWanted && proofs.length) {
        try {
            const seen = new Map();
            let all = true;
            let ki = 0;
            for (const p of proofs) {
                const key = `${p.event.actor}|${p.signerKeys.pqPublicKey}`;
                if (seen.has(key))
                    continue;
                ki++;
                const k = await o.chain.pqKey(p.event.actor);
                const party = o.roster.parties.find((x) => x.address === p.event.actor);
                if (!party) {
                    seen.set(key, false);
                    continue;
                }
                if (!k.registered || !k.publicKey) {
                    all = false;
                    seen.set(key, false);
                    d2.push(bad(`chain-key-${ki}`, `${party.role}: ML-DSA-87 key registered on chain`, "registered", "not registered"));
                    continue;
                }
                const same = Buffer.from(k.publicKey).equals(Buffer.from(unb64(p.signerKeys.pqPublicKey)));
                seen.set(key, same);
                if (same)
                    d2.push(pass(`chain-key-${ki}`, `${party.role}: signing key equals the key registered on chain now`));
                else {
                    all = false;
                    d2.push(skip(`chain-key-${ki}`, `${party.role}: an event's signing key differs from the key registered now`, "The current registry key differs from a key that signed. Historical identity is not established by this check; this is UNVERIFIED, not a pass and not proof of forgery."));
                }
            }
            allChainKeysMatch = all;
            limits.push("Identity (D2) compares each signing key with the key registered on chain NOW; it does not prove which key was registered when the event was signed.");
        }
        catch (e) {
            chainReachable = false;
            limits.push(`Chain unreachable during D2: ${e.message}`);
        }
    }
    else if (proofs.length)
        d2.push(skip("chain-key", "Each signer's key equals the on-chain ML-DSA-87 key", "Chain not queried (offline). Not a failure."));
    const d2State = d2.some((c) => c.state === "fail") ? "FAIL" : allChainKeysMatch && chainReachable && proofs.length && !d2.some((c) => c.state === "skipped") ? "VERIFIED" : "UNVERIFIED";
    // ---- D3: anchoring (shared definition with import) ----
    const d3 = [];
    const confirmedAt = new Map();
    let d3State = "UNVERIFIED";
    if (chainWanted && chainReachable && proofs.length) {
        try {
            for (let i = 0; i < proofs.length; i++) {
                const p = proofs[i];
                const tx = p.anchor ? await o.chain.getTx(p.anchor.txHash) : null;
                const problems = anchorProblems(tx, p, `Event ${i} (${p.event.type})`, `event-${i}`);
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
    // ---- D4: trustee-attested restoration (complete check vector required) ----
    const d4 = [];
    let d4State = "NOT RUN";
    const dep = [...proofs].reverse().find((p) => p.event.type === "DEPOSIT");
    const test = dep && [...proofs].reverse().find((p) => p.event.type === "TEST" && p.event.depositId === dep.event.depositId);
    const L = "Rostered trustee signed PASS for the exact digest, commitment and test spec";
    if (d1State === "FAIL")
        d4.push(skip("trustee-pass", L, "Not evaluated: dimension 1 failed, so the evidence cannot be trusted."));
    else if (!dep || !test)
        d4.push(skip("trustee-pass", L, "No TEST event for the latest deposit."));
    else {
        const e = test.event, d = dep.event;
        const trusteeOk = o.roster.parties.some((x) => x.role === "trustee" && x.address === e.actor) && d.recipientAddress === e.actor;
        const cs = [];
        cs.push(e.result === "PASS" ? pass("test-result", "Trustee's TEST result is PASS") : bad("test-result", "Trustee's TEST result is PASS", "PASS", e.result ?? "null", "The trustee did not pass the package. Execution stops at the first failed stage; failing checks: " + e.checks.filter((c) => !c.passed).map((c) => c.id).join(", ")));
        const have = new Map(e.checks.map((c) => [c.id, c.passed]));
        const missing = REQUIRED_TEST_CHECKS.filter((id) => !have.has(id));
        const failing = REQUIRED_TEST_CHECKS.filter((id) => have.get(id) === false);
        if (e.result === "PASS")
            cs.push(missing.length === 0 ? pass("check-vector", "TEST carries the complete required check vector") : bad("check-vector", "TEST carries the complete required check vector", REQUIRED_TEST_CHECKS.join(", "), `missing: ${missing.join(", ")}`));
        if (e.result === "PASS" && failing.length)
            cs.push(bad("check-consistency", "A PASS has every required check passed", "all required checks passed", `failed: ${failing.join(", ")}`, "The trustee's PASS contradicts its own failed checks."));
        // A FAIL legitimately stops at the first failed stage (for example before execution), so later checks are not required.
        if (e.result === "FAIL" && failing.length === 0)
            cs.push(bad("check-consistency", "A FAIL names at least one failed check", "at least one failed check", "none failed", "The trustee's FAIL contradicts its own checks."));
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
            explorerUrl: a ? explorerTxUrl(a.txHash) : null, result: e.result, contentDigest: e.contentDigest, depositCommitment: e.depositCommitment,
            anchorState: a ? "CONFIRMED" : "PREPARED",
        };
    });
    if (events.some((e) => e.anchorState !== "CONFIRMED"))
        limits.push("Some events carry no anchor and are not confirmed.");
    limits.push("The roster file was supplied by the person running this verification; its pinning is outside this report.");
    const head = events.length ? { index: events.length - 1, eventHash: events[events.length - 1].eventHash } : null;
    const report = parseReport({
        schema: "exeetqi.report.v1", generatedAt: (o.now ?? new Date()).toISOString(), mode: "live",
        verifier: { version: VERIFIER_VERSION, chainChecked: chainWanted && chainReachable, reproduceRun },
        caseId, chainId, roster: o.roster.parties.map((p) => ({ role: p.role, address: p.address, fingerprint: p.fingerprint })), head,
        dimensions: { d1: { state: d1State, checks: d1 }, d2: { state: d2State, checks: d2 }, d3: { state: d3State, checks: d3 }, d4: { state: d4State, checks: d4 }, d5: { state: d5State, checks: d5 } },
        events, limits,
    });
    const anyFail = Object.values(report.dimensions).some((d) => d.state === "FAIL");
    const dd = report.dimensions;
    // A verification the caller explicitly asked for must not end in general success while its evidence is still unverified.
    const incomplete = (chainWanted && proofs.length > 0 && (dd.d2.state !== "VERIFIED" || dd.d3.state !== "VERIFIED")) || (!!o.reproduceFixtureDir && dd.d5.state !== "REPRODUCED");
    return { report, exitCode: anyFail ? EXIT.CRYPTO : incomplete ? EXIT.CHAIN : EXIT.OK };
}
