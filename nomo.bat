@echo off
title NOMO DATABASE STUDIO (Port 7450)
color 0B
cd /d "%~dp0"

:: ====================================================================
:: NOMO DATABASE STUDIO - PRIMARY LAUNCHER
:: Hardened for Windows 10/11 and Microsoft Defender Compliance
:: - Full support for directory paths with spaces
:: - Automatic delegation to Python supervisor (Zero byte-drift)
:: - Automated TCP socket detection for zero-refused browser auto-launch
:: ====================================================================

if "%NOMO_PORT%"=="" set NOMO_PORT=7450

:: 1. If backend virtual environment and nomo_studio.py exist, delegate to Python Supervisor
if exist "%~dp0backend\venv\Scripts\python.exe" if exist "%~dp0scripts\nomo_studio.py" (
    "%~dp0backend\venv\Scripts\python.exe" "%~dp0scripts\nomo_studio.py" %*
    goto :end
)

if exist "C:\Python314\python.exe" if exist "%~dp0scripts\nomo_studio.py" (
    "C:\Python314\python.exe" "%~dp0scripts\nomo_studio.py" %*
    goto :end
)

where python >nul 2>&1
if not errorlevel 1 if exist "%~dp0scripts\nomo_studio.py" (
    python "%~dp0scripts\nomo_studio.py" %*
    goto :end
)

:: 2. Standalone Native Batch Fallback
if "%1"=="--clean" (
    echo [*] Pruning Next.js dev cache...
    if exist "%~dp0nomo\apps\studio\.next\dev" rmdir /s /q "%~dp0nomo\apps\studio\.next\dev"
)
set STUDIO_PORT=%NOMO_PORT%
set PORT=%NOMO_PORT%
set STUDIO_FRAMEWORK=next
set NEXT_TELEMETRY_DISABLED=1
set NODE_OPTIONS=--max-old-space-size=4096 --no-warnings

echo +====================================================================+
echo ^|                  NOMO SYSTEM CONTROL CENTER                        ^|
echo ^|        Dedicated Supabase Studio on Next.js 16 - Port %NOMO_PORT%        ^|
echo +====================================================================+
echo ^|  Database Studio: http://localhost:%NOMO_PORT%/project/default          ^|
echo ^|  Admin Portal:    http://localhost:%NOMO_PORT%/nomo-admin               ^|
echo ^|  Target Database: 127.0.0.1:5432 / nomo-erp                       ^|
echo ^|  Postgres-Meta:   http://127.0.0.1:1337                           ^|
echo +====================================================================+
echo.

:: Clear ports cleanly using native netstat and taskkill
echo [1/4] Enforcing port hygiene...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":%NOMO_PORT% " ^| findstr /i "LISTENING" 2^>nul') do taskkill /F /PID %%p >nul 2>&1
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":1337 " ^| findstr /i "LISTENING" 2^>nul') do taskkill /F /PID %%p >nul 2>&1

:: Check PostgreSQL 18
echo [2/4] Checking PostgreSQL 18 on port 5432...
netstat -ano | findstr /R /C:":5432 .*LISTENING" >nul 2>&1
if not errorlevel 1 goto :pg_ready

net start postgresql-x64-18 >nul 2>&1
ping -n 3 127.0.0.1 >nul

netstat -ano | findstr /R /C:":5432 .*LISTENING" >nul 2>&1
if not errorlevel 1 goto :pg_ready

echo [WARNING] PostgreSQL is not running on port 5432.
echo           Please verify PostgreSQL 18 service or Supabase is started.
goto :pg_continue

:pg_ready
echo [OK] PostgreSQL 18 is active on port 5432.
:pg_continue

:: Start Postgres-Meta on port 1337
echo [3/4] Starting Postgres-Meta Engine on port 1337...
start "NOMO Postgres-Meta" /min cmd /c "cd /d ""%~dp0nomo\postgres-meta-server"" && node dist/server/server.js"

:: Auto-open browser when ready using dedicated TCP socket prober
if exist "%~dp0scripts\open_browser_when_ready.js" (
    start /B "" node "%~dp0scripts\open_browser_when_ready.js" http://localhost:%NOMO_PORT%/nomo-admin
)

:: Start Studio Next.js 16 (Auto-detect Production vs Turbopack)
cd /d "%~dp0nomo\apps\studio"
if exist ".next\BUILD_ID" if not "%1"=="--dev" (
    echo [4/4] Starting Nomo Studio in Production Mode on http://localhost:%NOMO_PORT%/nomo-admin ...
    node "node_modules\next\dist\bin\next" start -H 127.0.0.1 -p %NOMO_PORT%
) else (
    echo [4/4] Starting Nomo Studio with Turbopack on http://localhost:%NOMO_PORT%/nomo-admin ...
    node "node_modules\next\dist\bin\next" dev --turbopack -H 127.0.0.1 -p %NOMO_PORT%
)

:cleanup
cd /d "%~dp0"
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":1337 " ^| findstr /i "LISTENING" 2^>nul') do taskkill /F /PID %%p >nul 2>&1

:end
