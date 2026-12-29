/**
 * Core game class managing canvas sizing, initialization, update/render loop,
 * and input integration.
 */
class Game {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} [options]
   * @param {number} [options.width=960]
   * @param {number} [options.height=540]
   */
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");

    this.width = options.width ?? 960;
    this.height = options.height ?? 540;
    this.dpr = 1;

    this.running = false;
    this.rafId = null;
    this.lastTime = 0;
    this.maxDelta = 0.05; // Clamp dt to 50ms to prevent huge jumps

    this.fps = 0;
    this._fpsTimer = 0;
    this._fpsFrames = 0;

    this.input = new InputHandler(this.canvas);
    this.state = null;

    this._onResize = this.resize.bind(this);
    this._loop = this.loop.bind(this);
  }

  /**
   * Initialize canvas dimensions and default game state.
   */
  init() {
    this.resize();
    window.addEventListener("resize", this._onResize);

    // Sample state so you can immediately verify rendering and input
    this.state = {
      player: {
        x: this.width / 2,
        y: this.height / 2,
        radius: 18,
        speed: 280,
      },
      clicks: 0,
    };
  }

  /**
   * Configure logical canvas dimensions with devicePixelRatio scaling.
   */
  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;

    // Store logical size for InputHandler coordinate mapping
    this.canvas.logicalWidth = this.width;
    this.canvas.logicalHeight = this.height;

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  /**
   * Start the main animation loop.
   */
  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._loop);
  }

  /**
   * Stop the main animation loop.
   */
  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    window.removeEventListener("resize", this._onResize);
    this.input.destroy();
  }

  /**
   * Main requestAnimationFrame callback.
   * @param {number} timestamp
   */
  loop(timestamp) {
    if (!this.running) return;

    const rawDt = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), this.maxDelta);

    this._updateFps(rawDt);
    this.update(dt);
    this.render(this.ctx);
    this.input.endFrame();

    this.rafId = requestAnimationFrame(this._loop);
  }

  _updateFps(rawDt) {
    this._fpsTimer += rawDt;
    this._fpsFrames += 1;
    if (this._fpsTimer >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsTimer);
      this._fpsTimer = 0;
      this._fpsFrames = 0;
    }
  }

  /**
   * Update game logic using delta time in seconds.
   * @param {number} dt
   */
  update(dt) {
    const p = this.state.player;
    let dx = 0;
    let dy = 0;

    if (this.input.isKeyDown("ArrowLeft") || this.input.isKeyDown("KeyA")) dx -= 1;
    if (this.input.isKeyDown("ArrowRight") || this.input.isKeyDown("KeyD")) dx += 1;
    if (this.input.isKeyDown("ArrowUp") || this.input.isKeyDown("KeyW")) dy -= 1;
    if (this.input.isKeyDown("ArrowDown") || this.input.isKeyDown("KeyS")) dy += 1;

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    p.x = Math.max(p.radius, Math.min(this.width - p.radius, p.x + dx * p.speed * dt));
    p.y = Math.max(p.radius, Math.min(this.height - p.radius, p.y + dy * p.speed * dt));

    if (this.input.isMousePressed(0)) {
      this.state.clicks += 1;
    }
  }

  /**
   * Render the current frame to the 2D context.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    // Clear background
    ctx.fillStyle = "#181c24";
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle reference grid
    ctx.strokeStyle = "#232836";
    ctx.lineWidth = 1;
    const gridSize = 40;
    ctx.beginPath();
    for (let x = gridSize; x < this.width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = gridSize; y < this.height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.stroke();

    // Draw player marker
    const p = this.state.player;
    ctx.fillStyle = "#4f8cff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b8d0ff";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw mouse indicator
    if (this.input.mouse.inside) {
      const { x, y } = this.input.mouse;
      ctx.strokeStyle = this.input.isMouseDown(0) ? "#ff6b6b" : "#6ee7b7";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Minimal debug HUD
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "13px monospace";
    const activeKeys = Array.from(this.input.keysDown).join(", ") || "none";
    const mx = Math.round(this.input.mouse.x);
    const my = Math.round(this.input.mouse.y);

    ctx.fillText(`Canvas: ${this.width}x${this.height} (DPR ${this.dpr})  FPS: ${this.fps}`, 14, 24);
    ctx.fillText(`Mouse: (${mx}, ${my})  Clicks: ${this.state.clicks}`, 14, 44);
    ctx.fillText(`Keys: ${activeKeys}`, 14, 64);
    ctx.fillStyle = "#64748b";
    ctx.fillText("Move: WASD / Arrow Keys  |  Click on canvas to test mouse", 14, this.height - 16);
  }
}
