# Exeetqi

The expansion branch adds a [QoreX connection preview and recipient-bound custody for your own files](docs/web/OPERATIONAL-EXPANSION.md).

**Your software supplier fails. Can you still run the product, and can you prove it today?**
Exeetqi lets an independent trustee *run* a vendor's encrypted recovery package, anchor the verdict on QoreChain, and later release it to the customer, who restores it. Anyone can verify the whole story with no keys.

[**Live site**](https://exeetqi.netlify.app) · [**Evidence (two real cases)**](https://exeetqi.netlify.app/evidence/) · [**Standalone proof report**](https://exeetqi.netlify.app/proof.html) · [**Verify it yourself**](#verify-it-yourself-no-keys-no-wallets) · [Receipts](evidence/RECEIPTS.md) · [Threat model](THREAT-MODEL.md)

QoreChain Developer Fest · category **Encrypted Apps** · testnet `qorechain-diana` · Apache-2.0

![Two real case files: one archive intact but incomplete and rejected by the trustee before execution, one restored by the customer with the original service stopped](docs/img/case-files.png)

Both cases above are **real, on-chain, and published**. They share a chain, a verifier and a vendor. The only difference: Case 01's bundle is missing a required configuration file (`data.json`). Every hash, signature and anchor in Case 01 is valid, so a plain "is the encrypted archive intact?" check passes it. The trustee independently opened and validated the package against the pinned fixture manifest, found the required file missing and **rejected it before execution**: the application was never launched, and the signed record shows a failed `pinned-fixture` check and none of the runtime checks. Case 02 passes validation, runs the pinned fixture, and later the customer restores it with the original service stopped. The difference between *intact* and *complete*, recorded as a signed, anchored statement, is the product.

## The problem

When a software supplier fails, its customers need the product to keep running. A deposit held in escrow only helps if the deposited package is complete and restorable, and the people relying on it need evidence they can check themselves.

Escrow and deposit-verification services already exist, and some of them test deposits. Exeetqi does not claim that nobody does this. This prototype explores a different delivery of the same assurance: **portable, independently verifiable, post-quantum recovery evidence tied to exact package digests and blockchain anchors**. The commercial hypothesis, which is unvalidated, is that buyers value evidence they can verify without relying on a provider's platform.

| Property | How Exeetqi provides it |
|---|---|
| Confidentiality toward the right recipient | The deposit envelope is encrypted to the trustee's registered ML-KEM-1024 + X25519 keys; the release envelope is encrypted to the designated customer's registered keys. Who can read what is in the table below. |
| A verdict about the exact bytes | The trustee's signed TEST names the content digest, deposit commitment and test-spec digest; testing one package cannot make another look ready. |
| Evidence that does not live on a provider's platform | Signed, hash-chained events anchored by hybrid-signed transactions; a free CLI verifies them with no keys. |
| A recorded restoration | The customer's recovery is a signed event that includes a check that the original service was stopped (the customer's own statement; see limits). |

**Who can read what.** The vendor already has the plaintext (it created the package). The trustee can decrypt the deposit envelope at any time, including before any release, and may retain the plaintext or the key; release is a manual act, not a technical lock. The customer can decrypt only the release envelope, which exists only after the trustee re-encrypts to the customer's registered key. Everyone else sees ciphertext, hashes and public metadata and cannot decrypt.

**What the published digests do and do not hide.** The deterministic `contentDigest` is published in the events. It reveals no content, but anyone who holds or can guess the exact package bytes can confirm they match, so it is a confirmation test for low-entropy or guessable packages. The salted deposit commitment is bound into the ciphertext as authenticated data; it is not a substitute for hiding the digest.

## How it works

![Exeetqi lifecycle](docs/img/lifecycle.svg)

| Step | Who | Command | What is recorded |
|---|---|---|---|
| 1 Prepare | vendor | `prepare` | canonical bundle, deterministic content digest, local smoke test |
| 2 Deposit | vendor | `deposit` | payload sealed to the trustee with the **salted commitment as authenticated data**; DEPOSIT event |
| 3 Test | trustee | `test` | opens, recomputes digest and commitment, checks every file against the pinned fixture manifest and, only if that matches, runs the hash-pinned fixture; TEST PASS (full check vector) or FAIL (the failed stage). A package that fails an early stage is rejected **before execution** |
| 4 Request | customer | `request` | signed request naming the PASS, a nonce and a reason |
| 5 Release | trustee | `release --yes` | manual approval, re-open, re-check, **re-seal to the customer's registered key**; DECLINE is terminal |
| 6 Recover | customer | `recover --original-url …` | open, restore, pinned checks; the original service must be stopped (required unless explicitly skipped, in which case the event makes no such claim); RECOVER PASS/FAIL |
| 7 Verify | anyone | `verify`, `report` | five dimensions, offline or against the chain. **D5 re-runs the public fixture on the verifier's machine; it is separate from the customer's release, decryption and restore.** |

### The five verification dimensions (never one badge)
D1 maths valid · D2 registered identity · D3 chain anchoring · D4 trustee-attested restoration (the trustee's signed claim) · D5 independently reproduced (the verifier re-runs the public fixture; separate from the customer's restore). Offline, D2 and D3 read **UNVERIFIED** (never "failed", never "verified"); D5 needs `--reproduce`. Solid = verified against external ground truth; ringed = computed or claimed; hatched red = FAIL; dashed = not checked; dotted = not run. Status is shape + text + icon; colour is redundant.

## Why QoreChain is essential

| QoreChain capability | What Exeetqi needs it for | Without it |
|---|---|---|
| **ML-DSA-87 identity registry** (`MsgRegisterPQCKeyV2`) | who signed each event, checked against the registered key | self-asserted signers |
| **ML-KEM-1024 registry** (`MsgRegisterKEMKey`) | encrypt to an *address* without any out-of-band key exchange | recipient-bound post-quantum confidentiality is lost |
| **Hybrid-signed transactions** (secp256k1 + ML-DSA-87) | each event's anchor, with `pqc_hybrid_verify` emitted by the chain | no independent timing; no attributable anchor |
| **Public REST, free testnet** | anyone re-reads a transaction by hash; no service of ours in the loop | evidence would depend on our hosting |
| **QoreSeal / QoreSign** (npm kits) | envelopes, recipient cards, message signatures | custom crypto, which we explicitly refuse to write |

By design there is **no smart contract, backend or database**: the chain's registries and transaction history are the source of truth for identity and ordering; files are the source of truth for content.

## Real receipts (testnet `qorechain-diana`, 2026-12-01)

Participants: vendor `qor1wqgqequa7nyrtwt69ask92gsxmh03x0gltensg` · trustee `qor1qys4hluc6jak435g7uw3hwfaw8qu02lwphdlya` · customer `qor156u3atc04764r378yf329ypurfwslnhylmfye0`. Roster pinned in [`config/demo-roster.json`](config/demo-roster.json).

**Case 02: `meridian-demo`, restored with the original service stopped** · [report.json](evidence/report.json) · [proof.html](evidence/proof.html)

| # | Event | Result | Transaction | Block | Block time (UTC) |
|---|---|---|---|---|---|
| 0 | DEPOSIT | - | [`AB9AB4AE8CE8…BF0AE0`](https://explore.qore.network/tx/AB9AB4AE8CE8E65AB99AEF5DA4FA682696678075FC31685229E731C938BF0AE0?network=testnet) | 11097068 | 2026-12-01T16:25:51Z |
| 1 | TEST | PASS | [`E3C3A9866FB6…F02994`](https://explore.qore.network/tx/E3C3A9866FB6207C05209F21A386CC8ED44EC03ED0A065C5BF40E7B63CF02994?network=testnet) | 11097088 | 2026-12-01T16:26:20Z |
| 2 | REQUEST | - | [`58A8DAAA2D4E…C101E0`](https://explore.qore.network/tx/58A8DAAA2D4E69AD9CFCB96BA87D02D20A081FFB68358D325DE2491456C101E0?network=testnet) | 11097092 | 2026-12-01T16:26:26Z |
| 3 | RELEASE | APPROVE | [`D45A63BD1F1F…1DBF9B`](https://explore.qore.network/tx/D45A63BD1F1F532AB30195C48334FB0F9F104279651862B8694DE029B41DBF9B?network=testnet) | 11097097 | 2026-12-01T16:26:33Z |
| 4 | RECOVER | PASS | [`0B117F94FCE3…6051BA`](https://explore.qore.network/tx/0B117F94FCE3CB71B061E2A07C186BB8EF02473BEEDB6B63A9C5C69F866051BA?network=testnet) | 11097102 | 2026-12-01T16:26:41Z |

**Case 01: `baseline-demo`, intact but incomplete: rejected by the trustee before execution** · [report.json](evidence/baseline-report.json) · [proof.html](evidence/baseline-proof.html)

| # | Event | Result | Transaction | Block | Block time (UTC) |
|---|---|---|---|---|---|
| 0 | DEPOSIT | - | [`FE5E11F57900…6B2C3A`](https://explore.qore.network/tx/FE5E11F579005995C1CA24B5A5715A25BD8D097CF21662D910345B9FB86B2C3A?network=testnet) | 11097186 | 2026-12-01T16:28:43Z |
| 1 | TEST | FAIL | [`BE6C12C509C9…8CBFC3`](https://explore.qore.network/tx/BE6C12C509C9FCA0785BE21D8727F3499CAFD21AB412D20152129F7F6F8CBFC3?network=testnet) | 11097189 | 2026-12-01T16:28:47Z |

**Key registrations**

| Role | Key | Transaction | Block |
|---|---|---|---|
| vendor | ML-DSA-87 | [`239B4E5AD014…893169`](https://explore.qore.network/tx/239B4E5AD0145EBAA566D87740F4EA15E96BBCAB3650140B9EF41A5EBD893169?network=testnet) | 11097044 |
| vendor | ML-KEM-1024 | [`4FB15CB8BE2C…3A47E5`](https://explore.qore.network/tx/4FB15CB8BE2C5F077F1158FF7EF4201056856EF28689DC9527B3009B453A47E5?network=testnet) | 11097046 |
| trustee | ML-DSA-87 | [`6CB80890C3E4…7F3828`](https://explore.qore.network/tx/6CB80890C3E4456271AF1337F60770632220AC11D56693C9E7CD0AFAF47F3828?network=testnet) | 11097050 |
| trustee | ML-KEM-1024 | [`83E090832FFE…03CFE6`](https://explore.qore.network/tx/83E090832FFE0F443007ABD5A14515E5370C3C85807F134144B2ADC77403CFE6?network=testnet) | 11097052 |
| customer | ML-DSA-87 | [`5778C377D97A…E5154C`](https://explore.qore.network/tx/5778C377D97A993C30E19611EA07BDF717EE0C6F7A46208A10A3454B7FE5154C?network=testnet) | 11097055 |
| customer | ML-KEM-1024 | [`CC0B745F5D96…A82603`](https://explore.qore.network/tx/CC0B745F5D96879BC6B6498F2A6D7ABA2C8C9A37A4EDCDD459B9B60BFBA82603?network=testnet) | 11097057 |

Each event's memo is `exq1:<full 64-hex event hash>` (69 bytes; the chain allows 256) on a hybrid-signed self-transfer, and the chain emits `pqc_hybrid_verify status=verified` for it.

![Proof report: recovered case](docs/img/proof-recovered.png)
![Proof report: the failing baseline, with expected vs actual](docs/img/proof-baseline-fail.png)

## Verify it yourself (no keys, no wallets)

You need Node 22. Nothing below touches the participants' wallets, and none of it needs funds.

```bash
git clone https://github.com/ometere123/exeetqi.git && cd exeetqi
npm ci && npm run build

# 1. offline: D1 VALID, D4 ATTESTED, D2/D3 UNVERIFIED, D5 NOT RUN (exit 0)
node packages/cli/dist/main.js verify evidence/meridian-demo

# 2. against the live chain + re-run the public fixture: all five dimensions (exit 0)
node packages/cli/dist/main.js verify evidence/meridian-demo --chain --reproduce

# 3. the failing baseline: trustee FAIL, D4 FAIL (exit 4)
node packages/cli/dist/main.js verify evidence/baseline-demo --chain

# 4. generate the standalone proof.html and report.json from live verification
node packages/cli/dist/main.js report evidence/meridian-demo --chain --reproduce --html --out proof.html
node packages/cli/dist/main.js report evidence/meridian-demo --chain --reproduce --out report.json

# 5. build the website from the same evidence (refuses to build without it)
npm run build:site
```

`--chain` needs network access to `https://api-testnet.qore.host`. Behind an HTTP proxy that Node's built-in `fetch` ignores, prefix commands with `NODE_USE_ENV_PROXY=1`. Note on hosting: Netlify appends one small script tag to every HTML file it serves, so the hosted `proof.html` differs from the repository copy by those bytes (the page's content-security policy blocks that script); for the byte-exact offline report use the repository file or the non-HTML download `https://exeetqi.netlify.app/evidence/proof.html.download` (saved as `proof.html`); everything else (JSON, receipts, ciphertext) is served byte-for-byte. Exit codes: `0` ok, `2` validation, `3` authorization or policy, `4` cryptographic or integrity failure, `5` chain unavailable, pending, or a requested verification left incomplete, `6` restoration failure.

**Clean-room result.** The steps above were run from a fresh `git clone` of this repository, with no wallets, no keystore and an empty home directory: `npm ci`, build, 100 tests, three type-checks, offline verify, live verify with reproduction, the baseline verify, report generation and the static site build all passed. Details: [FINAL-RELEASE-REPORT.md](FINAL-RELEASE-REPORT.md).

### Run your own full lifecycle (needs testnet funds)

```bash
export EXQ_HOME=~/.config/exeetqi EXQ_PASSPHRASE='choose-a-long-passphrase' EXQ_EXCHANGE=./demo-exchange
alias exeetqi='node packages/cli/dist/main.js'
for r in S T C; do exeetqi --role $r init; done      # prints each address; keys stay outside the repo
# fund the three addresses from the QoreChain testnet faucet, then write your roster:
#   { "parties": [ {"role":"vendor","address":"qor1...","fingerprint":"<from whoami>"}, {"role":"trustee",...}, {"role":"customer",...} ] }
export EXQ_ROSTER=./my-roster.json
for r in S T C; do exeetqi --role $r whoami; exeetqi --role $r register; done
bash scripts/demo.sh                                  # the whole lifecycle, step by step, on chain
```

## Security guarantees and trust assumptions

| Guarantee | How | Test |
|---|---|---|
| Observers cannot decrypt; the deposit opens for the registered trustee and the release for the registered customer (the vendor already has the plaintext; the trustee can decrypt early) | ML-KEM-1024 + X25519 to registry keys; purpose and AAD bound | wrong key, wrong aad, wrong purpose, flipped byte: all refused |
| The tested package is the deposited package | trustee names content digest, deposit commitment and test-spec digest; AAD = commitment | a TEST naming digest B cannot make A ready |
| Events cannot be forged, reordered or replayed | domain-separated hash, signer-role and roster pin, `prevEventHash`, legal transitions | per-event identity and role tests |
| An anchor is genuine | tx by hash: code 0, exact memo, expected sender, height, `pqc_hybrid_verify` | forged anchors refused on import |
| A crash never double-spends or double-signs | journal written *before* broadcast; resume looks up the stored hash | lost-response and lost-before-send tests |
| Release is deliberate | `--yes` required; request signature and commitment re-checked | altered request: release refused |

**Trust assumptions, stated plainly.** The trustee *can* decrypt before release and may retain plaintext; release is a manual act, not a technical lock. Metadata is public: addresses, timing, sizes, hashes, and the deterministic content digest (a confirmation test for guessable packages). A restore of the synthetic Meridian fixture does not prove production recoverability. "Valid through head X" does not prove no other events exist. Attribution is to pinned addresses, not legal identities. D2 compares signing keys with the key registered **now**, not at signing time. **The blockchain anchors authenticated statements and their timing; it does not prove that a test was physically executed or that the trustee is organizationally independent.** The original-service-stopped check is the customer's own signed statement. Independent reproduction (D5) is a separate operation by the verifier.

### Final adversarial reviews (all fixed, regression-tested)
Round 1 (30 tests): identity was checked once per signer instead of for every event; a trustee PASS did not have to carry the complete check vector; supplied ciphertext was not compared with anchored envelope hashes; imported anchor metadata was trusted without a chain check; lifecycle fields (deposit identity, digests, commitment, roles, recipients) were under-checked; the baseline path accepted arbitrary content; concurrent commands could race the journal; inputs lacked size bounds; the standalone page had no CSP.
Round 2 (final precision review): the original-service-stopped check is now required for `recover` (or explicitly skipped and then not claimed); the customer RECOVER check vector and test spec are validated; duplicate check identifiers are rejected; REQUEST evidence (deposit, PASS reference, nonce, signed text) must be complete and consistent; a malformed trustee PASS cannot authorize a request or release even with a valid anchor; an explicitly requested `--chain` or `--reproduce` verification that leaves required evidence unverified exits 5, not 0; the journal and the verifier apply the same hybrid-verification rule; two processes cannot drive the same operation; chain and roster consistency is enforced. These are source-review observations that were tested and fixed, not demonstrated exploits. See [FINAL-RELEASE-REPORT.md](FINAL-RELEASE-REPORT.md).

## Quality evidence

| Check | Result |
|---|---|
| Automated tests | **100 pass**: 24 lifecycle (real cryptography, test-only mock ledger), 40 adversarial (two review rounds), 36 contract/report |
| Type-check | `tsc` clean for core, report, CLI and site |
| Live chain | 6 registrations, 7 anchored events (5 + 2); the customer's recovery records that the original service was stopped (their own signed statement) |
| Fixture stability | 20 of 20 runs, median 117 ms, max 148 ms (limit 60 s) |
| Browser, proof.html | 7 states × 5 widths: 0 external requests, 0 axe violations, 0 overflow, 0 undersized targets, print PDFs |
| Browser, website | 7 routes × 5 widths + mobile-menu, case-tab and seat-tab tests: same results |
| Secret scan | tracked files and full history searched for the participants' recovery phrases and private-key markers (none); keys live outside the repo and the keystore is refused inside any git work tree |

The mock-ledger tests are *not* chain evidence; the chain evidence is [`evidence/`](evidence/). Lighthouse was not run (unavailable in the build environment).

## Repo map

| Capability | Code |
|---|---|
| Canonical bundle, digests, commitments | [`packages/core/src/bundle.ts`](packages/core/src/bundle.ts), [`events.ts`](packages/core/src/events.ts) |
| Seal / open, registration, cards | [`lifecycle.ts`](packages/core/src/lifecycle.ts), [`register.ts`](packages/core/src/register.ts) |
| Journal, anchoring, resume | [`journal.ts`](packages/core/src/journal.ts), [`anchor.ts`](packages/core/src/anchor.ts) |
| Pinned fixture runner | [`runner.ts`](packages/core/src/runner.ts), [`fixtures/meridian`](fixtures/meridian) |
| Five-dimension verifier | [`verify.ts`](packages/core/src/verify.ts), contract [`contract.ts`](packages/core/src/contract.ts) |
| CLI | [`packages/cli/src/main.ts`](packages/cli/src/main.ts) |
| proof.html generator | [`packages/report`](packages/report) |
| Website (Next.js static export) | [`site`](site), design record in [`docs/web`](docs/web) |
| Tests | `packages/*/test` |

## Commercial path (hypotheses, not claims)

**Implemented in this hackathon:** everything above, on testnet, for one public synthetic fixture. **Not claimed:** customers, revenue, usage, legal escrow, regulatory certification, arbitrary-application recovery, or guaranteed disaster recovery.

**Who it is for (hypothesis):** SaaS vendors whose enterprise buyers ask for continuity evidence during procurement, and the buyers who must justify depending on a single supplier. **Why post-quantum matters here:** deposited source and credentials are long-lived intellectual property; recipient-bound ML-KEM protects against harvest-now-decrypt-later. **Why independent restoration evidence matters:** it turns "we deposited something" into "a third party restored exactly this package, and here is the signed record anyone can check".

**Proposed, not built:** scheduled re-tests with a freshness window, isolated cloud verification and per-stack recovery adapters, multi-trustee or threshold release, procurement integrations, and a public evidence-format standard. See the [Limits page](https://exeetqi.netlify.app/limits/).

## Credits

QoreChain kits: `@qorechain/qoreseal` 0.1.0 and `@qorechain/qoresign` 0.2.0 (Apache-2.0); the register-and-encrypt flow follows the organizers' public workshop example (`qorechain/build-before-qday`, workshop-3/01-qoreseal). Libraries: cosmjs (Apache-2.0), cosmjs-types, @scure/bip39 (MIT), canonicalize (RFC 8785, Apache-2.0), zod (MIT), commander (MIT), vitest (MIT), tsx (MIT), TypeScript (Apache-2.0), Playwright (Apache-2.0) and axe-core (MPL-2.0) for browser checks. Website: Next.js (MIT), React (MIT), Tailwind CSS (MIT), shadcn/ui button/collapsible/dialog/tabs patterns (MIT) over Radix UI (MIT), Lucide icons (ISC). Fonts embedded as subsets: Archivo and Martian Mono (SIL OFL 1.1; licences in `packages/report/assets/fonts/`).

## License
Apache-2.0. See [LICENSE](LICENSE).
