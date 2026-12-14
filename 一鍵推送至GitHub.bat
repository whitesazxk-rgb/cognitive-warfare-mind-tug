@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 心智拉鋸 - 一鍵推送至 GitHub（方案 A 部署準備）

echo ============================================================
echo   《心智拉鋸》方案 A：一鍵推送至你的 GitHub 儲存庫
echo ============================================================
echo.
echo 事前確認：
echo   1. 請先到 https://github.com/new 建立一個空白儲存庫
echo      （請勿勾選 Add a README 或 .gitignore）
echo   2. 複製該儲存庫的 HTTPS 網址，例如：
echo      https://github.com/你的帳號/mind-tug.git
echo.
set /p REPO_URL=請貼上 GitHub 儲存庫網址並按 Enter：

if "%REPO_URL%"=="" (
  echo.
  echo [錯誤] 未輸入任何網址，已取消推送。
  pause
  exit /b 1
)

where git >nul 2>&1
if errorlevel 1 (
  echo.
  echo [錯誤] 系統找不到 Git，請先安裝 Git for Windows。
  pause
  exit /b 1
)

git remote remove origin >nul 2>&1
git remote add origin "%REPO_URL%"
if errorlevel 1 (
  echo.
  echo [錯誤] 設定遠端儲存庫失敗，請檢查貼上的網址是否正確。
  pause
  exit /b 1
)

git branch -M main
echo.
echo 正在推送程式碼與美術資源至 GitHub（若跳出登入視窗請依提示授權）...
git push -u origin main
if errorlevel 1 (
  echo.
  echo [失敗] 推送失敗，請確認 GitHub 帳號登入權限與網址是否正確。
  pause
  exit /b 1
)

echo.
echo ============================================================
echo   推送成功！接下來最後一步就能拿到永久對戰網址：
echo   1. 開啟 https://dashboard.render.com/blueprints
echo   2. 點選「New Blueprint Instance」並選取你剛才推送的儲存庫
echo   3. 點選 Deploy，完成後即可取得 https://xxx.onrender.com！
echo ============================================================
pause
