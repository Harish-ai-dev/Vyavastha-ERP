@echo off
title Vyavastha Enterprise ERP - Local Network
color 0B
cd /d "%~dp0"

if "%FRONTEND_PORT%"=="" set FRONTEND_PORT=20202
if "%BACKEND_PORT%"=="" set BACKEND_PORT=20203

set LOCAL_IP=127.0.0.1
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /i "IPv4"') do (
    for /f "tokens=1" %%b in ("%%a") do (
        echo %%b | findstr /b /c:"192.168." /c:"10." >nul 2>&1
        if not errorlevel 1 set "LOCAL_IP=%%b"
    )
)

echo +====================================================================+
echo ^|                    VYAVASTHA ENTERPRISE ERP                        ^|
echo ^|           Local Network ^& Mobile Gateway Operations                ^|
echo +====================================================================+
echo ^|  Local PC Access:  http://localhost:%FRONTEND_PORT%                          ^|
echo ^|  Mobile / LAN URL: http://%LOCAL_IP%:%FRONTEND_PORT%                          ^|
echo ^|  Backend Gateway:  http://%LOCAL_IP%:%BACKEND_PORT%/api/v1                  ^|
echo ^|  Database Engine:  Nomo Framework on Supabase PostgreSQL (5432)   ^|
echo ^|  Database UI:      http://localhost:%FRONTEND_PORT%/database                 ^|
echo +====================================================================+
echo.

:: Clear ports cleanly before starting
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort %FRONTEND_PORT%,%BACKEND_PORT% -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }" >nul 2>&1

echo Starting Backend API Gateway on port %BACKEND_PORT% (0.0.0.0)...
cd backend
start /B "" "venv\Scripts\python.exe" -m uvicorn main:app --host 0.0.0.0 --port %BACKEND_PORT%
cd ..

if exist "scripts\open_browser_when_ready.js" (
    start /B "" node "scripts\open_browser_when_ready.js" http://localhost:%FRONTEND_PORT%
)

echo Starting Frontend on port %FRONTEND_PORT% (0.0.0.0)...
cd frontend

if "%1"=="--dev" goto :run_dev
if "%1"=="dev" goto :run_dev

if exist ".next\BUILD_ID" (
    echo [FAST START] Pre-compiled cache detected. Launching in 1-millisecond instant mode...
    call npx next start -H 0.0.0.0 -p %FRONTEND_PORT%
    goto :end
)

echo [BUILD] Building production cache for instant sub-second response times...
call npm run build
call npx next start -H 0.0.0.0 -p %FRONTEND_PORT%
goto :end

:run_dev
echo [DEV] Starting in development mode with hot-reloading...
call npm run dev -- -H 0.0.0.0 -p %FRONTEND_PORT%

:end
