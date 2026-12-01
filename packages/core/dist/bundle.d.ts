import { z } from "zod";
export declare const BUNDLE_SCHEMA = "exeetqi.bundle.v1";
export declare const MAX_FILES = 200;
export declare const MAX_BUNDLE_BYTES: number;
export declare const BundleSchema: z.ZodObject<{
    schema: z.ZodLiteral<"exeetqi.bundle.v1">;
    manifest: z.ZodObject<{
        fixtureId: z.ZodString;
        files: z.ZodArray<z.ZodObject<{
            path: z.ZodString;
            size: z.ZodNumber;
            sha256: z.ZodString;
        }, "strict", z.ZodTypeAny, {
            sha256: string;
            path: string;
            size: number;
        }, {
            sha256: string;
            path: string;
            size: number;
        }>, "many">;
    }, "strict", z.ZodTypeAny, {
        fixtureId: string;
        files: {
            sha256: string;
            path: string;
            size: number;
        }[];
    }, {
        fixtureId: string;
        files: {
            sha256: string;
            path: string;
            size: number;
        }[];
    }>;
    files: z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        base64: z.ZodString;
    }, "strict", z.ZodTypeAny, {
        base64: string;
        path: string;
    }, {
        base64: string;
        path: string;
    }>, "many">;
}, "strict", z.ZodTypeAny, {
    schema: "exeetqi.bundle.v1";
    files: {
        base64: string;
        path: string;
    }[];
    manifest: {
        fixtureId: string;
        files: {
            sha256: string;
            path: string;
            size: number;
        }[];
    };
}, {
    schema: "exeetqi.bundle.v1";
    files: {
        base64: string;
        path: string;
    }[];
    manifest: {
        fixtureId: string;
        files: {
            sha256: string;
            path: string;
            size: number;
        }[];
    };
}>;
export type Bundle = z.infer<typeof BundleSchema>;
export declare function validateRelPath(p: string): void;
/** Read a directory into a canonical bundle. Regular files only; symlinks, bad paths, duplicates and size overflow are refused. */
export declare function bundleFromDir(dir: string, fixtureId: string): {
    bundle: Bundle;
    bytes: Uint8Array;
    contentDigest: string;
};
export declare function bundleFromFiles(files: {
    path: string;
    data: Uint8Array;
}[], fixtureId: string): {
    bundle: {
        schema: "exeetqi.bundle.v1";
        files: {
            base64: string;
            path: string;
        }[];
        manifest: {
            fixtureId: string;
            files: {
                sha256: string;
                path: string;
                size: number;
            }[];
        };
    };
    bytes: Uint8Array<ArrayBufferLike>;
    contentDigest: string;
};
/** Parse + fully validate a bundle (schema, paths, sizes, per-file hashes). Throws on any inconsistency. */
export declare function parseBundle(bytes: Uint8Array): {
    bundle: Bundle;
    files: {
        path: string;
        data: Uint8Array;
    }[];
    contentDigest: string;
};
