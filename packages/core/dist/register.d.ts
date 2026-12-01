import { type RecipientCard } from "@qorechain/qoreseal";
import type { Chain } from "./chain.js";
import type { Account } from "./vault.js";
export interface Registration {
    address: string;
    pqTx: string | null;
    kemTx: string | null;
    pqRegistered: boolean;
    kemRegistered: boolean;
    card: RecipientCard;
}
export declare function register(chain: Chain, acct: Account): Promise<Registration>;
/** SHA-256 fingerprint of an ML-KEM-1024 public key (shown to the vendor / bound into events). */
export declare const kemFingerprint: (pk: Uint8Array) => string;
