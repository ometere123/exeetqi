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

- Complete the QoreX account-switch and fresh-user checks. Verify a supported path for onboarding their encryption keys and signing recipient cards.
- Extend the local agreement flow to invitations and select and test a hosted deployment for multiple users.
- Define versioned recovery manifests and isolated restoration adapters or scoped manual attestations for custom software.
- Confirm a testnet receiving address and fee policy before activating payments. Evaluate contracts after the native lifecycle is operational.
- Verify the full fresh-user journey, preview the exact candidate and repeat deployment checks before promotion.

## Local agreement and deposit gate

After building the packages and static export, start the loopback server with `EXEETQI_WALLET_CHECK=1` and `EXEETQI_WORKSPACE_DB` set to an absolute path in a private local directory outside the Git checkout. On POSIX, use `umask 077` for new workspace files. On Windows, inherit a restrictive directory ACL. Open `http://127.0.0.1:4173/workspace/` in the QoreX Chrome profile.

Choose **Connect QoreX**, then **Sign in with QoreX**. Exeetqi verifies both signatures on the single-use challenge against the Diana account and opens the agreement workspace. Choose **Create protection agreement** to save an application and assign distinct supplier and trustee addresses. Each participant can view metadata for the agreements listing their address. The assigned supplier can publish an encrypted QoreSeal envelope made with `seal-package` for the assigned trustee. The server checks the hybrid envelope format and the recipient hint using the trustee's current registered ML-KEM key. The trustee downloads and checks the receipt hash in the browser, then uses `open-package` to verify and decrypt locally. The recipient hint is a routing check. Decryption and integrity validation require the trustee's keys.

SQLite stores the agreement metadata and ciphertext across restarts. The localhost feature leaves session tokens in memory, expires them after 30 minutes, and requires a new signature after server restart. Storage and request sizes are bounded. There is no hosted backend or automated verdict in this gate. The supplier and trustee continue to use the existing CLI companion for cryptography.

### Genuine wallet evidence

The Chrome QoreX extension connected the existing vendor on Diana. The workspace read 99,893,773 uqor and showed both registered keys before the transfer. It accepted a user-approved hybrid challenge and displayed the rejection of a subsequent challenge. A user-approved self-transfer of 1 uqor committed at block 11,111,124 with code 0, a hybrid verification event and a 60,000 uqor network fee. [Diana receipt](https://explore.qore.network/tx/0CA5E3EDBFF85C71A456F7B9F7EBF237AA04A9E15092AF44A5BA51118FA013FF?network=testnet)

The local agreement and deposit flow was separately exercised at its HTTP boundary with real SDK signatures checked against Diana. Supplier publication, rejection of a wrong role, duplicate handling, SQLite restart, trustee-only retrieval and on-device decryption passed.

QoreX reserves KEM registration and rotation for its own wallet surfaces. Existing participants with registered CLI keys can use their signed QoreSeal recipient cards without moving private material into the web app. Fresh QoreX-only recipient enrollment still needs a supported wallet flow, or an explicit, independently verifiable binding to a separately controlled companion identity. [QoreX restricted messages](https://docs.qorechain.io/qorex/dapp-integration/#messages-a-site-can-never-request) · [QoreSeal recipient cards](https://docs.qorechain.io/developer-tools/qoreseal/)

The dependency audit remediation pinned Vitest 5.1.2 with Vite 6.4.6, and migrated Zod to 4.6.7. The updated harness explicitly allows 60 seconds for lifecycle setup. `npm audit` reported zero vulnerabilities after installation, and all 108 existing tests passed on Windows.

### Request, release and verify recovery

1. The assigned trustee downloads, opens and validates the envelope with `open-package`. In the agreement, choose **Record integrity attestation**, supply the recovered package SHA-256, and sign. This records integrity of that package.
2. The owner signs in, chooses **Request recovery** for the attested deposit, and approves the message in QoreX.
3. The trustee signs in and runs `node packages/cli/dist/main.js seal-package --bundle VERIFIED_PACKAGE_JSON --recipient OWNER_ADDRESS --vault EXCHANGE_DIR --out RELEASE.qoreseal`. Use the assigned owner's signed recipient card. In the agreement, select the resulting ciphertext and choose **Sign and publish release**.
4. The owner signs in and chooses **Download encrypted release**. Run `node packages/cli/dist/main.js open-package --role C --envelope RELEASE.qoreseal --out RECOVERED_PACKAGE_JSON`. Back in the agreement, select that recovered file and choose **Verify and sign recovery**. The browser hashes the file locally and sends only its digest. The workspace confirms package recovery when it matches the trustee’s digest.
5. Any assigned participant can choose **Download signed evidence**. Verify the four signed statements independently with `node site/scripts/verify-recovery-proof.mjs RECOVERY_PROOF_JSON`. The verifier uses Diana's current registered keys and checks the agreement, deposit, roles and digests across the statements.

Keep decrypted packages in your protected local directory. Use `unpack` to extract the verified package locally. Signature approvals open no chain transactions. Restoration is a separate activity with the recovered software and its instructions. The signed record captures participants’ statements. It does not inspect or certify a running application.
