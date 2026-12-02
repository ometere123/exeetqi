import { createServer } from "node:http";
import { mkdtempSync, openSync, closeSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { generateSealKeys, recipientOf, seal } from "@qorechain/qoreseal";
import { bundleFromFiles } from "../../packages/core/dist/index.js";
import { openAgreements } from "../scripts/agreements.mjs";
import { anchorMemo, verifyRecoveryAnchor } from "../scripts/recovery-anchor.mjs";
import { walletCheck } from "../scripts/wallet-check.mjs";
import { checkStaticRecovery } from "../scripts/static-recovery.mjs";
import { createHash, randomUUID } from "node:crypto";
import { addressFromBytes } from "@qorechain/qoresign";
import { linkMessage, parseLinkMessage } from "../scripts/recipient-link.mjs";

const network = vi.hoisted(() => ({ key: null }));
vi.mock("@qorechain/qoreseal/network", () => ({ fetchMlkemPublicKey: async () => network.key }));
vi.mock("@qorechain/qoresign/network", async (importOriginal) => ({
  ...await importOriginal(),
  verifyMessageWithChain: async ({ signer, data, signature }) => {
    if (signature?.signer !== signer || signature?.message !== data) throw Error("Invalid fixture signature");
  },
}));

const owner = "qor156u3atc04764r378yf329ypurfwslnhylmfye0";
const supplier = "qor1wqgqequa7nyrtwt69ask92gsxmh03x0gltensg";
const trustee = "qor1qys4hluc6jak435g7uw3hwfaw8qu02lwphdlya";
const packageDigest = "1".repeat(64);
const digest = (value) => createHash("sha256").update(value).digest("hex");
let folder, store, server, origin, agreement;

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "exeetqi-web-test-"));
  const file = join(folder, "workspace.sqlite");
  closeSync(openSync(file, "wx", 0o600));
  store = await openAgreements(file);
  agreement = store.create(owner, { title: "Fixture", supplier, trustee });
  server = createServer((req, res) => void walletCheck(req, res, req.url, origin, store));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  store?.close();
  if (folder) rmSync(folder, { recursive: true, force: true });
});

function post(operation, payload, cookie = "") {
  return fetch(`${origin}/api/wallet-check/${operation}`, { method: "POST", headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
}

async function participant(address, depositId) {
  const { id, message } = await (await post("challenge", { address })).json();
  const result = await post("verify", { id, signature: { signer: address, message } });
  expect(result.status).toBe(200);
  const cookie = result.headers.get("set-cookie").split(";")[0];
  return (operation, additional = {}) => post(operation, { address, depositId, agreementId: agreement.id, ...additional }, cookie);
}

async function signed(user, subject, signer, details, payload = {}) {
  const prepare = await user(`prepare-${subject}`, details);
  expect(prepare.status, await prepare.clone().text()).toBe(200);
  const { id, message } = await prepare.json();
  return user(`record-${subject}`, { id, ...details, ...payload, signature: { signer, message } });
}

function deposit(attested = true) {
  const record = store.addDeposit(agreement.id, Buffer.from("encrypted fixture"));
  if (attested) store.attest({ depositId: record.id, address: trustee, contentDigest: packageDigest, message: "fixture attestation" }, {});
  return record.id;
}

it("enforces request ownership, release order, recipient custody and a matching recovery digest", async () => {
  const companion = addressFromBytes(Buffer.alloc(20, 22)).bech32;
  expect(store.bindRecipient(agreement.id, { wallet: owner, recipient: companion })).toBe(true);
  const id = deposit();
  expect(store.bindRecipient(agreement.id, { wallet: trustee, recipient: addressFromBytes(Buffer.alloc(20, 23)).bech32 })).toBe(false);
  const [asOwner, asSupplier, asTrustee] = await Promise.all([participant(owner, id), participant(supplier, id), participant(trustee, id)]);
  expect((await asSupplier("prepare-recovery", { action: "request" })).status).toBe(403);
  expect((await asSupplier("prepare-assignment")).status).toBe(404);
  expect((await signed(asOwner, "assignment", owner, {})).status).toBe(201);
  expect((await asTrustee("prepare-recovery", { action: "release" })).status).toBe(409);
  expect((await signed(asOwner, "recovery", owner, { action: "request" })).status).toBe(201);
  expect((await asOwner("prepare-recovery", { action: "request" })).status).toBe(409);
  expect((await asSupplier("prepare-anchor", { step: "request" })).status).toBe(403);
  const anchor = await asOwner("prepare-anchor", { step: "request" });
  expect((await anchor.json()).memo).toMatch(/^exq1:[a-f0-9]{64}$/);
  const keys = generateSealKeys();
  network.key = keys.mlkemPublicKey;
  const envelope = Buffer.from(seal({ chainId: "qorechain-diana", purpose: "fixture", mode: "hybrid", recipients: [recipientOf(keys)], plaintext: Buffer.from("fixture") }));
  expect((await signed(asTrustee, "recovery", trustee, { action: "release", releaseDigest: "0".repeat(64) }, { ciphertext: envelope.toString("base64") })).status).toBe(422);
  expect((await signed(asTrustee, "recovery", trustee, { action: "release", releaseDigest: digest(envelope) }, { ciphertext: envelope.toString("base64") })).status).toBe(201);
  expect((await asTrustee("get-release")).status).toBe(403);
  expect((await (await asOwner("get-release")).json()).sha256).toBe(digest(envelope));
  expect((await asOwner("prepare-recovery", { action: "confirm", contentDigest: "2".repeat(64) })).status).toBe(422);
  expect((await signed(asOwner, "recovery", owner, { action: "confirm", contentDigest: packageDigest })).status).toBe(201);
  const proof = await (await asSupplier("get-recovery-proof")).json();
  expect(proof.confirmation.signer).toBe(owner);
  expect(proof.assignment.message).toContain(`Supplier: ${supplier}`);
  expect(proof.release.message).toContain(`Encryption recipient: ${companion}`);
  expect(proof.anchors).toEqual([]);
});

it("limits each link challenge to the named local agreement, card and companion", () => {
  const now = Date.now();
  const companion = addressFromBytes(Buffer.alloc(20, 22)).bech32;
  const card = { address: companion };
  const message = linkMessage({ origin, agreementId: agreement.id, wallet: owner, recipient: companion, card,
    id: randomUUID(), issued: new Date(now).toISOString(), expires: new Date(now + 600_000).toISOString() });
  expect(parseLinkMessage(message)).toMatchObject({ agreementId: agreement.id, wallet: owner, recipient: companion });
  expect(() => parseLinkMessage(message.replace(`Companion: ${companion}`, `Companion: ${owner}`))).toThrow(/scope/);
  expect(() => parseLinkMessage(message.replace(origin, "https://remote.example"))).toThrow(/scope/);
});

it("records a terminal trustee refusal without authorizing release", async () => {
  const id = deposit();
  const asOwner = await participant(owner, id);
  const asTrustee = await participant(trustee, id);
  const report = { schema: "exeetqi.static-recovery-report.v1", contentDigest: packageDigest, manifestDigest: "2".repeat(64),
    result: "FAIL", checks: [{ id: "heading", kind: "utf8-includes", passed: false }] };
  expect((await asTrustee("prepare-review", { kind: "static", report: { ...report, result: "PASS" } })).status).toBe(422);
  expect((await signed(asTrustee, "review", trustee, { kind: "static", report })).status).toBe(201);
  expect((await asTrustee("prepare-review", { kind: "refused", reason: "release conditions unmet" })).status).toBe(409);
  expect((await signed(asOwner, "recovery", owner, { action: "request" })).status).toBe(201);
  expect((await signed(asTrustee, "review", trustee, { kind: "refused", reason: "release conditions unmet" })).status).toBe(201);
  expect((await asTrustee("prepare-recovery", { action: "release" })).status).toBe(409);
  expect((await asOwner("get-release")).status).toBe(404);
});

it("records failed validation, prevents positive attestations, and exports signed negative evidence", async () => {
  const id = deposit(false);
  const asTrustee = await participant(trustee, id);
  expect((await signed(asTrustee, "review", trustee, { kind: "validation-failed", reason: "package integrity check failed" })).status).toBe(201);
  expect((await asTrustee("prepare-attestation", { contentDigest: packageDigest })).status).toBe(409);
  expect((await (await asTrustee("get-recovery-proof")).json()).reviews[0].kind).toBe("validation-failed");
});

it("runs application-specific static package checks and refuses a wrong memo or signer", async () => {
  const checks = [{ id: "heading", kind: "utf8-includes", path: "index.html", expected: "Expected heading" }];
  const bundle = (text) => bundleFromFiles([
    { path: "index.html", data: Buffer.from(text) },
    { path: "exeetqi.recovery.json", data: Buffer.from(JSON.stringify({ schema: "exeetqi.static-recovery.v1", checks })) },
  ], "custody-only-v1").bytes;
  expect(checkStaticRecovery(bundle("Expected heading")).result).toBe("PASS");
  expect(checkStaticRecovery(bundle("Missing heading")).result).toBe("FAIL");

  const statement = { signer: owner, message: "fixture signed statement" };
  const txHash = "A".repeat(64);
  const tx = { txHash, height: 10, timestamp: "2026-12-02T00:00:00Z", code: 0, memo: anchorMemo(statement.message), senders: [owner],
    events: [{ type: "pqc_hybrid_verify", attributes: [{ key: "status", value: "verified" }, { key: "address", value: owner }] }] };
  await expect(verifyRecoveryAnchor(statement, txHash, { getTx: async () => tx })).resolves.toMatchObject({ txHash, height: 10 });
  await expect(verifyRecoveryAnchor({ ...statement, message: "different" }, txHash, { getTx: async () => tx })).rejects.toThrow(/commitment and signer/);
  await expect(verifyRecoveryAnchor({ ...statement, signer: trustee }, txHash, { getTx: async () => tx })).rejects.toThrow(/commitment and signer/);
});
