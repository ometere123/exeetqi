"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";

type Attestation = { content_sha256: string; attested_at: string };
type Recovery = { requested_at: string; released_at: string | null; release_sha256: string | null; recovered_at: string | null };
type Deposit = { id: string; sha256: string; bytes: number } & Partial<Attestation & Recovery>;
type Post = <T>(operation: string, data: unknown) => Promise<T>;
const limit = 5 * 1024 * 1024 + 4096;

function encode(bytes: Uint8Array) {
  const chunks: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)));
  }
  return btoa(chunks.join(""));
}

async function hash(bytes: Uint8Array<ArrayBuffer>) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Deposits({ address, owner, agreementId, role, post, signAttestation }: {
  address: string; owner: string; agreementId: string; role: "Owner" | "Supplier" | "Trustee"; post: Post; signAttestation: (message: string) => Promise<unknown>;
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

  async function download(record: Deposit, release = false) {
    setBusy(true);
    try {
      const { ciphertext, sha256 } = await post<{ ciphertext: string; sha256: string }>(release ? "get-release" : "get-deposit", { address, agreementId, id: record.id, depositId: record.id });
      const bytes = Uint8Array.from(atob(ciphertext), (char) => char.charCodeAt(0));
      const digest = await hash(bytes);
      if (digest !== sha256 || sha256 !== (release ? record.release_sha256 : record.sha256)) throw Error("The downloaded envelope failed its receipt hash check.");
      save(new Blob([bytes], { type: "application/octet-stream" }), `${release ? "release-" : ""}${record.id}.qoreseal`);
      setStatus(release ? "Release downloaded. Open it in the customer CLI companion, then select the recovered package to verify its digest." : "Encrypted envelope downloaded. Open and validate it in the CLI companion.");
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not retrieve the envelope."); }
    finally { setBusy(false); }
  }

  async function recoveryAction(record: Deposit, action: "request" | "release" | "confirm", event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setBusy(true);
    setStatus("");
    try {
      const scope = { address, agreementId, depositId: record.id, action };
      const details: { releaseDigest?: string; contentDigest?: string } = {};
      let ciphertext: string | undefined;
      if (action !== "request") {
        const file = event && new FormData(event.currentTarget).get("package");
        if (!(file instanceof File) || !file.size || file.size > limit) throw Error("Choose a package within the workspace size limit.");
        const bytes = new Uint8Array(await file.arrayBuffer());
        const digest = await hash(bytes);
        if (action === "release") {
          if (!file.name.toLowerCase().endsWith(".qoreseal")) throw Error("Choose a QoreSeal release envelope.");
          details.releaseDigest = digest;
          ciphertext = encode(bytes);
        } else {
          if (digest !== record.content_sha256) throw Error("This package SHA-256 does not match the trustee’s attestation.");
          details.contentDigest = digest;
        }
      }
      const { id, message } = await post<{ id: string; message: string }>("prepare-recovery", { ...scope, ...details });
      setStatus("Review this recovery action in QoreX.");
      const signature = await signAttestation(message);
      const { recovery } = await post<{ recovery: Recovery }>("record-recovery", { ...scope, id, signature, ciphertext });
      setRecords((items) => items.map((item) => item.id === record.id ? { ...item, ...recovery } : item));
      setStatus({ request: "Signed recovery request recorded.", release: "Encrypted release published for the owner.", confirm: "Package recovery confirmed. Restoration has not been tested." }[action]);
    } catch (error) {
      const declined = typeof error === "object" && error !== null && "code" in error && Number(error.code) === 4001;
      setStatus(declined ? "Recovery action declined in QoreX." : error instanceof Error ? error.message : "Could not record the recovery action.");
    } finally { setBusy(false); }
  }

  async function exportProof(depositId: string) {
    setBusy(true);
    try {
      const proof = await post<unknown>("get-recovery-proof", { address, agreementId, depositId });
      save(new Blob([JSON.stringify(proof, null, 2)], { type: "application/json" }), `recovery-proof-${depositId}.json`);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Could not export the signed evidence."); }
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
          {role === "Trustee" && <Button disabled={busy} onClick={() => void download(record)}>Download envelope</Button>}
          {role === "Trustee" && !record.attested_at && <details className="my-2">
            <summary>Record integrity attestation</summary>
            <form className="space-y-2 pt-2" onSubmit={(event) => void attest(event, record.id)}>
              <label className="block">Recovered package SHA-256<input name="contentDigest" required pattern="[A-Fa-f0-9]{64}" maxLength={64} spellCheck={false} className="block w-full border border-ink p-2 font-mono text-sm" /></label>
              <p>Use the content digest from the package validated by the trustee companion. Signing records an integrity attestation.</p>
              <Button type="submit" variant="solid" disabled={busy}>Sign integrity attestation</Button>
            </form>
          </details>}
          {record.attested_at && <section className="space-y-2 border-t border-line pt-3" aria-label="Deposit recovery">
            <p>{record.recovered_at ? "Package recovery confirmed" : record.released_at ? "Encrypted release available" : record.requested_at ? "Recovery requested" : "No recovery requested"}</p>
            {role === "Owner" && !record.requested_at && <Button variant="solid" disabled={busy} onClick={() => void recoveryAction(record, "request")}>Request recovery</Button>}
            {role === "Trustee" && record.requested_at && !record.released_at && <form className="space-y-2" onSubmit={(event) => void recoveryAction(record, "release", event)}>
              <p>Seal the validated package to the owner using the CLI companion.</p>
              <p className="break-all font-mono text-xs">Owner {owner}</p>
              <label className="block">Encrypted release envelope<input required type="file" name="package" accept=".qoreseal" className="block w-full" /></label>
              <Button variant="solid" type="submit" disabled={busy}>Sign and publish release</Button>
            </form>}
            {role === "Owner" && record.released_at && <Button disabled={busy} onClick={() => void download(record, true)}>Download encrypted release</Button>}
            {role === "Owner" && record.released_at && !record.recovered_at && <form className="space-y-2" onSubmit={(event) => void recoveryAction(record, "confirm", event)}>
              <label className="block">Recovered package from the CLI<input required type="file" name="package" accept=".json" className="block w-full" /></label>
              <p>The browser checks its SHA-256 locally. The recovered file stays on your device.</p>
              <Button variant="solid" type="submit" disabled={busy}>Verify and sign recovery</Button>
            </form>}
            <Button disabled={busy} onClick={() => void exportProof(record.id)}>Download signed evidence</Button>
          </section>}
        </li>)}
      </ul>
      <p role="status">{status}</p>
    </div>
  );
}
