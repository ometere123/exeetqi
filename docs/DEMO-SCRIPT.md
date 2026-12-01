# Three-minute demonstration script (real, labelled; nothing simulated)
| Time | Show | Command |
|---|---|---|
| 0:00-0:20 | A customer depends on a billing service; the vendor is a single point of failure. Meridian runs. | `node fixtures/meridian/app.mjs`, curl `/health`, `/invoices/INV-001` |
| 0:20-0:50 | Baseline: a plain encrypted archive missing its config file passes integrity but cannot run; the trustee test marks it FAIL. | `test` on a deposit built without `data.json` (must be run live before filming; not yet recorded) |
| 0:50-1:20 | Fixed bundle: trustee TEST PASS; ciphertext in the exchange folder; the anchor transaction on the explorer. | `deposit`, `test` |
| 1:20-1:45 | Wrong account cannot open; one flipped byte fails. | unit tests TEST-02, TEST-03 |
| 1:45-2:35 | Winning moment: stop the original service; customer requests; trustee releases; customer restores; the restored service returns INV-001. | `request`, `release`, `recover` |
| 2:35-3:00 | Judge verifies with no keys; five dimensions; limits stated. | `verify --chain --reproduce`, open `proof.html` |
If the testnet stalls while recording, use a previously confirmed real receipt, say so on screen, and run the local restore live.
