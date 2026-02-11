/**
 * 宇宙画布 · 鼠标控制模块
 * 职责：拖拽旋转、滚轮缩放、左键爆发、右键换肤；维护相机目标状态。
 * 依赖：UniverseCanvas.Config
 */
(function (global) {
  'use strict';

  var UC = global.UniverseCanvas;
  if (!UC || !UC.Config) {
    console.error('MouseController: 需要 UniverseCanvas.Config');
    return;
  }

  var Config = UC.Config;

  function MouseController(options) {
    options = options || {};
    this.canvas = options.canvas;
    this.onBurst = options.onBurst || function () {};
    this.onThemeChange = options.onThemeChange || function () {};
    this.onGestureLabel = options.onGestureLabel || function () {};

    this.target = {
      yaw: 0,
      pitch: 0,
      distance: Config.distanceDefault,
    };

    this._isDragging = false;
    this._lastX = 0;
    this._lastY = 0;
    this._boundHandlers = false;
    this._bound = {};
  }

  MouseController.prototype.getCameraTarget = function () {
    return this.target;
  };

  MouseController.prototype._onMouseDown = function (e) {
    if (e.button !== 0) return;
    this._isDragging = true;
    this._lastX = e.clientX;
    this._lastY = e.clientY;
  };

  MouseController.prototype._onMouseMove = function (e) {
    if (!this._isDragging) return;
    var dx = e.clientX - this._lastX;
    var dy = e.clientY - this._lastY;
    this._lastX = e.clientX;
    this._lastY = e.clientY;
    this.target.yaw -= dx * Config.dragSensitivity;
    this.target.pitch -= dy * Config.dragSensitivity;
  };

  MouseController.prototype._onMouseUp = function () {
    this._isDragging = false;
  };

  MouseController.prototype._onWheel = function (e) {
    e.preventDefault();
    var delta = e.deltaY > 0 ? Config.zoomStep : -Config.zoomStep;
    this.target.distance = Math.max(
      Config.distanceMin,
      Math.min(Config.distanceMax, this.target.distance + delta)
    );
  };

  MouseController.prototype._onClick = function (e) {
    if (e.button !== 0) return;
    this.onBurst();
    this.onGestureLabel('粒子爆发！');
    var self = this;
    setTimeout(function () {
      self.onGestureLabel('拖拽旋转 · 滚轮缩放 · 左键爆发 · 右键换肤');
    }, 800);
  };

  MouseController.prototype._onContextMenu = function (e) {
    e.preventDefault();
    this.onThemeChange();
    this.onGestureLabel('已切换宇宙配色');
    var self = this;
    setTimeout(function () {
      self.onGestureLabel('拖拽旋转 · 滚轮缩放 · 左键爆发 · 右键换肤');
    }, 1500);
  };

  MouseController.prototype.bind = function () {
    if (!this.canvas || this._boundHandlers) return;
    var c = this.canvas;
    var b = this._bound;
    b.mousedown = this._onMouseDown.bind(this);
    b.mousemove = this._onMouseMove.bind(this);
    b.mouseup = this._onMouseUp.bind(this);
    b.wheel = this._onWheel.bind(this);
    b.click = this._onClick.bind(this);
    b.contextmenu = this._onContextMenu.bind(this);
    c.addEventListener('mousedown', b.mousedown);
    window.addEventListener('mousemove', b.mousemove);
    window.addEventListener('mouseup', b.mouseup);
    c.addEventListener('wheel', b.wheel, { passive: false });
    c.addEventListener('click', b.click);
    c.addEventListener('contextmenu', b.contextmenu);
    this._boundHandlers = true;
  };

  MouseController.prototype.unbind = function () {
    if (!this.canvas || !this._boundHandlers) return;
    var c = this.canvas;
    var b = this._bound;
    c.removeEventListener('mousedown', b.mousedown);
    window.removeEventListener('mousemove', b.mousemove);
    window.removeEventListener('mouseup', b.mouseup);
    c.removeEventListener('wheel', b.wheel);
    c.removeEventListener('click', b.click);
    c.removeEventListener('contextmenu', b.contextmenu);
    this._boundHandlers = false;
  };

  UC.MouseController = MouseController;
})(typeof window !== 'undefined' ? window : this);
