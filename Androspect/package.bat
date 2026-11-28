@echo off
setlocal enabledelayedexpansion
title Androspect - Portable Package Builder
color 0B

echo.
echo  ==============================================================
echo   ANDROSPECT - Portable Package Builder
echo  ==============================================================
echo.
echo   Creates a self-contained folder that runs on ANY Windows PC.
echo   Only Java (11+) and Node.js (18+) are needed to run it.
echo.

cd /d "%~dp0"

:: ========================================
:: 1. Check build prerequisites
:: ========================================
echo  [Step 1/6] Checking build prerequisites...

where node >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo  [ERROR] Node.js is required to build. Install from https://nodejs.org/
    pause
    exit /b 1
)
for /f "delims=" %%v in ('node --version 2^>nul') do echo   [OK] Node.js: %%v

:: ========================================
:: 2. Build the frontend
:: ========================================
echo.
echo  [Step 2/6] Building frontend...

if not exist "node_modules" (
    echo   [*] Installing frontend dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo  [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

call npm run build
if %errorlevel% neq 0 (
    echo  [ERROR] Frontend build failed.
    pause
    exit /b 1
)

:: Verify build output
if not exist "dist\index.html" (
    echo  [ERROR] Build succeeded but dist/index.html not found!
    pause
    exit /b 1
)
echo   [OK] Frontend built to dist/

:: ========================================
:: 3. Install sidecar dependencies
:: ========================================
echo.
echo  [Step 3/6] Installing sidecar dependencies...

cd sidecar
if not exist "node_modules" (
    call npm install --production
)
cd ..
echo   [OK] Sidecar dependencies ready

:: ========================================
:: 4. Locate embedded tools
:: ========================================
echo.
echo  [Step 4/6] Checking embedded tools...

:: Try to find zipalign if not already in Factory/
if not exist "Factory\zipalign.exe" (
    set "ZIPALIGN_FOUND=0"

    :: Check Factory/build-tools/
    if exist "Factory\build-tools" (
        for /d %%d in ("Factory\build-tools\*") do (
            if exist "%%d\zipalign.exe" (
                copy "%%d\zipalign.exe" "Factory\zipalign.exe" >nul
                echo   [OK] Copied zipalign.exe from %%d
                set "ZIPALIGN_FOUND=1"
            )
        )
    )

    :: Check ANDROID_HOME
    if "!ZIPALIGN_FOUND!"=="0" (
        if defined ANDROID_HOME (
            for /d %%d in ("%ANDROID_HOME%\build-tools\*") do (
                if exist "%%d\zipalign.exe" (
                    copy "%%d\zipalign.exe" "Factory\zipalign.exe" >nul
                    echo   [OK] Copied zipalign.exe from Android SDK
                    set "ZIPALIGN_FOUND=1"
                )
            )
        )
    )

    if "!ZIPALIGN_FOUND!"=="0" (
        echo   [INFO] zipalign.exe not found. APKs will still work without it.
    )
) else (
    echo   [OK] zipalign.exe present
)

:: Report on all Factory tools
if exist "Factory\apktool.jar" (echo   [OK] apktool.jar) else (echo   [WARN] apktool.jar MISSING!)
if exist "Factory\sign.jar" (echo   [OK] sign.jar) else (echo   [WARN] sign.jar MISSING!)
if exist "Factory\debug.keystore" (echo   [OK] debug.keystore) else (echo   [WARN] debug.keystore MISSING!)

:: ========================================
:: 5. Assemble the portable package
:: ========================================
echo.
echo  [Step 5/6] Assembling portable package...

set "PKG_DIR=%~dp0..\Androspect-Portable"

:: Clean previous
if exist "%PKG_DIR%" (
    echo   [*] Removing old package...
    rmdir /S /Q "%PKG_DIR%"
)
mkdir "%PKG_DIR%"

:: dist/ (pre-built frontend)
echo   [*] Copying pre-built frontend...
xcopy /E /I /Q "dist" "%PKG_DIR%\dist" >nul

:: sidecar/ (build-server.js, server.js, serve.js + node_modules)
echo   [*] Copying sidecar servers...
mkdir "%PKG_DIR%\sidecar"
copy "sidecar\build-server.js" "%PKG_DIR%\sidecar\" >nul
copy "sidecar\server.js" "%PKG_DIR%\sidecar\" >nul
copy "sidecar\serve.js" "%PKG_DIR%\sidecar\" >nul
copy "sidecar\package.json" "%PKG_DIR%\sidecar\" >nul
if exist "sidecar\node_modules" (
    xcopy /E /I /Q "sidecar\node_modules" "%PKG_DIR%\sidecar\node_modules" >nul
)

:: Factory/ (all embedded tools)
echo   [*] Copying Factory tools and payload sources...
xcopy /E /I /Q "Factory" "%PKG_DIR%\Factory" >nul

:: Create Output directory
mkdir "%PKG_DIR%\Output" 2>nul

:: Copy launcher scripts
echo   [*] Creating launchers...
copy "portable-launcher.bat" "%PKG_DIR%\Androspect.bat" >nul
copy "portable-stop.bat" "%PKG_DIR%\Stop.bat" >nul
if exist "open-firewall-port.bat" copy "open-firewall-port.bat" "%PKG_DIR%\Open-Firewall.bat" >nul

:: ========================================
:: 6. Create README
:: ========================================
echo.
echo  [Step 6/6] Creating README...

(
echo # Androspect - Portable Edition
echo.
echo ## Requirements
echo.
echo - **Node.js** 18+ — https://nodejs.org/
echo - **Java JDK** 11+ — https://adoptium.net/ ^(for APK building only^)
echo.
echo ## Quick Start
echo.
echo 1. Double-click **Androspect.bat**
echo 2. Browser opens automatically to http://localhost:1420
echo 3. Navigate to Payload Builder to create APKs
echo.
echo ## Output
echo.
echo Built APKs are saved to: `%%USERPROFILE%%\Downloads\Androspect\`
echo.
echo ## Embedded Tools ^(No Installation Needed^)
echo.
echo ^| Tool ^| Purpose ^|
echo ^|---^|---^|
echo ^| apktool.jar ^| APK decompile/recompile ^|
echo ^| sign.jar ^| APK signing ^(v1+v2 scheme^) ^|
echo ^| debug.keystore ^| Debug signing key ^|
echo ^| zipalign.exe ^| APK alignment ^(optional^) ^|
echo ^| serve.js ^| Production frontend server ^|
echo ^| build-server.js ^| APK build pipeline ^|
echo ^| server.js ^| C2 Socket.io server ^|
echo.
echo ## Stopping
echo.
echo Double-click **Stop.bat** or press Ctrl+C in the server window.
echo.
echo ## Ports Used
echo.
echo ^| Port ^| Service ^|
echo ^|---^|---^|
echo ^| 1420 ^| Web UI ^(frontend^) ^|
echo ^| 3001 ^| Build API ^(APK pipeline^) ^|
echo ^| 42474 ^| C2 Socket.io ^(device comms^) ^|
) > "%PKG_DIR%\README.md"

:: ========================================
:: Summary
:: ========================================

:: Calculate package size
set "SIZE=0"
for /f "tokens=3" %%a in ('dir /s "%PKG_DIR%" 2^>nul ^| findstr "File(s)"') do set "SIZE=%%a"

echo.
echo  ==============================================================
echo   PORTABLE PACKAGE CREATED SUCCESSFULLY!
echo  ==============================================================
echo.
echo   Location: %PKG_DIR%
echo.
echo   Contents:
echo     Androspect.bat    - Launch the application
echo     Stop.bat          - Stop all services
echo     dist\             - Pre-built frontend (no npm needed)
echo     sidecar\          - Server scripts + socket.io
echo     Factory\          - Embedded tools (apktool, sign.jar, etc.)
echo     README.md         - Quick start guide
echo.
echo   To run on ANY Windows PC:
echo     1. Copy the Androspect-Portable folder
echo     2. Install Node.js 18+ and Java JDK 11+
echo     3. Double-click Androspect.bat
echo.
echo   Built APKs go to: %%USERPROFILE%%\Downloads\Androspect\
echo.
echo  ==============================================================
echo.
pause
