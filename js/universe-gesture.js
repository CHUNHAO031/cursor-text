// Mouse Universe · 鼠标宇宙实验室（纯鼠标交互，无摄像头）
// Three.js + cannon-es

(function () {
  const canvas = document.getElementById('universe-canvas');
  const gestureLabelEl = document.getElementById('gestureLabel');
  const fpsLabelEl = document.getElementById('fpsLabel');

  if (!canvas) return;

  // ---------- Three.js 场景 ----------
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x020617, 0.045);

  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    200
  );
  camera.position.set(0, 4, 14);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x020617, 1);

  // 灯光
  const ambientLight = new THREE.AmbientLight(0x80a0ff, 0.6);
  scene.add(ambientLight);

  const keyLight = new THREE.PointLight(0x38bdf8, 1.2, 120);
  keyLight.position.set(10, 15, 10);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0xf472b6, 0.9, 120);
  rimLight.position.set(-12, -8, -10);
  scene.add(rimLight);

  // 背景星空粒子
  function createStarField() {
    const starCount = 1600;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const color = new THREE.Color();

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      const radius = 40 + Math.random() * 45;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = (Math.random() - 0.5) * 30;
      positions[i3 + 2] = radius * Math.cos(phi);

      const t = Math.random();
      if (t < 0.33) color.set('#38bdf8');
      else if (t < 0.66) color.set('#8b5cf6');
      else color.set('#f472b6');

      colors[i3] = color.r;
      colors[i3 + 1] = color.g;
      colors[i3 + 2] = color.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 0.12,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);
    return points;
  }

  const starField = createStarField();

  // 抽象星云核心（多层噪声球体）
  function createNebulaCore() {
    const group = new THREE.Group();

    const baseGeo = new THREE.IcosahedronGeometry(2.8, 4);
    const mats = [
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0f172a,
        roughness: 0.25,
        metalness: 0.6,
        transparent: true,
        opacity: 0.9,
      }),
      new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        emissive: 0x1e1030,
        roughness: 0.4,
        metalness: 0.4,
        transparent: true,
        opacity: 0.65,
      }),
      new THREE.MeshStandardMaterial({
        color: 0x8b5cf6,
        emissive: 0x050816,
        roughness: 0.6,
        metalness: 0.5,
        wireframe: true,
        transparent: true,
        opacity: 0.35,
      }),
    ];

    mats.forEach((mat, i) => {
      const mesh = new THREE.Mesh(baseGeo, mat);
      const s = 0.85 + i * 0.25;
      mesh.scale.setScalar(s);
      group.add(mesh);
    });

    scene.add(group);
    return group;
  }

  const nebulaCore = createNebulaCore();

  // 轨道行星
  const orbitingBodies = [];
  function createOrbitingBodies() {
    const planetGeo = new THREE.SphereGeometry(0.32, 24, 24);
    const ringGeo = new THREE.TorusGeometry(0.5, 0.06, 16, 40);

    function addPlanet(radius, speed, color) {
      const pivot = new THREE.Object3D();
      scene.add(pivot);

      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: 0x020617,
        roughness: 0.35,
        metalness: 0.7,
      });
      const sphere = new THREE.Mesh(planetGeo, mat);
      sphere.position.set(radius, 0, 0);
      pivot.add(sphere);

      const ringMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.4,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.scale.setScalar(radius * 1.6);
      scene.add(ring);

      orbitingBodies.push({ pivot, planet: sphere, ring, radius, speed });
    }

    addPlanet(4.2, 0.4, 0x38bdf8);
    addPlanet(6.8, 0.26, 0xf472b6);
    addPlanet(9.2, 0.18, 0x8b5cf6);
  }

  createOrbitingBodies();

  // ---------- cannon-es 物理飞石 ----------
  const world = new CANNON.World({
    gravity: new CANNON.Vec3(0, 0, 0),
  });
  world.broadphase = new CANNON.NaiveBroadphase();
  world.solver.iterations = 8;

  const rockBodies = [];
  const rockMeshes = [];

  (function createRocks() {
    const shape = new CANNON.Sphere(0.4);
    const rockGeo = new THREE.DodecahedronGeometry(0.4, 1);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.8,
      metalness: 0.2,
      emissive: 0x020617,
    });

    for (let i = 0; i < 26; i++) {
      const body = new CANNON.Body({
        mass: 0.3 + Math.random() * 0.7,
        shape,
        angularDamping: 0.02,
        linearDamping: 0.02,
      });

      const radius = 6 + Math.random() * 10;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 4;
      body.position.set(
        radius * Math.cos(theta),
        y,
        radius * Math.sin(theta)
      );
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
      rockBodies.push(body);

      const mesh = new THREE.Mesh(rockGeo, rockMat.clone());
      scene.add(mesh);
      rockMeshes.push(mesh);
    }
  })();

  function burstRocksFromCenter(strength) {
    rockBodies.forEach((body) => {
      const dir = body.position.vsub(new CANNON.Vec3(0, 0, 0));
      dir.normalize();
      dir.scale(strength * (0.4 + Math.random() * 0.6), dir);
      body.velocity.vadd(dir, body.velocity);
    });
  }

  // ---------- 鼠标控制 ----------
  const cameraRotationTarget = { yaw: 0, pitch: 0, distance: 14 };
  let colorThemeIndex = 0;

  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  const dragSensitivity = 0.008;
  const minDistance = 6;
  const maxDistance = 22;

  function setGestureLabel(text) {
    if (gestureLabelEl) gestureLabelEl.textContent = text;
  }

  function switchColorTheme() {
    colorThemeIndex = (colorThemeIndex + 1) % 3;
    const nebulaChildren = nebulaCore.children;
    if (!nebulaChildren.length) return;

    nebulaChildren.forEach((mesh, i) => {
      if (!mesh.material) return;
      const mat = mesh.material;
      const theme = (colorThemeIndex + i) % 3;
      if (theme === 0) {
        mat.color.set('#38bdf8');
        mat.emissive.set('#020617');
      } else if (theme === 1) {
        mat.color.set('#f472b6');
        mat.emissive.set('#1e1030');
      } else {
        mat.color.set('#8b5cf6');
        mat.emissive.set('#020617');
      }
    });
    setGestureLabel('已切换宇宙配色');
    setTimeout(() => {
      setGestureLabel('拖拽旋转 · 滚轮缩放 · 左键爆发 · 右键换肤');
    }, 1500);
  }

  // 仅对画布绑定鼠标事件（避免拖到按钮等元素时旋转）
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    cameraRotationTarget.yaw -= dx * dragSensitivity;
    cameraRotationTarget.pitch -= dy * dragSensitivity;
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 1.5 : -1.5;
    cameraRotationTarget.distance = THREE.MathUtils.clamp(
      cameraRotationTarget.distance + delta,
      minDistance,
      maxDistance
    );
  }, { passive: false });

  function triggerBurst() {
    burstRocksFromCenter(18);
    setGestureLabel('粒子爆发！');
    setTimeout(() => {
      setGestureLabel('拖拽旋转 · 滚轮缩放 · 左键爆发 · 右键换肤');
    }, 800);
  }

  canvas.addEventListener('click', (e) => {
    if (e.button !== 0) return;
    triggerBurst();
  });

  /* 回退：点击被上层 UI 挡住时，若点的是非交互区域则仍触发爆发 */
  document.addEventListener('click', (e) => {
    if (e.button !== 0) return;
    if (e.target.id === 'universe-canvas') return;
    var noBurst = e.target.closest('button, a, input, [type="range"], [type="color"]');
    if (noBurst) return;
    if (e.target.closest('.mode-indicator, .tool-panel, .advanced-panel, .presets-panel')) return;
    triggerBurst();
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    switchColorTheme();
  });

  // ---------- 动画循环 ----------
  let prevTime = performance.now();
  let frameCount = 0;
  let lastFpsTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - prevTime) / 1000, 0.033);
    prevTime = now;

    // 物理世界
    world.step(1 / 60, dt, 3);
    for (let i = 0; i < rockBodies.length; i++) {
      const body = rockBodies[i];
      const mesh = rockMeshes[i];
      mesh.position.copy(body.position);
      mesh.quaternion.copy(body.quaternion);
    }

    // 相机轨道
    const yaw = cameraRotationTarget.yaw;
    const pitch = THREE.MathUtils.clamp(
      cameraRotationTarget.pitch,
      -0.9,
      0.9
    );
    const distance = THREE.MathUtils.clamp(
      cameraRotationTarget.distance,
      minDistance,
      maxDistance
    );

    const cosPitch = Math.cos(pitch);
    camera.position.x = distance * Math.sin(yaw) * cosPitch;
    camera.position.y = distance * Math.sin(pitch) + 1.5;
    camera.position.z = distance * Math.cos(yaw) * cosPitch;
    camera.lookAt(0, 0, 0);

    // 星云与轨道动画
    nebulaCore.rotation.y += 0.12 * dt;
    nebulaCore.rotation.x = Math.sin(now * 0.00015) * 0.3;

    orbitingBodies.forEach((item, idx) => {
      const speed = item.speed;
      item.pivot.rotation.y += speed * dt;
      item.ring.rotation.z += (idx % 2 === 0 ? 1 : -1) * speed * 0.6 * dt;
    });

    starField.rotation.y += 0.015 * dt;

    // FPS
    frameCount++;
    if (now - lastFpsTime >= 1000) {
      if (fpsLabelEl) fpsLabelEl.textContent = 'FPS: ' + Math.round((frameCount * 1000) / (now - lastFpsTime));
      lastFpsTime = now;
      frameCount = 0;
    }

    renderer.render(scene, camera);
  }

  animate(performance.now());

  // ---------- 响应式 ----------
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
