@echo off
title Remitio DTS - Notification sender (keep this window open)
cd /d "%~dp0"

set PHP=php
if exist "C:\xampp\php\php.exe" set PHP=C:\xampp\php\php.exe

echo ============================================================
echo   Remitio DTS - sends the notification emails
echo   KEEP THIS WINDOW OPEN (you can minimize it).
echo   It restarts itself every hour so it always uses the latest code.
echo ============================================================
echo.

:loop
"%PHP%" artisan queue:work --tries=3 --sleep=3 --max-time=3600
echo Restarting the notification sender...
timeout /t 2 /nobreak >nul
goto loop
