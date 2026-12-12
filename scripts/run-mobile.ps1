$ErrorActionPreference = "Stop"
$projectDirectory = Split-Path -Parent $PSScriptRoot
$serverCertificate = Join-Path $projectDirectory ".certs\server.pfx"
$passphraseFile = Join-Path $projectDirectory ".certs\passphrase"
$firewallRuleName = "ChickenCare Vite (Private LAN)"

if (-not (Test-Path $serverCertificate) -or -not (Test-Path $passphraseFile)) {
  throw "HTTPS certificate is missing. Run .\scripts\setup-mobile-https.ps1 first."
}

$existingFirewallRule = Get-NetFirewallRule -DisplayName $firewallRuleName -ErrorAction SilentlyContinue |
  Where-Object { $_.Enabled -eq "True" } |
  Select-Object -First 1

if (-not $existingFirewallRule) {
  $nodeExecutable = (Get-Command node.exe -ErrorAction Stop).Source
  $firewallHelper = Join-Path $PSScriptRoot "ensure-mobile-firewall.ps1"
  $principal = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
  $isAdministrator = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

  if ($isAdministrator) {
    & $firewallHelper -NodeExecutable $nodeExecutable
  } else {
    Write-Host "Requesting administrator access to allow Vite through Windows Firewall..."
    $elevatedArguments = "-NoProfile -ExecutionPolicy Bypass -File `"$firewallHelper`" -NodeExecutable `"$nodeExecutable`""
    $elevatedProcess = Start-Process `
      -FilePath "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" `
      -ArgumentList $elevatedArguments `
      -Verb RunAs `
      -Wait `
      -PassThru
    if ($elevatedProcess.ExitCode -ne 0) {
      throw "Could not create the Windows Firewall rule for Vite."
    }
  }
}

Set-Location $projectDirectory
$env:VITE_MOBILE_HTTPS = "1"
$env:VITE_MOBILE_PWA = "true"
$env:VITE_API_BASE_URL = "/api"

& npm run dev -- --host 0.0.0.0
exit $LASTEXITCODE
