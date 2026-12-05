@echo off
title VYAVASTHA ENTERPRISE ERP
color 0B
cd /d "%~dp0"

:: ====================================================================
:: VYAVASTHA ENTERPRISE ERP — PRIMARY PRODUCTION LAUNCHER
:: Hardened for Windows 10/11 & Microsoft Defender Compliance
:: - Zero PowerShell execution (prevents Attack Surface Reduction / AMSI blocks)
:: - Zero WMIC commands (prevents deprecated WMIC failure on Win 11)
:: - Binds strictly to 127.0.0.1 (prevents Windows Defender Firewall popups)
:: - Automatic fallback between Python Supervisor and Pure Native Batch
:: ====================================================================

if "%FRONTEND_PORT%"=="" set FRONTEND_PORT=20202
if "%BACKEND_PORT%"=="" set BACKEND_PORT=20203

:: 1. If backend virtual environment & start.py exist, delegate to Python Supervisor
:: (Handles graceful Ctrl+C, port polling, socket health checks, and process tree cleanup)
if exist "%~dp0backend\venv\Scripts\python.exe" if exist "%~dp0start.py" (
    "%~dp0backend\venv\Scripts\python.exe" "%~dp0start.py" %*
    goto :end
)

if exist "C:\Python314\python.exe" if exist "%~dp0start.py" (
    "C:\Python314\python.exe" "%~dp0start.py" %*
    goto :end
)

if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" if exist "%~dp0start.py" (
    "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" "%~dp0start.py" %*
    goto :end
)

where python >nul 2>&1
if not errorlevel 1 if exist "%~dp0start.py" (
    python "%~dp0start.py" %*
    goto :end
)

:: 2. Standalone Native Batch Fallback (Zero PowerShell / Zero WMIC)
echo +====================================================================+
echo ^|                    VYAVASTHA ENTERPRISE ERP                        ^|
echo ^|            Multi-Tenant Business Operations Platform               ^|
echo +====================================================================+
echo ^|  Frontend App:     http://localhost:%FRONTEND_PORT%                          ^|
echo ^|  Backend Gateway:  http://127.0.0.1:%BACKEND_PORT%/api/v1  (Docs: /docs)     ^|
echo ^|  Database Engine:  Nomo Framework on Supabase PostgreSQL (5432)   ^|
echo ^|  Database Studio:  http://localhost:7450 (Standalone: nomo.bat)       ^|
echo +====================================================================+
echo.

:: Clear ports cleanly using native netstat and taskkill (No PowerShell)
echo [1/3] Enforcing port hygiene...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":%FRONTEND_PORT% " ^| findstr /i "LISTENING" 2^>nul') do taskkill /F /PID %%p >nul 2>&1
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":%BACKEND_PORT% " ^| findstr /i "LISTENING" 2^>nul') do taskkill /F /PID %%p >nul 2>&1

:: Execute Automated Startup Database Backup & Snapshot Rotation
if exist "scripts\backup_database.bat" (
    call "scripts\backup_database.bat"
)

:: Start Backend API Gateway in a dedicated minimized window
echo [2/3] Starting Backend API Gateway on port %BACKEND_PORT%...
cd /d "%~dp0backend"
set "PY_EXE=venv\Scripts\python.exe"
if not exist "%PY_EXE%" set "PY_EXE=python"
start "Vyavastha Backend API Gateway" /min cmd /c "cd /d "%~dp0backend" && "%PY_EXE%" -m uvicorn main:app --host 127.0.0.1 --port %BACKEND_PORT%"
cd /d "%~dp0"

:: Auto-open browser when ready
if exist "scripts\open_browser_when_ready.js" (
    start /B "" node "scripts\open_browser_when_ready.js" http://localhost:%FRONTEND_PORT%
)

:: Start Frontend on port %FRONTEND_PORT% (Bound to 127.0.0.1 to avoid Windows Firewall prompts)
echo [3/3] Starting Frontend on port %FRONTEND_PORT%...
cd /d "%~dp0frontend"

:: Check if user explicitly requested development mode
if "%1"=="--dev" goto :run_dev
if "%1"=="dev" goto :run_dev

:: Fast 1-Millisecond Instant Production Mode using Pre-Built Cache
if exist ".next\BUILD_ID" (
    echo [FAST START] Pre-compiled cache detected. Launching in instant production mode...
    call npx next start -H 127.0.0.1 -p %FRONTEND_PORT%
    goto :cleanup
)

:: If build does not exist, build once then launch
echo [BUILD] Building production cache for instant sub-second response times...
call npm run build
call npx next start -H 127.0.0.1 -p %FRONTEND_PORT%
goto :cleanup

:run_dev
echo [DEV] Starting in development mode with hot-reloading...
if "%FRONTEND_PORT%"=="20202" (
    call npm run dev
) else (
    call npx next dev --webpack -H 127.0.0.1 -p %FRONTEND_PORT%
)

:cleanup
:: Clean up backend process on exit
cd /d "%~dp0"
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":%BACKEND_PORT% " ^| findstr /i "LISTENING" 2^>nul') do taskkill /F /PID %%p >nul 2>&1

:end
