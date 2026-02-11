(function () {
  'use strict';

  // ---------- DOM & 状态 ----------
  const canvas = document.getElementById('cosmosCanvas');
  const audioStatusEl = document.getElementById('audioStatus');
  const sensitivityRange = document.getElementById('sensitivityRange');
  const sensitivityValueEl = document.getElementById('sensitivityValue');
  const levelBassEl = document.getElementById('levelBass');
  const levelMidEl = document.getElementById('levelMid');
  const levelTrebleEl = document.getElementById('levelTreble');
  const presetSelect = document.getElementById('presetSelect');
  const btnUseMic = document.getElementById('btnUseMic');
  const fileInputAudio = document.getElementById('fileInputAudio');
  const audioElement = document.getElementById('audioElement');
  const btnStartRecord = document.getElementById('btnStartRecord');
  const btnStopRecord = document.getElementById('btnStopRecord');
  const btnDownloadRecord = document.getElementById('btnDownloadRecord');
  const btnCopyLink = document.getElementById('btnCopyLink');
  const recordStatusEl = document.getElementById('recordStatus');

  if (!canvas) return;

  const state = {
    audioContext: null,
    analyser: null,
    sourceNode: null,
    mediaStream: null, // 麦克风流
    mediaElementSource: null,
    fftData: null,
    timeData: null,
    sensitivity: 1.0,
    currentInput: 'none', // 'none' | 'mic' | 'file'
    levels: {
      overall: 0,
      bass: 0,
      mid: 0,
      treble: 0,
    },
    beat: {
      history: new Array(48).fill(0),
      index: 0,
      lastBeatTime: 0,
      isBeat: false,
    },
    preset: 'nebula',
    // 用于录制的 MediaStreamDestination（音频）
    mediaDest: null,
    // 录制器
    recorder: null,
    recordChunks: [],
    recordBlobUrl: null,
    // Three.js
    three: {
      renderer: null,
      scene: null,
      camera: null,
      nebulaCore: null,
      halo: null,
      starField: null,
      galaxy: null,
      clock: null,
    },
  };

  // ---------- 工具 ----------
  function setAudioStatus(text) {
    if (audioStatusEl) audioStatusEl.textContent = text;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  // ---------- Web Audio 初始化 ----------
  async function ensureAudioContext() {
    if (!state.audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        alert('当前浏览器不支持 Web Audio API');
        throw new Error('No AudioContext');
      }
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.7;

      state.audioContext = ctx;
      state.analyser = analyser;
      state.fftData = new Uint8Array(analyser.frequencyBinCount);
      state.timeData = new Uint8Array(analyser.fftSize);

      // 录制用的 MediaStreamDestination
      state.mediaDest = ctx.createMediaStreamDestination();
    } else if (state.audioContext.state === 'suspended') {
      await state.audioContext.resume();
    }
    return state.audioContext;
  }

  function disconnectCurrentSource() {
    if (state.sourceNode && state.sourceNode.disconnect) {
      try { state.sourceNode.disconnect(); } catch (e) { /* ignore */ }
    }
    state.sourceNode = null;
    if (state.mediaElementSource && state.mediaElementSource.disconnect) {
      try { state.mediaElementSource.disconnect(); } catch (e2) { /* ignore */ }
    }
    state.mediaElementSource = null;
    if (state.mediaStream) {
      state.mediaStream.getTracks().forEach(function (t) { t.stop(); });
      state.mediaStream = null;
    }
  }

  function connectGraphForMic(source) {
    const ctx = state.audioContext;
    const analyser = state.analyser;
    const destStreamNode = state.mediaDest;
    if (!ctx || !analyser || !destStreamNode) return;

    disconnectCurrentSource();
    state.sourceNode = source;

    // 麦克风：不回放到扬声器，避免啸叫，只进分析器 + 录制流
    source.connect(analyser);
    analyser.connect(destStreamNode);

    state.currentInput = 'mic';
    setAudioStatus('当前音源：麦克风（建议佩戴耳机，避免环境回声）');
  }

  function connectGraphForFile() {
    const ctx = state.audioContext;
    const analyser = state.analyser;
    const destStreamNode = state.mediaDest;
    if (!ctx || !analyser || !audioElement || !destStreamNode) return;

    disconnectCurrentSource();
    const src = ctx.createMediaElementSource(audioElement);
    state.mediaElementSource = src;
    state.sourceNode = src;

    // 文件音频：进分析器 + 扬声器 + 录制流
    src.connect(analyser);
    analyser.connect(ctx.destination);
    analyser.connect(destStreamNode);

    state.currentInput = 'file';
    setAudioStatus('当前音源：音频文件播放中');
  }

  async function startMicInput() {
    try {
      const ctx = await ensureAudioContext();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const src = ctx.createMediaStreamSource(stream);
      state.mediaStream = stream;
      connectGraphForMic(src);
    } catch (err) {
      console.error(err);
      alert('无法访问麦克风，请检查浏览器权限设置。');
      setAudioStatus('当前音源：麦克风访问失败');
    }
  }

  async function handleAudioFile(file) {
    if (!file) return;
    try {
      await ensureAudioContext();
      const url = URL.createObjectURL(file);
      audioElement.src = url;
      audioElement.currentTime = 0;
      audioElement.loop = true;
      connectGraphForFile();
      await audioElement.play();
    } catch (err) {
      console.error(err);
      alert('无法播放该音频文件，请尝试更换格式（推荐 MP3 / WAV / OGG）。');
      setAudioStatus('当前音源：文件播放失败');
    }
  }

  // ---------- 音频分析 ----------
  function updateAudioAnalysis() {
    if (!state.analyser || !state.fftData) return;
    const analyser = state.analyser;
    const freq = state.fftData;

    analyser.getByteFrequencyData(freq);

    const len = freq.length;
    if (!len) return;

    const bassEnd = Math.floor(len * 0.16);  // 低频
    const midEnd = Math.floor(len * 0.55);   // 中频

    var sumBass = 0, sumMid = 0, sumTreble = 0;
    var countBass = bassEnd;
    var countMid = midEnd - bassEnd;
    var countTreble = len - midEnd;

    for (var i = 0; i < len; i++) {
      var v = freq[i] / 255;
      if (i < bassEnd) sumBass += v;
      else if (i < midEnd) sumMid += v;
      else sumTreble += v;
    }

    var bass = countBass ? sumBass / countBass : 0;
    var mid = countMid ? sumMid / countMid : 0;
    var treble = countTreble ? sumTreble / countTreble : 0;
    var overall = (bass + mid + treble) / 3;

    var sens = state.sensitivity || 1;
    bass = clamp01(bass * sens);
    mid = clamp01(mid * sens);
    treble = clamp01(treble * sens);
    overall = clamp01(overall * sens);

    state.levels.bass = bass;
    state.levels.mid = mid;
    state.levels.treble = treble;
    state.levels.overall = overall;

    // 简单能量阈值节奏检测
    const beat = state.beat;
    const now = performance.now();
    const history = beat.history;
    const idx = beat.index;

    history[idx] = overall;
    beat.index = (idx + 1) % history.length;

    var avg = 0;
    for (var j = 0; j < history.length; j++) avg += history[j];
    avg /= history.length;

    const threshold = avg * 1.3 + 0.02; // 自适应门限
    const minGap = 150; // ms
    const isBeatNow = overall > threshold && (now - beat.lastBeatTime > minGap);
    if (isBeatNow) beat.lastBeatTime = now;
    beat.isBeat = isBeatNow;

    // 更新 UI 电平条
    if (levelBassEl) levelBassEl.style.width = (bass * 100).toFixed(1) + '%';
    if (levelMidEl) levelMidEl.style.width = (mid * 100).toFixed(1) + '%';
    if (levelTrebleEl) levelTrebleEl.style.width = (treble * 100).toFixed(1) + '%';
  }

  // ---------- Three.js 场景 ----------
  function initThree() {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x020617, 1);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020617, 0.045);

    const camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      220
    );
    camera.position.set(0, 3, 14);

    const ambient = new THREE.AmbientLight(0x64748b, 0.6);
    scene.add(ambient);

    const keyLight = new THREE.PointLight(0x38bdf8, 1.3, 120);
    keyLight.position.set(10, 10, 12);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xf97316, 1.0, 120);
    rimLight.position.set(-12, -6, -10);
    scene.add(rimLight);

    // 背景星空
    const starField = (function createStarField() {
      const starCount = 1800;
      const positions = new Float32Array(starCount * 3);
      const colors = new Float32Array(starCount * 3);
      const color = new THREE.Color();

      for (let i = 0; i < starCount; i++) {
        const i3 = i * 3;
        const radius = 32 + Math.random() * 55;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI;
        positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = (Math.random() - 0.5) * 36;
        positions[i3 + 2] = radius * Math.cos(phi);

        const t = Math.random();
        if (t < 0.3) color.set('#38bdf8');
        else if (t < 0.6) color.set('#8b5cf6');
        else color.set('#f97316');

        colors[i3] = color.r;
        colors[i3 + 1] = color.g;
        colors[i3 + 2] = color.b;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.PointsMaterial({
        size: 0.12,
        vertexColors: true,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const points = new THREE.Points(geo, mat);
      scene.add(points);
      return points;
    })();

    // 中央星云核心（多层噪声球体）
    function createNebulaCore() {
      const group = new THREE.Group();
      const baseGeo = new THREE.IcosahedronGeometry(2.4, 4);

      const mats = [
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x020617,
          roughness: 0.25,
          metalness: 0.7,
          transparent: true,
          opacity: 0.9,
        }),
        new THREE.MeshStandardMaterial({
          color: 0x8b5cf6,
          emissive: 0x050816,
          roughness: 0.45,
          metalness: 0.5,
          transparent: true,
          opacity: 0.65,
        }),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0x1f2937,
          roughness: 0.6,
          metalness: 0.4,
          wireframe: true,
          transparent: true,
          opacity: 0.4,
        }),
      ];

      mats.forEach(function (mat, idx) {
        const mesh = new THREE.Mesh(baseGeo, mat);
        const s = 0.8 + idx * 0.3;
        mesh.scale.setScalar(s);
        group.add(mesh);
      });

      scene.add(group);
      return group;
    }

    const nebulaCore = createNebulaCore();

    // 光晕环
    const halo = (function createHalo() {
      const geo = new THREE.RingGeometry(3.4, 4.3, 64);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = Math.PI / 2;
      scene.add(mesh);
      return mesh;
    })();

    // 轨道粒子盘（银河）
    const galaxy = (function createGalaxy() {
      const count = 1800;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const color = new THREE.Color();

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const radius = Math.random() * 10.0;
        const angle = Math.random() * Math.PI * 2;
        const armOffset = (Math.random() - 0.5) * 0.5;
        const r = radius + armOffset;
        positions[i3] = Math.cos(angle) * r;
        positions[i3 + 1] = (Math.random() - 0.5) * 0.6;
        positions[i3 + 2] = Math.sin(angle) * r;

        const t = radius / 10;
        color.setHSL(0.55 + 0.1 * t, 0.7, 0.55 + 0.25 * (1 - t));
        colors[i3] = color.r;
        colors[i3 + 1] = color.g;
        colors[i3 + 2] = color.b;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.PointsMaterial({
        size: 0.08,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const points = new THREE.Points(geo, mat);
      points.rotation.x = Math.PI / 3.2;
      scene.add(points);
      return points;
    })();

    const clock = new THREE.Clock();

    state.three.renderer = renderer;
    state.three.scene = scene;
    state.three.camera = camera;
    state.three.nebulaCore = nebulaCore;
    state.three.halo = halo;
    state.three.starField = starField;
    state.three.galaxy = galaxy;
    state.three.clock = clock;

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  // ---------- 预设 ----------
  const PRESETS = {
    nebula: {
      name: '星云',
      fogColor: 0x020617,
      haloColor: 0x38bdf8,
      bassBurst: 1.15,
      midTwist: 1.0,
      trebleSparkle: 1.1,
    },
    blackhole: {
      name: '黑洞',
      fogColor: 0x000000,
      haloColor: 0x0f172a,
      bassBurst: 1.6,
      midTwist: 0.7,
      trebleSparkle: 0.6,
    },
    supernova: {
      name: '超新星',
      fogColor: 0x020617,
      haloColor: 0xf97316,
      bassBurst: 1.3,
      midTwist: 1.3,
      trebleSparkle: 1.8,
    },
  };

  function applyPreset(key) {
    if (!PRESETS[key]) return;
    state.preset = key;
    const p = PRESETS[key];
    const t = state.three;
    if (!t.scene || !t.halo) return;
    t.scene.fog.color.setHex(p.fogColor);
    t.halo.material.color.setHex(p.haloColor);
  }

  // ---------- 渲染循环 ----------
  function animate() {
    const t = state.three;
    if (!t.renderer || !t.scene || !t.camera) return;

    requestAnimationFrame(animate);

    const dt = t.clock.getDelta();
    const time = t.clock.elapsedTime;

    // 音频分析
    if (state.analyser) updateAudioAnalysis();

    const levels = state.levels;
    const beat = state.beat;
    const preset = PRESETS[state.preset] || PRESETS.nebula;

    // 星云核心旋转 / 呼吸
    if (t.nebulaCore) {
      const baseRot = 0.15;
      const extraRot = levels.mid * 1.5 * preset.midTwist;
      t.nebulaCore.rotation.y += (baseRot + extraRot) * dt;
      t.nebulaCore.rotation.x = Math.sin(time * 0.4) * 0.25;

      const breathe = 1 + levels.overall * 0.8;
      const beatPulse = beat.isBeat ? 0.18 * preset.bassBurst : 0;
      const s = 1.0 * breathe + beatPulse;
      t.nebulaCore.scale.setScalar(1.0 * s);
    }

    // 光晕：基于低频半径和闪烁
    if (t.halo) {
      const baseOpacity = 0.26;
      const extra = levels.bass * 0.6 * preset.bassBurst;
      t.halo.material.opacity = clamp01(baseOpacity + extra);
      t.halo.rotation.z += (0.25 + levels.overall * 0.8) * dt;
    }

    // 银河盘旋转 & 扭曲
    if (t.galaxy) {
      t.galaxy.rotation.z += (0.18 + levels.bass * 1.0) * dt;
      t.galaxy.rotation.y = Math.sin(time * 0.12) * 0.25 * (0.6 + preset.midTwist * 0.4);
    }

    // 星空缓慢旋转 + 高频闪烁
    if (t.starField) {
      const starMat = t.starField.material;
      t.starField.rotation.y += 0.03 * dt;
      const baseOpacity = 0.55;
      const sparkle = levels.treble * 0.9 * preset.trebleSparkle;
      starMat.opacity = clamp01(baseOpacity + sparkle);
    }

    // 相机轻微漂移（基于整体能量）
    const cam = t.camera;
    const energy = levels.overall;
    const radius = 13.5 - energy * 2.2;
    const az = 0.3 + Math.sin(time * 0.06) * 0.12;
    const el = 0.18 + Math.sin(time * 0.04) * 0.08;
    const cosEl = Math.cos(el);

    cam.position.x = radius * Math.sin(az) * cosEl;
    cam.position.y = 3 + radius * Math.sin(el) * 0.12;
    cam.position.z = radius * Math.cos(az) * cosEl;
    cam.lookAt(0, 0, 0);

    t.renderer.render(t.scene, t.camera);
  }

  // ---------- 录制 ----------
  function stopRecorderInternal() {
    if (state.recorder) {
      try { state.recorder.stop(); } catch (e) { /* ignore */ }
    }
  }

  function setupRecording() {
    if (!btnStartRecord || !btnStopRecord || !btnDownloadRecord || !btnCopyLink) return;

    btnStartRecord.addEventListener('click', function () {
      if (state.recorder && state.recorder.state === 'recording') return;
      const t = state.three;
      if (!t.renderer) {
        alert('场景尚未初始化');
        return;
      }

      const canvasStream = t.renderer.domElement.captureStream(30);

      let tracks = canvasStream.getVideoTracks();
      if (state.mediaDest && state.mediaDest.stream) {
        const audioTracks = state.mediaDest.stream.getAudioTracks();
        if (audioTracks.length) {
          const mixed = new MediaStream();
          tracks.forEach(function (trk) { mixed.addTrack(trk); });
          audioTracks.forEach(function (trk) { mixed.addTrack(trk); });
          tracks = mixed.getTracks();
        }
      }

      const stream = new MediaStream(tracks);
      let recorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9,opus' });
      } catch (e) {
        try {
          recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        } catch (e2) {
          alert('当前浏览器不支持 MediaRecorder 录制。');
          return;
        }
      }

      state.recordChunks = [];
      if (state.recordBlobUrl) {
        URL.revokeObjectURL(state.recordBlobUrl);
        state.recordBlobUrl = null;
      }

      recorder.ondataavailable = function (evt) {
        if (evt.data && evt.data.size > 0) {
          state.recordChunks.push(evt.data);
        }
      };

      recorder.onstop = function () {
        if (!state.recordChunks.length) return;
        const blob = new Blob(state.recordChunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        state.recordBlobUrl = url;
        btnDownloadRecord.disabled = false;
        btnCopyLink.disabled = false;
        recordStatusEl.textContent = '录制状态：已完成，可下载或复制临时链接';
      };

      recorder.start();
      state.recorder = recorder;
      btnStartRecord.disabled = true;
      btnStopRecord.disabled = false;
      btnDownloadRecord.disabled = true;
      btnCopyLink.disabled = true;
      recordStatusEl.textContent = '录制状态：录制中…';
    });

    btnStopRecord.addEventListener('click', function () {
      if (!state.recorder || state.recorder.state !== 'recording') return;
      stopRecorderInternal();
      btnStopRecord.disabled = true;
      btnStartRecord.disabled = false;
      recordStatusEl.textContent = '录制状态：正在生成文件…';
    });

    btnDownloadRecord.addEventListener('click', function () {
      if (!state.recordBlobUrl) return;
      const a = document.createElement('a');
      a.href = state.recordBlobUrl;
      a.download = 'audio-cosmos.webm';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });

    btnCopyLink.addEventListener('click', function () {
      if (!state.recordBlobUrl) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(state.recordBlobUrl)
          .then(function () {
            recordStatusEl.textContent = '录制状态：已复制本地临时链接（仅当前设备可用）';
          })
          .catch(function () {
            recordStatusEl.textContent = '录制状态：复制失败，可尝试手动下载视频文件';
          });
      } else {
        recordStatusEl.textContent = '录制状态：浏览器不支持一键复制，请直接下载视频文件';
      }
    });
  }

  // ---------- 交互绑定 ----------
  function bindUI() {
    if (sensitivityRange && sensitivityValueEl) {
      sensitivityValueEl.textContent = Number(sensitivityRange.value).toFixed(1) + '×';
      sensitivityRange.addEventListener('input', function () {
        const v = parseFloat(sensitivityRange.value) || 1;
        state.sensitivity = v;
        sensitivityValueEl.textContent = v.toFixed(1) + '×';
      });
      state.sensitivity = parseFloat(sensitivityRange.value) || 1;
    }

    if (presetSelect) {
      presetSelect.addEventListener('change', function () {
        applyPreset(presetSelect.value);
      });
    }

    if (btnUseMic) {
      btnUseMic.addEventListener('click', function () {
        startMicInput();
      });
    }

    if (fileInputAudio) {
      fileInputAudio.addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (file) handleAudioFile(file);
      });
    }

    if (audioElement) {
      audioElement.addEventListener('ended', function () {
        // 循环播放时不会触发；如关闭 loop，则回到“空闲”状态
        if (!audioElement.loop) {
          setAudioStatus('当前音源：文件播放结束');
        }
      });
    }

    setupRecording();
  }

  // ---------- 启动 ----------
  initThree();
  applyPreset('nebula');
  bindUI();
  animate();
})();

