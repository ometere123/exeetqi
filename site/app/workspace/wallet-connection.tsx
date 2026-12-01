"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChainStatus } from "./chain-status";
import { WalletSignIn, postWalletCheck, type NativeProvider } from "./wallet-check";

const CHAIN_ID = "qorechain-diana";

type Connection =
  | { status: "idle" | "connecting"; notice: string }
  | { status: "connected"; address: string; wallet: NativeProvider };

function provider() {
  return (window as Window & { qorex?: { native?: NativeProvider } }).qorex?.native;
}

function endLocalSession() {
  if (location.hostname === "127.0.0.1") void postWalletCheck("end-session", {}).catch(() => {});
}

export function WalletConnection() {
  const [connection, setConnection] = useState<Connection>({ status: "idle", notice: "" });
  const flow = useRef(0);

  useEffect(() => {
    function invalidate() {
      flow.current++;
      endLocalSession();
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
          wallet,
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
    endLocalSession();
    setConnection({ status: "idle", notice: "Disconnected here. To revoke site approval, use Connected sites in QoreX." });
  }

  return (
    <div className="min-w-0 self-start space-y-5 border-2 border-ink p-5 sm:p-8">
      {connection.status === "connected" ? (
        <Fragment key={connection.address}>
          <WalletSignIn wallet={connection.wallet} address={connection.address} />
          <details className="space-y-3 border-t border-line pt-4">
            <summary>Connected wallet details</summary>
            <p className="break-all font-mono text-sm">{connection.address}</p>
            <ChainStatus address={connection.address} />
          </details>
        </Fragment>
      ) : (
        <>
          <h2 className="display text-3xl">Connect QoreX</h2>
          <p>Use your Diana wallet to access your protection agreements.</p>
          <p aria-live="polite">{connection.notice}</p>
        </>
      )}
      {connection.status === "idle" ? (
        <Button variant="solid" onClick={connect}>Connect QoreX</Button>
      ) : (
        <Button onClick={disconnect}>{connection.status === "connecting" ? "Cancel connection" : "Disconnect"}</Button>
      )}
    </div>
  );
}
