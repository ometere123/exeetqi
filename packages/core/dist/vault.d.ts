export type Role = "vendor" | "trustee" | "customer";
export declare const ROLE_FLAG: Record<string, Role>;
interface Secret {
    mnemonic: string;
    kemIndex: number;
}
export declare function defaultHome(): string;
export declare class Profile {
    readonly home: string;
    readonly role: Role;
    readonly dir: string;
    constructor(home: string, role: Role);
    get keystorePath(): string;
    get journalDir(): string;
    get casesDir(): string;
    get preparedDir(): string;
    exists(): boolean;
    /** Create a fresh profile. Returns the mnemonic exactly once so the caller can show it behind a confirmation. */
    create(passphrase: string): {
        address: string;
        mnemonic: string;
    };
    private write;
    /** Public address without the passphrase. */
    address(): string;
    unlock(passphrase: string): Account;
}
export declare function accountFromSecret(secret: Secret): {
    address: string;
    classical: import("@qorechain/qoresign").ClassicalKey;
    pq: import("@qorechain/qoresign").PqKeyPair;
    kemIndex: number;
    sealKeys: (i?: number) => import("@qorechain/qoreseal").SealKeyPair;
    /** Fingerprint of the ML-DSA-87 public key (what the roster pins). */
    pqFingerprint: string;
};
export type Account = ReturnType<typeof accountFromSecret>;
export declare const fingerprintOf: (publicKey: Uint8Array) => string;
export {};
