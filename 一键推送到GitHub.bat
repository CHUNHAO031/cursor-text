@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 当前目录: %cd%
echo.

echo ========== 检查 Git 是否可用 ==========
where git >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未找到 git。请用 Git Bash 打开本目录并运行: bash 一键推送到GitHub.sh
    echo 或从开始菜单打开 "Git Bash"，再执行: cd /c/Users/Administrator/Documents/cursor-text
    echo 然后: bash 一键推送到GitHub.sh
    pause
    exit /b 1
)

echo ========== 1. git status ==========
git status
echo.

echo ========== 2. git add . ==========
git add .
echo.

echo ========== 3. git commit（必须有这一步） ==========
git commit -m "Initial commit: universe canvas, CosmicRenderer, effect generator"
echo.

echo ========== 4. git branch -M main ==========
git branch -M main
echo.

echo ========== 5. git push ==========
git push -u origin main
echo.

if %errorlevel% equ 0 (
    echo 成功！请打开: https://github.com/CHUNHAO031/cursor-text
) else (
    echo 推送失败。请用 Git Bash 运行 一键推送到GitHub.sh 查看详细错误。
)
pause
