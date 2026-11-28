@echo off
title RideEat SOA - 1-Click Launcher
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run-all.ps1"
if errorlevel 1 (
    echo.
    echo [!] Co loi xay ra khi khoi dong he thong. Nhan phim bat ky de dong...
    pause >nul
)
