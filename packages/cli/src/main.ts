#!/usr/bin/env node
import { Command } from "commander";
import { createInterface } from "node:readline";
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  DEFAULT_CHAIN_ID, DEFAULT_REST, MAX_BUNDLE_BYTES, MAX_CUSTODY_ENVELOPE_BYTES, openCustody, parseBundle, sealCustody, EXIT, ExqError, Journal, Profile, RestChain, ROLE_FLAG, caseStatus, caseStore, bundleFromDir, defaultHome, deposit, exportCase, importFrom, loadRoster, prepare, publishCard,
  recover, register, release, request, resumeOp, trusteeTest, verifyDir, eventHash, describeOps, fingerprintOf, type Ctx, type Role,
} from "@exeetqi/core";
import { renderProofHtml } from "@exeetqi/report";

const program = new Command();
program.name("exeetqi").description("Post-quantum software-continuity assurance: deposit, independently test, release, recover, verify.")
  .option("--home <dir>", "profile directory (default ~/.config/exeetqi, or EXQ_HOME)")
  .option("--vault <dir>", "exchange folder holding ciphertext, events and cards (or EXQ_EXCHANGE)")
  .option("--json", "machine-readable output on stdout; diagnostics go to stderr")
  .option("--yes", "answer confirmations with yes (default is No; no unattended release)")
  .option("--passphrase-file <file>", "read the keystore passphrase from a file (or EXQ_PASSPHRASE)")
  .option("--role <S|T|C>", "which profile to act as");

const g = () => program.opts<{ home?: string; vault?: string; json?: boolean; yes?: boolean; passphraseFile?: string; role?: string }>();
const out = (human: string, data: unknown) => { if (g().json) process.stdout.write(JSON.stringify(data, null, 2) + "\n"); else process.stdout.write(human + "\n"); };
const err = (s: string) => process.stderr.write(s + "\n");

async function ask(prompt: string, hidden = false): Promise<string> {
  if (!process.stdin.isTTY) throw new ExqError("EXQ-107", `${prompt.trim()} (no TTY: pass --passphrase-file / EXQ_PASSPHRASE)`, EXIT.VALIDATION);
  const rl = createInterface({ input: process.stdin, output: process.stderr, terminal: true });
  return new Promise((res) => { if (hidden) (rl as any)._writeToOutput = (s: string) => { if (s.includes(prompt)) process.stderr.write(s); }; rl.question(prompt, (a) => { rl.close(); if (hidden) process.stderr.write("\n"); res(a); }); });
}
async function passphrase(confirm = false): Promise<string> {
  const o = g();
  if (o.passphraseFile) return readFileSync(o.passphraseFile, "utf8").trim();
  if (process.env.EXQ_PASSPHRASE) return process.env.EXQ_PASSPHRASE;
  const p = await ask("Keystore passphrase: ", true);
  if (confirm && (await ask("Repeat passphrase: ", true)) !== p) throw new ExqError("EXQ-102", "passphrases differ", EXIT.VALIDATION);
  return p;
}
function role(opt?: string): Role {
  const r = ROLE_FLAG[opt ?? g().role ?? ""];
  if (!r) throw new ExqError("EXQ-100", "choose a profile with --role S|T|C (vendor, trustee, customer)", EXIT.VALIDATION);
  return r;
}
const exchangeDir = () => { const d = g().vault ?? process.env.EXQ_EXCHANGE; return d ? resolve(d) : undefined; };
const rosterFile = (o?: string) => resolve(o ?? process.env.EXQ_ROSTER ?? "config/demo-roster.json");
async function ctx(r?: Role, withRoster = true): Promise<Ctx> {
  const profile = new Profile(resolve(g().home ?? defaultHome()), role(r));
  const acct = profile.unlock(await passphrase());
  return { profile, acct, chain: new RestChain(), exchange: exchangeDir(), roster: withRoster && existsSync(rosterFile()) ? loadRoster(rosterFile()) : undefined };
}
const sh = (h: string | null | undefined) => (h ? `${h.slice(0, 10)}…${h.slice(-6)}` : "-");
const proofLine = (p: { event: any; anchor?: any }) => `${p.event.type}${p.event.result ? " " + p.event.result : ""} event ${sh(eventHash(p.event))} tx ${sh(p.anchor?.txHash)} height ${p.anchor?.height ?? "-"}`;

program.command("init").description("create an isolated profile (keys never leave this machine)").action(async () => {
  const r = role(); const p = new Profile(resolve(g().home ?? defaultHome()), r);
  const made = p.create(await passphrase(true));
  out(`${r} profile created\naddress: ${made.address}\nkeystore: ${p.keystorePath} (mode 0600, encrypted)\nFund this address from the testnet faucet, then run: exeetqi register --role ${r[0]!.toUpperCase()}`, { role: r, address: made.address, keystore: p.keystorePath });
});
program.command("whoami").description("show this profile's address and pinned fingerprint").action(async () => {
  const r = role(); const p = new Profile(resolve(g().home ?? defaultHome()), r); const a = p.unlock(await passphrase());
  out(`${r}\naddress: ${a.address}\nML-DSA-87 fingerprint: ${a.pqFingerprint}`, { role: r, address: a.address, fingerprint: a.pqFingerprint });
});
program.command("register").description("register ML-DSA-87 then ML-KEM-1024 keys on chain; publish the signed recipient card").action(async () => {
  const c = await ctx(undefined, false); const reg = await register(c.chain, c.acct);
  publishCard(c, reg.card);
  out(`registered: ML-DSA-87 ${reg.pqRegistered ? "yes" : "NO"} (tx ${reg.pqTx ?? "already registered"}), ML-KEM-1024 ${reg.kemRegistered ? "yes" : "NO"} (tx ${reg.kemTx ?? "already registered"})`, reg);
  if (!reg.pqRegistered || !reg.kemRegistered) throw new ExqError("EXQ-102", "registration did not complete", EXIT.CHAIN);
});
program.command("pack").description("prepare user-supplied files for local custody without executing them")
  .requiredOption("--input <dir>", "directory containing recovery materials")
  .requiredOption("--out <file>", "new local file for the plaintext recovery package")
  .action((o: { input: string; out: string }) => {
    const { bundle, bytes, contentDigest } = bundleFromDir(resolve(o.input), "custody-only-v1");
    if (!bundle.files.length) throw new ExqError("EXQ-201", "choose a directory containing recovery files", EXIT.VALIDATION);
    const destination = resolve(o.out);
    writeFileSync(destination, bytes, { flag: "wx", mode: 0o600 });
    out(`Packaged ${bundle.files.length} files with digest ${contentDigest}. Restoration has not been tested.`,
      { path: destination, contentDigest, files: bundle.files.length, restoration: "not-tested" });
  });
function readBoundedFile(path: string, limit: number): Uint8Array {
  const fd = openSync(path, "r");
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.size > limit) {
      throw new ExqError("EXQ-201", "choose a regular file within the package size limit", EXIT.VALIDATION);
    }
    const bytes = Buffer.alloc(info.size + 1);
    let size = 0;
    while (size < bytes.length) {
      const count = readSync(fd, bytes, size, bytes.length - size, null);
      if (count === 0) break;
      size += count;
    }
    if (size !== info.size) throw new ExqError("EXQ-201", "input file changed while reading", EXIT.VALIDATION);
    return bytes.subarray(0, size);
  } finally {
    closeSync(fd);
  }
}

program.command("seal-package").description("encrypt a custody package for one registered Diana recipient")
  .requiredOption("--bundle <file>").requiredOption("--recipient <address>").requiredOption("--out <file>")
  .action(async (o: { bundle: string; recipient: string; out: string }) => {
    const result = await sealCustody(
      { chain: new RestChain(DEFAULT_REST, DEFAULT_CHAIN_ID), exchange: exchangeDir() },
      readBoundedFile(o.bundle, MAX_BUNDLE_BYTES),
      o.recipient,
    );
    const destination = resolve(o.out);
    writeFileSync(destination, result.envelope, { flag: "wx", mode: 0o600 });
    const { contentDigest, kemFp, pqFp } = result;
    out(`Encrypted for ${o.recipient} and saved to ${destination}. Restoration has not been tested.`,
      { path: destination, recipient: o.recipient, contentDigest, kemFingerprint: kemFp, pqFingerprint: pqFp });
  });

program.command("open-package").description("decrypt and validate a custody package without running its contents")
  .requiredOption("--envelope <file>").requiredOption("--out <file>")
  .action(async (o: { envelope: string; out: string }) => {
    const profile = new Profile(resolve(g().home ?? defaultHome()), role());
    const payload = readBoundedFile(o.envelope, MAX_CUSTODY_ENVELOPE_BYTES);
    const result = openCustody({ acct: profile.unlock(await passphrase()) }, payload);
    const destination = resolve(o.out);
    writeFileSync(destination, result.bytes, { flag: "wx", mode: 0o600 });
    out(`Package integrity validated. Plaintext saved to ${destination}. Restoration has not been tested.`,
      { path: destination, contentDigest: result.contentDigest, restoration: "not-tested" });
  });
program.command("unpack").description("validate and extract the recovery files to a new local directory")
  .requiredOption("--bundle <file>").requiredOption("--out <dir>")
  .action((o: { bundle: string; out: string }) => {
    const { bundle, files, contentDigest } = parseBundle(readBoundedFile(o.bundle, MAX_BUNDLE_BYTES));
    if (bundle.manifest.fixtureId !== "custody-only-v1" || !files.length) {
      throw new ExqError("EXQ-201", "expected a nonempty custody package", EXIT.VALIDATION);
    }
    const destination = resolve(o.out);
    mkdirSync(destination, { mode: 0o700 });
    for (const file of files) {
      const path = join(destination, ...file.path.split("/"));
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      writeFileSync(path, file.data, { flag: "wx", mode: 0o600 });
    }
    out(`Extracted ${files.length} validated files to ${destination}. Restoration has not been tested.`,
      { path: destination, contentDigest, files: files.length, restoration: "not-tested" });
  });
program.command("prepare").description("build the canonical bundle from the pinned fixture and run the local smoke test").requiredOption("--fixture <dir>").option("--baseline", "comparison case: the pinned fixture with a required file removed (the trustee rejects it before execution)").action(async (o: any) => {
  const c = await ctx("vendor"); const r = await prepare(c, resolve(o.fixture), { baseline: !!o.baseline });
  out(`bundle ${r.bytes} bytes\ncontentDigest ${r.contentDigest}\n${r.smoke.passed ? `smoke test passed in ${r.smoke.ms} ms` : "BASELINE: the pinned fixture with a required file removed (no smoke test possible)"}\nbundle: ${r.bundlePath}`, r);
});
program.command("deposit").description("seal to the registered trustee and anchor a DEPOSIT event").requiredOption("--bundle <file>").requiredOption("--case <id>").requiredOption("--trustee <addr>").option("--baseline", "deposit a baseline bundle (the trustee validation must reject it)").action(async (o: any) => {
  const c = await ctx("vendor");
  const r = await deposit(c, { bundlePath: resolve(o.bundle), caseId: o.case, trustee: o.trustee, confirmed: g().yes === true, baseline: !!o.baseline, confirm: async (i) => {
    err(`trustee ${i.address}\n  ML-KEM-1024 key fingerprint ${i.kemFingerprint}\n  ML-DSA-87 key fingerprint  ${i.pqFingerprint}`);
    return (await ask("Seal the package to this trustee? [y/N] ")).trim().toLowerCase() === "y";
  } });
  out(`${r.duplicate ? "existing receipt: " : ""}${proofLine(r.proof)}`, { duplicate: r.duplicate, event: r.proof.event, anchor: r.proof.anchor });
});
program.command("test").description("trustee: open, recompute digests, run the pinned fixture, anchor PASS or FAIL").requiredOption("--case <id>").option("--deposit <id>").action(async (o: any) => {
  const c = await ctx("trustee"); const r = await trusteeTest(c, o.case, o.deposit);
  out(`${r.duplicate ? "existing receipt: " : ""}${proofLine(r.proof)}`, { duplicate: r.duplicate, event: r.proof.event, anchor: r.proof.anchor });
});
program.command("request").description("customer: request recovery against the latest PASS").requiredOption("--case <id>").requiredOption("--reason <text>").option("--deposit <id>").action(async (o: any) => {
  const c = await ctx("customer"); const r = await request(c, o.case, o.reason, o.deposit);
  out(`${r.duplicate ? "existing receipt: " : ""}${proofLine(r.proof)}`, { duplicate: r.duplicate, event: r.proof.event, anchor: r.proof.anchor });
});
program.command("release").description("trustee: approve or decline a request").requiredOption("--case <id>").requiredOption("--decision <approve|decline>").option("--request <id>").action(async (o: any) => {
  if (!["approve", "decline"].includes(o.decision)) throw new ExqError("EXQ-600", "decision must be approve or decline", EXIT.VALIDATION);
  if (!g().yes) throw new ExqError("EXQ-406", "release is never unattended: re-run with --yes after reviewing the request", EXIT.AUTH);
  const c = await ctx("trustee"); const r = await release(c, o.case, o.decision, o.request);
  out(`${r.duplicate ? "existing receipt: " : ""}${proofLine(r.proof)}`, { duplicate: r.duplicate, event: r.proof.event, anchor: r.proof.anchor });
});
program.command("recover").description("customer: open the released envelope, restore, run the pinned checks, anchor RECOVER").requiredOption("--case <id>").requiredOption("--out <dir>").option("--release <id>").option("--original-url <url>", "base URL of the original service; it must be stopped (required)").option("--no-original-check", "skip the original-service check; the RECOVER event then does NOT claim the original was stopped").action(async (o: any) => {
  const c = await ctx("customer"); const r = await recover(c, o.case, resolve(o.out), { releaseRef: o.release, originalUrl: o.originalUrl, skipOriginalCheck: o.originalCheck === false });
  out(`${proofLine(r.proof)}\nrestored to ${resolve(o.out)}`, { event: r.proof.event, anchor: r.proof.anchor });
});
program.command("export").description("copy a case's confirmed events and envelopes to the exchange folder").requiredOption("--case <id>").action(async (o: any) => {
  const c = await ctx(undefined, false); const d = exchangeDir(); if (!d) throw new ExqError("EXQ-800", "set --vault DIR (exchange folder)", EXIT.VALIDATION);
  const w = exportCase(caseStore(c, o.case), o.case, d); out(`exported ${w.length} files to ${join(d, o.case)}`, { files: w });
});
program.command("import").description("validate (schema, hashes, chain linkage, roster, signature) and check every anchor on chain, then import events/envelopes").argument("<path>").requiredOption("--case <id>").option("--no-chain-check", "import WITHOUT checking anchors on chain; such events cannot authorize test/request/release/recover").action(async (p: string, o: any) => {
  const c = await ctx(); if (!c.roster) throw new ExqError("EXQ-806", `a pinned roster is required (--roster / EXQ_ROSTER / config/demo-roster.json)`, EXIT.VALIDATION);
  if (o.chainCheck === false) err("warning: anchors are NOT being checked on chain; imported events cannot authorize any operation.");
  const added = await importFrom(caseStore(c, o.case), resolve(p), c.roster, o.chainCheck === false ? { allowUnverified: true } : { chain: c.chain }); out(`imported ${added.length} event(s)`, { imported: added });
});
program.command("status").description("FRESH / STALE / PENDING for a case; lists unresolved operations").requiredOption("--case <id>").option("--days <n>", "freshness window", "30").action(async (o: any) => {
  const c = await ctx(undefined, false); const s = caseStatus(c, o.case, Number(o.days));
  out(`case ${s.caseId}: ${s.packageState}\nfreshness: ${s.freshness} (latest PASS ${s.latestPassAt ?? "none"}, window ${s.freshDays} days)\npending operations: ${s.pendingOps.length ? s.pendingOps.map((x) => `${x.type} ${x.state} ${x.opId}`).join("; ") : "none"}`, s);
});
program.command("resume").description("reconcile an unresolved operation by its stored transaction hash (never signs a second time)").option("--op <id>").action(async (o: any) => {
  const c = await ctx(undefined, false); const j = new Journal(c.profile.journalDir);
  const ops = o.op ? [o.op] : j.unresolved().map((x) => x.opId);
  if (!ops.length) { out("nothing to resume", { ops: describeOps(j) }); return; }
  const res = []; for (const id of ops) res.push({ opId: id, ...(await resumeOp(c, id)) });
  out(res.map((r) => `${r.opId}: ${r.state}${r.txHash ? " tx " + r.txHash : ""}`).join("\n"), res);
  if (res.some((r) => r.state !== "CONFIRMED")) process.exitCode = EXIT.CHAIN;
});

async function runVerify(dir: string, o: { chain?: boolean; reproduce?: boolean; roster?: string; fixture?: string }) {
  const roster = loadRoster(rosterFile(o.roster));
  const fixture = o.reproduce ? resolve(o.fixture ?? process.env.EXQ_FIXTURE ?? "fixtures/meridian") : undefined;
  return verifyDir({ dir: resolve(dir), roster, chain: o.chain ? new RestChain() : undefined, reproduceFixtureDir: fixture });
}
const printSummary = (r: Awaited<ReturnType<typeof runVerify>>) => {
  const d = r.report.dimensions;
  return `case ${r.report.caseId} @ ${r.report.chainId} (${r.report.events.length} events)\n  D1 math valid           ${d.d1.state}\n  D2 registered identity  ${d.d2.state}\n  D3 chain anchoring      ${d.d3.state}\n  D4 trustee attestation  ${d.d4.state}\n  D5 independent repro    ${d.d5.state}`;
};
program.command("verify").description("five-dimension verification of a published case folder (no keys needed)").argument("<dir>").option("--chain", "query the chain (D2, D3)").option("--reproduce", "re-run the public fixture (D5)").option("--roster <file>").option("--fixture <dir>").action(async (dir: string, o: any) => {
  const r = await runVerify(dir, o); out(printSummary(r), r.report); if (r.exitCode) process.exitCode = r.exitCode;
});
program.command("report").description("verification result as proof.html or JSON").argument("<dir>").option("--html").option("--json-out").option("--chain").option("--reproduce").option("--roster <file>").option("--fixture <dir>").option("--out <file>").action(async (dir: string, o: any) => {
  const r = await runVerify(dir, o);
  if (o.html) {
    const f = resolve(o.out ?? "proof.html"); writeFileSync(f, renderProofHtml(r.report, { release: true })); err(`wrote ${f}`); process.stdout.write(g().json ? JSON.stringify({ file: f }) + "\n" : printSummary(r) + `\nwrote ${f}\n`);
  } else {
    const text = JSON.stringify(r.report, null, 2) + "\n"; if (o.out) { mkdirSync(resolve(o.out, ".."), { recursive: true }); writeFileSync(resolve(o.out), text); err(`wrote ${resolve(o.out)}`); } else process.stdout.write(text);
  }
  if (r.exitCode) process.exitCode = r.exitCode;
});

program.parseAsync(process.argv).catch((e: unknown) => {
  if (e instanceof ExqError) { err(e.message); process.exit(e.exit); }
  err(`internal error: ${(e as Error).stack ?? e}`); process.exit(1);
});
void fingerprintOf;
