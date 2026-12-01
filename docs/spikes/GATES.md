# Feasibility gates (real results only)

| Gate | Result |
|---|---|
| VR-12 registration/eligibility | NOT PASSED: registration needs GitHub + X + QoreX address linked on build.qorechain.io (rules page, read 2026-12-01). Human action. |
| VR-01 QoreSeal | PASS (offline, `packages/core/spikes/t01-offline.mjs`): `@qorechain/qoreseal@0.1.0` installs from npm; seal/open round trip; wrong aad, wrong purpose, flipped byte -> DECRYPTION_FAILED; wrong keys -> NOT_A_RECIPIENT. |
| VR-04 QoreSign messages | PASS offline: `@qorechain/qoresign@0.2.0` signMessage/verifyMessage round trip; altered text -> CLASSICAL_SIGNATURE_INVALID. `verifyMessageWithChain` exists; live use pending funded keys. |
| VR-05 memo size | PASS on parameters: chain `max_memo_characters` = 256 (GET /cosmos/auth/v1beta1/params); the 69-byte `exq1:<64 hex>` memo fits. Broadcast + read-back pending funding. |
| VR-06 tx lookup by hash | REST path `/cosmos/tx/v1beta1/txs/{hash}` is what the workshop example uses; to confirm live. |
| VR-02/03 registry, cards | Pending funding (workshop example register flow implemented in `register.ts`). |
| VR-10 faucet | Needs sign-in at dashboard.qorechain.io/faucet; human. |
| VR-11 20-run stability | Pending (runner implemented; run on real fixture). |
Network: sandbox allowlist extended (with approval) to api-testnet.qore.host, rpc-testnet.qore.host, docs/build/explore hosts. Testnet node info read live: network qorechain-diana, height ~11.09M.

## Live read-path check (2026-12-01, packages/core/spikes/t02-live-reads.mts)
Against `https://api-testnet.qore.host` with the real `RestChain`: `accountInfo`, `pqKey`, `kemKey` for the (unfunded) vendor address return not-found/unregistered, and `getTx` of an unknown hash returns null, so the not-found paths behave. Environment note: in this sandbox Node's built-in `fetch` ignores the proxy; run with `NODE_USE_ENV_PROXY=1` (Node >= 22.21). This is a sandbox requirement, not a product requirement.

## Live results (2026-12-01, qorechain-diana, existing funded profiles)
| Gate | Result |
|---|---|
| VR-02/03 registry + cards | PASS: all three accounts registered ML-DSA-87 then ML-KEM-1024 (6 txs, first attempt); signed cards verify against on-chain keys when sealing. |
| VR-04 live | PASS: event statements signed with `signMessage`; D2 compares embedded keys with `fetchPqKeyStatus` registry keys. |
| VR-05 | PASS: hybrid-signed self-transfer with 69-byte memo `exq1:<64 hex>`, code 0, read back by hash; memo equals event hash, sender equals actor; chain emits `pqc_hybrid_verify` (status verified). |
| VR-06 | PASS: REST `/cosmos/tx/v1beta1/txs/{hash}` returns code, height, timestamp, memo, events. |
| VR-11 | PASS: 20/20 fixture runs (median 117 ms, max 148 ms; limit 60 s). |
| End to end | PASS: deposit -> trustee TEST PASS -> request -> release APPROVE -> customer RECOVER PASS with the original service stopped; 5 anchored events. See evidence/RECEIPTS.md. |
| TEST-15 live | PASS: offline D1 VALID/D4 ATTESTED/D2,D3 UNVERIFIED (exit 0); `--chain --reproduce` D2/D3 VERIFIED, D5 REPRODUCED. Tampered copy: D1 FAIL, exit 4. Chain unreachable: UNVERIFIED, exit 5. |
