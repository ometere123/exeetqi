import { type RecipientCard } from "@qorechain/qoreseal";
import { type Chain } from "./chain.js";
import { type Clock } from "./anchor.js";
import { type EventBody, type Proof } from "./events.js";
import { CaseStore, loadRoster, type Roster } from "./store.js";
import type { Account, Profile } from "./vault.js";
export interface Ctx {
    profile: Profile;
    acct: Account;
    chain: Chain;
    clock?: Clock;
    exchange?: string;
    roster?: Roster;
}
export declare const caseStore: (c: Ctx, caseId: string) => CaseStore;
export declare function anchorAndSave(c: Ctx, store: CaseStore, body: EventBody, extra?: Partial<Proof>): Promise<Proof>;
export declare function finishOp(c: Ctx, store: CaseStore, opId: string): Promise<Proof>;
export declare function resumeOp(c: Ctx, opId: string): Promise<{
    proof?: Proof;
    state: string;
    txHash?: string;
}>;
export interface Prepared {
    contentDigest: string;
    bundlePath: string;
    smokePath: string;
    smoke: {
        passed: boolean;
        checks: unknown[];
        ms: number;
    };
    bytes: number;
}
/** `baseline` builds the PDF's comparison case: the pinned fixture with at least one required file removed. It is never the pinned fixture, its smoke record says so, and the trustee rejects it at the pinned-fixture validation, before any execution. */
export declare function prepare(c: Ctx, fixtureDir: string, o?: {
    baseline?: boolean;
}): Promise<Prepared>;
export declare function publishCard(c: Ctx, card: RecipientCard): void;
export declare const PURPOSE_DEPOSIT = "exeetqi-deposit-v1", PURPOSE_RELEASE = "exeetqi-release-v1";
export declare const MAX_CUSTODY_ENVELOPE_BYTES: number;
/** Encrypt a portable custody package using a trustee card checked against Diana's current registries. */
export declare function sealCustody(c: Pick<Ctx, "chain" | "exchange">, bytes: Uint8Array, address: string): Promise<{
    envelope: Uint8Array<ArrayBufferLike>;
    contentDigest: string;
    kemFp: string;
    pqFp: string;
}>;
/** Decrypt and validate custody contents without extracting or executing the files. */
export declare function openCustody(c: Pick<Ctx, "acct">, envelope: Uint8Array): {
    bytes: Uint8Array<ArrayBufferLike>;
    contentDigest: string;
};
export declare function deposit(c: Ctx, o: {
    bundlePath: string;
    caseId: string;
    trustee: string;
    confirmed: boolean;
    baseline?: boolean;
    confirm?: (info: {
        address: string;
        kemFingerprint: string;
        pqFingerprint: string;
    }) => Promise<boolean>;
}): Promise<{
    proof: Proof;
    duplicate: boolean;
    envelopeBytes?: undefined;
} | {
    proof: Proof;
    duplicate: boolean;
    envelopeBytes: number;
}>;
export declare function trusteeTest(c: Ctx, caseId: string, depositRef?: string): Promise<{
    proof: Proof;
    duplicate: boolean;
    checks?: undefined;
    restoreMs?: undefined;
} | {
    proof: Proof;
    duplicate: boolean;
    checks: {
        id: string;
        passed: boolean;
    }[];
    restoreMs: number | undefined;
}>;
export declare function request(c: Ctx, caseId: string, reason: string, depositRef?: string): Promise<{
    proof: Proof;
    duplicate: boolean;
}>;
export declare function release(c: Ctx, caseId: string, decision: "approve" | "decline", requestRef?: string): Promise<{
    proof: Proof;
    duplicate: boolean;
    envelopeBytes?: undefined;
} | {
    proof: Proof;
    duplicate: boolean;
    envelopeBytes: number;
}>;
export declare function recover(c: Ctx, caseId: string, outDir: string, o?: {
    releaseRef?: string;
    originalUrl?: string;
    skipOriginalCheck?: boolean;
}): Promise<{
    proof: Proof;
    duplicate: boolean;
    checks?: undefined;
} | {
    proof: Proof;
    duplicate: boolean;
    checks: {
        id: string;
        passed: boolean;
    }[];
}>;
export declare function caseStatus(c: Ctx, caseId: string, freshDays?: number, now?: Date): {
    caseId: string;
    packageState: string;
    freshness: "FRESH" | "STALE" | "PENDING";
    freshDays: number;
    latestPassAt: string | null;
    pendingOps: {
        opId: string;
        type: string;
        state: import("./journal.js").OpState;
        txHash: string | null;
    }[];
    events: number;
};
export { loadRoster };
