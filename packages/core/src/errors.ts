/** Errors carry a stable EXQ code and the process exit code the spec assigns (PDF 6.1). */
export class ExqError extends Error {
  constructor(public readonly code: string, message: string, public readonly exit: number) {
    super(`${code}: ${message}`);
    this.name = "ExqError";
  }
}
export const EXIT = { OK: 0, VALIDATION: 2, AUTH: 3, CRYPTO: 4, CHAIN: 5, RESTORE: 6 } as const;
export const fail = (code: string, message: string, exit: number): never => { throw new ExqError(code, message, exit); };
