"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Deposits } from "./deposits";
import { RecipientLinks, type RecipientLink } from "./recipient-links";

type Agreement = { id: string; title: string; owner: string; supplier: string; trustee: string; assignment_at?: string; recipientLinks?: RecipientLink[]; encryptionLocked?: boolean };
type Post = <T>(operation: string, data: unknown) => Promise<T>;

export function Agreements({ address, post, onSessionExpired, signAttestation, broadcastAnchor }: {
  address: string; post: Post; onSessionExpired: () => void; signAttestation: (message: string) => Promise<unknown>;
  broadcastAnchor: (memo: string) => Promise<string>;
}) {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState("");
  const [creating, setCreating] = useState(false);
  const title = useRef<HTMLInputElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (creating) title.current?.focus(); }, [creating]);

  useEffect(() => {
    let cancelled = false;
    post<{ agreements: Agreement[] }>("list-agreements", { address }).then(({ agreements }) => {
      if (!cancelled) setAgreements(agreements);
    }).catch((cause) => {
      if (cancelled) return;
      if (cause?.status === 401) onSessionExpired();
      else setError("Could not load agreements. Try reloading the workspace.");
    }).finally(() => {
      if (!cancelled) setBusy(false);
    });
    return () => { cancelled = true; };
  }, [address, post, onSessionExpired]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const { agreement } = await post<{ agreement: Agreement }>("create-agreement", {
        address, title: data.get("title"), supplier: data.get("supplier"), trustee: data.get("trustee"),
      });
      setAgreements((existing) => [agreement, ...existing]);
      setCreating(false);
      createButton.current?.focus();
    } catch (cause) {
      if (cause instanceof Error && "status" in cause && cause.status === 401) onSessionExpired();
      setError(cause instanceof Error ? cause.message : "Could not save the agreement.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmAssignments(agreementId: string) {
    setBusy(true);
    setError("");
    setNotice("Review the role assignments in QoreX.");
    try {
      const { id, message } = await post<{ id: string; message: string }>("prepare-assignment", { address, agreementId });
      const signature = await signAttestation(message);
      const { assignmentAt } = await post<{ assignmentAt: string }>("record-assignment", { address, agreementId, id, signature });
      setAgreements((items) => items.map((item) => item.id === agreementId ? { ...item, assignment_at: assignmentAt } : item));
      setNotice("Signed role assignments recorded.");
    } catch (error) {
      const declined = typeof error === "object" && error !== null && "code" in error && Number(error.code) === 4001;
      setError(declined ? "Assignment signature declined in QoreX." : error instanceof Error ? error.message : "Could not sign the role assignments.");
      setNotice("");
    } finally { setBusy(false); }
  }

  return (
    <section className="space-y-4" aria-label="Protection agreements">
      <h2 className="display text-3xl">Protection agreements</h2>
      <Button ref={createButton} variant="solid" aria-expanded={creating} aria-controls="protection-agreement-form" onClick={() => setCreating(!creating)}>Create protection agreement</Button>
      <form id="protection-agreement-form" hidden={!creating} className="space-y-3 border-t border-line pt-4" onSubmit={create}>
        <p>The connected wallet becomes the owner. Use two other Diana addresses for supplier and trustee.</p>
        <label className="block">Application name<input ref={title} name="title" required maxLength={120} className="block w-full border border-ink p-2" /></label>
        <label className="block">Supplier Diana address<input name="supplier" required maxLength={42} autoComplete="off" spellCheck={false} className="block w-full border border-ink p-2" /></label>
        <label className="block">Trustee Diana address<input name="trustee" required maxLength={42} autoComplete="off" spellCheck={false} className="block w-full border border-ink p-2" /></label>
        <Button type="submit" disabled={busy}>Save agreement</Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!busy && !error && agreements.length === 0 && <p>No protection agreements yet.</p>}
      <ul aria-live="polite" className="space-y-3">
        {agreements.map((agreement) => {
          const role = agreement.owner === address ? "Owner" : agreement.supplier === address ? "Supplier" : "Trustee";
          return <li className="space-y-3 border border-line p-3" key={agreement.id}>
            <strong className="break-words">{agreement.title}</strong>
            <p>Your role {role}</p>
            <p>{agreement.assignment_at ? "Role assignments signed by owner" : "Role assignments awaiting owner signature"}</p>
            {role === "Owner" && !agreement.assignment_at && <Button disabled={busy} onClick={() => void confirmAssignments(agreement.id)}>Sign role assignments</Button>}
            <RecipientLinks address={address} owner={agreement.owner} trustee={agreement.trustee} agreementId={agreement.id} post={post} sign={signAttestation}
              links={agreement.recipientLinks ?? []} locked={!!agreement.encryptionLocked}
              onLink={(link) => setAgreements((items) => items.map((item) => item.id === agreement.id ? { ...item, recipientLinks: [...(item.recipientLinks ?? []), link] } : item))} />
            <Deposits address={address} owner={agreement.recipientLinks?.find((link) => link.wallet === agreement.owner)?.recipient ?? agreement.owner}
              agreementId={agreement.id} role={role} post={post} signAttestation={signAttestation} broadcastAnchor={broadcastAnchor} />
          </li>;
        })}
      </ul>
    </section>
  );
}
