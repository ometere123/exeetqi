"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const REST = "https://api-testnet.qore.host";

async function read<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(REST + path, {
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok) throw new Error("Chain read failed");
  return response.json() as Promise<T>;
}

function registration(payload: { found?: boolean }, key: { algorithm_id?: unknown; public_key?: unknown } | undefined, algorithm: number) {
  if (payload.found === false) return "No registration found";
  if (payload.found !== true || typeof key?.public_key !== "string" || !key.public_key) return "Could not verify";
  return Number(key.algorithm_id) === algorithm ? "Registered" : "Different algorithm registered";
}

const labels = ["Testnet balance", "ML-DSA-87 signing key", "ML-KEM-1024 encryption key"];

export function ChainStatus({ address }: { address: string }) {
  const pending = useRef<AbortController | null>(null);
  const [values, setValues] = useState<string[] | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => () => pending.current?.abort(), []);

  async function refresh() {
    const controller = new AbortController();
    pending.current?.abort();
    pending.current = controller;
    setLoading(true);
    setValues(null);

    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    const account = encodeURIComponent(address);
    const [balance, signing, encryption] = await Promise.allSettled([
      read<{ balance?: { denom?: string; amount?: string } }>(`/cosmos/bank/v1beta1/balances/${account}/by_denom?denom=uqor`, signal)
        .then(({ balance }) => balance?.denom === "uqor" && /^\d+$/.test(balance.amount ?? "") ? `${balance.amount} uqor` : "Could not verify"),
      read<{ found?: boolean; account?: { algorithm_id?: unknown; public_key?: unknown } }>(`/qorechain/pqc/v1/account/${account}`, signal)
        .then((data) => registration(data, data.account, 1)),
      read<{ found?: boolean; key?: { algorithm_id?: unknown; public_key?: unknown } }>(`/qorechain/pqc/v1/kem/${account}`, signal)
        .then((data) => registration(data, data.key, 2)),
    ]);
    if (controller.signal.aborted) return;
    setValues([balance, signing, encryption].map((result) => result.status === "fulfilled" ? result.value : "Could not verify"));
    setLoading(false);
  }

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <Button onClick={refresh} disabled={loading}>Check testnet status</Button>
      <div aria-live="polite">
        {loading && <p>Checking Diana…</p>}
        {values && <dl className="space-y-3">
          {labels.map((label, index) => <div key={label}>
            <dt className="label">{label}</dt>
            <dd>{values[index]}</dd>
          </div>)}
        </dl>}
      </div>
    </div>
  );
}
