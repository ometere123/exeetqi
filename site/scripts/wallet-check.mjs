import { randomUUID } from "node:crypto";
import { verifyMessageWithChain } from "@qorechain/qoresign/network";
import { parseEnvelope, recipientHint } from "@qorechain/qoreseal";
import { fetchMlkemPublicKey } from "@qorechain/qoreseal/network";

const chainId = "qorechain-diana";
const rest = "https://api-testnet.qore.host";
const challenges = new Map();
const sessions = new Map();
const lifetime = 180_000;
const sessionLifetime = 1800;
const packageLimit = 5 * 1024 * 1024 + 4096;
const depositRoutes = new Set(["list-deposits", "add-deposit", "get-deposit", "prepare-attestation", "record-attestation"]);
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

export async function walletCheck(req, res, route, origin, agreements) {
  if (route === "/api/wallet-check/available" && req.method === "GET") return json(res, 200, { available: true, agreements: !!agreements });
  if (req.method !== "POST" || req.headers.origin !== origin || req.headers.host !== new URL(origin).host || req.headers["content-type"] !== "application/json") {
    return json(res, 403, { error: "Open the workspace from its loopback URL." });
  }
  try {
    const operation = route.split("/").at(-1);
    const session = activeSession(req);
    if (operation === "add-deposit" && !session) return json(res, 401, { error: "Sign a new message before publishing a deposit." });
    const payload = await readJson(req, operation === "add-deposit" ? Math.ceil(packageLimit * 4 / 3) + 1024 : undefined);
    if (route === "/api/wallet-check/end-session") {
      sessions.delete(activeSession(req)?.token);
      return json(res, 200, { ended: true });
    }
    if (agreements && (route === "/api/wallet-check/list-agreements" || route === "/api/wallet-check/create-agreement")) {
      if (!session || session.address !== payload.address) return json(res, 401, { error: "Sign a new message with this account to open its agreements." });
      if (route === "/api/wallet-check/list-agreements") return json(res, 200, { agreements: agreements.list(session.address) });
      try { return json(res, 201, { agreement: agreements.create(session.address, payload) }); }
      catch { return json(res, 422, { error: "Use a short name and a different valid Diana address for each role." }); }
    }
    if (agreements && depositRoutes.has(operation)) {
      if (!session || session.address !== payload.address) return json(res, 401, { error: "Sign a new message with this account." });
      const { agreementId } = payload;
      const item = typeof agreementId === "string" ? agreements.get(agreementId) : null;
      if (!item || ![item.owner, item.supplier, item.trustee].includes(session.address)) return json(res, 404, { error: "Agreement unavailable." });
      if (operation === "list-deposits") return json(res, 200, { deposits: agreements.listDeposits(agreementId) });
      if (operation === "prepare-attestation" || operation === "record-attestation") {
        if (session.address !== item.trustee) return json(res, 403, { error: "Only the assigned trustee can attest to this deposit." });
        const record = typeof payload.depositId === "string" ? agreements.getDeposit(agreementId, payload.depositId) : null;
        if (!record) return json(res, 404, { error: "Deposit unavailable." });
        if (agreements.getAttestation(record.id)) return json(res, 409, { error: "An attestation already exists for this deposit." });
        if (operation === "prepare-attestation") {
          const { contentDigest } = payload;
          if (typeof contentDigest !== "string" || !sha256.test(contentDigest)) return json(res, 400, { error: "Enter the recovered package’s 64-character SHA-256 digest." });
          const now = Date.now();
          for (const [key, pending] of challenges) if (pending.expires <= now) challenges.delete(key);
          if (challenges.size >= 128) return json(res, 429, { error: "Too many active signature requests. Try again shortly." });
          const id = randomUUID();
          const message = ["Exeetqi trustee integrity attestation v1", `Workspace: ${origin}`, `Network: ${chainId}`,
            `Trustee: ${session.address}`, `Agreement: ${agreementId}`, `Deposit: ${record.id}`, `Envelope SHA-256: ${record.sha256}`,
            `Package SHA-256: ${contentDigest}`, "I decrypted this deposit and verified the package manifest and file hashes.",
            "Restoration was not tested by this attestation.", `Issued: ${new Date(now).toISOString()}`, `Nonce: ${id}`].join("\n");
          challenges.set(id, { address: session.address, token: session.token, agreementId, depositId: record.id,
            contentDigest, message, expires: now + lifetime });
          return json(res, 200, { id, message });
        }
        const challenge = challenges.get(payload.id);
        if (!challenge || challenge.token !== session.token || challenge.agreementId !== agreementId || challenge.depositId !== record.id) {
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
        const bytes = Buffer.from(payload.ciphertext, "base64");
        if (bytes.length > packageLimit || bytes.toString("base64") !== payload.ciphertext) throw Error("Invalid encoding");
        const envelope = parseEnvelope(bytes);
        if (envelope.mode !== "hybrid" || envelope.anonymous || envelope.entries.length !== 1) throw Error("Expected one named hybrid recipient");
        const key = await fetchMlkemPublicKey({ rest, address: item.trustee, fetch: fetchWithTimeout });
        if (!Buffer.from(envelope.entries[0].hint).equals(recipientHint(envelope.salt, key))) throw Error("Recipient hint mismatch");
        if (!activeSession(req)) return json(res, 401, { error: "Sign a new message before publishing a deposit." });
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
