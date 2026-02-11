/**
 * universe-gesture 界面逻辑：模式、工具、高级面板、FPS 同步等
 * 与 universe-gesture.js 协同，不替换原有画布与物理逻辑
 */
(function () {
  const heroSection = document.querySelector('.hero-section');
  const heroCta = document.getElementById('heroCta');
  const modeIndicator = document.querySelector('.mode-indicator');
  const toolPanel = document.querySelector('.tool-panel');
  const advancedPanel = document.querySelector('.advanced-panel');
  const fpsLabel = document.getElementById('fpsLabel');
  const fpsCounter = document.getElementById('fps-counter');
  const gestureLabel = document.getElementById('gestureLabel');

  // 收起 Hero，突出画布
  if (heroCta) {
    heroCta.addEventListener('click', function (e) {
      e.preventDefault();
      if (heroSection) heroSection.style.display = 'none';
    });
  }

  // 模式切换
  if (modeIndicator) {
    modeIndicator.addEventListener('click', function (e) {
      const mode = e.target.closest('.mode');
      if (!mode) return;
      modeIndicator.querySelectorAll('.mode').forEach((m) => m.classList.remove('active'));
      mode.classList.add('active');
      const modeName = mode.getAttribute('data-mode');
      if (gestureLabel) gestureLabel.textContent = '当前模式：' + (mode.querySelector('span')?.textContent || modeName);
    });
  }

  // 工具按钮
  const toolGrid = document.querySelector('.tool-grid');
  if (toolGrid) {
    toolGrid.addEventListener('click', function (e) {
      const btn = e.target.closest('.tool-btn');
      if (!btn) return;
      toolGrid.querySelectorAll('.tool-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const tool = btn.getAttribute('data-tool');
      if (gestureLabel) gestureLabel.textContent = '当前元素：' + (btn.querySelector('span')?.textContent || tool);
    });
  }

  // 画笔数值显示
  const brushSize = document.getElementById('brush-size');
  const brushSizeValue = document.getElementById('brush-size-value');
  if (brushSize && brushSizeValue) {
    brushSize.addEventListener('input', () => { brushSizeValue.textContent = brushSize.value; });
  }
  const brushIntensity = document.getElementById('brush-intensity');
  const brushIntensityValue = document.getElementById('brush-intensity-value');
  if (brushIntensity && brushIntensityValue) {
    brushIntensity.addEventListener('input', () => { brushIntensityValue.textContent = brushIntensity.value; });
  }

  // 高级面板：粒子/物理等数值
  const rangePairs = [
    ['particle-count', 'particle-count-value', (v) => (v >= 1000 ? (v / 1000) + 'k' : v)],
    ['particle-size', 'particle-size-value', (v) => v],
    ['particle-speed', 'particle-speed-value', (v) => v],
    ['gravity-strength', 'gravity-strength-value', (v) => v],
    ['repulsion-strength', 'repulsion-strength-value', (v) => v],
    ['viscosity', 'viscosity-value', (v) => v],
    ['fog-density', 'fog-density-value', (v) => v],
    ['bloom-strength', 'bloom-strength-value', (v) => v],
  ];
  rangePairs.forEach(function ([id, valueId, format]) {
    const input = document.getElementById(id);
    const valueEl = document.getElementById(valueId);
    if (input && valueEl) {
      input.addEventListener('input', () => { valueEl.textContent = format(input.value); });
    }
  });

  // 高级面板折叠
  const panelHeader = document.querySelector('.advanced-panel .panel-header');
  const toggleBtn = document.querySelector('.advanced-panel .toggle-panel');
  if (panelHeader && advancedPanel) {
    panelHeader.addEventListener('click', function () {
      advancedPanel.classList.toggle('collapsed');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', advancedPanel.classList.contains('collapsed') ? 'false' : 'true');
    });
  }

  // 高级面板 Tab
  const tabs = document.querySelectorAll('.advanced-panel .tab');
  const tabContents = document.querySelectorAll('.advanced-panel .tab-content');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      const targetId = tab.getAttribute('data-tab') + '-tab';
      tabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      tabContents.forEach(function (content) {
        content.style.display = content.id === targetId ? 'block' : 'none';
      });
    });
  });

  // FPS 同步：将 universe-gesture.js 更新的 fpsLabel 同步到 info-panel 的 fps-counter
  if (fpsLabel && fpsCounter) {
    const observer = new MutationObserver(function () {
      fpsCounter.textContent = fpsLabel.textContent.replace('FPS: ', '') || '--';
    });
    observer.observe(fpsLabel, { characterData: true, childList: true, subtree: true });
    setInterval(function () {
      if (fpsLabel.textContent) fpsCounter.textContent = fpsLabel.textContent.replace('FPS: ', '') || '--';
    }, 500);
  }
})();
