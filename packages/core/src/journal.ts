// Persistent operation journal. Written BEFORE broadcast; atomic renames; never lets a second signature happen while one is unresolved.
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, statSync, unlinkSync, writeSync } from "node:fs";
import { join } from "node:path";
import { ExqError } from "./errors.js";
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

/** Cross-process mutex around "check unresolved, then record PREPARED" so two commands cannot both pass the check. */
export function withLock<T>(dir: string, fn: () => T): T {
  const lock = join(dir, ".lock");
  for (let i = 0; i < 100; i++) {
    try { const fd = openSync(lock, "wx", 0o600); writeSync(fd, String(process.pid)); closeSync(fd); break; }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      try { if (Date.now() - statSync(lock).mtimeMs > 30_000) unlinkSync(lock); } catch { /* raced */ }
      const t = Date.now(); while (Date.now() - t < 50) { /* brief spin */ }
      if (i === 99) throw new Error("journal is locked by another running command");
    }
  }
  try { return fn(); } finally { try { unlinkSync(lock); } catch { /* ignore */ } }
}

/** Per-operation lock for the network phase (sign, broadcast, confirm, resume): two processes can never drive the same operation. */
export async function withOpLock<T>(dir: string, opId: string, fn: () => Promise<T>): Promise<T> {
  const lock = join(dir, `${opId}.oplock`);
  for (let attempt = 0; ; attempt++) {
    try { const fd = openSync(lock, "wx", 0o600); writeSync(fd, `${process.pid} ${Date.now()}`); closeSync(fd); break; }
    catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      let stale = false; try { stale = Date.now() - statSync(lock).mtimeMs > 300_000; } catch { /* raced */ }
      if (!stale || attempt > 0) throw new ExqError("EXQ-505", `operation ${opId} is being driven by another process (or a crashed one: remove ${opId}.oplock after 5 minutes)`, 5);
      try { unlinkSync(lock); } catch { /* raced */ }
    }
  }
  try { return await fn(); } finally { try { unlinkSync(lock); } catch { /* ignore */ } }
}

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
