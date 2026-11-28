# Install the Spanlift command line on Windows (PowerShell 5.1 or 7+):
#
#   irm https://raw.githubusercontent.com/Maheswar-Sah00/spanlift/main/install.ps1 | iex
#
# Needs Node.js 20+, npm and git. Installs with `npm i -g github:Maheswar-Sah00/spanlift`
# into npm's global folder (per user by default, %APPDATA%\npm). Never asks for admin
# rights and never changes your settings; if something is needed, it tells you.
#
#   $env:SPANLIFT_REF = '<tag|branch|commit>'   install that version instead of main

function Install-Spanlift {
  $repo = 'github:Maheswar-Sah00/spanlift'
  $spec = if ($env:SPANLIFT_REF) { "$repo#$($env:SPANLIFT_REF)" } else { $repo }
  # `return`, never `exit`: this runs inside the caller's session via iex.
  function Write-Problem([string]$message) {
    Write-Host ''
    Write-Host "spanlift install: $message" -ForegroundColor Red
  }

  Write-Host 'Installing the Spanlift CLI'

  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Problem "Node.js 20 or newer is required and wasn't found.`n  Install it from https://nodejs.org (or: winget install OpenJS.NodeJS.LTS), open a new terminal, then run this again."
    return
  }
  $major = 0
  [void][int]::TryParse((& node -p "process.versions.node.split('.')[0]" 2>$null), [ref]$major)
  if ($major -lt 20) {
    Write-Problem "Node.js 20 or newer is required; this is $(& node -v).`n  Upgrade it (winget upgrade OpenJS.NodeJS.LTS), open a new terminal, then run this again."
    return
  }
  # npm.cmd, not npm.ps1: the .ps1 shim is blocked under the default execution policy.
  $npm = (Get-Command npm.cmd -ErrorAction SilentlyContinue).Source
  if (-not $npm) { $npm = (Get-Command npm -ErrorAction SilentlyContinue).Source }
  if (-not $npm) {
    Write-Problem "npm wasn't found. It ships with Node.js; reinstall Node.js from https://nodejs.org."
    return
  }
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Problem "git is required (npm fetches Spanlift from GitHub).`n  Install it from https://git-scm.com (or: winget install Git.Git), open a new terminal, then run this again."
    return
  }
  Write-Host "  node $(& node -v), npm $(& $npm -v)"

  $prefix = ((& $npm prefix -g) | Out-String).Trim()
  # Check npm can write there before starting, not halfway through.
  try {
    New-Item -ItemType Directory -Force -Path $prefix -ErrorAction Stop | Out-Null
    $probe = Join-Path $prefix ".spanlift-write-test-$PID"
    [IO.File]::WriteAllText($probe, '')
    Remove-Item -LiteralPath $probe -Force
  } catch {
    Write-Problem "npm's global folder ($prefix) isn't writable, and this script won't ask for admin rights.`n  Pick one:`n    1. Point npm at your own folder:  npm config set prefix `"$env:APPDATA\npm`"  then run this again`n    2. Run without installing:        npx $repo status`n    3. Run this from an elevated PowerShell yourself, if that's how you manage global npm packages."
    return
  }

  Write-Host "  npm i -g $spec"
  & $npm i -g --no-audit --no-fund --loglevel=error $spec
  if ($LASTEXITCODE -ne 0) {
    Write-Problem "npm couldn't install $spec (see the messages above)."
    return
  }

  $shim = Join-Path $prefix 'spanlift.cmd'
  $version = if (Test-Path $shim) { ((& $shim --version) | Out-String).Trim() } else { '' }
  Write-Host ''
  Write-Host "Installed spanlift $version at $shim" -ForegroundColor Green

  $onPath = ($env:Path -split ';' | ForEach-Object { $_.TrimEnd('\') }) -contains $prefix.TrimEnd('\')
  if (-not $onPath) {
    Write-Host "That folder isn't on your PATH yet. To add it for your user account, run:"
    Write-Host "  [Environment]::SetEnvironmentVariable('Path', `"$prefix;`" + [Environment]::GetEnvironmentVariable('Path', 'User'), 'User')"
    Write-Host '  then open a new terminal.'
  }
  $policy = Get-ExecutionPolicy
  if ($policy -in @('Restricted', 'AllSigned')) {
    Write-Host "PowerShell's execution policy is $policy, so typing 'spanlift' may be blocked. Use 'spanlift.cmd', or allow local scripts:"
    Write-Host '  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned'
  }
  Write-Host ''
  Write-Host 'Try:'
  Write-Host '  spanlift help'
  Write-Host '  spanlift status                 # a running bridge at http://127.0.0.1:7077'
  Write-Host '  spanlift gate --wait            # in CI: exit 0 only when the gate clears the variant'
}

Install-Spanlift
