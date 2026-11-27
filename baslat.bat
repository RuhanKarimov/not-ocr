@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules call npm install
if not exist server\node_modules (
  pushd server
  call npm install
  popd
)
rem Backend (Cloudflare Worker) ayri pencerede: http://localhost:8787
start "Not OCR API" cmd /k "cd /d %~dp0server && npx wrangler dev --port 8787"
call npx expo start --web
pause
