# Plan — 3D 风格落地页

参考 [Junni - next.junni.co.jp](https://next.junni.co.jp/)，已实现：

- **landing-3d.html**：独立 3D 风格落地页
- **styles/landing-3d.css**：全屏区块、排版、滚动提示、CTA 样式
- **js/landing-3d.js**：Three.js 场景（TorusKnot + 几何体）、滚动视差、哲学段落渐显

## 功能要点

1. 全屏 3D 背景（固定 canvas，Three.js）
2. 主视觉为 3D 圆环扭结 + 辅助几何，随滚动轻微旋转/视差
3. 三段式内容：Hero 标语 → 理念文案 → NOW, LET'S START THE NEXT CHALLENGE! + JOIN US
4. “SCROLL” 提示，滚动后淡出
5. 理念段落随滚动依次渐显

## 如何查看

在浏览器中打开 `landing-3d.html` 即可（需联网加载 Three.js CDN 与字体）。
