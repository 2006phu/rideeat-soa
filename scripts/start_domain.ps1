<#
.SYNOPSIS
    Khoi chay toan bo he thong RideEat SOA che do Production len Ten mien that qua Cloudflare Tunnel.
#>
$ErrorActionPreference = "Stop"

Write-Host "=========================================================" -ForegroundColor Cyan
Write-Host "   RIDEEAT SOA - REAL DOMAIN DEPLOY (CLOUDFLARE TUNNEL)  " -ForegroundColor Cyan
Write-Host "=========================================================" -ForegroundColor Cyan

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "[!] Da tao file .env tu .env.example." -ForegroundColor Yellow
}

$envLines = Get-Content ".env"
$tokenLine = $envLines | Where-Object { $_ -match "^CLOUDFLARE_TUNNEL_TOKEN=" } | Select-Object -First 1
$tokenValue = if ($tokenLine) { ($tokenLine -split "=", 2)[1].Trim() } else { "" }

if ([string]::IsNullOrWhiteSpace($tokenValue)) {
    Write-Host "[X] Thieu CLOUDFLARE_TUNNEL_TOKEN trong file .env!" -ForegroundColor Red
    Write-Host "    -> Xem huong dan chi tiet tai: docs/DEPLOY_REAL_DOMAIN.md" -ForegroundColor Yellow
    exit 1
}

Write-Host "[+] Dang build & khoi dong he thong Production + Cloudflare Tunnel..." -ForegroundColor Green
docker compose -f docker-compose.yml -f docker-compose.domain.yml up -d --build

Write-Host ""
Write-Host "[OK] He thong da san sang! Kiem tra container:" -ForegroundColor Green
docker compose -f docker-compose.yml -f docker-compose.domain.yml ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}"
