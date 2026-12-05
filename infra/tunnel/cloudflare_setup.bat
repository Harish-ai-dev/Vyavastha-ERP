@echo off
title Vedavakya - Cloudflare One-Time Setup
color 0E

echo.
echo  ============================================================
echo     VEDAVAKYA - Cloudflare Setup (Run ONE TIME only)
echo  ============================================================
echo.

cd /d "%~dp0..\.."

:: ── Step 1: Download cloudflared ────────────────────────────────────
echo  [1/5] Downloading Cloudflare tunnel tool...
if not exist "infra\tunnel\cloudflared.exe" (
    powershell -Command "Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile 'infra\tunnel\cloudflared.exe'"
    if %errorlevel% neq 0 (
        echo  ERROR: Download failed. Check internet connection.
        pause & exit /b 1
    )
    echo  Downloaded successfully!
) else (
    echo  Already downloaded. Skipping.
)
echo.

:: ── Step 2: Login to Cloudflare ─────────────────────────────────────
echo  [2/5] Connecting Cloudflare account...
echo  Browser will open - log in with your Cloudflare account.
echo  Return here once logged in.
echo.
infra\tunnel\cloudflared.exe login
echo.

:: ── Step 3: Create named tunnel ─────────────────────────────────────
echo  [3/5] Creating permanent tunnel...
infra\tunnel\cloudflared.exe tunnel delete vedavakya >nul 2>&1
if not exist "infra\tunnel\cloudflare" mkdir "infra\tunnel\cloudflare"
infra\tunnel\cloudflared.exe tunnel create vedavakya > infra\tunnel\cloudflare\tunnel_output.txt 2>&1
type infra\tunnel\cloudflare\tunnel_output.txt
echo.

:: Auto-extract Tunnel ID using dedicated PowerShell script
echo  Detecting Tunnel ID from Cloudflare...
powershell -ExecutionPolicy Bypass -File "infra\tunnel\get_tunnel_id.ps1"

if not exist "infra\tunnel\cloudflare\tunnel_id.txt" (
    echo.
    echo  ============================================================
    echo   Could not detect Tunnel ID automatically.
    echo   Look above for a line like:
    echo   "Created tunnel vedavakya with id XXXXXXXX-XXXX-..."
    echo   Copy that ID and paste it below.
    echo  ============================================================
    set /p TUNNEL_ID=Paste Tunnel ID manually here: 
    echo %TUNNEL_ID%> infra\tunnel\cloudflare\tunnel_id.txt
) else (
    set /p TUNNEL_ID=<infra\tunnel\cloudflare\tunnel_id.txt
)
echo  Tunnel ID: %TUNNEL_ID%
echo.

:: ── Step 4: Enter your domain ───────────────────────────────────────
echo  [4/5] Domain Configuration
echo  ============================================================
echo   Enter the domain you added to Cloudflare. Any domain works.
echo   Examples:
echo     app.vedavakya.in
echo     quotes.yourbusiness.com
echo     vedavakya.xyz
echo  ============================================================
set /p DOMAIN=Type your domain and press Enter: 
echo.

:: Write config.yml
(
    echo tunnel: vedavakya
    echo credentials-file: %USERPROFILE%\.cloudflared\%TUNNEL_ID%.json
    echo.
    echo ingress:
    echo   - hostname: %DOMAIN%
    echo     service: http://127.0.0.1:20202
    echo   - service: http_status:404
) > infra\tunnel\cloudflare\config.yml
echo %DOMAIN%> infra\tunnel\cloudflare\domain.txt
echo  Configuration saved!
echo.

:: ── Step 5: Route DNS ────────────────────────────────────────────────
echo  [5/5] Setting up DNS for %DOMAIN%...
infra\tunnel\cloudflared.exe tunnel route dns -f vedavakya %DOMAIN%
echo.

echo  ============================================================
echo   SETUP COMPLETE!
echo   Your permanent link: https://%DOMAIN%
echo.
echo   From now on just run: infra\tunnel\online.bat
echo  ============================================================
echo.
pause
