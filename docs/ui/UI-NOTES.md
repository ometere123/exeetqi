# UI notes

## Contract
One shared contract: `packages/core/src/contract.ts` (exported as `@exeetqi/core/contract`), schema `exeetqi.report.v1`. The core verifier (`verifyDir`) builds the report and validates it with the same schema before returning; the report generator validates again on input. Beyond the mandate's proposal:
- `events[].confirmedAt` (ISO block time, null until confirmed); `mode:"fixture"` needs `fixtureLabel`.
- Checks are `{id,label,state:"pass"|"fail"|"skipped",expected?,actual?,detail?}`; `fail` needs expected and actual.
- Rejected as contradictory: a positive state (VALID/VERIFIED/ATTESTED/REPRODUCED) with a failed or skipped check or with no checks; FAIL with no failed check; VERIFIED d2/d3 while `chainChecked=false`; VERIFIED d3 while any event is not CONFIRMED; VERIFIED d2 with an actor outside the roster; ATTESTED without a TEST PASS; REPRODUCED/anything but NOT RUN d5 while `reproduceRun=false`; a broken prev-link while d1 is VALID; CONFIRMED without txHash/height/confirmedAt/explorerUrl; wrong result for the event type.
- `explorerUrl` must be https, no credentials or port, host in `explore.qore.network`, `dashboard.qorechain.io`.

## Decisions and conflicts
- Git author: owner chose `PAPITO <45469370+ometere123@users.noreply.github.com>`; no attribution trailers anywhere.
- "Work on main" overrides the session branch note.
- Synthetic data: no synthetic evidence is committed. Meridian Billing is the PDF's required fixture and is real. Unit tests use in-memory inputs and a test-only mock ledger (`packages/core/test/mock-chain.ts`); nothing from them is presented as evidence.
- PDF 6.3 site design says system sans; proof.html uses embedded Newsreader + DM Mono (OFL) with system fallbacks.
- Verifier vocabulary exactly as PDF 6.3 / 8. VALID/ATTESTED drawn as "computed or claimed" (ringed), VERIFIED/REPRODUCED as solid.

## Real-output findings (2026-12-01)
- Browser checks on real output caught a genuine overflow (a long chain-error URL in the limits list at 390/360 px); fixed with `overflow-wrap:anywhere`.
- Site: a global `a{color}` rule beat Tailwind utilities (axe contrast failure on the primary button); moved into `@layer base`.
- Derived renders (not evidence): `tampered-copy` (one event field flipped in a copy of the real bundle) and `pending-anchor-removed` (anchor deleted from the last proof). Both are real verifier output on deliberately altered copies and are labelled in filenames; the other states come from untouched real bundles.
- 44 px target check exempts links inside running sentences (WCAG 2.5.8 inline exception); every standalone link/button is checked.

## Open
- Real-output screenshots, offline/axe/print proof and critique: pending a live evidence run.
- Known layout nits from earlier test-input renders: head hash wraps awkwardly in the 1024 px meta grid; Full/Copy buttons stack in narrow cards.
