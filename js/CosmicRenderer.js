/**
 * CosmicRenderer - 高性能 Three.js 宇宙渲染器
 *
 * 功能：
 * - 粒子系统（GPU 加速，顶点着色器驱动位置/速度/吸引子）
 * - 交互式物理（setAttractor / setAttractorFromNDC 驱动鼠标吸引）
 * - 后期处理：辉光（阈值+增强）+ 胶片颗粒
 * - 轨道相机控制（拖拽旋转、滚轮缩放）
 * - 动态背景（雾效）+ 动态光照（3 盏点光缓慢运动）
 *
 * 使用示例：
 *   var container = document.getElementById('cosmic-canvas');
 *   var cosmic = new CosmicRenderer({ container: container });
 *   cosmic.setAttractorFromNDC(0, 0);  // 可与 InteractionManager 的 NDC 联动
 *   cosmic.setAttractorStrength(8);
 *   function loop() { cosmic.render(); requestAnimationFrame(loop); }
 *   requestAnimationFrame(loop);
 *   window.addEventListener('resize', function () { cosmic.resize(); });
 *
 * 依赖：全局 THREE (Three.js r128+)
 */
(function (global) {
  'use strict';

  var THREE = global.THREE;
  if (!THREE) {
    console.error('CosmicRenderer: THREE 未找到');
    return;
  }

  var PARTICLE_COUNT = 80000;
  var STARFIELD_COUNT = 6000;

  // 顶点着色器：粒子位置由初始位置 + 速度*时间 + 吸引子力
  var PARTICLE_VERT = [
    'attribute vec3 position;',
    'attribute vec3 velocity;',
    'attribute vec3 color;',
    'attribute float size;',
    'uniform float uTime;',
    'uniform vec3 uAttractor;',
    'uniform float uAttractorStrength;',
    'uniform float uDrag;',
    'varying vec3 vColor;',
    'varying float vDepth;',
    'void main() {',
    '  float t = uTime * 0.08;',
    '  vec3 pos = position + velocity * t;',
    '  vec3 toAttractor = uAttractor - pos;',
    '  float dist = length(toAttractor) + 0.001;',
    '  pos += normalize(toAttractor) * uAttractorStrength * (1.0 / dist) * 2.0;',
    '  pos += velocity * (1.0 - uDrag) * 0.5;',
    '  vec4 mv = modelViewMatrix * vec4(pos, 1.0);',
    '  vDepth = -mv.z;',
    '  vColor = color;',
    '  gl_PointSize = size * (300.0 / vDepth);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var PARTICLE_FRAG = [
    'varying vec3 vColor;',
    'varying float vDepth;',
    'void main() {',
    '  float d = length(gl_PointCoord - 0.5) * 2.0;',
    '  float a = 1.0 - smoothstep(0.0, 1.0, d);',
    '  a *= 0.6 + 0.4 * (300.0 / max(vDepth, 1.0));',
    '  gl_FragColor = vec4(vColor, a);',
    '}'
  ].join('\n');

  // 全屏后处理：辉光阈值 + 简单模糊 + 胶片颗粒
  var SCREEN_VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position, 1.0);',
    '}'
  ].join('\n');

  var SCREEN_FRAG = [
    'uniform sampler2D uScene;',
    'uniform float uTime;',
    'uniform float uBloomStrength;',
    'uniform float uBloomThreshold;',
    'uniform float uGrainAmount;',
    'varying vec2 vUv;',
    'float rand(vec2 co) { return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453); }',
    'void main() {',
    '  vec4 tex = texture2D(uScene, vUv);',
    '  float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));',
    '  vec3 bloom = tex.rgb * smoothstep(uBloomThreshold, uBloomThreshold + 0.3, lum) * uBloomStrength;',
    '  vec3 col = tex.rgb + bloom;',
    '  float grain = rand(vUv + uTime) * 2.0 - 1.0;',
    '  col += grain * uGrainAmount;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function CosmicRenderer(options) {
    options = options || {};
    this.container = options.container || document.body;
    this.particleCount = options.particleCount || PARTICLE_COUNT;
    this.enablePostProcessing = options.enablePostProcessing !== false;
    this.enablePhysics = options.enablePhysics !== false;

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.particles = null;
    this.starfield = null;
    this.clock = new THREE.Clock();

    // 渲染目标与后处理
    this.rt = null;
    this.rtTarget = null;
    this.screenQuad = null;
    this.screenMaterial = null;

    // 相机轨道
    this.cameraYaw = 0;
    this.cameraPitch = 0;
    this.cameraRadius = 80;
    this.cameraMinRadius = 20;
    this.cameraMaxRadius = 200;
    this.dragSensitivity = 0.004;
    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    // 吸引子（鼠标/交互）
    this.attractor = new THREE.Vector3(0, 0, 0);
    this.attractorStrength = 0;

    // 动态光
    this.lights = [];
    this.ambientLight = null;

    this._boundMouseDown = this._onMouseDown.bind(this);
    this._boundMouseMove = this._onMouseMove.bind(this);
    this._boundMouseUp = this._onMouseUp.bind(this);
    this._boundWheel = this._onWheel.bind(this);

    this.init();
  }

  CosmicRenderer.prototype.init = function () {
    this._createScene();
    this._createCamera();
    this._createRenderer();
    this._createParticles();
    this._createStarfield();
    this._createLights();
    this._createBackground();
    if (this.enablePostProcessing) this._createPostProcessing();
    this._setupCameraControls();
    this.resize();
  };

  CosmicRenderer.prototype._createScene = function () {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x020617, 0.012);
  };

  CosmicRenderer.prototype._createCamera = function () {
    var w = this.container.clientWidth || window.innerWidth;
    var h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.5, 800);
    this._updateCameraPosition();
  };

  CosmicRenderer.prototype._createRenderer = function () {
    var canvas = this.container.tagName === 'CANVAS'
      ? this.container
      : document.createElement('canvas');
    if (this.container.tagName !== 'CANVAS') {
      this.container.appendChild(canvas);
    }
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
    this.renderer.setClearColor(0x020617, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping || 4;
    this.renderer.toneMappingExposure = 1;
    if (typeof this.renderer.outputEncoding !== 'undefined') {
      this.renderer.outputEncoding = THREE.sRGBEncoding || 3001;
    }
  };

  CosmicRenderer.prototype._createParticles = function () {
    var n = this.particleCount;
    var positions = new Float32Array(n * 3);
    var velocities = new Float32Array(n * 3);
    var colors = new Float32Array(n * 3);
    var sizes = new Float32Array(n);
    var color = new THREE.Color();

    for (var i = 0; i < n; i++) {
      var i3 = i * 3;
      // 球状分布 + 一些流线
      var r = 15 + Math.random() * 50;
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos(2 * Math.random() - 1);
      positions[i3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = (Math.random() - 0.5) * 40;
      positions[i3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      var speed = 0.02 + Math.random() * 0.08;
      velocities[i3] = (Math.random() - 0.5) * speed;
      velocities[i3 + 1] = (Math.random() - 0.5) * speed;
      velocities[i3 + 2] = (Math.random() - 0.5) * speed;

      var t = Math.random();
      if (t < 0.35) color.setHex(0x38bdf8);
      else if (t < 0.7) color.setHex(0x8b5cf6);
      else color.setHex(0xf472b6);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;

      sizes[i] = 0.4 + Math.random() * 1.2;
    }

    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    var material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uAttractor: { value: new THREE.Vector3(0, 0, 0) },
        uAttractorStrength: { value: 0 },
        uDrag: { value: 0.02 }
      },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
    this.particleMaterial = material;
  };

  CosmicRenderer.prototype._createStarfield = function () {
    var n = STARFIELD_COUNT;
    var positions = new Float32Array(n * 3);
    var colors = new Float32Array(n * 3);
    var color = new THREE.Color();

    for (var i = 0; i < n; i++) {
      var i3 = i * 3;
      var r = 120 + Math.random() * 180;
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.random() * Math.PI;
      positions[i3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = (Math.random() - 0.5) * 120;
      positions[i3 + 2] = r * Math.cos(phi);

      var t = Math.random();
      if (t < 0.5) color.setHex(0x94a3b8);
      else if (t < 0.85) color.setHex(0xcbd5e1);
      else color.setHex(0x38bdf8);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }

    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    var material = new THREE.PointsMaterial({
      size: 0.35,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.starfield = new THREE.Points(geometry, material);
    this.scene.add(this.starfield);
  };

  CosmicRenderer.prototype._createLights = function () {
    this.ambientLight = new THREE.AmbientLight(0x4060a0, 0.4);
    this.scene.add(this.ambientLight);

    var light1 = new THREE.PointLight(0x38bdf8, 1.2, 150);
    light1.position.set(40, 30, 40);
    this.scene.add(light1);
    this.lights.push(light1);

    var light2 = new THREE.PointLight(0xf472b6, 0.8, 120);
    light2.position.set(-50, -20, -30);
    this.scene.add(light2);
    this.lights.push(light2);

    var light3 = new THREE.PointLight(0x8b5cf6, 0.6, 100);
    light3.position.set(0, 50, 0);
    this.scene.add(light3);
    this.lights.push(light3);
  };

  CosmicRenderer.prototype._createBackground = function () {
    this.scene.background = new THREE.Color(0x020617);
  };

  CosmicRenderer.prototype._createPostProcessing = function () {
    var w = this.renderer.domElement.width;
    var h = this.renderer.domElement.height;
    this.rtTarget = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType
    });

    var quadGeometry = new THREE.PlaneGeometry(2, 2);
    this.screenMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uScene: { value: this.rtTarget.texture },
        uTime: { value: 0 },
        uBloomStrength: { value: 0.6 },
        uBloomThreshold: { value: 0.4 },
        uGrainAmount: { value: 0.03 }
      },
      vertexShader: SCREEN_VERT,
      fragmentShader: SCREEN_FRAG,
      depthWrite: false
    });
    this.screenQuad = new THREE.Mesh(quadGeometry, this.screenMaterial);
    this.screenScene = new THREE.Scene();
    this.screenCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.screenScene.add(this.screenQuad);
  };

  CosmicRenderer.prototype._setupCameraControls = function () {
    this.container.addEventListener('mousedown', this._boundMouseDown);
    window.addEventListener('mousemove', this._boundMouseMove);
    window.addEventListener('mouseup', this._boundMouseUp);
    this.container.addEventListener('wheel', this._boundWheel, { passive: false });
  };

  CosmicRenderer.prototype._onMouseDown = function (e) {
    if (e.button !== 0) return;
    this.isDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  CosmicRenderer.prototype._onMouseMove = function (e) {
    if (this.isDragging) {
      var dx = e.clientX - this.lastMouseX;
      var dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.cameraYaw -= dx * this.dragSensitivity;
      this.cameraPitch -= dy * this.dragSensitivity;
      this.cameraPitch = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, this.cameraPitch));
    }
  };

  CosmicRenderer.prototype._onMouseUp = function () {
    this.isDragging = false;
  };

  CosmicRenderer.prototype._onWheel = function (e) {
    e.preventDefault();
    var delta = e.deltaY > 0 ? 8 : -8;
    this.cameraRadius = Math.max(this.cameraMinRadius, Math.min(this.cameraMaxRadius, this.cameraRadius + delta));
  };

  CosmicRenderer.prototype._updateCameraPosition = function () {
    var x = this.cameraRadius * Math.cos(this.cameraPitch) * Math.sin(this.cameraYaw);
    var y = this.cameraRadius * Math.sin(this.cameraPitch);
    var z = this.cameraRadius * Math.cos(this.cameraPitch) * Math.cos(this.cameraYaw);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateProjectionMatrix();
  };

  CosmicRenderer.prototype.setAttractor = function (x, y, z) {
    this.attractor.set(x, y, z);
  };

  CosmicRenderer.prototype.setAttractorStrength = function (s) {
    this.attractorStrength = s;
  };

  CosmicRenderer.prototype.setAttractorFromNDC = function (ndcX, ndcY) {
    this.attractor.set(ndcX * 60, ndcY * 60, 0);
  };

  CosmicRenderer.prototype.setBloomStrength = function (v) {
    if (this.screenMaterial && this.screenMaterial.uniforms.uBloomStrength) {
      this.screenMaterial.uniforms.uBloomStrength.value = v;
    }
  };

  CosmicRenderer.prototype.setGrainAmount = function (v) {
    if (this.screenMaterial && this.screenMaterial.uniforms.uGrainAmount) {
      this.screenMaterial.uniforms.uGrainAmount.value = v;
    }
  };

  CosmicRenderer.prototype.resize = function () {
    var w = this.container.clientWidth || window.innerWidth;
    var h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.rtTarget) {
      this.rtTarget.setSize(w, h);
    }
  };

  CosmicRenderer.prototype.update = function (dt) {
    var t = this.clock.getElapsedTime();

    this.particleMaterial.uniforms.uTime.value = t;
    this.particleMaterial.uniforms.uAttractor.value.copy(this.attractor);
    this.particleMaterial.uniforms.uAttractorStrength.value = this.attractorStrength;

    this._updateCameraPosition();

    // 动态光照：缓慢移动
    this.lights[0].position.x = 40 + Math.sin(t * 0.2) * 15;
    this.lights[0].position.z = 40 + Math.cos(t * 0.15) * 15;
    this.lights[1].position.y = -20 + Math.sin(t * 0.1) * 10;
    this.lights[2].position.x = Math.sin(t * 0.12) * 20;
    this.lights[2].position.z = Math.cos(t * 0.12) * 20;

    this.starfield.rotation.y = t * 0.02;

    if (this.screenMaterial && this.screenMaterial.uniforms.uTime) {
      this.screenMaterial.uniforms.uTime.value = t;
    }
  };

  CosmicRenderer.prototype.render = function () {
    var dt = this.clock.getDelta();
    this.update(dt);

    if (this.enablePostProcessing && this.rtTarget) {
      this.renderer.setRenderTarget(this.rtTarget);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.screenMaterial.uniforms.uScene.value = this.rtTarget.texture;
      this.renderer.render(this.screenScene, this.screenCamera);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  CosmicRenderer.prototype.dispose = function () {
    this.container.removeEventListener('mousedown', this._boundMouseDown);
    window.removeEventListener('mousemove', this._boundMouseMove);
    window.removeEventListener('mouseup', this._boundMouseUp);
    this.container.removeEventListener('wheel', this._boundWheel);
    if (this.rtTarget) this.rtTarget.dispose();
    if (this.particles && this.particles.geometry) this.particles.geometry.dispose();
    if (this.particleMaterial) this.particleMaterial.dispose();
    if (this.starfield && this.starfield.geometry) this.starfield.geometry.dispose();
    if (this.starfield && this.starfield.material) this.starfield.material.dispose();
    this.renderer.dispose();
  };

  global.CosmicRenderer = CosmicRenderer;
})(typeof self !== 'undefined' ? self : this);
