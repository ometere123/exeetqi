# Exeetqi: submission asset pack

Everything below is final copy, written from the verified evidence in this repository. Nothing here claims customers, revenue, usage, or production readiness.

## Names and one-liners
- **Title:** Exeetqi
- **One line:** Prove a software supplier's deposit actually restores: independent trustee test, post-quantum encryption, anchored on QoreChain.
- **Tagline:** Survive your supplier.
- **Category:** Encrypted Apps (QoreChain Developer Fest)

## Short description (about 290 characters)
Exeetqi lets a trustee independently open a vendor's encrypted recovery package, test it against a pinned specification and anchor the signed verdict on QoreChain. If the vendor fails, the customer requests release, the trustee re-encrypts it, and the customer restores it. Anyone can verify with no keys.

## Extended description
When a software supplier fails, its customers need the product to keep running. A deposit only helps if the deposited package is complete and restorable, and the people relying on it need evidence they can check for themselves. Escrow and deposit-verification services already exist, and some test deposits. Exeetqi is a hackathon prototype of a different delivery: portable, independently verifiable, post-quantum recovery evidence tied to exact package digests and blockchain anchors, delivered as a command-line toolkit and a self-contained report.

A vendor packs a canonical recovery bundle and seals it with QoreSeal (ML-KEM-1024 plus X25519) to a trustee whose key is registered on QoreChain. The trustee independently opens the deposit, recomputes its digest and commitment, checks every file against a hash-pinned manifest and, if that matches, runs the pinned fixture. It signs and anchors PASS or FAIL naming the exact content digest, deposit commitment and test specification. If the vendor fails, the customer requests release against the trustee's PASS; the trustee approves manually and re-seals the package to the customer's registered key; the customer restores it, and the recovery event records a check that the original service was stopped (the customer's own statement). Every step is a signed, salted, hash-chained event anchored by a hybrid-signed QoreChain transaction.

The vendor already has the plaintext; the trustee can decrypt the deposit at any time and may retain it; only the release envelope is encrypted to the designated customer. The chain anchors authenticated statements and their timing; it does not prove that a test was physically executed or that the trustee is organizationally independent. Independent reproduction is a separate operation.

The published evidence is two real cases on testnet. In the baseline case the archive is intact (valid hashes, signatures and anchors) but missing a required configuration file; the trustee validated the package against the pinned manifest, found the file missing and rejected it before execution, and that FAIL is anchored (the application was never launched). In the recovery case the package validates, the pinned fixture runs, and the customer's own restore succeeds with the original service stopped. A free verifier reports five dimensions separately (maths, registered identity, chain anchoring, trustee-attested restoration, independent reproduction by re-running the public fixture) and never a single "verified" badge.

## What is innovative
1. **Evidence tied to exact bytes.** The trustee's signed verdict names the content digest, deposit commitment and test specification of the package it opened, so testing one package can never make another look ready.
2. **Intact is not the same as complete.** The baseline case passes every integrity check and is still rejected by the trustee's validation; the rejection, and the stage at which it happened, is recorded on chain.
3. **Five separately reported dimensions.** "Valid", "verified", "attested", "reproduced" and "not run" are different claims and look different; offline chain data reads UNVERIFIED, never failed and never verified.
4. **Verification needs no keys and no service of ours.** Anyone clones the repository and checks signatures, registered identities, anchors and the public fixture themselves.
5. **A twice-reviewed verifier.** Two adversarial reviews found and fixed identity, check-vector, ciphertext, anchor-import, lifecycle and chain-consistency weaknesses; regression tests keep them fixed.

## QoreChain integration
- **PQC key registry (ML-DSA-87):** identity of every signer; checked per event against the registered key.
- **KEM key registry (ML-KEM-1024):** encrypt to an address with no out-of-band key exchange; signed recipient cards bind the X25519 half to the chain keys.
- **Hybrid-signed transactions:** one self-transfer per event with memo `exq1:<full 64-hex event hash>` (69 bytes; the chain allows 256); the chain emits `pqc_hybrid_verify status=verified`, which the verifier requires.
- **Public REST:** transactions are re-read by hash (code, memo, sender, height, block time); no service of ours sits between a judge and the chain.
- **Kits used:** `@qorechain/qoreseal` 0.1.0, `@qorechain/qoresign` 0.2.0 (and its network helpers).
- **By design not used:** smart contracts, EVM windows, backend, database.

## Technical architecture (summary)
Three zones: participant machines (keys and plaintext, encrypted keystore, TypeScript core shared by three roles), a public exchange folder (ciphertext envelopes, signed events, recipient cards: files only), and QoreChain Diana (registries and anchors). Bundle: RFC 8785 canonical JSON, deterministic digest, salted commitment bound in as AEAD data. Events: domain-separated hash chain, QoreSign statements, journal written before broadcast with crash-safe resume. Verifier: five dimensions emitted as a versioned contract that a standalone `proof.html` and a Next.js static site both render. Diagrams: `docs/img/architecture.svg`, `docs/img/lifecycle.svg`.

## Verified blockchain transactions (qorechain-diana, 2026-12-01)
Explorer links open the testnet view. Full table with block times: [`evidence/RECEIPTS.md`](evidence/RECEIPTS.md).

**Recovery case `meridian-demo`**

| # | Event | Result | Transaction | Block |
|---|---|---|---|---|
| 0 | DEPOSIT | - | [AB9AB4AE8CE8E65AB99AEF5DA4FA682696678075FC31685229E731C938BF0AE0](https://explore.qore.network/tx/AB9AB4AE8CE8E65AB99AEF5DA4FA682696678075FC31685229E731C938BF0AE0?network=testnet) | 11097068 |
| 1 | TEST | PASS | [E3C3A9866FB6207C05209F21A386CC8ED44EC03ED0A065C5BF40E7B63CF02994](https://explore.qore.network/tx/E3C3A9866FB6207C05209F21A386CC8ED44EC03ED0A065C5BF40E7B63CF02994?network=testnet) | 11097088 |
| 2 | REQUEST | - | [58A8DAAA2D4E69AD9CFCB96BA87D02D20A081FFB68358D325DE2491456C101E0](https://explore.qore.network/tx/58A8DAAA2D4E69AD9CFCB96BA87D02D20A081FFB68358D325DE2491456C101E0?network=testnet) | 11097092 |
| 3 | RELEASE | APPROVE | [D45A63BD1F1F532AB30195C48334FB0F9F104279651862B8694DE029B41DBF9B](https://explore.qore.network/tx/D45A63BD1F1F532AB30195C48334FB0F9F104279651862B8694DE029B41DBF9B?network=testnet) | 11097097 |
| 4 | RECOVER | PASS | [0B117F94FCE3CB71B061E2A07C186BB8EF02473BEEDB6B63A9C5C69F866051BA](https://explore.qore.network/tx/0B117F94FCE3CB71B061E2A07C186BB8EF02473BEEDB6B63A9C5C69F866051BA?network=testnet) | 11097102 |

**Baseline case `baseline-demo`**

| # | Event | Result | Transaction | Block |
|---|---|---|---|---|
| 0 | DEPOSIT | - | [FE5E11F579005995C1CA24B5A5715A25BD8D097CF21662D910345B9FB86B2C3A](https://explore.qore.network/tx/FE5E11F579005995C1CA24B5A5715A25BD8D097CF21662D910345B9FB86B2C3A?network=testnet) | 11097186 |
| 1 | TEST | FAIL | [BE6C12C509C9FCA0785BE21D8727F3499CAFD21AB412D20152129F7F6F8CBFC3](https://explore.qore.network/tx/BE6C12C509C9FCA0785BE21D8727F3499CAFD21AB412D20152129F7F6F8CBFC3?network=testnet) | 11097189 |

Six key registrations (ML-DSA-87 and ML-KEM-1024 for each role) are listed in `evidence/RECEIPTS.md`.

## Testnet addresses (add these on the project page)
| Role | Address |
|---|---|
| vendor | `qor1wqgqequa7nyrtwt69ask92gsxmh03x0gltensg` |
| trustee | `qor1qys4hluc6jak435g7uw3hwfaw8qu02lwphdlya` |
| customer | `qor156u3atc04764r378yf329ypurfwslnhylmfye0` |

## Links
- Repository: https://github.com/ometere123/exeetqi
- Live site: https://exeetqi.netlify.app · Guided tour (no install): https://exeetqi.netlify.app/guide/ · Evidence: https://exeetqi.netlify.app/evidence/ · Standalone proof: https://exeetqi.netlify.app/proof.html
- Featured image: `docs/featured-image.png` (1200x630, 58 KB)

## Independent verification (copy-paste)
```bash
git clone https://github.com/ometere123/exeetqi.git && cd exeetqi && npm ci && npm run build
node packages/cli/dist/main.js verify evidence/meridian-demo --chain --reproduce
node packages/cli/dist/main.js verify evidence/baseline-demo --chain
```
Expected: recovery case D1 VALID, D2 VERIFIED, D3 VERIFIED, D4 ATTESTED, D5 REPRODUCED (exit 0); baseline D4 FAIL (exit 4). No wallets or funds needed.

## GitHub repository settings to apply (blocked for me: settings writes are not permitted through the available proxy)
- **Description:** Prove a software supplier's deposit actually restores: independent trustee test, post-quantum encryption, anchored on QoreChain. Verify with no keys.
- **Website:** https://exeetqi.netlify.app
- **Topics:** qorechain, post-quantum-cryptography, ml-kem, ml-dsa, software-escrow, business-continuity, typescript, nextjs, hackathon

## Three-minute video: narration and screen sequence
Measured: 361 words of narration. At a natural 150 words per minute that is about 144 seconds of speech (about 155 seconds at a slower 140), inside the 180-second limit with roughly 25 seconds left for on-screen actions, command output and pauses. Narrate while commands run; nothing needs to be rushed. Record the screen at 1440x900 with the terminal font at 18 px or larger.

| Time | Segment | Words | Screen | Narration |
|---|---|---|---|---|
| 0:00-0:20 | Hook | 53 | site home (https://exeetqi.netlify.app), slow push on the headline | Your business depends on a software supplier. If that supplier fails tomorrow, can you still run what you bought? A deposit only helps if it is complete and restorable, and you should be able to check that yourself. Exeetqi has an independent trustee test the deposit, and anchors the signed verdict on QoreChain. |
| 0:20-0:50 | Baseline: intact but incomplete | 61 | scroll to the two case files; hover the FAIL stamp; open /evidence/#baseline-demo and expand the D4 failure detail (it shows the failed pinned-fixture check) | Here are two real case files, both on QoreChain testnet. Case one: an encrypted archive that is missing a required config file. Every hash, signature and anchor is valid, so an integrity check passes it. The trustee opened it, validated it against the pinned manifest, found the file missing, and rejected it before running anything. Dimension four: fail, signed and anchored. |
| 0:50-1:20 | Deposit and independent test | 63 | terminal: `exeetqi --role S deposit ...` then `exeetqi --role T test ...` (or the pre-recorded run); then open an explorer receipt link from the Evidence page, point at the memo | Case two, the recovery. The vendor seals the Meridian Billing package to the trustee's registered post-quantum key, with a salted commitment bound in. The trustee, not the vendor, opens it, recomputes the digest, validates every file, runs the pinned fixture, and signs pass for those exact bytes. Each event is hybrid signed and anchored. On the explorer, the memo is the event hash. |
| 1:20-1:45 | It resists attack | 35 | terminal: `npx vitest run packages/core/test/adversarial.test.ts` scrolling the green list | A wrong account cannot open it. One flipped byte fails. A pass for a different digest is rejected. A hundred tests, forty of them adversarial, cover forged identities, forged anchors, malformed attestations and crash recovery. |
| 1:45-2:35 | The winning moment | 78 | terminal: `kill` the Meridian service and show curl refused; `request`; `release --yes`; `recover --original-url http://127.0.0.1:18180`; curl the restored copy on /invoices/INV-001 | Now the supplier disappears. I stop the original service, and you can see it refuse connections: it is gone. The customer signs a request citing the trustee's pass. The trustee reviews and releases, a manual act, re-encrypting to the customer's own registered key. The customer opens it and restores it, and the restored service answers invoice one, eighty five dollars. The recovery is anchored too. The check that the original was stopped is the customer's own signed statement. |
| 2:35-3:00 | Verify with no keys | 71 | terminal: `exeetqi verify evidence/meridian-demo --chain --reproduce`; then /limits/ | Anyone can verify with no keys. Five dimensions, reported separately: maths, identity, anchoring, trustee attestation, and independent reproduction, where the verifier re-runs the public fixture itself. Offline they read unverified, never a false pass. Our limits are stated: the trustee can decrypt early, the chain anchors statements and timing but does not prove execution, metadata is public, and this is testnet with a synthetic fixture. Exeetqi: survive your supplier, with evidence. |

**Before recording:** run `npm ci && npm run build`; set `NODE_USE_ENV_PROXY=1` only if behind a proxy; have the three profiles funded and registered (or use the pre-confirmed receipts on the Evidence page and say so on screen); open the site and an explorer receipt in tabs; start Meridian on port 18180 before the winning-moment segment. If the testnet stalls while recording, show a previously confirmed receipt, say so, and run the local restore live.

## Final submission checklist
- [x] Public repository, Apache-2.0, README with problem, solution, architecture, stack, kits credited, install, usage, tx hashes, limits
- [x] Featured image, real evidence, hosted site and proof page, verification instructions, clean-room run documented
- [ ] Register on build.qorechain.io with GitHub, X and a QoreX testnet address (your login)
- [ ] Create the project (category Encrypted Apps); paste the title, descriptions and links above; upload `docs/featured-image.png`
- [ ] Add the three addresses; press "Check again"
- [ ] Apply the repository description, website and topics above (needs your GitHub settings access)
- [ ] Record and upload the video (3 minutes or less) using the script above
- [ ] Submit before 18:00 UTC on 2 Dec; save the confirmation
