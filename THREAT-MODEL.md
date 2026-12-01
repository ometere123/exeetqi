# Threat model

| ID | Threat | Control | Residual |
|---|---|---|---|
| SEC-01 | Trustee decrypts early / collides | Disclosed trust assumption; signed record does not prove legal right or deletion | Accepted |
| SEC-02 | Vendor tests one bundle, deposits another | Independent trustee test names digest and commitment; AAD = commitment | Low |
| SEC-03 | Ciphertext replaced in the exchange folder | Envelope hash is in the anchored event; AEAD fails on open | Low |
| SEC-04 | Wrong recipient or stale key | Registry lookup, signed card, fingerprint shown, `--yes` required | User error possible |
| SEC-05 | Forged or replayed event | Domain-separated hash, actor binding, nonce, unique tx/op ids, prevEventHash, roster pin | Depends on the chain |
| SEC-06 | Malicious bundle executes code | Only the hash-pinned fixture runs: sanitized env, loopback, ephemeral dir, timeouts, no shell | Not a sandbox for arbitrary programs |
| SEC-07 | Archive traversal | JSON bundle with strict path validation | Low |
| SEC-08 | Seed or key leak | Isolated encrypted keystores (scrypt + AES-GCM), mode 0600, refused inside git work trees, secret scan in CI | Low |
| SEC-09 | Metadata exposure | Public by design: addresses, timing, sizes, hashes | Disclosed |
| SEC-10 | Key loss | Back up the mnemonic; lost trustee key blocks opening the original | Accepted |
| SEC-11 | Report page overstates | Page displays CLI results only; offline = UNVERIFIED; shared contract rejects contradictions; explorer links restricted to https on approved hosts | Low |
