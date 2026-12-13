# My money - laptop setup (Windows). Run once:
#   irm https://raw.githubusercontent.com/ItaiYancovich/money-runner/main/setup/setup.ps1 | iex
# It reads Isracard once a day on this laptop and saves a locked file that only your phone can open.
# Your Isracard login is typed here once, kept locked to your Windows user (Windows DPAPI), and is
# only ever sent to Isracard's own site, from this laptop. Nothing readable is uploaded.

$MoneyRepo = 'https://github.com/ItaiYancovich/money-runner.git'
$MoneyHome = Join-Path $env:LOCALAPPDATA 'MoneyRunner'
$MoneyDir  = Join-Path $MoneyHome 'repo'
$MoneyTask = 'My money daily update'

function Say($t) { Write-Host ''; Write-Host $t -ForegroundColor Cyan }
function Stop-Setup($t) { throw "MONEY-STOP: $t" }
function Update-PathNow { $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User') }
function Plain($sec) { (New-Object System.Management.Automation.PSCredential('x', $sec)).GetNetworkCredential().Password }
function Install-IfMissing($cmd, $id, $name) {
  if (Get-Command $cmd -ErrorAction SilentlyContinue) { return }
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Stop-Setup "$name is missing and winget is not available. Install 'App Installer' from the Microsoft Store, then run this again." }
  Write-Host "Installing $name (Windows may ask you to allow it)..."
  winget install --id $id -e --silent --accept-package-agreements --accept-source-agreements | Out-Host
  Update-PathNow
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { Stop-Setup "$name did not install. Close this window, open a new PowerShell window and run the same line again." }
}

$oldEap = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
$started = Get-Location
try {
  Say 'Step 1 of 6: Node.js and Git'
  Update-PathNow
  Install-IfMissing 'node' 'OpenJS.NodeJS.LTS' 'Node.js'
  Install-IfMissing 'git' 'Git.Git' 'Git'
  $nodeMajor = [int]((node -v).TrimStart('v').Split('.')[0])
  if ($nodeMajor -lt 20) { Stop-Setup "Node.js $nodeMajor is too old. Run: winget upgrade OpenJS.NodeJS.LTS, then run this again." }
  Write-Host "Node.js $(node -v) and $(git --version) are ready."

  Say 'Step 2 of 6: Chrome or Edge'
  $candidates = @(
    (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
    (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'),
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'))
  $browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if (-not $browser) { Stop-Setup 'Neither Chrome nor Edge was found. Install Google Chrome, then run this again.' }
  Write-Host "Using $browser"

  Say 'Step 3 of 6: getting the code'
  New-Item -ItemType Directory -Force -Path $MoneyHome | Out-Null
  if (Test-Path (Join-Path $MoneyDir '.git')) { git -C $MoneyDir pull --rebase --autostash -q | Out-Host } else { git clone -q $MoneyRepo $MoneyDir | Out-Host }
  if (-not (Test-Path (Join-Path $MoneyDir 'money.mjs'))) { Stop-Setup 'Getting the code from GitHub failed. Check the internet connection and run this again.' }
  Set-Location $MoneyDir
  $env:PUPPETEER_SKIP_DOWNLOAD = '1'
  npm.cmd ci --omit=dev --ignore-scripts --no-audit --no-fund --loglevel=error | Out-Host
  if ($LASTEXITCODE -ne 0) { Stop-Setup 'Installing the parts failed. Check the internet connection and run this again.' }

  Say "Step 4 of 6: does Isracard's site open from this laptop? (no login is sent, takes up to a minute)"
  $env:MONEY_CHROME = $browser
  $check = node setup/check-isracard.mjs 2>&1
  $check | Where-Object { $_ -notmatch '^RESULT=' } | ForEach-Object { Write-Host "  $_" }
  $line = $check | Where-Object { "$_" -match '^RESULT=' } | Select-Object -Last 1
  $mode = if ($line) { "$line".Substring(7).Trim() } else { 'blocked' }
  if ($mode -eq 'blocked') { Stop-Setup "Isracard's site refused this laptop too, so the daily job can't read it from here. No login was asked for or saved. Send Claude a photo of this window." }
  if ($mode -eq 'window') { Write-Host 'It opens in a normal Chrome window, so the daily run uses one, placed off screen.' -ForegroundColor Green } else { Write-Host 'It opens. The daily run will use hidden Chrome.' -ForegroundColor Green }

  Say 'Step 5 of 6: your Isracard login (typed once, nothing shows while you type)'
  $idS = Read-Host 'Isracard: your ID number (teudat zehut)' -AsSecureString
  $c6S = Read-Host 'Isracard: the last 6 digits of your card' -AsSecureString
  $pwS = Read-Host 'Isracard: your Isracard password' -AsSecureString
  $idOk = (Plain $idS) -match '^\d{5,9}$'; $c6Ok = (Plain $c6S) -match '^\d{6}$'; $pwOk = (Plain $pwS).Length -ge 4
  if (-not ($idOk -and $c6Ok -and $pwOk)) { Stop-Setup 'That did not look right (ID: digits only, card: exactly 6 digits). Nothing was saved. Run this again.' }
  $seedBytes = New-Object byte[] 32
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($seedBytes); $rng.Dispose()
  $seedS = ConvertTo-SecureString ([Convert]::ToBase64String($seedBytes)) -AsPlainText -Force
  [Array]::Clear($seedBytes, 0, 32)
  # ConvertFrom-SecureString with no key = Windows DPAPI: only this Windows user on this laptop can open it.
  $secrets = [ordered]@{ id = (ConvertFrom-SecureString $idS); card6 = (ConvertFrom-SecureString $c6S); password = (ConvertFrom-SecureString $pwS); seed = (ConvertFrom-SecureString $seedS) }
  [IO.File]::WriteAllText((Join-Path $MoneyHome 'secrets.json'), ($secrets | ConvertTo-Json))
  $config = [ordered]@{ chrome = $browser; visible = ($mode -eq 'window') }
  [IO.File]::WriteAllText((Join-Path $MoneyHome 'config.json'), ($config | ConvertTo-Json))
  Write-Host 'Saved, locked to your Windows user.' -ForegroundColor Green

  Say 'Step 6 of 6: let your phone trust this laptop, and schedule the daily run'
  $env:MONEY_SIGNER_SEED = Plain $seedS
  $fp = (node setup/signer-fp.mjs).Trim()
  Remove-Item Env:MONEY_SIGNER_SEED -ErrorAction SilentlyContinue
  if ($fp -notmatch '^[0-9a-f]{12}$') { Stop-Setup 'Making the laptop signing key failed. Run this again.' }
  $sigPath = Join-Path $MoneyDir 'signers.json'
  $signers = [ordered]@{}
  if (Test-Path $sigPath) { $old = (Get-Content $sigPath -Raw | ConvertFrom-Json).signers; foreach ($p in $old.PSObject.Properties) { if ("$($p.Value)" -notlike 'Laptop*') { $signers[$p.Name] = "$($p.Value)" } } }
  $signers[$fp] = 'Laptop (Isracard)'
  [IO.File]::WriteAllText($sigPath, ([ordered]@{ signers = $signers } | ConvertTo-Json))
  git config user.name 'money-laptop'
  git config user.email 'money-laptop@users.noreply.github.com'
  git add signers.json
  git commit -q -m 'Trust the laptop signing key' | Out-Host
  Write-Host 'Saving to GitHub. If a GitHub sign-in window opens, sign in as itaiyancovich.' -ForegroundColor Yellow
  git push -q | Out-Host
  if ($LASTEXITCODE -ne 0) { Stop-Setup "Saving to GitHub failed. Make sure you signed in as itaiyancovich, then run this again." }

  $ps = (Get-Command powershell.exe).Source
  $runner = Join-Path $MoneyDir 'setup\run.ps1'
  $action = New-ScheduledTaskAction -Execute $ps -Argument "-NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$runner`""
  $trigger = New-ScheduledTaskTrigger -Daily -At '07:30'
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -MultipleInstances IgnoreNew
  $principal = New-ScheduledTaskPrincipal -UserId ([Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $MoneyTask -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
  if (-not (Get-ScheduledTask -TaskName $MoneyTask -ErrorAction SilentlyContinue)) { Stop-Setup 'Windows did not accept the daily schedule. Send Claude a photo of this window.' }
  Write-Host 'Daily run set for 07:30. If the laptop is off or asleep then, it runs soon after you turn it on.' -ForegroundColor Green

  Say 'First run now (about a minute)...'
  & $ps -NoProfile -ExecutionPolicy Bypass -File $runner
  $last = Get-Content (Join-Path $MoneyHome 'log.txt') -Tail 6
  $last | ForEach-Object { Write-Host "  $_" }
  Write-Host ''
  Write-Host "All set. This laptop's signing key is $fp. Open the money page on your phone and tap Refresh." -ForegroundColor Green
}
catch {
  $m = "$($_.Exception.Message)"
  Write-Host ''
  if ($m.StartsWith('MONEY-STOP: ')) { Write-Host $m.Substring(12) -ForegroundColor Yellow } else { Write-Host "Setup stopped: $m" -ForegroundColor Yellow; Write-Host 'Send Claude a photo of this window.' -ForegroundColor Yellow }
}
finally {
  foreach ($v in 'MONEY_SIGNER_SEED', 'MONEY_CHROME', 'PUPPETEER_SKIP_DOWNLOAD') { Remove-Item "Env:$v" -ErrorAction SilentlyContinue }
  $idS = $null; $c6S = $null; $pwS = $null; $seedS = $null
  Set-Location $started
  $ErrorActionPreference = $oldEap
}
