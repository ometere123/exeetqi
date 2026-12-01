# Genuine testnet receipts (qorechain-diana), run 2026-12-01 ~16:25-16:28 UTC

Explorer links open the QoreChain explorer's **testnet** view (`?network=testnet`; the explorer's default view is mainnet and cannot find these hashes). Each shows status `success`, the block, the time and the memo `exq1:<full event hash>`.

## Key registrations (`exeetqi register`)
| Role | Key | Transaction | Block |
|---|---|---|---|
| vendor | ML-DSA-87 | [`239B4E5AD014…893169`](https://explore.qore.network/tx/239B4E5AD0145EBAA566D87740F4EA15E96BBCAB3650140B9EF41A5EBD893169?network=testnet) | 11097044 |
| vendor | ML-KEM-1024 | [`4FB15CB8BE2C…3A47E5`](https://explore.qore.network/tx/4FB15CB8BE2C5F077F1158FF7EF4201056856EF28689DC9527B3009B453A47E5?network=testnet) | 11097046 |
| trustee | ML-DSA-87 | [`6CB80890C3E4…7F3828`](https://explore.qore.network/tx/6CB80890C3E4456271AF1337F60770632220AC11D56693C9E7CD0AFAF47F3828?network=testnet) | 11097050 |
| trustee | ML-KEM-1024 | [`83E090832FFE…03CFE6`](https://explore.qore.network/tx/83E090832FFE0F443007ABD5A14515E5370C3C85807F134144B2ADC77403CFE6?network=testnet) | 11097052 |
| customer | ML-DSA-87 | [`5778C377D97A…E5154C`](https://explore.qore.network/tx/5778C377D97A993C30E19611EA07BDF717EE0C6F7A46208A10A3454B7FE5154C?network=testnet) | 11097055 |
| customer | ML-KEM-1024 | [`CC0B745F5D96…A82603`](https://explore.qore.network/tx/CC0B745F5D96879BC6B6498F2A6D7ABA2C8C9A37A4EDCDD459B9B60BFBA82603?network=testnet) | 11097057 |

## Case `meridian-demo`: restored with the original service stopped
| # | Event | Result | Transaction | Block | Block time (UTC) |
|---|---|---|---|---|---|
| 0 | DEPOSIT | - | [`AB9AB4AE8CE8…BF0AE0`](https://explore.qore.network/tx/AB9AB4AE8CE8E65AB99AEF5DA4FA682696678075FC31685229E731C938BF0AE0?network=testnet) | 11097068 | 2026-12-01T16:25:51Z |
| 1 | TEST | PASS | [`E3C3A9866FB6…F02994`](https://explore.qore.network/tx/E3C3A9866FB6207C05209F21A386CC8ED44EC03ED0A065C5BF40E7B63CF02994?network=testnet) | 11097088 | 2026-12-01T16:26:20Z |
| 2 | REQUEST | - | [`58A8DAAA2D4E…C101E0`](https://explore.qore.network/tx/58A8DAAA2D4E69AD9CFCB96BA87D02D20A081FFB68358D325DE2491456C101E0?network=testnet) | 11097092 | 2026-12-01T16:26:26Z |
| 3 | RELEASE | APPROVE | [`D45A63BD1F1F…1DBF9B`](https://explore.qore.network/tx/D45A63BD1F1F532AB30195C48334FB0F9F104279651862B8694DE029B41DBF9B?network=testnet) | 11097097 | 2026-12-01T16:26:33Z |
| 4 | RECOVER | PASS | [`0B117F94FCE3…6051BA`](https://explore.qore.network/tx/0B117F94FCE3CB71B061E2A07C186BB8EF02473BEEDB6B63A9C5C69F866051BA?network=testnet) | 11097102 | 2026-12-01T16:26:41Z |

## Case `baseline-demo`: intact but incomplete bundle, rejected by the trustee before execution (TEST FAIL at the pinned-fixture check; the app was not launched)
| # | Event | Result | Transaction | Block | Block time (UTC) |
|---|---|---|---|---|---|
| 0 | DEPOSIT | - | [`FE5E11F57900…6B2C3A`](https://explore.qore.network/tx/FE5E11F579005995C1CA24B5A5715A25BD8D097CF21662D910345B9FB86B2C3A?network=testnet) | 11097186 | 2026-12-01T16:28:43Z |
| 1 | TEST | FAIL | [`BE6C12C509C9…8CBFC3`](https://explore.qore.network/tx/BE6C12C509C9FCA0785BE21D8727F3499CAFD21AB412D20152129F7F6F8CBFC3?network=testnet) | 11097189 | 2026-12-01T16:28:47Z |

Every event is a hybrid-signed self-transfer with memo `exq1:<full 64-hex event hash>` (69 bytes; the chain allows 256); the chain emits `pqc_hybrid_verify status=verified` for each.

Verify with no keys: `exeetqi verify evidence/meridian-demo --chain --reproduce` (roster: `config/demo-roster.json`). Result at generation: D1 VALID, D2 VERIFIED, D3 VERIFIED, D4 ATTESTED, D5 REPRODUCED; baseline: D1 VALID, D2 VERIFIED, D3 VERIFIED, D4 FAIL, D5 NOT RUN. 20 of 20 fixture runs passed (median 117 ms, max 148 ms).
