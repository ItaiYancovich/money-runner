# Security of the GitHub version

| Layer | What it protects | How | Post-quantum? |
|---|---|---|---|
| Files to your phone | your transactions, in the repository and on the way | X-Wing (ML-KEM-768 + X25519, FIPS 203) -> HKDF-SHA256 -> AES-256-GCM to your public key | Yes |
| File signature | fake or changed files | ML-DSA-65 (FIPS 204). The signing key is made on your phone and pinned there at once, so the page trusts no other key | Yes |
| Your secret key | opening the files | stays on your phone, wrapped with PBKDF2-SHA256 (600,000 rounds) -> AES-256-GCM under your passphrase | AES-256 part yes |
| Your logins | bank and card passwords | GitHub Actions secrets: sealed in your browser with libsodium (X25519 + XSalsa20-Poly1305), stored encrypted by GitHub, given only to the scrape step, hidden in logs | No |
| TLS to GitHub and the banks | traffic | Chrome offers X25519MLKEM768; the banks decide what they accept. git and npm use classical TLS | Partly |

Extra hardening in the workflow:
- No third-party actions. The code is fetched with git; the job token is passed per command and never written to disk.
- `npm ci --ignore-scripts` installs only the exact package versions and hashes in `package-lock.json`, and no install scripts run.
- Secrets reach one step only. The job may only write to this repository, and stops after 20 minutes.

Compared with the Oracle plan, one layer is gone: on Oracle the logins needed both the key vault and a file on the server.
Here, GitHub holds them. Anyone who controls your GitHub account could change the workflow and get them. So:
two-factor sign-in on, repository private, no collaborators, and don't install GitHub apps you don't need on it.

Not covered: GitHub itself, and the bank sites seeing logins from GitHub's servers (outside Israel). Whether the
banks accept logins from there is untested until the first run.

The library for the post-quantum parts is @noble/post-quantum 0.8.0. It is widely used but has not had an independent audit.
