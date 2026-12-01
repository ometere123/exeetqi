// TEST-ONLY in-memory chain used by automated tests (never by the product). Real cryptography, fake ledger.
import { createHash } from "node:crypto";
import { MsgSend } from "cosmjs-types/cosmos/bank/v1beta1/tx";
import { TxBody, TxRaw } from "cosmjs-types/cosmos/tx/v1beta1/tx";
import { ExqError } from "../src/errors.js";
import type { Chain, TxInfo, BroadcastOutcome } from "../src/chain.js";
import type { Account } from "../src/vault.js";

export class MockChain implements Chain {
  chainId = "qorechain-diana"; rest = "mock://chain";
  accounts = new Map<string, { n: bigint; seq: bigint }>();
  pq = new Map<string, Uint8Array>(); kem = new Map<string, Uint8Array>();
  txs = new Map<string, TxInfo>(); height = 1000; reachable = true;
  omitHybrid = false; broadcasts = 0; dropAfterStore = false; dropBeforeStore = false; failNextConfirm = false; _hidden = false; pendingSeq: string[] = [];
  get hideTxs() { return this._hidden; }
  set hideTxs(v: boolean) { this._hidden = v; if (!v) { for (const a of this.pendingSeq) this.accounts.get(a)!.seq += 1n; this.pendingSeq = []; } }
  refuse: { code: number; log: string } | null = null;
  register(a: Account) { this.accounts.set(a.address, { n: BigInt(this.accounts.size + 1), seq: 0n }); this.pq.set(a.address, a.pq.publicKey); this.kem.set(a.address, a.sealKeys().mlkemPublicKey); }
  private up() { if (!this.reachable) throw new ExqError("EXQ-501", "mock chain unreachable", 5); }
  async accountInfo(addr: string) { this.up(); const a = this.accounts.get(addr); return a ? { accountNumber: a.n, sequence: a.seq } : null; }
  async pqKey(addr: string) { this.up(); const k = this.pq.get(addr); return { registered: !!k, publicKey: k }; }
  async kemKey(addr: string) { this.up(); const k = this.kem.get(addr); return { registered: !!k, publicKey: k, registeredHeight: 1n }; }
  async simulate() { this.up(); return { suggestedGasLimit: 400_000n }; }
  async broadcast(bytes: Uint8Array): Promise<BroadcastOutcome> {
    this.up(); this.broadcasts++;
    const txhash = createHash("sha256").update(bytes).digest("hex").toUpperCase();
    if (this.refuse) return { txhash, code: this.refuse.code, codespace: "sdk", log: this.refuse.log };
    if (this.dropBeforeStore) { this.dropBeforeStore = false; throw new Error("connection reset before send"); }
    const raw = TxRaw.decode(bytes); const body = TxBody.decode(raw.bodyBytes);
    const from = MsgSend.decode(body.messages[0]!.value).fromAddress;
    if (this._hidden) this.pendingSeq.push(from); else this.accounts.get(from)!.seq += 1n;
    this.txs.set(txhash, { txHash: txhash, code: 0, height: ++this.height, timestamp: new Date(1_800_000_000_000 + this.height * 1000).toISOString(), memo: body.memo, signers: [from], senders: [from], events: this.omitHybrid ? [] : [{ type: "pqc_hybrid_verify", attributes: [{ key: "address", value: from }, { key: "status", value: "verified" }] }], rawLog: "" });
    if (this.dropAfterStore) { this.dropAfterStore = false; throw new Error("connection reset after send"); }
    return { txhash, code: 0, codespace: "", log: "" };
  }
  async getTx(h: string) { this.up(); return this._hidden ? null : this.txs.get(h) ?? null; }
}
