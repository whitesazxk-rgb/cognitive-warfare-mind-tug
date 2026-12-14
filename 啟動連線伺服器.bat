@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 心智拉鋸：202X 連線對戰伺服器
echo ============================================================
echo   正在啟動《心智拉鋸》WebSocket 多人連線對戰伺服器...
echo ============================================================
where node >nul 2>&1
if errorlevel 1 (
  echo [錯誤] 系統找不到 Node.js，請先至 https://nodejs.org 安裝 Node.js 18 以上版本。
  pause
  exit /b 1
)
node server.js
pause
