// One definition of "this transaction genuinely anchors this event", used by the journal (when it confirms), by import
// (before any security-sensitive use) and by the verifier (D3). The same hybrid-verification requirement applies everywhere.
import type { Chain, TxInfo } from "./chain.js";
import { eventHash, memoFor, type Proof } from "./events.js";
import type { Check } from "./contract.js";

export interface TxProblem { id: string; label: string; expected: string; actual: string; detail?: string }
export function txProblems(tx: TxInfo, hash: string, actor: string, anchorHeight?: number): TxProblem[] {
  const out: TxProblem[] = [];
  const want = memoFor(hash);
  if (tx.code !== 0) out.push({ id: "code", label: "transaction code is 0", expected: "0", actual: String(tx.code), detail: tx.rawLog });
  if (tx.memo !== want) out.push({ id: "memo", label: "memo equals exq1:<full event hash>", expected: want, actual: tx.memo });
  if (!tx.senders.includes(actor)) out.push({ id: "sender", label: "sender equals the actor", expected: actor, actual: tx.senders.join(",") || "none" });
  if (anchorHeight !== undefined && tx.height !== anchorHeight) out.push({ id: "height", label: "block height equals the proof's", expected: String(anchorHeight), actual: String(tx.height) });
  const hv = (tx.events as { type?: string; attributes?: { key: string; value: string }[] }[]).find((ev) => ev.type === "pqc_hybrid_verify");
  const attr = (k: string) => hv?.attributes?.find((a) => a.key === k)?.value;
  if (!hv || attr("status") !== "verified" || attr("address") !== actor)
    out.push({ id: "hybrid", label: "chain emitted a hybrid verification event for the actor", expected: `pqc_hybrid_verify address=${actor} status=verified`, actual: hv ? `address=${attr("address")} status=${attr("status")}` : "no pqc_hybrid_verify event" });
  return out;
}

export function anchorProblems(tx: TxInfo | null, p: Proof, label: string, idPrefix: string): Check[] {
  if (!p.anchor) return [{ id: `${idPrefix}-tx`, label: `${label}: anchor transaction`, state: "skipped", detail: "Proof carries no anchor; the event is not confirmed." }];
  if (!tx) return [{ id: `${idPrefix}-tx`, label: `${label}: anchor transaction exists on chain`, state: "fail", expected: p.anchor.txHash, actual: "not found" }];
  return txProblems(tx, eventHash(p.event), p.event.actor, p.anchor.height).map((x): Check => ({ id: `${idPrefix}-${x.id}`, label: `${label}: ${x.label}`, state: "fail", expected: x.expected, actual: x.actual, ...(x.detail ? { detail: x.detail } : {}) }));
}
export async function verifyAnchorOnChain(chain: Chain, p: Proof): Promise<{ ok: boolean; problems: Check[]; tx: TxInfo | null }> {
  const tx = p.anchor ? await chain.getTx(p.anchor.txHash) : null;
  const problems = anchorProblems(tx, p, `${p.event.type} ${eventHash(p.event).slice(0, 8)}`, "anchor");
  return { ok: problems.length === 0, problems, tx };
}
