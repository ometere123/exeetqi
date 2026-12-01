# Three-minute demonstration script (everything here was run for real on qorechain-diana)
Receipts for the recorded run: `evidence/RECEIPTS.md`. Open https://exeetqi.netlify.app/evidence/ and an explorer tab beforehand.

| Time | Show | Command / page |
|---|---|---|
| 0:00-0:20 | A customer depends on a billing service; the vendor is a single point of failure. Meridian runs. | `PORT=18180 node fixtures/meridian/app.mjs`, curl `/health`, `/invoices/INV-001` |
| 0:20-0:50 | Baseline: an archive missing a required config file keeps perfect integrity; the trustee validates it against the pinned manifest, finds the file missing and rejects it before execution (FAIL anchored). | site Evidence page, "Baseline" section (case `baseline-demo`, real txs); `exeetqi verify evidence/baseline-demo --chain` -> D4 FAIL |
| 0:50-1:20 | Fixed bundle: trustee TEST PASS; ciphertext in the exchange folder; the anchor transaction on the explorer. | `exeetqi deposit ...`, `exeetqi test ...`; open event 0/1 explorer links |
| 1:20-1:45 | Wrong account cannot open; one flipped byte fails. | `npx vitest run packages/core` (TEST-02, TEST-03 cases) |
| 1:45-2:35 | Winning moment: stop the original service; customer requests; trustee releases (manual, `--yes`); customer restores; restored copy returns INV-001. | `kill` the service, `request`, `release`, `recover --original-url http://127.0.0.1:18180` |
| 2:35-3:00 | A stranger verifies with no keys: five dimensions, limits stated (trustee trust, public metadata, synthetic fixture, testnet). | `exeetqi verify evidence/meridian-demo --chain --reproduce`, open proof.html |

`scripts/demo.sh` runs the whole sequence with a new case id. If the testnet stalls while recording, say so on screen, show a previously confirmed receipt from `evidence/RECEIPTS.md`, and run the local restore live.
