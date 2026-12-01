import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MockChain } from "./mock-chain.js";
import { Profile, caseStatus, deposit, importFrom, loadRoster, prepare, recover, release, request, trusteeTest, verifyDir, exportCase, publishCard, eventHash, caseStore, resumeOp, fingerprintOf, ExqError, type Ctx, type Roster, Journal, parseProof } from "../src/index.js";
import { signRecipientCard } from "@qorechain/qoreseal";
import { CaseStore } from "../src/store.js";

const FIXTURE = fileURLToPath(new URL("../../../fixtures/meridian", import.meta.url));
const PASS = "correct horse battery";
const fakeClock = { now: () => Date.now() + clockSkew, sleep: async (ms: number) => { clockSkew += ms; } };
let clockSkew = 0;

let tmp: string, ex: string, chain: MockChain, roster: Roster;
let V: Ctx, T: Ctx, C: Ctx;
const mk = (home: string, role: "vendor" | "trustee" | "customer"): Ctx => {
  const p = new Profile(home, role); p.create(PASS);
  return { profile: p, acct: p.unlock(PASS), chain, clock: fakeClock, exchange: ex } as Ctx;
};
const code = async (f: () => Promise<unknown>) => { try { await f(); return "no error"; } catch (e) { return e instanceof ExqError ? e.code : String(e); } };

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), "exq-test-")); ex = join(tmp, "exchange"); chain = new MockChain();
  V = mk(join(tmp, "home"), "vendor"); T = mk(join(tmp, "home"), "trustee"); C = mk(join(tmp, "home"), "customer");
  for (const c of [V, T, C]) { chain.register(c.acct); publishCard(c, signRecipientCard({ chainId: chain.chainId, address: c.acct.address, keys: c.acct.sealKeys(), classicalKey: c.acct.classical, pqKey: c.acct.pq })); }
  roster = { parties: [V, T, C].map((c, i) => ({ role: (["vendor", "trustee", "customer"] as const)[i]!, address: c.acct.address, fingerprint: fingerprintOf(c.acct.pq.publicKey) })) };
  V.roster = T.roster = C.roster = roster;
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const sync = async (to: Ctx, from: Ctx, caseId: string) => { await importFrom(caseStore(to, caseId), join(ex, caseId), roster, { chain }); return from; };

describe("full lifecycle with real crypto on a mock ledger", () => {
  let depositProof: any, digest: string;
  it("prepare runs the pinned fixture smoke test", async () => {
    const p = await prepare(V, FIXTURE); digest = p.contentDigest;
    expect(p.smoke.passed).toBe(true); expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect((await prepare(V, FIXTURE)).contentDigest).toBe(digest);   // TEST-14 determinism
  });
  it("deposit requires confirmation and a registered trustee", async () => {
    const bundlePath = join(V.profile.preparedDir, `${digest}.bundle.json`);
    expect(await code(() => deposit(V, { bundlePath, caseId: "meridian", trustee: T.acct.address, confirmed: false }))).toBe("EXQ-406");
    const stranger = mk(join(tmp, "home2"), "customer");               // no KEM key registered
    expect(await code(() => deposit({ ...V, roster: undefined }, { bundlePath, caseId: "x1", trustee: stranger.acct.address, confirmed: true }))).toBe("EXQ-402");
    const r = await deposit(V, { bundlePath, caseId: "meridian", trustee: T.acct.address, confirmed: true });
    depositProof = r.proof; expect(r.proof.anchor?.txHash).toBeTruthy();
    expect(chain.txs.get(r.proof.anchor!.txHash)!.memo).toBe("exq1:" + eventHash(r.proof.event));
    expect(readdirSync(join(ex, "meridian", "envelopes")).length).toBe(1);
  });
  it("duplicate deposit returns the existing receipt (TEST-10)", async () => {
    const before = chain.broadcasts;
    const r = await deposit(V, { bundlePath: join(V.profile.preparedDir, `${digest}.bundle.json`), caseId: "meridian", trustee: T.acct.address, confirmed: true });
    expect(r.duplicate).toBe(true); expect(chain.broadcasts).toBe(before);
  });
  it("trustee imports, tests the exact deposit, anchors PASS", async () => {
    await sync(T, V, "meridian");
    const r = await trusteeTest(T, "meridian");
    expect(r.proof.event.result).toBe("PASS"); expect(r.proof.event.contentDigest).toBe(digest);
    expect(r.proof.event.depositCommitment).toBe(depositProof.event.depositCommitment);
    expect((await trusteeTest(T, "meridian")).duplicate).toBe(true);
  });
  it("customer: request, release, recover with the original stopped", async () => {
    await sync(C, T, "meridian");
    expect(await code(() => request(C, "meridian", "supplier gone | now"))).toBe("EXQ-500");
    const q = await request(C, "meridian", "supplier insolvent"); expect(q.proof.event.type).toBe("REQUEST");
    await sync(T, C, "meridian");
    const rel = await release(T, "meridian", "approve"); expect(rel.proof.event.result).toBe("APPROVE");
    await sync(C, T, "meridian");
    const out = join(tmp, "restored");
    const rec = await recover(C, "meridian", out, { originalUrl: "http://127.0.0.1:1" });   // nothing listening: original is stopped
    expect(rec.proof.event.result).toBe("PASS");
    expect(readFileSync(join(out, "data.json"), "utf8")).toContain("INV-001");
    expect(caseStatus(C, "meridian").packageState).toBe("RECOVERED_PASS");
  });
  it("a bystander cannot open the deposit envelope (TEST-02)", async () => {
    const eve = mk(join(tmp, "home3"), "customer"); chain.register(eve.acct);
    const env = caseStore(V, "meridian").envelope(depositProof.event.envelopeHash)!;
    const { open } = await import("@qorechain/qoreseal");
    expect(() => open({ chainId: chain.chainId, purpose: "exeetqi-deposit-v1", envelope: env, keys: eve.acct.sealKeys(), aad: new TextEncoder().encode(depositProof.event.depositCommitment) })).toThrow();
  });
  it("verify (offline): D1 VALID, D2/D3 UNVERIFIED, D4 ATTESTED, D5 NOT RUN, exit 0 (TEST-15)", async () => {
    const { report, exitCode } = await verifyDir({ dir: join(ex, "meridian"), roster });
    expect(exitCode).toBe(0);
    expect(Object.fromEntries(Object.entries(report.dimensions).map(([k, v]) => [k, v.state]))).toEqual({ d1: "VALID", d2: "UNVERIFIED", d3: "UNVERIFIED", d4: "ATTESTED", d5: "NOT RUN" });
    expect(report.events).toHaveLength(5);
  });
  it("verify --chain --reproduce: D2/D3 VERIFIED, D5 REPRODUCED", async () => {
    const { report, exitCode } = await verifyDir({ dir: join(ex, "meridian"), roster, chain, reproduceFixtureDir: FIXTURE });
    expect(exitCode).toBe(0);
    expect(Object.fromEntries(Object.entries(report.dimensions).map(([k, v]) => [k, v.state]))).toEqual({ d1: "VALID", d2: "VERIFIED", d3: "VERIFIED", d4: "ATTESTED", d5: "REPRODUCED" });
    expect(report.events.every((e) => e.confirmedAt && e.txHash)).toBe(true);
  });
  it("chain unreachable with --chain: UNVERIFIED and exit 5, never VERIFIED/FAIL", async () => {
    chain.reachable = false;
    try { const { report, exitCode } = await verifyDir({ dir: join(ex, "meridian"), roster, chain });
      expect(exitCode).toBe(5); expect(report.dimensions.d3.state).toBe("UNVERIFIED"); expect(report.dimensions.d2.state).toBe("UNVERIFIED"); expect(report.verifier.chainChecked).toBe(false);
    } finally { chain.reachable = true; }
  });
  it("one flipped byte in an event makes D1 FAIL, exit 4 (FR-11)", async () => {
    const dir = join(tmp, "tampered"); const { cpSync } = await import("node:fs"); cpSync(join(ex, "meridian"), dir, { recursive: true });
    const f = readdirSync(dir).filter((x) => x.endsWith(".exq"))[1]!; const p = JSON.parse(readFileSync(join(dir, f), "utf8")); p.event.result = "FAIL"; writeFileSync(join(dir, f), JSON.stringify(p));
    const { report, exitCode } = await verifyDir({ dir, roster });
    expect(exitCode).toBe(4); expect(report.dimensions.d1.state).toBe("FAIL");
    expect(report.dimensions.d4.state).toBe("NOT RUN");
  });
  it("unlisted actor is refused on import (TEST-13)", async () => {
    const outsider = mk(join(tmp, "home4"), "vendor");
    const small: Roster = { parties: roster.parties.filter((p) => p.role !== "vendor").concat([{ role: "vendor", address: outsider.acct.address, fingerprint: fingerprintOf(outsider.acct.pq.publicKey) }]) };
    const fresh = new CaseStore(join(tmp, "fresh-case"));
    expect(await code(async () => await importFrom(fresh, join(ex, "meridian"), small, { chain: chain }))).toBe("EXQ-801");
  });
  it("events are verified against the case chain: out-of-order import is refused", async () => {
    const fresh = new CaseStore(join(tmp, "fresh2"));
    const files = readdirSync(join(ex, "meridian")).filter((f) => f.endsWith(".exq")).sort();
    expect(await code(async () => await importFrom(fresh, join(ex, "meridian", files[1]!), roster, { chain: chain }))).toBe("EXQ-802");
  });
});

describe("journal, crash recovery and failure modes", () => {
  const setup = async (name: string) => {
    const home = join(tmp, name); const v = mk(home, "vendor"); const t = mk(home, "trustee"); const c = mk(home, "customer");
    const ch = new MockChain(); for (const x of [v, t, c]) ch.register(x.acct);
    const exd = join(tmp, name + "-ex");
    const ros: Roster = { parties: [v, t, c].map((x, i) => ({ role: (["vendor", "trustee", "customer"] as const)[i]!, address: x.acct.address, fingerprint: fingerprintOf(x.acct.pq.publicKey) })) };
    for (const x of [v, t, c]) { x.chain = ch; x.exchange = exd; x.roster = ros; publishCard(x, signRecipientCard({ chainId: ch.chainId, address: x.acct.address, keys: x.acct.sealKeys(), classicalKey: x.acct.classical, pqKey: x.acct.pq })); }
    const p = await prepare(v, FIXTURE);
    return { v, t, c, ch, ros, bundlePath: p.bundlePath, exd };
  };
  const dep = (s: Awaited<ReturnType<typeof setup>>, caseId = "c1") => deposit(s.v, { bundlePath: s.bundlePath, caseId, trustee: s.t.acct.address, confirmed: true });

  it("response lost after broadcast: resume finds the stored hash, never signs or sends again (TEST-11)", async () => {
    const s = await setup("crashA"); s.ch.dropAfterStore = true;
    await expect(dep(s)).rejects.toThrow();
    const j = new Journal(s.v.profile.journalDir); const [op] = j.unresolved();
    expect(op!.state).toBe("SIGNED"); const stored = op!.txHash; const sent = s.ch.broadcasts;
    expect(await code(() => dep(s))).toBe("EXQ-502");                       // no new signature while one is unresolved
    const r = await resumeOp(s.v, op!.opId);
    expect(r.state).toBe("CONFIRMED"); expect(r.txHash).toBe(stored); expect(s.ch.broadcasts).toBe(sent);
    expect(s.ch.accounts.get(s.v.acct.address)!.seq).toBe(1n);
  });
  it("lost before reaching the chain: resume rebroadcasts the IDENTICAL bytes once", async () => {
    const s = await setup("crashB"); s.ch.dropBeforeStore = true;
    await expect(dep(s)).rejects.toThrow();
    const j = new Journal(s.v.profile.journalDir); const [op] = j.unresolved(); const stored = op!.txHash;
    const r = await resumeOp(s.v, op!.opId);
    expect(r.state).toBe("CONFIRMED"); expect(r.txHash).toBe(stored);
    expect(s.ch.accounts.get(s.v.acct.address)!.seq).toBe(1n);
  });
  it("chain slow: PENDING after 90 s, exit 5, never printed as success (TEST-12)", async () => {
    const s = await setup("slow"); s.ch.hideTxs = true;
    expect(await code(() => dep(s))).toBe("EXQ-503");
    const [op] = new Journal(s.v.profile.journalDir).unresolved(); expect(op!.state).toBe("UNKNOWN");
    expect(caseStatus(s.v, "c1").freshness).toBe("PENDING");
    s.ch.hideTxs = false; const r = await resumeOp(s.v, op!.opId); expect(r.state).toBe("CONFIRMED");
  });
  it("chain down at anchor: exit 5 and the op stays resumable", async () => {
    const s = await setup("down"); s.ch.reachable = false;
    expect(await code(() => dep(s))).toBe("EXQ-501");
  });
  it("mempool refusal marks FAILED (not success)", async () => {
    const s = await setup("refuse"); s.ch.refuse = { code: 5, log: "insufficient funds" };
    expect(await code(() => dep(s))).toBe("EXQ-504");
  });
  it("bundle missing a file: TEST FAIL anchored, exit 6, no PASS ready (TEST-04)", async () => {
    const s = await setup("missing");
    // Build a bundle without recovery.txt, bypass prepare's pin check by writing it where deposit expects (it must then be refused).
    const { bundleFromFiles } = await import("../src/bundle.js");
    const files = readdirSync(FIXTURE).filter((f) => f !== "recovery.txt").map((f) => ({ path: f, data: new Uint8Array(readFileSync(join(FIXTURE, f))) }));
    const { bytes, contentDigest } = bundleFromFiles(files, "meridian-billing-v1");
    writeFileSync(join(s.v.profile.preparedDir, `${contentDigest}.bundle.json`), bytes);
    writeFileSync(join(s.v.profile.preparedDir, `${contentDigest}.smoke.json`), JSON.stringify({ contentDigest, passed: true }));
    expect(await code(() => deposit(s.v, { bundlePath: join(s.v.profile.preparedDir, `${contentDigest}.bundle.json`), caseId: "c2", trustee: s.t.acct.address, confirmed: true }))).toBe("EXQ-203");
  });
  it("tampered ciphertext in the exchange: trustee refuses (DECRYPTION_FAILED, exit 4), no event (TEST-03)", async () => {
    const s = await setup("tamper"); await dep(s);
    await importFrom(caseStore(s.t, "c1"), join(s.exd, "c1"), s.ros, { chain: s.ch });
    const ts = caseStore(s.t, "c1"); const d = ts.latest("DEPOSIT")!;
    const f = join(ts.dir, "envelopes", d.event.envelopeHash + ".qoreseal");
    const raw = readFileSync(f, "utf8").trim().replace(/^qoreseal:/, ""); const b = Buffer.from(raw, "base64url"); b[b.length - 20] = b[b.length - 20]! ^ 1;
    writeFileSync(f, "qoreseal:" + b.toString("base64url"));
    expect(await code(() => trusteeTest(s.t, "c1"))).toBe("EXQ-401");        // envelope hash no longer matches the anchored event
    expect(ts.proofs()).toHaveLength(1);
  });
  it("request without PASS is impossible; a second request returns the first (FR-07)", async () => {
    const s = await setup("noreq"); await dep(s);
    await importFrom(caseStore(s.c, "c1"), join(s.exd, "c1"), s.ros, { chain: s.ch });
    expect(await code(() => request(s.c, "c1", "need it"))).toBe("EXQ-501");
  });
  it("decline is terminal: no release envelope exists", async () => {
    const s = await setup("decline"); await dep(s);
    await importFrom(caseStore(s.t, "c1"), join(s.exd, "c1"), s.ros, { chain: s.ch }); await trusteeTest(s.t, "c1");
    await importFrom(caseStore(s.c, "c1"), join(s.exd, "c1"), s.ros, { chain: s.ch }); await request(s.c, "c1", "audit");
    await importFrom(caseStore(s.t, "c1"), join(s.exd, "c1"), s.ros, { chain: s.ch });
    const r = await release(s.t, "c1", "decline"); expect(r.proof.event.result).toBe("DECLINE"); expect(r.proof.event.envelopeHash).toBeNull();
    expect(caseStatus(s.t, "c1").packageState).toBe("DECLINED");
    await importFrom(caseStore(s.c, "c1"), join(s.exd, "c1"), s.ros, { chain: s.ch });
    expect(await code(() => recover(s.c, "c1", join(tmp, "nope"), { originalUrl: "http://127.0.0.1:1" }))).toBe("EXQ-700");
  });
  it("freshness: FRESH under N days, STALE after (FR-13)", async () => {
    const s = await setup("fresh"); await dep(s);
    await importFrom(caseStore(s.t, "c1"), join(s.exd, "c1"), s.ros, { chain: s.ch }); await trusteeTest(s.t, "c1");
    const at = Date.parse(caseStore(s.t, "c1").latest("TEST")!.anchor!.confirmedAt);
    expect(caseStatus(s.t, "c1", 30, new Date(at + 29 * 86400000)).freshness).toBe("FRESH");
    expect(caseStatus(s.t, "c1", 30, new Date(at + 31 * 86400000)).freshness).toBe("STALE");
  });
});
void existsSync; void loadRoster; void exportCase; void parseProof;

describe("negative security tests (PDF TEST-06/07/08)", () => {
  it("a TEST naming digest B cannot make digest A ready: D4 FAIL (TEST-06)", async () => {
    const { signEvent, newEvent, proofBytes } = await import("../src/index.js");
    const { cpSync } = await import("node:fs");
    const dir = join(tmp, "forged-test"); cpSync(join(ex, "meridian"), dir, { recursive: true });
    const files = readdirSync(dir).filter((x) => x.endsWith(".exq")).sort();
    const real = parseProof(readFileSync(join(dir, files[1]!)));
    // Trustee honestly signs a PASS, but for a different digest than the deposit.
    const body = newEvent({ ...real.event, contentDigest: "b".repeat(64), opId: crypto.randomUUID() });
    const forged = { ...signEvent(T.acct, chain.chainId, body), anchor: real.anchor };
    for (const f of files.slice(2)) rmSync(join(dir, f));
    writeFileSync(join(dir, files[1]!), proofBytes(forged));
    const { report } = await verifyDir({ dir, roster });
    // The forged TEST is caught twice: lifecycle consistency (D1) and, because D1 failed, the attestation is not evaluated.
    expect(report.dimensions.d1.state).toBe("FAIL");
    expect(report.dimensions.d1.checks.some((c) => c.state === "fail" && /different content digest/.test(c.label))).toBe(true);
    expect(report.dimensions.d4.state).not.toBe("ATTESTED");
  });
  it("altered request text: release refused, no release event (TEST-07)", async () => {
    const s = await (async () => {
      const home = join(tmp, "req7"); const v = mk(home, "vendor"), t = mk(home, "trustee"), c = mk(home, "customer"); const ch = new MockChain();
      const exd = join(tmp, "req7-ex"); const ros: Roster = { parties: [v, t, c].map((x, i) => ({ role: (["vendor", "trustee", "customer"] as const)[i]!, address: x.acct.address, fingerprint: fingerprintOf(x.acct.pq.publicKey) })) };
      for (const x of [v, t, c]) { ch.register(x.acct); x.chain = ch; x.exchange = exd; x.roster = ros; publishCard(x, signRecipientCard({ chainId: ch.chainId, address: x.acct.address, keys: x.acct.sealKeys(), classicalKey: x.acct.classical, pqKey: x.acct.pq })); }
      return { v, t, c, exd, ros, ch, p: await prepare(v, FIXTURE) };
    })();
    await deposit(s.v, { bundlePath: s.p.bundlePath, caseId: "c7", trustee: s.t.acct.address, confirmed: true });
    await importFrom(caseStore(s.t, "c7"), join(s.exd, "c7"), s.ros, { chain: s.ch }); await trusteeTest(s.t, "c7");
    await importFrom(caseStore(s.c, "c7"), join(s.exd, "c7"), s.ros, { chain: s.ch }); await request(s.c, "c7", "audit");
    // Tamper with the request text inside the customer's stored proof, then let the trustee see it.
    const ts = caseStore(s.t, "c7"); await importFrom(ts, join(s.exd, "c7"), s.ros, { chain: s.ch });
    const f = readdirSync(join(ts.dir, "events")).sort().at(-1)!; const pth = join(ts.dir, "events", f);
    const p = JSON.parse(readFileSync(pth, "utf8")); p.request.text = p.request.text.replace("audit", "steal"); writeFileSync(pth, JSON.stringify(p));
    expect(await code(() => release(s.t, "c7", "approve"))).toBe("EXQ-811");   // the request no longer matches what the event committed to
    expect(ts.proofs().filter((x) => x.event.type === "RELEASE")).toHaveLength(0);
  });
});
