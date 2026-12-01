"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Deposits } from "./deposits";

type Agreement = { id: string; title: string; owner: string; supplier: string; trustee: string };
type Post = <T>(operation: string, data: unknown) => Promise<T>;

export function Agreements({ address, post }: { address: string; post: Post }) {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let cancelled = false;
    post<{ agreements: Agreement[] }>("list-agreements", { address }).then(({ agreements }) => {
      if (!cancelled) setAgreements(agreements);
    }).catch(() => {
      if (!cancelled) setError("Could not load agreements. Sign a new message to reconnect the session.");
    }).finally(() => {
      if (!cancelled) setBusy(false);
    });
    return () => { cancelled = true; };
  }, [address, post]);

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
      form.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the agreement.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 border-t border-line pt-4" aria-label="Protection agreements">
      <h3 className="display text-2xl">Protection agreements</h3>
      <p>Save your application name and participant addresses in this local workspace.</p>
      <form className="space-y-3" onSubmit={create}>
        <label className="block">Application name<input name="title" required maxLength={120} className="block w-full border border-ink p-2" /></label>
        <label className="block">Supplier Diana address<input name="supplier" required maxLength={42} autoComplete="off" spellCheck={false} className="block w-full border border-ink p-2" /></label>
        <label className="block">Trustee Diana address<input name="trustee" required maxLength={42} autoComplete="off" spellCheck={false} className="block w-full border border-ink p-2" /></label>
        <Button type="submit" disabled={busy}>Save agreement</Button>
        {error && <p role="alert">{error}</p>}
      </form>
      <ul aria-live="polite" className="space-y-3">
        {agreements.map((agreement) => {
          const role = agreement.owner === address ? "Owner" : agreement.supplier === address ? "Supplier" : "Trustee";
          return <li className="space-y-3 border border-line p-3" key={agreement.id}>
            <strong className="break-words">{agreement.title}</strong>
            <p>Your role {role}</p>
            <Deposits address={address} agreementId={agreement.id} role={role} post={post} />
          </li>;
        })}
      </ul>
    </section>
  );
}
