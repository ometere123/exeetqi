import type { Chain } from "./chain.js";
import { Journal, type Op } from "./journal.js";
import type { Account } from "./vault.js";
export declare const CONFIRM_BUDGET_MS = 90000;
export declare const BACKOFF_MS: number[];
export interface Clock {
    now(): number;
    sleep(ms: number): Promise<void>;
}
export declare const realClock: Clock;
export declare const txHashOf: (txBytes: Uint8Array) => string;
export declare function signAnchorTx(acct: Account, chain: Chain, info: {
    accountNumber: bigint;
    sequence: bigint;
}, memo: string, gas: bigint, signBytesVersion?: "v1" | "v2"): Uint8Array;
export declare function signMsgs(acct: Account, chain: Chain, info: {
    accountNumber: bigint;
    sequence: bigint;
}, msgs: {
    typeUrl: string;
    value: Uint8Array;
}[], memo: string, gas: bigint, mode: "hybrid" | "classicalOnly", signBytesVersion?: "v1" | "v2"): Uint8Array;
export interface AnchorInput {
    opId: string;
    caseId: string;
    type: string;
    eventHash: string;
    memo: string;
}
/** Create the PREPARED record. Refuses while another operation of this profile is unresolved. */
export declare function prepareOp(journal: Journal, acct: Account, i: AnchorInput): Op;
/** Drive an operation as far as it can go; safe to call again (resume). Returns the op in its latest state. */
export declare function driveOp(journal: Journal, chain: Chain, acct: Account, opId: string, clock?: Clock): Promise<Op>;
export declare function describeOps(journal: Journal): {
    opId: string;
    type: string;
    caseId: string;
    state: import("./journal.js").OpState;
    txHash: string | null;
    note: string | null;
}[];
