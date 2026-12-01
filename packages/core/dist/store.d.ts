import { type Proof, type EventType } from "./events.js";
import type { Chain } from "./chain.js";
export declare const MAX_PROOF_BYTES: number, MAX_ENVELOPE_BYTES: number, MAX_CASE_ENTRIES = 200;
import { z } from "zod";
export declare const RosterSchema: z.ZodObject<{
    chainId: z.ZodOptional<z.ZodString>;
    parties: z.ZodArray<z.ZodObject<{
        role: z.ZodEnum<["vendor", "trustee", "customer"]>;
        address: z.ZodString;
        fingerprint: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        address: string;
        role: "vendor" | "trustee" | "customer";
        fingerprint: string;
    }, {
        address: string;
        role: "vendor" | "trustee" | "customer";
        fingerprint: string;
    }>, "many">;
}, "strict", z.ZodTypeAny, {
    parties: {
        address: string;
        role: "vendor" | "trustee" | "customer";
        fingerprint: string;
    }[];
    chainId?: string | undefined;
}, {
    parties: {
        address: string;
        role: "vendor" | "trustee" | "customer";
        fingerprint: string;
    }[];
    chainId?: string | undefined;
}>;
export type Roster = z.infer<typeof RosterSchema>;
export declare function loadRoster(file: string): Roster;
export declare const ACTOR_ROLE: Record<EventType, "vendor" | "trustee" | "customer">;
export declare function readBounded(file: string, max: number): Buffer;
export declare function decodeEnvelopeText(text: string): Uint8Array;
export declare class CaseStore {
    readonly dir: string;
    constructor(dir: string);
    proofs(): Proof[];
    head(): Proof | undefined;
    add(p: Proof): string;
    has(hash: string): boolean;
    /** An event is "chain-verified" when its anchor was checked against the chain by this profile (import or own confirmation). */
    markVerified(hash: string, info: {
        height: number;
        at: string;
    }): void;
    isVerified(hash: string): boolean;
    /** Refuses to use events whose anchors were never checked against the chain for a security-sensitive operation. */
    requireVerified(...ps: (Proof | undefined)[]): void;
    saveEnvelope(bytes: Uint8Array): string;
    envelope(hash: string): Uint8Array | null;
    latest(type: EventType, pred?: (p: Proof) => boolean): Proof | undefined;
    find(ref: string): Proof | undefined;
}
export declare function assertRoleAndRoster(p: Proof, roster: Roster): void;
/** Why `p` is not a legal next event after `history` (null when legal). EXQ-802 = broken chain, EXQ-803 = illegal transition or inconsistent lifecycle fields. */
export declare function checkTransition(history: Proof[], p: Proof): {
    code: "EXQ-802" | "EXQ-803";
    message: string;
} | null;
export declare function assertLinkAndTransition(store: CaseStore, p: Proof): void;
/** Static validation (schema, maths, roster, role, legal transition). Anchor genuineness is checked separately against the chain. */
export declare function validateIncoming(store: CaseStore, p: Proof, roster: Roster): void;
/** Write a case's confirmed proofs and envelopes to an exchange folder. */
export declare function exportCase(store: CaseStore, caseId: string, outDir: string): string[];
export interface ImportOptions {
    chain?: Chain; /** Save events whose anchors were NOT checked on chain; they cannot authorize release/recover/test/request. */
    allowUnverified?: boolean;
}
/** Validate, check each anchor against the chain, then import every new event (in order) and envelope from a file or a case folder. */
export declare function importFrom(store: CaseStore, src: string, roster: Roster, opts?: ImportOptions): Promise<string[]>;
