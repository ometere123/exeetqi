import { verifyMessageWithChain } from "@qorechain/qoresign/network";
import { resolveRecipient } from "@qorechain/qoreseal/network";
import { jcs, sha256Hex } from "../../packages/core/dist/index.js";

const rest = "https://api-testnet.qore.host";
const chainId = "qorechain-diana";
const fetch = (input, init) => globalThis.fetch(input, { ...init, signal: AbortSignal.timeout(12_000) });
const header = "Exeetqi encryption companion v1";
const consent = "This companion receives encrypted packages for the named participant in this agreement.";
const addressPattern = /^qor1[023456789acdefghjklmnpqrstuvwxyz]{38}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function cardDigest(card) { return sha256Hex(jcs(card)); }

export function publicSignature(value) {
  const { signatureType, classical, pq } = value ?? {};
  if (typeof signatureType !== "string" || typeof classical?.keyType !== "string" || !Number.isInteger(pq?.algorithmId)
    || ![classical?.publicKey, classical?.signature, pq?.signature].every((part) => typeof part === "string" && /^[A-Za-z0-9+/=_-]+$/.test(part))) {
    throw Error("Expected a public hybrid signature.");
  }
  return { signatureType, classical: { keyType: classical.keyType, publicKey: classical.publicKey, signature: classical.signature },
    pq: { algorithmId: pq.algorithmId, signature: pq.signature } };
}

export function publicCard(value) {
  const { version, chainId: network, address, mlkemKeySha3, x25519PublicKey, issuedAt, signature } = value ?? {};
  if (version !== 1 || network !== chainId || typeof address !== "string" || !addressPattern.test(address)
    || typeof mlkemKeySha3 !== "string" || !/^[0-9a-f]{64}$/.test(mlkemKeySha3) || typeof x25519PublicKey !== "string" || !/^[0-9a-f]{64}$/.test(x25519PublicKey)
    || typeof issuedAt !== "string" || !Number.isFinite(Date.parse(issuedAt))) throw Error("Expected a public QoreSeal recipient card for Diana.");
  return { version, chainId: network, address, mlkemKeySha3, x25519PublicKey, issuedAt, signature: publicSignature(signature) };
}

export function linkMessage({ origin, agreementId, wallet, recipient, card, issued, expires, id }) {
  return [header, `Workspace: ${origin}`, `Network: ${chainId}`, `Agreement: ${agreementId}`, `Wallet: ${wallet}`,
    `Companion: ${recipient}`, `Recipient card SHA-256: ${cardDigest(card)}`, consent, `Issued: ${issued}`, `Expires: ${expires}`, `Nonce: ${id}`].join("\n");
}

export function parseLinkMessage(message) {
  if (typeof message !== "string" || message.length > 2000) throw Error("Invalid companion challenge.");
  const [title, workspace, network, agreement, wallet, companion, card, statement, issued, expires, nonce, ...extra] = message.split("\n");
  const field = (line, name) => {
    if (typeof line !== "string" || !line.startsWith(`${name}: `)) throw Error("Invalid companion challenge fields.");
    return line.slice(name.length + 2);
  };
  if (extra.length || title !== header || network !== `Network: ${chainId}` || statement !== consent) throw Error("Unrecognized companion challenge.");
  const result = { origin: field(workspace, "Workspace"), agreementId: field(agreement, "Agreement"), wallet: field(wallet, "Wallet"),
    recipient: field(companion, "Companion"), digest: field(card, "Recipient card SHA-256"), issued: field(issued, "Issued"), expires: field(expires, "Expires"), id: field(nonce, "Nonce") };
  if (!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(result.origin) || !uuid.test(result.agreementId) || !uuid.test(result.id) || !addressPattern.test(result.wallet)
    || !addressPattern.test(result.recipient) || result.recipient === result.wallet || !/^[0-9a-f]{64}$/.test(result.digest)
    || !(Date.parse(result.expires) > Date.parse(result.issued)) || Date.parse(result.expires) - Date.parse(result.issued) > 15 * 60_000) throw Error("Invalid companion challenge scope.");
  return result;
}

export async function checkRecipientCard(card) {
  if (!card || typeof card.address !== "string" || !addressPattern.test(card.address)) throw Error("Choose a signed public Diana recipient card.");
  await resolveRecipient({ chainId, rest, address: card.address, card, mode: "hybrid", fetch });
}

export async function verifyRecipientLink(link, { checkCard = true } = {}) {
  const scope = parseLinkMessage(link.message);
  if (link.wallet !== scope.wallet || link.recipient !== scope.recipient || link.card?.address !== scope.recipient || cardDigest(link.card) !== scope.digest) {
    throw Error("The two signatures must bind the same public recipient card and participants.");
  }
  if (checkCard) await checkRecipientCard(link.card);
  await Promise.all([
    verifyMessageWithChain({ rest, chainId, signer: link.wallet, data: link.message, signature: link.walletSignature, requirePq: true, fetch }),
    verifyMessageWithChain({ rest, chainId, signer: link.recipient, data: link.message, signature: link.companionSignature, requirePq: true, fetch }),
  ]);
  return scope;
}
