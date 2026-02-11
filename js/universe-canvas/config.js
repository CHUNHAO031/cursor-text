/**
 * 宇宙画布 · 配置模块
 * 集中管理常量、主题色与交互参数，便于调优与主题扩展。
 */
(function (global) {
  'use strict';

  var UC = global.UniverseCanvas = global.UniverseCanvas || {};

  UC.Config = {
    // 画布与渲染
    clearColor: 0x020617,
    fogColor: 0x020617,
    fogDensity: 0.045,
    pixelRatioMax: 2,

    // 相机
    fov: 60,
    near: 0.1,
    far: 200,
    cameraYOffset: 1.5,
    distanceDefault: 14,
    distanceMin: 6,
    distanceMax: 22,

    // 鼠标
    dragSensitivity: 0.008,
    zoomStep: 1.5,
    pitchClamp: { min: -0.9, max: 0.9 },

    // 星空粒子
    starCount: 1600,
    starSize: 0.12,
    starRadiusMin: 40,
    starRadiusMax: 85,
    starRotationSpeed: 0.015,

    // 星云
    nebulaRotationSpeedY: 0.12,
    nebulaWobbleAmplitude: 0.3,
    nebulaWobbleSpeed: 0.00015,

    // 轨道行星
    orbitBodies: [
      { radius: 4.2, speed: 0.4, color: 0x38bdf8 },
      { radius: 6.8, speed: 0.26, color: 0xf472b6 },
      { radius: 9.2, speed: 0.18, color: 0x8b5cf6 },
    ],
    ringRotationSpeedFactor: 0.6,

    // 物理飞石（cannon-es）- 增强爆发可见度
    rockCount: 56,
    rockRadius: 5,
    rockRadiusSpread: 8,
    rockSize: 0.55,
    burstStrength: 56,
    burstVelocityRandom: [0.55, 1.0],

    // 主题色（用于星云与 UI 提示）
    themes: [
      { primary: 0x38bdf8, emissive: 0x020617 },
      { primary: 0xf472b6, emissive: 0x1e1030 },
      { primary: 0x8b5cf6, emissive: 0x050816 },
    ],

    // FPS 更新间隔（ms）
    fpsUpdateInterval: 1000,
  };

})(typeof window !== 'undefined' ? window : this);
