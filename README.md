# Exeetqi

Post-quantum software-continuity assurance. A **vendor** packs a recovery bundle and encrypts it (QoreSeal, ML-KEM-1024 + X25519 hybrid) to a registered **trustee**. The trustee independently decrypts and tests the exact deposited package and anchors a signed PASS or FAIL. If the vendor fails, the **customer** requests release; the trustee re-seals to the customer, who restores the service. Every step is a signed, salted, hash-chained event anchored on QoreChain testnet `qorechain-diana`. Anyone can verify the evidence with no keys.

**Category:** QoreChain Developer Fest, Encrypted Apps. **Status:** build in progress; see `BUILD-STATUS.md` for what has genuinely been run. Nothing in this repository claims a result that has not been executed.

## Kits used
| Kit | Version | Use |
|---|---|---|
| `@qorechain/qoreseal` | 0.1.0 | ML-KEM-1024 + X25519 envelopes bound to a chain and purpose; recipient cards |
| `@qorechain/qoresign` | 0.2.0 | hybrid secp256k1 + ML-DSA-87 signing; event statements; hybrid-signed transactions |
| `@qorechain/qoresign/network` | 0.2.0 | key status, simulation, broadcast |

## Install and build
```
git clone <this repository> && cd exeetqi
npm ci && npm run build
node packages/cli/dist/main.js --help        # or: npx exeetqi --help after npm link
```
Node 22. No backend, no database.

## Quick tour (testnet)
```
exeetqi --role S init            # each role has an isolated profile; keys stay outside the repo
exeetqi --role S register        # ML-DSA-87 key then ML-KEM-1024 key on chain, signed recipient card
exeetqi --role S prepare --fixture fixtures/meridian
exeetqi --role S --vault demo-exchange deposit --bundle <file> --case meridian-demo --trustee <qor1...> --yes
exeetqi --role T --vault demo-exchange import demo-exchange/meridian-demo --case meridian-demo
exeetqi --role T --vault demo-exchange test --case meridian-demo
exeetqi --role C --vault demo-exchange request --case meridian-demo --reason "supplier unavailable"
exeetqi --role T --vault demo-exchange release --case meridian-demo --decision approve --yes
exeetqi --role C --vault demo-exchange recover --case meridian-demo --out restored --original-url http://127.0.0.1:18180
exeetqi verify demo-exchange/meridian-demo --chain --reproduce
exeetqi report demo-exchange/meridian-demo --chain --reproduce --html --out proof.html
```
`scripts/demo.sh` runs this end to end. Profiles read the keystore passphrase from `--passphrase-file` or `EXQ_PASSPHRASE`.

## Five verification dimensions (reported separately, never one badge)
D1 maths valid, D2 registered identity, D3 chain anchoring, D4 trustee-attested restoration, D5 independently reproduced. Offline, D2/D3 read UNVERIFIED (never failed, never verified); D5 needs `--reproduce`. Exit codes: 0 ok, 2 validation, 3 authorization/policy, 4 cryptographic or integrity failure, 5 chain unavailable or pending, 6 restoration failure.

## Limits (also printed in every report)
- The trustee can decrypt the package before release; release is manual and early decryption is disclosed, not prevented.
- Metadata is public: addresses, timing, sizes, hashes.
- Synthetic Meridian Billing fixture only; a restore of it does not prove production recoverability.
- "Valid through head X" does not prove no other events exist.
- Attribution is to pinned addresses, not legal identities.
- Not legal escrow, not a DORA compliance product, not a sandbox for arbitrary code (only the hash-pinned fixture runs).
- Key loss loses data. Local files can be deleted but published ciphertext and anchors cannot.

## Layout
`packages/core` (library), `packages/cli`, `packages/report` (proof.html generator), `fixtures/meridian`, `config/demo-roster.json` (pinned roster, public addresses), `docs/`. See `ARCHITECTURE.md` and `THREAT-MODEL.md`.

## License
Apache-2.0.
