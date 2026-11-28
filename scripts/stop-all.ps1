[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir
Set-Location $rootDir

Write-Host ""
Write-Host "=========================================================" -ForegroundColor Yellow
Write-Host "   DANG DUNG TOAN BO HE THONG RIDEEAT SOA (GIU DATA DB)   " -ForegroundColor Yellow
Write-Host "=========================================================" -ForegroundColor Yellow
Write-Host ""

if (Test-Path "docker-compose.domain.yml") {
    docker compose -f docker-compose.yml -f docker-compose.domain.yml --profile legacy-ngrok down
} else {
    docker compose down
}

Write-Host ""
Write-Host "[OK] Da tat toan bo containers an toan." -ForegroundColor Green
