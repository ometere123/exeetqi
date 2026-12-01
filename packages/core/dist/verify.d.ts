import type { Chain } from "./chain.js";
import { type Report } from "./contract.js";
import { type Roster } from "./store.js";
export declare const VERIFIER_VERSION = "exeetqi-verifier/0.3.0";
/** The QoreChain explorer's testnet view of a transaction (the default view is mainnet, which cannot find testnet hashes). */
export declare const explorerTxUrl: (hash: string) => string;
export interface VerifyOptions {
    dir: string;
    roster: Roster;
    chain?: Chain;
    reproduceFixtureDir?: string;
    now?: Date;
}
export interface VerifyOutcome {
    report: Report;
    exitCode: number;
}
export declare function verifyDir(o: VerifyOptions): Promise<VerifyOutcome>;
