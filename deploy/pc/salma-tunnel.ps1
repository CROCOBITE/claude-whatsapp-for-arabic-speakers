# B5 WBS 5.3, home PC side: open the encrypted tunnel to Salma's doorway.
# The PC dials OUT to the VPS, so nothing is opened on the home router.
# Only the VPS (10.66.0.1) is reached through the tunnel; the rest of the
# PC's internet does not change.
#
# Run in PowerShell as administrator:
#   .\salma-tunnel.ps1 -Server <VPS IPv4> -ServerKey <key printed by setup.sh>
# Needs the official WireGuard for Windows (https://www.wireguard.com/install/).
param(
  [Parameter(Mandatory = $true)][string]$Server,
  [Parameter(Mandatory = $true)][string]$ServerKey,
  [int]$Port = 51820,
  [int]$ScreenPort = 8787
)
$ErrorActionPreference = 'Stop'

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { throw 'Run PowerShell as administrator.' }
if ($Server -notmatch '^\d{1,3}(\.\d{1,3}){3}$') { throw 'Server must be the VPS public IPv4 address.' }
if ($ServerKey -notmatch '^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw480]=$') { throw 'ServerKey is not a WireGuard public key.' }

$wgDir = Join-Path $env:ProgramFiles 'WireGuard'
$wg = Join-Path $wgDir 'wg.exe'
$wireguard = Join-Path $wgDir 'wireguard.exe'
if (-not (Test-Path $wireguard)) { throw 'WireGuard is not installed. Install it from https://www.wireguard.com/install/ and run this again.' }

$dir = Join-Path $env:ProgramData 'Salma'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
# Only administrators and SYSTEM can read the folder (it holds the private key).
icacls $dir /inheritance:r /grant:r 'Administrators:(OI)(CI)F' 'SYSTEM:(OI)(CI)F' | Out-Null

$keyFile = Join-Path $dir 'pc.key'
if (-not (Test-Path $keyFile)) { & $wg genkey | Set-Content -NoNewline -Encoding ascii $keyFile }
$private = (Get-Content -Raw $keyFile).Trim()
$public = ($private | & $wg pubkey).Trim()

$conf = Join-Path $dir 'salma.conf'
@"
[Interface]
PrivateKey = $private
Address = 10.66.0.2/32

[Peer]
PublicKey = $ServerKey
Endpoint = ${Server}:$Port
AllowedIPs = 10.66.0.1/32
PersistentKeepalive = 25
"@ | Set-Content -Encoding ascii $conf

# (Re)install the tunnel as a Windows service: it starts with Windows.
& $wireguard /uninstalltunnelservice salma 2>$null | Out-Null
Start-Sleep -Seconds 1
& $wireguard /installtunnelservice $conf

# Let the VPS, and only the VPS, reach Salma's screen port through the tunnel.
$rule = 'Salma screen via tunnel (B5)'
Get-NetFirewallRule -DisplayName $rule -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName $rule -Direction Inbound -Protocol TCP -LocalPort $ScreenPort -RemoteAddress 10.66.0.1 -Action Allow -Profile Any | Out-Null

Write-Output ''
Write-Output 'Tunnel installed (service "WireGuardTunnel$salma").'
Write-Output "This PC's tunnel key - on the VPS run:  sudo bash add-pc.sh $public"
Write-Output 'Then check here:  ping 10.66.0.1'
