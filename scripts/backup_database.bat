@echo off
setlocal enabledelayedexpansion

:: ====================================================================
:: NOMO DATABASE ENTERPRISE AUTOMATED STARTUP BACKUP ENGINE
:: Pure PostgreSQL / Supabase Snapshot & Rotation Vault
:: Target: storage\backups\
:: Policy: Retain latest 10 snapshots; auto-rotate older files
:: Native Windows CMD only — Zero WMIC, Zero PowerShell (Anti-Defender Block)
:: ====================================================================

cd /d "%~dp0\.."

:: 1. Ensure storage\backups directory exists
if not exist "storage\backups" mkdir "storage\backups"

:: 2. Format Timestamp YYYYMMDD_HHMMSS using native CMD
set "CURR_DATE=%DATE%"
set "CURR_TIME=%TIME%"
:: Replace spaces with 0 for single-digit hours
set "CURR_TIME=%CURR_TIME: =0%"
:: Extract safe digits: YYYYMMDD_HHMMSS
set "TIMESTAMP=%CURR_DATE:~-4%%CURR_DATE:~4,2%%CURR_DATE:~7,2%_%CURR_TIME:~0,2%%CURR_TIME:~3,2%%CURR_TIME:~6,2%"
:: Sanitize any special characters
set "TIMESTAMP=%TIMESTAMP:/=%"
set "TIMESTAMP=%TIMESTAMP:-=%"
set "TIMESTAMP=%TIMESTAMP:.=%"

set "BACKUP_FILE=storage\backups\nomo_startup_%TIMESTAMP%.dump"

:: 3. Locate pg_dump executable
set PG_DUMP_EXE=
if exist "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" (
    set "PG_DUMP_EXE=C:\Program Files\PostgreSQL\18\bin\pg_dump.exe"
) else if exist "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" (
    set "PG_DUMP_EXE=C:\Program Files\PostgreSQL\17\bin\pg_dump.exe"
) else if exist "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe" (
    set "PG_DUMP_EXE=C:\Program Files\PostgreSQL\16\bin\pg_dump.exe"
) else if exist "C:\Program Files\PostgreSQL\15\bin\pg_dump.exe" (
    set "PG_DUMP_EXE=C:\Program Files\PostgreSQL\15\bin\pg_dump.exe"
) else (
    where pg_dump.exe >nul 2>&1
    if not errorlevel 1 set "PG_DUMP_EXE=pg_dump.exe"
)

if "%PG_DUMP_EXE%"=="" (
    goto :ROTATE
)

:: 4. Verify PostgreSQL port 5432 is responding using standard findstr pipe
netstat -ano | findstr ":5432 " | findstr /i "LISTENING" >nul 2>&1
if errorlevel 1 (
    goto :EOF
)

:: 5. Execute pg_dump
set PGPASSWORD=postgres
if "%PGUSER%"=="" set PGUSER=postgres
if "%PGHOST%"=="" set PGHOST=127.0.0.1
if "%PGPORT%"=="" set PGPORT=5432
if "%PGDATABASE%"=="" set PGDATABASE=nomo-erp

echo [*] Generating automated startup snapshot of '%PGDATABASE%' database...
"%PG_DUMP_EXE%" -U %PGUSER% -h %PGHOST% -p %PGPORT% -d %PGDATABASE% -F c -b -f "%BACKUP_FILE%" >nul 2>&1

if exist "%BACKUP_FILE%" (
    for %%A in ("%BACKUP_FILE%") do (
        if %%~zA gtr 0 (
            echo [BACKUP OK] Database snapshot secured: %BACKUP_FILE% (%%~zA bytes)
        ) else (
            del /f /q "%BACKUP_FILE%" >nul 2>&1
        )
    )
)

:ROTATE
:: 6. Rotation Policy: Retain latest 10 backup archives using native CMD (No PowerShell)
for /f "skip=10 delims=" %%F in ('dir /b /o-d "storage\backups\nomo_startup_*.dump" 2^>nul') do (
    del /f /q "storage\backups\%%F" >nul 2>&1
)

:: 7. Secondary Physical Drive Mirroring (e.g. D:\VyavasthaBackups)
if exist "%BACKUP_FILE%" (
    if "%SECONDARY_BACKUP_DIR%"=="" set SECONDARY_BACKUP_DIR=D:\VyavasthaBackups
    if exist "!SECONDARY_BACKUP_DIR:~0,3!" (
        if not exist "!SECONDARY_BACKUP_DIR!" mkdir "!SECONDARY_BACKUP_DIR!" >nul 2>&1
        copy /y "%BACKUP_FILE%" "!SECONDARY_BACKUP_DIR!\" >nul 2>&1
        for /f "skip=10 delims=" %%S in ('dir /b /o-d "!SECONDARY_BACKUP_DIR!\nomo_startup_*.dump" 2^>nul') do (
            del /f /q "!SECONDARY_BACKUP_DIR!\%%S" >nul 2>&1
        )
    )
)

:EOF
endlocal
