// Chain access. `Chain` is the seam the core talks through; RestChain is the real QoreChain REST implementation.
import { fetchPqKeyStatus, simulateTx, broadcastTx } from "@qorechain/qoresign/network";
import { fetchKemKey } from "@qorechain/qoreseal/network";
import { EXIT, fail } from "./errors.js";

export const DEFAULT_REST = "https://api-testnet.qore.host";
export const DEFAULT_CHAIN_ID = "qorechain-diana";

export interface TxInfo { txHash: string; code: number; height: number; timestamp: string; memo: string; signers: string[]; senders: string[]; events: unknown[]; rawLog: string }
export interface BroadcastOutcome { txhash: string; code: number; codespace: string; log: string }
export interface Chain {
  readonly chainId: string;
  readonly rest: string;
  accountInfo(address: string): Promise<{ accountNumber: bigint; sequence: bigint } | null>;
  pqKey(address: string): Promise<{ registered: boolean; publicKey?: Uint8Array }>;
  kemKey(address: string): Promise<{ registered: boolean; publicKey?: Uint8Array; registeredHeight?: bigint }>;
  simulate(txBytes: Uint8Array): Promise<{ suggestedGasLimit: bigint }>;
  broadcast(txBytes: Uint8Array): Promise<BroadcastOutcome>;
  getTx(hash: string): Promise<TxInfo | null>;
}

export class RestChain implements Chain {
  constructor(public readonly rest: string = process.env.EXQ_REST ?? DEFAULT_REST, public readonly chainId: string = process.env.EXQ_CHAIN_ID ?? DEFAULT_CHAIN_ID) {}
  private async get(path: string): Promise<any | null> {
    let r: Response;
    try { r = await fetch(`${this.rest}${path}`, { signal: AbortSignal.timeout(15_000) }); }
    catch (e) { return fail("EXQ-501", `chain unreachable (${this.rest}): ${(e as Error).message}`, EXIT.CHAIN); }
    if (r.status === 404) return null;
    if (!r.ok) {
      const body = await r.json().catch(() => null) as { code?: number; message?: string } | null;
      if (r.status === 400 || r.status === 500) { if (body?.message && /not found|key not found|does not exist/i.test(body.message)) return null; }
      return fail("EXQ-501", `chain REST ${path} -> HTTP ${r.status} ${body?.message ?? ""}`, EXIT.CHAIN);
    }
    return r.json();
  }
  async accountInfo(address: string) {
    const j = await this.get(`/cosmos/auth/v1beta1/account_info/${address}`);
    const i = j?.info; if (!i) return null;
    return { accountNumber: BigInt(i.account_number), sequence: BigInt(i.sequence ?? "0") };
  }
  async pqKey(address: string) {
    try { const s = await fetchPqKeyStatus({ rest: this.rest, address }); return { registered: !!s.registered, publicKey: s.publicKey }; }
    catch (e) { return fail("EXQ-501", `PQ key lookup failed: ${(e as Error).message}`, EXIT.CHAIN); }
  }
  async kemKey(address: string) {
    try { const k = await fetchKemKey({ rest: this.rest, address }); return { registered: k.registered, publicKey: k.publicKey, registeredHeight: k.registeredHeight }; }
    catch (e) { return fail("EXQ-501", `KEM key lookup failed: ${(e as Error).message}`, EXIT.CHAIN); }
  }
  async simulate(txBytes: Uint8Array) { const s = await simulateTx({ rest: this.rest, txBytes }); return { suggestedGasLimit: BigInt(s.suggestedGasLimit) }; }
  async broadcast(txBytes: Uint8Array) {
    try { return await broadcastTx({ rest: this.rest, txBytes }); }
    catch (e) { return fail("EXQ-501", `broadcast failed: ${(e as Error).message}`, EXIT.CHAIN); }
  }
  async getTx(hash: string): Promise<TxInfo | null> {
    const j = await this.get(`/cosmos/tx/v1beta1/txs/${hash}`);
    if (!j?.tx_response) return null;
    const msgs: any[] = j.tx?.body?.messages ?? [];
    const senders = msgs.map((m) => m.from_address ?? m.sender ?? m.signer).filter(Boolean);
    return {
      txHash: j.tx_response.txhash, code: Number(j.tx_response.code ?? 0), height: Number(j.tx_response.height), timestamp: j.tx_response.timestamp,
      memo: j.tx?.body?.memo ?? "", signers: senders, senders, events: j.tx_response.events ?? [], rawLog: j.tx_response.raw_log ?? "",
    };
  }
}
