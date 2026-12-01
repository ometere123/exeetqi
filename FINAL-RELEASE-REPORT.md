# Final release report

Date: 2026-12-01 (deadline 2026-12-02 23:59 UTC). Repository: https://github.com/ometere123/exeetqi · Site: https://exeetqi.netlify.app

Every number below was measured in this environment during this work. Where something was not run or could not be measured, it says so.

## 1. Completed functionality
- **Core (TypeScript, Node 22):** canonical JSON bundle and deterministic digest; salted deposit commitment bound in as authenticated data; QoreSeal sealing/opening (ML-KEM-1024 + X25519) to registry keys; QoreSign hybrid event signatures; hash-chained events; journal-before-broadcast with crash-safe `resume`; hash-pinned Meridian Billing runner; exchange export/import; five-dimension verifier.
- **CLI `exeetqi`:** init, whoami, register, prepare, deposit, test, request, release, recover, export, import, status, resume, verify, report.
- **Outputs:** versioned report contract, standalone `proof.html` (offline, CSP-restricted), Next.js static site (6 routes), downloadable proof bundle with SHA-256 manifest.
- **Docs:** README (rewritten for the submission), ARCHITECTURE, THREAT-MODEL, design record (`docs/web`), submission asset pack, this report.

## 2. Verified live integration outcomes (QoreChain `qorechain-diana`)
- 6 key registrations (ML-DSA-87 and ML-KEM-1024 for vendor, trustee, customer), all on the first attempt.
- Recovery case `meridian-demo`: 5 anchored events (DEPOSIT, TEST PASS, REQUEST, RELEASE APPROVE, RECOVER PASS), the customer restored with the original service stopped.
- Baseline case `baseline-demo`: 2 anchored events (DEPOSIT, TEST FAIL): an intact bundle missing its config file.
- Memo `exq1:<full event hash>` is 69 bytes (chain limit 256); the chain emits `pqc_hybrid_verify status=verified` for each anchor.
- Live verification with the hardened verifier (0.2.0): recovery case D1 VALID, D2 VERIFIED, D3 VERIFIED, D4 ATTESTED, D5 REPRODUCED (exit 0); baseline D4 FAIL (exit 4). Offline: D2/D3 UNVERIFIED, D5 NOT RUN (exit 0). Chain unreachable: UNVERIFIED, exit 5. Altered copy: D1 FAIL, exit 4.
- `scripts/demo.sh` ran the whole lifecycle end to end on chain a further time (case `demo-script-check`, not published) after a bug it exposed was fixed.
- 20 of 20 fixture runs passed (median 117 ms, max 148 ms; limit 60 s).
- All transaction hashes, blocks and times: `evidence/RECEIPTS.md`. Explorer links were found to default to the mainnet view (see 4); they now open the testnet view and were confirmed to show status success, block, time and the memo.

## 3. Test results
| Check | Result |
|---|---|
| Unit/integration tests | **90 pass, 0 fail**: 24 lifecycle (real cryptography, test-only mock ledger), 30 adversarial, 36 contract/report |
| Type-check | `tsc` clean for core, report, cli and site |
| Fresh-clone reproduction | passed (section 5) |
| Link audit (real browser) | 33 internal links including fragments: 0 broken; external links are the explorer receipts and GitHub URLs |
| Browser: proof.html, 7 states × 5 widths | 0 external requests, 0 axe violations, 0 overflow, 0 undersized targets |
| Browser: website, 6 routes × 5 widths + mobile-menu and tab behaviour | same, plus: menu opens, traps focus, Escape closes, focus returns, navigation closes it, scroll unlocks |
| CI (GitHub Actions: install, build, type-check, site build, tests, gitleaks) | every earlier commit `success`; the latest run is recorded in section 7 |
| Lighthouse 12, lab, simulated mobile, local server with compression and caching | table below |

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| downloads | 86 | 100 | 100 | 100 | 4.1 s | 0.002 | 120 ms |
| evidence | 78 | 100 | 100 | 100 | 5.5 s | 0.017 | 110 ms |
| home | 90 | 100 | 100 | 100 | 3.5 s | 0 | 120 ms |
| lifecycle | 81 | 100 | 100 | 100 | 5.2 s | 0 | 90 ms |
| limits | 81 | 100 | 100 | 100 | 5.0 s | 0 | 100 ms |
| reproduce | 92 | 100 | 100 | 100 | 3.4 s | 0 | 90 ms |

Lighthouse notes: these are lab numbers on a local compressing server, not production CDN timings. Accessibility, best-practices and SEO are 100 on every page; performance 78–92. The largest-contentful-paint figure is dominated by Next's client runtime under 4× CPU throttling; I did not pursue it further. The first run (before fixes) showed CLS 0.207 and a console 404; both were real defects and are fixed (see 4). Automated checks do not establish full WCAG compliance; a screen-reader pass was not done.

## 4. Security findings and corrections
The nine review items were investigated by reading the source and writing adversarial tests (`packages/core/test/adversarial.test.ts`, 30 tests). The regression tests were written alongside the fixes; I did **not** re-run them against the pre-fix code, so "confirmed" below means confirmed by source inspection, not by a demonstrated exploit. No exploit of the signed on-chain evidence was found or attempted, and none of the signed historical events was modified.

| # | Finding | Result of investigation | Fix |
|---|---|---|---|
| 1 | Signer map kept one proof per signer | **Confirmed**: D2 looked only at each signer's last event, so an earlier event re-signed with another ML-DSA key (same body, same hash) would not be flagged | D2 checks every event: roster membership, expected role for the event type, pinned fingerprint; chain key per distinct signing key |
| 2 | Trustee PASS check vector | **Confirmed**: D4 did not require the complete vector | D4 requires all nine required checks; a PASS with a failed check and a FAIL with all checks passing are both contradictions |
| 3 | Ciphertext vs anchored hashes | **Confirmed**: the verifier never read supplied envelopes | Supplied ciphertext is hashed and compared in D1; absent ciphertext adds no check and is listed in the report's limits |
| 4 | Historical identity overstated | **Partly**: a changed registry key already read UNVERIFIED, but the wording did not say "current key only" | Reports state that D2 compares with the key registered now |
| 5 | Unverified anchor metadata authorizing operations | **Confirmed**: import trusted the presence of an anchor | Import checks every anchor on chain (code 0, exact memo, sender, height, hybrid event); events imported without that check are marked and refused by test/request/release/recover (EXQ-807) |
| 6 | Lifecycle consistency | **Confirmed under-checked**: deposit id, digests, commitment, recipient, signer roles | One shared transition check used by import and the verifier |
| 7 | Baseline path as a bypass | **Confirmed too permissive**: `prepare --baseline` accepted arbitrary content (it still could not reach PASS) | A baseline must be the pinned fixture with at least one file removed and every remaining file byte-identical; deposits disclose the failed smoke test |
| 8 | Duplicates, journals, transitions, interruptions | Existing behaviour held under test (duplicate commands return the receipt, unresolved operations block signing, lost responses resume without re-signing); **one real gap**: no cross-process lock | Journal mutex with stale-lock recovery |
| 9 | Report generation, URLs, input, files, secrets | **Gaps**: no CSP on the standalone page; no size bounds on proof/envelope inputs | CSP `default-src 'none'`; bounds on proof (1 MiB), envelope (6 MiB), entry counts; reports checked for key material |

Further defects found while doing this work (all fixed):
- **Stale build outputs committed inside `packages/core/src`** (`contract.js`, `contract.d.ts`) could shadow `contract.ts` in module resolution. They were removed and git-ignored; the 90 tests now run against the real source.
- **Explorer links pointed to a view that said "Transaction Not Found"** (the explorer defaults to mainnet). They now use `https://explore.qore.network/tx/<hash>?network=testnet`; the contract allows only that host and path shape.
- Website: a reveal animation hid content without scroll; nav contrast; tab `aria-controls`; a 39 px overflow at 1024 px; footer links prefetched as routes (404); deep links to events and cases; missing favicon; font-swap layout shift (CLS 0.207 to 0).
- `demo.sh` failed on a fresh exchange folder (cards publish at `register`).

## 5. Fresh-clone reproduction (judge simulation)
Run twice from a fresh `git clone https://github.com/ometere123/exeetqi.git` in an empty directory, with an empty HOME, no `EXQ_*` variables and no wallets: first at commit `09cdd19`, then again at the final commit `29b1899`.
Final run (`29b1899`): `npm ci` ok · `npm run build` ok · `npx vitest run` **3 files, 90 tests passed** · `tsc` core/report/cli ok · `verify evidence/meridian-demo` D1 VALID, D2 UNVERIFIED, D3 UNVERIFIED, D4 ATTESTED, D5 NOT RUN, exit 0 · `verify ... --chain --reproduce` D1 VALID, D2 VERIFIED, D3 VERIFIED, D4 ATTESTED, D5 REPRODUCED, exit 0 · `verify evidence/baseline-demo --chain` D4 FAIL, exit 4 · `report ... --html` ok (140,909 bytes, identical in size to the committed page) · `npm run build:site` 9 static pages ok.
No undocumented dependency, missing file or wrong command was found; the one README problem found earlier (a placeholder repository URL) is fixed. The verification workflow never needs the participants' wallets or funds.

## 6. Final UI and accessibility checks
Identity: **Custody Tag** (industrial-Swiss, concrete/ink/kraft, success is ink, red only for FAIL). Research record, style contract and layout spec: `docs/web`. proof.html shares the same tokens. Screenshots: `docs/ui/screenshots` (proof.html and `site/`), critique before/after in `docs/ui/screenshots/critique`. The judge path is on the home page (evidence, verify, downloads, limits, source) and the header always carries "Verify it" and "Source".

## 7. Deployment verification
Existing Netlify project `exeetqi`, deployed from the repository with `netlify.toml` (build runs in Netlify). After the final deploy:
- 14 URLs return 200: `/`, `/lifecycle/`, `/evidence/`, `/reproduce/`, `/downloads/`, `/limits/`, `/proof.html`, `/evidence/proof.html`, `/evidence/baseline-proof.html`, `/evidence/report.json`, `/evidence/baseline-report.json`, `/evidence/MANIFEST.json`, `/featured.png`, `/icon.svg`.
- Published evidence compared file by file with the repository by SHA-256: every JSON, Markdown, ciphertext, event and card file is **identical**. The two HTML proof files differ from the repository copies by exactly one appended 209-byte script tag that Netlify injects into every HTML response (`/.netlify/scripts/hud`); the standalone page's content-security policy blocks it. This is disclosed on the Downloads page and in the README; the repository copies match the manifest hashes.
- The Evidence page on the live site carries the corrected testnet explorer links.
- GitHub Actions: the latest runs on `main` (`29b1899` and earlier) all concluded `success`.

## 8. Published evidence
`evidence/` (case folders, envelopes, cards, reports, RECEIPTS.md), mirrored under https://exeetqi.netlify.app/evidence/. Verifier version in the published reports: exeetqi-verifier/0.2.0. The signed events themselves are unchanged from the original run.

## 9. Remaining limitations
- Testnet only; one public synthetic fixture; the trustee can decrypt before release; metadata is public; D2 is against the current registry key.
- Lighthouse performance 78–92 (lab). No screen-reader pass. No production CDN timing measured.
- Pending/unknown anchor states cannot occur naturally on a healthy testnet; they are covered by fault-injection tests only.
- GitHub repository description/topics/homepage could not be set (settings writes are blocked in this environment); exact values are in `docs/SUBMISSION-ASSETS.md`.
- Spec TEST-05 (deposit to an address with no KEM key) is covered by a unit test, not a live run.

## 10. Human-only submission actions
1. Register on build.qorechain.io (GitHub, X, QoreX testnet address linked).
2. Create the project (category Encrypted Apps), paste the asset pack, upload `docs/featured-image.png`, add the three addresses and press "Check again".
3. Apply the repository description, website and topics (values in the asset pack).
4. Record and upload the video using the script in the asset pack.
5. Submit before 18:00 UTC on 2 Dec and save the confirmation.
