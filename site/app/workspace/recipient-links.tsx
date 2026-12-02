"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

export type RecipientLink = { wallet: string; recipient: string; card: unknown };
type Post = <T>(operation: string, data: unknown) => Promise<T>;
type Challenge = { id: string; message: string };

function downloadJson(value: unknown, name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function jsonFile(form: HTMLFormElement, name: string) {
  const selected = new FormData(form).get(name);
  if (!(selected instanceof File) || selected.size < 1 || selected.size > 16_384) throw Error("Choose the requested public JSON file.");
  return JSON.parse(await selected.text());
}

export function RecipientLinks({ address, agreementId, owner, trustee, links, locked, post, sign, onLink }: {
  address: string; agreementId: string; owner: string; trustee: string; links: RecipientLink[]; locked: boolean;
  post: Post; sign: (message: string) => Promise<unknown>; onLink: (link: RecipientLink) => void;
}) {
  const [challenge, setChallenge] = useState<Challenge>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const scope = { address, agreementId };
  const forWallet = (wallet: string) => links.find((item) => item.wallet === wallet);
  const canLink = !locked && [owner, trustee].includes(address) && !forWallet(address);

  async function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    try {
      const card = await jsonFile(event.currentTarget, "card");
      const next = await post<Challenge>("prepare-recipient-link", { ...scope, card });
      setChallenge(next);
      downloadJson(next, "exeetqi-encryption-link-challenge.json");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not prepare the encryption link."); }
    finally { setBusy(false); }
  }

  async function complete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge) return;
    setBusy(true);
    setNotice("");
    try {
      const { signature: companionSignature } = await jsonFile(event.currentTarget, "signature");
      setNotice("Approve the encryption recipient in QoreX.");
      const walletSignature = await sign(challenge.message);
      const { link } = await post<{ link: RecipientLink }>("record-recipient-link", { ...scope, id: challenge.id, walletSignature, companionSignature });
      onLink(link);
      setChallenge(undefined);
      setNotice("Encryption companion linked to this agreement.");
    } catch (error) {
      const declined = typeof error === "object" && error !== null && "code" in error && Number(error.code) === 4001;
      setNotice(declined ? "Encryption link declined in QoreX." : error instanceof Error ? error.message : "Could not link the encryption recipient.");
    } finally { setBusy(false); }
  }

  return <details className="space-y-3 border-t border-line pt-2">
    <summary>Encryption recipients</summary>
    {([{ label: "Trustee", wallet: trustee }, { label: "Owner", wallet: owner }]).map(({ label, wallet }) => {
      const link = forWallet(wallet);
      return <div key={wallet} className="space-y-2">
        <p>{label} encryption address</p>
        <p className="break-all font-mono text-xs">{link?.recipient ?? wallet}</p>
        {link && <Button onClick={() => downloadJson(link.card, `${link.recipient}.json`)}>Download {label.toLowerCase()} recipient card</Button>}
      </div>;
    })}
    {canLink && <section className="space-y-2" aria-label="Link an encryption companion">
      <h3 className="display text-xl">Link an encryption companion</h3>
      <p>Use a separate Diana companion account with a registered encryption key and signed public recipient card. Both wallets must approve the link before the first deposit.</p>
      {!challenge ? <form className="space-y-2" onSubmit={prepare}>
        <label className="block">Public recipient card<input type="file" name="card" accept=".json" required className="block w-full" /></label>
        <Button type="submit" disabled={busy}>Download companion challenge</Button>
      </form> : <form className="space-y-2" onSubmit={complete}>
        <p>Sign the downloaded challenge with the CLI companion. Then select the signature JSON and approve the same message in QoreX. The challenge expires after ten minutes.</p>
        <label className="block">Public companion signature<input type="file" name="signature" accept=".json" required className="block w-full" /></label>
        <Button type="submit" disabled={busy}>Sign and link encryption companion</Button>
        <Button type="button" disabled={busy} onClick={() => { setChallenge(undefined); setNotice(""); }}>Start over</Button>
      </form>}
    </section>}
    {notice && <p role="status">{notice}</p>}
  </details>;
}
