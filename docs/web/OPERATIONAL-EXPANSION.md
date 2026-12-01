# Operational expansion checkpoint

The expansion branch `expansion/operational-workspace` starts at `3c52c35a4178d219474bce1f162a01c8a452f9e4`. The baseline is tagged `handover-baseline-2026-12-01`. [Historical release report](../../FINAL-RELEASE-REPORT.md)

## Check a QoreX testnet account

Build the site and serve the static export using `node site/scripts/serve.mjs` from the repository root. Open `/workspace/` in a browser with QoreX. Switch to Diana and approve the connection. Select **Check testnet status** to send the public address to the official Diana endpoint and read the balance and registered key status. A registered key entry describes the current registry. Hybrid encryption also requires a signed recipient card and access to the matching decryption key.

**Disconnect** clears the page's wallet and chain status. To revoke approval in the wallet, use **Connected sites**. The page clears the old address and registry results when QoreX reports an account or network change. The documented browser provider supports native hybrid signing. The documentation provides no browser method for decrypting a QoreSeal envelope. [QoreX dApp integration](https://docs.qorechain.io/qorex/dapp-integration/)

## Encrypt and recover your own files

Include deployment instructions, lockfiles and configuration templates in the input folder. Keep live secrets out of the package. Store plaintext inputs, intermediate JSON and recovered files in an access-restricted folder outside Git. On Windows use a private folder with restrictive inherited ACLs.

The recipient publishes a signed card from their CLI profile through the [existing registration workflow](../../README.md). Verify their address before sealing. The exchange only needs the signed public card in `cards/<recipient-address>.json`. Keep the recipient's profile private and set `EXQ_HOME` to its location locally.

```sh
node packages/cli/dist/main.js pack --input SOFTWARE_DIR --out PACKAGE_JSON
node packages/cli/dist/main.js seal-package --bundle PACKAGE_JSON --recipient RECIPIENT_ADDRESS --vault EXCHANGE_DIR --out CIPHERTEXT_FILE
node packages/cli/dist/main.js open-package --role T --envelope CIPHERTEXT_FILE --out VERIFIED_PACKAGE_JSON
node packages/cli/dist/main.js unpack --bundle VERIFIED_PACKAGE_JSON --out NEW_RECOVERY_DIR
```

Transfer the ciphertext to the intended recipient. Sealing uses Diana's current ML-DSA and ML-KEM registries plus the recipient card for ML-KEM-1024 and X25519 encryption. Opening verifies the package manifest and per-file hashes before extraction. Output paths must be new. If extraction is interrupted by an I/O error, it can leave partial files in the newly created directory. Use a different output directory to retry.

The canonical v1 package variant uses `custody-only-v1` and supports 200 files and up to 5 MiB of encoded JSON. Its QoreSeal purpose is separate from the signed lifecycle. The custody commands produce an encrypted package and an integrity outcome. The historical runner remains limited to the hash-pinned Meridian fixture.

## Verified on Windows

- Clean dependency install, package builds, site export and package and site type checks passed. All 108 tests passed, including path validation and custody tests using real cryptography on a test ledger.
- A two-file static application was sealed against the real Diana registry using the existing trustee's signed card. The customer profile could not decrypt it. The trustee recovered both files with identical SHA-256 hashes. This check made registry reads and created no new chain transactions.
- Three local profiles unlocked and matched the published addresses, both active on-chain key registrations and funded testnet accounts. Historical live verification and reproduction passed for Meridian. The negative case exited 4 as expected. Eighteen deployed evidence downloads matched local originals by SHA-256.
- Chromium checked the workspace at 1440, 1024, 768, 390 and 360 pixels with zero overflow or axe violations in the missing-wallet view. A provider test double covered approval, denial, invalidation and disconnect. Chromium queried the live Diana balance and both registries. A real extension approval remains open.
- The dependency audit reported seven inherited findings, including Vitest and Zod dependency chains. npm offered major-version upgrades. Their compatibility and remediation remain open.
- Gitleaks reported zero staged matches. Its full-history scan reported five generic-key matches in published evidence. Inspection identified two signed deposit proofs and three public recipient cards containing public keys, signatures and commitment data.

## Release gates still open

- Exercise a real QoreX extension with fresh funded users. Verify a supported path for binding their encryption keys and signing recipient cards.
- Establish authenticated server-side roles, durable agreement metadata and encrypted storage for invitations, deposits, requests and explicit trustee releases.
- Define versioned recovery manifests and isolated restoration adapters or scoped manual attestations for custom software.
- Confirm a testnet receiving address and fee policy before activating payments. Evaluate contracts after the native lifecycle is operational.
- Verify the full fresh-user journey, preview the exact candidate and repeat deployment checks before promotion.
