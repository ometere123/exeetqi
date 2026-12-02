"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

const labels = { attestation: "Integrity attestation", request: "Recovery request", release: "Trustee release", confirmation: "Customer confirmation" } as const;
type Step = keyof typeof labels;
export type RecoveryAnchor = { step: Step; txHash: string; height: number };
type Scope = { address: string; agreementId: string; depositId: string };
type Post = <T>(operation: string, data: unknown) => Promise<T>;
type Props = { scope: Scope; post: Post; broadcast: (memo: string) => Promise<string> };

function AnchorAction({ scope, step, post, broadcast, confirmed }: Props & { step: Step; confirmed: (anchor: RecoveryAnchor) => void }) {
  const storageKey = `exeetqi-anchor-v1:${scope.depositId}:${scope.address}:${step}`;
  const [hash, setHash] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const prior = localStorage.getItem(storageKey);
    if (prior) {
      setAttempted(true);
      setHash(prior === "pending" ? "" : prior);
    }
  }, [storageKey]);

  async function check(txHash: string) {
    const result = await post<{ anchor?: RecoveryAnchor; pending?: boolean }>("confirm-anchor", { ...scope, step, txHash });
    if (result.anchor) {
      localStorage.removeItem(storageKey);
      confirmed(result.anchor);
    } else {
      setNotice("Waiting for Diana confirmation. Recheck the hash below.");
    }
  }

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      if (event) { await check(hash.trim()); return; }
      const request = await post<{ memo?: string; anchor?: RecoveryAnchor }>("prepare-anchor", { ...scope, step });
      if (request.anchor) { confirmed(request.anchor); return; }
      if (!request.memo) throw Error("The workspace could not prepare a commitment.");
      localStorage.setItem(storageKey, "pending");
      setAttempted(true);
      const txHash = await broadcast(request.memo);
      if (!/^[0-9a-f]{64}$/i.test(txHash)) throw Error("Check QoreX activity for the receipt hash before trying another transfer.");
      localStorage.setItem(storageKey, txHash);
      setHash(txHash);
      await check(txHash);
    } catch (error) {
      const declined = typeof error === "object" && error !== null && "code" in error && Number(error.code) === 4001;
      if (declined) {
        setAttempted(false);
        localStorage.removeItem(storageKey);
      }
      setNotice(declined ? "Anchor declined in QoreX." : error instanceof Error ? error.message : "Could not verify the anchor.");
    } finally { setBusy(false); }
  }

  return <div className="space-y-2">
    {!attempted && <Button disabled={busy} onClick={() => void submit()}>Review anchor transaction</Button>}
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => void submit(event)}>
      <label className="min-w-0 flex-1">{labels[step]} transaction hash<input className="block w-full border border-ink p-2 font-mono text-xs" value={hash} onChange={(event) => setHash(event.target.value)} required pattern="[A-Fa-f0-9]{64}" maxLength={64} spellCheck={false} /></label>
      <Button type="submit" disabled={busy}>Verify receipt</Button>
    </form>
    {notice && <p role="status">{notice}</p>}
  </div>;
}

export function RecoveryAnchors({ scope, post, broadcast, role, anchors, requested, released, recovered }: Props & {
  role: "Owner" | "Trustee" | "Supplier"; anchors?: RecoveryAnchor[]; requested: boolean; released: boolean; recovered: boolean;
}) {
  const [newAnchors, setNewAnchors] = useState<RecoveryAnchor[]>([]);
  const steps: { step: Step; role: "Owner" | "Trustee" }[] = [{ step: "attestation", role: "Trustee" }];
  if (requested) steps.push({ step: "request", role: "Owner" });
  if (released) steps.push({ step: "release", role: "Trustee" });
  if (recovered) steps.push({ step: "confirmation", role: "Owner" });

  return <details className="space-y-3">
    <summary>Diana transaction anchors</summary>
    <p>Anchoring makes a 1 uqor self-transfer with a commitment in the memo. QoreX shows the Diana network fee before approval.</p>
    <ul className="space-y-3">
      {steps.map(({ step, role: signerRole }) => {
        const anchor = newAnchors.find((entry) => entry.step === step) ?? anchors?.find((entry) => entry.step === step);
        return <li key={step} className="space-y-2 border-t border-line pt-2">
          <p><strong>{labels[step]}</strong> · {anchor ? <a href={"https://explore.qore.network/tx/" + anchor.txHash + "?network=testnet"}>Confirmed at block {anchor.height}</a> : "Signed · no confirmed anchor"}</p>
          {!anchor && role === signerRole && <AnchorAction scope={scope} step={step} post={post} broadcast={broadcast} confirmed={(entry) => setNewAnchors((current) => [...current, entry])} />}
        </li>;
      })}
    </ul>
  </details>;
}
