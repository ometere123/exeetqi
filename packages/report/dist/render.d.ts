import { type Report } from "@exeetqi/core/contract";
export interface RenderOptions {
    release?: boolean;
}
export declare function renderBody(r: Report): string;
export declare function renderProofHtml(input: unknown, opts?: RenderOptions): string;
