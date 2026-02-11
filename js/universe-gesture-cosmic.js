/**
 * universe-gesture 页：使用 CosmicRenderer 作为主渲染，保留原有 UI
 * 点击画布在点击位置生成当前选中的宇宙效果（EffectGenerator）
 */
(function () {
  var canvas = document.getElementById('universe-canvas');
  var fpsLabel = document.getElementById('fpsLabel');
  var gestureLabel = document.getElementById('gestureLabel');

  if (!canvas || typeof CosmicRenderer === 'undefined') return;

  var cosmic = new CosmicRenderer({
    container: canvas,
    particleCount: 80000,
    enablePostProcessing: true
  });

  var effectGen = null;
  if (typeof EffectGenerator !== 'undefined') {
    try {
      effectGen = new EffectGenerator(cosmic.scene);
      if (typeof console !== 'undefined') console.log('[宇宙] EffectGenerator 已加载，点击画布可生成效果');
    } catch (err) {
      if (typeof console !== 'undefined') {
        console.error('[宇宙] EffectGenerator 初始化失败:', err && err.message ? err.message : err);
        if (err && err.stack) console.error(err.stack);
      }
    }
  } else {
    if (typeof console !== 'undefined') console.warn('[宇宙] EffectGenerator 未加载，请检查 js/EffectGenerator.js 是否引入且无报错');
    if (gestureLabel) gestureLabel.textContent = 'EffectGenerator 未加载 · 请检查控制台';
  }

  var raycaster = new THREE.Raycaster();
  var mouseNDC = new THREE.Vector2();
  var plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  var hitPoint = new THREE.Vector3();
  var rayDistance = 50;

  function getClickWorldPosition(ndcX, ndcY) {
    mouseNDC.set(ndcX, ndcY);
    raycaster.setFromCamera(mouseNDC, cosmic.camera);
    var ray = raycaster.ray;
    if (ray.intersectPlane(plane, hitPoint) !== null) {
      return { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z };
    }
    if (typeof ray.at === 'function') {
      ray.at(rayDistance, hitPoint);
    } else {
      hitPoint.copy(ray.origin).add(ray.direction.clone().multiplyScalar(rayDistance));
    }
    return { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z };
  }

  function getCurrentTool() {
    var btn = document.querySelector('.tool-panel .tool-btn.active') || document.querySelector('.tool-grid .tool-btn.active');
    return (btn && btn.getAttribute('data-tool')) ? btn.getAttribute('data-tool') : 'nebula';
  }

  // 鼠标移动：吸引子跟随
  var lastNdcX = 0, lastNdcY = 0;
  canvas.addEventListener('mousemove', function (e) {
    var rect = canvas.getBoundingClientRect();
    var ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    var ndcY = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    lastNdcX = ndcX;
    lastNdcY = ndcY;
    cosmic.setAttractorFromNDC(ndcX, ndcY);
    cosmic.setAttractorStrength(6);
  });

  canvas.addEventListener('mouseleave', function () {
    cosmic.setAttractorStrength(0);
  });

  var lastSpawnTime = 0;
  var SPAWN_THROTTLE_MS = 280;

  function handleCanvasClick(clientX, clientY) {
    var now = Date.now();
    if (now - lastSpawnTime < SPAWN_THROTTLE_MS) return;
    lastSpawnTime = now;

    var rect = canvas.getBoundingClientRect();
    var ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    var ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    var pos = getClickWorldPosition(ndcX, ndcY);
    cosmic.setAttractorFromNDC(ndcX, ndcY);
    cosmic.setAttractorStrength(12);

    if (effectGen) {
      var tool = getCurrentTool();
      try {
        effectGen.spawn(tool, pos);
        if (gestureLabel) gestureLabel.textContent = '已生成：' + (tool === 'nebula' ? '星云' : tool === 'star' ? '恒星' : tool === 'blackhole' ? '黑洞' : tool === 'comet' ? '彗星' : tool === 'galaxy' ? '星系' : '超新星');
        setTimeout(function () {
          if (gestureLabel) gestureLabel.textContent = '拖拽旋转 · 滚轮缩放 · 点击生成效果 · 鼠标吸引';
        }, 1500);
      } catch (err) {
        if (typeof console !== 'undefined') {
          console.error('[宇宙] 生成效果失败:', err && err.message ? err.message : err);
          if (err && err.stack) console.error(err.stack);
        }
        if (gestureLabel) gestureLabel.textContent = '生成失败，请查看控制台';
      }
    } else {
      if (gestureLabel) gestureLabel.textContent = '粒子爆发！(EffectGenerator 未加载)';
      setTimeout(function () {
        cosmic.setAttractorStrength(6);
        if (gestureLabel) gestureLabel.textContent = '拖拽旋转 · 滚轮缩放 · 左键爆发 · 鼠标吸引';
      }, 600);
    }
  }

  function onLeftButtonActivate(clientX, clientY) {
    handleCanvasClick(clientX, clientY);
  }

  canvas.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
    onLeftButtonActivate(e.clientX, e.clientY);
  }, false);

  canvas.addEventListener('click', function (e) {
    if (e.button !== 0) return;
    e.stopPropagation();
    onLeftButtonActivate(e.clientX, e.clientY);
  }, false);

  document.addEventListener('click', function (e) {
    if (e.button !== 0) return;
    if (e.target === canvas) return;
    if (e.target.closest('button, a, input, [type="range"], [type="color"], .mode-indicator, .tool-panel, .advanced-panel, .presets-panel, .info-panel, .shortcut-hints')) return;
    onLeftButtonActivate(e.clientX, e.clientY);
  }, true);

  // 右键：减弱吸引 / 可扩展为换肤等
  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    cosmic.setAttractorStrength(0);
    if (gestureLabel) gestureLabel.textContent = '已重置吸引';
    setTimeout(function () {
      if (gestureLabel) gestureLabel.textContent = '拖拽旋转 · 滚轮缩放 · 左键爆发 · 鼠标吸引';
    }, 1200);
  });

  // FPS
  var frameCount = 0;
  var lastFpsTime = performance.now();
  function updateFps() {
    frameCount++;
    var now = performance.now();
    if (now - lastFpsTime >= 1000) {
      var fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
      if (fpsLabel) fpsLabel.textContent = 'FPS: ' + fps;
      lastFpsTime = now;
      frameCount = 0;
    }
  }

  function loop() {
    requestAnimationFrame(loop);
    if (effectGen) effectGen.update(0);
    cosmic.render();
    updateFps();
  }
  loop();

  window.addEventListener('resize', function () {
    cosmic.resize();
  });
})();
