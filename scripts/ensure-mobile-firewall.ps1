param(
  [Parameter(Mandatory)]
  [string]$NodeExecutable
)

$ErrorActionPreference = "Stop"
$ruleName = "ChickenCare Vite (Private LAN)"

$existingRule = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($existingRule) {
  Remove-NetFirewallRule -DisplayName $ruleName
}

New-NetFirewallRule `
  -DisplayName $ruleName `
  -Direction Inbound `
  -Action Allow `
  -Program $NodeExecutable `
  -Protocol TCP `
  -LocalPort "5173-5193" `
  -RemoteAddress LocalSubnet `
  -Profile Private `
  -Enabled True | Out-Null
