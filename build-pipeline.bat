@echo off
REM ============================================================
REM Androspect Full Build Pipeline
REM ============================================================
REM This script:
REM   1. Builds the Android client APK from Java sources
REM   2. Decompiles it to smali via apktool
REM   3. Replaces Factory/Androspect/ with fresh smali
REM   4. Starts the build server + frontend dev server
REM
REM Prerequisites:
REM   - JDK 11+ (JAVA_HOME set)
REM   - Android SDK 34 (ANDROID_HOME set)
REM   - Node.js 18+
REM   - apktool.jar in Factory/
REM ============================================================

echo.
echo ========================================
echo   Androspect Build Pipeline
echo ========================================
echo.

REM Check prerequisites
where java >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Java not found. Install JDK 11+ and set JAVA_HOME.
    exit /b 1
)
echo [OK] Java found

where node >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js not found. Install Node.js 18+.
    exit /b 1
)
echo [OK] Node.js found

REM Set paths
set SCRIPT_DIR=%~dp0
set CLIENT_DIR=%SCRIPT_DIR%Androspect-Client
set FACTORY_DIR=%SCRIPT_DIR%Androspect\Factory
set ANDROSPECT_SRC=%FACTORY_DIR%\Androspect
set APKTOOL_JAR=%FACTORY_DIR%\apktool.jar

echo.
echo [Step 1/4] Building Android client APK...
echo -------------------------------------------
cd /d "%CLIENT_DIR%"

if exist "gradlew.bat" (
    call gradlew.bat assembleRelease
) else (
    echo [ERROR] gradlew.bat not found in %CLIENT_DIR%
    exit /b 1
)

if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] Gradle build failed!
    echo   Make sure Android SDK 34 is installed.
    echo   Run: sdkmanager "platforms;android-34" "build-tools;34.0.0"
    exit /b 1
)

set APK_PATH=%CLIENT_DIR%\app\build\outputs\apk\release\app-release-unsigned.apk
if not exist "%APK_PATH%" (
    set APK_PATH=%CLIENT_DIR%\app\build\outputs\apk\release\app-release.apk
)
if not exist "%APK_PATH%" (
    set APK_PATH=%CLIENT_DIR%\app\build\outputs\apk\debug\app-debug.apk
)
if not exist "%APK_PATH%" (
    echo [ERROR] Built APK not found! Check Gradle output.
    exit /b 1
)

echo [OK] APK built: %APK_PATH%

echo.
echo [Step 2/4] Decompiling APK to smali...
echo -------------------------------------------
if not exist "%APKTOOL_JAR%" (
    echo [ERROR] apktool.jar not found at %APKTOOL_JAR%
    exit /b 1
)

set TEMP_DECOMPILE=%FACTORY_DIR%\_fresh_decompile
java -jar "%APKTOOL_JAR%" d "%APK_PATH%" -o "%TEMP_DECOMPILE%" -f

if %ERRORLEVEL% neq 0 (
    echo [ERROR] apktool decompile failed!
    exit /b 1
)
echo [OK] Decompiled to %TEMP_DECOMPILE%

echo.
echo [Step 3/4] Replacing Factory/Androspect/ with fresh smali...
echo -------------------------------------------

REM Backup old smali
if exist "%ANDROSPECT_SRC%.bak" (
    rmdir /S /Q "%ANDROSPECT_SRC%.bak"
)
rename "%ANDROSPECT_SRC%" "Androspect.bak"

REM Move fresh decompiled output in place
rename "%TEMP_DECOMPILE%" "Androspect"

echo [OK] Factory/Androspect/ updated with fresh SDK 34 smali

echo.
echo [Step 4/4] Installing frontend dependencies...
echo -------------------------------------------
cd /d "%SCRIPT_DIR%Androspect"
call npm install

echo.
echo ========================================
echo   BUILD COMPLETE
echo ========================================
echo.
echo   Factory/Androspect/ now contains SDK 34 smali
echo   Old smali backed up to Factory/Androspect.bak/
echo.
echo   To start the servers:
echo     cd Androspect
echo     start cmd /k "node sidecar/build-server.js"
echo     npm run dev
echo.
echo   Then open the Payload Builder to generate APKs.
echo ========================================
echo.
pause
