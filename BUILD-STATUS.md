# BUILD STATUS

Last updated: 2026-12-01 ~16:30 UTC. Deadline: 2026-12-02 23:59 UTC.

## Completed (verified by tests / real execution)
- Feasibility gates (real execution, recorded in docs/spikes/GATES.md): VR-01, VR-04 offline, VR-05 memo limit (chain param 256), testnet reachability.
- Core (TypeScript, Node 22): canonical JSON bundle + deterministic digest, salted deposit commitment, encrypted keystore, journal + anchoring state machine, hash-chained signed events, seal/open, hash-pinned Meridian runner, exchange import/export, five-dimension verifier emitting the shared report contract.
- CLI `exeetqi`: init, whoami, register, prepare, deposit, test, request, release, recover, export, import, status, resume, verify, report.
- proof.html generator (`packages/report`).
- Meridian Billing fixture (`fixtures/meridian`), hash-pinned.

## Test results
- `npx vitest run`: all green (report 34 + core lifecycle 22 on a mock ledger with real cryptography).
- Mock-ledger tests are NOT chain evidence.

## Blocked (needs a human)
1. Faucet funding: three profiles exist (addresses in `config/demo-roster.json`); each needs testnet QOR from https://dashboard.qorechain.io/faucet (sign-in). Not automatable.
2. Competition registration (GitHub + X + QoreX address linked on build.qorechain.io) and project submission: account actions.
3. Netlify deploy: needs the owner's Netlify account/site.

## Next executable tasks
0. In this sandbox run every CLI command with `NODE_USE_ENV_PROXY=1`.
1. After funding: register all three, run the full lifecycle on qorechain-diana, record real tx hashes.
2. verify --chain --reproduce, generate report.json + proof.html from real data, real-output screenshots/axe/print.
3. README, ARCHITECTURE, THREAT-MODEL, AI_USAGE, CI, gitleaks, demo script, submission checklist.
