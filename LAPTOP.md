# The laptop job (Isracard)

Why: Isracard's personal area sits behind a bot check that refuses every cloud server we tried (ISRACARD-TRIES.md).
A home connection with a real browser is the remaining automatic way.

What setup does (`setup/setup.ps1`, Windows):
1. Installs Node.js LTS and Git with winget if they are missing.
2. Finds Chrome or Edge.
3. Copies this repository to `%LOCALAPPDATA%\MoneyRunner\repo` and installs the exact package versions (install scripts off).
4. Checks that Isracard's login page opens from the laptop, hidden first, then in a real window placed off screen.
   No login is sent. If both are refused, setup stops before asking for anything.
5. Asks for the Isracard ID, last 6 card digits and password once, and makes a new laptop signing key. All four are stored
   in `%LOCALAPPDATA%\MoneyRunner\secrets.json`, each locked with Windows DPAPI to this Windows user on this laptop.
6. Adds the laptop key's fingerprint to `signers.json` (so the phone page trusts it), pushes, schedules
   "My money daily update" at 07:30 (runs soon after start-up if the laptop was off), and runs once.

What the daily run does (`setup/run.ps1`): pulls, opens the secrets into environment variables for one `node money.mjs`
process only, reads Isracard (last 60 days), saves only the encrypted `laptop/latest.menc` (plus 30 days of archive),
commits and pushes. A short log, with long numbers masked, is kept in `%LOCALAPPDATA%\MoneyRunner\log.txt`.

To stop it: Task Scheduler -> delete "My money daily update", then delete the folder `%LOCALAPPDATA%\MoneyRunner`.
