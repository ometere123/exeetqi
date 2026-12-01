import { readFile } from "node:fs/promises";
import { verifyMessageWithChain } from "@qorechain/qoresign/network";

const chainId = "qorechain-diana";
const rest = "https://api-testnet.qore.host";
const digest = /^[0-9a-f]{64}$/;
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

function verifyScope(proof) {
  if (proof.schema !== "exeetqi.recovery-proof.v1" || proof.chainId !== chainId) throw Error("Unsupported recovery evidence format or network.");
  const fields = {};
  let missing = false;
  for (const [step, title] of Object.entries(required)) {
    const entry = proof[step];
    if (!entry && step !== "attestation") { missing = true; continue; }
    if (missing || typeof entry?.signer !== "string" || typeof entry.message !== "string" || !entry.signature) throw Error("Missing or out-of-order signed recovery statement.");
    const [header, ...lines] = entry.message.split("\n");
    const pairs = lines.filter((line) => line.includes(": ")).map((line) => {
      const separator = line.indexOf(": ");
      return [line.slice(0, separator), line.slice(separator + 2)];
    });
    const values = new Map(pairs);
    if (pairs.length !== values.size || header !== title || lines.filter((line) => !line.includes(": ")).join("\n") !== statements[step].join("\n")
      || values.get("Network") !== chainId || values.get("Agreement") !== proof.agreementId
      || values.get("Deposit") !== proof.depositId || values.get(step === "attestation" ? "Trustee" : "Signer") !== entry.signer) {
      throw Error(`Signed ${step} does not match its evidence scope.`);
    }
    fields[step] = values;
  }
  const base = fields.attestation;
  if (!digest.test(base.get("Package SHA-256")) || !digest.test(base.get("Envelope SHA-256"))) throw Error("The attestation does not carry valid digests.");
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
  return Object.keys(fields);
}

try {
  if (process.argv.length !== 3) throw Error("Usage: node site/scripts/verify-recovery-proof.mjs RECOVERY_PROOF_JSON");
  const proof = JSON.parse(await readFile(process.argv[2], "utf8"));
  const steps = verifyScope(proof);
  for (const step of steps) {
    const { signer, message, signature } = proof[step];
    await verifyMessageWithChain({ rest, chainId, signer, data: message, signature, requirePq: true,
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(12_000) }) });
  }
  console.log(`Verified ${steps.join(", ")} against current Diana signing keys. Evidence describes signed statements and does not verify software restoration.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : "Recovery proof verification failed.");
  process.exitCode = 1;
}
