import type { Metadata } from "next";
import { WalletConnection } from "./wallet-connection";

export const metadata: Metadata = { title: "Testnet workspace" };

export default function WorkspacePage() {
  return (
    <section className="grid gap-8 py-12 md:grid-cols-2 md:py-20">
      <div className="space-y-4">
        <p className="label">QoreChain Diana testnet</p>
        <h1 className="display text-5xl md:text-7xl">Protection workspace</h1>
        <p className="max-w-prose">Create an agreement for your software and assign a supplier and trustee to handle recovery packages.</p>
        <a href="https://docs.qorechain.io/qorex/dapp-integration/#testnet">How to switch to Diana</a>
      </div>
      <WalletConnection />
    </section>
  );
}
