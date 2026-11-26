@echo off
REM Double-click to set up Margins on Windows.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Margins needs Node.js. Install the LTS version from https://nodejs.org, then double-click this file again.
  pause
  exit /b 1
)
node install.js %*
pause
