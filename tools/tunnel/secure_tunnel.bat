@echo off
setlocal
:: ====================================================================
:: SECURE ENTERPRISE TUNNEL LAUNCHER
:: Safely exposes local services for remote mobile/client testing
:: Usage: secure_tunnel.bat [erp|admin|backend]
:: ====================================================================

set TARGET_PORT=20202
set SERVICE_NAME=ERP Frontend

if "%1"=="admin" (
    set TARGET_PORT=7450
    set SERVICE_NAME=NOMO-ADMIN Control Portal
)
if "%1"=="backend" (
    set TARGET_PORT=20203
    set SERVICE_NAME=Backend API Gateway
)

echo ====================================================================
echo  Launching Secure Tunnel for: %SERVICE_NAME% (Port %TARGET_PORT%)
echo ====================================================================

where cloudflared >nul 2>&1
if not errorlevel 1 (
    echo [*] Cloudflare Tunnel detected. Initiating ephemeral tunnel...
    cloudflared tunnel --url http://127.0.0.1:%TARGET_PORT%
    goto :EOF
)

where ngrok >nul 2>&1
if not errorlevel 1 (
    echo [*] Ngrok detected. Initiating HTTP tunnel...
    ngrok http %TARGET_PORT%
    goto :EOF
)

echo [ERROR] Neither 'cloudflared' nor 'ngrok' was detected on system PATH.
echo Please install cloudflared (winget install Cloudflare.cloudflared) or ngrok.
pause
