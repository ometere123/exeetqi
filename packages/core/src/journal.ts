// Persistent operation journal. Written BEFORE broadcast; atomic renames; never lets a second signature happen while one is unresolved.
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { atomicWrite } from "./util.js";

export type OpState = "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
export interface Op {
  opId: string; caseId: string; type: string; eventHash: string; memo: string; actor: string;
  state: OpState;
  accountNumber?: string; sequence?: string;
  signedTxHex?: string; txHash?: string;
  createdAt: string; updatedAt: string; broadcastAt?: string;
  height?: number; confirmedAt?: string;
  note?: string;
}
export const UNRESOLVED: OpState[] = ["PREPARED", "SIGNED", "BROADCAST", "UNKNOWN"];

export class Journal {
  constructor(public readonly dir: string) { mkdirSync(dir, { recursive: true, mode: 0o700 }); }
  private path(opId: string) { return join(this.dir, `${opId}.json`); }
  get(opId: string): Op | null { return existsSync(this.path(opId)) ? JSON.parse(readFileSync(this.path(opId), "utf8")) as Op : null; }
  put(op: Op): Op { const o = { ...op, updatedAt: new Date().toISOString() }; atomicWrite(this.path(op.opId), JSON.stringify(o, null, 2), 0o600); return o; }
  all(): Op[] { return readdirSync(this.dir).filter((f) => f.endsWith(".json") && !f.endsWith(".proof.json")).map((f) => JSON.parse(readFileSync(join(this.dir, f), "utf8")) as Op).sort((a, b) => a.createdAt.localeCompare(b.createdAt)); }
  putProof(opId: string, proof: unknown) { atomicWrite(join(this.dir, `${opId}.proof.json`), JSON.stringify(proof), 0o600); }
  getProof<T>(opId: string): T | null { const p = join(this.dir, `${opId}.proof.json`); return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) as T : null; }
  unresolved(): Op[] { return this.all().filter((o) => UNRESOLVED.includes(o.state)); }
  byEventHash(h: string): Op | undefined { return this.all().find((o) => o.eventHash === h); }
}
