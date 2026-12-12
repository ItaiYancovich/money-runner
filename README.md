# money-runner (private)

Runs every morning on GitHub Actions. It signs in to Mizrahi-Tefahot and Isracard with the
repository secrets, turns the transactions into two CSV files, and locks them for one phone:

- post-quantum encryption to the owner's public key (`recipient.pub`): X-Wing (ML-KEM-768 + X25519) -> HKDF-SHA256 -> AES-256-GCM
- signed with ML-DSA-65, using `MONEY_SIGNER_SEED`; the money page only accepts files signed with that key

The locked files land in `out/` (`latest.menc` plus 30 days in `out/archive/`). Nobody can read them without
the secret key on the owner's phone. `money.mjs` is built from the money server kit (see SECURITY-GITHUB.md).
