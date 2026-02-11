/**
 * 3D 风格落地页：Three.js 场景 + 滚动视差 + 可点击物体 / 传送点 / 任务
 * 参考 https://next.junni.co.jp/
 */

(function () {
  const canvas = document.getElementById('canvas-3d');
  const tooltipEl = document.getElementById('tooltip-3d');
  const taskProgressEl = document.getElementById('task-progress');
  const heroCtaHint = document.getElementById('heroCtaHint');
  const sections = document.querySelectorAll('.section');

  if (!canvas) return;

  // ---------- Three.js 场景 ----------
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x0a0a0b, 1);
  camera.position.z = 12;

  // 环境光 + 点光
  const ambient = new THREE.AmbientLight(0x404060, 0.6);
  scene.add(ambient);

  const pointLight = new THREE.PointLight(0xe8b86d, 1.2, 80);
  pointLight.position.set(8, 6, 10);
  scene.add(pointLight);

  const pointLight2 = new THREE.PointLight(0x6080c0, 0.6, 60);
  pointLight2.position.set(-6, -4, 8);
  scene.add(pointLight2);

  const fillLight = new THREE.DirectionalLight(0xffeedd, 0.35);
  fillLight.position.set(0, 2, 5);
  scene.add(fillLight);

  // 背景：丰富线框血管网络（模拟人体血管）
  function buildVascularNetwork(scale, depth, segmentsPerBranch) {
    var points = [];
    var roots = [
      { x: 0, y: 0, z: depth },
      { x: -1.5, y: 0.8, z: depth },
      { x: 1.2, y: -0.6, z: depth },
      { x: -1, y: -0.9, z: depth },
      { x: 1.5, y: 0.7, z: depth },
      { x: 0.5, y: 1.2, z: depth },
      { x: -0.8, y: 0.3, z: depth },
      { x: 0.9, y: -0.8, z: depth },
    ];
    function branch(px, py, pz, dirX, dirY, dirZ, len, level) {
      if (level <= 0 || len < 0.02) return;
      var nx = px + dirX * len;
      var ny = py + dirY * len;
      var nz = pz + dirZ * len;
      points.push(px, py, pz, nx, ny, nz);
      var numChildren = level > 2 ? 2 : 3;
      for (var i = 0; i < numChildren; i++) {
        var t = (i + 1) / (numChildren + 1);
        var angleY = (Math.random() - 0.5) * 1.2;
        var angleX = (Math.random() - 0.5) * 0.8;
        var c = Math.cos(angleY);
        var s = Math.sin(angleY);
        var dx = dirX * c - dirZ * s + (Math.random() - 0.5) * 0.3;
        var dz = dirX * s + dirZ * c + (Math.random() - 0.5) * 0.3;
        var dy = dirY + (Math.random() - 0.5) * 0.4 + angleX;
        var l = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (l > 0.01) {
          dx /= l; dy /= l; dz /= l;
          branch(nx, ny, nz, dx, dy, dz, len * (0.5 + Math.random() * 0.4), level - 1);
        }
      }
    }
    for (var r = 0; r < roots.length; r++) {
      var root = roots[r];
      var dirX = (Math.random() - 0.5) * 2;
      var dirY = (Math.random() - 0.5) * 2;
      var dirZ = (Math.random() - 0.5) * 2;
      var len = Math.sqrt(dirX * dirX + dirY * dirY + dirZ * dirZ) || 1;
      dirX /= len; dirY /= len; dirZ /= len;
      branch(root.x * scale, root.y * scale, root.z, dirX, dirY, dirZ, 0.25 * scale, segmentsPerBranch);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.computeBoundingSphere();
    return geo;
  }
  var vascularGeo = buildVascularNetwork(2.2, -8, 6);
  var vascularMat = new THREE.LineBasicMaterial({
    color: 0x4a2535,
    transparent: true,
    opacity: 0.45,
    linewidth: 1,
  });
  var vascularLines = new THREE.LineSegments(vascularGeo, vascularMat);
  vascularLines.position.set(0, 0, 0);
  vascularLines.rotation.y = 0.3;
  scene.add(vascularLines);

  // 第二层更细的血管网（更远、更淡）
  var vascularGeo2 = buildVascularNetwork(2.8, -12, 5);
  var vascularMat2 = new THREE.LineBasicMaterial({
    color: 0x3d3052,
    transparent: true,
    opacity: 0.25,
  });
  var vascularLines2 = new THREE.LineSegments(vascularGeo2, vascularMat2);
  vascularLines2.position.set(0.3, -0.2, 0);
  vascularLines2.rotation.y = -0.2;
  vascularLines2.rotation.x = 0.1;
  scene.add(vascularLines2);

  // 写实风格心脏几何：更接近解剖轮廓（上宽下尖、左右略不对称）
  function createRealisticHeartGeometry(scale) {
    var points = [];
    var n = 80;
    for (var i = 0; i <= n; i++) {
      var t = (i / n) * Math.PI * 2;
      var x = 16 * Math.pow(Math.sin(t), 3);
      var y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      var r = Math.sqrt(x * x + y * y) * (0.92 + 0.08 * Math.sin(t * 2));
      var yy = y;
      points.push(new THREE.Vector2(r * scale, yy * scale));
    }
    return new THREE.LatheGeometry(points, 48, 0, Math.PI * 2);
  }

  function createHeartGeometry(scale) {
    var points = [];
    for (var i = 0; i <= 64; i++) {
      var t = (i / 64) * Math.PI * 2;
      var x = 16 * Math.pow(Math.sin(t), 3);
      var y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      points.push(new THREE.Vector2(x * scale, y * scale));
    }
    return new THREE.LatheGeometry(points, 32, 0, Math.PI * 2);
  }

  var heartScale = 0.045;
  var heartGeo = createRealisticHeartGeometry(heartScale);
  var heartMat = new THREE.MeshPhongMaterial({
    color: 0x6b2020,
    emissive: 0x1a0808,
    specular: 0x442222,
    shininess: 12,
    transparent: true,
    opacity: 1,
  });
  var heart = new THREE.Mesh(heartGeo, heartMat);
  heart.position.set(0, 0, 0);
  heart.rotation.x = Math.PI * 0.5;
  heart.userData = { action: 'scroll', section: 0, label: '开场', id: 'heart', canBeat: true };

  // 心血管：与心脏连接的血管管道（写实配色：动脉偏红，静脉偏蓝紫）
  var vesselMatArtery = new THREE.MeshPhongMaterial({
    color: 0x7b2828,
    emissive: 0x150505,
    specular: 0x332222,
    shininess: 15,
  });
  var vesselMatVein = new THREE.MeshPhongMaterial({
    color: 0x3d3052,
    emissive: 0x0a0812,
    specular: 0x222233,
    shininess: 12,
  });

  var vesselMeshes = [];

  function addVesselTube(parent, radiusTop, radiusBottom, length, posX, posY, posZ, rotX, rotZ, material) {
    var geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 16);
    var mesh = new THREE.Mesh(geo, material);
    mesh.position.set(posX, posY, posZ);
    mesh.rotation.x = rotX;
    mesh.rotation.z = rotZ;
    mesh.userData = { action: 'scroll', section: 0, label: '心脏', id: 'heart', canBeat: true };
    parent.add(mesh);
    vesselMeshes.push(mesh);
    return mesh;
  }

  var heartGroup = new THREE.Group();
  heartGroup.add(heart);
  // 主动脉：从心脏上方发出，向后上方
  addVesselTube(heartGroup, 0.14, 0.22, 0.9, 0, 0.35, -0.5, Math.PI * 0.4, 0, vesselMatArtery);
  // 肺动脉：从心脏左前上
  addVesselTube(heartGroup, 0.1, 0.16, 0.65, -0.28, 0.25, -0.35, Math.PI * 0.35, 0.2, vesselMatArtery);
  // 上腔静脉：从右上方进入心脏
  addVesselTube(heartGroup, 0.08, 0.12, 0.5, 0.22, 0.2, -0.25, Math.PI * 0.5, -0.15, vesselMatVein);
  // 下腔静脉：从下方进入（较粗）
  addVesselTube(heartGroup, 0.12, 0.18, 0.45, 0.08, -0.4, 0.15, -Math.PI * 0.3, 0, vesselMatVein);
  // 肺静脉（左侧一支）
  addVesselTube(heartGroup, 0.06, 0.1, 0.4, -0.2, 0.15, 0.2, -Math.PI * 0.25, 0.1, vesselMatVein);

  scene.add(heartGroup);

  // 小心脏 1、2（更多 3D 物体，可点击跳动）
  var heartSmallGeo = createHeartGeometry(0.022);
  var heartSmall1 = new THREE.Mesh(heartSmallGeo, new THREE.MeshPhongMaterial({
    color: 0xe8b86d,
    emissive: 0x2a2010,
    shininess: 40,
    transparent: true,
    opacity: 0.9,
  }));
  heartSmall1.position.set(2.2, 1.8, 0.3);
  heartSmall1.rotation.x = Math.PI * 0.5;
  heartSmall1.rotation.z = 0.4;
  heartSmall1.userData = { action: 'scroll', section: 1, label: '理念', id: 'heartSmall1', canBeat: true };
  scene.add(heartSmall1);

  var heartSmall2 = new THREE.Mesh(heartSmallGeo.clone(), new THREE.MeshPhongMaterial({
    color: 0x6080c0,
    emissive: 0x102030,
    shininess: 40,
    transparent: true,
    opacity: 0.9,
  }));
  heartSmall2.position.set(-2.4, -1, -0.2);
  heartSmall2.rotation.x = Math.PI * 0.5;
  heartSmall2.rotation.z = -0.3;
  heartSmall2.userData = { action: 'scroll', section: 2, label: 'THE NEXT CHALLENGE', id: 'heartSmall2', canBeat: true };
  scene.add(heartSmall2);

  // 心跳状态：{ mesh, startTime }，支持多个同时跳
  var heartBeats = [];
  var HEARTBEAT_DURATION = 1200;

  function triggerHeartBeat(mesh) {
    if (!mesh.userData || !mesh.userData.canBeat) return;
    heartBeats.push({ mesh: mesh, startTime: performance.now() });
  }

  function updateHeartBeats(now) {
    for (var i = heartBeats.length - 1; i >= 0; i--) {
      var el = heartBeats[i];
      var dt = now - el.startTime;
      if (dt >= HEARTBEAT_DURATION) {
        el.mesh.scale.set(1, 1, 1);
        heartBeats.splice(i, 1);
        continue;
      }
      var t = dt / HEARTBEAT_DURATION;
      var s = 1;
      if (t < 0.12) {
        s = 1 + (0.22 * (t / 0.12));
      } else if (t < 0.25) {
        s = 1.22 - (0.24 * (t - 0.12) / 0.13);
      } else if (t < 0.37) {
        s = 0.98 + (0.17 * (t - 0.25) / 0.12);
      } else if (t < 0.5) {
        s = 1.15 - (0.15 * (t - 0.37) / 0.13);
      }
      el.mesh.scale.set(s, s, s);
    }
  }

  // 辅助几何：悬浮小立方体
  const boxGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const boxMat = new THREE.MeshPhongMaterial({
    color: 0x6080a0,
    transparent: true,
    opacity: 0.7,
  });
  const box = new THREE.Mesh(boxGeo, boxMat);
  box.position.set(2.5, 1.5, -1);
  box.userData = { action: 'scroll', section: 1, label: '理念', id: 'box1' };
  scene.add(box);

  const box2 = new THREE.Mesh(boxGeo, boxMat);
  box2.position.set(-2, -1.2, 0.5);
  box2.userData = { action: 'scroll', section: 2, label: 'THE NEXT CHALLENGE', id: 'box2' };
  scene.add(box2);

  // 传送点：半透明环 + 发光（理念 / CTA）
  const portalGeo = new THREE.RingGeometry(0.4, 0.6, 32);
  const portalMat = new THREE.MeshBasicMaterial({
    color: 0xe8b86d,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
  });
  const portal1 = new THREE.Mesh(portalGeo, portalMat.clone());
  portal1.position.set(3, 0.5, -0.5);
  portal1.rotation.x = -Math.PI * 0.3;
  portal1.userData = { action: 'scroll', section: 1, label: '理念', id: 'portal1' };
  scene.add(portal1);

  const portal2 = new THREE.Mesh(portalGeo, new THREE.MeshBasicMaterial({
    color: 0x6080c0,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
  }));
  portal2.position.set(-2.8, -0.8, 0.2);
  portal2.rotation.x = Math.PI * 0.25;
  portal2.userData = { action: 'scroll', section: 2, label: 'THE NEXT CHALLENGE', id: 'portal2' };
  scene.add(portal2);

  // 更多 3D 物体：球体、圆环
  var sphereGeo = new THREE.SphereGeometry(0.35, 24, 24);
  var sphere = new THREE.Mesh(sphereGeo, new THREE.MeshPhongMaterial({
    color: 0xe8b86d,
    transparent: true,
    opacity: 0.8,
    shininess: 30,
  }));
  sphere.position.set(1.8, -1.2, 0.8);
  sphere.userData = { action: 'scroll', section: 1, label: '理念', id: 'sphere' };
  scene.add(sphere);

  var torusGeo = new THREE.TorusGeometry(0.4, 0.12, 16, 32);
  var torus = new THREE.Mesh(torusGeo, new THREE.MeshPhongMaterial({
    color: 0x6080a0,
    transparent: true,
    opacity: 0.75,
  }));
  torus.position.set(-1.8, 1.4, 0.5);
  torus.rotation.x = Math.PI * 0.4;
  torus.userData = { action: 'scroll', section: 2, label: 'THE NEXT CHALLENGE', id: 'torus' };
  scene.add(torus);

  // 将所有几何体改为线框显示
  scene.traverse(function (obj) {
    if (obj.isMesh && obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach(function (m) {
          if (!m) return;
          m.wireframe = true;
          m.transparent = false;
        });
      } else {
        obj.material.wireframe = true;
        obj.material.transparent = false;
      }
    }
  });

  const interactiveMeshes = [heart].concat(vesselMeshes, [heartSmall1, heartSmall2, box, box2, portal1, portal2, sphere, torus]);
  const decorativeMeshes = [heartSmall1, heartSmall2, box, box2, portal1, portal2, sphere, torus];
  const TASK_IDS = ['heart', 'box1', 'box2'];
  const taskClicked = new Set();
  let hoveredObject = null;

  // 展示方式：0 全景 1 特写 2 俯视 3 简约（仅主心脏）
  let displayMode = 0;
  let currentCameraRadius = 12;
  const cameraRadiusLerp = 0.04;

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();

  // 鼠标控制视角：平滑后的 NDC 与轨道角
  let mouseNdcX = 0;
  let mouseNdcY = 0;
  let smoothOrbitX = 0;
  let smoothOrbitY = 0;
  const orbitLerp = 0.06;
  const orbitSensitivity = 0.85;

  function getMouseNDC(clientX, clientY) {
    mouse.x = (clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(clientY / window.innerHeight) * 2 + 1;
  }

  function updateMouseOrbitTarget(clientX, clientY) {
    mouseNdcX = (clientX / window.innerWidth) * 2 - 1;
    mouseNdcY = -((clientY / window.innerHeight) * 2 - 1);
  }

  function pick() {
    raycaster.setFromCamera(mouse, camera);
    var visibleMeshes = interactiveMeshes.filter(function (m) { return m.visible; });
    var intersects = raycaster.intersectObjects(visibleMeshes);
    return intersects.length > 0 ? intersects[0].object : null;
  }

  function setDisplayMode(mode) {
    displayMode = mode;
    var bar = document.getElementById('displayModeBar');
    if (bar) {
      bar.querySelectorAll('.display-mode-btn').forEach(function (btn) {
        var isActive = parseInt(btn.getAttribute('data-mode'), 10) === mode;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive);
      });
    }
    decorativeMeshes.forEach(function (m) {
      m.visible = mode !== 3;
    });
  }

  function scrollToSection(index) {
    if (sections[index]) sections[index].scrollIntoView({ behavior: 'smooth' });
  }

  function updateTooltip(obj) {
    if (!tooltipEl) return;
    if (obj && obj.userData && obj.userData.label) {
      tooltipEl.textContent = obj.userData.label;
      tooltipEl.classList.add('visible');
    } else {
      tooltipEl.classList.remove('visible');
    }
  }

  function updateTaskProgress() {
    if (!taskProgressEl) return;
    const count = TASK_IDS.filter(function (id) { return taskClicked.has(id); }).length;
    taskProgressEl.textContent = '\u5df2\u63a2\u7d22 ' + count + '/3';
    if (count >= 3) {
      taskProgressEl.classList.add('complete');
      if (tooltipEl) {
        tooltipEl.textContent = '\u4f60\u5df2\u63a2\u7d22\u5b8c\u6240\u6709\u8282\u70b9';
        tooltipEl.classList.add('visible');
        setTimeout(function () { tooltipEl.classList.remove('visible'); }, 3000);
      }
    }
  }

  function hideHeroCtaHint() {
    if (heroCtaHint && !heroCtaHint.classList.contains('hidden')) {
      heroCtaHint.classList.add('hidden');
    }
  }

  function onPointerClick(clientX, clientY) {
    getMouseNDC(clientX, clientY);
    const obj = pick();
    if (!obj || !obj.userData) return;
    hideHeroCtaHint();
    if (obj.userData.canBeat) {
      var meshToBeat = (obj === heart || vesselMeshes.indexOf(obj) >= 0) ? heart : obj;
      triggerHeartBeat(meshToBeat);
    }
    if (obj.userData.action === 'scroll' && typeof obj.userData.section === 'number') {
      scrollToSection(obj.userData.section);
    }
    if (obj.userData.id && TASK_IDS.indexOf(obj.userData.id) !== -1) {
      taskClicked.add(obj.userData.id);
      updateTaskProgress();
    }
  }

  function onPointerMove(clientX, clientY) {
    getMouseNDC(clientX, clientY);
    const obj = pick();
    if (obj !== hoveredObject) {
      hoveredObject = obj;
      document.body.style.cursor = obj ? 'pointer' : '';
      updateTooltip(obj);
    }
  }

  // 视差 + 鼠标轨道视角：根据滚动与鼠标更新相机与物体角度
  let scrollProgress = 0;
  const totalHeight = document.documentElement.scrollHeight - window.innerHeight;

  function updateScrollProgress() {
    if (totalHeight <= 0) scrollProgress = 0;
    else scrollProgress = window.scrollY / totalHeight;
  }

  function updateThreeFromScroll() {
    updateScrollProgress();
    const t = scrollProgress;

    // 根据展示方式决定目标相机距离与视角
    var targetRadius = 12;
    var phiOffset = 0;
    var thetaOffset = 0;
    if (displayMode === 1) {
      targetRadius = 5.5;
    } else if (displayMode === 2) {
      targetRadius = 10;
      phiOffset = Math.PI * 0.38;
      thetaOffset = 0;
    } else if (displayMode === 3) {
      targetRadius = 7;
    }
    currentCameraRadius += (targetRadius - currentCameraRadius) * cameraRadiusLerp;

    // 平滑跟随鼠标的轨道角（俯视时减弱鼠标影响）
    smoothOrbitX += (mouseNdcX - smoothOrbitX) * orbitLerp;
    smoothOrbitY += (mouseNdcY - smoothOrbitY) * orbitLerp;
    var theta = (t * Math.PI * 0.5) + smoothOrbitX * orbitSensitivity + thetaOffset;
    var phi = (1 - t) * 0.12 + smoothOrbitY * 0.45 + phiOffset;
    if (displayMode === 2) {
      phi = Math.PI * 0.38 + smoothOrbitY * 0.15;
      theta = smoothOrbitX * 0.6;
    }

    // 球坐标转笛卡尔：相机绕 (0,0,0) 轨道旋转
    var cosPhi = Math.cos(phi);
    camera.position.x = currentCameraRadius * Math.sin(theta) * cosPhi;
    camera.position.y = currentCameraRadius * Math.sin(phi);
    camera.position.z = currentCameraRadius * Math.cos(theta) * cosPhi;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    // 模型多轴旋转；心跳由 updateHeartBeats 驱动；心脏+血管组整体旋转
    const time = performance.now() * 0.001;
    updateHeartBeats(performance.now());
    heartGroup.rotation.x = t * 0.2 + Math.sin(time * 0.4) * 0.06;
    heartGroup.rotation.y += 0.003;
    heartGroup.rotation.z = Math.cos(time * 0.25) * 0.04;
    heartSmall1.rotation.y += 0.005;
    heartSmall1.rotation.z = 0.4 + Math.sin(time * 0.5) * 0.08;
    heartSmall2.rotation.y -= 0.004;
    heartSmall2.rotation.z = -0.3 + Math.cos(time * 0.4) * 0.06;
    box.rotation.y += 0.008;
    box.rotation.x = Math.sin(time * 0.5) * 0.1;
    box.rotation.z = time * 0.02;
    box2.rotation.x += 0.006;
    box2.rotation.y = Math.cos(time * 0.35) * 0.12;
    box2.rotation.z += 0.003;
    portal1.rotation.z += 0.006;
    portal1.rotation.y = Math.sin(time * 0.3) * 0.15;
    portal2.rotation.z -= 0.005;
    portal2.rotation.x = Math.cos(time * 0.2) * 0.1;
    sphere.rotation.y += 0.007;
    sphere.rotation.x = Math.sin(time * 0.35) * 0.1;
    torus.rotation.y += 0.006;
    torus.rotation.z = time * 0.03;
    vascularLines.rotation.y += 0.0008;
    vascularLines.rotation.x = Math.sin(time * 0.15) * 0.02;
    vascularLines2.rotation.y -= 0.0005;
    vascularLines2.rotation.z = Math.cos(time * 0.12) * 0.015;
  }

  function animate(now) {
    requestAnimationFrame(animate);
    updateThreeFromScroll();
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  canvas.addEventListener('click', function (e) {
    onPointerClick(e.clientX, e.clientY);
  });

  canvas.addEventListener('mousemove', function (e) {
    updateMouseOrbitTarget(e.clientX, e.clientY);
    onPointerMove(e.clientX, e.clientY);
  });

  canvas.addEventListener('touchend', function (e) {
    if (e.changedTouches && e.changedTouches[0]) {
      var t = e.changedTouches[0];
      onPointerClick(t.clientX, t.clientY);
    }
  }, { passive: true });

  canvas.addEventListener('mouseleave', function () {
    hoveredObject = null;
    document.body.style.cursor = '';
    updateTooltip(null);
    mouseNdcX = 0;
    mouseNdcY = 0;
  });

  document.getElementById('displayModeBar').addEventListener('click', function (e) {
    var btn = e.target.closest('.display-mode-btn');
    if (!btn) return;
    var mode = parseInt(btn.getAttribute('data-mode'), 10);
    setDisplayMode(mode);
  });

  animate();
})();
