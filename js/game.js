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
    this.kiln = null;

    this._onResize = this.resize.bind(this);
    this._loop = this.loop.bind(this);
  }

  /**
   * Initialize canvas dimensions and the pottery kiln chamber scene.
   */
  init() {
    this.resize();
    window.addEventListener("resize", this._onResize);
    this.kiln = new KilnScene(this.width, this.height);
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
    if (this.kiln) {
      this.kiln.update(dt, this.input);
    }
  }

  /**
   * Render the current frame to the 2D context.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (this.kiln) {
      this.kiln.render(ctx, this.input);
    }

    ctx.fillStyle = "rgba(203, 213, 225, 0.55)";
    ctx.font = "12px monospace";
    ctx.fillText(`FPS: ${this.fps}`, this.width - 74, 26);
  }
}
