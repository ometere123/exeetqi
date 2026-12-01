import { z } from "zod";
export declare const REPORT_SCHEMA_VERSION: "exeetqi.report.v1";
/** Explorer links must be https on one of these hosts. */
export declare const ALLOWED_EXPLORER_HOSTS: readonly ["explore.qore.network"];
export declare function isSafeExplorerUrl(u: string): boolean;
export declare const CheckSchema: z.ZodObject<{
    id: z.ZodString;
    label: z.ZodString;
    state: z.ZodEnum<{
        pass: "pass";
        fail: "fail";
        skipped: "skipped";
    }>;
    expected: z.ZodOptional<z.ZodString>;
    actual: z.ZodOptional<z.ZodString>;
    detail: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export type Check = z.infer<typeof CheckSchema>;
export declare const EVENT_TYPES: readonly ["DEPOSIT", "TEST", "REQUEST", "RELEASE", "RECOVER"];
export declare const EventSchema: z.ZodObject<{
    type: z.ZodEnum<{
        DEPOSIT: "DEPOSIT";
        TEST: "TEST";
        REQUEST: "REQUEST";
        RELEASE: "RELEASE";
        RECOVER: "RECOVER";
    }>;
    actor: z.ZodString;
    eventHash: z.ZodString;
    prevEventHash: z.ZodNullable<z.ZodString>;
    txHash: z.ZodNullable<z.ZodString>;
    height: z.ZodNullable<z.ZodNumber>;
    confirmedAt: z.ZodNullable<z.ZodString>;
    explorerUrl: z.ZodNullable<z.ZodString>;
    result: z.ZodNullable<z.ZodEnum<{
        PASS: "PASS";
        FAIL: "FAIL";
        APPROVE: "APPROVE";
        DECLINE: "DECLINE";
    }>>;
    contentDigest: z.ZodNullable<z.ZodString>;
    depositCommitment: z.ZodNullable<z.ZodString>;
    anchorState: z.ZodEnum<{
        PREPARED: "PREPARED";
        SIGNED: "SIGNED";
        BROADCAST: "BROADCAST";
        CONFIRMED: "CONFIRMED";
        UNKNOWN: "UNKNOWN";
        FAILED: "FAILED";
    }>;
}, z.core.$strict>;
export type ReportEvent = z.infer<typeof EventSchema>;
export declare const ReportSchema: z.ZodObject<{
    schema: z.ZodLiteral<"exeetqi.report.v1">;
    generatedAt: z.ZodString;
    mode: z.ZodEnum<{
        live: "live";
        fixture: "fixture";
    }>;
    fixtureLabel: z.ZodOptional<z.ZodString>;
    verifier: z.ZodObject<{
        version: z.ZodString;
        chainChecked: z.ZodBoolean;
        reproduceRun: z.ZodBoolean;
    }, z.core.$strict>;
    caseId: z.ZodString;
    chainId: z.ZodString;
    roster: z.ZodArray<z.ZodObject<{
        role: z.ZodEnum<{
            vendor: "vendor";
            trustee: "trustee";
            customer: "customer";
        }>;
        address: z.ZodString;
        fingerprint: z.ZodString;
    }, z.core.$strict>>;
    head: z.ZodNullable<z.ZodObject<{
        index: z.ZodNumber;
        eventHash: z.ZodString;
    }, z.core.$strict>>;
    dimensions: z.ZodObject<{
        d1: z.ZodObject<{
            state: z.ZodEnum<{
                [x: string]: string;
            }>;
            checks: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<{
                    pass: "pass";
                    fail: "fail";
                    skipped: "skipped";
                }>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>;
        d2: z.ZodObject<{
            state: z.ZodEnum<{
                [x: string]: string;
            }>;
            checks: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<{
                    pass: "pass";
                    fail: "fail";
                    skipped: "skipped";
                }>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>;
        d3: z.ZodObject<{
            state: z.ZodEnum<{
                [x: string]: string;
            }>;
            checks: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<{
                    pass: "pass";
                    fail: "fail";
                    skipped: "skipped";
                }>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>;
        d4: z.ZodObject<{
            state: z.ZodEnum<{
                [x: string]: string;
            }>;
            checks: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<{
                    pass: "pass";
                    fail: "fail";
                    skipped: "skipped";
                }>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>;
        d5: z.ZodObject<{
            state: z.ZodEnum<{
                [x: string]: string;
            }>;
            checks: z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<{
                    pass: "pass";
                    fail: "fail";
                    skipped: "skipped";
                }>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, z.core.$strict>>;
        }, z.core.$strict>;
    }, z.core.$strict>;
    events: z.ZodArray<z.ZodObject<{
        type: z.ZodEnum<{
            DEPOSIT: "DEPOSIT";
            TEST: "TEST";
            REQUEST: "REQUEST";
            RELEASE: "RELEASE";
            RECOVER: "RECOVER";
        }>;
        actor: z.ZodString;
        eventHash: z.ZodString;
        prevEventHash: z.ZodNullable<z.ZodString>;
        txHash: z.ZodNullable<z.ZodString>;
        height: z.ZodNullable<z.ZodNumber>;
        confirmedAt: z.ZodNullable<z.ZodString>;
        explorerUrl: z.ZodNullable<z.ZodString>;
        result: z.ZodNullable<z.ZodEnum<{
            PASS: "PASS";
            FAIL: "FAIL";
            APPROVE: "APPROVE";
            DECLINE: "DECLINE";
        }>>;
        contentDigest: z.ZodNullable<z.ZodString>;
        depositCommitment: z.ZodNullable<z.ZodString>;
        anchorState: z.ZodEnum<{
            PREPARED: "PREPARED";
            SIGNED: "SIGNED";
            BROADCAST: "BROADCAST";
            CONFIRMED: "CONFIRMED";
            UNKNOWN: "UNKNOWN";
            FAILED: "FAILED";
        }>;
    }, z.core.$strict>>;
    limits: z.ZodArray<z.ZodString>;
    baseline: z.ZodOptional<z.ZodObject<{
        label: z.ZodString;
        integrity: z.ZodEnum<{
            PASS: "PASS";
            FAIL: "FAIL";
        }>;
        restore: z.ZodEnum<{
            PASS: "PASS";
            FAIL: "FAIL";
        }>;
        detail: z.ZodString;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type Report = z.infer<typeof ReportSchema>;
export type DimKey = keyof Report["dimensions"];
export declare function parseReport(input: unknown): Report;
