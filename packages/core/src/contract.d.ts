import { z } from "zod";
export declare const REPORT_SCHEMA_VERSION: "exeetqi.report.v1";
/** Explorer links must be https on one of these hosts. */
export declare const ALLOWED_EXPLORER_HOSTS: readonly ["explore.qore.network", "dashboard.qorechain.io"];
export declare function isSafeExplorerUrl(u: string): boolean;
export declare const CheckSchema: z.ZodEffects<z.ZodObject<{
    id: z.ZodString;
    label: z.ZodString;
    state: z.ZodEnum<["pass", "fail", "skipped"]>;
    expected: z.ZodOptional<z.ZodString>;
    actual: z.ZodOptional<z.ZodString>;
    detail: z.ZodOptional<z.ZodString>;
}, "strict", z.ZodTypeAny, {
    id: string;
    label: string;
    state: "pass" | "fail" | "skipped";
    expected?: string | undefined;
    actual?: string | undefined;
    detail?: string | undefined;
}, {
    id: string;
    label: string;
    state: "pass" | "fail" | "skipped";
    expected?: string | undefined;
    actual?: string | undefined;
    detail?: string | undefined;
}>, {
    id: string;
    label: string;
    state: "pass" | "fail" | "skipped";
    expected?: string | undefined;
    actual?: string | undefined;
    detail?: string | undefined;
}, {
    id: string;
    label: string;
    state: "pass" | "fail" | "skipped";
    expected?: string | undefined;
    actual?: string | undefined;
    detail?: string | undefined;
}>;
export type Check = z.infer<typeof CheckSchema>;
export declare const EVENT_TYPES: readonly ["DEPOSIT", "TEST", "REQUEST", "RELEASE", "RECOVER"];
export declare const EventSchema: z.ZodObject<{
    type: z.ZodEnum<["DEPOSIT", "TEST", "REQUEST", "RELEASE", "RECOVER"]>;
    actor: z.ZodString;
    eventHash: z.ZodString;
    prevEventHash: z.ZodNullable<z.ZodString>;
    txHash: z.ZodNullable<z.ZodString>;
    height: z.ZodNullable<z.ZodNumber>;
    /** Block time of the confirming block (ISO 8601). Null until confirmed. */
    confirmedAt: z.ZodNullable<z.ZodString>;
    explorerUrl: z.ZodNullable<z.ZodEffects<z.ZodString, string, string>>;
    result: z.ZodNullable<z.ZodEnum<["PASS", "FAIL", "APPROVE", "DECLINE"]>>;
    contentDigest: z.ZodNullable<z.ZodString>;
    depositCommitment: z.ZodNullable<z.ZodString>;
    anchorState: z.ZodEnum<["PREPARED", "SIGNED", "BROADCAST", "CONFIRMED", "UNKNOWN", "FAILED"]>;
}, "strict", z.ZodTypeAny, {
    type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
    actor: string;
    eventHash: string;
    prevEventHash: string | null;
    txHash: string | null;
    height: number | null;
    confirmedAt: string | null;
    explorerUrl: string | null;
    result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
    contentDigest: string | null;
    depositCommitment: string | null;
    anchorState: "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
}, {
    type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
    actor: string;
    eventHash: string;
    prevEventHash: string | null;
    txHash: string | null;
    height: number | null;
    confirmedAt: string | null;
    explorerUrl: string | null;
    result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
    contentDigest: string | null;
    depositCommitment: string | null;
    anchorState: "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
}>;
export type ReportEvent = z.infer<typeof EventSchema>;
export declare const ReportSchema: z.ZodEffects<z.ZodObject<{
    schema: z.ZodLiteral<"exeetqi.report.v1">;
    generatedAt: z.ZodString;
    mode: z.ZodEnum<["live", "fixture"]>;
    fixtureLabel: z.ZodOptional<z.ZodString>;
    verifier: z.ZodObject<{
        version: z.ZodString;
        chainChecked: z.ZodBoolean;
        reproduceRun: z.ZodBoolean;
    }, "strict", z.ZodTypeAny, {
        version: string;
        chainChecked: boolean;
        reproduceRun: boolean;
    }, {
        version: string;
        chainChecked: boolean;
        reproduceRun: boolean;
    }>;
    caseId: z.ZodString;
    chainId: z.ZodString;
    roster: z.ZodArray<z.ZodObject<{
        role: z.ZodEnum<["vendor", "trustee", "customer"]>;
        address: z.ZodString;
        fingerprint: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        role: "vendor" | "trustee" | "customer";
        address: string;
        fingerprint: string;
    }, {
        role: "vendor" | "trustee" | "customer";
        address: string;
        fingerprint: string;
    }>, "many">;
    head: z.ZodNullable<z.ZodObject<{
        index: z.ZodNumber;
        eventHash: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        eventHash: string;
        index: number;
    }, {
        eventHash: string;
        index: number;
    }>>;
    dimensions: z.ZodObject<{
        d1: z.ZodObject<{
            state: z.ZodEnum<[string, string]>;
            checks: z.ZodArray<z.ZodEffects<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<["pass", "fail", "skipped"]>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, "many">;
        }, "strict", z.ZodTypeAny, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }>;
        d2: z.ZodObject<{
            state: z.ZodEnum<[string, string, string]>;
            checks: z.ZodArray<z.ZodEffects<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<["pass", "fail", "skipped"]>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, "many">;
        }, "strict", z.ZodTypeAny, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }>;
        d3: z.ZodObject<{
            state: z.ZodEnum<[string, string, string]>;
            checks: z.ZodArray<z.ZodEffects<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<["pass", "fail", "skipped"]>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, "many">;
        }, "strict", z.ZodTypeAny, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }>;
        d4: z.ZodObject<{
            state: z.ZodEnum<[string, string, string]>;
            checks: z.ZodArray<z.ZodEffects<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<["pass", "fail", "skipped"]>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, "many">;
        }, "strict", z.ZodTypeAny, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }>;
        d5: z.ZodObject<{
            state: z.ZodEnum<[string, string, string]>;
            checks: z.ZodArray<z.ZodEffects<z.ZodObject<{
                id: z.ZodString;
                label: z.ZodString;
                state: z.ZodEnum<["pass", "fail", "skipped"]>;
                expected: z.ZodOptional<z.ZodString>;
                actual: z.ZodOptional<z.ZodString>;
                detail: z.ZodOptional<z.ZodString>;
            }, "strict", z.ZodTypeAny, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }, {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }>, "many">;
        }, "strict", z.ZodTypeAny, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }, {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        }>;
    }, "strict", z.ZodTypeAny, {
        d1: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d2: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d3: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d4: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d5: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
    }, {
        d1: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d2: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d3: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d4: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d5: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
    }>;
    events: z.ZodArray<z.ZodObject<{
        type: z.ZodEnum<["DEPOSIT", "TEST", "REQUEST", "RELEASE", "RECOVER"]>;
        actor: z.ZodString;
        eventHash: z.ZodString;
        prevEventHash: z.ZodNullable<z.ZodString>;
        txHash: z.ZodNullable<z.ZodString>;
        height: z.ZodNullable<z.ZodNumber>;
        /** Block time of the confirming block (ISO 8601). Null until confirmed. */
        confirmedAt: z.ZodNullable<z.ZodString>;
        explorerUrl: z.ZodNullable<z.ZodEffects<z.ZodString, string, string>>;
        result: z.ZodNullable<z.ZodEnum<["PASS", "FAIL", "APPROVE", "DECLINE"]>>;
        contentDigest: z.ZodNullable<z.ZodString>;
        depositCommitment: z.ZodNullable<z.ZodString>;
        anchorState: z.ZodEnum<["PREPARED", "SIGNED", "BROADCAST", "CONFIRMED", "UNKNOWN", "FAILED"]>;
    }, "strict", z.ZodTypeAny, {
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        actor: string;
        eventHash: string;
        prevEventHash: string | null;
        txHash: string | null;
        height: number | null;
        confirmedAt: string | null;
        explorerUrl: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        anchorState: "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
    }, {
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        actor: string;
        eventHash: string;
        prevEventHash: string | null;
        txHash: string | null;
        height: number | null;
        confirmedAt: string | null;
        explorerUrl: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        anchorState: "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
    }>, "many">;
    limits: z.ZodArray<z.ZodString, "many">;
    baseline: z.ZodOptional<z.ZodObject<{
        label: z.ZodString;
        integrity: z.ZodEnum<["PASS", "FAIL"]>;
        restore: z.ZodEnum<["PASS", "FAIL"]>;
        detail: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        label: string;
        detail: string;
        integrity: "PASS" | "FAIL";
        restore: "PASS" | "FAIL";
    }, {
        label: string;
        detail: string;
        integrity: "PASS" | "FAIL";
        restore: "PASS" | "FAIL";
    }>>;
}, "strict", z.ZodTypeAny, {
    schema: "exeetqi.report.v1";
    generatedAt: string;
    mode: "live" | "fixture";
    verifier: {
        version: string;
        chainChecked: boolean;
        reproduceRun: boolean;
    };
    caseId: string;
    chainId: string;
    roster: {
        role: "vendor" | "trustee" | "customer";
        address: string;
        fingerprint: string;
    }[];
    head: {
        eventHash: string;
        index: number;
    } | null;
    dimensions: {
        d1: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d2: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d3: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d4: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d5: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
    };
    events: {
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        actor: string;
        eventHash: string;
        prevEventHash: string | null;
        txHash: string | null;
        height: number | null;
        confirmedAt: string | null;
        explorerUrl: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        anchorState: "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
    }[];
    limits: string[];
    fixtureLabel?: string | undefined;
    baseline?: {
        label: string;
        detail: string;
        integrity: "PASS" | "FAIL";
        restore: "PASS" | "FAIL";
    } | undefined;
}, {
    schema: "exeetqi.report.v1";
    generatedAt: string;
    mode: "live" | "fixture";
    verifier: {
        version: string;
        chainChecked: boolean;
        reproduceRun: boolean;
    };
    caseId: string;
    chainId: string;
    roster: {
        role: "vendor" | "trustee" | "customer";
        address: string;
        fingerprint: string;
    }[];
    head: {
        eventHash: string;
        index: number;
    } | null;
    dimensions: {
        d1: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d2: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d3: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d4: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d5: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
    };
    events: {
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        actor: string;
        eventHash: string;
        prevEventHash: string | null;
        txHash: string | null;
        height: number | null;
        confirmedAt: string | null;
        explorerUrl: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        anchorState: "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
    }[];
    limits: string[];
    fixtureLabel?: string | undefined;
    baseline?: {
        label: string;
        detail: string;
        integrity: "PASS" | "FAIL";
        restore: "PASS" | "FAIL";
    } | undefined;
}>, {
    schema: "exeetqi.report.v1";
    generatedAt: string;
    mode: "live" | "fixture";
    verifier: {
        version: string;
        chainChecked: boolean;
        reproduceRun: boolean;
    };
    caseId: string;
    chainId: string;
    roster: {
        role: "vendor" | "trustee" | "customer";
        address: string;
        fingerprint: string;
    }[];
    head: {
        eventHash: string;
        index: number;
    } | null;
    dimensions: {
        d1: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d2: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d3: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d4: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d5: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
    };
    events: {
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        actor: string;
        eventHash: string;
        prevEventHash: string | null;
        txHash: string | null;
        height: number | null;
        confirmedAt: string | null;
        explorerUrl: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        anchorState: "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
    }[];
    limits: string[];
    fixtureLabel?: string | undefined;
    baseline?: {
        label: string;
        detail: string;
        integrity: "PASS" | "FAIL";
        restore: "PASS" | "FAIL";
    } | undefined;
}, {
    schema: "exeetqi.report.v1";
    generatedAt: string;
    mode: "live" | "fixture";
    verifier: {
        version: string;
        chainChecked: boolean;
        reproduceRun: boolean;
    };
    caseId: string;
    chainId: string;
    roster: {
        role: "vendor" | "trustee" | "customer";
        address: string;
        fingerprint: string;
    }[];
    head: {
        eventHash: string;
        index: number;
    } | null;
    dimensions: {
        d1: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d2: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d3: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d4: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
        d5: {
            state: string;
            checks: {
                id: string;
                label: string;
                state: "pass" | "fail" | "skipped";
                expected?: string | undefined;
                actual?: string | undefined;
                detail?: string | undefined;
            }[];
        };
    };
    events: {
        type: "DEPOSIT" | "TEST" | "REQUEST" | "RELEASE" | "RECOVER";
        actor: string;
        eventHash: string;
        prevEventHash: string | null;
        txHash: string | null;
        height: number | null;
        confirmedAt: string | null;
        explorerUrl: string | null;
        result: "PASS" | "FAIL" | "APPROVE" | "DECLINE" | null;
        contentDigest: string | null;
        depositCommitment: string | null;
        anchorState: "PREPARED" | "SIGNED" | "BROADCAST" | "CONFIRMED" | "UNKNOWN" | "FAILED";
    }[];
    limits: string[];
    fixtureLabel?: string | undefined;
    baseline?: {
        label: string;
        detail: string;
        integrity: "PASS" | "FAIL";
        restore: "PASS" | "FAIL";
    } | undefined;
}>;
export type Report = z.infer<typeof ReportSchema>;
export type DimKey = keyof Report["dimensions"];
export declare function parseReport(input: unknown): Report;
