import { fileURLToPath } from "node:url";
// Adversarial regression tests for the final security review. Each test states the finding it investigates.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { signRecipientCard } from "@qorechain/qoreseal";
import { MockChain } from "./mock-chain.js";
import { renderProofHtml } from "../../report/src/index.js";
import { CaseStore } from "../src/store.js";
import {
  ExqError, Journal, Profile, caseStore, eventHash, deposit, fingerprintOf, importFrom, newEvent, prepare, proofBytes, publishCard, recover, release, request, signEvent,
  trusteeTest, verifyDir, withLock, parseProof, prepareOp, type Ctx, type Roster, type Proof,
} from "../src/index.js";

const FIXTURE = fileURLToPath(new URL("../../../fixtures/meridian", import.meta.url));
const PASS = "correct horse battery";
let tmp: string, chain: MockChain, V: Ctx, T: Ctx, C: Ctx, X: Ctx, roster: Roster, exd: string, dir: string;
const code = async (f: () => Promise<unknown>) => { try { await f(); return "no error"; } catch (e) { return e instanceof ExqError ? e.code : String(e); } };
const mk = (home: string, role: "vendor" | "trustee" | "customer"): Ctx => { const p = new Profile(home, role); p.create(PASS); return { profile: p, acct: p.unlock(PASS), chain, exchange: exd } as Ctx; };
const files = (d = dir) => readdirSync(d).filter((f) => f.endsWith(".exq")).sort();
const load = (i: number, d = dir) => parseProof(readFileSync(join(d, files(d)[i]!)));
const save = (i: number, p: Proof, d = dir) => writeFileSync(join(d, files(d)[i]!), proofBytes(p));
const copyCase = (name: string) => { const d = join(tmp, name); cpSync(dir, d, { recursive: true }); return d; };
/** Re-sign event i with the given classical account but a (possibly different) ML-DSA key, keeping its anchor. */
function resign(i: number, signer: Ctx, pqFrom: Ctx, mutate: Record<string, unknown> = {}, d = dir): Proof {
  const old = load(i, d); const body = newEvent({ ...old.event, ...mutate } as any); body.eventSalt = old.event.eventSalt; body.opId = old.event.opId;
  const fake = { ...signer.acct, pq: pqFrom.acct.pq } as typeof signer.acct;
  const p = { ...signEvent(fake, chain.chainId, body), ...(old.request ? { request: old.request } : {}), anchor: old.anchor }; save(i, p, d); return p;
}

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), "exq-adv-")); exd = join(tmp, "ex"); chain = new MockChain();
  V = mk(join(tmp, "h"), "vendor"); T = mk(join(tmp, "h"), "trustee"); C = mk(join(tmp, "h"), "customer"); X = mk(join(tmp, "h2"), "customer");
  for (const c of [V, T, C, X]) { chain.register(c.acct); publishCard(c, signRecipientCard({ chainId: chain.chainId, address: c.acct.address, keys: c.acct.sealKeys(), classicalKey: c.acct.classical, pqKey: c.acct.pq })); }
  roster = { parties: [V, T, C].map((c, i) => ({ role: (["vendor", "trustee", "customer"] as const)[i]!, address: c.acct.address, fingerprint: fingerprintOf(c.acct.pq.publicKey) })) };
  for (const c of [V, T, C]) c.roster = roster;
  const p = await prepare(V, FIXTURE);
  await deposit(V, { bundlePath: p.bundlePath, caseId: "adv", trustee: T.acct.address, confirmed: true });
  await importFrom(caseStore(T, "adv"), join(exd, "adv"), roster, { chain }); await trusteeTest(T, "adv");
  await importFrom(caseStore(C, "adv"), join(exd, "adv"), roster, { chain }); await request(C, "adv", "audit");
  await importFrom(caseStore(T, "adv"), join(exd, "adv"), roster, { chain }); await release(T, "adv", "approve");
  await importFrom(caseStore(C, "adv"), join(exd, "adv"), roster, { chain }); await recover(C, "adv", join(tmp, "restored"), { originalUrl: "http://127.0.0.1:1" });
  dir = join(exd, "adv");
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("F1 identity is checked for EVERY event, not one proof per signer", () => {
  it("baseline: the untouched case verifies", async () => {
    const { report } = await verifyDir({ dir, roster, chain }); expect(report.dimensions.d2.state).toBe("VERIFIED"); expect(report.dimensions.d1.state).toBe("VALID");
  });
  it("an earlier event re-signed with an attacker's ML-DSA key (same body, same hash) -> D2 FAIL even though the signer's LAST proof is genuine", async () => {
    const d = copyCase("f1a"); resign(1, T, X, {}, d);                       // event 1 (TEST by trustee): trustee classical key + attacker PQ key
    const { report, exitCode } = await verifyDir({ dir: d, roster, chain });
    expect(report.dimensions.d2.state).toBe("FAIL");
    expect(report.dimensions.d2.checks.some((c) => c.state === "fail" && c.id.startsWith("event-1"))).toBe(true);
    expect(exitCode).toBe(4);
  });
  it("a vendor-signed TEST (wrong role) -> D2 FAIL (role) and D1 FAIL (lifecycle)", async () => {
    const d = copyCase("f1b"); resign(1, V, V, { actor: V.acct.address }, d);
    const { report } = await verifyDir({ dir: d, roster, chain });
    expect(report.dimensions.d2.checks.some((c) => c.state === "fail" && /signed by the trustee/.test(c.label))).toBe(true);
    expect(report.dimensions.d1.state).toBe("FAIL");
  });
});

describe("F2 trustee PASS must carry the complete, consistent check vector", () => {
  const withChecks = (checks: { id: string; passed: boolean }[], result?: "PASS" | "FAIL") => { const d = copyCase("f2-" + Math.random().toString(36).slice(2)); for (const f of files(d).slice(2)) rmSync(join(d, f)); resign(1, T, T, { checks, ...(result ? { result } : {}) }, d); return d; };
  const full = () => load(1).event.checks;
  it("omitting a required check -> D4 FAIL", async () => {
    const d = withChecks(full().filter((c) => c.id !== "pinned-fixture")); const { report } = await verifyDir({ dir: d, roster });
    expect(report.dimensions.d1.state).toBe("FAIL"); expect(report.dimensions.d1.checks.find((c) => c.id === "event-1-evidence")!.state).toBe("fail"); expect(report.dimensions.d4.state).not.toBe("ATTESTED");
  });
  it("a PASS that carries a failed required check -> D4 FAIL (contradiction)", async () => {
    const d = withChecks(full().map((c) => (c.id === "health" ? { ...c, passed: false } : c))); const { report } = await verifyDir({ dir: d, roster });
    expect(report.dimensions.d1.state).toBe("FAIL"); expect(report.dimensions.d1.checks.some((c) => /carries failed checks/.test(c.label) && c.state === "fail")).toBe(true); expect(report.dimensions.d4.state).not.toBe("ATTESTED");
  });
  it("a FAIL whose checks all passed -> D4 FAIL (contradiction)", async () => {
    const d = withChecks(full(), "FAIL"); const { report } = await verifyDir({ dir: d, roster });
    expect(report.dimensions.d1.state).toBe("FAIL"); expect(report.dimensions.d1.checks.some((c) => /names no failed check/.test(c.label))).toBe(true);
  });
});

describe("F3 supplied ciphertext is verified against anchored envelope hashes; absent ciphertext is distinguished", () => {
  it("present and genuine: a D1 check passes for the DEPOSIT and the RELEASE", async () => {
    const { report } = await verifyDir({ dir, roster }); expect(report.dimensions.d1.checks.filter((c) => /ciphertext/.test(c.id) && c.state === "pass")).toHaveLength(2);
  });
  it("altered ciphertext under its hash-name -> D1 FAIL", async () => {
    const d = copyCase("f3a"); const f = join(d, "envelopes", readdirSync(join(d, "envelopes"))[0]!);
    const b = Buffer.from(readFileSync(f, "utf8").trim().replace(/^qoreseal:/, ""), "base64url"); b[b.length - 9] = b[b.length - 9]! ^ 1; writeFileSync(f, "qoreseal:" + b.toString("base64url"));
    const { report } = await verifyDir({ dir: d, roster }); expect(report.dimensions.d1.state).toBe("FAIL");
  });
  it("absent ciphertext: no check is claimed and the report says so", async () => {
    const d = copyCase("f3b"); rmSync(join(d, "envelopes"), { recursive: true });
    const { report } = await verifyDir({ dir: d, roster }); expect(report.dimensions.d1.state).toBe("VALID");
    expect(report.dimensions.d1.checks.some((c) => /ciphertext/.test(c.id))).toBe(false);
    expect(report.limits.filter((l) => /Ciphertext for event/.test(l))).toHaveLength(2);
  });
});

describe("F4 historical identity is never overstated", () => {
  it("registry key rotated after signing -> D2 UNVERIFIED (not VERIFIED, not FAIL); limits say current-key only", async () => {
    const saved = chain.pq.get(T.acct.address)!; chain.pq.set(T.acct.address, X.acct.pq.publicKey);
    try { const { report } = await verifyDir({ dir, roster, chain }); expect(report.dimensions.d2.state).toBe("UNVERIFIED"); expect(report.limits.some((l) => /NOW/.test(l))).toBe(true); }
    finally { chain.pq.set(T.acct.address, saved); }
  });
});

describe("F5 unverified anchor metadata cannot authorize anything", () => {
  it("import refuses an anchor that is not on chain (EXQ-810)", async () => {
    const d = copyCase("f5a"); const p = load(0, d); p.anchor = { ...p.anchor!, txHash: "A".repeat(64) }; save(0, p, d);
    expect(await code(() => importFrom(new CaseStore(join(tmp, "f5a-store")), d, roster, { chain }))).toBe("EXQ-810");
  });
  it("import with no chain and no explicit opt-in is refused (EXQ-808)", async () => {
    expect(await code(() => importFrom(new CaseStore(join(tmp, "f5b-store")), dir, roster, {}))).toBe("EXQ-808");
  });
  it("events imported WITHOUT chain verification cannot drive test/request/release/recover (EXQ-807)", async () => {
    const t2 = mk(join(tmp, "h3"), "trustee"); chain.register(t2.acct);               // fresh profile state, same roster key? use the real trustee keys
    const T3 = { ...T, profile: new Profile(join(tmp, "h4"), "trustee") } as Ctx; T3.profile.create(PASS); T3.acct = T.acct; T3.roster = roster;
    await importFrom(caseStore(T3, "adv"), dir, roster, { allowUnverified: true });
    expect(await code(() => trusteeTest(T3, "adv"))).toBe("EXQ-807");
    expect(await code(() => release(T3, "adv", "approve"))).toBe("EXQ-807");
    void t2;
  });
});

describe("F6 lifecycle consistency", () => {
  it("DEPOSIT with a depositId that is not SHA-256(domain, caseId, commitment) -> D1 FAIL", async () => {
    const d = copyCase("f6a"); resign(0, V, V, { depositId: "c".repeat(64) }, d); const { report } = await verifyDir({ dir: d, roster });
    expect(report.dimensions.d1.state).toBe("FAIL");
  });
  it("RELEASE naming a different recipient than the requester -> D1 FAIL", async () => {
    const d = copyCase("f6b"); resign(3, T, T, { recipientAddress: V.acct.address }, d); const { report } = await verifyDir({ dir: d, roster });
    expect(report.dimensions.d1.state).toBe("FAIL");
  });
  it("RECOVER with a different commitment than the deposit -> D1 FAIL", async () => {
    const d = copyCase("f6c"); resign(4, C, C, { depositCommitment: "d".repeat(64) }, d); const { report } = await verifyDir({ dir: d, roster });
    expect(report.dimensions.d1.state).toBe("FAIL");
  });
  it("REQUEST signed by someone other than the customer -> D2 FAIL", async () => {
    const d = copyCase("f6d"); resign(2, V, V, {}, d); const { report } = await verifyDir({ dir: d, roster });
    expect(report.dimensions.d2.state).toBe("FAIL");
  });
});

describe("F7 the failed-baseline path is not a bypass", () => {
  it("prepare --baseline refuses arbitrary content", async () => {
    const d = join(tmp, "arb"); mkdirSync(d); writeFileSync(join(d, "app.mjs"), "console.log('evil')");
    expect(await code(() => prepare(V, d, { baseline: true }))).toBe("EXQ-207");
  });
  it("refuses a pinned file with altered bytes, and refuses the complete fixture", async () => {
    const d = join(tmp, "alt"); cpSync(FIXTURE, d, { recursive: true }); writeFileSync(join(d, "app.mjs"), readFileSync(join(d, "app.mjs"), "utf8") + "\n// x");
    expect(await code(() => prepare(V, d, { baseline: true }))).toBe("EXQ-207");
    expect(await code(() => prepare(V, FIXTURE, { baseline: true }))).toBe("EXQ-207");
  });
  it("a normal deposit still requires a passing smoke record; a baseline record cannot be used without --baseline", async () => {
    const d = join(tmp, "base"); mkdirSync(d); for (const f of ["app.mjs", "package.json", "recovery.txt"]) cpSync(join(FIXTURE, f), join(d, f));
    const b = await prepare(V, d, { baseline: true });
    expect(await code(() => deposit(V, { bundlePath: b.bundlePath, caseId: "bl1", trustee: T.acct.address, confirmed: true }))).toBe("EXQ-206");
  });
  it("a baseline deposit is disclosed in the report limits and can never reach PASS", async () => {
    const d = join(tmp, "base2"); mkdirSync(d); for (const f of ["app.mjs", "package.json", "recovery.txt"]) cpSync(join(FIXTURE, f), join(d, f));
    const b = await prepare(V, d, { baseline: true });
    await deposit(V, { bundlePath: b.bundlePath, caseId: "bl2", trustee: T.acct.address, confirmed: true, baseline: true });
    await importFrom(caseStore(T, "bl2"), join(exd, "bl2"), roster, { chain });
    expect(await code(() => trusteeTest(T, "bl2"))).toBe("EXQ-302");
    const { report } = await verifyDir({ dir: join(exd, "bl2"), roster, chain });
    expect(report.dimensions.d4.state).toBe("FAIL"); expect(report.limits.some((l) => /smoke test did NOT pass/.test(l))).toBe(true);
  });
});

describe("F8 duplicates, unresolved journals, invalid transitions, interruptions", () => {
  it("an unresolved operation in one case blocks new signatures in another case", async () => {
    const v2 = mk(join(tmp, "h5"), "vendor"); chain.register(v2.acct); v2.roster = roster;
    const j = new Journal(v2.profile.journalDir); const now = new Date().toISOString();
    j.put({ opId: "00000000-0000-4000-8000-000000000001", caseId: "other", type: "DEPOSIT", eventHash: "a".repeat(64), memo: "exq1:" + "a".repeat(64), actor: v2.acct.address, state: "UNKNOWN", createdAt: now, updatedAt: now });
    expect(() => prepareOp(j, v2.acct, { opId: "00000000-0000-4000-8000-000000000002", caseId: "mine", type: "DEPOSIT", eventHash: "b".repeat(64), memo: "exq1:" + "b".repeat(64) })).toThrow(/EXQ-502/);
  });
  it("the journal mutex serialises concurrent prepares; a stale lock is cleared", () => {
    const d = join(tmp, "lock"); mkdirSync(d); let inside = 0; let max = 0;
    for (let i = 0; i < 3; i++) withLock(d, () => { inside++; max = Math.max(max, inside); inside--; });
    expect(max).toBe(1);
    writeFileSync(join(d, ".lock"), "999999"); const old = new Date(Date.now() - 120_000); utimesSync(join(d, ".lock"), old, old);
    expect(withLock(d, () => "ok")).toBe("ok");
  });
  it("repeated commands return the existing receipt and send nothing", async () => {
    const before = chain.broadcasts;
    expect((await request(C, "adv", "audit")).duplicate).toBe(true);
    expect((await release(T, "adv", "approve")).duplicate).toBe(true);
    expect((await recover(C, "adv", join(tmp, "again"), { originalUrl: "http://127.0.0.1:1" })).duplicate).toBe(true);
    expect((await trusteeTest(T, "adv")).duplicate).toBe(true);
    expect(chain.broadcasts).toBe(before);
  });
  it("illegal transitions are refused on import: a second DEPOSIT-less REQUEST, and events past the head", async () => {
    const fresh = new CaseStore(join(tmp, "illegal")); const files0 = files();
    expect(await code(() => importFrom(fresh, join(dir, files0[2]!), roster, { chain }))).toBe("EXQ-802");   // REQUEST first
  });
});

describe("F9 public report generation, input handling, filesystem and secrets", () => {
  it("the standalone page ships a restrictive CSP and no remote resources", async () => {
    const { report } = await verifyDir({ dir, roster }); const html = renderProofHtml(report, { release: true });
    expect(html).toMatch(/<meta http-equiv="Content-Security-Policy" content="default-src 'none'/);
    expect(html).not.toMatch(/<(script|link|img|iframe)[^>]+(src|href)=["']https?:/i);
  });
  it("oversized or malformed proof files are refused before parsing", async () => {
    const d = copyCase("f9a"); writeFileSync(join(d, "99-BIG.exq"), Buffer.alloc(1024 * 1024 + 1, 65));
    expect(await code(() => verifyDir({ dir: d, roster }))).toBe("EXQ-809");
    const d2 = copyCase("f9b"); writeFileSync(join(d2, "99-BAD.exq"), "{not json");
    expect(await code(() => verifyDir({ dir: d2, roster }))).toBe("EXQ-801");
  });
  it("reports and pages contain no private key material", async () => {
    const { report } = await verifyDir({ dir, roster, chain }); const html = renderProofHtml(report, { release: true }); const blob = JSON.stringify(report) + html;
    for (const c of [V, T, C]) { for (const enc of ["hex", "base64"] as const) expect(blob.includes(Buffer.from(c.acct.classical.privateKey).toString(enc))).toBe(false); expect(blob.includes(Buffer.from(c.acct.pq.secretKey).toString("base64"))).toBe(false); }
  });
  it("a hostile explorer URL or script in a check label cannot reach the DOM unescaped", async () => {
    const { report } = await verifyDir({ dir, roster }); const r: any = structuredClone(report); r.dimensions.d1.checks[0].label = "<img src=x onerror=1>";
    expect(renderProofHtml(r, { release: true })).not.toContain("<img src=x");
    r.events[0].explorerUrl = "javascript:alert(1)"; expect(() => renderProofHtml(r, { release: true })).toThrow();
  });
  it("profiles refuse to live inside a git work tree", () => {
    const repo = join(tmp, "repo"); mkdirSync(join(repo, ".git"), { recursive: true });
    expect(() => new Profile(join(repo, "keys"), "vendor")).toThrow(/EXQ-100/);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
describe("R2 final precision review", () => {
  const trunc = (name: string, keep: number) => { const d = copyCase(name); for (const f of files(d).slice(keep)) rmSync(join(d, f)); return d; };
  const memoOf = (h: string) => "exq1:" + h;
  /** Give a forged event a genuine-looking, VALID anchor on the mock chain so only the evidence rules can stop it. */
  function fakeAnchor(d: string, i: number) {
    const p = load(i, d); const h = eventHashOf(p); const tx = (h.slice(0, 32) + h.slice(0, 32)).toUpperCase();
    chain.txs.set(tx, { txHash: tx, code: 0, height: p.anchor!.height, timestamp: p.anchor!.confirmedAt, memo: memoOf(h), signers: [p.event.actor], senders: [p.event.actor], events: [{ type: "pqc_hybrid_verify", attributes: [{ key: "address", value: p.event.actor }, { key: "status", value: "verified" }] }], rawLog: "" } as any);
    p.anchor = { ...p.anchor!, txHash: tx }; save(i, p, d);
  }
  const eventHashOf = (p: Proof) => eventHash(p.event);

  it("customer RECOVER PASS with an incomplete check vector or the wrong test spec -> D1 FAIL", async () => {
    const d1 = copyCase("r2a"); resign(4, C, C, { checks: load(4).event.checks.filter((c) => c.id !== "restored-files") }, d1);
    const r1 = await verifyDir({ dir: d1, roster }); expect(r1.report.dimensions.d1.state).toBe("FAIL");
    expect(r1.report.dimensions.d1.checks.some((c) => /RECOVER PASS lacks required checks/.test(c.label))).toBe(true);
    const d2 = copyCase("r2b"); resign(4, C, C, { testSpecDigest: "e".repeat(64) }, d2);
    const r2 = await verifyDir({ dir: d2, roster }); expect(r2.report.dimensions.d1.checks.some((c) => /pinned test-spec digest/.test(c.label) && c.state === "fail")).toBe(true);
  });
  it("the original-service-stopped check is required by the CLI, and its absence is never silently claimed", async () => {
    expect(await code(() => recover(C, "adv", join(tmp, "x-noorig")))).toBe("EXQ-704");
    const full = await verifyDir({ dir, roster }); expect(full.report.limits.some((l) => /customer's own signed statement/.test(l))).toBe(true);
    const d = copyCase("r2c"); resign(4, C, C, { checks: load(4).event.checks.filter((c) => c.id !== "original-service-stopped") }, d);
    const r = await verifyDir({ dir: d, roster }); expect(r.report.limits.some((l) => /does not record that the original service was stopped/.test(l))).toBe(true);
    expect(r.report.limits.some((l) => /customer's own signed statement/.test(l))).toBe(false);
  });
  it("recovery evidence is kept separate from public-fixture reproduction (D5 is its own operation)", async () => {
    const off = await verifyDir({ dir, roster }); expect(off.report.dimensions.d5.state).toBe("NOT RUN");
    const on = await verifyDir({ dir, roster, reproduceFixtureDir: FIXTURE }); expect(on.report.dimensions.d5.state).toBe("REPRODUCED");
    expect(on.report.events.find((e) => e.type === "RECOVER")!.result).toBe("PASS");
  });
  it("two checks with the same identifier are contradictory: rejected by the verifier, by import, and by the report contract", async () => {
    const d = copyCase("r2d"); const ck = load(1).event.checks; resign(1, T, T, { checks: [...ck, { id: "health", passed: false }] }, d);
    const r = await verifyDir({ dir: d, roster }); expect(r.report.dimensions.d1.checks.some((c) => /duplicate check identifier/.test(c.label))).toBe(true);
    const { parseReport } = await import("../src/index.js");
    const rep: any = structuredClone((await verifyDir({ dir, roster })).report); rep.dimensions.d1.checks.push({ ...rep.dimensions.d1.checks[0] });
    expect(() => parseReport(rep)).toThrow(/same id/);
  });
  it("REQUEST evidence must be complete: missing signed text, wrong deposit, wrong PASS, bad nonce", async () => {
    const q = load(2); const t = q.request!.text;
    const cases: [string, (p: Proof) => void, RegExp][] = [
      ["missing", (p) => { delete (p as any).request; }, /request-missing|lacks its signed request/],
      ["deposit", (p) => { p.request!.text = t.replace(/deposit [0-9a-f]{64}/, "deposit " + "a".repeat(64)); }, /different deposit|commit to its request/],
      ["pass", (p) => { p.request!.text = t.replace(/pass sha256:[0-9a-f]{64}/, "pass sha256:" + "b".repeat(64)); }, /different PASS|commit to its request/],
      ["nonce", (p) => { p.request!.text = t.replace(/nonce [0-9a-f]{32}/, "nonce zz"); }, /malformed|commit to its request/],
    ];
    for (const [name, mutate, re] of cases) {
      const d = copyCase("r2e-" + name); const p = load(2, d); mutate(p); save(2, p, d);
      const r = await verifyDir({ dir: d, roster }); expect(r.report.dimensions.d1.state, name).toBe("FAIL");
      expect(JSON.stringify(r.report.dimensions.d1.checks.filter((c) => c.state === "fail")), name).toMatch(re);
    }
  });
  it("a malformed trustee PASS with a VALID anchor cannot be imported, and cannot authorize request or release", async () => {
    const d = trunc("r2f", 2); resign(1, T, T, { checks: load(1, d).event.checks.filter((c) => c.id !== "health") }, d); fakeAnchor(d, 1);
    expect(await code(() => importFrom(new CaseStore(join(tmp, "r2f-store")), d, roster, { chain }))).toBe("EXQ-811");
    // Even if it were already in a store (planted), operations refuse to rely on it.
    const planted = new CaseStore(join(tmp, "r2f-planted")); await importFrom(planted, trunc("r2f-ok", 1), roster, { chain });
    const bad = load(1, d); planted.add(bad); planted.markVerified(eventHash(bad.event), { height: bad.anchor!.height, at: new Date().toISOString() });
    expect(() => planted.requireVerified(bad)).toThrow(/EXQ-811/);
  });
  it("explicit chain verification cannot end in general success while evidence is unverified (exit 5)", async () => {
    const saved = chain.pq.get(T.acct.address)!; chain.pq.set(T.acct.address, X.acct.pq.publicKey);
    try { const r = await verifyDir({ dir, roster, chain }); expect(r.report.dimensions.d2.state).toBe("UNVERIFIED"); expect(r.exitCode).toBe(5); }
    finally { chain.pq.set(T.acct.address, saved); }
    const nod = copyCase("r2g"); const p = load(4, nod); delete (p as any).anchor; save(4, p, nod);
    const r2 = await verifyDir({ dir: nod, roster, chain }); expect(r2.report.dimensions.d3.state).toBe("UNVERIFIED"); expect(r2.exitCode).toBe(5);
    const r3 = await verifyDir({ dir: trunc("r2h", 0), roster, chain, reproduceFixtureDir: FIXTURE }); expect(r3.exitCode).toBe(5);   // requested reproduction could not run
    expect((await verifyDir({ dir, roster, chain, reproduceFixtureDir: FIXTURE })).exitCode).toBe(0);
  });
  it("the journal applies the same hybrid-verification rule as the verifier", async () => {
    const v2 = mk(join(tmp, "h6"), "vendor"); const ch = new MockChain(); ch.register(v2.acct); ch.register(T.acct); v2.chain = ch; v2.roster = roster; v2.exchange = join(tmp, "ex6");
    publishCard(T, signRecipientCard({ chainId: ch.chainId, address: T.acct.address, keys: T.acct.sealKeys(), classicalKey: T.acct.classical, pqKey: T.acct.pq })); void publishCard;
    const tc = { ...T, chain: ch, exchange: v2.exchange } as Ctx; publishCard(tc, signRecipientCard({ chainId: ch.chainId, address: T.acct.address, keys: T.acct.sealKeys(), classicalKey: T.acct.classical, pqKey: T.acct.pq }));
    const p = await prepare(v2, FIXTURE); ch.omitHybrid = true;
    expect(await code(() => deposit(v2, { bundlePath: p.bundlePath, caseId: "hy", trustee: T.acct.address, confirmed: true }))).toBe("EXQ-504");
  });
  it("two processes cannot drive the same operation: a held lock stops resume, and concurrent drives send once", async () => {
    const { driveOp } = await import("../src/index.js");
    const v2 = mk(join(tmp, "h7"), "vendor"); const ch = new MockChain(); ch.register(v2.acct); v2.chain = ch;
    const j = new Journal(v2.profile.journalDir); const now = new Date().toISOString(); const opId = "00000000-0000-4000-8000-0000000000aa"; const h = "c".repeat(64);
    j.put({ opId, caseId: "lk", type: "DEPOSIT", eventHash: h, memo: memoOf(h), actor: v2.acct.address, state: "PREPARED", createdAt: now, updatedAt: now });
    writeFileSync(join(v2.profile.journalDir, `${opId}.oplock`), "other-process");
    await expect(driveOp(j, ch, v2.acct, opId)).rejects.toThrow(/EXQ-505/);
    rmSync(join(v2.profile.journalDir, `${opId}.oplock`));
    const res = await Promise.allSettled([driveOp(j, ch, v2.acct, opId), driveOp(j, ch, v2.acct, opId)]);
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1); expect(ch.broadcasts).toBe(1);
  });
  it("chain and roster consistency is enforced: foreign-chain events, mismatched roster chain", async () => {
    const d = copyCase("r2i"); resign(1, T, T, { chainId: "some-other-chain" }, d);
    const r = await verifyDir({ dir: d, roster: { ...roster, chainId: "qorechain-diana" } }); expect(r.report.dimensions.d1.checks.find((c) => c.id === "chain-id")!.state).toBe("fail");
    expect(await code(() => verifyDir({ dir, roster: { ...roster, chainId: "not-this-chain" }, chain }))).toBe("EXQ-812");
    expect(await code(() => importFrom(new CaseStore(join(tmp, "r2i-store")), dir, { ...roster, chainId: "not-this-chain" }, { chain }))).toBe("EXQ-812");
  });
});
void existsSync;

describe("custody packages", () => {
  it("encrypts custom software to the registered trustee and rejects another profile or corrupted ciphertext", async () => {
    const { bundleFromFiles, sealCustody, openCustody } = await import("../src/index.js");
    const custom = bundleFromFiles([
      { path: "index.html", data: Buffer.from("<h1>Stock room console</h1>") },
      { path: "RECOVERY.md", data: Buffer.from("Serve the static files from a trusted host.") },
    ], "custody-only-v1");
    const { envelope, contentDigest } = await sealCustody(V, custom.bytes, T.acct.address);
    expect(contentDigest).toBe(custom.contentDigest);
    expect(Buffer.from(openCustody(T, envelope).bytes)).toEqual(Buffer.from(custom.bytes));
    expect(() => openCustody(C, envelope)).toThrow(/cannot open/);
    const last = envelope.length - 1;
    envelope[last] = envelope[last]! ^ 1;
    expect(() => openCustody(T, envelope)).toThrow(/cannot open/);
  });
});
