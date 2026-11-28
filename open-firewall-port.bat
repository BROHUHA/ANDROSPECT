@echo off
title Open Androspect Receiver Port (42474)
echo.
echo ==============================================================
echo   ANDROSPECT - Inbound Firewall Port Configuration
echo ==============================================================
echo.
echo   Configuring Windows Firewall to allow incoming C2 connections
echo   from target Android devices on TCP port 42474...
echo.

net session >nul 2>&1
if %errorLevel% neq 0 (
    echo [!] Requesting administrator elevation...
    powershell -Command "Start-Process '%~f0' -Verb RunAs"
    exit /b
)

netsh advfirewall firewall delete rule name="Androspect C2 Receiver Port 42474" >nul 2>&1
netsh advfirewall firewall add rule name="Androspect C2 Receiver Port 42474" dir=in action=allow protocol=TCP localport=42474 profile=any

if %errorLevel% equ 0 (
    echo.
    echo [OK] Successfully opened TCP port 42474 in Windows Firewall!
    echo [OK] Target Android devices can now connect over Wi-Fi / LAN / WAN.
) else (
    echo.
    echo [ERROR] Failed to add firewall rule. Please run as Administrator.
)
echo.
pause
