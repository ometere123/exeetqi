"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ChainStatus } from "./chain-status";
import { WalletCheck, postWalletCheck, type NativeProvider } from "./wallet-check";

const CHAIN_ID = "qorechain-diana";

type Connection =
  | { status: "idle" | "connecting"; notice: string }
  | { status: "connected"; address: string; hybridSigning: boolean; wallet: NativeProvider };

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
    endLocalSession();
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
      {connection.status === "connected" && (
        <Fragment key={connection.address}>
          <ChainStatus address={connection.address} />
          <WalletCheck wallet={connection.wallet} address={connection.address} />
        </Fragment>
      )}
      {connection.status === "idle" ? (
        <Button variant="solid" onClick={connect}>Connect QoreX</Button>
      ) : (
        <Button onClick={disconnect}>{connection.status === "connecting" ? "Cancel connection" : "Disconnect"}</Button>
      )}
    </div>
  );
}
