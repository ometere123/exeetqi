import type { Chain } from "./chain.js";
import { type Report } from "./contract.js";
import { type Roster } from "./store.js";
export declare const VERIFIER_VERSION = "exeetqi-verifier/0.1.0";
export declare const EXPLORER_TX = "https://dashboard.qorechain.io/explorer/tx/";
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
