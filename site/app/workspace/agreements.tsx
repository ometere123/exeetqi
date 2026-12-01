"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Deposits } from "./deposits";

type Agreement = { id: string; title: string; owner: string; supplier: string; trustee: string };
type Post = <T>(operation: string, data: unknown) => Promise<T>;

export function Agreements({ address, post, onSessionExpired, signAttestation }: {
  address: string; post: Post; onSessionExpired: () => void; signAttestation: (message: string) => Promise<unknown>;
}) {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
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
      {!busy && !error && agreements.length === 0 && <p>No protection agreements yet.</p>}
      <ul aria-live="polite" className="space-y-3">
        {agreements.map((agreement) => {
          const role = agreement.owner === address ? "Owner" : agreement.supplier === address ? "Supplier" : "Trustee";
          return <li className="space-y-3 border border-line p-3" key={agreement.id}>
            <strong className="break-words">{agreement.title}</strong>
            <p>Your role {role}</p>
            <Deposits address={address} owner={agreement.owner} agreementId={agreement.id} role={role} post={post} signAttestation={signAttestation} />
          </li>;
        })}
      </ul>
    </section>
  );
}
