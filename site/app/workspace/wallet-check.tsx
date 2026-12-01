"use client";

import { useEffect, useState } from "react";
import { MsgSend } from "cosmjs-types/cosmos/bank/v1beta1/tx";
import { Button } from "@/components/ui/button";
import { Agreements } from "./agreements";

const chainId = "qorechain-diana";
const rest = "https://api-testnet.qore.host";
const path = "/api/wallet-check/";

export type NativeProvider = {
  enable(chainId: string): Promise<void>;
  getKey(chainId: string): Promise<{ bech32Address: string }>;
  signArbitrary?: (chainId: string, address: string, message: string) => Promise<unknown>;
  signAndBroadcast?: (request: {
    chainId: string;
    messages: { typeUrl: string; value: Uint8Array }[];
    memo: string;
  }) => Promise<{ txHash: string; code: number }>;
};

export async function postWalletCheck<T>(operation: string, data: unknown): Promise<T> {
  const response = await fetch(path + operation, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "The local check failed.");
  return body;
}

export function WalletCheck({ wallet, address }: { wallet: NativeProvider; address: string }) {
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [receipt, setReceipt] = useState<{ hash: string; memo: string }>();
  const [confirmed, setConfirmed] = useState(false);
  const [transferStarted, setTransferStarted] = useState(false);
  const [agreements, setAgreements] = useState(false);

  useEffect(() => {
    if (location.hostname !== "127.0.0.1") return;
    const abort = new AbortController();
    fetch(path + "available", { signal: abort.signal }).then(async (r) => {
      if (r.ok && (await r.json()).available === true) setAvailable(true);
    }).catch(() => {});
    return () => abort.abort();
  }, []);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setStatus("");
    try { await action(); }
    catch (error) {
      const rejection = typeof error === "object" && error !== null && "code" in error && Number(error.code) === 4001;
      setStatus(rejection ? "Request declined in QoreX." : error instanceof Error ? error.message : "QoreX could not complete the request.");
    } finally { setBusy(false); }
  }

  async function ensureAccount() {
    if ((await wallet.getKey(chainId)).bech32Address !== address) throw new Error("The active account changed. Reconnect first.");
  }

  async function sign() {
    if (!wallet.signArbitrary) return;
    await ensureAccount();
    const { id, message } = await postWalletCheck<{ id: string; message: string }>("challenge", { address });
    const signature = await wallet.signArbitrary(chainId, address, message);
    const result = await postWalletCheck<{ verified: boolean; agreements?: boolean }>("verify", { id, signature });
    if (result.verified !== true) throw new Error("The server did not verify the signature.");
    setStatus("The server verified both signature halves against the Diana account.");
    setAgreements(result.agreements === true);
  }

  async function confirm({ hash, memo }: { hash: string; memo: string }) {
    const response = await fetch(rest + "/cosmos/tx/v1beta1/txs/" + hash, { signal: AbortSignal.timeout(12_000) });
    if (response.status === 404) { setStatus("Pending chain confirmation. Check the receipt again before retrying any transfer."); return; }
    if (!response.ok) throw new Error("Diana could not return the receipt. Check again later.");
    const data = await response.json();
    const tx = data.tx_response;
    const body = data.tx?.body;
    const transfer = body?.messages?.[0];
    const hybrid = tx?.events?.some((event: { type: string; attributes: { key: string; value: string }[] }) => event.type === "pqc_hybrid_verify" &&
      event.attributes.some((a) => a.key === "address" && a.value === address) &&
      event.attributes.some((a) => a.key === "status" && a.value === "verified"));
    if (tx?.txhash?.toUpperCase() !== hash || Number(tx.code ?? 0) !== 0 || !Number.isSafeInteger(Number(tx.height)) || Number(tx.height) <= 0 || body?.memo !== memo ||
      body?.messages?.length !== 1 || transfer?.["@type"] !== "/cosmos.bank.v1beta1.MsgSend" || transfer?.from_address !== address || transfer?.to_address !== address ||
      transfer?.amount?.length !== 1 || transfer.amount[0]?.denom !== "uqor" || transfer.amount[0]?.amount !== "1" || !hybrid) {
      throw new Error("The receipt did not confirm the expected hybrid-signed self-transfer.");
    }
    setConfirmed(true);
    setStatus(`Confirmed hybrid-signed transfer at Diana block ${tx.height}.`);
  }

  async function send() {
    if (!wallet.signAndBroadcast || transferStarted) return;
    await ensureAccount();
    const memo = `Exeetqi Diana wallet check ${crypto.randomUUID()}`;
    const value = MsgSend.encode(MsgSend.fromPartial({ fromAddress: address, toAddress: address, amount: [{ denom: "uqor", amount: "1" }] })).finish();
    setTransferStarted(true);
    let result;
    try {
      result = await wallet.signAndBroadcast({ chainId, memo, messages: [{ typeUrl: "/cosmos.bank.v1beta1.MsgSend", value }] });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && Number(error.code) === 4001) {
        setTransferStarted(false);
        throw error;
      }
      throw new Error("QoreX did not confirm the outcome. Check wallet activity before initiating another transfer.");
    }
    if (!/^[0-9a-f]{64}$/i.test(result.txHash)) throw new Error("QoreX did not return a receipt. Review wallet activity before initiating another transfer.");
    const next = { hash: result.txHash.toUpperCase(), memo };
    setReceipt(next);
    await confirm(next);
  }

  if (!available) return null;
  return (
    <section className="space-y-3 border-t border-line pt-4" aria-label="Diana wallet integration checks">
      <h3 className="display text-2xl">Wallet integration checks</h3>
      <Button onClick={() => void run(sign)} disabled={busy || !wallet.signArbitrary}>Sign test message</Button>
      <p>The test transfer sends 1 uqor back to this account on Diana. Review the network fee in QoreX before approving.</p>
      <Button onClick={() => void run(send)} disabled={busy || transferStarted || !wallet.signAndBroadcast}>Review test transfer</Button>
      {receipt && <div className="space-y-2">
        <a className="break-all" href={"https://explore.qore.network/tx/" + receipt.hash + "?network=testnet"}>View receipt {receipt.hash}</a>
        {!confirmed && <Button onClick={() => void run(() => confirm(receipt))} disabled={busy}>Recheck receipt</Button>}
      </div>}
      <p role="status">{busy ? "Waiting for QoreX or Diana…" : status}</p>
      {agreements && <Agreements address={address} post={postWalletCheck} />}
    </section>
  );
}
