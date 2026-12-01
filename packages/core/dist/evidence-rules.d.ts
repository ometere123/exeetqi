import { type Proof } from "./events.js";
export interface Violation {
    code: "EXQ-811";
    message: string;
}
/** Null when the event's evidence is complete and self-consistent. */
export declare function checkEvidence(p: Proof): Violation | null;
/** A RECOVER that does not carry a passed original-service-stopped check cannot back the claim "restored with the original stopped". */
export declare const originalStoppedProven: (p: Proof) => boolean;
export declare const proofLabel: (p: Proof) => string;
