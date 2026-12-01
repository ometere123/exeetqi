export type OpState = "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
export interface Op {
    opId: string;
    caseId: string;
    type: string;
    eventHash: string;
    memo: string;
    actor: string;
    state: OpState;
    accountNumber?: string;
    sequence?: string;
    signedTxHex?: string;
    txHash?: string;
    createdAt: string;
    updatedAt: string;
    broadcastAt?: string;
    height?: number;
    confirmedAt?: string;
    note?: string;
}
export declare const UNRESOLVED: OpState[];
/** Cross-process mutex around "check unresolved, then record PREPARED" so two commands cannot both pass the check. */
export declare function withLock<T>(dir: string, fn: () => T): T;
/** Per-operation lock for the network phase (sign, broadcast, confirm, resume): two processes can never drive the same operation. */
export declare function withOpLock<T>(dir: string, opId: string, fn: () => Promise<T>): Promise<T>;
export declare class Journal {
    readonly dir: string;
    constructor(dir: string);
    private path;
    get(opId: string): Op | null;
    put(op: Op): Op;
    all(): Op[];
    putProof(opId: string, proof: unknown): void;
    getProof<T>(opId: string): T | null;
    unresolved(): Op[];
    byEventHash(h: string): Op | undefined;
}
