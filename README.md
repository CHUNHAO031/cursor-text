# cursor-text

前端实验项目：宇宙画布、CosmicRenderer、效果生成器、音频/图像等交互页面。

## 本地运行

- 用浏览器直接打开各 `.html` 文件，或使用本地静态服务（如 `npx serve .`）。
- 部分页面依赖 CDN（Three.js、GSAP 等），需联网。

## 上传到 GitHub

本机需先安装 [Git](https://git-scm.com/download/win)。

### 1. 在 GitHub 上新建仓库

1. 打开 [github.com/new](https://github.com/new)。
2. 仓库名例如：`cursor-text`（或自定）。
3. 选择 **Public**，可不勾选 “Add a README”（本地已有代码）。
4. 点击 **Create repository**。

### 2. 在项目目录中执行

在项目根目录（与 `README.md` 同级）打开终端，执行：

```bash
# 初始化仓库（若尚未初始化）
git init

# 添加所有文件（.gitignore 中项会被排除）
git add .
git commit -m "Initial commit: universe canvas, CosmicRenderer, effect generator"

# 将本地分支命名为 main 并关联远程（替换为你的 GitHub 用户名和仓库名）
git branch -M main
git remote add origin https://github.com/你的用户名/cursor-text.git

# 推送
git push -u origin main
```

若 GitHub 已启用双因素认证，推送时需使用 **Personal Access Token** 代替密码；或在 GitHub 上添加 SSH key 后使用 SSH 地址：

```bash
git remote add origin git@github.com:你的用户名/cursor-text.git
git push -u origin main
```

### 3. 若仓库已有内容（如在线创建的 README）

先拉取再推送：

```bash
git pull origin main --allow-unrelated-histories
git push -u origin main
```

完成以上步骤后，项目即会出现在你的 GitHub 仓库中。
