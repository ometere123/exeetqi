import { z } from "zod";

const hex64 = z.string().regex(/^[0-9a-f]{64}$/, "expected 64 lowercase hex characters");
const txHash = z.string().regex(/^[0-9A-Fa-f]{64}$/, "expected 64 hex characters");
const address = z.string().regex(/^qor1[0-9a-z]{6,90}$/, "expected a qor1… address");
const iso = z.string().datetime({ offset: true });

export const CheckSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  state: z.enum(["pass", "fail", "skipped"]),
  expected: z.string().optional(),
  actual: z.string().optional(),
  detail: z.string().optional(),
}).strict().superRefine((c, ctx) => {
  if (c.state === "fail" && (c.expected === undefined || c.actual === undefined)) {
    ctx.addIssue({ code: "custom", message: `failed check "${c.id}" must carry expected and actual` });
  }
});
export type Check = z.infer<typeof CheckSchema>;

const dim = <T extends [string, ...string[]]>(states: T) =>
  z.object({ state: z.enum(states), checks: z.array(CheckSchema) }).strict();

export const EventSchema = z.object({
  type: z.enum(["DEPOSIT", "TEST", "REQUEST", "RELEASE", "RECOVER"]),
  actor: address,
  eventHash: hex64,
  prevEventHash: hex64.nullable(),
  txHash: txHash.nullable(),
  height: z.number().int().nonnegative().nullable(),
  explorerUrl: z.string().url().nullable(),
  result: z.enum(["PASS", "FAIL", "APPROVE", "DECLINE"]).nullable(),
  contentDigest: hex64.nullable(),
  depositCommitment: hex64.nullable(),
  anchorState: z.enum(["PREPARED", "SIGNED", "BROADCAST", "CONFIRMED", "UNKNOWN", "FAILED"]),
}).strict();
export type ReportEvent = z.infer<typeof EventSchema>;

export const ReportSchema = z.object({
  schema: z.literal("exeetqi.report.v1"),
  generatedAt: iso,
  mode: z.enum(["live", "fixture"]),
  fixtureLabel: z.string().optional(),
  verifier: z.object({ version: z.string().min(1), chainChecked: z.boolean(), reproduceRun: z.boolean() }).strict(),
  caseId: z.string().min(1),
  chainId: z.string().min(1),
  roster: z.array(z.object({
    role: z.enum(["vendor", "trustee", "customer"]),
    address,
    fingerprint: z.string().regex(/^[0-9a-f]{8,64}$/),
  }).strict()),
  head: z.object({ index: z.number().int().nonnegative(), eventHash: hex64 }).strict().nullable(),
  dimensions: z.object({
    d1: dim(["VALID", "FAIL"]),
    d2: dim(["VERIFIED", "UNVERIFIED", "FAIL"]),
    d3: dim(["VERIFIED", "UNVERIFIED", "FAIL"]),
    d4: dim(["ATTESTED", "NOT RUN", "FAIL"]),
    d5: dim(["REPRODUCED", "NOT RUN", "FAIL"]),
  }).strict(),
  events: z.array(EventSchema),
  limits: z.array(z.string()),
  baseline: z.object({
    label: z.string(),
    integrity: z.enum(["PASS", "FAIL"]),
    restore: z.enum(["PASS", "FAIL"]),
    detail: z.string(),
  }).strict().optional(),
}).strict().superRefine((r, ctx) => {
  const bad = (message: string) => ctx.addIssue({ code: "custom", message });
  // Never allow the page to show more than the verifier says it computed.
  if (!r.verifier.chainChecked) {
    for (const k of ["d2", "d3"] as const)
      if (r.dimensions[k].state === "VERIFIED") bad(`${k} is VERIFIED but verifier.chainChecked is false`);
  }
  if (!r.verifier.reproduceRun && r.dimensions.d5.state !== "NOT RUN")
    bad(`d5 must be NOT RUN when verifier.reproduceRun is false`);
  if (r.mode === "fixture" && !r.fixtureLabel) bad("fixture reports need fixtureLabel");
  if (r.head === null && r.events.length > 0) bad("head is null but events exist");
  if (r.head !== null && r.events.length === 0) bad("head set but no events");
  if (r.head && r.events.length && r.events[r.events.length - 1]!.eventHash !== r.head.eventHash)
    bad("head.eventHash must equal the last listed event's eventHash");
  if (r.head && r.head.index !== r.events.length - 1) bad("head.index must be events.length - 1");
});
export type Report = z.infer<typeof ReportSchema>;
export type DimKey = keyof Report["dimensions"];

export function parseReport(input: unknown): Report {
  const res = ReportSchema.safeParse(input);
  if (!res.success) {
    const lines = res.error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new Error(`Invalid exeetqi.report.v1 input:\n${lines.join("\n")}`);
  }
  return res.data;
}
