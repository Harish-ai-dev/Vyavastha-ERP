@echo off
setlocal
title Vyavastha Enterprise - Activation Key Generator
cd /d "%~dp0"

echo +====================================================================+
echo ^|            VYAVASTHA ENTERPRISE ACTIVATION KEY GENERATOR           ^|
echo ^|                   Nomo Framework on Supabase                       ^|
echo +====================================================================+
echo.

set PYTHON_EXE=..\..\backend\venv\Scripts\python.exe
if not exist "%PYTHON_EXE%" (
    where python >nul 2>&1
    if not errorlevel 1 (
        set PYTHON_EXE=python
    ) else (
        echo [ERROR] Python environment not found in backend\venv.
        pause
        exit /b 1
    )
)

"%PYTHON_EXE%" keygen.py

pause
