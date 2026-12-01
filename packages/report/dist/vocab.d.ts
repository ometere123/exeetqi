import type { DimKey } from "@exeetqi/core/contract";
export type Tone = "solid" | "calc" | "fail" | "unv" | "nr";
export declare const TONE_OF: Record<string, Tone>;
export declare const DIMS: {
    k: DimKey;
    n: string;
    name: string;
    proves: string;
    not: string;
}[];
export declare const FIXED_LIMITS: string[];
