import type { MessageSignature } from "@qorechain/qoresign";
import { z } from "zod";
import type { Account } from "./vault.js";
export declare const EVENT_SCHEMA = "exeetqi.event.v1";
export type EventType = "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
export type Result = "PASS" | "FAIL" | "APPROVE" | "DECLINE";
export declare const EventBodySchema: z.ZodObject<{
    schema: z.ZodLiteral<"exeetqi.event.v1">;
    chainId: z.ZodString;
    caseId: z.ZodString;
    depositId: z.ZodString;
    type: z.ZodEnum<{
        DEPOSIT: "DEPOSIT";
        TEST: "TEST";
        REQUEST: "REQUEST";
        RELEASE: "RELEASE";
        RECOVER: "RECOVER";
    }>;
    opId: z.ZodString;
    actor: z.ZodString;
    prevEventHash: z.ZodNullable<z.ZodString>;
    contentDigest: z.ZodNullable<z.ZodString>;
    depositCommitment: z.ZodNullable<z.ZodString>;
    envelopeHash: z.ZodNullable<z.ZodString>;
    relatedEventHash: z.ZodNullable<z.ZodString>;
    result: z.ZodNullable<z.ZodEnum<{
        PASS: "PASS";
        FAIL: "FAIL";
        APPROVE: "APPROVE";
        DECLINE: "DECLINE";
    }>>;
    testSpecDigest: z.ZodNullable<z.ZodString>;
    checks: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        passed: z.ZodBoolean;
    }, z.core.$strict>>;
    recipientAddress: z.ZodNullable<z.ZodString>;
    keyFingerprint: z.ZodNullable<z.ZodString>;
    eventSalt: z.ZodString;
}, z.core.$strict>;
export type EventBody = z.infer<typeof EventBodySchema>;
export declare const eventBytes: (e: EventBody) => Uint8Array<ArrayBufferLike>;
export declare const eventHash: (e: EventBody) => string;
export declare const memoFor: (hash: string) => string;
export declare const statementFor: (e: EventBody, hash?: string) => string;
export declare const depositCommitmentOf: (salt: Uint8Array, contentDigest: string, chainId: string, caseId: string) => string;
export declare const depositIdOf: (caseId: string, depositCommitment: string) => string;
export declare const releaseContextOf: (depositCommitment: string, requestEventHash: string, customer: string, caseId: string) => string;
export declare function newEvent(p: Omit<EventBody, "schema" | "opId" | "eventSalt"> & {
    opId?: string;
}): EventBody;
/** What a proof carries about its signer so D1 can recompute the signature maths offline. */
export interface SignerKeys {
    classicalPublicKey: string;
    pqPublicKey: string;
}
export interface Proof {
    event: EventBody;
    statement: string;
    signature: MessageSignature;
    signerKeys: SignerKeys;
    /** The customer's signed request text (REQUEST events only); the event's envelopeHash commits to it. */
    request?: {
        text: string;
        signature: MessageSignature;
    };
    anchor?: {
        txHash: string;
        height: number;
        confirmedAt: string;
    };
}
export declare function signEvent(acct: Account, chainId: string, e: EventBody): Proof;
export declare const requestTextFor: (depositId: string, passEventHash: string, nonce: string, reason: string) => string;
export declare const REQUEST_TEXT_RE: RegExp;
export declare function parseRequestText(text: string): {
    depositId: string;
    passEventHash: string;
    nonce: string;
    reason: string;
} | null;
export declare const ProofSchema: z.ZodObject<{
    event: z.ZodObject<{
        schema: z.ZodLiteral<"exeetqi.event.v1">;
        chainId: z.ZodString;
        caseId: z.ZodString;
        depositId: z.ZodString;
        type: z.ZodEnum<{
            DEPOSIT: "DEPOSIT";
            TEST: "TEST";
            REQUEST: "REQUEST";
            RELEASE: "RELEASE";
            RECOVER: "RECOVER";
        }>;
        opId: z.ZodString;
        actor: z.ZodString;
        prevEventHash: z.ZodNullable<z.ZodString>;
        contentDigest: z.ZodNullable<z.ZodString>;
        depositCommitment: z.ZodNullable<z.ZodString>;
        envelopeHash: z.ZodNullable<z.ZodString>;
        relatedEventHash: z.ZodNullable<z.ZodString>;
        result: z.ZodNullable<z.ZodEnum<{
            PASS: "PASS";
            FAIL: "FAIL";
            APPROVE: "APPROVE";
            DECLINE: "DECLINE";
        }>>;
        testSpecDigest: z.ZodNullable<z.ZodString>;
        checks: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            passed: z.ZodBoolean;
        }, z.core.$strict>>;
        recipientAddress: z.ZodNullable<z.ZodString>;
        keyFingerprint: z.ZodNullable<z.ZodString>;
        eventSalt: z.ZodString;
    }, z.core.$strict>;
    statement: z.ZodString;
    signature: z.ZodObject<{
        signatureType: z.ZodString;
        classical: z.ZodObject<{
            keyType: z.ZodString;
            publicKey: z.ZodString;
            signature: z.ZodString;
        }, z.core.$strip>;
        pq: z.ZodOptional<z.ZodObject<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, z.core.$loose>>;
    }, z.core.$loose>;
    signerKeys: z.ZodObject<{
        classicalPublicKey: z.ZodString;
        pqPublicKey: z.ZodString;
    }, z.core.$strict>;
    request: z.ZodOptional<z.ZodObject<{
        text: z.ZodString;
        signature: z.ZodAny;
    }, z.core.$strict>>;
    anchor: z.ZodOptional<z.ZodObject<{
        txHash: z.ZodString;
        height: z.ZodNumber;
        confirmedAt: z.ZodString;
    }, z.core.$strict>>;
}, z.core.$strict>;
export declare function parseProof(bytes: Uint8Array | string): Proof;
export declare const proofBytes: (p: Proof) => Uint8Array<ArrayBufferLike>;
export interface MathResult {
    ok: boolean;
    problems: {
        id: string;
        expected: string;
        actual: string;
        detail: string;
    }[];
}
/** D1 maths for one proof: hash recompute, statement, classical key controls actor, both signatures verify. No chain needed. */
export declare function checkProofMath(p: Proof): MathResult;
