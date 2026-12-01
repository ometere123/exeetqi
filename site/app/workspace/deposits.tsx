"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

type Attestation = { content_sha256: string; attested_at: string };
type Deposit = { id: string; sha256: string; bytes: number } & Partial<Attestation>;
type Post = <T>(operation: string, data: unknown) => Promise<T>;
const limit = 5 * 1024 * 1024 + 4096;

function encode(bytes: Uint8Array) {
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)));
  }
  return btoa(chunks.join(""));
}

export function Deposits({ address, agreementId, role, post, signAttestation }: {
  address: string; agreementId: string; role: "Owner" | "Supplier" | "Trustee"; post: Post; signAttestation: (message: string) => Promise<unknown>;
}) {
  const [records, setRecords] = useState<Deposit[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    let active = true;
    post<{ deposits: Deposit[] }>("list-deposits", { address, agreementId }).then(({ deposits }) => {
      if (active) setRecords(deposits);
    }).catch(() => { if (active) setStatus("Could not load this agreement’s deposits."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [address, agreementId, post]);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("envelope");
    if (!(file instanceof File) || !file.size || file.size > limit || !file.name.toLowerCase().endsWith(".qoreseal")) {
      setStatus("Choose a QoreSeal envelope within the package limit.");
      return;
    }
    setBusy(true);
    try {
      const ciphertext = encode(new Uint8Array(await file.arrayBuffer()));
      const { deposit } = await post<{ deposit: Deposit }>("add-deposit", { address, agreementId, ciphertext });
      setRecords((items) => [deposit, ...items.filter((item) => item.id !== deposit.id)]);
      setStatus("Encrypted deposit saved. Trustee validation is pending.");
      form.reset();
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not save the deposit."); }
    finally { setBusy(false); }
  }

  async function download(id: string) {
    setBusy(true);
    try {
      const { ciphertext, sha256 } = await post<{ ciphertext: string; sha256: string }>("get-deposit", { address, agreementId, id });
      const bytes = Uint8Array.from(atob(ciphertext), (char) => char.charCodeAt(0));
      const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) => byte.toString(16).padStart(2, "0")).join("");
      if (digest !== sha256) throw Error("The downloaded envelope failed its receipt hash check.");
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${id}.qoreseal`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("Encrypted envelope downloaded. Open and validate it in the CLI companion.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not retrieve the envelope."); }
    finally { setBusy(false); }
  }

  async function attest(event: FormEvent<HTMLFormElement>, depositId: string) {
    event.preventDefault();
    const contentDigest = String(new FormData(event.currentTarget).get("contentDigest")).trim().toLowerCase();
    setBusy(true);
    setStatus("Review the trustee attestation in QoreX.");
    try {
      const scope = { address, agreementId, depositId };
      const { id, message } = await post<{ id: string; message: string }>("prepare-attestation", { ...scope, contentDigest });
      const signature = await signAttestation(message);
      const { attestation } = await post<{ attestation: Attestation }>("record-attestation", { ...scope, id, signature });
      setRecords((items) => items.map((item) => item.id === depositId ? { ...item, ...attestation } : item));
      setStatus("Signed trustee integrity attestation recorded.");
    } catch (error) {
      const declined = typeof error === "object" && error !== null && "code" in error && Number(error.code) === 4001;
      setStatus(declined ? "Attestation declined in QoreX." : error instanceof Error ? error.message : "Could not record the attestation.");
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      {role === "Supplier" && <form className="space-y-2" onSubmit={publish}>
        <label className="block">Envelope sealed to the assigned trustee<input required type="file" name="envelope" accept=".qoreseal" className="block w-full" /></label>
        <Button type="submit" disabled={busy}>Publish encrypted deposit</Button>
      </form>}
      {records.length === 0 && !busy && <p>No encrypted deposits yet.</p>}
      <ul className="space-y-2">
        {records.map((record) => <li className="border-t border-line pt-2" key={record.id}>
          <p>{record.bytes} bytes · {record.attested_at ? "Integrity attested by trustee" : "Trustee validation pending"}</p>
          <p className="break-all font-mono text-xs">SHA-256 {record.sha256}</p>
          {record.attested_at && <>
            <p className="break-all font-mono text-xs">Recovered package SHA-256 {record.content_sha256}</p>
            <p>Restoration not tested</p>
          </>}
          {role === "Trustee" && <Button disabled={busy} onClick={() => void download(record.id)}>Download envelope</Button>}
          {role === "Trustee" && !record.attested_at && <details className="my-2">
            <summary>Record integrity attestation</summary>
            <form className="space-y-2 pt-2" onSubmit={(event) => void attest(event, record.id)}>
              <label className="block">Recovered package SHA-256<input name="contentDigest" required pattern="[A-Fa-f0-9]{64}" maxLength={64} spellCheck={false} className="block w-full border border-ink p-2 font-mono text-sm" /></label>
              <p>Use the content digest from the package validated by the trustee companion. Signing records an integrity attestation.</p>
              <Button type="submit" variant="solid" disabled={busy}>Sign integrity attestation</Button>
            </form>
          </details>}
        </li>)}
      </ul>
      <p role="status">{status}</p>
    </div>
  );
}
