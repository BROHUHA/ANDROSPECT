@echo off
setlocal enabledelayedexpansion
title Androspect - Portable Edition
color 0A

echo.
echo  ==============================================================
echo         ANDROSPECT - Portable Edition
echo  ==============================================================
echo.

cd /d "%~dp0"

:: ========================================
:: 1. Check Node.js
:: ========================================
where node >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Node.js is not installed or not in PATH.
    echo  Download from: https://nodejs.org/
    echo.
    pause
    exit /b 1
)
for /f "delims=" %%v in ('node --version 2^>nul') do echo  [OK] Node.js: %%v

:: ========================================
:: 2. Check Java
:: ========================================
where java >nul 2>&1
if %errorlevel% neq 0 (
    echo  [WARNING] Java JDK not detected. APK building requires Java 11+.
    echo  Download from: https://adoptium.net/
    echo.
) else (
    for /f "delims=" %%v in ('java -version 2^>^&1') do (
        echo  [OK] Java: %%v
        goto :java_done
    )
    :java_done
)

echo.

:: ========================================
:: 3. Create Downloads output directory
:: ========================================
set "DL_DIR=%USERPROFILE%\Downloads\Androspect"
if not exist "%DL_DIR%" mkdir "%DL_DIR%"
echo  [OK] APK output: %DL_DIR%

:: ========================================
:: 4. Install sidecar deps if needed (one-time, only socket.io)
:: ========================================
if not exist "sidecar\node_modules" (
    if exist "sidecar\package.json" (
        echo  [*] Installing sidecar dependencies (one-time, ~5 seconds)...
        pushd sidecar
        call npm install --production 2>nul
        popd
        if exist "sidecar\node_modules" (
            echo  [OK] Dependencies installed.
        ) else (
            echo  [WARNING] Could not install sidecar deps. C2 server may not work.
        )
        echo.
    )
)

:: ========================================
:: 5. Kill any stale processes on our ports
:: ========================================
echo  [*] Checking for port conflicts...
set "CONFLICT=0"

:: Check port 1420 (frontend)
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr ":1420 " ^| findstr "LISTENING"') do (
    if not "%%a"=="" if not "%%a"=="0" (
        echo  [!] Port 1420 in use by PID %%a - terminating...
        taskkill /F /PID %%a /T >nul 2>&1
        set "CONFLICT=1"
    )
)

:: Check port 3001 (build server)
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr ":3001 " ^| findstr "LISTENING"') do (
    if not "%%a"=="" if not "%%a"=="0" (
        echo  [!] Port 3001 in use by PID %%a - terminating...
        taskkill /F /PID %%a /T >nul 2>&1
        set "CONFLICT=1"
    )
)

:: Check port 42474 (C2)
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr ":42474 " ^| findstr "LISTENING"') do (
    if not "%%a"=="" if not "%%a"=="0" (
        echo  [!] Port 42474 in use by PID %%a - terminating...
        taskkill /F /PID %%a /T >nul 2>&1
        set "CONFLICT=1"
    )
)

if "%CONFLICT%"=="1" (
    echo  [OK] Stale processes cleared. Waiting 2 seconds...
    ping 127.0.0.1 -n 3 >nul
) else (
    echo  [OK] All ports are free.
)

echo.
echo  ==============================================================
echo   STARTING SERVICES
echo  ==============================================================
echo.

:: ========================================
:: 6. Start Build Server (port 3001)
:: ========================================
echo  [+] Starting Build Server on port 3001...
start "Androspect-Build-Server-3001" /MIN node sidecar\build-server.js

:: Brief pause to let build server initialize
ping 127.0.0.1 -n 2 >nul

:: ========================================
:: 7. Start C2 Socket.io Server (port 42474)
:: ========================================
echo  [+] Starting C2 Server on port 42474...
start "Androspect-C2-Server-42474" /MIN node sidecar\server.js 42474

:: ========================================
:: 8. Auto-open browser after server starts
:: ========================================
start "" /B cmd /c "ping 127.0.0.1 -n 4 >nul & start http://localhost:1420"

echo.
echo  ==============================================================
echo   SERVICES ACTIVE:
echo    - Web UI:       http://localhost:1420
echo    - Build API:    http://localhost:3001
echo    - C2 Socket.io: http://localhost:42474
echo    - APK Output:   %DL_DIR%
echo.
echo   Opening browser at http://localhost:1420...
echo   Press Ctrl+C to stop the server.
echo  ==============================================================
echo.

:: ========================================
:: 9. Start production frontend server (blocking - keeps window open)
:: ========================================
node sidecar\serve.js
