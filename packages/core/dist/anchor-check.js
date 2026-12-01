import { eventHash, memoFor } from "./events.js";
export function anchorProblems(tx, p, label, idPrefix) {
    const bad = (id, l, expected, actual, detail) => ({ id: `${idPrefix}-${id}`, label: `${label}: ${l}`, state: "fail", expected, actual, ...(detail ? { detail } : {}) });
    if (!p.anchor)
        return [{ id: `${idPrefix}-tx`, label: `${label}: anchor transaction`, state: "skipped", detail: "Proof carries no anchor; the event is not confirmed." }];
    if (!tx)
        return [bad("tx", "anchor transaction exists on chain", p.anchor.txHash, "not found")];
    const out = [];
    const want = memoFor(eventHash(p.event));
    if (tx.code !== 0)
        out.push(bad("code", "transaction code is 0", "0", String(tx.code), tx.rawLog));
    if (tx.memo !== want)
        out.push(bad("memo", "memo equals exq1:<full event hash>", want, tx.memo));
    if (!tx.senders.includes(p.event.actor))
        out.push(bad("sender", "sender equals the actor", p.event.actor, tx.senders.join(",") || "none"));
    if (tx.height !== p.anchor.height)
        out.push(bad("height", "block height equals the proof's", String(p.anchor.height), String(tx.height)));
    const hv = tx.events.find((ev) => ev.type === "pqc_hybrid_verify");
    const attr = (k) => hv?.attributes?.find((a) => a.key === k)?.value;
    if (!hv || attr("status") !== "verified" || attr("address") !== p.event.actor)
        out.push(bad("hybrid", "chain emitted a hybrid verification event for the actor", `pqc_hybrid_verify address=${p.event.actor} status=verified`, hv ? `address=${attr("address")} status=${attr("status")}` : "no pqc_hybrid_verify event"));
    return out;
}
export async function verifyAnchorOnChain(chain, p) {
    const tx = p.anchor ? await chain.getTx(p.anchor.txHash) : null;
    const problems = anchorProblems(tx, p, `${p.event.type} ${eventHash(p.event).slice(0, 8)}`, "anchor");
    return { ok: problems.length === 0, problems, tx };
}
