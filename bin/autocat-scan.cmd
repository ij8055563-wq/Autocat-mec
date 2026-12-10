@rem autocat-scan - Scoop shims this .cmd (Scoop cannot shim a .js file directly)
@echo off
where node >nul 2>nul
if errorlevel 1 (
  echo autocat-scan needs Node.js 18.17 or newer: scoop install nodejs
  exit /b 1
)
node "%~dp0..\bin\autocat-scan.js" %*
