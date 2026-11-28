@echo off
setlocal enabledelayedexpansion
title Androspect Launcher
color 0A

echo.
echo  ==============================================================
echo         ANDROSPECT - Android Security Research Suite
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
    echo  Please download and install from: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: ========================================
:: 2. Check Java
:: ========================================
where java >nul 2>&1
if %errorlevel% neq 0 (
    echo  [WARNING] Java JDK is not detected in PATH.
    echo  Payload compilation requires Java 11+. Download: https://adoptium.net/
    echo.
) else (
    echo  [OK] Java JDK detected.
)

:: Show versions
for /f "delims=" %%v in ('node --version 2^>nul') do echo  [OK] Node.js: %%v
for /f "delims=" %%v in ('call npm --version 2^>nul') do echo  [OK] npm:     %%v
echo.

:: ========================================
:: 3. Determine mode: Production or Development
:: ========================================
set "MODE=production"
if not exist "dist\index.html" (
    set "MODE=development"
    echo  [INFO] No pre-built frontend found. Running in DEVELOPMENT mode.
    echo.
) else (
    echo  [INFO] Pre-built frontend found. Running in PRODUCTION mode.
    echo.
)

:: ========================================
:: 4. Install dependencies if needed
:: ========================================
if "%MODE%"=="development" (
    if not exist "node_modules" (
        echo  [*] Installing frontend dependencies...
        call npm install
        if %errorlevel% neq 0 (
            color 0C
            echo.
            echo  [ERROR] npm install failed.
            pause
            exit /b 1
        )
        echo  [OK] Frontend dependencies installed.
        echo.
    )
)

:: Check sidecar dependencies (needed for both modes)
if not exist "sidecar\node_modules" (
    if exist "sidecar\package.json" (
        echo  [*] Installing sidecar dependencies...
        pushd sidecar
        call npm install --production
        popd
        echo  [OK] Sidecar dependencies installed.
        echo.
    )
)

:: ========================================
:: 5. Create output directories
:: ========================================
if not exist "Output" (
    mkdir Output
)

:: Create Downloads/Androspect for APK output
set "DL_DIR=%USERPROFILE%\Downloads\Androspect"
if not exist "%DL_DIR%" mkdir "%DL_DIR%"
echo  [OK] APK output: %DL_DIR%

:: ========================================
:: 6. Kill stale processes on our ports
:: ========================================
echo  [*] Checking for port conflicts...
set "CONFLICT=0"

for %%p in (1420 3001 42474) do (
    for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr ":%%p " ^| findstr "LISTENING"') do (
        if not "%%a"=="" if not "%%a"=="0" (
            echo  [!] Port %%p in use by PID %%a - freeing...
            taskkill /F /PID %%a /T >nul 2>&1
            set "CONFLICT=1"
        )
    )
)

if "%CONFLICT%"=="1" (
    echo  [OK] Stale processes cleared. Waiting...
    ping 127.0.0.1 -n 3 >nul
) else (
    echo  [OK] All ports are free.
)

echo.
echo  ==============================================================
echo   STARTING SERVICES
echo  ==============================================================

:: ========================================
:: 7. Launch Build Server (port 3001)
:: ========================================
echo  [+] Starting Build Server on port 3001...
start "Androspect-Build-Server-3001" /MIN node sidecar\build-server.js

:: Brief pause for build server to initialize
ping 127.0.0.1 -n 2 >nul

:: ========================================
:: 8. Launch C2 Socket.io Server (port 42474)
:: ========================================
echo  [+] Starting C2 Socket.io Server on port 42474...
start "Androspect-C2-Server-42474" /MIN node sidecar\server.js 42474

:: ========================================
:: 9. Auto-open browser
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
if "%MODE%"=="production" (
    echo   Mode: PRODUCTION (pre-built frontend, no npm needed^)
) else (
    echo   Mode: DEVELOPMENT (Vite dev server with HMR^)
)
echo.
echo   Opening browser at http://localhost:1420...
echo   Press Ctrl+C to stop the server.
echo  ==============================================================
echo.

:: ========================================
:: 10. Launch the appropriate frontend server
:: ========================================
if "%MODE%"=="production" (
    node sidecar\serve.js
) else (
    call npm run dev
)
