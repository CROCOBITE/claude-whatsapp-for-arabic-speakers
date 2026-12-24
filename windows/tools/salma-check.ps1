# Salma connection check (read-only). Run in PowerShell on the PC:
#   powershell -ExecutionPolicy Bypass -File salma-check.ps1
# Changes nothing. Phone numbers and tokens are masked in the output.
$ErrorActionPreference = 'SilentlyContinue'
$ch = Join-Path $env:LOCALAPPDATA 'SalmaAssistant\.whatsapp'
function Mask($s) { ($s -replace '\d{7,}', '[number]') -replace '[0-9a-f]{24,}', '[token]' }
function Row($name, $ok, $note) { '{0,-28} {1,-5} {2}' -f $name, $(if ($ok) { 'PASS' } else { 'FAIL' }), $note }

"=== Salma check $(Get-Date -Format 'yyyy-MM-dd HH:mm') ==="
$build = Get-Content "$env:LOCALAPPDATA\Programs\SalmaAssistant\app\build.json" -Raw | ConvertFrom-Json
Row 'Installed build' $true $(if ($build) { "$($build.version) $($build.commit.Substring(0,7))" } else { 'older build (no build.json)' })

$node = Get-Process node -ErrorAction SilentlyContinue
Row 'Assistant running (node)' ([bool]$node) "$(@($node).Count) node process(es)"

$s = Invoke-RestMethod http://127.0.0.1:8790/api/state -TimeoutSec 5
Row 'Control panel answers' ([bool]$s) 'http://127.0.0.1:8790'
Row 'WhatsApp connected' ($s.status -eq 'connected') "status: $($s.status)"

$ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress
Row 'PC home address' ([bool]$ip) "$ip"
$profile = (Get-NetConnectionProfile | Select-Object -First 1)
Row 'Network is Private' ($profile.NetworkCategory -eq 'Private') "$($profile.Name): $($profile.NetworkCategory)"

$ports = (Get-Content (Join-Path $ch 'tv.json') -Raw | ConvertFrom-Json).ports
if (-not $ports) { $ports = @(8787) }
foreach ($p in $ports) {
  $listen = Get-NetTCPConnection -LocalPort $p -State Listen
  Row "Screen listens on $p" ([bool]$listen) $(if ($listen) { "on $($listen[0].LocalAddress)" } else { 'not listening' })
  if ($ip) {
    $t = Test-NetConnection $ip -Port $p -WarningAction SilentlyContinue
    Row "Reachable at ${ip}:$p" $t.TcpTestSucceeded 'from this PC'
  }
}

$fw = Get-NetFirewallApplicationFilter | Where-Object { $_.Program -like '*node*' } | Get-NetFirewallRule | Where-Object { $_.Enabled -eq 'True' -and $_.Direction -eq 'Inbound' }
$allowPrivate = $fw | Where-Object { $_.Action -eq 'Allow' -and ($_.Profile -match 'Private|Any') }
$blocks = $fw | Where-Object { $_.Action -eq 'Block' }
Row 'Firewall allows Node (Private)' ([bool]$allowPrivate) "$(@($allowPrivate).Count) allow, $(@($blocks).Count) block rule(s)"

Row 'Screen PIN exists' (Test-Path (Join-Path $ch 'tv-pin')) ''
$ff = Get-Command ffmpeg -ErrorAction SilentlyContinue
$ffBundled = Test-Path "$env:LOCALAPPDATA\Programs\SalmaAssistant\app\ffmpeg\bin\ffmpeg.exe"
Row 'ffmpeg (Salma voice)' ($ff -or $ffBundled) $(if ($ffBundled) { 'bundled' } elseif ($ff) { 'on PATH' } else { 'missing' })

""
"--- last 25 log lines (masked) ---"
Get-Content (Join-Path $ch 'logs\system.log') -Tail 25 | ForEach-Object { Mask $_ }
""
"--- last 10 daemon lines (masked) ---"
Get-Content (Join-Path $ch 'logs\daemon.log') -Tail 10 | ForEach-Object { Mask $_ }
""
"Copy everything above into the Claude Code chat."
