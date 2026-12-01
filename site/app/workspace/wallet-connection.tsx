"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChainStatus } from "./chain-status";

const CHAIN_ID = "qorechain-diana";
type NativeProvider = {
  enable(chainId: string): Promise<void>;
  getKey(chainId: string): Promise<{ bech32Address: string }>;
  signArbitrary?: unknown;
};

type Connection =
  | { status: "idle" | "connecting"; notice: string }
  | { status: "connected"; address: string; hybridSigning: boolean };

function provider() {
  return (window as Window & { qorex?: { native?: NativeProvider } }).qorex?.native;
}

export function WalletConnection() {
  const [connection, setConnection] = useState<Connection>({ status: "idle", notice: "" });
  const flow = useRef(0);

  useEffect(() => {
    function invalidate() {
      flow.current++;
      setConnection({
        status: "idle",
        notice: "QoreX changed account or network. Connect again to confirm your address.",
      });
    }
    window.addEventListener("qorex_keystorechange", invalidate);
    return () => {
      flow.current++;
      window.removeEventListener("qorex_keystorechange", invalidate);
    };
  }, []);

  async function connect() {
    const wallet = provider();
    if (!wallet || typeof wallet.enable !== "function" || typeof wallet.getKey !== "function") {
      setConnection({ status: "idle", notice: "Open this page with the QoreX extension or in the QoreX app." });
      return;
    }

    const attempt = ++flow.current;
    setConnection({ status: "connecting", notice: "Confirm the connection in QoreX." });
    try {
      await wallet.enable(CHAIN_ID);
      if (flow.current !== attempt) return;
      const { bech32Address } = await wallet.getKey(CHAIN_ID);
      if (!/^qor1[023456789acdefghjklmnpqrstuvwxyz]{38}$/.test(bech32Address)) {
        throw new Error("Invalid native address");
      }

      if (flow.current === attempt) {
        setConnection({
          status: "connected",
          address: bech32Address,
          hybridSigning: typeof wallet.signArbitrary === "function",
        });
      }
    } catch (error) {
      if (flow.current !== attempt) return;
      const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      setConnection({
        status: "idle",
        notice: code === 4001
          ? "The connection was declined in QoreX."
          : "QoreX could not connect. Unlock it, confirm Diana is active, and try again.",
      });
    }
  }

  function disconnect() {
    flow.current++;
    setConnection({ status: "idle", notice: "Disconnected here. To revoke site approval, use Connected sites in QoreX." });
  }

  return (
    <div className="min-w-0 self-start space-y-5 border-2 border-ink p-5 sm:p-8">
      <h2 className="display text-3xl">Wallet access</h2>
      <div aria-live="polite">
        {connection.status === "connected" ? (
          <dl className="space-y-3">
            <div>
              <dt className="label">Native address</dt>
              <dd className="break-all font-mono text-sm">{connection.address}</dd>
            </div>
            <div>
              <dt className="label">Hybrid message signing</dt>
              <dd>{connection.hybridSigning ? "Supported by this wallet" : "Requires a QoreX update"}</dd>
            </div>
          </dl>
        ) : (
          connection.notice && <p>{connection.notice}</p>
        )}
      </div>
      {connection.status === "connected" && <ChainStatus key={connection.address} address={connection.address} />}
      {connection.status === "idle" ? (
        <Button variant="solid" onClick={connect}>Connect QoreX</Button>
      ) : (
        <Button onClick={disconnect}>{connection.status === "connecting" ? "Cancel connection" : "Disconnect"}</Button>
      )}
    </div>
  );
}
