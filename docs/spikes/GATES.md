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
