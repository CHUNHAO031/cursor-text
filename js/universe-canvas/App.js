/**
 * 宇宙画布 · 应用入口模块
 * 职责：组装 Config / Scene3D / MouseController，启动动画循环，处理 resize 与 FPS 显示。
 * 依赖：THREE, UniverseCanvas.Config, UniverseCanvas.Scene3D, UniverseCanvas.MouseController
 */
(function (global) {
  'use strict';

  var UC = global.UniverseCanvas;
  if (!UC || !UC.Config || !UC.Scene3D || !UC.MouseController) {
    console.error('App: 缺少 UniverseCanvas 模块（Config / Scene3D / MouseController）');
    return;
  }

  var Config = UC.Config;

  function App(options) {
    options = options || {};
    this.canvas = options.canvas || document.getElementById('uc-canvas');
    this.fpsEl = options.fpsEl || document.getElementById('uc-fps');
    this.gestureEl = options.gestureEl || document.getElementById('uc-gesture-label');

    if (!this.canvas) {
      console.error('App: 未找到 #uc-canvas');
      return;
    }

    this.scene = new UC.Scene3D({ canvas: this.canvas });
    this.controller = new UC.MouseController({
      canvas: this.canvas,
      onBurst: this._onBurst.bind(this),
      onThemeChange: this._onThemeChange.bind(this),
      onGestureLabel: this._setGestureLabel.bind(this),
    });

    this._prevTime = 0;
    this._frameCount = 0;
    this._lastFpsTime = 0;
    this._running = false;
  }

  App.prototype._onBurst = function () {
    if (this.scene && this.scene.burst) {
      this.scene.burst();
    }
  };

  App.prototype._onThemeChange = function () {
    if (this.scene && this.scene.nextTheme) {
      this.scene.nextTheme();
    }
  };

  App.prototype._setGestureLabel = function (text) {
    if (this.gestureEl) this.gestureEl.textContent = text;
  };

  App.prototype._tick = function (now) {
    if (!this._running) return;
    requestAnimationFrame(this._tick.bind(this));

    var dt = Math.min((now - this._prevTime) / 1000, 0.033);
    this._prevTime = now;

    var target = this.controller.getCameraTarget();
    this.scene.update(dt, target);

    this._frameCount++;
    if (this.fpsEl && now - this._lastFpsTime >= Config.fpsUpdateInterval) {
      this.fpsEl.textContent = 'FPS: ' + Math.round(
        (this._frameCount * 1000) / (now - this._lastFpsTime)
      );
      this._lastFpsTime = now;
      this._frameCount = 0;
    }
  };

  App.prototype.start = function () {
    if (this._running) return;
    this._running = true;
    this.controller.bind();
    window.addEventListener('resize', this._onResize.bind(this));
    this._onResize();
    this._prevTime = performance.now();
    this._lastFpsTime = this._prevTime;
    requestAnimationFrame(this._tick.bind(this));
  };

  App.prototype.stop = function () {
    this._running = false;
    this.controller.unbind();
    window.removeEventListener('resize', this._onResize.bind(this));
  };

  App.prototype._onResize = function () {
    if (this.scene && this.scene.resize) {
      this.scene.resize();
    }
  };

  // 自动初始化：DOMContentLoaded 时若存在 #uc-canvas 则创建并启动 App
  function init() {
    var canvas = document.getElementById('uc-canvas');
    if (!canvas) return;
    var app = new App({
      canvas: canvas,
      fpsEl: document.getElementById('uc-fps'),
      gestureEl: document.getElementById('uc-gesture-label'),
    });
    app.start();
    global.UniverseCanvasApp = app;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : this);
