# Custom software recovery evidence

This directory contains the public evidence for the **Exeetqi Recovery Demo** synthetic package. It contains the four authentic QoreX-signed statements from the local customer workflow. The statements include public testnet identities, cryptographic digests and the local signing origin. Package contents, encryption material and workspace data are excluded.

```sh
npm ci
npm run build
node site/scripts/verify-recovery-proof.mjs docs/custom-recovery/public-demo-proof.json
```

The published snapshot was exported before the workspace added signed assignments, static recovery reports and Diana transaction anchoring. It therefore verifies the four package-recovery statements, with **zero confirmed anchors in this snapshot**. Registered-key lookup requires access to Diana’s REST endpoint. To verify a later export that carries anchors, use the same command with that export. The verifier checks each carried anchor’s memo, sender, hybrid result and block height on Diana.

The synthetic recovered HTML opened in Chromium with the expected title and heading. That was a separate local smoke test. The four signed statements cover package integrity, request, release and recovery. See the historical Meridian proof for the on-chain restoration demonstration and its negative fixture. [Hosted historical evidence](https://exeetqi.netlify.app/)

When you have private local copies of the files, the verifier also accepts `--deposit-envelope FILE`, `--release-envelope FILE`, and `--recovered-package FILE`. It hashes them locally against the signed references. The published evidence does not include those files.

## Define static recovery checks for a new package

Place `exeetqi.recovery.json` in the supplied software directory before running `pack`. Select checks that reflect your deployment acceptance criteria. For example, the following check looks for the expected heading in the stored `index.html`.

```json
{
  "schema": "exeetqi.static-recovery.v1",
  "checks": [
    { "id": "inventory-heading", "kind": "utf8-includes", "path": "index.html", "expected": "Inventory status" }
  ]
}
```

You can also use `file-sha256` with a lowercase SHA-256 as `expected`. A missing file, incorrect hash, invalid UTF-8 or missing marker fails its check. The companion reads the validated package without running application code.

```sh
node site/scripts/static-recovery.mjs VALIDATED_PACKAGE_JSON STATIC_REPORT_JSON
```

Exit `0` means the file checks passed. Exit `2` means one or more checks failed and the report was saved. Exit `1` means the manifest, package, or invocation could not be processed. The trustee can select the report in **Record static recovery checks** and sign the exact result and digests. An independent reviewer with the same package can rerun the checks. For a separately executed application or service, a runtime test and its results are still required.

## Anchor a signed statement

In the authenticated local workspace, open **Diana transaction anchors**. The original signer can approve a 1 uqor self-transfer. QoreX discloses the network fee. The memo is `exq1:<commitment>` using SHA-256 over the domain `exeetqi-web-recovery-statement-v1`, one zero byte, and the exact UTF-8 signed message. The workspace stores a receipt only after verifying it against Diana. The memo commits to the signed statement and does not encode its contents.

## Link an encryption companion for a fresh QoreX user

The QoreX wallet remains the sign-in identity. Use a separate CLI profile to hold the encryption keys. This is useful when the QoreX account has a registered signing key and no usable recipient card. The owner and trustee can each link their own companion before the first deposit. Each agreement fixes its encryption recipients after custody begins.

1. On the recipient’s device, set `EXQ_HOME` to a private directory outside the repository. Use the CLI `init` command with `--role C` for the owner or `--role T` for the trustee. Fund the companion’s public address from the Diana faucet, then use the CLI `register` command to create its public recipient card in the selected `--vault` exchange directory. Review the required testnet transactions. The CLI uses locally stored encrypted keys and does not require any QoreX recovery phrase.
2. In the agreement, open **Encryption recipients**, select the companion’s public recipient card, and choose **Download companion challenge**. The signed message names the agreement, wallet, companion address and card digest.
3. In the companion’s local terminal, set `EXQ_PASSPHRASE_FILE` to the private passphrase file and run:

   ```sh
   node site/scripts/sign-recipient-link.mjs C CHALLENGE_JSON SIGNATURE_JSON
   ```

   Use `T` instead of `C` for the trustee. Review the printed message and type `yes` to sign. Select the resulting public signature file in the workspace, then approve the same challenge in QoreX. The server checks both signatures and the registered recipient card before saving the link.
4. Use the recipient address and card under **Encryption recipients** when sealing a deposit or release. Copies of the public card can be placed in the sender’s exchange directory as `cards/<address>.json`. The linked companion opens the resulting envelope locally. The user still signs custody and recovery statements in QoreX using the main wallet.

Public recovery exports carry the dual signatures and card when a link is present. Registry checks inspect current keys. Key replacement and linked-companion recovery after deposit creation require a separate migration process. [QoreX key-management restrictions](https://docs.qorechain.io/qorex/dapp-integration/#messages-a-site-can-never-request) · [QoreSeal recipient cards](https://docs.qorechain.io/developer-tools/qoreseal/)
