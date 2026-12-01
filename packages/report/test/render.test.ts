import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { cases } from "./cases.js";
import { createHash } from "node:crypto";
import { renderProofHtml } from "../src/render.js";
import { parseReport } from "@exeetqi/core/contract";

const fx = (n: string): any => (cases() as any)[n];
const names = Object.keys(cases());

describe("in-memory test inputs", () => {
  it.each(names)("%s validates and renders self-contained", (n) => {
    const html = renderProofHtml(fx(n));
    expect(html).toContain("Development fixture");
    expect(html).not.toMatch(/<script[^>]+src=/i);
    expect(html).not.toMatch(/<link[^>]+href=/i);
    expect(html).not.toMatch(/url\(\s*["']?https?:/i);
    expect(html).not.toMatch(/<img/i);
    expect(html).not.toMatch(/claude|anthropic/i);
  });
  it("always shows the five limits and five dimensions, no single badge", () => {
    const html = renderProofHtml(fx("all-pass"));
    for (const t of ["decrypt the package before release", "Metadata is public", "Synthetic fixture only", "does not prove that no other events exist", "not to legal identities"]) expect(html).toContain(t);
    for (const d of ["dim-d1", "dim-d2", "dim-d3", "dim-d4", "dim-d5"]) expect(html).toContain(`id="${d}"`);
  });
});

describe("truthfulness", () => {
  it("refuses fixtures in release builds", () => {
    expect(() => renderProofHtml(fx("all-pass"), { release: true })).toThrow(/release/);
  });
  it("offline chain data reads UNVERIFIED, never VERIFIED or FAIL", () => {
    const r = fx("chain-unreachable");
    expect(r.dimensions.d2.state).toBe("UNVERIFIED");
    const html = renderProofHtml(r);
    expect(html).toContain("UNVERIFIED");
    expect(html).not.toMatch(/>VERIFIED</);
  });
  it("rejects VERIFIED when the verifier did not check the chain", () => {
    const r = fx("chain-unreachable"); r.dimensions.d2.state = "VERIFIED";
    expect(() => parseReport(r)).toThrow(/chainChecked/);
  });
  it("rejects REPRODUCED when reproduction was not run", () => {
    const r = fx("chain-unreachable"); r.dimensions.d5.state = "REPRODUCED";
    expect(() => parseReport(r)).toThrow(/reproduceRun/);
  });
  it("pending/unknown events are never shown as confirmed success", () => {
    const html = renderProofHtml(fx("pending"));
    expect(html).toContain("not confirmed");
    expect(html).toContain("Anchor unknown");
    expect(html).toContain("not shown as success");
  });
  it("failed checks show expected versus actual and open by default", () => {
    const html = renderProofHtml(fx("tampered"));
    expect(html).toMatch(/<details class="chk" open>/);
    expect(html).toContain("<dt>Expected</dt>");
    expect(html).toContain("<dt>Actual</dt>");
  });
  it("empty case says so", () => {
    expect(renderProofHtml(fx("empty"))).toContain("No events found in this folder.");
  });
  it("fails loudly on schema mismatch, no silent defaults", () => {
    expect(() => parseReport({ schema: "exeetqi.report.v1" })).toThrow(/Invalid exeetqi.report.v1/);
    const r = fx("all-pass"); r.extra = 1;
    expect(() => parseReport(r)).toThrow();
    const f = fx("all-pass"); delete f.fixtureLabel;
    expect(() => parseReport(f)).toThrow(/fixtureLabel/);
  });
  it("escapes hostile strings", () => {
    const r = fx("tampered"); r.dimensions.d1.checks[1].detail = "<img src=x onerror=alert(1)>";
    const html = renderProofHtml(r);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x");
  });
  it("renders full hashes in the DOM for selection", () => {
    const r = fx("all-pass");
    expect(renderProofHtml(r)).toContain(`<code class="hf" aria-label="event 1 hash (full)">${r.events[1].eventHash}</code>`);
  });
});

describe("contract: contradictions and unsafe input are rejected", () => {
  const expectBad = (mut: (r: any) => void, re: RegExp) => { const r = fx("all-pass"); mut(r); expect(() => parseReport(r)).toThrow(re); };
  it("positive verdict with a failed check", () => expectBad((r) => { r.dimensions.d1.checks[0] = { id: "x", label: "x", state: "fail", expected: "a", actual: "b" }; }, /d1 is VALID but 1 check/));
  it("FAIL without a failing check", () => expectBad((r) => { r.dimensions.d4.state = "FAIL"; }, /d4 is FAIL but no check failed/));
  it("positive verdict with no checks (missing evidence)", () => expectBad((r) => { r.dimensions.d3.checks = []; }, /missing evidence/));
  it("VERIFIED anchoring while an event is unconfirmed", () => expectBad((r) => { const e = r.events[2]; e.anchorState = "SIGNED"; e.height = null; e.confirmedAt = null; }, /d3 is VERIFIED but events\[2\] is SIGNED/));
  it("CONFIRMED without block time", () => expectBad((r) => { r.events[0].confirmedAt = null; }, /CONFIRMED needs/));
  it("broken chain link while d1 is VALID", () => expectBad((r) => { r.events[1].prevEventHash = "0".repeat(64); }, /does not link/));
  it("actor outside the pinned roster while d2 VERIFIED", () => expectBad((r) => { r.roster.pop(); }, /not in the pinned roster/));
  it("ATTESTED without a TEST PASS", () => expectBad((r) => { r.events[1].result = "FAIL"; }, /d4 is ATTESTED but no TEST/));
  it("wrong result for event type", () => expectBad((r) => { r.events[0].result = "PASS"; }, /not valid for DEPOSIT/));
  it.each(["http://explore.qore.network/tx/AA", "https://evil.example/tx/AA", "javascript:alert(1)", "https://explore.qore.network@evil.example/x", "https://explore.qore.network:8443/tx/" + "A".repeat(64), "https://explore.qore.network/other/" + "A".repeat(64), "https://dashboard.qorechain.io/explorer/tx/" + "A".repeat(64)])("unsafe explorer url %s", (u) =>
    expectBad((r) => { r.events[0].explorerUrl = u; }, /explorer/));
  it("shows the confirmed block time", () => expect(renderProofHtml(fx("all-pass"))).toContain("2026-12-01T10:00:00Z"));
});

describe("build hygiene", () => {
  it("assets.generated.ts is current", () => {
    const g = readFileSync(new URL("../src/assets.generated.ts", import.meta.url), "utf8");
    expect(g).toContain(JSON.stringify(readFileSync(new URL("../src/style.css", import.meta.url), "utf8")));
    expect(g).toContain(JSON.stringify(readFileSync(new URL("../src/client.js", import.meta.url), "utf8")));
  });
  it("is deterministic", () => {
    const h = (s: string) => createHash("sha256").update(s).digest("hex");
    expect(h(renderProofHtml(fx("all-pass")))).toBe(h(renderProofHtml(fx("all-pass"))));
  });
});
