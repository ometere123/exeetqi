export declare const START_TIMEOUT_MS = 20000;
export declare const TOTAL_TIMEOUT_MS = 60000;
export interface RunCheck {
    id: string;
    passed: boolean;
    detail?: string;
}
export interface RunResult {
    passed: boolean;
    checks: RunCheck[];
    ms: number;
}
/** Digest of the pinned test specification (what a TEST event must name). */
export declare const TEST_SPEC: {
    readonly id: "meridian-billing-test-v1";
    readonly fixtureId: "meridian-billing-v1";
    readonly files: readonly {
        path: string;
        size: number;
        sha256: string;
    }[];
    readonly checks: readonly [{
        readonly id: "health";
        readonly request: "GET /health";
        readonly expect: {
            readonly status: 200;
            readonly body: {
                readonly status: "ok";
            };
        };
    }, {
        readonly id: "invoice-INV-001";
        readonly request: "GET /invoices/INV-001";
        readonly expect: {
            readonly status: 200;
            readonly body: {
                readonly id: "INV-001";
                readonly totalMinor: 8500;
                readonly currency: "USD";
            };
        };
    }, {
        readonly id: "unknown-invoice-404";
        readonly request: "GET /invoices/INV-404";
        readonly expect: {
            readonly status: 404;
        };
    }];
};
/** The complete check vector a trustee TEST event must carry. A PASS must contain every id with passed=true. */
export declare const REQUIRED_TEST_CHECKS: readonly ["envelope-hash", "decrypt", "bundle-valid", "content-digest", "deposit-commitment", "pinned-fixture", "health", "invoice-INV-001", "unknown-invoice-404"];
/** The check vector a customer RECOVER PASS must carry. `original-service-stopped` is reported separately (see evidence-rules). */
export declare const REQUIRED_RECOVER_CHECKS: readonly ["decrypt", "content-digest", "deposit-commitment", "pinned-fixture", "restored-files", "health", "invoice-INV-001", "unknown-invoice-404"];
export declare const ORIGINAL_STOPPED_CHECK = "original-service-stopped";
export declare const testSpecDigest: () => string;
/** Is this exact file set the pinned fixture? */
export declare function isPinnedFileSet(files: {
    path: string;
    data: Uint8Array;
}[]): boolean;
/** Write the files to a fresh temp dir, run the pinned app, perform the pinned checks, stop, delete. */
export declare function runPinnedFixture(files: {
    path: string;
    data: Uint8Array;
}[]): Promise<RunResult>;
