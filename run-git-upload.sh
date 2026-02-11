#!/bin/bash
# 在 Git Bash 中执行：bash run-git-upload.sh
# 或在项目根目录：sh run-git-upload.sh

cd "$(dirname "$0")"

echo ">>> git init"
git init

echo ">>> git add ."
git add .

echo ">>> git status"
git status

echo ">>> git commit"
git commit -m "Initial commit: universe canvas, CosmicRenderer, effect generator"

echo ">>> git branch -M main"
git branch -M main

echo ""
echo "========== 下一步：添加远程并推送 =========="
echo "在 Git Bash 本目录执行："
echo ""
echo "   git remote add origin https://github.com/CHUNHAO031/cursor-text.git"
echo "   # 或: git remote add origin https://github.com/CHUNHAO031/cursor-text"
echo "   git push -u origin main"
echo ""
