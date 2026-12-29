@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
    echo Bu bilgisayarda Node.js kurulu degil.
    echo Sunucu icin Node.js LTS kurup tekrar deneyin.
    echo Tek oyuncu icin HTML dosyasini dogrudan acabilirsiniz.
    pause
    exit /b 1
)
set "PORT=8080"
set "HOST=0.0.0.0"
node server.cjs
pause
