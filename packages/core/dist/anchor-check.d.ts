import type { Chain, TxInfo } from "./chain.js";
import { type Proof } from "./events.js";
import type { Check } from "./contract.js";
export declare function anchorProblems(tx: TxInfo | null, p: Proof, label: string, idPrefix: string): Check[];
export declare function verifyAnchorOnChain(chain: Chain, p: Proof): Promise<{
    ok: boolean;
    problems: Check[];
    tx: TxInfo | null;
}>;
