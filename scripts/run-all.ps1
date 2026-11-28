[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = "Continue"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir
Set-Location $rootDir

Clear-Host
Write-Host ""
Write-Host "  ================================================================" -ForegroundColor Cyan
Write-Host "         RIDEEAT SOA - 1-CLICK LAUNCHER (TOAN BO HE THONG)        " -ForegroundColor Green
Write-Host "   9 Microservices + Postgres + Redis + Kafka + Gateway + WebApp  " -ForegroundColor DarkGray
Write-Host "  ================================================================" -ForegroundColor Cyan
Write-Host ""

# 1. Ensure .env exists
if (-not (Test-Path ".env")) {
    if (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env" -Force
        Write-Host "[1/5] Da tao tu dong file .env tu .env.example." -ForegroundColor Green
    } else {
        Write-Host "[X] Khong tim thay .env hoac .env.example!" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[1/5] File .env da san sang." -ForegroundColor Green
}

# Read tunnel tokens from .env
$envLines = Get-Content ".env"
function Get-EnvVal([string]$key) {
    $line = $envLines | Where-Object { $_ -match "^\s*$key=" } | Select-Object -First 1
    if ($line) { return ($line -split "=", 2)[1].Trim() }
    return ""
}
$cfToken = Get-EnvVal "CLOUDFLARE_TUNNEL_TOKEN"
$ngrokToken = Get-EnvVal "NGROK_AUTHTOKEN"

# 2. Check Docker CLI & auto-start Docker Desktop if daemon is offline
if (-not (Get-Command "docker" -ErrorAction SilentlyContinue)) {
    Write-Host "[X] Chua cai dat Docker Desktop tren may nay!" -ForegroundColor Red
    exit 1
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
    $dockerExe = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"
    if (-not (Test-Path $dockerExe)) {
        $dockerExe = Join-Path ${env:ProgramFiles(x86)} "Docker\Docker\Docker Desktop.exe"
    }
    if (Test-Path $dockerExe) {
        Write-Host "[2/5] Docker Desktop chua bat -> Dang tu dong mo Docker Desktop..." -ForegroundColor Yellow
        Start-Process $dockerExe
        $ready = $false
        for ($i = 1; $i -le 30; $i++) {
            Start-Sleep -Seconds 3
            docker info *> $null
            if ($LASTEXITCODE -eq 0) { $ready = $true; break }
            Write-Host "      Dang cho Docker Engine khoi dong ($($i * 3)s / 90s)..." -ForegroundColor DarkGray
        }
        if (-not $ready) {
            Write-Host "[X] Docker Desktop khoi dong qua lau. Hay mo Docker Desktop xong va bam chay lai." -ForegroundColor Red
            exit 1
        }
    } else {
        Write-Host "[X] Docker Engine chua chay. Vui long mo Docker Desktop truoc." -ForegroundColor Red
        exit 1
    }
}
Write-Host "[2/5] Docker Engine dang hoat dong." -ForegroundColor Green

# 3. Pick Local Compose vs Real-Domain Cloudflare Tunnel Compose
$composeArgs = @("compose", "-f", "docker-compose.yml")
$modeLabel = "Local Docker (+ Ngrok neu co token)"
if (-not [string]::IsNullOrWhiteSpace($cfToken)) {
    $composeArgs += @("-f", "docker-compose.domain.yml")
    $modeLabel = "Production Real Domain (Cloudflare Tunnel + Static SPA)"
}
Write-Host "[3/5] Che do khoi chay: $modeLabel" -ForegroundColor Cyan

# 4. Limit parallel builds to prevent PyPI/npm network congestion & build/start all containers
$env:COMPOSE_PARALLEL_LIMIT = "2"
Write-Host "[4/5] Dang build va khoi dong toan bo containers (lan dau se mat 1-3 phut)..." -ForegroundColor Yellow
& docker @composeArgs up -d --build
if ($LASTEXITCODE -ne 0) {
    Write-Host "[!] Build gap su co mang tam thoi -> Dang tu dong thu lai lan 2..." -ForegroundColor Yellow
    & docker @composeArgs up -d --build
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[X] Loi khi chay docker compose up!" -ForegroundColor Red
        exit 1
    }
}

# 5. Wait for API Gateway health endpoint
Write-Host "[5/5] Dang cho API Gateway & cac dich vu san sang..." -ForegroundColor Yellow
$gatewayUp = $false
for ($j = 1; $j -le 30; $j++) {
    try {
        $resp = Invoke-WebRequest -Uri "http://localhost:8080/health" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
        if ($resp.StatusCode -eq 200) { $gatewayUp = $true; break }
    } catch {}
    Start-Sleep -Seconds 2
}

Write-Host ""
Write-Host "  ================================================================" -ForegroundColor Green
if ($gatewayUp) {
    Write-Host "    TOAN BO HE THONG RIDEEAT SOA DA CHAY THANH CONG!" -ForegroundColor Green
} else {
    Write-Host "    CONTAINERS DA BAT (Services dang tiep tuc khoi dong)..." -ForegroundColor Yellow
}
Write-Host "  ================================================================" -ForegroundColor Green
Write-Host ""
Write-Host "  + Super-App Web (Unified) : http://localhost:8080" -ForegroundColor Cyan
Write-Host "  + Web Admin Port 3000     : http://localhost:3000" -ForegroundColor White
Write-Host "  + API Gateway Health      : http://localhost:8080/health" -ForegroundColor White
Write-Host "  + Grafana Monitoring      : http://localhost:3001  (admin / rideeat_admin)" -ForegroundColor Magenta
Write-Host "  + Prometheus Metrics      : http://localhost:9090" -ForegroundColor DarkGray

if (-not [string]::IsNullOrWhiteSpace($cfToken)) {
    Write-Host ""
    Write-Host "  [REAL DOMAIN] Cloudflare Tunnel dang chay -> Hay mo ten mien that cua ban!" -ForegroundColor Green
} elseif (-not [string]::IsNullOrWhiteSpace($ngrokToken)) {
    Start-Sleep -Seconds 2
    try {
        $ngrokInfo = Invoke-RestMethod -Uri "http://localhost:4040/api/tunnels" -TimeoutSec 2 -ErrorAction Stop
        $pubUrl = ($ngrokInfo.tunnels | Where-Object { $_.proto -eq "https" } | Select-Object -First 1).public_url
        if ($pubUrl) {
            Write-Host ""
            Write-Host "  [NGROK PUBLIC URL]        : $pubUrl" -ForegroundColor Yellow
            Write-Host "  [SHARE 2 MAY KHAC MANG]   : https://2006phu.github.io/rideeat-soa/?api=$pubUrl" -ForegroundColor Green
        }
    } catch {}
}

Write-Host ""
Write-Host "  Dang mo trinh duyet tai http://localhost:8080 ..." -ForegroundColor Cyan
Start-Process "http://localhost:8080"

Write-Host ""
Read-Host "  Nhan Enter de dong cua so nay (Docker van chay ngam; dung STOP_RIDEEAT.bat de tat)"
