# get_tunnel_id.ps1
# Automatically gets the Tunnel ID for the 'vedavakya' tunnel from Cloudflare

param(
    [string]$CloudflaredPath = ".\internet\cloudflared.exe",
    [string]$OutputFile = "internet\cloudflare\tunnel_id.txt"
)

try {
    Write-Host "  Querying Cloudflare for tunnel ID..."
    $raw = & $CloudflaredPath tunnel list --output json 2>&1
    $tunnels = $raw | ConvertFrom-Json
    $tunnel = $tunnels | Where-Object { $_.name -eq "vedavakya" } | Select-Object -First 1

    if ($tunnel) {
        $id = $tunnel.id.Trim()
        $id | Out-File -FilePath $OutputFile -Encoding ASCII -NoNewline
        Write-Host "  Tunnel ID found: $id"
        exit 0
    } else {
        Write-Host "  ERROR: No tunnel named 'vedavakya' found."
        exit 1
    }
} catch {
    Write-Host "  ERROR: $($_.Exception.Message)"
    exit 1
}
