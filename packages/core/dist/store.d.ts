import { type Proof, type EventType } from "./events.js";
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
export declare class CaseStore {
    readonly dir: string;
    constructor(dir: string);
    proofs(): Proof[];
    head(): Proof | undefined;
    add(p: Proof): string;
    has(hash: string): boolean;
    saveEnvelope(bytes: Uint8Array): string;
    envelope(hash: string): Uint8Array | null;
    latest(type: EventType, pred?: (p: Proof) => boolean): Proof | undefined;
    find(ref: string): Proof | undefined;
}
export declare function assertRoleAndRoster(p: Proof, roster: Roster): void;
/** Why `p` is not a legal next event after `head` (null when legal). code EXQ-802 = broken chain, EXQ-803 = illegal transition. */
export declare function checkTransition(head: Proof | undefined, p: Proof): {
    code: "EXQ-802" | "EXQ-803";
    message: string;
} | null;
export declare function assertLinkAndTransition(store: CaseStore, p: Proof): void;
export declare function validateIncoming(store: CaseStore, p: Proof, roster: Roster): void;
/** Write a case's confirmed proofs and envelopes to an exchange folder. */
export declare function exportCase(store: CaseStore, caseId: string, outDir: string): string[];
/** Validate then import every new event (in order) and envelope from a file or a case folder. Returns imported hashes. */
export declare function importFrom(store: CaseStore, src: string, roster: Roster): string[];
