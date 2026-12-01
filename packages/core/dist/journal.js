// Persistent operation journal. Written BEFORE broadcast; atomic renames; never lets a second signature happen while one is unresolved.
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { atomicWrite } from "./util.js";
export const UNRESOLVED = ["PREPARED", "SIGNED", "BROADCAST", "UNKNOWN"];
export class Journal {
    dir;
    constructor(dir) {
        this.dir = dir;
        mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    path(opId) { return join(this.dir, `${opId}.json`); }
    get(opId) { return existsSync(this.path(opId)) ? JSON.parse(readFileSync(this.path(opId), "utf8")) : null; }
    put(op) { const o = { ...op, updatedAt: new Date().toISOString() }; atomicWrite(this.path(op.opId), JSON.stringify(o, null, 2), 0o600); return o; }
    all() { return readdirSync(this.dir).filter((f) => f.endsWith(".json") && !f.endsWith(".proof.json")).map((f) => JSON.parse(readFileSync(join(this.dir, f), "utf8"))).sort((a, b) => a.createdAt.localeCompare(b.createdAt)); }
    putProof(opId, proof) { atomicWrite(join(this.dir, `${opId}.proof.json`), JSON.stringify(proof), 0o600); }
    getProof(opId) { const p = join(this.dir, `${opId}.proof.json`); return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null; }
    unresolved() { return this.all().filter((o) => UNRESOLVED.includes(o.state)); }
    byEventHash(h) { return this.all().find((o) => o.eventHash === h); }
}
