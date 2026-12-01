/** Errors carry a stable EXQ code and the process exit code the spec assigns (PDF 6.1). */
export class ExqError extends Error {
    code;
    exit;
    constructor(code, message, exit) {
        super(`${code}: ${message}`);
        this.code = code;
        this.exit = exit;
        this.name = "ExqError";
    }
}
export const EXIT = { OK: 0, VALIDATION: 2, AUTH: 3, CRYPTO: 4, CHAIN: 5, RESTORE: 6 };
export const fail = (code, message, exit) => { throw new ExqError(code, message, exit); };
