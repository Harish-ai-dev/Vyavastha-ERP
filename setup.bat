@echo off
title Vyavastha Enterprise ERP (Environment Setup & Provisioning)
color 0B
cd /d "%~dp0"

echo +====================================================================+
echo ^|                    VYAVASTHA ENTERPRISE ERP                        ^|
echo ^|           Environment Setup ^& Dependency Provisioning              ^|
echo +====================================================================+
echo ^|  Components:                                                       ^|
echo ^|  [1/4] System Prerequisite Validation (Python 3.10+, Node.js, npm) ^|
echo ^|  [2/4] Backend Virtual Environment Provisioning ^& Repair           ^|
echo ^|  [3/4] Frontend Dependencies Installation (npm)                    ^|
echo ^|  [4/4] Runtime Directories ^& Storage Verification                 ^|
echo +====================================================================+
echo.

:: [1/4] Check prerequisites
echo [1/4] Validating system prerequisites...
where python >nul 2>&1
if errorlevel 1 (
    echo.
    echo  [ERROR] Python is not installed or not in system PATH!
    echo  Please install Python 3.10 or higher from https://python.org
    echo  Ensure 'Add python.exe to PATH' is checked during installation.
    echo.
    pause & exit /b 1
)

python -c "import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)" >nul 2>&1
if errorlevel 1 (
    echo.
    echo  [ERROR] Unsupported Python version detected.
    echo  Vyavastha ERP requires Python 3.10 or higher.
    for /f "tokens=*" %%v in ('python --version 2^>^&1') do echo  Detected: %%v
    echo.
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('python --version 2^>^&1') do echo   * Python:   %%v

where node >nul 2>&1
if errorlevel 1 (
    echo.
    echo  [ERROR] Node.js is not installed or not in system PATH!
    echo  Please install Node.js (v18+) from https://nodejs.org
    echo.
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('node --version 2^>^&1') do echo   * Node.js:  %%v

where npm >nul 2>&1
if errorlevel 1 (
    echo.
    echo  [ERROR] npm package manager is not installed or not in system PATH!
    echo.
    pause & exit /b 1
)
for /f "tokens=*" %%v in ('call npm --version 2^>^&1') do echo   * npm:      v%%v
echo.

:: [2/4] Backend Environment Setup & Repair
echo [2/4] Provisioning Backend Python environment (backend\venv)...
set "VENV_DIR=%CD%\backend\venv"
set "REBUILD_VENV=0"

if exist "backend\venv\Scripts\activate.bat" (
    findstr /C:"VIRTUAL_ENV=%VENV_DIR%" "backend\venv\Scripts\activate.bat" >nul 2>&1
    if errorlevel 1 (
        echo   Folder movement detected! Old virtual environment path is invalid.
        echo   Purging stale virtual environment...
        rmdir /S /Q "backend\venv"
        set "REBUILD_VENV=1"
    ) else (
        echo   Existing virtual environment is healthy and valid.
    )
) else (
    set "REBUILD_VENV=1"
)

if "%REBUILD_VENV%"=="1" (
    echo   Creating fresh Python virtual environment in backend\venv...
    python -m venv backend\venv
    if errorlevel 1 (
        echo.
        echo  [ERROR] Failed to create virtual environment!
        pause & exit /b 1
    )
)

echo   Upgrading pip...
"backend\venv\Scripts\python.exe" -m pip install --upgrade pip --quiet >nul 2>&1

echo   Installing backend dependencies (backend\requirements.txt)...
"backend\venv\Scripts\python.exe" -m pip install -r backend\requirements.txt
if errorlevel 1 (
    echo.
    echo  [ERROR] Failed to install backend Python dependencies!
    pause & exit /b 1
)
echo   Backend environment provisioned successfully.
echo.

:: [3/4] Frontend Environment Setup
echo [3/4] Provisioning Frontend dependencies (frontend\node_modules)...
cd frontend
echo   Installing packages via npm...
call npm install --prefer-offline
if errorlevel 1 (
    echo.
    echo  [ERROR] npm install encountered errors!
    cd ..
    pause & exit /b 1
)
cd ..
echo   Frontend dependencies provisioned successfully.
echo.

:: [4/4] Output Directories & Finalization
echo [4/4] Verifying runtime storage and directories...
if not exist "backend\output" mkdir "backend\output"
if not exist "output" mkdir "output"
echo   Storage directories verified.
echo.

echo +====================================================================+
echo ^|            SETUP ^& PROVISIONING COMPLETED SUCCESSFULLY            ^|
echo +====================================================================+
echo ^|  You can now launch Vyavastha ERP using:                           ^|
echo ^|                                                                    ^|
echo ^|  1. start.bat              [Single-click desktop launch]           ^|
echo ^|  2. host.bat               [Network ^& mobile Wi-Fi gateway]        ^|
echo ^|  3. python start.py        [High-performance production stack]     ^|
echo ^|  4. nomo.bat               [NOMO-ADMIN Database Portal (Port 7450)]^|
echo +====================================================================+
echo.
pause
