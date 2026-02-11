#!/bin/bash
# 当出现 "failed to push some refs" 时，在 Git Bash 运行：bash 修复推送失败.sh

cd "$(dirname "$0")"
echo ">>> 正在拉取远程并合并（允许合并不相关历史）..."
echo ""

# 先尝试 main，再尝试 master（取决于 GitHub 仓库默认分支）
git pull origin main --allow-unrelated-histories 2>/dev/null || git pull origin master --allow-unrelated-histories

if [ $? -ne 0 ]; then
  echo ""
  echo ">>> 若上面提示 'couldn't find ref'，说明远程仓库真的是空的，请直接执行："
  echo "    git push -u origin main"
  echo ""
  exit 1
fi

echo ""
echo ">>> 若有冲突，请按提示修改文件后执行：git add . && git commit -m 'Merge remote'"
echo ">>> 若无冲突，直接推送："
echo ""
git push -u origin main
echo ""
if [ $? -eq 0 ]; then
  echo ">>> 成功！打开: https://github.com/CHUNHAO031/cursor-text"
fi
