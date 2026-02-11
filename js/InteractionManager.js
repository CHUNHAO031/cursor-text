// 在Cursor中生成：js/InteractionManager.js
// 鼠标交互管理器（仅鼠标，无触摸/手势）

class InteractionManager {
  /**
   * @param {HTMLCanvasElement} canvasElement - 用于渲染的画布
   * @param {Object} renderer - 渲染器/场景封装，需至少包含 camera，最好包含 scene
   */
  constructor(canvasElement, renderer) {
    this.canvas = canvasElement;
    this.renderer = renderer;

    // 基础 Three 对象
    this.mouse = new THREE.Vector2();
    this.prevMouse = new THREE.Vector2();
    this.mouseDelta = new THREE.Vector2();
    this.mouseWorld = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();

    // 交互状态
    this.state = {
      isDragging: false,
      isDrawing: false,
      isErasing: false,
      mouseDown: false,
      mousePosition: new THREE.Vector2(),
      mouseVelocity: new THREE.Vector2(),
      lastMouseTime: 0,
      interactionStrength: 0,
      currentTool: "nebula",
      currentMode: "draw",
      brushSize: 20,
      brushIntensity: 5,
      brushColor: new THREE.Color(0x8a2be2),
    };

    // 交互历史（用于撤销/重做）
    this.history = [];
    this.historyIndex = -1;

    // 性能跟踪
    this.interactionFrame = 0;
    this.interactionBuffer = new Array(60).fill(0);

    // 事件系统
    this.listeners = {};

    this.init();
  }

  init() {
    this.setupEventListeners();
    this.createInteractionPlane();
    // console.log("交互管理器初始化完成");
  }

  setupEventListeners() {
    // 鼠标移动
    this.canvas.addEventListener("mousemove", (e) => this.onMouseMove(e));

    // 鼠标按下/释放
    this.canvas.addEventListener("mousedown", (e) => this.onMouseDown(e));
    this.canvas.addEventListener("mouseup", (e) => this.onMouseUp(e));
    this.canvas.addEventListener("mouseleave", (e) => this.onMouseLeave(e));

    // 鼠标滚轮
    this.canvas.addEventListener(
      "wheel",
      (e) => this.onMouseWheel(e),
      { passive: false }
    );

    // 右键菜单
    this.canvas.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      this.onRightClick(e);
    });

    // 键盘快捷键
    document.addEventListener("keydown", (e) => this.onKeyDown(e));
    document.addEventListener("keyup", (e) => this.onKeyUp(e));
  }

  createInteractionPlane() {
    // 创建一个不可见的平面用于鼠标交互检测
    this.interactionPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1000, 1000, 1, 1),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.interactionPlane.rotation.x = -Math.PI / 2;
    this.interactionPlane.position.y = -50;

    // 若渲染器中包含 scene，则自动加入
    if (this.renderer && this.renderer.scene) {
      this.renderer.scene.add(this.interactionPlane);
    }
  }

  // ---------- 鼠标 / 触摸事件 ----------

  onMouseMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    const currentTime = Date.now();
    if (this.state.lastMouseTime > 0) {
      const deltaTime = currentTime - this.state.lastMouseTime;
      this.mouseDelta.set(
        this.mouse.x - this.prevMouse.x,
        this.mouse.y - this.prevMouse.y
      );
      if (deltaTime > 0) {
        this.state.mouseVelocity
          .copy(this.mouseDelta)
          .divideScalar(deltaTime);
      }
    }

    this.prevMouse.copy(this.mouse);
    this.state.lastMouseTime = currentTime;

    // 更新交互强度
    this.updateInteractionStrength();

    // 拖拽 / 绘制
    if (this.state.mouseDown) {
      if (this.state.isDrawing) {
        this.emit("draw", this.getMouseWorldPosition());
      } else if (this.state.isDragging) {
        this.emit("drag", this.mouseDelta.clone());
      }
    }

    // 悬停
    this.emit("hover", this.getMouseWorldPosition());

    this.state.mousePosition.copy(this.mouse);
  }

  onMouseDown(event) {
    this.state.mouseDown = true;

    if (event.button === 0) {
      if (this.state.currentMode === "draw") {
        this.state.isDrawing = true;
        this.startDrawing(this.getMouseWorldPosition());
      } else if (this.state.currentMode === "physics") {
        this.state.isDragging = true;
        this.startDragging(this.getMouseWorldPosition());
      }
    } else if (event.button === 2) {
      this.state.isErasing = true;
      this.startErasing(this.getMouseWorldPosition());
    }

    if (event.button === 2) {
      event.preventDefault();
    }
  }

  onMouseUp(event) {
    this.state.mouseDown = false;

    if (event.button === 0) {
      this.state.isDrawing = false;
      this.state.isDragging = false;
      this.endDrawing();
    } else if (event.button === 2) {
      this.state.isErasing = false;
      this.endErasing();
    }
  }

  onMouseLeave() {
    this.state.mouseDown = false;
    this.state.isDrawing = false;
    this.state.isDragging = false;
    this.state.isErasing = false;

    if (typeof gsap !== "undefined") {
      gsap.to(this.state, {
        interactionStrength: 0,
        duration: 0.5,
        ease: "power2.out",
      });
    } else {
      this.state.interactionStrength = 0;
    }
  }

  onMouseWheel(event) {
    event.preventDefault();

    const delta = Math.sign(event.deltaY);
    const zoomAmount = delta * 0.1;

    this.emit("zoom", {
      delta,
      amount: zoomAmount,
      mousePosition: this.mouse.clone(),
    });

    // Ctrl+滚轮 调整画笔大小
    if (event.ctrlKey) {
      const newSize = Math.max(
        1,
        Math.min(100, this.state.brushSize - delta * 2)
      );
      this.setBrushSize(newSize);
    }
  }

  onRightClick(event) {
    this.emit("contextmenu", {
      position: { x: event.clientX, y: event.clientY },
      mousePosition: this.mouse.clone(),
    });
  }

  onKeyDown(event) {
    switch (event.key.toLowerCase()) {
      case " ":
        event.preventDefault();
        this.emit("reset");
        break;
      case "c":
        // 这里我保留 Ctrl+C 清空的逻辑，若你想单独按 C 清空，可去掉 ctrlKey 判断
        if (event.ctrlKey) {
          event.preventDefault();
          this.emit("clear");
        }
        break;
      case "z":
        if (event.ctrlKey) {
          event.preventDefault();
          if (event.shiftKey) {
            this.redo();
          } else {
            this.undo();
          }
        }
        break;
      case "1":
      case "2":
      case "3":
      case "4": {
        const modeIndex = parseInt(event.key, 10) - 1;
        const modes = ["draw", "physics", "sculpt", "erase"];
        this.setMode(modes[modeIndex]);
        break;
      }
      default:
        break;
    }
  }

  onKeyUp(_event) {
    // 预留：按键释放逻辑
  }

  // ---------- 空间与强度 ----------

  getMouseWorldPosition() {
    if (!this.renderer || !this.renderer.camera) {
      // 没有相机时退化为简单映射
      return new THREE.Vector3(this.mouse.x * 50, 0, this.mouse.y * 50);
    }

    this.raycaster.setFromCamera(this.mouse, this.renderer.camera);
    const target = this.interactionPlane || null;
    if (!target) {
      return new THREE.Vector3(this.mouse.x * 50, 0, this.mouse.y * 50);
    }

    const intersects = this.raycaster.intersectObject(target);
    if (intersects.length > 0) {
      this.mouseWorld.copy(intersects[0].point);
      return this.mouseWorld.clone();
    }

    return new THREE.Vector3(this.mouse.x * 50, 0, this.mouse.y * 50);
  }

  updateInteractionStrength() {
    const speed = this.state.mouseVelocity.length();
    const targetStrength = Math.min(1, speed * 100);
    this.state.interactionStrength +=
      (targetStrength - this.state.interactionStrength) * 0.1;

    this.interactionBuffer[this.interactionFrame % 60] =
      this.state.interactionStrength;
    this.interactionFrame++;
  }

  // ---------- 绘制 / 拖拽 / 擦除 ----------

  startDrawing(position) {
    this.saveState("start-drawing");
    this.emit("drawStart", {
      position,
      tool: this.state.currentTool,
      brushSize: this.state.brushSize,
      brushColor: this.state.brushColor,
      intensity: this.state.brushIntensity,
    });
  }

  endDrawing() {
    this.emit("drawEnd");
    this.saveState("end-drawing");
  }

  startDragging(position) {
    this.emit("dragStart", {
      position,
      brushSize: this.state.brushSize,
      intensity: this.state.brushIntensity,
    });
  }

  startErasing(position) {
    this.emit("eraseStart", {
      position,
      brushSize: this.state.brushSize * 1.5,
      intensity: this.state.brushIntensity * 1.2,
    });
  }

  endErasing() {
    this.emit("eraseEnd");
  }

  // ---------- 状态与工具 ----------

  setMode(mode) {
    this.state.currentMode = mode;
    this.emit("modeChange", mode);
    this.saveState(`mode-change-${mode}`);
  }

  setTool(tool) {
    this.state.currentTool = tool;
    this.emit("toolChange", tool);
  }

  setBrushSize(size) {
    this.state.brushSize = size;
    this.emit("brushSizeChange", size);
  }

  setBrushIntensity(intensity) {
    this.state.brushIntensity = intensity;
    this.emit("brushIntensityChange", intensity);
  }

  setBrushColor(color) {
    this.state.brushColor = new THREE.Color(color);
    this.emit("brushColorChange", color);
  }

  // ---------- 历史记录 ----------

  saveState(description) {
    const state = {
      description,
      timestamp: Date.now(),
      mousePosition: this.state.mousePosition.clone(),
      tool: this.state.currentTool,
      mode: this.state.currentMode,
      brushSize: this.state.brushSize,
      brushColor: this.state.brushColor.getHex(),
    };

    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }

    this.history.push(state);
    this.historyIndex = this.history.length - 1;

    if (this.history.length > 50) {
      this.history.shift();
      this.historyIndex--;
    }
  }

  undo() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      const state = this.history[this.historyIndex];
      this.loadState(state);
      this.emit("undo", state);
    }
  }

  redo() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      const state = this.history[this.historyIndex];
      this.loadState(state);
      this.emit("redo", state);
    }
  }

  loadState(state) {
    this.state.currentTool = state.tool;
    this.state.currentMode = state.mode;
    this.state.brushSize = state.brushSize;
    this.state.brushColor = new THREE.Color(state.brushColor);
    this.emit("stateLoaded", state);
  }

  // ---------- 简单事件系统 ----------

  on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach((callback) => callback(data));
    }
  }

  // ---------- 每帧更新 ----------

  update() {
    if (this.state.isDrawing && this.state.mouseDown) {
      const position = this.getMouseWorldPosition();
      this.emit("drawUpdate", {
        position,
        velocity: this.state.mouseVelocity.clone(),
        strength: this.state.interactionStrength,
      });
    }

    if (this.state.isErasing && this.state.mouseDown) {
      const position = this.getMouseWorldPosition();
      this.emit("eraseUpdate", {
        position,
        strength: this.state.interactionStrength,
      });
    }
  }

  getInteractionData() {
    return {
      mousePosition: this.state.mousePosition.clone(),
      mouseWorld: this.getMouseWorldPosition(),
      mouseVelocity: this.state.mouseVelocity.clone(),
      isDrawing: this.state.isDrawing,
      isDragging: this.state.isDragging,
      isErasing: this.state.isErasing,
      interactionStrength: this.state.interactionStrength,
      brushSize: this.state.brushSize,
      brushIntensity: this.state.brushIntensity,
      brushColor: this.state.brushColor,
    };
  }
}

