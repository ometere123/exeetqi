"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MsgSend } from "cosmjs-types/cosmos/bank/v1beta1/tx";
import { Button } from "@/components/ui/button";
import { Agreements } from "./agreements";

const chainId = "qorechain-diana";
const path = "/api/wallet-check/";

export type NativeProvider = {
  enable(chainId: string): Promise<void>;
  getKey(chainId: string): Promise<{ bech32Address: string }>;
  signArbitrary?: (chainId: string, address: string, message: string) => Promise<unknown>;
  signAndBroadcast?: (request: { chainId: string; memo: string; messages: { typeUrl: string; value: Uint8Array }[] }) => Promise<{ txHash: string }>;
};

export async function postWalletCheck<T>(operation: string, data: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path + operation, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal,
  });
  const body = await response.json();
  if (!response.ok) throw Object.assign(new Error(body.error ?? "The workspace request failed."), { status: response.status });
  return body;
}

export function WalletSignIn({ wallet, address }: { wallet: NativeProvider; address: string }) {
  const [availability, setAvailability] = useState<"checking" | "ready" | "unavailable">("checking");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const expireSession = useCallback(() => {
    setSignedIn(false);
    setStatus("Your session expired. Sign in again to open your agreements.");
  }, []);
  const lifetime = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    if (location.hostname !== "127.0.0.1") {
      setAvailability("unavailable");
    } else {
      fetch(path + "available", { signal: controller.signal, cache: "no-store" }).then(async (response) => {
        const config = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setAvailability(config?.available && config?.agreements ? "ready" : "unavailable");
      }).catch(() => {
        if (!controller.signal.aborted) setAvailability("unavailable");
      });
    }
    return () => controller.abort();
  }, []);

  async function signIn() {
    const signal = lifetime.current?.signal;
    if (!wallet.signArbitrary || !signal || signal.aborted || busy) return;
    setBusy(true);
    setStatus("");
    try {
      const ensureAccount = async () => {
        signal.throwIfAborted();
        if ((await wallet.getKey(chainId)).bech32Address !== address) throw new Error("The active account changed. Reconnect first.");
      };
      await ensureAccount();
      const { id, message } = await postWalletCheck<{ id: string; message: string }>("challenge", { address }, signal);
      const signature = await wallet.signArbitrary(chainId, address, message);
      await ensureAccount();
      const result = await postWalletCheck<{ verified: boolean; agreements?: boolean }>("verify", { id, signature }, signal);
      if (!result.verified || !result.agreements) throw new Error("The workspace could not open your agreement session.");
      if (!signal.aborted) setSignedIn(true);
    } catch (error) {
      if (!signal.aborted) {
        const declined = typeof error === "object" && error !== null && "code" in error && Number(error.code) === 4001;
        setStatus(declined ? "Sign-in declined. You can try again when ready." : error instanceof Error ? error.message : "QoreX could not sign you in.");
      }
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  async function signAttestation(message: string) {
    if (!wallet.signArbitrary) throw new Error("This wallet cannot sign an attestation.");
    if ((await wallet.getKey(chainId)).bech32Address !== address) throw new Error("The active wallet changed. Reconnect first.");
    const signature = await wallet.signArbitrary(chainId, address, message);
    lifetime.current?.signal.throwIfAborted();
    return signature;
  }

  async function broadcastAnchor(memo: string) {
    if (!wallet.signAndBroadcast) throw new Error("Update QoreX to broadcast a Diana anchor.");
    if (!/^exq1:[0-9a-f]{64}$/.test(memo)) throw new Error("The anchor memo is invalid.");
    if ((await wallet.getKey(chainId)).bech32Address !== address) throw new Error("The active wallet changed. Reconnect first.");
    lifetime.current?.signal.throwIfAborted();
    const value = MsgSend.encode(MsgSend.fromPartial({ fromAddress: address, toAddress: address, amount: [{ denom: "uqor", amount: "1" }] })).finish();
    return (await wallet.signAndBroadcast({ chainId, memo, messages: [{ typeUrl: "/cosmos.bank.v1beta1.MsgSend", value }] })).txHash;
  }

  if (signedIn) return <Agreements address={address} post={postWalletCheck} onSessionExpired={expireSession} signAttestation={signAttestation} broadcastAnchor={broadcastAnchor} />;

  return (
    <section className="space-y-3" aria-label="Workspace sign-in">
      <h2 className="display text-3xl">Sign in to your workspace</h2>
      <p>Approve a message in QoreX to verify your address and open your protection agreements. There is no transaction or fee.</p>
      {availability === "unavailable" && <p role="alert">Agreement sign-in is unavailable. Open the local workspace with wallet authentication and agreement storage enabled.</p>}
      {availability === "ready" && !wallet.signArbitrary && <p role="alert">Update QoreX to a version that supports hybrid message signing.</p>}
      <Button variant="solid" onClick={() => void signIn()} disabled={availability !== "ready" || busy || !wallet.signArbitrary}>Sign in with QoreX</Button>
      <p role="status">{availability === "checking" ? "Checking workspace availability…" : busy ? "Approve the sign-in message in QoreX…" : status}</p>
    </section>
  );
}
