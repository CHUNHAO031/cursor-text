/**
 * 图像生成电子音乐 - 前端交互
 * 页面结构用，实际生成逻辑需接入音频引擎或后端 API
 */
(function () {
  'use strict';

  const fileInput = document.getElementById('fileInput');
  const uploadZone = document.getElementById('uploadZone');
  const uploadPlaceholder = document.getElementById('uploadPlaceholder');
  const uploadPreview = document.getElementById('uploadPreview');
  const previewImg = document.getElementById('previewImg');
  const intensityRange = document.getElementById('intensityRange');
  const intensityValue = document.getElementById('intensityValue');
  const btnGenerate = document.getElementById('btnGenerate');
  const btnPlay = document.getElementById('btnPlay');
  const btnPause = document.getElementById('btnPause');
  const progressBar = document.getElementById('progressBar');
  const playerTime = document.getElementById('playerTime');
  const audioElement = document.getElementById('audioElement');
  const siteHeader = document.querySelector('.site-header');

  if (!uploadZone || !fileInput) return;

  // ---------- 上传区：点击、拖拽、预览 ----------
  uploadZone.addEventListener('click', function (e) {
    if (!e.target.closest('.upload-preview')) fileInput.click();
  });

  uploadZone.addEventListener('dragover', function (e) {
    e.preventDefault();
    uploadZone.classList.add('dragover');
  });

  uploadZone.addEventListener('dragleave', function () {
    uploadZone.classList.remove('dragover');
  });

  uploadZone.addEventListener('drop', function (e) {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length && files[0].type.startsWith('image/')) handleFile(files[0]);
  });

  fileInput.addEventListener('change', function () {
    const file = fileInput.files && fileInput.files[0];
    if (file) handleFile(file);
  });

  function handleFile(file) {
    const url = URL.createObjectURL(file);
    previewImg.src = url;
    uploadPlaceholder.hidden = true;
    uploadPreview.hidden = false;
  }

  // ---------- 强度滑块数值显示 ----------
  if (intensityRange && intensityValue) {
    intensityRange.addEventListener('input', function () {
      intensityValue.textContent = intensityRange.value;
    });
  }

  // ---------- 生成按钮（占位：仅提示，实际需接 API） ----------
  if (btnGenerate) {
    btnGenerate.addEventListener('click', function () {
      if (!previewImg.src || previewImg.src.startsWith('data:')) {
        alert('请先上传一张图像');
        return;
      }
      console.log('生成音乐（接入您的引擎或 API）');
      // TODO: 调用图像分析 + 音频生成
    });
  }

  // ---------- 播放器占位（无音频时仅更新 UI） ----------
  if (audioElement) {
    audioElement.addEventListener('timeupdate', function () {
      const t = audioElement.currentTime;
      const d = audioElement.duration;
      if (playerTime) playerTime.textContent = formatTime(t) + ' / ' + formatTime(d);
      if (progressBar && d) progressBar.value = (t / d) * 100;
    });
    audioElement.addEventListener('ended', function () {
      if (btnPlay) btnPlay.hidden = false;
      if (btnPause) btnPause.hidden = true;
    });
  }

  function formatTime(s) {
    if (!isFinite(s) || isNaN(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  if (btnPlay) {
    btnPlay.addEventListener('click', function () {
      if (audioElement.src) {
        audioElement.play();
        btnPlay.hidden = true;
        if (btnPause) btnPause.hidden = false;
      }
    });
  }
  if (btnPause) {
    btnPause.addEventListener('click', function () {
      audioElement.pause();
      btnPause.hidden = true;
      if (btnPlay) btnPlay.hidden = false;
    });
  }
  if (progressBar && audioElement) {
    progressBar.addEventListener('input', function () {
      const p = progressBar.value / 100;
      audioElement.currentTime = p * (audioElement.duration || 0);
    });
  }

  // ---------- 导航滚动时添加背景 ----------
  if (siteHeader) {
    function onScroll() {
      siteHeader.classList.toggle('scrolled', window.scrollY > 50);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
})();
