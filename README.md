# Exeetqi

Post-quantum software-continuity assurance. A **vendor** packs a recovery bundle and encrypts it (QoreSeal, ML-KEM-1024 + X25519 hybrid) to a registered **trustee**. The trustee independently decrypts and tests the exact deposited package and anchors a signed PASS or FAIL. If the vendor fails, the **customer** requests release; the trustee re-seals to the customer, who restores the service. Every step is a signed, salted, hash-chained event anchored on QoreChain testnet `qorechain-diana`. Anyone can verify the evidence with no keys.

**Category:** QoreChain Developer Fest, Encrypted Apps.
**Live site:** https://exeetqi.netlify.app (static export of the evidence below) · **Standalone proof report:** https://exeetqi.netlify.app/proof.html
**Status:** the full lifecycle has run on `qorechain-diana`; the genuine receipts are in `evidence/RECEIPTS.md`, and `BUILD-STATUS.md` lists exactly what has and has not been run.

## Testnet addresses used
| Role | Address |
|---|---|
| vendor | `qor1wqgqequa7nyrtwt69ask92gsxmh03x0gltensg` |
| trustee | `qor1qys4hluc6jak435g7uw3hwfaw8qu02lwphdlya` |
| customer | `qor156u3atc04764r378yf329ypurfwslnhylmfye0` |

## Verify the published evidence (no keys needed)
```
npm ci && npm run build
node packages/cli/dist/main.js verify evidence/meridian-demo                      # offline: D1 VALID, D4 ATTESTED, D2/D3 UNVERIFIED, D5 NOT RUN
NODE_USE_ENV_PROXY=1 node packages/cli/dist/main.js verify evidence/meridian-demo --chain --reproduce   # D2/D3 VERIFIED, D5 REPRODUCED
```
(`NODE_USE_ENV_PROXY=1` is only needed behind an HTTP proxy that Node's built-in fetch would otherwise ignore.)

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

## Credits (libraries, kits and tools used)
QoreChain kits: `@qorechain/qoreseal` 0.1.0, `@qorechain/qoresign` 0.2.0 (Apache-2.0). The register-and-encrypt flow follows the organizers' public workshop example (`qorechain/build-before-qday`, workshop-3/01-qoreseal), which was read for the SDK's real call shapes. Libraries: cosmjs (Apache-2.0), cosmjs-types, @scure/bip39 (MIT), canonicalize (RFC 8785, Apache-2.0), zod (MIT), commander (MIT), vitest (MIT), tsx (MIT), TypeScript (Apache-2.0), Playwright (Apache-2.0) and axe-core (MPL-2.0) for browser checks. Website: Next.js (MIT), React (MIT), Tailwind CSS (MIT), shadcn/ui button and collapsible patterns (MIT) over Radix UI (MIT), Lucide icons (ISC). Fonts embedded as subsets: Archivo and Martian Mono (SIL OFL 1.1; licences in `packages/report/assets/fonts/`).

## License
Apache-2.0.
