@echo off
title Vyavastha - Go Online
color 0D

echo.
echo  ============================================================
echo     VYAVASTHA - Going Online
echo  ============================================================
echo.

cd /d "%~dp0..\.."

REM -- Check cloudflared exists
if not exist "infra\tunnel\cloudflared.exe" (
    echo  ERROR: Cloudflare not set up yet.
    echo  Please run: infra\tunnel\cloudflare_setup.bat first.
    echo.
    pause & exit /b 1
)

REM -- Check Cloudflare login
if not exist "%USERPROFILE%\.cloudflared\cert.pem" (
    echo  ERROR: Not logged into Cloudflare.
    echo  Please run: infra\tunnel\cloudflare_setup.bat first.
    echo.
    pause & exit /b 1
)

REM -- Check if folder was moved
set "VENV_DIR=%CD%\backend\venv"
if exist "backend\venv\Scripts\activate.bat" (
    findstr /C:"VIRTUAL_ENV=%VENV_DIR%" "backend\venv\Scripts\activate.bat" >nul
    if %errorlevel% neq 0 (
        echo  ERROR: Folder movement detected!
        echo  The virtual environment paths are invalid for this location.
        echo  Please run: setup.bat to automatically repair the environment.
        echo.
        pause & exit /b 1
    )
)

REM -- Build & Start ERP Stack in Background (Ports 20203 + 20202)
echo  [1/3] Building Next.js frontend...
pushd frontend
call npm run build
if %errorlevel% neq 0 (
    popd
    echo  ERROR: Frontend build failed.
    pause & exit /b 1
)
popd
echo  Frontend ready!
echo.

echo  [2/3] Starting Backend API (Port 20203) & Frontend (Port 20202)...
start /B "Backend" cmd /c "cd /d %CD%\backend && venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 20203"
start /B "Frontend" cmd /c "cd /d %CD%\frontend && npm run start -- -H 127.0.0.1 -p 20202"
echo  Waiting for servers to start...
timeout /t 6 /nobreak >nul

powershell -Command "try { Invoke-WebRequest -Uri 'http://127.0.0.1:20203/api/v1/health' -TimeoutSec 4 -UseBasicParsing | Out-Null; Write-Host '  Backend OK (20203)!' } catch { Write-Host '  WARNING: Backend still warming up...' }"
powershell -Command "try { Invoke-WebRequest -Uri 'http://127.0.0.1:20202/' -TimeoutSec 4 -UseBasicParsing | Out-Null; Write-Host '  Frontend OK (20202)!' } catch { Write-Host '  WARNING: Frontend still warming up...' }"
echo.

REM -- Start tunnel
echo  [3/3] Starting Cloudflare tunnel to Frontend (Port 20202)...
echo.

setlocal enabledelayedexpansion
if exist "infra\tunnel\cloudflare\config.yml" (
    set /p DOMAIN=<infra\tunnel\cloudflare\domain.txt
    echo  ============================================================
    echo   APP IS LIVE AT: https://!DOMAIN!
    echo   Link never changes - share with anyone!
    echo.
    echo   Keep this window open to stay online.
    echo   Press Ctrl+C to go offline.
    echo  ============================================================
    echo.
    echo  Opening app in your web browser...
    start https://!DOMAIN!
    infra\tunnel\cloudflared.exe tunnel --config infra\tunnel\cloudflare\config.yml run vedavakya
) else (
    echo  ============================================================
    echo   No permanent domain set up.
    echo   Your temporary link will appear below in seconds...
    echo.
    echo   To get a permanent link run: infra\tunnel\cloudflare_setup.bat
    echo   Keep this window open to stay online.
    echo   Press Ctrl+C to go offline.
    echo  ============================================================
    echo.
    infra\tunnel\cloudflared.exe tunnel --url http://127.0.0.1:20202
)
endlocal

echo.
echo  App is now offline.
pause
