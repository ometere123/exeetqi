import { TEMPLATE, CSS, JS, FONTS } from "./assets.generated.js";
import { parseReport, type Report, type DimKey, type ReportEvent, type Check } from "@exeetqi/core/contract";

export interface RenderOptions { release?: boolean }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const ICON: Record<string, string> = {
  ok: '<path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/>',
  fail: '<path d="M3.5 3.5l9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"/>',
  unv: '<path d="M6 6.2a2.2 2.2 0 1 1 3.3 1.9c-.8.5-1.3.9-1.3 1.9M8 12.6v.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/>',
  nr: '<path d="M3.5 8h9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/>',
};
const icon = (k: keyof typeof ICON) => `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">${ICON[k]}</svg>`;

type Tone = "solid" | "calc" | "fail" | "unv" | "nr";
const TONE: Record<Tone, { cls: string; ic: keyof typeof ICON }> = {
  solid: { cls: "st-solid", ic: "ok" }, calc: { cls: "st-calc", ic: "ok" }, fail: { cls: "st-fail", ic: "fail" },
  unv: { cls: "st-unv", ic: "unv" }, nr: { cls: "st-nr", ic: "nr" },
};
const stamp = (tone: Tone, label: string) => `<span class="stamp ${TONE[tone].cls}">${icon(TONE[tone].ic)}<span>${esc(label)}</span></span>`;

// Exact vocabulary: PDF 6.3 / 8. VALID and ATTESTED are computed-offline claims ("calc"); VERIFIED/REPRODUCED need external ground truth ("solid").
const TONE_OF: Record<string, Tone> = { VALID: "calc", ATTESTED: "calc", VERIFIED: "solid", REPRODUCED: "solid", FAIL: "fail", UNVERIFIED: "unv", "NOT RUN": "nr" };

const DIMS: { k: DimKey; n: string; name: string; proves: string; not: string }[] = [
  { k: "d1", n: "1", name: "Math valid", proves: "Hashes, canonical bytes, chain linkage, commitments and signature maths are consistent.", not: "Does not show who signed, or that anything was anchored." },
  { k: "d2", n: "2", name: "Registered identity", proves: "Each signer's key equals the on-chain ML-DSA key of a pinned-roster address.", not: "Needs the chain. Offline it is UNVERIFIED, not failed." },
  { k: "d3", n: "3", name: "Chain anchoring", proves: "Transaction exists with code 0, exact memo, expected sender and hybrid verification event.", not: "Needs the chain. Offline it is UNVERIFIED, not failed." },
  { k: "d4", n: "4", name: "Trustee-attested restoration", proves: "A rostered trustee signed PASS for the exact digest, commitment and test spec.", not: "An attributable claim by the trustee. It is not proof the restore works." },
  { k: "d5", n: "5", name: "Independently reproduced", proves: "The verifier re-ran the public fixture and its digest equals the anchored one.", not: "Only possible for the public synthetic fixture; otherwise NOT RUN." },
];

const FIXED_LIMITS = [
  "The trustee can decrypt the package before release. Release is a manual act; early decryption is disclosed, not prevented.",
  "Metadata is public: addresses, timing, sizes and hashes appear on the chain and in the exchange folder.",
  "Synthetic fixture only. A restore of the public fixture does not prove production recoverability.",
  "“Valid through head X” does not prove that no other events exist.",
  "Attribution is to pinned addresses, not to legal identities. A current registry key that differs from a historical one yields historical or unknown, never a silent failure of a past signature.",
];

const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;
function hash(v: string | null, label: string): string {
  if (v === null) return '<span class="note">not applicable</span>';
  return `<span class="hash" data-full="${esc(v)}"><code class="hs" title="${esc(label)}">${esc(short(v))}</code><code class="hf" aria-label="${esc(label)} (full)">${esc(v)}</code>`
    + `<button type="button" class="hbtn" data-act="toggle" aria-pressed="false" aria-label="Show full ${esc(label)}">Full</button>`
    + `<button type="button" class="hbtn" data-act="copy" aria-label="Copy ${esc(label)}">Copy</button><span class="copied" role="status"></span></span>`;
}
const addrShort = (a: string) => `${a.slice(0, 10)}…${a.slice(-6)}`;

function check(c: Check): string {
  const lab = { pass: "Pass", fail: "Fail", skipped: "Not computed" }[c.state];
  const ic = { pass: "ok", fail: "fail", skipped: "unv" }[c.state] as keyof typeof ICON;
  let body = `<div><strong>${esc(c.label)}</strong> <span class="note">(${esc(c.id)})</span>`;
  if (c.detail) body += `<p class="note">${esc(c.detail)}</p>`;
  if (c.state === "fail") body += `<dl class="diff"><dt>Expected</dt><dd class="exp">${esc(c.expected ?? "")}</dd><dt>Actual</dt><dd>${esc(c.actual ?? "")}</dd></dl>`;
  return `<li><span class="cs ${c.state}">${icon(ic)}${lab}</span>${body}</div></li>`;
}

function dimension(r: Report, d: (typeof DIMS)[number]): string {
  const v = r.dimensions[d.k];
  const failing = v.state === "FAIL" || v.checks.some((c) => c.state === "fail");
  const list = v.checks.length
    ? `<details class="chk"${failing ? " open" : ""}><summary>${v.checks.length} check${v.checks.length === 1 ? "" : "s"}${failing ? " — failure detail" : ""}</summary><ul class="checks">${v.checks.map(check).join("")}</ul></details>`
    : `<p class="note" style="grid-column:2/-1;margin:0">No checks reported for this dimension.</p>`;
  return `<li class="dim${failing ? " is-fail" : ""}" id="dim-${d.k}"><div class="k" aria-hidden="true">${d.n}</div>`
    + `<h3>${esc(d.name)}<span>Dimension ${d.n}</span></h3><div class="stampcell">${stamp(TONE_OF[v.state]!, v.state)}</div>`
    + `<p class="proves"><b>Shows:</b> ${esc(d.proves)}<br><b>Does not show:</b> ${esc(d.not)}</p>${list}</li>`;
}

function eventCard(r: Report, e: ReportEvent, i: number): string {
  const confirmed = e.anchorState === "CONFIRMED";
  const pending = ["PREPARED", "SIGNED", "BROADCAST", "UNKNOWN"].includes(e.anchorState);
  const anchor = e.anchorState === "FAILED" ? stamp("fail", "Anchor failed")
    : confirmed && r.dimensions.d3.state === "VERIFIED" ? stamp("solid", "Anchored \u00B7 verified on chain")
    : confirmed ? stamp("calc", r.verifier.chainChecked ? "Anchor confirmed (as recorded)" : "Anchor: recorded as confirmed \u00B7 chain not queried")
    : stamp("unv", e.anchorState === "UNKNOWN" ? "Anchor unknown" : `Pending · ${e.anchorState.toLowerCase()}`);
  let res = "";
  if (e.result) {
    const bad = e.result === "FAIL" || e.result === "DECLINE";
    res = bad ? stamp("fail", e.result) : confirmed ? stamp("calc", `${e.result} (recorded)`) : stamp("unv", `${e.result} · not confirmed`);
  }
  const role = r.roster.find((p) => p.address === e.actor)?.role;
  const explorer = e.explorerUrl ? `<a class="ex" href="${esc(e.explorerUrl)}" rel="noopener noreferrer">Explorer<span class="sr"> for event ${i}</span> ↗</a>` : '<span class="note">no explorer link</span>';
  const bad = e.anchorState === "FAILED" || e.result === "FAIL" || e.result === "DECLINE";
  return `<li class="ev${pending ? " pend" : ""}${bad ? " bad" : ""}" id="ev-${i}"><header><h3>${e.type} <small>EVENT ${i}</small></h3><div class="tags">${res}${anchor}</div></header><dl>`
    + `<div><dt>Actor</dt><dd><code>${esc(addrShort(e.actor))}</code>${role ? ` · ${role}` : ' · <strong>not in pinned roster</strong>'}</dd></div>`
    + `<div><dt>Height</dt><dd>${e.height === null ? "none (not confirmed)" : e.height}</dd></div>`
    + `<div><dt>Confirmed at</dt><dd>${e.confirmedAt ? `<time datetime="${esc(e.confirmedAt)}">${esc(e.confirmedAt)}</time> (block time)` : "not confirmed"}</dd></div>`
    + `<div><dt>Event hash</dt><dd>${hash(e.eventHash, `event ${i} hash`)}</dd></div>`
    + `<div><dt>Previous hash</dt><dd>${e.prevEventHash === null ? "none — first event" : hash(e.prevEventHash, `event ${i} previous hash`)}</dd></div>`
    + `<div><dt>Transaction hash</dt><dd>${hash(e.txHash, `event ${i} transaction hash`)}</dd></div>`
    + `<div><dt>Explorer</dt><dd>${explorer}</dd></div></dl>`
    + (pending ? `<p class="why">This operation is not confirmed on chain. It is not shown as success. Resume it with the CLI; a signed operation is never re-signed.</p>` : "")
    + `</li>`;
}

function digests(r: Report): string {
  const groups = new Map<string, number[]>(), commits = new Map<string, number[]>();
  r.events.forEach((e, i) => {
    if (e.contentDigest) groups.set(e.contentDigest, [...(groups.get(e.contentDigest) ?? []), i]);
    if (e.depositCommitment) commits.set(e.depositCommitment, [...(commits.get(e.depositCommitment) ?? []), i]);
  });
  if (!groups.size && !commits.size) return '<p class="empty">No digests recorded.</p>';
  const evs = (ix: number[]) => ix.map((i) => `${i} ${r.events[i]!.type}`).join(", ");
  const card = (title: string, label: string, v: string, ix: number[]) => `<li class="card"><h3>${title}</h3><dl><div><dt>Value</dt><dd>${hash(v, label)}</dd></div><div><dt>Named by events</dt><dd>${esc(evs(ix))}</dd></div></dl></li>`;
  return `<p class="formula">contentDigest = SHA-256(bundle bytes) \u2014 deterministic, the same fixture gives the same digest.<br>depositCommitment = SHA-256("exeetqi/deposit/v1\\0" || depositSalt || contentDigest || chainId || caseId) \u2014 salted, differs per deposit.</p>`
    + `<ul class="cards">${[...groups].map(([d, ix]) => card("Content digest \u00B7 deterministic", "content digest", d, ix)).join("")}${[...commits].map(([d, ix]) => card("Deposit commitment \u00B7 salted", "deposit commitment", d, ix)).join("")}</ul>`
    + `<p class="note">Events are grouped by identical recorded string. More than one value means events name different packages or deposits. This grouping is not a verification; dimensions 1 and 4 hold the checks.</p>`;
}

export function renderBody(r: Report): string {
  const fixture = r.mode === "fixture";
  const banner = fixture ? `<aside class="banner" aria-label="Fixture warning"><div class="wrap"><strong>Development fixture — not a verification</strong>Synthetic data (${esc(r.fixtureLabel ?? "")}). Nothing on this page was verified. Do not rely on it.</div></aside>` : "";
  const summary = DIMS.map((d) => `D${d.n} ${r.dimensions[d.k].state}`).join(" · ");
  const verifierNote = `${r.verifier.chainChecked ? "chain queried" : "chain not queried"} · ${r.verifier.reproduceRun ? "fixture reproduced" : "reproduction not run"}`;
  const roster = r.roster.length ? `<ul class="cards">${r.roster.map((p) => `<li class="card"><h3>${esc(p.role)}</h3><dl><div><dt>Address</dt><dd>${hash(p.address, `${p.role} address`)}</dd></div><div><dt>Fingerprint</dt><dd><code>${esc(p.fingerprint)}</code></dd></div></dl></li>`).join("")}</ul>` : '<p class="empty">No roster pinned.</p>';
  const timeline = r.events.length ? `<ol class="tl">${r.events.map((e, i) => eventCard(r, e, i)).join("")}</ol>` : '<p class="empty" role="status">No events found in this folder.</p>';
  const head = r.head ? `${r.head.index} · ${short(r.head.eventHash)}` : "none";
  const base = r.baseline ? `<section aria-labelledby="h-base"><div class="sec-h"><span class="no">06</span><h2 id="h-base">Baseline comparison</h2></div><div class="base"><strong>${esc(r.baseline.label)}</strong><div class="row"><span>Integrity check ${stamp(r.baseline.integrity === "PASS" ? "calc" : "fail", r.baseline.integrity)}</span><span>Restore ${stamp(r.baseline.restore === "PASS" ? "calc" : "fail", r.baseline.restore)}</span></div><p class="note">${esc(r.baseline.detail)}</p></div></section>` : "";
  const extra = r.limits.length ? `<div class="extra"><strong>Reported by the verifier for this case</strong><ul>${r.limits.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>` : "";
  return `<a class="skip" href="#main">Skip to report</a>${banner}
<svg width="0" height="0" style="position:absolute" aria-hidden="true"></svg>
<header class="folio"><div class="wrap"><p class="eyebrow">Exeetqi · Evidence report · produced by the verifier CLI</p>
<h1>Case ${esc(r.caseId)}</h1>
<p class="sum" aria-label="Dimension results">${esc(summary)}</p>
<dl class="meta"><div><dt>Chain</dt><dd>${esc(r.chainId)}</dd></div><div><dt>Head (index · hash)</dt><dd>${r.head ? `${r.head.index} · ${hash(r.head.eventHash, "head event hash")}` : "none"}</dd></div>
<div><dt>Generated</dt><dd><time datetime="${esc(r.generatedAt)}">${esc(r.generatedAt)}</time></dd></div><div><dt>Verifier</dt><dd>${esc(r.verifier.version)} · ${verifierNote}</dd></div><div><dt>Mode</dt><dd>${esc(r.mode)}</dd></div></dl></div></header>
<main id="main" class="wrap">
<section aria-labelledby="h-dim"><div class="sec-h"><span class="no">01</span><h2 id="h-dim">Five verification dimensions</h2><p>Reported separately. There is no single verified badge: offline maths is not chain state, and attestation is not reproduction.</p></div>
<ol class="ledger">${DIMS.map((d) => dimension(r, d)).join("")}</ol>
<p class="note">Legend — solid ✓ VERIFIED / REPRODUCED (external ground truth) · ringed ✓ VALID / ATTESTED (computed or claimed, not proof) · hatched ✕ FAIL · dashed ? UNVERIFIED (not checked, not failed) · dotted − NOT RUN.</p></section>
<section class="limits" aria-labelledby="h-lim"><h2 id="h-lim">Limits — always shown</h2><ul>${FIXED_LIMITS.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>${extra}</section>
<section aria-labelledby="h-ros"><div class="sec-h"><span class="no">02</span><h2 id="h-ros">Pinned roster</h2><p>Addresses pinned outside this proof. Attribution is to these addresses only.</p></div>${roster}</section>
<section aria-labelledby="h-tl"><div class="sec-h"><span class="no">03</span><h2 id="h-tl">Event timeline</h2><p>${r.events.length} event${r.events.length === 1 ? "" : "s"} as listed; head ${esc(head)}. Chain linkage is computed in dimension 1.</p></div>${timeline}</section>
<section aria-labelledby="h-dig"><div class="sec-h"><span class="no">04</span><h2 id="h-dig">Deposit commitment vs content digest</h2></div>${digests(r)}</section>
${base}
</main>
<footer><div class="wrap">This page displays results computed by the exeetqi CLI. It does not verify anything itself. Reproduce locally: <code>exeetqi verify DIR --chain --reproduce</code>.</div></footer>`;
}

export function renderProofHtml(input: unknown, opts: RenderOptions = {}): string {
  const r = parseReport(input);
  if (opts.release && r.mode === "fixture")
    throw new Error("Refusing to render a fixture-mode report in a release build.");
  const title = `${r.mode === "fixture" ? "[FIXTURE] " : ""}Exeetqi evidence report — ${r.caseId}`;
  return TEMPLATE.replace("{{TITLE}}", () => esc(title)).replace("{{FONTS}}", () => FONTS).replace("{{CSS}}", () => CSS)
    .replace("{{JS}}", () => JS).replace("{{BODY}}", () => renderBody(r));
}
