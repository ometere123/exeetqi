// Hybrid-signed self-transfer carrying memo "exq1:<64 hex>", with the journaled lifecycle:
// PREPARED -> SIGNED (bytes + hash persisted) -> BROADCAST (once) -> CONFIRMED (code 0, exact memo, expected sender) | UNKNOWN (after 90 s) | FAILED.
import { encodeSecp256k1Pubkey } from "@cosmjs/amino";
import { encodePubkey, makeAuthInfoBytes } from "@cosmjs/proto-signing";
import { MsgSend } from "cosmjs-types/cosmos/bank/v1beta1/tx";
import { TxBody } from "cosmjs-types/cosmos/tx/v1beta1/tx";
import { signHybrid } from "@qorechain/qoresign";
import { isSignBytesRefusal } from "@qorechain/qoresign/network";
import { createHash } from "node:crypto";
import type { Chain } from "./chain.js";
import { EXIT, fail } from "./errors.js";
import { Journal, UNRESOLVED, withLock, withOpLock, type Op } from "./journal.js";
import { txProblems } from "./anchor-check.js";
import type { Account } from "./vault.js";
import { fromHex, sleep as realSleep, toHex } from "./util.js";

export const CONFIRM_BUDGET_MS = 90_000;
export const BACKOFF_MS = [2000, 4000, 8000];
export interface Clock { now(): number; sleep(ms: number): Promise<void> }
export const realClock: Clock = { now: () => Date.now(), sleep: (ms) => realSleep(ms).then(() => undefined) };

export const txHashOf = (txBytes: Uint8Array) => createHash("sha256").update(txBytes).digest("hex").toUpperCase();

export function signAnchorTx(acct: Account, chain: Chain, info: { accountNumber: bigint; sequence: bigint }, memo: string, gas: bigint, signBytesVersion?: "v1" | "v2"): Uint8Array {
  const msg = { typeUrl: "/cosmos.bank.v1beta1.MsgSend", value: MsgSend.encode(MsgSend.fromPartial({ fromAddress: acct.address, toAddress: acct.address, amount: [{ denom: "uqor", amount: "1" }] })).finish() };
  return signMsgs(acct, chain, info, [msg], memo, gas, "hybrid", signBytesVersion);
}

export function signMsgs(acct: Account, chain: Chain, info: { accountNumber: bigint; sequence: bigint }, msgs: { typeUrl: string; value: Uint8Array }[], memo: string, gas: bigint, mode: "hybrid" | "classicalOnly", signBytesVersion?: "v1" | "v2"): Uint8Array {
  const bodyBytes = TxBody.encode(TxBody.fromPartial({ messages: msgs, memo })).finish();
  return signHybrid({
    chainId: chain.chainId, accountNumber: info.accountNumber, bodyBytes,
    authInfoBytes: makeAuthInfoBytes([{ pubkey: encodePubkey(encodeSecp256k1Pubkey(acct.classical.publicKey)), sequence: info.sequence }], [{ denom: "uqor", amount: ((gas + 9n) / 10n).toString() }], Number(gas), undefined, undefined, 1),
    classicalKey: acct.classical, pqKey: acct.pq, mode, ...(signBytesVersion ? { signBytesVersion } : {}),
  }).txBytes;
}

export interface AnchorInput { opId: string; caseId: string; type: string; eventHash: string; memo: string }

/** Create the PREPARED record. Refuses while another operation of this profile is unresolved. */
export function prepareOp(journal: Journal, acct: Account, i: AnchorInput): Op {
  return withLock(journal.dir, () => {
    const existing = journal.get(i.opId);
    if (existing) return existing;
    const open = journal.unresolved();
    if (open.length) fail("EXQ-502", `operation ${open[0]!.opId} (${open[0]!.type}) is ${open[0]!.state}; run "status"/"resume" first. No new signature while one is unresolved`, EXIT.CHAIN);
    const now = new Date().toISOString();
    return journal.put({ ...i, actor: acct.address, state: "PREPARED", createdAt: now, updatedAt: now });
  });
}

/** Drive an operation as far as it can go; safe to call again (resume). Returns the op in its latest state. */
export async function driveOp(journal: Journal, chain: Chain, acct: Account, opId: string, clock: Clock = realClock): Promise<Op> {
  return withOpLock(journal.dir, opId, () => driveOpLocked(journal, chain, acct, opId, clock));
}
async function driveOpLocked(journal: Journal, chain: Chain, acct: Account, opId: string, clock: Clock): Promise<Op> {
  let op = journal.get(opId); if (!op) return fail("EXQ-503", `unknown operation ${opId}`, EXIT.VALIDATION);
  if (op.state === "CONFIRMED" || op.state === "FAILED") return op;

  // A stored hash always gets looked up first: it may have been broadcast before a crash.
  if (op.txHash) {
    const found = await confirmByHash(journal, chain, op, clock, 0);
    if (found.state === "CONFIRMED" || found.state === "FAILED") return found;
    op = found;
  }
  if (op.state === "PREPARED") {
    const info = await chain.accountInfo(acct.address);
    if (!info) return fail("EXQ-101", `account ${acct.address} does not exist on chain: fund it first`, EXIT.CHAIN);
    const sim = await chain.simulate(signAnchorTx(acct, chain, info, op.memo, 600_000n));
    const sign = (g: bigint) => signAnchorTx(acct, chain, info, op!.memo, g);
    const txBytes = sign(sim.suggestedGasLimit);
    op = journal.put({ ...op, state: "SIGNED", signedTxHex: toHex(txBytes), txHash: txHashOf(txBytes), accountNumber: info.accountNumber.toString(), sequence: info.sequence.toString() });
  }
  if (op.state === "SIGNED") {
    const bytes = fromHex(op.signedTxHex!);
    let res = await chain.broadcast(bytes);
    if (res.code !== 0 && isSignBytesRefusal(res) && op.sequence !== undefined) {
      // Mempool refusal consumed nothing: re-sign over the other sign-bytes version, persist, and broadcast once more.
      const info = { accountNumber: BigInt(op.accountNumber!), sequence: BigInt(op.sequence) };
      const alt = signAnchorTx(acct, chain, info, op.memo, (await chain.simulate(signAnchorTx(acct, chain, info, op.memo, 600_000n, "v1"))).suggestedGasLimit, "v1");
      op = journal.put({ ...op, signedTxHex: toHex(alt), txHash: txHashOf(alt), note: "re-signed over sign-bytes v1" });
      res = await chain.broadcast(alt);
    }
    if (res.code !== 0 && !/already (exists|in (mempool|cache))|tx already/i.test(res.log)) {
      // The mempool refused it: nothing was consumed. Mark FAILED only for a definite refusal.
      return journal.put({ ...op, state: "FAILED", note: `mempool refused: code ${res.code} ${res.codespace} ${res.log}` });
    }
    op = journal.put({ ...op, state: "BROADCAST", broadcastAt: new Date().toISOString() });
  }
  if (op.state === "BROADCAST" || op.state === "UNKNOWN") return confirmByHash(journal, chain, op, clock, CONFIRM_BUDGET_MS);
  return op;
}

async function confirmByHash(journal: Journal, chain: Chain, op: Op, clock: Clock, budgetMs: number): Promise<Op> {
  const start = clock.now(); let step = 0;
  for (;;) {
    const tx = await chain.getTx(op.txHash!);
    if (tx) {
      // Same rules as the independent verifier (code, exact memo, sender, hybrid verification event).
      const problems = txProblems(tx, op.eventHash, op.actor);
      if (problems.length) return journal.put({ ...op, state: "FAILED", note: `anchor transaction does not match the event: ${problems.map((x) => `${x.label} (expected ${x.expected}, actual ${x.actual})`).join("; ")}` });
      return journal.put({ ...op, state: "CONFIRMED", height: tx.height, confirmedAt: tx.timestamp, note: undefined });
    }
    if (clock.now() - start >= budgetMs) break;
    await clock.sleep(BACKOFF_MS[Math.min(step++, BACKOFF_MS.length - 1)]!);
  }
  // Not found. If the account sequence advanced without our hash, the tx can never land: FAILED (manual review).
  if (op.sequence !== undefined) {
    const info = await chain.accountInfo(op.actor);
    if (info && info.sequence > BigInt(op.sequence)) return journal.put({ ...op, state: "FAILED", note: "account sequence advanced without this transaction; manual review" });
  }
  if (budgetMs === 0) {
    // resume path: still unsent-or-pending. Re-broadcast the identical bytes only after confirming it is not on chain.
    if (op.signedTxHex && op.state !== "UNKNOWN" && op.state !== "BROADCAST") return op;
    const res = await chain.broadcast(fromHex(op.signedTxHex!));
    if (res.code !== 0 && !/already (exists|in (mempool|cache))|tx already/i.test(res.log)) return journal.put({ ...op, state: "FAILED", note: `rebroadcast refused: code ${res.code} ${res.log}` });
    return journal.put({ ...op, state: "BROADCAST", broadcastAt: new Date().toISOString() });
  }
  return journal.put({ ...op, state: "UNKNOWN", note: "not confirmed within 90 s; run resume" });
}

export function describeOps(journal: Journal) { return journal.all().map((o) => ({ opId: o.opId, type: o.type, caseId: o.caseId, state: o.state, txHash: o.txHash ?? null, note: o.note ?? null })); }
void UNRESOLVED;
