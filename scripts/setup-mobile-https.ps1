param(
  [string]$LanIp
)

$ErrorActionPreference = "Stop"

if (-not $LanIp) {
  $defaultRoute = Get-NetRoute -AddressFamily IPv4 -DestinationPrefix "0.0.0.0/0" -ErrorAction SilentlyContinue |
    Sort-Object RouteMetric |
    Select-Object -First 1
  $addressQuery = Get-NetIPAddress -AddressFamily IPv4
  if ($defaultRoute) {
    $addressQuery = $addressQuery | Where-Object { $_.InterfaceIndex -eq $defaultRoute.InterfaceIndex }
  }
  $LanIp = $addressQuery |
    Where-Object {
      $_.IPAddress -notlike "127.*" -and
      $_.IPAddress -notlike "169.254.*" -and
      $_.AddressState -eq "Preferred"
    } |
    Select-Object -ExpandProperty IPAddress -First 1
}

if (-not $LanIp) {
  throw "No LAN IPv4 address found. Pass one explicitly with -LanIp."
}

$parsedIp = $null
if (-not [System.Net.IPAddress]::TryParse($LanIp, [ref]$parsedIp)) {
  throw "Invalid IPv4 address: $LanIp"
}

$projectDirectory = Split-Path -Parent $PSScriptRoot
$certDirectory = Join-Path $projectDirectory ".certs"
New-Item -ItemType Directory -Force -Path $certDirectory | Out-Null

$caSubject = "CN=ChickenCare Local Development CA"
$ca = Get-ChildItem Cert:\CurrentUser\My |
  Where-Object { $_.Subject -eq $caSubject -and $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date) } |
  Sort-Object NotAfter -Descending |
  Select-Object -First 1

if (-not $ca) {
  $ca = New-SelfSignedCertificate `
    -Type Custom `
    -Subject $caSubject `
    -CertStoreLocation Cert:\CurrentUser\My `
    -KeyAlgorithm RSA `
    -KeyLength 3072 `
    -KeyUsage CertSign, CRLSign, DigitalSignature `
    -KeyExportPolicy NonExportable `
    -NotAfter (Get-Date).AddYears(5) `
    -TextExtension @("2.5.29.19={critical}{text}ca=1&pathlength=1")
}

$serverCert = New-SelfSignedCertificate `
  -Type Custom `
  -Subject "CN=$LanIp" `
  -Signer $ca `
  -CertStoreLocation Cert:\CurrentUser\My `
  -KeyAlgorithm RSA `
  -KeyLength 2048 `
  -KeyUsage DigitalSignature, KeyEncipherment `
  -KeyExportPolicy Exportable `
  -NotAfter (Get-Date).AddMonths(6) `
  -TextExtension @(
    "2.5.29.17={text}IPAddress=$LanIp&IPAddress=127.0.0.1&DNS=localhost",
    "2.5.29.37={text}1.3.6.1.5.5.7.3.1"
  )

$rootCertificatePath = Join-Path $certDirectory "rootCA.cer"
$serverPfxPath = Join-Path $certDirectory "server.pfx"
$passphrasePath = Join-Path $certDirectory "passphrase"

Export-Certificate -Cert $ca -FilePath $rootCertificatePath -Type CERT -Force | Out-Null
$rootStore = New-Object -TypeName System.Security.Cryptography.X509Certificates.X509Store -ArgumentList @(
  "Root",
  [System.Security.Cryptography.X509Certificates.StoreLocation]::CurrentUser
)
$rootStore.Open([System.Security.Cryptography.X509Certificates.OpenFlags]::ReadWrite)
try {
  $trustedCa = $rootStore.Certificates |
    Where-Object { $_.Thumbprint -eq $ca.Thumbprint } |
    Select-Object -First 1
  if (-not $trustedCa) {
    $rootStore.Add($ca)
  }
} finally {
  $rootStore.Close()
}

$trustedCa = Get-ChildItem Cert:\CurrentUser\Root |
  Where-Object { $_.Thumbprint -eq $ca.Thumbprint } |
  Select-Object -First 1
if (-not $trustedCa) {
  throw "Could not trust the ChickenCare development CA in the current Windows user account."
}

$passphrase = [Guid]::NewGuid().ToString("N")
$securePassphrase = ConvertTo-SecureString $passphrase -AsPlainText -Force
Export-PfxCertificate -Cert $serverCert -FilePath $serverPfxPath -Password $securePassphrase -Force | Out-Null
[System.IO.File]::WriteAllText(
  $passphrasePath,
  $passphrase,
  [System.Text.UTF8Encoding]::new($false)
)

Write-Host ""
Write-Host "HTTPS certificate created for $LanIp"
Write-Host "The ChickenCare CA is trusted by Chrome/Edge for this Windows user."
Write-Host "Root CA to install on your phone: $rootCertificatePath"
Write-Host "Keep the .certs folder private; it contains the server's private key."
Write-Host "Run the backend, then start the UI with: npm run dev:mobile"
Write-Host "Open https://$($LanIp):5173 on the phone after trusting the root CA."
