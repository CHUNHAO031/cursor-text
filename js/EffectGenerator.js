/**
 * EffectGenerator - 宇宙效果生成器
 *
 * 支持效果：星云(nebula)、恒星(star)、黑洞(blackhole)、彗星(comet)、星系(galaxy)、超新星(supernova)
 * - 粒子云生成：BufferGeometry + 顶点着色器（位置/速度/颜色/大小）
 * - GSAP 集成：淡入/淡出、缩放动画；可选，无 GSAP 时使用 setTimeout
 * - 效果生命周期：CREATING -> ACTIVE -> FADING_OUT -> DESTROYED
 * - 生命周期回调：onSpawn、onFadeOut、onDestroy
 *
 * 使用示例：
 *   var gen = new EffectGenerator(scene);
 *   gen.spawn('nebula', { x: 0, y: 0, z: 0 }, { duration: 10, onSpawn: function(id){ console.log('spawn', id); } });
 *   gen.spawn('supernova', { x: 5, y: 0, z: 0 });
 *   var id = gen.spawnParticleCloud({ count: 5000, radius: [5,15], colorPalette: [0xff0000, 0xff8888] }, { x: 0, y: 0, z: 0 });
 *   function loop() { gen.update(clock.getDelta()); requestAnimationFrame(loop); }
 *
 * 依赖：THREE, GSAP (可选)
 */
(function (global) {
  'use strict';

  var THREE = global.THREE;
  var gsap = global.gsap;

  if (!THREE) {
    if (typeof console !== 'undefined') console.error('EffectGenerator: THREE 未找到，请先加载 Three.js');
    return;
  }

  var EFFECT_TYPES = {
    nebula: {
      count: 18000,
      radius: [14, 38],
      colorPalette: [0x6366f1, 0x8b5cf6, 0xa78bfa, 0x38bdf8, 0xf472b6],
      sizeRange: [0.3, 2.0],
      speed: 0.025,
      spread: 1,
      expand: 0
    },
    star: {
      count: 1200,
      radius: [1, 8],
      colorPalette: [0xfef08a, 0xfde047, 0xfacc15, 0xfbbf24, 0xffffff],
      sizeRange: [0.5, 3.5],
      speed: 0,
      spread: 0.3,
      expand: 0
    },
    blackhole: {
      count: 8000,
      radius: [4, 20],
      colorPalette: [0x1e1b4b, 0x312e81, 0x4c1d95, 0x6366f1, 0x818cf8],
      sizeRange: [0.2, 1.2],
      speed: 0.18,
      spread: 0.8,
      expand: -0.02,
      spiral: true
    },
    comet: {
      count: 6000,
      radius: [2, 14],
      colorPalette: [0x67e8f9, 0x22d3ee, 0x06b6d4, 0x0891b2, 0x94a3b8],
      sizeRange: [0.15, 1.0],
      speed: 0.5,
      spread: 2,
      expand: 0,
      direction: [1, 0, 0]
    },
    galaxy: {
      count: 14000,
      radius: [10, 45],
      colorPalette: [0x818cf8, 0xa78bfa, 0xc4b5fd, 0xf472b6, 0x38bdf8],
      sizeRange: [0.2, 1.4],
      speed: 0.07,
      spread: 1.2,
      expand: 0,
      spiral: true,
      arms: 3
    },
    supernova: {
      count: 14000,
      radius: [1, 6],
      colorPalette: [0xfef08a, 0xfde047, 0xfb923c, 0xf97316, 0xffffff],
      sizeRange: [0.4, 2.5],
      speed: 0.6,
      spread: 1,
      expand: 0.3
    }
  };

  var VERT = [
    'attribute vec3 position;',
    'attribute vec3 velocity;',
    'attribute vec3 color;',
    'attribute float size;',
    'uniform float uTime;',
    'uniform float uExpand;',
    'uniform float uOpacity;',
    'varying vec3 vColor;',
    'varying float vOpacity;',
    'void main() {',
    '  vec3 pos = position + velocity * uTime;',
    '  float scale = 1.0 + uExpand * uTime;',
    '  pos *= scale;',
    '  vec4 mv = modelViewMatrix * vec4(pos, 1.0);',
    '  vColor = color;',
    '  vOpacity = uOpacity;',
    '  gl_PointSize = size * (400.0 / max(-mv.z, 1.0));',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var FRAG = [
    'varying vec3 vColor;',
    'varying float vOpacity;',
    'void main() {',
    '  float d = length(gl_PointCoord - 0.5) * 2.0;',
    '  float a = (1.0 - smoothstep(0.0, 1.0, d)) * vOpacity;',
    '  gl_FragColor = vec4(vColor, a);',
    '}'
  ].join('\n');

  function pickColor(palette) {
    var hex = palette[Math.floor(Math.random() * palette.length)];
    var c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  }

  function createParticleCloudFromConfig(typeKey, config, center, options) {
    if (!config) return null;

    options = options || {};
    var count = options.count !== undefined ? options.count : config.count;
    var radius = options.radius || config.radius;
    var rMin = Array.isArray(radius) ? radius[0] : radius * 0.5;
    var rMax = Array.isArray(radius) ? radius[1] : radius;
    var spiral = config.spiral;
    var arms = config.arms || 2;
    var direction = config.direction ? new THREE.Vector3(config.direction[0], config.direction[1], config.direction[2]).normalize() : null;
    var typeKey = config._typeKey || 'nebula';

    var positions = new Float32Array(count * 3);
    var velocities = new Float32Array(count * 3);
    var colors = new Float32Array(count * 3);
    var sizes = new Float32Array(count);

    var cx = center.x || 0, cy = center.y || 0, cz = center.z || 0;

    for (var i = 0; i < count; i++) {
      var i3 = i * 3;
      var r, theta, phi, px, py, pz;

      if (spiral && typeKey === 'galaxy') {
        var arm = i % arms;
        var t = i / count;
        theta = (arm / arms) * Math.PI * 2 + t * Math.PI * 4;
        r = rMin + (rMax - rMin) * (0.3 + 0.7 * Math.random());
        var spread = 0.15 + 0.25 * (r / rMax);
        px = r * Math.cos(theta) + (Math.random() - 0.5) * r * spread;
        py = (Math.random() - 0.5) * r * 0.3;
        pz = r * Math.sin(theta) + (Math.random() - 0.5) * r * spread;
      } else if (spiral && (typeKey === 'blackhole' || typeKey === 'blackhole_custom')) {
        r = rMin + (rMax - rMin) * Math.random();
        theta = Math.random() * Math.PI * 2;
        px = r * Math.cos(theta);
        py = (Math.random() - 0.5) * 4;
        pz = r * Math.sin(theta);
      } else if (typeKey === 'comet' && direction) {
        var along = (Math.random() * 0.7 + 0.3) * (rMax - rMin);
        var perp = (Math.random() - 0.5) * rMax * config.spread;
        var perp2 = (Math.random() - 0.5) * rMax * config.spread;
        var right = new THREE.Vector3(1, 0, 0).cross(direction).normalize();
        var up = new THREE.Vector3().crossVectors(direction, right).normalize();
        var off = right.clone().multiplyScalar(perp).add(up.clone().multiplyScalar(perp2));
        var p = direction.clone().multiplyScalar(-along).add(off);
        px = p.x; py = p.y; pz = p.z;
      } else {
        r = rMin + (rMax - rMin) * Math.random();
        theta = Math.random() * Math.PI * 2;
        phi = Math.acos(2 * Math.random() - 1);
        px = r * Math.sin(phi) * Math.cos(theta);
        py = r * Math.sin(phi) * Math.sin(theta);
        pz = r * Math.cos(phi);
      }

      positions[i3] = cx + px * (config.spread || 1);
      positions[i3 + 1] = cy + py * (config.spread || 1);
      positions[i3 + 2] = cz + pz * (config.spread || 1);

      var vx = 0, vy = 0, vz = 0;
      if (typeKey === 'supernova' || typeKey === 'supernova_custom') {
        var len = Math.sqrt(px * px + py * py + pz * pz) + 0.001;
        vx = (px / len) * config.speed * (0.8 + Math.random() * 0.4);
        vy = (py / len) * config.speed * (0.8 + Math.random() * 0.4);
        vz = (pz / len) * config.speed * (0.8 + Math.random() * 0.4);
      } else if (typeKey === 'blackhole' || typeKey === 'blackhole_custom') {
        var tx = -Math.sin(theta), tz = Math.cos(theta);
        vx = tx * config.speed * (0.5 + Math.random());
        vz = tz * config.speed * (0.5 + Math.random());
        vy = (Math.random() - 0.5) * config.speed * 0.5;
      } else if (typeKey === 'comet' && direction) {
        vx = direction.x * config.speed * (0.9 + Math.random() * 0.2);
        vy = direction.y * config.speed * (0.9 + Math.random() * 0.2);
        vz = direction.z * config.speed * (0.9 + Math.random() * 0.2);
      } else if (typeKey === 'nebula' || typeKey === 'galaxy') {
        vx = (Math.random() - 0.5) * config.speed;
        vy = (Math.random() - 0.5) * config.speed;
        vz = (Math.random() - 0.5) * config.speed;
      }

      velocities[i3] = vx;
      velocities[i3 + 1] = vy;
      velocities[i3 + 2] = vz;

      var col = pickColor(config.colorPalette);
      colors[i3] = col[0];
      colors[i3 + 1] = col[1];
      colors[i3 + 2] = col[2];

      var sMin = config.sizeRange[0], sMax = config.sizeRange[1];
      sizes[i] = sMin + Math.random() * (sMax - sMin);
    }

    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    var expand = options.expand !== undefined ? options.expand : config.expand;
    var material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uExpand: { value: expand },
        uOpacity: { value: 1 }
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    var mesh = new THREE.Points(geometry, material);
    mesh.userData.effectType = typeKey;
    mesh.userData.config = config;
    return mesh;
  }

  function createParticleCloud(typeKey, center, options) {
    var config = EFFECT_TYPES[typeKey];
    return createParticleCloudFromConfig(typeKey, config, center, options);
  }

  function EffectGenerator(scene) {
    this.scene = scene;
    this.effects = [];
    this.nextId = 0;
    this.clock = new THREE.Clock();
  }

  EffectGenerator.STATE = { CREATING: 0, ACTIVE: 1, FADING_OUT: 2, DESTROYED: 3 };

  EffectGenerator.prototype.spawn = function (typeKey, position, options) {
    options = options || {};
    position = position || { x: 0, y: 0, z: 0 };
    var duration = options.duration !== undefined ? options.duration : (typeKey === 'supernova' ? 4 : typeKey === 'comet' ? 3 : 8);
    var fadeIn = options.fadeIn !== undefined ? options.fadeIn : 0.6;
    var fadeOut = options.fadeOut !== undefined ? options.fadeOut : 1;

    var mesh = createParticleCloud(typeKey, position, options);
    if (!mesh) return null;

    this.scene.add(mesh);
    var id = this.nextId++;
    var effect = {
      id: id,
      type: typeKey,
      mesh: mesh,
      state: EffectGenerator.STATE.CREATING,
      createdAt: this.clock.getElapsedTime(),
      duration: duration,
      fadeIn: fadeIn,
      fadeOut: fadeOut,
      killTween: null
    };
    this.effects.push(effect);

    var mat = mesh.material;
    mat.uniforms.uOpacity.value = 0;
    mesh.scale.setScalar(0.01);

    var self = this;
    var burstScale = 1.35;
    if (typeof gsap !== 'undefined') {
      gsap.to(mesh.scale, { x: burstScale, y: burstScale, z: burstScale, duration: fadeIn, ease: 'power2.out' });
      gsap.to(mat.uniforms.uOpacity, { value: 1, duration: fadeIn, ease: 'power2.out' });
      effect.killTween = gsap.delayedCall(fadeIn + duration, function () {
        effect.state = EffectGenerator.STATE.FADING_OUT;
        gsap.to(mat.uniforms.uOpacity, { value: 0, duration: fadeOut, ease: 'power2.in' });
        gsap.to(mesh.scale, { x: 0.01, y: 0.01, z: 0.01, duration: fadeOut, ease: 'power2.in', onComplete: function () {
          self.removeEffect(id);
        } });
      });
    } else {
      mat.uniforms.uOpacity.value = 1;
      mesh.scale.setScalar(burstScale);
      effect.state = EffectGenerator.STATE.ACTIVE;
      setTimeout(function () {
        self.removeEffect(id);
      }, (fadeIn + duration + fadeOut) * 1000);
    }

    effect.state = EffectGenerator.STATE.ACTIVE;
    return id;
  };

  EffectGenerator.prototype.removeEffect = function (id) {
    for (var i = 0; i < this.effects.length; i++) {
      if (this.effects[i].id === id) {
        var e = this.effects[i];
        if (e.killTween && typeof gsap !== 'undefined') e.killTween.kill();
        this.scene.remove(e.mesh);
        if (e.mesh.geometry) e.mesh.geometry.dispose();
        if (e.mesh.material) e.mesh.material.dispose();
        e.state = EffectGenerator.STATE.DESTROYED;
        this.effects.splice(i, 1);
        return true;
      }
    }
    return false;
  };

  EffectGenerator.prototype.update = function (dt) {
    var t = this.clock.getElapsedTime();
    for (var i = 0; i < this.effects.length; i++) {
      var e = this.effects[i];
      if (e.mesh && e.mesh.material && e.mesh.material.uniforms && e.mesh.material.uniforms.uTime) {
        e.mesh.material.uniforms.uTime.value = t - e.createdAt;
      }
    }
  };

  EffectGenerator.prototype.getActiveEffects = function () {
    return this.effects.filter(function (e) { return e.state !== EffectGenerator.STATE.DESTROYED; });
  };

  EffectGenerator.prototype.getEffectCount = function () {
    return this.effects.length;
  };

  EffectGenerator.prototype.clearAll = function () {
    var ids = this.effects.map(function (e) { return e.id; });
    for (var i = 0; i < ids.length; i++) {
      this.removeEffect(ids[i]);
    }
  };

  EffectGenerator.prototype.dispose = function () {
    this.clearAll();
  };

  global.EffectGenerator = EffectGenerator;
  global.EFFECT_TYPES = EFFECT_TYPES;
})(typeof self !== 'undefined' ? self : this);
