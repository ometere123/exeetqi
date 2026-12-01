# BUILD STATUS

Last updated: 2026-12-01 ~17:30 UTC. Deadline: 2026-12-02 23:59 UTC.

## Completed and verified by real execution
- **Registrations** on qorechain-diana (6 txs, first attempt): ML-DSA-87 then ML-KEM-1024 for vendor, trustee and customer.
- **Full lifecycle `meridian-demo`** (5 anchored events, hybrid-signed self-transfers, memo `exq1:<full event hash>`, chain emits `pqc_hybrid_verify status=verified`): DEPOSIT -> TEST PASS (trustee, independent) -> REQUEST -> RELEASE APPROVE (manual, `--yes`) -> RECOVER PASS (customer, original service stopped). Receipts: `evidence/RECEIPTS.md`.
- **Baseline case `baseline-demo`** (real, on chain): an intact bundle missing `data.json`; integrity and chain checks pass (D1 VALID, D2/D3 VERIFIED), trustee TEST anchored FAIL (`pinned-fixture`), D4 FAIL, exit 4/6.
- **Verification (live, 2026-12-01):** `verify --chain --reproduce` -> D1 VALID, D2 VERIFIED, D3 VERIFIED, D4 ATTESTED, D5 REPRODUCED, exit 0. Offline: D2/D3 UNVERIFIED, D5 NOT RUN, exit 0. Chain unreachable: UNVERIFIED, exit 5. Tampered copy: D1 FAIL, exit 4.
- **VR-11:** 20/20 fixture runs, median 117 ms, max 148 ms (limit 60 s).
- **Outputs:** `evidence/report.json`, `evidence/proof.html` (generated from the live run, not from the mock ledger).
- **Browser checks on real output** (Chromium via Playwright 1.63): proof.html in 7 states (4 from real runs/real verifier output, 3 derived negative-test renders, labelled) x 5 widths: 0 external requests, axe wcag2a/2aa/21/22aa + best-practice 0 violations, 0 horizontal overflow, 0 targets under 44 px, 3 px focus ring, print PDFs. Real defect found and fixed (long error string overflowed at 390/360 px).
- **Website** (Next.js 16 static export, Tailwind 4, shadcn-derived Button/Collapsible, Lucide): 6 routes, built from `evidence/report.json`; build refuses to run without live evidence (tested). Browser checks: 0 external requests, 0 axe violations, 0 overflow, 0 small targets, 6 routes x 5 widths.
- **Deployed:** https://exeetqi.netlify.app (Netlify project `exeetqi`, deployed from the repo with netlify.toml); live `report.json` byte-identical to the committed evidence.

- **`scripts/demo.sh` verified end to end** on chain (second real run, case `demo-script-check`, 5 events): fixed a bug it exposed (recipient cards must be published into a fresh exchange folder via the idempotent `register` step; cleanup trap for the background service). D1 VALID, D2 VERIFIED, D3 VERIFIED, D4 ATTESTED, D5 REPRODUCED. Its outputs are not committed; the published evidence is `evidence/meridian-demo`.

## Test results (reconciled)
`npx vitest run`: 58 passed, 0 failed = 24 core (real cryptography on a test-only mock ledger) + 34 report. `tsc` clean for core, report, cli and site. Mock-ledger tests are not chain evidence; the chain evidence is `evidence/`.

## Not done / limits
- Spec TEST-05 (deposit to an address without a KEM key) is covered by a unit test (EXQ-402), not a live run.
- Lighthouse was not run (not available in this sandbox); Playwright/axe results above are the measured checks. Automated checks do not establish WCAG compliance; a manual keyboard pass was done on tab order and focus ring only.
- Registration, account linking, video, and submission are the owner's (see docs/SUBMISSION-CHECKLIST.md).
- Pending/unknown anchor states cannot occur naturally on a healthy testnet; they are covered by fault-injection tests and a derived render.
- 90-second confirmation budget and backoff were exercised only against the mock ledger.

## Blockers
None for the engineering. Owner actions only (registration, final submission, video).
