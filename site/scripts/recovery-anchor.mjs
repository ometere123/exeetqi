import { createHash } from "node:crypto";
import { RestChain, memoFor } from "../../packages/core/dist/index.js";
import { txProblems } from "../../packages/core/dist/anchor-check.js";

export const anchorChain = new RestChain("https://api-testnet.qore.host", "qorechain-diana");

export function commitment(message) {
  return createHash("sha256").update("exeetqi-web-recovery-statement-v1\0").update(message, "utf8").digest("hex");
}

export function anchorMemo(message) { return memoFor(commitment(message)); }

export async function verifyRecoveryAnchor(statement, txHash, chain = anchorChain) {
  if (typeof txHash !== "string" || !/^[0-9a-f]{64}$/i.test(txHash)) throw Error("Enter a valid Diana transaction hash.");
  const hash = txHash.toUpperCase();
  const tx = await chain.getTx(hash);
  if (!tx) return null;
  if (tx.txHash !== hash || !Number.isSafeInteger(tx.height) || tx.height < 1 || !Number.isFinite(Date.parse(tx.timestamp))
    || txProblems(tx, commitment(statement.message), statement.signer).length) {
    throw Error("The transaction does not confirm this statement’s commitment and signer.");
  }
  return { txHash: hash, height: tx.height, confirmedAt: tx.timestamp };
}
