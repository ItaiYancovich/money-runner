# My money - daily run on this laptop (started by Task Scheduler; setup.ps1 sets it up).
# Opens the Isracard login (locked to this Windows user), reads Isracard, locks the result for the
# phone with post-quantum encryption, and saves only that locked file to GitHub.
$ErrorActionPreference = 'Continue'
$MoneyHome = Join-Path $env:LOCALAPPDATA 'MoneyRunner'
$MoneyDir  = Join-Path $MoneyHome 'repo'
$Log = Join-Path $MoneyHome 'log.txt'
function L($t) { Add-Content -Path $Log -Value ('{0:yyyy-MM-dd HH:mm} {1}' -f (Get-Date), $t) }
function Open-Secret($x) { (New-Object System.Management.Automation.PSCredential('x', (ConvertTo-SecureString $x))).GetNetworkCredential().Password }
$names = 'MONEY_SOURCE', 'MONEY_OUT_DIR', 'MONEY_KEEP_DAYS', 'MONEY_CHROME', 'MONEY_RECIPIENT_FILE', 'MONEY_SHOW_BROWSER', 'MONEY_SIGNER_SEED', 'ISRACARD_ID', 'ISRACARD_CARD6', 'ISRACARD_PASSWORD'
try {
  if (Test-Path $Log) { $keep = Get-Content $Log -Tail 400; Set-Content -Path $Log -Value $keep }
  L 'start'
  Set-Location $MoneyDir
  git pull --rebase --autostash -q 2>&1 | ForEach-Object { L "git: $_" }
  $cfg = Get-Content (Join-Path $MoneyHome 'config.json') -Raw | ConvertFrom-Json
  $s = Get-Content (Join-Path $MoneyHome 'secrets.json') -Raw | ConvertFrom-Json
  $env:MONEY_SOURCE = 'env'; $env:MONEY_OUT_DIR = 'laptop'; $env:MONEY_KEEP_DAYS = '30'
  $env:MONEY_CHROME = $cfg.chrome; $env:MONEY_RECIPIENT_FILE = 'recipient.pub'
  if ($cfg.visible) { $env:MONEY_SHOW_BROWSER = '1' }
  $env:ISRACARD_ID = Open-Secret $s.id; $env:ISRACARD_CARD6 = Open-Secret $s.card6; $env:ISRACARD_PASSWORD = Open-Secret $s.password
  $env:MONEY_SIGNER_SEED = Open-Secret $s.seed
  $s = $null
  # money.mjs removes the logins from its own environment as soon as it reads them, and masks digits in what it prints.
  node money.mjs 2>&1 | ForEach-Object { L "run: $_" }
  $code = $LASTEXITCODE
  foreach ($v in $names) { Remove-Item "Env:$v" -ErrorAction SilentlyContinue }
  L "run finished, code $code (0 = ok, 2 = Isracard failed, 1 = stopped)"
  if (Test-Path 'laptop\latest.menc') {
    git add -A laptop 2>&1 | Out-Null
    git diff --cached --quiet
    if ($LASTEXITCODE -ne 0) {
      git commit -q -m ('laptop update {0:yyyy-MM-dd}' -f (Get-Date)) 2>&1 | ForEach-Object { L "git: $_" }
      $pushed = $false
      for ($i = 0; $i -lt 3 -and -not $pushed; $i++) {
        git push -q 2>&1 | ForEach-Object { L "git: $_" }
        if ($LASTEXITCODE -eq 0) { $pushed = $true } else { Start-Sleep -Seconds 10; git pull --rebase -q 2>&1 | ForEach-Object { L "git: $_" } }
      }
      if ($pushed) { L 'saved to GitHub' } else { L 'could not save to GitHub; the next run tries again' }
    }
  }
}
catch { L "stopped: $($_.Exception.Message)" }
finally { foreach ($v in $names) { Remove-Item "Env:$v" -ErrorAction SilentlyContinue } }
