@echo off
setlocal enabledelayedexpansion
title Stop Androspect
color 0C

echo.
echo  ==============================================================
echo   STOPPING ALL ANDROSPECT SERVICES & PROCESSES
echo  ==============================================================
echo.

:: 1. Close any console windows launched by start.bat
echo  [*] Closing launcher windows...
taskkill /F /FI "WINDOWTITLE eq Androspect*" /T >nul 2>&1

:: 2. Terminate all node processes running Androspect sidecars or vite dev server
echo  [*] Terminating sidecar and vite server processes...
powershell -NoProfile -Command ^
  "Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | " ^
  "Where-Object { $_.Name -eq 'node.exe' -and ($_.CommandLine -match 'sidecar' -or $_.CommandLine -match 'vite') } | " ^
  "ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; Write-Host ('  [Killed Node Process ' + $_.ProcessId + ']') }"

:: 3. Terminate any remaining processes holding ports 1420, 3001, 42474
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
echo   [OK] All Androspect services, windows, and ports stopped.
echo  ==============================================================
echo.
pause

