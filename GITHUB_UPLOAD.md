# 如何把项目导入到 GitHub（完整步骤）

## 第一步：在 GitHub 上新建仓库

1. 浏览器打开：**https://github.com/new**
2. **Repository name** 填：`cursor-text`
3. 选择 **Public**
4. **不要**勾选 “Add a README file”
5. 点击绿色按钮 **Create repository**
6. 创建完成后会跳转到空仓库页面，先不要关掉，后面会用到。

---

## 第二步：在 Git Bash 里执行命令

1. 打开 **Git Bash**（开始菜单里找 “Git Bash”）。
2. 进入项目目录，复制下面整行粘贴到 Git Bash 回车：

```bash
cd /c/Users/Administrator/Documents/cursor-text
```

3. 如果是**第一次**把这个项目交给 Git，依次执行（可整段复制粘贴）：

```bash
git init
git add .
git commit -m "Initial commit: universe canvas, CosmicRenderer, effect generator"
git branch -M main
```

4. 添加你的 GitHub 仓库地址并推送（整段复制粘贴）：

```bash
git remote add origin https://github.com/CHUNHAO031/cursor-text.git
git push -u origin main
```

5. 若提示登录：
   - 浏览器会弹出 GitHub 登录页，用账号 **CHUNHAO031** 登录即可；
   - 或使用 **Personal Access Token** 当密码：GitHub → Settings → Developer settings → Personal access tokens 生成一个，推送时密码处粘贴 Token。

---

## 第三步：确认已导入

推送成功后，在浏览器打开：

**https://github.com/CHUNHAO031/cursor-text**

能看到项目里的文件和 README，就说明已经成功导入到 GitHub。

---

## 常见问题

| 情况 | 处理方式 |
|------|----------|
| 提示 `remote origin already exists` | 先执行：`git remote remove origin`，再重新执行 `git remote add origin ...` |
| 提示 `git 不是内部或外部命令` | 用 **Git Bash** 执行，不要用 Cursor 自带终端 |
| 推送时要密码 | 用 GitHub 账号密码或 Personal Access Token |
| **`error: failed to push some refs`** | 说明 GitHub 上仓库已有内容，按下面「推送失败」处理。 |

---

## 推送失败：failed to push some refs

出现 `error: failed to push some refs to 'https://github.com/...'` 时，多半是你在 GitHub 建仓库时勾选了 “Add a README”，远程比本地多了一次提交。

**在 Git Bash 里按顺序执行：**

```bash
cd /c/Users/Administrator/Documents/cursor-text

# 先拉取远程内容并允许合并不相关历史
git pull origin main --allow-unrelated-histories

# 若有冲突，按提示改完文件后执行：
# git add .
# git commit -m "Merge remote"

# 再推送
git push -u origin main
```

如果远程默认分支是 **master** 而不是 main，则把上面和下面的 `main` 改成 `master`：

```bash
git pull origin master --allow-unrelated-histories
git push -u origin master
```

**确认你的仓库地址：** 你之前用的是 `CHUNHAO031`，错误信息里是 `CHUNHAO0031`（多一个 0）。请确认 GitHub 用户名是哪一个，并用正确的地址：

- `https://github.com/CHUNHAO031/cursor-text.git`
- 或 `https://github.com/CHUNHAO0031/cursor-text.git`
