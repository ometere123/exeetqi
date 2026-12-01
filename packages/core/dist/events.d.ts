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
    type: z.ZodEnum<["DEPOSIT", "TEST", "REQUEST", "RELEASE", "RECOVER"]>;
    opId: z.ZodString;
    actor: z.ZodString;
    prevEventHash: z.ZodNullable<z.ZodString>;
    contentDigest: z.ZodNullable<z.ZodString>;
    depositCommitment: z.ZodNullable<z.ZodString>;
    envelopeHash: z.ZodNullable<z.ZodString>;
    relatedEventHash: z.ZodNullable<z.ZodString>;
    result: z.ZodNullable<z.ZodEnum<["PASS", "FAIL", "APPROVE", "DECLINE"]>>;
    testSpecDigest: z.ZodNullable<z.ZodString>;
    checks: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        passed: z.ZodBoolean;
    }, "strict", z.ZodTypeAny, {
        id: string;
        passed: boolean;
    }, {
        id: string;
        passed: boolean;
    }>, "many">;
    recipientAddress: z.ZodNullable<z.ZodString>;
    keyFingerprint: z.ZodNullable<z.ZodString>;
    eventSalt: z.ZodString;
}, "strict", z.ZodTypeAny, {
    schema: "exeetqi.event.v1";
    type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
    chainId: string;
    caseId: string;
    depositId: string;
    opId: string;
    actor: string;
    prevEventHash: string | null;
    contentDigest: string | null;
    depositCommitment: string | null;
    envelopeHash: string | null;
    relatedEventHash: string | null;
    result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
    testSpecDigest: string | null;
    checks: {
        id: string;
        passed: boolean;
    }[];
    recipientAddress: string | null;
    keyFingerprint: string | null;
    eventSalt: string;
}, {
    schema: "exeetqi.event.v1";
    type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
    chainId: string;
    caseId: string;
    depositId: string;
    opId: string;
    actor: string;
    prevEventHash: string | null;
    contentDigest: string | null;
    depositCommitment: string | null;
    envelopeHash: string | null;
    relatedEventHash: string | null;
    result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
    testSpecDigest: string | null;
    checks: {
        id: string;
        passed: boolean;
    }[];
    recipientAddress: string | null;
    keyFingerprint: string | null;
    eventSalt: string;
}>;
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
        type: z.ZodEnum<["DEPOSIT", "TEST", "REQUEST", "RELEASE", "RECOVER"]>;
        opId: z.ZodString;
        actor: z.ZodString;
        prevEventHash: z.ZodNullable<z.ZodString>;
        contentDigest: z.ZodNullable<z.ZodString>;
        depositCommitment: z.ZodNullable<z.ZodString>;
        envelopeHash: z.ZodNullable<z.ZodString>;
        relatedEventHash: z.ZodNullable<z.ZodString>;
        result: z.ZodNullable<z.ZodEnum<["PASS", "FAIL", "APPROVE", "DECLINE"]>>;
        testSpecDigest: z.ZodNullable<z.ZodString>;
        checks: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            passed: z.ZodBoolean;
        }, "strict", z.ZodTypeAny, {
            id: string;
            passed: boolean;
        }, {
            id: string;
            passed: boolean;
        }>, "many">;
        recipientAddress: z.ZodNullable<z.ZodString>;
        keyFingerprint: z.ZodNullable<z.ZodString>;
        eventSalt: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        schema: "exeetqi.event.v1";
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        chainId: string;
        caseId: string;
        depositId: string;
        opId: string;
        actor: string;
        prevEventHash: string | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        envelopeHash: string | null;
        relatedEventHash: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        testSpecDigest: string | null;
        checks: {
            id: string;
            passed: boolean;
        }[];
        recipientAddress: string | null;
        keyFingerprint: string | null;
        eventSalt: string;
    }, {
        schema: "exeetqi.event.v1";
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        chainId: string;
        caseId: string;
        depositId: string;
        opId: string;
        actor: string;
        prevEventHash: string | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        envelopeHash: string | null;
        relatedEventHash: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        testSpecDigest: string | null;
        checks: {
            id: string;
            passed: boolean;
        }[];
        recipientAddress: string | null;
        keyFingerprint: string | null;
        eventSalt: string;
    }>;
    statement: z.ZodString;
    signature: z.ZodObject<{
        signatureType: z.ZodString;
        classical: z.ZodObject<{
            keyType: z.ZodString;
            publicKey: z.ZodString;
            signature: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            keyType: string;
            publicKey: string;
            signature: string;
        }, {
            keyType: string;
            publicKey: string;
            signature: string;
        }>;
        pq: z.ZodOptional<z.ZodObject<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, "passthrough", z.ZodTypeAny, z.objectOutputType<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, z.ZodTypeAny, "passthrough">, z.objectInputType<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, z.ZodTypeAny, "passthrough">>>;
    }, "passthrough", z.ZodTypeAny, z.objectOutputType<{
        signatureType: z.ZodString;
        classical: z.ZodObject<{
            keyType: z.ZodString;
            publicKey: z.ZodString;
            signature: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            keyType: string;
            publicKey: string;
            signature: string;
        }, {
            keyType: string;
            publicKey: string;
            signature: string;
        }>;
        pq: z.ZodOptional<z.ZodObject<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, "passthrough", z.ZodTypeAny, z.objectOutputType<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, z.ZodTypeAny, "passthrough">, z.objectInputType<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, z.ZodTypeAny, "passthrough">>>;
    }, z.ZodTypeAny, "passthrough">, z.objectInputType<{
        signatureType: z.ZodString;
        classical: z.ZodObject<{
            keyType: z.ZodString;
            publicKey: z.ZodString;
            signature: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            keyType: string;
            publicKey: string;
            signature: string;
        }, {
            keyType: string;
            publicKey: string;
            signature: string;
        }>;
        pq: z.ZodOptional<z.ZodObject<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, "passthrough", z.ZodTypeAny, z.objectOutputType<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, z.ZodTypeAny, "passthrough">, z.objectInputType<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, z.ZodTypeAny, "passthrough">>>;
    }, z.ZodTypeAny, "passthrough">>;
    signerKeys: z.ZodObject<{
        classicalPublicKey: z.ZodString;
        pqPublicKey: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        classicalPublicKey: string;
        pqPublicKey: string;
    }, {
        classicalPublicKey: string;
        pqPublicKey: string;
    }>;
    request: z.ZodOptional<z.ZodObject<{
        text: z.ZodString;
        signature: z.ZodAny;
    }, "strict", z.ZodTypeAny, {
        text: string;
        signature?: any;
    }, {
        text: string;
        signature?: any;
    }>>;
    anchor: z.ZodOptional<z.ZodObject<{
        txHash: z.ZodString;
        height: z.ZodNumber;
        confirmedAt: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        txHash: string;
        height: number;
        confirmedAt: string;
    }, {
        txHash: string;
        height: number;
        confirmedAt: string;
    }>>;
}, "strict", z.ZodTypeAny, {
    event: {
        schema: "exeetqi.event.v1";
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        chainId: string;
        caseId: string;
        depositId: string;
        opId: string;
        actor: string;
        prevEventHash: string | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        envelopeHash: string | null;
        relatedEventHash: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        testSpecDigest: string | null;
        checks: {
            id: string;
            passed: boolean;
        }[];
        recipientAddress: string | null;
        keyFingerprint: string | null;
        eventSalt: string;
    };
    statement: string;
    signature: {
        signatureType: string;
        classical: {
            keyType: string;
            publicKey: string;
            signature: string;
        };
        pq?: z.objectOutputType<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, z.ZodTypeAny, "passthrough"> | undefined;
    } & {
        [k: string]: unknown;
    };
    signerKeys: {
        classicalPublicKey: string;
        pqPublicKey: string;
    };
    anchor?: {
        txHash: string;
        height: number;
        confirmedAt: string;
    } | undefined;
    request?: {
        text: string;
        signature?: any;
    } | undefined;
}, {
    event: {
        schema: "exeetqi.event.v1";
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        chainId: string;
        caseId: string;
        depositId: string;
        opId: string;
        actor: string;
        prevEventHash: string | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        envelopeHash: string | null;
        relatedEventHash: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        testSpecDigest: string | null;
        checks: {
            id: string;
            passed: boolean;
        }[];
        recipientAddress: string | null;
        keyFingerprint: string | null;
        eventSalt: string;
    };
    statement: string;
    signature: {
        signatureType: string;
        classical: {
            keyType: string;
            publicKey: string;
            signature: string;
        };
        pq?: z.objectInputType<{
            algorithmId: z.ZodNumber;
            signature: z.ZodString;
        }, z.ZodTypeAny, "passthrough"> | undefined;
    } & {
        [k: string]: unknown;
    };
    signerKeys: {
        classicalPublicKey: string;
        pqPublicKey: string;
    };
    anchor?: {
        txHash: string;
        height: number;
        confirmedAt: string;
    } | undefined;
    request?: {
        text: string;
        signature?: any;
    } | undefined;
}>;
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
