$ErrorActionPreference = "Stop"
$projectDirectory = Split-Path -Parent $PSScriptRoot
$serverCertificate = Join-Path $projectDirectory ".certs\server.pfx"
$passphraseFile = Join-Path $projectDirectory ".certs\passphrase"

if (-not (Test-Path $serverCertificate) -or -not (Test-Path $passphraseFile)) {
  throw "HTTPS certificate is missing. Run .\scripts\setup-mobile-https.ps1 first."
}

Set-Location $projectDirectory
$env:VITE_MOBILE_HTTPS = "1"
$env:VITE_MOBILE_PWA = "true"
$env:VITE_API_BASE_URL = "/api"

& npm run dev -- --host 0.0.0.0
exit $LASTEXITCODE
