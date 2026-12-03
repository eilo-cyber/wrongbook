@echo off
chcp 65001 >nul
title 错题笔记本 - 一键发布到 GitHub
cd /d "%~dp0"

echo ============================================
echo   错题笔记本：一键发布到 GitHub Pages
echo ============================================
echo.
echo 第一步（只需做一次，现在请在浏览器里完成）：
echo   1. 打开 https://github.com/new  登录并新建仓库
echo   2. 仓库名随便填（建议 wrongbook），选 Private
echo   3. 建好后复制页面上的仓库地址，形如：
echo        https://github.com/你的用户名/wrongbook.git
echo.
set /p REPO=把仓库地址粘贴到这里，然后按回车: 

if "%REPO%"=="" (
  echo 没有输入地址，请重新运行本文件。
  pause
  exit /b 1
)

git remote remove origin 2>nul
git remote add origin "%REPO%"
if errorlevel 1 (
  echo.
  echo 地址好像不对，请确认末尾带 .git ，然后重新运行本文件。
  pause
  exit /b 1
)

echo.
echo 正在推送... 首次会弹出浏览器让你登录 GitHub，请点“Authorize”授权。
git push -u origin main
if errorlevel 1 (
  echo.
  echo 推送失败，请把上面的提示截图发给我，我帮你继续。
  pause
  exit /b 1
)

echo.
echo 推送成功！还差最后一步（打开 GitHub 网页设置）：
echo.
set "WEBPAGES=%REPO:.git=/settings/pages%"
echo   打开： %WEBPAGES%
echo   - Source 选 Deploy from a branch
echo   - Branch 选 main，目录选 / (root)，点 Save
echo.
echo   等 1-2 分钟，手机访问 https://你的用户名.github.io/wrongbook/
echo   即可按“添加到主屏幕”的方式安装。
echo.
start "" "%WEBPAGES%"
pause