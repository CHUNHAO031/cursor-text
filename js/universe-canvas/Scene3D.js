/**
 * 宇宙画布 · Three.js 场景模块
 * 职责：场景、相机、渲染器、星空、星云、轨道行星、物理飞石与爆发逻辑。
 * 依赖：THREE (全局), UniverseCanvas.Config, 可选 CANNON (cannon-es)
 */
(function (global) {
  'use strict';

  var THREE = global.THREE;
  var CANNON = global.CANNON;
  var UC = global.UniverseCanvas;
  if (!THREE || !UC || !UC.Config) {
    console.error('Scene3D: 需要 THREE 与 UniverseCanvas.Config');
    return;
  }

  var Config = UC.Config;

  function Scene3D(options) {
    options = options || {};
    this.canvas = options.canvas;
    if (!this.canvas) {
      console.error('Scene3D: 缺少 canvas 元素');
      return;
    }

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(Config.fogColor, Config.fogDensity);

    this.camera = new THREE.PerspectiveCamera(
      Config.fov,
      this.canvas.clientWidth / this.canvas.clientHeight,
      Config.near,
      Config.far
    );
    this.camera.position.set(0, Config.cameraYOffset + 4, Config.distanceDefault);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Config.pixelRatioMax));
    this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
    this.renderer.setClearColor(Config.clearColor, 1);

    this._addLights();
    this.starField = this._createStarField();
    this.nebulaCore = this._createNebulaCore();
    this.orbitingBodies = this._createOrbitingBodies();
    this.rockBodies = [];
    this.rockMeshes = [];
    this._burstFlashTime = 0;
    if (CANNON) {
      this._createPhysicsRocks();
      this._createBurstFlash();
    }

    this._themeIndex = 0;
  }

  Scene3D.prototype._createBurstFlash = function () {
    var geo = new THREE.SphereGeometry(0.8, 16, 16);
    var mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.burstFlash = new THREE.Mesh(geo, mat);
    this.burstFlash.scale.setScalar(0.01);
    this.burstFlash.visible = false;
    this.scene.add(this.burstFlash);
  };

  Scene3D.prototype._addLights = function () {
    var scene = this.scene;
    scene.add(new THREE.AmbientLight(0x80a0ff, 0.6));
    var key = new THREE.PointLight(0x38bdf8, 1.2, 120);
    key.position.set(10, 15, 10);
    scene.add(key);
    var rim = new THREE.PointLight(0xf472b6, 0.9, 120);
    rim.position.set(-12, -8, -10);
    scene.add(rim);
  };

  Scene3D.prototype._createStarField = function () {
    var count = Config.starCount;
    var positions = new Float32Array(count * 3);
    var colors = new Float32Array(count * 3);
    var color = new THREE.Color();
    var rMin = Config.starRadiusMin;
    var rMax = Config.starRadiusMax;

    for (var i = 0; i < count; i++) {
      var i3 = i * 3;
      var r = rMin + Math.random() * (rMax - rMin);
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.random() * Math.PI;
      positions[i3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = (Math.random() - 0.5) * 30;
      positions[i3 + 2] = r * Math.cos(phi);

      var t = Math.random();
      if (t < 0.33) color.setHex(0x38bdf8);
      else if (t < 0.66) color.setHex(0x8b5cf6);
      else color.setHex(0xf472b6);
      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }

    var geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    var material = new THREE.PointsMaterial({
      size: Config.starSize,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    var points = new THREE.Points(geometry, material);
    this.scene.add(points);
    return points;
  };

  Scene3D.prototype._createNebulaCore = function () {
    var group = new THREE.Group();
    var baseGeo = new THREE.IcosahedronGeometry(2.8, 4);
    var themes = Config.themes;
    var mats = themes.map(function (t) {
      return new THREE.MeshStandardMaterial({
        color: t.primary,
        emissive: t.emissive,
        roughness: 0.25 + Math.random() * 0.35,
        metalness: 0.4 + Math.random() * 0.2,
        transparent: true,
        opacity: 0.7 + Math.random() * 0.25,
      });
    });
    mats[2].wireframe = true;
    mats[2].opacity = 0.35;

    mats.forEach(function (mat, i) {
      var mesh = new THREE.Mesh(baseGeo, mat);
      mesh.scale.setScalar(0.85 + i * 0.25);
      group.add(mesh);
    });
    this.scene.add(group);
    return group;
  };

  Scene3D.prototype._createOrbitingBodies = function () {
    var list = [];
    var planetGeo = new THREE.SphereGeometry(0.32, 24, 24);
    var ringGeo = new THREE.TorusGeometry(0.5, 0.06, 16, 40);
    var scene = this.scene;
    var bodies = Config.orbitBodies;

    bodies.forEach(function (b) {
      var pivot = new THREE.Object3D();
      scene.add(pivot);
      var mat = new THREE.MeshStandardMaterial({
        color: b.color,
        emissive: 0x020617,
        roughness: 0.35,
        metalness: 0.7,
      });
      var sphere = new THREE.Mesh(planetGeo, mat);
      sphere.position.set(b.radius, 0, 0);
      pivot.add(sphere);
      var ringMat = new THREE.MeshBasicMaterial({
        color: b.color,
        transparent: true,
        opacity: 0.4,
      });
      var ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.scale.setScalar(b.radius * 1.6);
      scene.add(ring);
      list.push({
        pivot: pivot,
        planet: sphere,
        ring: ring,
        radius: b.radius,
        speed: b.speed,
      });
    });
    return list;
  };

  Scene3D.prototype._createPhysicsRocks = function () {
    var world = new CANNON.World({
      gravity: new CANNON.Vec3(0, 0, 0),
    });
    world.broadphase = new CANNON.NaiveBroadphase();
    world.solver.iterations = 8;
    this.world = world;

    var size = Config.rockSize !== undefined ? Config.rockSize : 0.4;
    var shape = new CANNON.Sphere(size);
    var rockGeo = new THREE.DodecahedronGeometry(size, 1);
    var rockMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.5,
      metalness: 0.4,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
    });
    var n = Config.rockCount;
    var r0 = Config.rockRadius;
    var rSpread = Config.rockRadiusSpread;

    for (var i = 0; i < n; i++) {
      var body = new CANNON.Body({
        mass: 0.3 + Math.random() * 0.7,
        shape: shape,
        angularDamping: 0.02,
        linearDamping: 0.02,
      });
      var radius = r0 + Math.random() * rSpread;
      var theta = Math.random() * Math.PI * 2;
      var y = (Math.random() - 0.5) * 4;
      body.position.set(radius * Math.cos(theta), y, radius * Math.sin(theta));
      body.velocity.set(
        (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 0.8
      );
      body.angularVelocity.set(
        (Math.random() - 0.5) * 1,
        (Math.random() - 0.5) * 1,
        (Math.random() - 0.5) * 1
      );
      world.addBody(body);
      this.rockBodies.push(body);
      var mat = rockMat.clone();
      var hue = (i / n) * 0.33 + 0.55;
      mat.emissive.setHSL(hue, 0.7, 0.5);
      mat.color.setHSL(hue * 0.95, 0.3, 0.45);
      var mesh = new THREE.Mesh(rockGeo, mat);
      this.scene.add(mesh);
      this.rockMeshes.push(mesh);
    }
  };

  Scene3D.prototype.burst = function () {
    if (!this.world || !this.rockBodies.length) return;
    var strength = Config.burstStrength;
    var randomRange = Config.burstVelocityRandom || [0.4, 1.0];
    var minF = randomRange[0];
    var maxF = randomRange[1];
    var origin = new CANNON.Vec3(0, 0, 0);
    this.rockBodies.forEach(function (body) {
      var dir = new CANNON.Vec3();
      body.position.vsub(origin, dir);
      dir.normalize();
      var f = minF + Math.random() * (maxF - minF);
      dir.scale(strength * f, dir);
      body.velocity.vadd(dir, body.velocity);
    });
    this._burstFlashTime = 0.4;
  };

  Scene3D.prototype.nextTheme = function () {
    this._themeIndex = (this._themeIndex + 1) % Config.themes.length;
    var themes = Config.themes;
    this.nebulaCore.children.forEach(function (mesh, i) {
      if (!mesh.material) return;
      var t = themes[(this._themeIndex + i) % themes.length];
      mesh.material.color.setHex(t.primary);
      mesh.material.emissive.setHex(t.emissive);
    }.bind(this));
    return this._themeIndex;
  };

  Scene3D.prototype.update = function (dt, cameraTarget) {
    if (this.world) {
      this.world.step(1 / 60, Math.min(dt, 0.05), 3);
      for (var i = 0; i < this.rockBodies.length; i++) {
        this.rockMeshes[i].position.copy(this.rockBodies[i].position);
        this.rockMeshes[i].quaternion.copy(this.rockBodies[i].quaternion);
      }
    }

    if (this._burstFlashTime > 0 && this.burstFlash) {
      this._burstFlashTime -= dt;
      var t = 1 - this._burstFlashTime / 0.4;
      this.burstFlash.visible = true;
      var scale = 0.01 + t * 4.5;
      this.burstFlash.scale.setScalar(scale);
      this.burstFlash.material.opacity = 0.9 * (1 - t);
      if (this._burstFlashTime <= 0) {
        this.burstFlash.visible = false;
        this.burstFlash.material.opacity = 0.9;
      }
    }

    if (cameraTarget) {
      var yaw = cameraTarget.yaw;
      var MathClamp = (THREE.MathUtils && THREE.MathUtils.clamp) ? THREE.MathUtils.clamp : THREE.Math.clamp;
    var pitch = MathClamp(
        cameraTarget.pitch,
        Config.pitchClamp.min,
        Config.pitchClamp.max
      );
      var dist = MathClamp(
        cameraTarget.distance,
        Config.distanceMin,
        Config.distanceMax
      );
      var cosP = Math.cos(pitch);
      this.camera.position.x = dist * Math.sin(yaw) * cosP;
      this.camera.position.y = dist * Math.sin(pitch) + Config.cameraYOffset;
      this.camera.position.z = dist * Math.cos(yaw) * cosP;
      this.camera.lookAt(0, 0, 0);
    }

    var t = performance.now() / 1000;
    this.nebulaCore.rotation.y += Config.nebulaRotationSpeedY * dt;
    this.nebulaCore.rotation.x = Math.sin(t * Config.nebulaWobbleSpeed * 1000) * Config.nebulaWobbleAmplitude;
    this.starField.rotation.y += Config.starRotationSpeed * dt;

    this.orbitingBodies.forEach(function (item, idx) {
      item.pivot.rotation.y += item.speed * dt;
      var sign = idx % 2 === 0 ? 1 : -1;
      item.ring.rotation.z += sign * item.speed * Config.ringRotationSpeedFactor * dt;
    });

    this.renderer.render(this.scene, this.camera);
  };

  Scene3D.prototype.resize = function () {
    var w = this.canvas.clientWidth;
    var h = this.canvas.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  UC.Scene3D = Scene3D;
})(typeof window !== 'undefined' ? window : this);
