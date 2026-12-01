// Registration (F01): ML-DSA-87 key (with proof of possession), then the ML-KEM-1024 key; plus the signed recipient card.
import { buildRegisterPqKeyMessage } from "@qorechain/qoresign";
import { buildRegisterKemKeyMessage, signRecipientCard, toHex as sealHex, describeKemRegistryError, type RecipientCard } from "@qorechain/qoreseal";
import type { Chain } from "./chain.js";
import { signMsgs } from "./anchor.js";
import { EXIT, fail } from "./errors.js";
import type { Account } from "./vault.js";
import { fromHex, sleep } from "./util.js";
import { createHash } from "node:crypto";

async function send(chain: Chain, acct: Account, msgs: { typeUrl: string; value: Uint8Array }[], mode: "hybrid" | "classicalOnly"): Promise<string> {
  const info = await chain.accountInfo(acct.address);
  if (!info) return fail("EXQ-101", `account ${acct.address} has no funds on chain: fund it from the faucet first`, EXIT.CHAIN);
  const sim = await chain.simulate(signMsgs(acct, chain, info, msgs, "", 600_000n, mode));
  let res = await chain.broadcast(signMsgs(acct, chain, info, msgs, "", sim.suggestedGasLimit, mode));
  if (res.code !== 0 && res.codespace === "pqc") res = await chain.broadcast(signMsgs(acct, chain, info, msgs, "", sim.suggestedGasLimit, mode, "v1"));
  if (res.code !== 0) return fail("EXQ-102", `registration refused: ${describeKemRegistryError(res.codespace, res.code) ?? res.log}`, EXIT.CHAIN);
  for (let i = 0; i < 40; i++) {
    const tx = await chain.getTx(res.txhash);
    if (tx) { if (tx.code !== 0) fail("EXQ-102", `registration failed in block: ${tx.rawLog}`, EXIT.CHAIN); return res.txhash; }
    await sleep(1500);
  }
  return fail("EXQ-501", `registration tx ${res.txhash} not committed in time`, EXIT.CHAIN);
}

export interface Registration { address: string; pqTx: string | null; kemTx: string | null; pqRegistered: boolean; kemRegistered: boolean; card: RecipientCard }
export async function register(chain: Chain, acct: Account): Promise<Registration> {
  let pqTx: string | null = null, kemTx: string | null = null;
  const pq = await chain.pqKey(acct.address);
  if (!pq.registered) pqTx = await send(chain, acct, [buildRegisterPqKeyMessage({ chainId: chain.chainId, account: acct.address, pqKey: acct.pq, classicalPublicKey: acct.classical.publicKey })], "classicalOnly");
  const keys = acct.sealKeys();
  const kem = await chain.kemKey(acct.address);
  if (!(kem.registered && kem.publicKey && sealHex(kem.publicKey) === sealHex(keys.mlkemPublicKey)))
    kemTx = await send(chain, acct, [buildRegisterKemKeyMessage({ sender: acct.address, mlkemPublicKey: keys.mlkemPublicKey })], "hybrid");
  const card = signRecipientCard({ chainId: chain.chainId, address: acct.address, keys, classicalKey: acct.classical, pqKey: acct.pq });
  const pq2 = await chain.pqKey(acct.address), kem2 = await chain.kemKey(acct.address);
  return { address: acct.address, pqTx, kemTx, pqRegistered: pq2.registered, kemRegistered: kem2.registered, card };
}
/** SHA-256 fingerprint of an ML-KEM-1024 public key (shown to the vendor / bound into events). */
export const kemFingerprint = (pk: Uint8Array) => createHash("sha256").update(pk).digest("hex").slice(0, 32);
void fromHex;
