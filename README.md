# money-runner

Your money page, filled in by itself every day.

- **Phone page:** https://itaiyancovich.github.io/money-runner/ (add it to your home screen). It downloads the
  locked files below, opens them on the phone with your key, and shows the dashboard. Nothing readable leaves the phone.
- **Bank (Mizrahi):** GitHub Actions runs `money.mjs` every morning with the repository secrets and saves `out/latest.menc`.
- **Card (Isracard):** Isracard's site refuses cloud servers, so your laptop runs it once a day and saves `laptop/latest.menc`.
  Set up once with one line in PowerShell (see `setup/setup.ps1`):

      irm https://raw.githubusercontent.com/ItaiYancovich/money-runner/main/setup/setup.ps1 | iex

Every file is locked with post-quantum encryption to the owner's public key (`recipient.pub`):
X-Wing (ML-KEM-768 + X25519) -> HKDF-SHA256 -> AES-256-GCM, and signed with ML-DSA-65. The page only accepts files
signed by a key listed in `signers.json` (GitHub's run and the laptop). The files are public, but only the secret key on
the phone, locked by your passphrase, can open them. More in SECURITY-GITHUB.md and LAPTOP.md.
