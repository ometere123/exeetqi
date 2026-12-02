import { createHash, randomUUID } from "node:crypto";
import { verifyMessageWithChain } from "@qorechain/qoresign/network";
import { parseEnvelope, recipientHint } from "@qorechain/qoreseal";
import { fetchMlkemPublicKey } from "@qorechain/qoreseal/network";
import { anchorMemo, verifyRecoveryAnchor } from "./recovery-anchor.mjs";
import { checkRecipientCard, linkMessage, publicCard, publicSignature, verifyRecipientLink } from "./recipient-link.mjs";

const chainId = "qorechain-diana";
const rest = "https://api-testnet.qore.host";
const challenges = new Map();
const sessions = new Map();
const lifetime = 180_000;
const sessionLifetime = 1800;
const packageLimit = 5 * 1024 * 1024 + 4096;
const recoveryRoutes = new Set(["prepare-recovery", "record-recovery", "get-release", "get-recovery-proof", "prepare-anchor", "confirm-anchor"]);
const depositRoutes = new Set(["list-deposits", "add-deposit", "get-deposit", "prepare-attestation", "record-attestation", "prepare-review", "record-review", ...recoveryRoutes]);
const sha256 = /^[\da-f]{64}$/;
const fetchWithTimeout = (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(12_000) });

function activeSession(req) {
  const token = /(?:^|;\s*)exeetqi_session=([\da-f-]+)(?:;|$)/i.exec(req.headers.cookie ?? "")?.[1];
  const session = sessions.get(token);
  if (session && session.expires <= Date.now()) sessions.delete(token);
  return session?.expires > Date.now() ? { token, address: session.address } : undefined;
}

function json(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readJson(req, limit = 16_384) {
  let size = 0;
  const parts = [];
  for await (const part of req) {
    size += part.length;
    if (size > limit) throw Error("Invalid request size");
    parts.push(part);
  }
  return JSON.parse(Buffer.concat(parts).toString("utf8"));
}

function envelopeBytes(ciphertext) {
  if (typeof ciphertext !== "string") throw Error("Choose a QoreSeal envelope.");
  const bytes = Buffer.from(ciphertext, "base64");
  if (bytes.length > packageLimit || bytes.toString("base64") !== ciphertext) throw Error("Invalid envelope encoding or size.");
  return bytes;
}

async function checkRecipient(bytes, address) {
  const envelope = parseEnvelope(bytes);
  if (envelope.mode !== "hybrid" || envelope.anonymous || envelope.entries.length !== 1) throw Error("Expected one named hybrid recipient.");
  const key = await fetchMlkemPublicKey({ rest, address, fetch: fetchWithTimeout });
  if (!Buffer.from(envelope.entries[0].hint).equals(recipientHint(envelope.salt, key))) throw Error("Envelope recipient does not match the current Diana key.");
}

const encryptionRecipient = (links, wallet) => links.find((link) => link.wallet === wallet)?.recipient ?? wallet;

async function handleLink(req, res, operation, payload, origin, agreements, session) {
  if (!session || payload.address !== session.address) return json(res, 401, { error: "Sign in before linking encryption." });
  const item = typeof payload.agreementId === "string" ? agreements.get(payload.agreementId) : null;
  if (!item || ![item.owner, item.trustee].includes(session.address)) return json(res, 404, { error: "Encryption recipient assignment unavailable." });
  if (agreements.listDeposits(item.id).length || agreements.getRecipientLinks(item.id).some((link) => link.wallet === session.address)) {
    return json(res, 409, { error: "Encryption recipient links can only be created before the first deposit." });
  }
  if (operation === "prepare-recipient-link") {
    let card;
    try {
      card = publicCard(payload.card);
      if ([item.owner, item.supplier, item.trustee].includes(card.address)) throw Error("Use a separate companion account outside this agreement’s wallet roles.");
      await checkRecipientCard(card);
    } catch (error) { return json(res, 422, { error: error.message }); }
    if (!activeSession(req)) return json(res, 401, { error: "Sign in again to prepare a recipient link." });
    const now = Date.now();
    for (const [key, pending] of challenges) if (pending.expires <= now) challenges.delete(key);
    if (challenges.size >= 128) return json(res, 429, { error: "Too many active signature requests. Try again shortly." });
    const id = randomUUID();
    const expires = now + 10 * 60_000;
    const message = linkMessage({ origin, agreementId: item.id, wallet: session.address, recipient: card.address,
      card, id, issued: new Date(now).toISOString(), expires: new Date(expires).toISOString() });
    challenges.set(id, { token: session.token, linkAgreementId: item.id, card, expires, message });
    return json(res, 200, { id, message });
  }
  const challenge = challenges.get(payload.id);
  if (!challenge || challenge.token !== session.token || challenge.linkAgreementId !== item.id) return json(res, 409, { error: "Start a new encryption link challenge." });
  challenges.delete(payload.id);
  if (challenge.expires <= Date.now()) return json(res, 409, { error: "The encryption link challenge expired." });
  try {
    const link = { wallet: session.address, recipient: challenge.card.address, card: challenge.card, message: challenge.message,
      walletSignature: publicSignature(payload.walletSignature), companionSignature: publicSignature(payload.companionSignature) };
    await verifyRecipientLink(link);
    if (!activeSession(req)) return json(res, 401, { error: "Sign in again to save the recipient link." });
    return agreements.bindRecipient(item.id, link) ? json(res, 201, { link }) : json(res, 409, { error: "A deposit or recipient link was already recorded." });
  } catch (error) { return json(res, 422, { error: error.message }); }
}

function staticReport(report, expectedDigest) {
  if (report?.schema !== "exeetqi.static-recovery-report.v1" || report.contentDigest !== expectedDigest || !sha256.test(report.manifestDigest ?? "")
    || !Array.isArray(report.checks) || report.checks.length < 1 || report.checks.length > 16) throw Error("Choose a static recovery report for this exact package.");
  const checks = report.checks.map(({ id, kind, passed } = {}) => {
    if (typeof id !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(id) || !["file-sha256", "utf8-includes"].includes(kind) || typeof passed !== "boolean") {
      throw Error("The report contains an invalid check.");
    }
    return { id, kind, passed };
  });
  if (new Set(checks.map(({ id }) => id)).size !== checks.length) throw Error("Recovery check IDs must be unique.");
  const result = checks.every(({ passed }) => passed) ? "PASS" : "FAIL";
  if (result !== report.result) throw Error("The report result does not match its checks.");
  return { schema: report.schema, contentDigest: expectedDigest, manifestDigest: report.manifestDigest, result, checks };
}

async function handleReview(req, res, operation, payload, origin, agreements, item, session) {
  if (session.address !== item.trustee) return json(res, 403, { error: "Only the assigned trustee can sign this outcome." });
  const { kind, depositId } = payload;
  const record = typeof depositId === "string" ? agreements.getDeposit(item.id, depositId) : null;
  if (!record) return json(res, 404, { error: "Deposit unavailable." });
  const attestation = agreements.getAttestation(depositId);
  const recovery = agreements.getRecovery(depositId);
  if (!["static", "validation-failed", "refused"].includes(kind)) return json(res, 400, { error: "Unknown trustee outcome." });
  if ((kind === "static" && !attestation) || (kind === "validation-failed" && attestation)
    || (kind === "refused" && (!recovery || recovery.released_at)) || agreements.getReviews(depositId).some((row) => row.kind === kind)) {
    return json(res, 409, { error: "That outcome is unavailable in the current deposit state." });
  }
  if (operation === "prepare-review") {
    let report;
    try {
      if (kind === "static") report = staticReport(payload.report, attestation.content_sha256);
      else {
        const allowed = kind === "refused" ? ["release conditions unmet", "owner identity not confirmed", "package recovery checks failed"]
          : ["envelope could not be opened", "package integrity check failed"];
        if (!allowed.includes(payload.reason)) throw Error("Choose a supported outcome reason.");
        report = { result: kind === "refused" ? "REFUSED" : "FAIL", reason: payload.reason };
      }
    } catch (error) { return json(res, 422, { error: error.message }); }
    const now = Date.now();
    for (const [key, pending] of challenges) if (pending.expires <= now) challenges.delete(key);
    if (challenges.size >= 128) return json(res, 429, { error: "Too many active signature requests. Try again shortly." });
    const id = randomUUID();
    const message = ["Exeetqi trustee review v1", `Workspace: ${origin}`, `Network: ${chainId}`, `Trustee: ${session.address}`,
      `Owner: ${item.owner}`, `Supplier: ${item.supplier}`, `Agreement: ${item.id}`, `Deposit: ${depositId}`, `Envelope SHA-256: ${record.sha256}`,
      `Review: ${kind}`, `Outcome: ${JSON.stringify(report)}`,
      "Static checks inspect package files without executing application code.", `Issued: ${new Date(now).toISOString()}`, `Nonce: ${id}`].join("\n");
    challenges.set(id, { token: session.token, agreementId: item.id, depositId, address: session.address, kind, report, message, expires: now + lifetime });
    return json(res, 200, { id, message });
  }
  const challenge = challenges.get(payload.id);
  if (!challenge || challenge.kind !== kind || challenge.token !== session.token || challenge.agreementId !== item.id || challenge.depositId !== depositId) {
    return json(res, 409, { error: "Start a new trustee review for this deposit." });
  }
  challenges.delete(payload.id);
  if (challenge.expires <= Date.now()) return json(res, 409, { error: "The trustee review request expired." });
  await verifyMessageWithChain({ rest, chainId, signer: session.address, data: challenge.message,
    signature: payload.signature, requirePq: true, fetch: fetchWithTimeout });
  if (!activeSession(req)) return json(res, 401, { error: "Sign in again to save the trustee outcome." });
  const review = agreements.addReview(challenge, payload.signature);
  return review ? json(res, 201, { review }) : json(res, 409, { error: "The deposit state changed. Reload the agreement." });
}

async function handleRecovery(req, res, operation, payload, origin, agreements, item, session) {
  const { action, depositId } = payload;
  const record = typeof depositId === "string" ? agreements.getDeposit(item.id, depositId) : null;
  if (!record) return json(res, 404, { error: "Deposit unavailable." });
  const attestation = agreements.getAttestation(depositId);
  const links = agreements.getRecipientLinks(item.id);
  if (!attestation && operation !== "get-recovery-proof") return json(res, 409, { error: "Trustee integrity attestation is required before recovery." });
  if (["get-recovery-proof", "prepare-anchor", "confirm-anchor"].includes(operation)) {
    const recovery = agreements.getRecoveryProof(depositId);
    const entry = (signer, message, signature) => message ? { signer, message, signature: JSON.parse(signature) } : null;
    const statements = {
      attestation: entry(item.trustee, attestation?.message, attestation?.signature),
      request: entry(item.owner, recovery?.request_message, recovery?.request_signature),
      release: entry(item.trustee, recovery?.release_message, recovery?.release_signature),
      confirmation: entry(item.owner, recovery?.recovery_message, recovery?.recovery_signature),
    };
    const anchors = agreements.getAnchors(depositId);
    if (operation === "get-recovery-proof") {
      const assignment = agreements.getAssignment(item.id);
      return json(res, 200, { schema: "exeetqi.recovery-proof.v1", chainId, agreementId: item.id, depositId, ...statements, anchors,
        assignment: entry(item.owner, assignment?.message, assignment?.signature), recipientLinks: links,
        reviews: agreements.getReviews(depositId).map((review) => ({ kind: review.kind, ...entry(review.signer, review.message, review.signature) })) });
    }
    const { step } = payload;
    const statement = typeof step === "string" && Object.hasOwn(statements, step) ? statements[step] : null;
    if (!statement) return json(res, 404, { error: "Signed statement unavailable." });
    if (statement.signer !== session.address) return json(res, 403, { error: "Only the statement’s signer can anchor it." });
    const existing = anchors.find((record) => record.step === step);
    if (existing) return json(res, 200, { anchor: existing });
    if (operation === "prepare-anchor") return json(res, 200, { memo: anchorMemo(statement.message) });
    let anchor;
    try { anchor = await verifyRecoveryAnchor(statement, payload.txHash); }
    catch (error) { return json(res, 422, { error: error.message }); }
    if (!anchor) return json(res, 202, { pending: true });
    if (!activeSession(req)) return json(res, 401, { error: "Sign in again to record the confirmed anchor." });
    if (!agreements.addAnchor(depositId, step, anchor)) return json(res, 409, { error: "This statement or transaction already has an anchor. Reload the agreement." });
    return json(res, 201, { anchor: { step, ...anchor } });
  }
  if (operation === "get-release") {
    if (session.address !== item.owner) return json(res, 403, { error: "Only the owner can download the release." });
    const release = agreements.getRelease(depositId);
    if (!release) return json(res, 404, { error: "Release unavailable." });
    return json(res, 200, { ciphertext: Buffer.from(release.release_ciphertext).toString("base64"), sha256: release.release_sha256 });
  }
  if (!["request", "release", "confirm"].includes(action)) return json(res, 400, { error: "Unknown recovery action." });
  if (session.address !== (action === "release" ? item.trustee : item.owner)) return json(res, 403, { error: "Your wallet cannot perform this recovery action." });
  const recovery = agreements.getRecovery(depositId);
  if (agreements.getReviews(depositId).some((review) => review.kind === "refused")) return json(res, 409, { error: "The trustee refused this recovery request." });
  if (action === "request" ? !!recovery : action === "release" ? !recovery || recovery.released_at : !recovery?.released_at || recovery.recovered_at) {
    return json(res, 409, { error: "This recovery action is unavailable or already recorded." });
  }
  if (operation === "prepare-recovery") {
    const now = Date.now();
    for (const [key, pending] of challenges) if (pending.expires <= now) challenges.delete(key);
    if (challenges.size >= 128) return json(res, 429, { error: "Too many active signature requests. Try again shortly." });
    if (action === "release" && (typeof payload.releaseDigest !== "string" || !sha256.test(payload.releaseDigest))) {
      return json(res, 400, { error: "A release envelope SHA-256 is required." });
    }
    if (action === "confirm" && payload.contentDigest !== attestation.content_sha256) {
      return json(res, 422, { error: "The recovered package SHA-256 does not match the trustee’s attestation." });
    }
    const releaseDigest = action === "release" ? payload.releaseDigest : recovery?.release_sha256;
    const id = randomUUID();
    const statement = {
      request: "I request recovery of this deposit for the owner address shown above.",
      release: "I authorize release of the encrypted package to the owner address shown above.",
      confirm: "I recovered the package and verified that its SHA-256 matches the trustee’s attestation. This confirms package recovery only.",
    }[action];
    const message = [`Exeetqi recovery ${action} v1`, `Workspace: ${origin}`, `Network: ${chainId}`, `Signer: ${session.address}`,
      `Owner: ${item.owner}`, `Trustee: ${item.trustee}`, `Agreement: ${item.id}`, `Deposit: ${depositId}`,
      `Deposit envelope SHA-256: ${record.sha256}`, `Package SHA-256: ${attestation.content_sha256}`,
      ...(action === "release" && encryptionRecipient(links, item.owner) !== item.owner ? [`Encryption recipient: ${encryptionRecipient(links, item.owner)}`] : []),
      ...(releaseDigest ? [`Release envelope SHA-256: ${releaseDigest}`] : []), statement,
      `Issued: ${new Date(now).toISOString()}`, `Nonce: ${id}`].join("\n");
    challenges.set(id, { token: session.token, agreementId: item.id, depositId, action, releaseDigest, message, expires: now + lifetime });
    return json(res, 200, { id, message });
  }
  const challenge = challenges.get(payload.id);
  if (!challenge || challenge.token !== session.token || challenge.action !== action || challenge.agreementId !== item.id || challenge.depositId !== depositId) {
    return json(res, 409, { error: "Start a new signature request for this action." });
  }
  challenges.delete(payload.id);
  if (challenge.expires <= Date.now()) return json(res, 409, { error: "The recovery signature request expired." });
  let bytes;
  if (action === "release") {
    try {
      bytes = envelopeBytes(payload.ciphertext);
      if (createHash("sha256").update(bytes).digest("hex") !== challenge.releaseDigest) throw Error("The submitted release differs from the signed envelope.");
      await checkRecipient(bytes, encryptionRecipient(links, item.owner));
    } catch (error) { return json(res, 422, { error: error.message || "The release envelope could not be verified." }); }
  }
  await verifyMessageWithChain({ rest, chainId, signer: session.address, data: challenge.message,
    signature: payload.signature, requirePq: true, fetch: fetchWithTimeout });
  if (!activeSession(req)) return json(res, 401, { error: "Sign in again to record this action." });
  const result = agreements.recordRecovery(challenge, payload.signature, bytes);
  return result ? json(res, 201, { recovery: result }) : json(res, 409, { error: "The recovery state has already changed. Reload the agreement." });
}

export async function walletCheck(req, res, route, origin, agreements) {
  if (route === "/api/wallet-check/available" && req.method === "GET") return json(res, 200, { available: true, agreements: !!agreements });
  if (req.method !== "POST" || req.headers.origin !== origin || req.headers.host !== new URL(origin).host || req.headers["content-type"] !== "application/json") {
    return json(res, 403, { error: "Open the workspace from its loopback URL." });
  }
  try {
    const operation = route.split("/").at(-1);
    const session = activeSession(req);
    const mayUpload = operation === "add-deposit" || operation === "record-recovery";
    if (mayUpload && !session) return json(res, 401, { error: "Sign in before publishing an envelope." });
    const payload = await readJson(req, mayUpload ? Math.ceil(packageLimit * 4 / 3) + 16_384 : operation === "record-recipient-link" ? 32_768 : undefined);
    if (route === "/api/wallet-check/end-session") {
      sessions.delete(activeSession(req)?.token);
      return json(res, 200, { ended: true });
    }
    if (agreements && (operation === "prepare-recipient-link" || operation === "record-recipient-link")) {
      return await handleLink(req, res, operation, payload, origin, agreements, session);
    }
    if (agreements && (operation === "prepare-assignment" || operation === "record-assignment")) {
      if (!session || session.address !== payload.address) return json(res, 401, { error: "Sign in before signing assignments." });
      const item = typeof payload.agreementId === "string" ? agreements.get(payload.agreementId) : null;
      if (!item || item.owner !== session.address) return json(res, 404, { error: "Owner agreement unavailable." });
      if (agreements.getAssignment(item.id)) return json(res, 409, { error: "This agreement already has a signed assignment." });
      if (operation === "prepare-assignment") {
        const now = Date.now();
        for (const [key, pending] of challenges) if (pending.expires <= now) challenges.delete(key);
        if (challenges.size >= 128) return json(res, 429, { error: "Too many active signature requests. Try again shortly." });
        const id = randomUUID();
        const message = ["Exeetqi agreement assignments v1", `Workspace: ${origin}`, `Network: ${chainId}`, `Agreement: ${item.id}`,
          `Owner: ${item.owner}`, `Supplier: ${item.supplier}`, `Trustee: ${item.trustee}`,
          "I confirm these role assignments for this agreement.", `Issued: ${new Date(now).toISOString()}`, `Nonce: ${id}`].join("\n");
        challenges.set(id, { token: session.token, assignmentId: item.id, message, expires: now + lifetime });
        return json(res, 200, { id, message });
      }
      const challenge = challenges.get(payload.id);
      if (!challenge || challenge.token !== session.token || challenge.assignmentId !== item.id) return json(res, 409, { error: "Start a new assignment signature request." });
      challenges.delete(payload.id);
      if (challenge.expires <= Date.now()) return json(res, 409, { error: "The assignment signature request expired." });
      await verifyMessageWithChain({ rest, chainId, signer: session.address, data: challenge.message,
        signature: payload.signature, requirePq: true, fetch: fetchWithTimeout });
      if (!activeSession(req)) return json(res, 401, { error: "Sign in again before saving the assignments." });
      const assignmentAt = agreements.addAssignment(item.id, challenge.message, payload.signature);
      return assignmentAt ? json(res, 201, { assignmentAt }) : json(res, 409, { error: "The agreement assignment was already recorded." });
    }
    if (agreements && (route === "/api/wallet-check/list-agreements" || route === "/api/wallet-check/create-agreement")) {
      if (!session || session.address !== payload.address) return json(res, 401, { error: "Sign a new message with this account to open its agreements." });
      if (route === "/api/wallet-check/list-agreements") return json(res, 200, { agreements: agreements.list(session.address).map((item) => ({ ...item,
        recipientLinks: agreements.getRecipientLinks(item.id).map(({ wallet, recipient, card }) => ({ wallet, recipient, card })),
        encryptionLocked: agreements.listDeposits(item.id).length > 0 })) });
      try { return json(res, 201, { agreement: agreements.create(session.address, payload) }); }
      catch { return json(res, 422, { error: "Use a short name and a different valid Diana address for each role." }); }
    }
    if (agreements && depositRoutes.has(operation)) {
      if (!session || session.address !== payload.address) return json(res, 401, { error: "Sign a new message with this account." });
      const { agreementId } = payload;
      const item = typeof agreementId === "string" ? agreements.get(agreementId) : null;
      if (!item || ![item.owner, item.supplier, item.trustee].includes(session.address)) return json(res, 404, { error: "Agreement unavailable." });
      if (recoveryRoutes.has(operation)) return await handleRecovery(req, res, operation, payload, origin, agreements, item, session);
      if (operation === "list-deposits") return json(res, 200, { deposits: agreements.listDeposits(agreementId).map((deposit) => ({ ...deposit,
        anchors: agreements.getAnchors(deposit.id), reviews: agreements.getReviews(deposit.id).map(({ kind, report, recorded_at }) => ({ kind, report: JSON.parse(report), recorded_at })) })) });
      if (operation === "prepare-review" || operation === "record-review") return await handleReview(req, res, operation, payload, origin, agreements, item, session);
      if (operation === "prepare-attestation" || operation === "record-attestation") {
        if (session.address !== item.trustee) return json(res, 403, { error: "Only the assigned trustee can attest to this deposit." });
        const record = typeof payload.depositId === "string" ? agreements.getDeposit(agreementId, payload.depositId) : null;
        if (!record) return json(res, 404, { error: "Deposit unavailable." });
        if (agreements.getReviews(record.id).some((review) => review.kind === "validation-failed")) return json(res, 409, { error: "This deposit already failed validation. Publish a new deposit to retry." });
        if (agreements.getAttestation(record.id)) return json(res, 409, { error: "An attestation already exists for this deposit." });
        if (operation === "prepare-attestation") {
          const { contentDigest } = payload;
          if (typeof contentDigest !== "string" || !sha256.test(contentDigest)) return json(res, 400, { error: "Enter the recovered package’s 64-character SHA-256 digest." });
          const now = Date.now();
          for (const [key, pending] of challenges) if (pending.expires <= now) challenges.delete(key);
          if (challenges.size >= 128) return json(res, 429, { error: "Too many active signature requests. Try again shortly." });
          const id = randomUUID();
          const recipient = encryptionRecipient(agreements.getRecipientLinks(agreementId), item.trustee);
          const message = ["Exeetqi trustee integrity attestation v1", `Workspace: ${origin}`, `Network: ${chainId}`,
            `Trustee: ${session.address}`, `Agreement: ${agreementId}`, `Deposit: ${record.id}`, `Envelope SHA-256: ${record.sha256}`,
            ...(recipient !== item.trustee ? [`Encryption recipient: ${recipient}`] : []),
            `Package SHA-256: ${contentDigest}`, "I decrypted this deposit and verified the package manifest and file hashes.",
            "Restoration was not tested by this attestation.", `Issued: ${new Date(now).toISOString()}`, `Nonce: ${id}`].join("\n");
          challenges.set(id, { address: session.address, token: session.token, agreementId, depositId: record.id,
            contentDigest, message, expires: now + lifetime });
          return json(res, 200, { id, message });
        }
        const challenge = challenges.get(payload.id);
        if (!challenge || challenge.action || challenge.kind || challenge.token !== session.token || challenge.agreementId !== agreementId || challenge.depositId !== record.id) {
          return json(res, 409, { error: "Start a new attestation for this deposit." });
        }
        challenges.delete(payload.id);
        if (challenge.expires <= Date.now()) return json(res, 409, { error: "The attestation request expired. Sign a new request." });
        await verifyMessageWithChain({ rest, chainId, signer: session.address, data: challenge.message,
          signature: payload.signature, requirePq: true, fetch: fetchWithTimeout });
        if (!activeSession(req)) return json(res, 401, { error: "Sign in again before recording the attestation." });
        const attestation = agreements.attest(challenge, payload.signature);
        return attestation ? json(res, 201, { attestation }) : json(res, 409, { error: "An attestation already exists for this deposit." });
      }
      if (operation === "get-deposit") {
        if (session.address !== item.trustee) return json(res, 403, { error: "Only the assigned trustee can retrieve this envelope." });
        const record = typeof payload.id === "string" ? agreements.getDeposit(agreementId, payload.id) : null;
        if (!record) return json(res, 404, { error: "Deposit unavailable." });
        return json(res, 200, { ciphertext: Buffer.from(record.ciphertext).toString("base64"), sha256: record.sha256 });
      }
      if (session.address !== item.supplier) return json(res, 403, { error: "Only the assigned supplier can publish deposits." });
      try {
        const bytes = envelopeBytes(payload.ciphertext);
        const recipient = encryptionRecipient(agreements.getRecipientLinks(item.id), item.trustee);
        await checkRecipient(bytes, recipient);
        if (!activeSession(req)) return json(res, 401, { error: "Sign a new message before publishing a deposit." });
        if (recipient !== encryptionRecipient(agreements.getRecipientLinks(item.id), item.trustee)) return json(res, 409, { error: "The trustee’s encryption recipient changed. Reseal the deposit." });
        return json(res, 201, { deposit: agreements.addDeposit(agreementId, bytes) });
      } catch {
        return json(res, 422, { error: "Deposit refused. Check the envelope, the trustee’s current Diana key, and local storage limits." });
      }
    }
    if (route === "/api/wallet-check/challenge") {
      const { address } = payload;
      if (typeof address !== "string" || !/^qor1[023456789acdefghjklmnpqrstuvwxyz]{38}$/.test(address)) {
        return json(res, 400, { error: "Use a native Diana account." });
      }
      const now = Date.now();
      for (const [id, challenge] of challenges) if (challenge.expires <= now) challenges.delete(id);
      if (challenges.size >= 128) return json(res, 429, { error: "Too many active checks. Try again in three minutes." });
      const id = randomUUID();
      const action = agreements ? "Open a local Exeetqi agreement session. This does not send a transaction." : "Check wallet ownership without sending a transaction.";
      const message = `Exeetqi wallet check for ${origin}\nNetwork: ${chainId}\nAccount: ${address}\n${action}\nNonce: ${id}`;
      challenges.set(id, { address, message, expires: now + lifetime });
      return json(res, 200, { id, message });
    }
    if (route === "/api/wallet-check/verify") {
      const challenge = challenges.get(payload.id);
      if (challenge?.token) return json(res, 409, { error: "Start a new sign-in request." });
      challenges.delete(payload.id);
      if (!challenge || challenge.expires <= Date.now()) return json(res, 409, { error: "Start a new check. This challenge expired or was already used." });
      await verifyMessageWithChain({ rest, chainId, signer: challenge.address, data: challenge.message,
        signature: payload.signature, requirePq: true,
        fetch: fetchWithTimeout,
      });
      if (agreements) {
        const now = Date.now();
        for (const [token, session] of sessions) if (session.expires <= now) sessions.delete(token);
        sessions.delete(activeSession(req)?.token);
        if (sessions.size >= 128) return json(res, 429, { error: "Too many open sessions. Try again later." });
        const token = randomUUID();
        sessions.set(token, { address: challenge.address, expires: now + sessionLifetime * 1000 });
        res.setHeader("Set-Cookie", `exeetqi_session=${token}; HttpOnly; SameSite=Strict; Path=/api/wallet-check/; Max-Age=${sessionLifetime}`);
      }
      return json(res, 200, { verified: true, agreements: !!agreements });
    }
    return json(res, 404, { error: "Unknown wallet check." });
  } catch (error) {
    if (error?.code === "KEY_NOT_REGISTERED") return json(res, 422, { error: "Diana has no signing key registered for this address." });
    return json(res, 422, { error: "The server could not verify this hybrid signature against Diana." });
  }
}
