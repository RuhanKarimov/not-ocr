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
if errorlevel 1 goto err
pushd server
call npm install
if errorlevel 1 goto err
if not exist .dev.vars copy .dev.vars.example .dev.vars >nul
popd
echo Kurulum tamam.
echo API anahtarlarini server\.dev.vars dosyasina yazin, sonra baslat.bat calistirin.
pause
exit /b 0

:err
echo [HATA] Kurulum basarisiz.
pause
exit /b 1
