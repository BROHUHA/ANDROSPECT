@echo off
title Stop Androspect
color 0C

echo.
echo  ==============================================================
echo   STOPPING ALL ANDROSPECT SERVICES
echo  ==============================================================
echo.

:: 1. Close any console windows launched by the launcher
echo  [*] Closing launcher windows...
taskkill /F /FI "WINDOWTITLE eq Androspect*" /T >nul 2>&1

:: 2. Terminate all node processes running Androspect sidecars
echo  [*] Terminating sidecar and server processes...
powershell -NoProfile -Command ^
  "Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | " ^
  "Where-Object { $_.Name -eq 'node.exe' -and ($_.CommandLine -match 'sidecar' -or $_.CommandLine -match 'serve\.js' -or $_.CommandLine -match 'build-server') } | " ^
  "ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; Write-Host ('  [Killed PID ' + $_.ProcessId + ']') }"

:: 3. Release ports 1420, 3001, 42474
echo  [*] Releasing ports 1420, 3001, 42474...
for %%p in (1420 3001 42474) do (
    for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr ":%%p " ^| findstr "LISTENING"') do (
        if not "%%a"=="" if not "%%a"=="0" (
            taskkill /F /PID %%a /T >nul 2>&1
            echo   [Freed Port %%p (PID %%a)]
        )
    )
)

echo.
echo  ==============================================================
echo   [OK] All Androspect services stopped.
echo  ==============================================================
echo.
pause
