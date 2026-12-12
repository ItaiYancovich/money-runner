# Daily money run on GitHub (free, no card)

About 20 minutes, all from a phone browser. Steps 4 and 5 are yours alone: type your logins only into GitHub.

## 1. GitHub account
1. Sign in at github.com, or create a free account.
2. Turn on two-factor sign-in: your picture -> Settings -> Password and authentication -> Enable two-factor authentication.
   This matters: the account will hold your bank logins.

## 2. Private repository
1. Tap + -> New repository. Name: `money-runner`. Choose **Private**. Tick **Add a README file**. Create.

## 3. Upload the files
1. Download these files from the chat: `money.mjs`, `package.json`, `package-lock.json`, `recipient.pub`, `daily.yml`.
2. In the repository: Add file -> **Upload files** -> pick all five -> **Commit changes**.
3. Move the workflow into place: open `daily.yml` -> pencil (edit) -> in the file name box, type
   `.github/workflows/` in front of `daily.yml` (each `/` makes a folder) -> **Commit changes**.

## 4. Secrets (you)
Settings (of the repository) -> Secrets and variables -> Actions -> **New repository secret**. Add six:

| Name | What to put |
|---|---|
| `MONEY_SIGNER_SEED` | money page -> Your encryption key -> **Make GitHub signing key** -> Copy |
| `MIZRAHI_USERNAME` | your Mizrahi-Tefahot user code |
| `MIZRAHI_PASSWORD` | your Mizrahi-Tefahot password |
| `ISRACARD_ID` | your ID number (ת.ז.) |
| `ISRACARD_CARD6` | the last 6 digits of your Isracard card |
| `ISRACARD_PASSWORD` | your Isracard site password |

After pasting the signing key, tap **Done, hide it** in the money page. It is not kept anywhere else.
Never send these to anyone, Claude included.

## 5. First run (you)
1. Actions tab -> if asked, enable workflows -> **money daily run** -> **Run workflow**.
2. It takes about 3 to 5 minutes. Green means both companies worked. Red still saves a locked file that says which one failed.

## 6. Open it on your phone
1. Code tab -> `out` -> `latest.menc` -> **Download raw file** (the ⋯ menu or the download icon).
2. Money page -> Load your data -> **Encrypted file from your server** -> pick the file -> your passphrase.

From then on it runs every morning around 05:45 Israel time (06:45 in summer). GitHub emails you if a run fails.
If a site asks for an SMS code, the run can't answer it; the file will say so. Tell Claude.
