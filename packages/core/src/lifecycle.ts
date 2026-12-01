// The Exeetqi lifecycle (PDF section 5): prepare, deposit, test, request, release, recover, status, resume.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, chmodSync } from "node:fs";
import { dirname, join } from "node:path";
import { open, parseEnvelope, seal, verifyRecipientCard, type RecipientCard } from "@qorechain/qoreseal";
import { DEFAULT_CHAIN_ID, type Chain } from "./chain.js";
import { driveOp, prepareOp, realClock, type Clock } from "./anchor.js";
import { MAX_BUNDLE_BYTES, bundleFromDir, parseBundle } from "./bundle.js";
import { EXIT, ExqError, fail } from "./errors.js";
import { depositCommitmentOf, depositIdOf, eventHash, memoFor, newEvent, releaseContextOf, requestTextFor, signEvent, type EventBody, type Proof } from "./events.js";
import { Journal } from "./journal.js";
import { kemFingerprint } from "./register.js";
import { isPinnedFileSet, runPinnedFixture, testSpecDigest } from "./runner.js";
import { CaseStore, exportCase, loadRoster, type Roster } from "./store.js";
import type { Account, Profile } from "./vault.js";
import { PINNED_FIXTURE_FILES, PINNED_FIXTURE_ID } from "./pinned.js";
import { atomicWrite, b64, jcs, randomHex, sha256Hex, unb64, utf8 } from "./util.js";

export interface Ctx { profile: Profile; acct: Account; chain: Chain; clock?: Clock; exchange?: string; roster?: Roster }
const journalOf = (c: Ctx) => new Journal(c.profile.journalDir);
/** Operations may only rely on earlier events that are chain-verified, evidence-complete and for the connected chain. */
function useEvents(c: Ctx, store: CaseStore, ...ps: (Proof | undefined)[]) {
  store.requireVerified(...ps);
  for (const p of ps) if (p && p.event.chainId !== c.chain.chainId) fail("EXQ-812", `${p.event.type} is for chain ${p.event.chainId}, not the connected ${c.chain.chainId}`, EXIT.CRYPTO);
}
export const caseStore = (c: Ctx, caseId: string) => {
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(caseId)) fail("EXQ-200", "case id must be 1-64 characters of A-Z a-z 0-9 . _ -", EXIT.VALIDATION);
  return new CaseStore(join(c.profile.casesDir, caseId));
};

// ---------- anchoring ----------
export async function anchorAndSave(c: Ctx, store: CaseStore, body: EventBody, extra?: Partial<Proof>): Promise<Proof> {
  const j = journalOf(c);
  const proof: Proof = { ...signEvent(c.acct, c.chain.chainId, body), ...extra };
  const hash = eventHash(body);
  prepareOp(j, c.acct, { opId: body.opId, caseId: body.caseId, type: body.type, eventHash: hash, memo: memoFor(hash) });
  j.putProof(body.opId, proof);
  return finishOp(c, store, body.opId);
}
export async function finishOp(c: Ctx, store: CaseStore, opId: string): Promise<Proof> {
  const j = journalOf(c);
  const op = await driveOp(j, c.chain, c.acct, opId, c.clock ?? realClock);
  const proof = j.getProof<Proof>(opId);
  if (op.state === "FAILED") return fail("EXQ-504", `operation ${opId} FAILED: ${op.note}. Manual review required`, EXIT.CHAIN);
  if (op.state !== "CONFIRMED" || !proof) return fail("EXQ-503", `operation ${opId} is ${op.state} (never shown as success). Run: exeetqi resume --op ${opId}`, EXIT.CHAIN);
  const anchored: Proof = { ...proof, anchor: { txHash: op.txHash!, height: op.height!, confirmedAt: op.confirmedAt! } };
  if (!store.has(hash(anchored))) { store.add(anchored); store.markVerified(hash(anchored), { height: op.height!, at: new Date().toISOString() }); if (c.exchange) exportCase(store, anchored.event.caseId, c.exchange); }
  return anchored;
}
const hash = (p: Proof) => eventHash(p.event);

export async function resumeOp(c: Ctx, opId: string): Promise<{ proof?: Proof; state: string; txHash?: string }> {
  const j = journalOf(c); const op = j.get(opId);
  if (!op) return fail("EXQ-503", `unknown operation ${opId}`, EXIT.VALIDATION);
  const store = caseStore(c, op.caseId);
  try { const proof = await finishOp(c, store, opId); return { proof, state: "CONFIRMED", txHash: proof.anchor?.txHash }; }
  catch (e) { if (e instanceof ExqError) { const s = j.get(opId)!; return { state: s.state, txHash: s.txHash }; } throw e; }
}

// ---------- prepare ----------
export interface Prepared { contentDigest: string; bundlePath: string; smokePath: string; smoke: { passed: boolean; checks: unknown[]; ms: number }; bytes: number }
/** `baseline` builds the PDF's comparison case: the pinned fixture with at least one required file removed. It is never the pinned fixture, its smoke record says so, and the trustee rejects it at the pinned-fixture validation, before any execution. */
export async function prepare(c: Ctx, fixtureDir: string, o: { baseline?: boolean } = {}): Promise<Prepared> {
  const { bytes, contentDigest } = bundleFromDir(fixtureDir, o.baseline ? "meridian-billing-baseline" : PINNED_FIXTURE_ID);
  const { files } = parseBundle(bytes);
  if (o.baseline) {
    const pinned = new Map(PINNED_FIXTURE_FILES.map((f) => [f.path, f.sha256]));
    const subset = files.length > 0 && files.every((f) => pinned.get(f.path) === sha256Hex(f.data));
    if (!subset || files.length >= PINNED_FIXTURE_FILES.length) fail("EXQ-207", "a baseline must be the pinned fixture with at least one file removed and every remaining file byte-identical; arbitrary content is refused", EXIT.VALIDATION);
    const dir = c.profile.preparedDir; mkdirSync(dir, { recursive: true, mode: 0o700 });
    const bundlePath = join(dir, `${contentDigest}.bundle.json`), smokePath = join(dir, `${contentDigest}.smoke.json`);
    atomicWrite(bundlePath, bytes, 0o600);
    atomicWrite(smokePath, JSON.stringify({ contentDigest, passed: false, baseline: true, reason: "not the pinned fixture; cannot be smoke-tested", at: new Date().toISOString() }), 0o600);
    return { contentDigest, bundlePath, smokePath, smoke: { passed: false, checks: [], ms: 0 }, bytes: bytes.length };
  }
  if (!isPinnedFileSet(files)) fail("EXQ-203", "directory is not the pinned Meridian Billing fixture", EXIT.VALIDATION);
  const smoke = await runPinnedFixture(files);
  const dir = c.profile.preparedDir; mkdirSync(dir, { recursive: true, mode: 0o700 });
  const bundlePath = join(dir, `${contentDigest}.bundle.json`), smokePath = join(dir, `${contentDigest}.smoke.json`);
  atomicWrite(bundlePath, bytes, 0o600);
  atomicWrite(smokePath, JSON.stringify({ contentDigest, passed: smoke.passed, checks: smoke.checks, ms: smoke.ms, at: new Date().toISOString() }), 0o600);
  if (!smoke.passed) fail("EXQ-205", `local smoke test failed: ${JSON.stringify(smoke.checks.filter((x) => !x.passed))}`, EXIT.RESTORE);
  return { contentDigest, bundlePath, smokePath, smoke, bytes: bytes.length };
}

// ---------- shared helpers ----------
function readCard(c: Pick<Ctx, "exchange">, address: string): RecipientCard | undefined {
  if (!c.exchange) return undefined;
  const f = join(c.exchange, "cards", `${address}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) as RecipientCard : undefined;
}
export function publishCard(c: Ctx, card: RecipientCard) {
  if (!c.exchange) return;
  atomicWrite(join(c.exchange, "cards", `${card.address}.json`), JSON.stringify(card, null, 2), 0o644);
}
async function resolveRecipient(c: Pick<Ctx, "chain" | "exchange">, address: string) {
  const kem = await c.chain.kemKey(address);
  if (!kem.registered || !kem.publicKey) return fail("EXQ-402", `KEM_KEY_NOT_REGISTERED: ${address} has no ML-KEM-1024 key on chain`, EXIT.AUTH);
  const pq = await c.chain.pqKey(address);
  if (!pq.registered || !pq.publicKey) return fail("EXQ-402", `${address} has no ML-DSA-87 key on chain`, EXIT.AUTH);
  const card = readCard(c, address);
  if (!card) return fail("EXQ-404", `no signed recipient card for ${address} in the exchange folder; hybrid mode needs it`, EXIT.AUTH);
  try {
    const recipient = verifyRecipientCard({ card, chainId: c.chain.chainId, address, pqPublicKey: pq.publicKey, mlkemPublicKey: kem.publicKey });
    return { recipient, kemFp: kemFingerprint(kem.publicKey), pqFp: sha256Hex(pq.publicKey).slice(0, 32) };
  } catch (e) { return fail("EXQ-405", `recipient card refused: ${(e as Error).message}`, EXIT.AUTH); }
}
export const PURPOSE_DEPOSIT = "exeetqi-deposit-v1", PURPOSE_RELEASE = "exeetqi-release-v1";

const PURPOSE_CUSTODY = "exeetqi-custody-v1";
export const MAX_CUSTODY_ENVELOPE_BYTES = MAX_BUNDLE_BYTES + 4096;

function parseCustodyBundle(bytes: Uint8Array) {
  const parsed = parseBundle(bytes);
  if (parsed.bundle.manifest.fixtureId !== "custody-only-v1" || !parsed.files.length) {
    fail("EXQ-201", "expected a nonempty custody package", EXIT.VALIDATION);
  }
  return parsed;
}

/** Encrypt a portable custody package using a trustee card checked against Diana's current registries. */
export async function sealCustody(
  c: Pick<Ctx, "chain" | "exchange">,
  bytes: Uint8Array,
  address: string,
) {
  if (c.chain.chainId !== DEFAULT_CHAIN_ID || !/^qor1[023456789acdefghjklmnpqrstuvwxyz]{38}$/.test(address)) {
    fail("EXQ-402", "choose a QoreChain Diana recipient", EXIT.VALIDATION);
  }
  const { contentDigest } = parseCustodyBundle(bytes);
  const { recipient, kemFp, pqFp } = await resolveRecipient(c, address);
  const envelope = seal({ chainId: c.chain.chainId, purpose: PURPOSE_CUSTODY, recipients: [recipient], plaintext: bytes });
  return { envelope, contentDigest, kemFp, pqFp };
}

/** Decrypt and validate custody contents without extracting or executing the files. */
export function openCustody(c: Pick<Ctx, "acct">, envelope: Uint8Array) {
  if (envelope.length > MAX_CUSTODY_ENVELOPE_BYTES) fail("EXQ-201", "custody envelope exceeds the size limit", EXIT.VALIDATION);
  for (let index = c.acct.kemIndex; index >= 0; index--) {
    let bytes: Uint8Array;
    try {
      bytes = open({ chainId: DEFAULT_CHAIN_ID, purpose: PURPOSE_CUSTODY, envelope, keys: c.acct.sealKeys(index) });
    } catch {
      continue;
    }
    return { bytes, contentDigest: parseCustodyBundle(bytes).contentDigest };
  }
  return fail("EXQ-401", "this profile cannot open the custody envelope", EXIT.CRYPTO);
}

interface Payload { schema: "exeetqi.payload.v1"; bundle: unknown; depositSalt: string }
function openPayload(c: Ctx, envelope: Uint8Array, purpose: string, aad: string): { bundleBytes: Uint8Array; salt: Uint8Array } {
  let pt: Uint8Array | undefined;
  for (let i = c.acct.kemIndex; i >= 0 && !pt; i--) {
    try { pt = open({ chainId: c.chain.chainId, purpose, envelope, keys: c.acct.sealKeys(i), aad: utf8(aad) }); }
    catch (e) { if (i === 0) { const code = (e as { code?: string }).code ?? "DECRYPTION_FAILED"; fail("EXQ-401", `${code}: cannot open this envelope`, EXIT.CRYPTO); } }
  }
  const p = JSON.parse(Buffer.from(pt!).toString("utf8")) as Payload;
  if (p.schema !== "exeetqi.payload.v1") fail("EXQ-401", "unknown payload schema", EXIT.CRYPTO);
  return { bundleBytes: jcs(p.bundle), salt: unb64(p.depositSalt) };
}

// ---------- deposit (vendor) ----------
export async function deposit(c: Ctx, o: { bundlePath: string; caseId: string; trustee: string; confirmed: boolean; baseline?: boolean; confirm?: (info: { address: string; kemFingerprint: string; pqFingerprint: string }) => Promise<boolean> }) {
  const bytes = new Uint8Array(readFileSync(o.bundlePath));
  const { files, contentDigest } = parseBundle(bytes);
  const smokeF = join(c.profile.preparedDir, `${contentDigest}.smoke.json`);
  if (!existsSync(smokeF)) fail("EXQ-206", "no local smoke test recorded for this exact bundle digest (stale or missing); run prepare first", EXIT.VALIDATION);
  const smoke = JSON.parse(readFileSync(smokeF, "utf8"));
  const baseline = o.baseline === true && smoke.baseline === true;
  if (smoke.contentDigest !== contentDigest || (!smoke.passed && !baseline)) fail("EXQ-206", "smoke test did not pass for this bundle digest", EXIT.VALIDATION);
  if (!baseline && !isPinnedFileSet(files)) fail("EXQ-203", "bundle is not the pinned fixture", EXIT.VALIDATION);
  const store = caseStore(c, o.caseId);
  const dup = store.latest("DEPOSIT", (p) => p.event.contentDigest === contentDigest && p.event.recipientAddress === o.trustee && store.head() !== undefined && eventHash(store.head()!.event) === eventHash(p.event));
  if (dup) return { proof: dup, duplicate: true };
  if (c.roster && !c.roster.parties.some((p) => p.role === "trustee" && p.address === o.trustee)) fail("EXQ-801", `${o.trustee} is not the pinned trustee`, EXIT.AUTH);
  const t = await resolveRecipient(c, o.trustee);
  const info = { address: o.trustee, kemFingerprint: t.kemFp, pqFingerprint: t.pqFp };
  if (!o.confirmed && !(o.confirm && (await o.confirm(info)))) fail("EXQ-406", "not confirmed: check the trustee fingerprint, then pass --yes (default answer is No)", EXIT.AUTH);
  const salt = new Uint8Array(Buffer.from(randomHex(32), "hex"));
  const commitment = depositCommitmentOf(salt, contentDigest, c.chain.chainId, o.caseId);
  const payload: Payload = { schema: "exeetqi.payload.v1", bundle: JSON.parse(Buffer.from(bytes).toString("utf8")), depositSalt: b64(salt) };
  const envelope = seal({ chainId: c.chain.chainId, purpose: PURPOSE_DEPOSIT, recipients: [t.recipient], plaintext: jcs(payload), aad: utf8(commitment) });
  if (envelope.length > 6 * 1024 * 1024) fail("EXQ-201", "envelope exceeds 6 MiB", EXIT.VALIDATION);
  const envelopeHash = store.saveEnvelope(envelope);
  const head = store.head();
  const body = newEvent({
    chainId: c.chain.chainId, caseId: o.caseId, depositId: depositIdOf(o.caseId, commitment), type: "DEPOSIT", actor: c.acct.address,
    prevEventHash: head ? eventHash(head.event) : null, contentDigest, depositCommitment: commitment, envelopeHash, relatedEventHash: null,
    result: null, testSpecDigest: null, checks: [{ id: "smoke-test", passed: !baseline }], recipientAddress: o.trustee, keyFingerprint: t.kemFp,
  });
  return { proof: await anchorAndSave(c, store, body), duplicate: false, envelopeBytes: envelope.length };
}

// ---------- test (trustee) ----------
export async function trusteeTest(c: Ctx, caseId: string, depositRef?: string) {
  const store = caseStore(c, caseId);
  const dep = depositRef ? store.find(depositRef) : store.latest("DEPOSIT");
  if (!dep || dep.event.type !== "DEPOSIT") fail("EXQ-300", "no such deposit in this case (import it first)", EXIT.VALIDATION);
  const d = dep!.event;
  useEvents(c, store, dep);
  if (d.recipientAddress !== c.acct.address) fail("EXQ-300", "this deposit is not addressed to your profile", EXIT.AUTH);
  const head = store.head()!;
  if (eventHash(head.event) !== eventHash(d)) {
    const existing = store.latest("TEST", (p) => p.event.depositId === d.depositId);
    if (existing) return { proof: existing, duplicate: true };
    fail("EXQ-300", "case head is past this deposit", EXIT.VALIDATION);
  }
  const checks: { id: string; passed: boolean }[] = [];
  const env = store.envelope(d.envelopeHash!);
  const envOk = !!env && sha256Hex(env) === d.envelopeHash;
  checks.push({ id: "envelope-hash", passed: envOk });
  let contentDigest = d.contentDigest, result: "PASS" | "FAIL" = "FAIL", restore: Awaited<ReturnType<typeof runPinnedFixture>> | undefined, digestMismatch = false;
  if (!envOk) fail("EXQ-401", "envelope missing or its hash differs from the DEPOSIT event (SEC-03); refusing to attest", EXIT.CRYPTO);
  const { bundleBytes, salt } = openPayload(c, env!, PURPOSE_DEPOSIT, d.depositCommitment!);
  checks.push({ id: "decrypt", passed: true });
  let files: { path: string; data: Uint8Array }[] = [];
  let parsedOk = true, recomputed = "";
  try { const pb = parseBundle(bundleBytes); files = pb.files; recomputed = pb.contentDigest; } catch { parsedOk = false; }
  checks.push({ id: "bundle-valid", passed: parsedOk });
  if (parsedOk) {
    contentDigest = recomputed;
    const commit = depositCommitmentOf(salt, recomputed, c.chain.chainId, caseId);
    digestMismatch = recomputed !== d.contentDigest;
    checks.push({ id: "content-digest", passed: !digestMismatch });
    checks.push({ id: "deposit-commitment", passed: commit === d.depositCommitment });
    const pinned = isPinnedFileSet(files);
    checks.push({ id: "pinned-fixture", passed: pinned });
    if (pinned) { restore = await runPinnedFixture(files); for (const r of restore.checks) checks.push({ id: r.id, passed: r.passed }); }
  }
  result = checks.every((x) => x.passed) ? "PASS" : "FAIL";
  const body = newEvent({
    chainId: c.chain.chainId, caseId, depositId: d.depositId, type: "TEST", actor: c.acct.address, prevEventHash: eventHash(head.event),
    contentDigest, depositCommitment: d.depositCommitment, envelopeHash: d.envelopeHash, relatedEventHash: eventHash(d), result,
    testSpecDigest: testSpecDigest(), checks, recipientAddress: null, keyFingerprint: null,
  });
  const proof = await anchorAndSave(c, store, body);
  if (result === "FAIL") fail(digestMismatch ? "EXQ-301" : "EXQ-302", `TEST FAIL anchored (${proof.anchor!.txHash}); failing checks: ${checks.filter((x) => !x.passed).map((x) => x.id).join(", ")}`, EXIT.RESTORE);
  return { proof, duplicate: false, checks, restoreMs: restore?.ms };
}

// ---------- request (customer) ----------
export async function request(c: Ctx, caseId: string, reason: string, depositRef?: string) {
  if (!reason || reason.length > 500 || /[\r\n|]/.test(reason)) fail("EXQ-500", "reason must be 1-500 characters without newlines or '|'", EXIT.VALIDATION);
  const store = caseStore(c, caseId);
  const dep = depositRef ? store.find(depositRef) : store.latest("DEPOSIT");
  if (!dep) fail("EXQ-500", "no such deposit (import first)", EXIT.VALIDATION);
  const depositId = dep!.event.depositId;
  useEvents(c, store, dep);
  const already = store.latest("REQUEST", (p) => p.event.depositId === depositId);
  if (already) return { proof: already, duplicate: true };
  const pass = store.latest("TEST", (p) => p.event.depositId === depositId && p.event.result === "PASS");
  if (!pass) fail("EXQ-501", "no PASS test for this deposit; no PASS means no request", EXIT.AUTH);
  useEvents(c, store, pass);
  const head = store.head()!;
  if (eventHash(head.event) !== eventHash(pass!.event)) fail("EXQ-501", "latest event is not the PASS test", EXIT.AUTH);
  const nonce = randomHex(16);
  const text = requestTextFor(depositId, eventHash(pass!.event), nonce, reason);
  const { signMessage } = await import("@qorechain/qoresign");
  const sig = signMessage({ chainId: c.chain.chainId, signer: c.acct.address, data: text, classicalKey: c.acct.classical, pqKey: c.acct.pq });
  const body = newEvent({
    chainId: c.chain.chainId, caseId, depositId, type: "REQUEST", actor: c.acct.address, prevEventHash: eventHash(head.event),
    contentDigest: pass!.event.contentDigest, depositCommitment: null, envelopeHash: sha256Hex(utf8(text)), relatedEventHash: eventHash(pass!.event),
    result: null, testSpecDigest: null, checks: [], recipientAddress: null, keyFingerprint: null,
  });
  return { proof: await anchorAndSave(c, store, body, { request: { text, signature: sig } }), duplicate: false };
}

// ---------- release (trustee) ----------
export async function release(c: Ctx, caseId: string, decision: "approve" | "decline", requestRef?: string) {
  const store = caseStore(c, caseId);
  const req = requestRef ? store.find(requestRef) : store.latest("REQUEST");
  if (!req || req.event.type !== "REQUEST") fail("EXQ-600", "no such request (import it first)", EXIT.VALIDATION);
  const r = req!.event;
  useEvents(c, store, req);
  const existing = store.latest("RELEASE", (p) => p.event.relatedEventHash === eventHash(r));
  if (existing) return { proof: existing, duplicate: true };
  // Re-validate the request's signature and the roster before touching key material.
  const { checkProofMath } = await import("./events.js");
  const m = checkProofMath(req!);
  if (!m.ok) fail("EXQ-601", `request signature invalid: ${m.problems.map((x) => x.id).join(", ")}`, EXIT.AUTH);
  if (!c.roster) fail("EXQ-806", "a pinned roster is required to release", EXIT.VALIDATION);
  if (!c.roster!.parties.some((p) => p.role === "customer" && p.address === r.actor)) fail("EXQ-601", "request is not from the designated customer", EXIT.AUTH);
  const head = store.head()!;
  if (eventHash(head.event) !== eventHash(r)) fail("EXQ-600", "case head is past this request", EXIT.VALIDATION);
  const dep = store.latest("DEPOSIT", (p) => p.event.depositId === r.depositId)!;
  useEvents(c, store, dep);
  const base = { chainId: c.chain.chainId, caseId, depositId: r.depositId, type: "RELEASE" as const, actor: c.acct.address, prevEventHash: eventHash(head.event), contentDigest: dep.event.contentDigest, depositCommitment: dep.event.depositCommitment, relatedEventHash: eventHash(r), testSpecDigest: null };
  if (decision === "decline") {
    const body = newEvent({ ...base, envelopeHash: null, result: "DECLINE", checks: [], recipientAddress: null, keyFingerprint: null });
    return { proof: await anchorAndSave(c, store, body), duplicate: false };
  }
  const env = store.envelope(dep.event.envelopeHash!);
  if (!env || sha256Hex(env) !== dep.event.envelopeHash) fail("EXQ-401", "deposit envelope missing or altered", EXIT.CRYPTO);
  const { bundleBytes, salt } = openPayload(c, env!, PURPOSE_DEPOSIT, dep.event.depositCommitment!);
  const pb = parseBundle(bundleBytes);
  if (depositCommitmentOf(salt, pb.contentDigest, c.chain.chainId, caseId) !== dep.event.depositCommitment || pb.contentDigest !== dep.event.contentDigest)
    fail("EXQ-602", "commitment mismatch on re-opening the deposit; nothing published", EXIT.CRYPTO);
  const cust = await resolveRecipient(c, r.actor);
  const ctx = releaseContextOf(dep.event.depositCommitment!, eventHash(r), r.actor, caseId);
  const payload: Payload = { schema: "exeetqi.payload.v1", bundle: JSON.parse(Buffer.from(bundleBytes).toString("utf8")), depositSalt: b64(salt) };
  const envelope = seal({ chainId: c.chain.chainId, purpose: PURPOSE_RELEASE, recipients: [cust.recipient], plaintext: jcs(payload), aad: utf8(ctx) });
  const envelopeHash = store.saveEnvelope(envelope);
  const body = newEvent({ ...base, envelopeHash, result: "APPROVE", checks: [{ id: "request-signature", passed: true }, { id: "commitment-recheck", passed: true }], recipientAddress: r.actor, keyFingerprint: cust.kemFp });
  return { proof: await anchorAndSave(c, store, body), duplicate: false, envelopeBytes: envelope.length };
}

// ---------- recover (customer) ----------
export async function recover(c: Ctx, caseId: string, outDir: string, o: { releaseRef?: string; originalUrl?: string; skipOriginalCheck?: boolean } = {}) {
  // The defined recovery demonstration is "restored with the original service stopped": that check may not be silently omitted.
  if (!o.originalUrl && !o.skipOriginalCheck) fail("EXQ-704", "recover needs --original-url (the original service, which must be stopped) or an explicit --no-original-check; the RECOVER event will then NOT claim the original was stopped", EXIT.VALIDATION);
  const store = caseStore(c, caseId);
  const rel = o.releaseRef ? store.find(o.releaseRef) : store.latest("RELEASE", (p) => p.event.result === "APPROVE");
  if (!rel || rel.event.type !== "RELEASE" || rel.event.result !== "APPROVE") fail("EXQ-700", "no approved RELEASE in this case (import it first)", EXIT.VALIDATION);
  const re = rel!.event;
  useEvents(c, store, rel);
  if (re.recipientAddress !== c.acct.address) fail("EXQ-701", "NOT_A_RECIPIENT: this release is not addressed to your profile", EXIT.CRYPTO);
  const head = store.head()!;
  if (eventHash(head.event) !== eventHash(re)) { const ex = store.latest("RECOVER", (p) => p.event.result === "PASS" && p.event.depositId === re.depositId); if (ex) return { proof: ex, duplicate: true }; }
  const env = store.envelope(re.envelopeHash!);
  if (!env || sha256Hex(env) !== re.envelopeHash) fail("EXQ-401", "release envelope missing or its hash differs from the RELEASE event", EXIT.CRYPTO);
  const dep = store.latest("DEPOSIT", (p) => p.event.depositId === re.depositId)!;
  useEvents(c, store, dep);
  const ctx = releaseContextOf(dep.event.depositCommitment!, re.relatedEventHash!, c.acct.address, caseId);
  const { bundleBytes, salt } = openPayload(c, env!, PURPOSE_RELEASE, ctx);
  const checks: { id: string; passed: boolean }[] = [{ id: "decrypt", passed: true }];
  const pb = parseBundle(bundleBytes);
  checks.push({ id: "content-digest", passed: pb.contentDigest === re.contentDigest });
  checks.push({ id: "deposit-commitment", passed: depositCommitmentOf(salt, pb.contentDigest, c.chain.chainId, caseId) === re.depositCommitment });
  const pinned = isPinnedFileSet(pb.files); checks.push({ id: "pinned-fixture", passed: pinned });
  if (o.originalUrl) {
    let reachable = true;
    try { await fetch(new URL("/health", o.originalUrl), { signal: AbortSignal.timeout(2000) }); } catch { reachable = false; }
    checks.push({ id: "original-service-stopped", passed: !reachable });
  }
  let files: { path: string; data: Uint8Array }[] = pb.files;
  if (existsSync(outDir) && readdirSync(outDir).length) fail("EXQ-702", `output directory ${outDir} is not empty`, EXIT.VALIDATION);
  for (const f of files) { const p = join(outDir, f.path); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, f.data); chmodSync(p, 0o600); }
  checks.push({ id: "restored-files", passed: files.every((f) => sha256Hex(readFileSync(join(outDir, f.path))) === sha256Hex(f.data)) });
  if (pinned) { const run = await runPinnedFixture(files); for (const r of run.checks) checks.push({ id: r.id, passed: r.passed }); }
  const result = checks.every((x) => x.passed) ? "PASS" : "FAIL";
  const body = newEvent({
    chainId: c.chain.chainId, caseId, depositId: re.depositId, type: "RECOVER", actor: c.acct.address, prevEventHash: eventHash(head.event),
    contentDigest: pb.contentDigest, depositCommitment: re.depositCommitment, envelopeHash: re.envelopeHash, relatedEventHash: eventHash(re),
    result, testSpecDigest: testSpecDigest(), checks, recipientAddress: null, keyFingerprint: null,
  });
  const proof = await anchorAndSave(c, store, body);
  if (result === "FAIL") fail("EXQ-703", `RECOVER FAIL anchored; failing checks: ${checks.filter((x) => !x.passed).map((x) => x.id).join(", ")}`, EXIT.RESTORE);
  return { proof, duplicate: false, checks };
}

// ---------- status ----------
export function caseStatus(c: Ctx, caseId: string, freshDays = 30, now = new Date()) {
  const store = caseStore(c, caseId); const j = journalOf(c);
  const pending = j.unresolved();
  const dep = store.latest("DEPOSIT");
  const test = dep && store.latest("TEST", (p) => p.event.depositId === dep.event.depositId && p.event.result === "PASS");
  let packageState = "DRAFT";
  const ps = store.proofs(); const last = ps[ps.length - 1];
  if (last) {
    const e = last.event;
    packageState = e.type === "DEPOSIT" ? "DEPOSITED" : e.type === "TEST" ? (e.result === "PASS" ? "TESTED_PASS" : "TESTED_FAIL") : e.type === "REQUEST" ? "REQUESTED"
      : e.type === "RELEASE" ? (e.result === "APPROVE" ? "RELEASED" : "DECLINED") : (e.result === "PASS" ? "RECOVERED_PASS" : "RECOVER_FAIL");
  }
  let freshness: "FRESH" | "STALE" | "PENDING" = "STALE";
  if (pending.length) freshness = "PENDING";
  else if (test?.anchor) freshness = (now.getTime() - Date.parse(test.anchor.confirmedAt)) / 86400000 < freshDays ? "FRESH" : "STALE";
  return { caseId, packageState, freshness, freshDays, latestPassAt: test?.anchor?.confirmedAt ?? null, pendingOps: pending.map((o) => ({ opId: o.opId, type: o.type, state: o.state, txHash: o.txHash ?? null })), events: ps.length };
}
export { loadRoster };
void readdirSync; void parseEnvelope;
