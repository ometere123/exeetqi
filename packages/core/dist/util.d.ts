export declare const sha256: (...parts: (Uint8Array | string)[]) => Uint8Array;
export declare const sha256Hex: (...parts: (Uint8Array | string)[]) => string;
export declare const toHex: (b: Uint8Array) => string;
export declare const fromHex: (s: string) => Uint8Array<ArrayBuffer>;
export declare const b64: (b: Uint8Array) => string;
export declare const unb64: (s: string) => Uint8Array<ArrayBuffer>;
export declare const utf8: (s: string) => Uint8Array<ArrayBuffer>;
export declare const randomHex: (n: number) => string;
export declare const uuid: () => `${string}-${string}-${string}-${string}-${string}`;
/** RFC 8785 JSON Canonicalization Scheme (reviewed package, no custom canonicalization). */
export declare function jcs(value: unknown): Uint8Array;
export declare const jcsString: (value: unknown) => string;
/** Write via temp file + fsync + atomic rename. Secrets use mode 0600. */
export declare function atomicWrite(path: string, data: string | Uint8Array, mode?: number): void;
export declare const ensureDir: (p: string) => void;
export declare const sleep: (ms: number) => Promise<unknown>;
