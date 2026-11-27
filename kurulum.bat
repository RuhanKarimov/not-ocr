@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo [HATA] Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurun.
  pause
  exit /b 1
)
call npm install
if errorlevel 1 (
  echo [HATA] Kurulum basarisiz.
  pause
  exit /b 1
)
echo Kurulum tamam. Uygulamayi acmak icin baslat.bat calistirin.
pause
