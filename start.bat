@echo off
REM Androspect Root Launcher - delegates to Androspect\start.bat
cd /d "%~dp0Androspect"
call start.bat %*
