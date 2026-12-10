@rem autocat-mcp - the MCP server on stdio, shimmed by Scoop for MCP clients
@echo off
where node >nul 2>nul
if errorlevel 1 (
  echo autocat-mcp needs Node.js 18.17 or newer: scoop install nodejs
  exit /b 1
)
node "%~dp0..\index.js" %*
