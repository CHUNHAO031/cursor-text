#!/bin/bash
# 在 Git Bash 里运行：bash 一键推送到GitHub.sh
# 或双击运行（若 .sh 已关联 Git Bash）

cd "$(dirname "$0")"
echo "当前目录: $(pwd)"
echo ""

echo "========== 1. 检查状态 =========="
git status
echo ""

echo "========== 2. 添加所有文件 =========="
git add .
echo ""

echo "========== 3. 提交（必须有这一步才会出现代码） =========="
git commit -m "Initial commit: universe canvas, CosmicRenderer, effect generator"
if [ $? -ne 0 ]; then
  echo ""
  echo ">>> 如果上面显示 'nothing to commit' 或 'no changes'，说明已经提交过，直接执行第 4 步即可。"
  echo ">>> 否则请查看上面的错误信息。"
  echo ""
fi
echo ""

echo "========== 4. 设为 main 分支 =========="
git branch -M main
echo ""

echo "========== 5. 推送到 GitHub =========="
git push -u origin main
echo ""

if [ $? -eq 0 ]; then
  echo ">>> 成功！请打开: https://github.com/CHUNHAO031/cursor-text"
else
  echo ">>> 推送失败。请检查："
  echo "    1. 是否已登录 GitHub（会弹出浏览器或要求输入密码）"
  echo "    2. 用户名是否为 CHUNHAO031，仓库名是否为 cursor-text"
  echo "    3. 若提示 Permission denied，请用 GitHub Personal Access Token 当密码"
fi
