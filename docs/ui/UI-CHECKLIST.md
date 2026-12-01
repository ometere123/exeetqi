# UI checklist

Status key: done / in progress / blocked. P0 is NOT complete: the generator exists and is tested, but the real-output renders, offline, axe, print and critique steps have not yet been run on a live report.

- [x] Shared versioned report contract in `@exeetqi/core/contract` (verifier emits it, report consumes it)
- [x] Contract rejects contradictory verdicts (positive verdict with failed/skipped checks, FAIL with no failed check, VERIFIED with unconfirmed events, ATTESTED without a TEST PASS, broken link while D1 is VALID)
- [x] Explorer links restricted to https on `explore.qore.network` / `dashboard.qorechain.io`; confirmed block time carried per event
- [x] proof.html generator, embedded OFL fonts, no remote resources, fixture-mode refused in release builds
- [x] Unit tests for contract, truthfulness, escaping and determinism (in-memory test inputs only)
- [x] Package exports: `@exeetqi/report` (`renderProofHtml`, `renderBody`, `parseReport`)
- [ ] Real-output renders at 1440/1024/768/390/360 for each state reachable with live data (in progress: waits on funded testnet accounts)
- [ ] Offline (network blocked, zero requests), axe, print PDF, keyboard pass on real output
- [ ] Critique loop on real renders
- [ ] Netlify deploy of the real proof.html (blocked on a live evidence run and a Netlify account decision)
- [ ] W1 Next.js site: gated, not started
