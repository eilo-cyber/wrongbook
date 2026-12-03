@echo off
chcp 65001 >nul
title 错题笔记本 - 本地预览
cd /d "%~dp0"

rem 优先使用随附的 Python（真实可用）；再退回系统 Python。注意 Windows 自带的
rem python3.exe 多半只是应用商店的占位符，所以只把它放在最后兜底。
set "PY="
if exist "%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" (
  set "PY=%USERPROFILE%\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe"
)
if not defined PY ( where python >nul 2>nul && set "PY=python" )
if not defined PY ( set "PY=python3" )

echo.
echo  ============================================
echo   错题笔记本 本地预览
echo  ============================================
echo.
echo  电脑打开：  http://127.0.0.1:8000/
echo  手机打开：  http://<下面显示的IPv4地址>:8000/
echo             （手机和电脑连同一个 Wi-Fi）
echo.
echo  下面「IPv4 地址」那一行，复制到上面网址里即可：
echo.
ipconfig | findstr /i "IPv4"
echo.
echo  提示：手机访问不了时，通常是 Windows 防火墙拦了端口 8000，
echo        首次会弹窗询问是否允许，点「允许访问」即可。
echo.
echo  关闭本窗口即可停止预览。
echo  若浏览器刚打开时显示「无法连接」，等 1 秒刷新一下即可。
echo. & echo. & echo  正在启动…

start "" "http://127.0.0.1:8000/"
"%PY%" -m http.server 8000 --bind 0.0.0.0
pause