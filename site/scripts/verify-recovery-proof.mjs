import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import { verifyMessageWithChain } from "@qorechain/qoresign/network";
import { verifyRecoveryAnchor } from "./recovery-anchor.mjs";
import { verifyRecipientLink } from "./recipient-link.mjs";

const chainId = "qorechain-diana";
const rest = "https://api-testnet.qore.host";
const digest = /^[0-9a-f]{64}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const required = {
  attestation: "Exeetqi trustee integrity attestation v1",
  request: "Exeetqi recovery request v1",
  release: "Exeetqi recovery release v1",
  confirmation: "Exeetqi recovery confirm v1",
};
const statements = {
  request: ["I request recovery of this deposit for the owner address shown above."],
  release: ["I authorize release of the encrypted package to the owner address shown above."],
  confirmation: ["I recovered the package and verified that its SHA-256 matches the trustee’s attestation. This confirms package recovery only."],
  attestation: ["I decrypted this deposit and verified the package manifest and file hashes.", "Restoration was not tested by this attestation."],
};

function decodeMessage(message) {
  const [header, ...lines] = message.split("\n");
  const pairs = lines.filter((line) => line.includes(": ")).map((line) => {
    const separator = line.indexOf(": ");
    return [line.slice(0, separator), line.slice(separator + 2)];
  });
  const values = new Map(pairs);
  if (values.size !== pairs.length || !uuid.test(values.get("Nonce") ?? "") || !Number.isFinite(Date.parse(values.get("Issued")))) throw Error("Invalid signed statement fields.");
  return { header, values, assertions: lines.filter((line) => !line.includes(": ")).join("\n") };
}

function verifyScope(proof) {
  if (proof.schema !== "exeetqi.recovery-proof.v1" || proof.chainId !== chainId || !uuid.test(proof.agreementId) || !uuid.test(proof.depositId)) throw Error("Unsupported recovery evidence format, scope or network.");
  const fields = {};
  let assignments;
  if (proof.assignment) {
    const { signer, message, signature } = proof.assignment;
    const { header, values, assertions } = decodeMessage(message);
    const native = /^qor1[023456789acdefghjklmnpqrstuvwxyz]{38}$/;
    const roles = [values.get("Owner"), values.get("Supplier"), values.get("Trustee")];
    if (!signature || header !== "Exeetqi agreement assignments v1" || assertions !== "I confirm these role assignments for this agreement."
      || values.get("Network") !== chainId || values.get("Agreement") !== proof.agreementId || roles[0] !== signer
      || roles.some((address) => typeof address !== "string" || !native.test(address)) || new Set(roles).size !== 3) throw Error("Invalid signed agreement assignments.");
    assignments = values;
  }
  let missing = false;
  let lastIssued = 0;
  for (const [step, title] of Object.entries(required)) {
    const entry = proof[step];
    if (!entry) { missing = true; continue; }
    if (missing || typeof entry?.signer !== "string" || typeof entry.message !== "string" || !entry.signature) throw Error("Missing or out-of-order signed recovery statement.");
    const { header, values, assertions } = decodeMessage(entry.message);
    const issued = Date.parse(values.get("Issued"));
    if (issued < lastIssued || header !== title || assertions !== statements[step].join("\n")
      || values.get("Network") !== chainId || values.get("Agreement") !== proof.agreementId
      || values.get("Deposit") !== proof.depositId || values.get(step === "attestation" ? "Trustee" : "Signer") !== entry.signer) {
      throw Error(`Signed ${step} does not match its evidence scope.`);
    }
    lastIssued = issued;
    fields[step] = values;
  }
  const base = fields.attestation;
  const trustee = assignments?.get("Trustee") ?? proof.attestation?.signer;
  const owner = assignments?.get("Owner") ?? proof.request?.signer;
  const linked = new Map();
  const recipients = new Set();
  for (const link of proof.recipientLinks ?? []) {
    if (linked.has(link.wallet) || recipients.has(link.recipient) || (assignments && ![trustee, owner].includes(link.wallet))
      || [trustee, owner, assignments?.get("Supplier")].includes(link.recipient)) throw Error("Invalid or duplicate companion assignment.");
    linked.set(link.wallet, link.recipient);
    recipients.add(link.recipient);
  }
  if (base && base.get("Encryption recipient") !== linked.get(trustee)) throw Error("Attestation does not match the signed trustee encryption recipient.");
  if (fields.release && fields.release.get("Encryption recipient") !== linked.get(owner)) throw Error("Release does not match the signed owner encryption recipient.");
  if (assignments && ((base && proof.attestation.signer !== assignments.get("Trustee"))
    || (proof.request && proof.request.signer !== assignments.get("Owner")))) throw Error("Recovery signers disagree with the signed role assignments.");
  if (base && (!digest.test(base.get("Package SHA-256")) || !digest.test(base.get("Envelope SHA-256")))) throw Error("The attestation does not carry valid digests.");
  for (const step of ["request", "release", "confirmation"]) {
    const values = fields[step];
    if (!values) continue;
    const role = step === "release" ? "Trustee" : "Owner";
    if (values.get(role) !== proof[step].signer || values.get("Trustee") !== proof.attestation.signer || values.get("Owner") !== proof.request.signer
      || values.get("Owner") === values.get("Trustee")
      || values.get("Package SHA-256") !== base.get("Package SHA-256") || values.get("Deposit envelope SHA-256") !== base.get("Envelope SHA-256")) {
      throw Error(`Signed ${step} disagrees with the participants or package digests.`);
    }
  }
  if (fields.release && !digest.test(fields.release.get("Release envelope SHA-256"))) throw Error("The release does not carry a valid envelope digest.");
  if (fields.confirmation && fields.confirmation.get("Release envelope SHA-256") !== fields.release.get("Release envelope SHA-256")) {
    throw Error("The signed recovery confirmation names a different release envelope.");
  }
  const reviewed = new Set();
  let reviewedTrustee;
  for (const review of proof.reviews ?? []) {
    const { header, values, assertions } = decodeMessage(review.message);
    if (header !== "Exeetqi trustee review v1" || assertions !== "Static checks inspect package files without executing application code."
      || values.get("Network") !== chainId || values.get("Agreement") !== proof.agreementId || values.get("Deposit") !== proof.depositId
      || values.get("Trustee") !== review.signer || values.get("Review") !== review.kind || !digest.test(values.get("Envelope SHA-256"))
      || (base && (review.signer !== proof.attestation.signer || values.get("Envelope SHA-256") !== base.get("Envelope SHA-256")))
      || (reviewedTrustee && reviewedTrustee !== review.signer) || reviewed.has(review.kind)
      || new Set([values.get("Owner"), values.get("Supplier"), review.signer]).size !== 3
      || (proof.request && values.get("Owner") !== proof.request.signer)) throw Error("The signed trustee outcome disagrees with the recovery evidence.");
    if (assignments && ["Owner", "Supplier", "Trustee"].some((role) => values.get(role) !== assignments.get(role))) throw Error("Trustee outcome disagrees with the signed role assignments.");
    const outcome = JSON.parse(values.get("Outcome"));
    if (review.kind === "validation-failed") {
      if (base || outcome.result !== "FAIL" || !["envelope could not be opened", "package integrity check failed"].includes(outcome.reason)) throw Error("Contradictory validation outcome.");
    } else if (review.kind === "refused") {
      if (!fields.request || fields.release || outcome.result !== "REFUSED" || !["release conditions unmet", "owner identity not confirmed", "package recovery checks failed"].includes(outcome.reason)) throw Error("Contradictory trustee refusal.");
    } else if (review.kind === "static") {
      const checks = outcome.checks;
      if (!base || outcome.schema !== "exeetqi.static-recovery-report.v1" || outcome.contentDigest !== base.get("Package SHA-256")
        || !digest.test(outcome.manifestDigest) || !Array.isArray(checks) || checks.length < 1 || checks.length > 16
        || new Set(checks.map(({ id }) => id)).size !== checks.length
        || checks.some(({ id, kind, passed }) => typeof id !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(id)
          || !["file-sha256", "utf8-includes"].includes(kind) || typeof passed !== "boolean")
        || outcome.result !== (checks.every(({ passed }) => passed) ? "PASS" : "FAIL")) throw Error("Invalid static recovery result.");
    } else throw Error("Unsupported trustee outcome.");
    reviewedTrustee = review.signer;
    reviewed.add(review.kind);
  }
  if (!base && !reviewed.has("validation-failed")) throw Error("The evidence has no signed validation outcome.");
  return fields;
}

try {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: {
    "deposit-envelope": { type: "string" }, "release-envelope": { type: "string" }, "recovered-package": { type: "string" },
  } });
  if (positionals.length !== 1) throw Error("Usage: node site/scripts/verify-recovery-proof.mjs RECOVERY_PROOF_JSON [--deposit-envelope FILE] [--release-envelope FILE] [--recovered-package FILE]");
  const proof = JSON.parse(await readFile(positionals[0], "utf8"));
  const scope = verifyScope(proof);
  const steps = Object.keys(scope);
  if (proof.assignment) {
    const { signer, message, signature } = proof.assignment;
    await verifyMessageWithChain({ rest, chainId, signer, data: message, signature, requirePq: true,
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(12_000) }) });
  }
  for (const link of proof.recipientLinks ?? []) {
    const scope = await verifyRecipientLink(link);
    if (scope.agreementId !== proof.agreementId) throw Error("Companion signature belongs to a different agreement.");
  }
  for (const step of steps) {
    const { signer, message, signature } = proof[step];
    await verifyMessageWithChain({ rest, chainId, signer, data: message, signature, requirePq: true,
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(12_000) }) });
  }
  for (const { signer, message, signature } of proof.reviews ?? []) {
    await verifyMessageWithChain({ rest, chainId, signer, data: message, signature, requirePq: true,
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(12_000) }) });
  }
  const anchored = new Set();
  for (const anchor of proof.anchors ?? []) {
    if (!steps.includes(anchor.step) || anchored.has(anchor.step)) throw Error("Unexpected or repeated statement anchor.");
    const confirmed = await verifyRecoveryAnchor(proof[anchor.step], anchor.txHash);
    if (!confirmed || confirmed.height !== anchor.height || confirmed.confirmedAt !== anchor.confirmedAt) throw Error("Reported anchor is not confirmed by Diana.");
    anchored.add(anchor.step);
  }
  const expectedFiles = {
    "deposit-envelope": scope.attestation?.get("Envelope SHA-256") ?? (proof.reviews?.[0] ? decodeMessage(proof.reviews[0].message).values.get("Envelope SHA-256") : undefined),
    "release-envelope": scope.release?.get("Release envelope SHA-256"),
    "recovered-package": scope.attestation?.get("Package SHA-256"),
  };
  for (const [type, expected] of Object.entries(expectedFiles)) {
    if (!values[type]) continue;
    const actual = createHash("sha256").update(await readFile(values[type])).digest("hex");
    if (!expected || expected !== actual) throw Error(`Supplied ${type} disagrees with the signed digest, or no matching statement exists.`);
    console.log(`Verified supplied ${type} against its signed SHA-256.`);
  }
  console.log(`Verified ${[...steps, ...(proof.reviews ?? []).map(({ kind }) => kind)].join(", ")} against current Diana signing keys. Evidence describes signed statements and does not verify software execution.`);
  console.log(`Confirmed Diana anchors: ${anchored.size ? [...anchored].join(", ") : "none"}.`);
  console.log(proof.assignment ? "Verified the owner’s signed role assignments." : "No signed agreement assignments were included.");
  if (proof.recipientLinks?.length) console.log(`Verified ${proof.recipientLinks.length} dual-signed encryption recipient link(s).`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Recovery proof verification failed.");
  process.exitCode = 1;
}
