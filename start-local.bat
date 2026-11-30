@echo off
cd /d "%~dp0"
echo.
echo  IT Asset Tracker — mode lokal (127.0.0.1)
echo  Data tidak dikirim ke internet.
echo.
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js belum terpasang. Install dari https://nodejs.org lalu jalankan file ini lagi.
  pause
  exit /b 1
)
node server.mjs
pause
