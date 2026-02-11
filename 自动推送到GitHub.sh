#!/bin/bash
# 自动完成：检查配置 → add → commit → pull(若需要) → push
# 在 Git Bash 里运行：bash 自动推送到GitHub.sh

cd "$(dirname "$0")"
BRANCH="main"

echo "========== 0. 检查 Git 用户信息（无则无法提交） =========="
if [ -z "$(git config user.email)" ] || [ -z "$(git config user.name)" ]; then
  echo "未配置 user.name / user.email，正在为本仓库设置默认值..."
  git config user.email "CHUNHAO031@users.noreply.github.com"
  git config user.name "CHUNHAO031"
  echo "已设置。若要修改请执行："
  echo "  git config user.email \"你的邮箱\""
  echo "  git config user.name \"你的名字\""
fi
echo "  user.name  = $(git config user.name)"
echo "  user.email = $(git config user.email)"
echo ""

echo "========== 1. 添加所有文件 =========="
git add .
echo "已添加。"
echo ""

echo "========== 2. 查看将提交的文件数量 =========="
N=$(git diff --cached --numstat | wc -l)
echo "暂存区文件数: $N"
if [ "$N" -eq 0 ]; then
  echo "若无文件，请检查 .gitignore 是否误忽略了全部。"
  if git rev-parse --verify HEAD >/dev/null 2>&1; then
    echo "已有提交，尝试直接推送..."
  else
    echo "错误：没有任何文件可提交，且从未提交过。请检查 .gitignore。"
    exit 1
  fi
else
  if git rev-parse --verify HEAD >/dev/null 2>&1; then
    git commit -m "Update: universe canvas, CosmicRenderer, effect generator" || echo "（无新改动，跳过 commit）"
  else
    git commit -m "Initial commit: universe canvas, CosmicRenderer, effect generator"
    echo "首次提交已创建。"
  fi
fi
echo ""

echo "========== 3. 确保分支为 main =========="
git branch -M "$BRANCH"
echo ""

echo "========== 4. 拉取远程（避免 push 被拒） =========="
git pull origin "$BRANCH" --allow-unrelated-histories 2>/dev/null || true
git pull origin master --allow-unrelated-histories 2>/dev/null || true
echo ""

echo "========== 5. 推送到 GitHub =========="
if git push -u origin "$BRANCH"; then
  echo ""
  echo ">>> 成功！请打开: https://github.com/CHUNHAO031/cursor-text"
else
  echo ""
  echo ">>> 推送失败。请把上面红色错误信息复制发给我，或检查："
  echo "    1. 是否在浏览器/弹窗中登录了 GitHub 账号 CHUNHAO031"
  echo "    2. 若要求密码，是否使用了 Personal Access Token（不是登录密码）"
  exit 1
fi
