/** Errors carry a stable EXQ code and the process exit code the spec assigns (PDF 6.1). */
export declare class ExqError extends Error {
    readonly code: string;
    readonly exit: number;
    constructor(code: string, message: string, exit: number);
}
export declare const EXIT: {
    readonly OK: 0;
    readonly VALIDATION: 2;
    readonly AUTH: 3;
    readonly CRYPTO: 4;
    readonly CHAIN: 5;
    readonly RESTORE: 6;
};
export declare const fail: (code: string, message: string, exit: number) => never;
