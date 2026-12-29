/**
 * Core game class managing canvas sizing, initialization, update/render loop,
 * input integration, and the live control/telemetry panel.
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
    this.pot = null;

    // Telemetry / racing state
    this.balance = 0.5; // 0 = full Left (Motor A), 1 = full Right (Motor B)
    this.supplyVoltage = 24.0;
    this.voltageA = 9.4;
    this.voltageB = 9.4;
    this.voltageLoss = 5.2;
    this.raceProgress = 0; // 0..1
    this.raceElapsed = 0;

    this.ui = {};
    this._onResize = this.resize.bind(this);
    this._loop = this.loop.bind(this);
  }

  /**
   * Initialize canvas dimensions, kiln scene, and DOM telemetry controls.
   */
  init() {
    this.resize();
    window.addEventListener("resize", this._onResize);
    this.kiln = new KilnScene(this.width, this.height);
    this.pot = new PotentiometerAssembly(this.width / 2, 316, 108);
    this._bindUI();
  }

  _bindUI() {
    const $ = (id) => document.getElementById(id);
    this.ui = {
      hazardBadge: $("hazard-badge"),
      hazardFill: $("hazard-fill"),
      tempReadout: $("temp-readout"),
      potResistance: $("pot-resistance"),
      potThrottle: $("pot-throttle"),
      potThrottleVal: $("pot-throttle-val"),
      potBalance: $("pot-balance"),
      potBalanceVal: $("pot-balance-val"),
      stokeBtn: $("stoke-btn"),
      motorAVal: $("motor-a-val"),
      motorAFill: $("motor-a-fill"),
      motorBVal: $("motor-b-val"),
      motorBFill: $("motor-b-fill"),
      voltSegA: $("volt-seg-a"),
      voltSegB: $("volt-seg-b"),
      voltSegLoss: $("volt-seg-loss"),
      voltAVal: $("volt-a-val"),
      voltBVal: $("volt-b-val"),
      voltLossVal: $("volt-loss-val"),
      raceStage: $("race-stage"),
      raceFill: $("race-fill"),
      racePct: $("race-pct"),
      raceTime: $("race-time"),
    };

    if (this.ui.potThrottle) {
      this.ui.potThrottle.addEventListener("input", (e) => {
        if (this.kiln) {
          this.kiln.targetHeat = Number(e.target.value) / 100;
        }
      });
    }

    if (this.ui.potBalance) {
      this.ui.potBalance.addEventListener("input", (e) => {
        this.balance = Number(e.target.value) / 100;
      });
    }

    if (this.ui.stokeBtn) {
      this.ui.stokeBtn.addEventListener("click", () => {
        if (this.kiln) this.kiln.stoke();
      });
    }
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

    this.canvas.logicalWidth = this.width;
    this.canvas.logicalHeight = this.height;

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._loop);
  }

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

  update(dt) {
    if (this.kiln) {
      this.kiln.update(dt, this.input);

      // Left / Right keys nudge motor balance
      if (this.input.isKeyDown("ArrowLeft") || this.input.isKeyDown("KeyA")) {
        this.balance = Math.max(0, this.balance - 0.55 * dt);
      }
      if (this.input.isKeyDown("ArrowRight") || this.input.isKeyDown("KeyD")) {
        this.balance = Math.min(1, this.balance + 0.55 * dt);
      }

      // Direct drag on the central glaze potentiometer wiper
      if (this.pot) {
        this.balance = this.pot.update(dt, this.input, this.balance);
      }

      // Advance racing progress based on balanced motor output
      const throttle = Math.min(1, this.kiln.heat + this.kiln.stokeBoost * 0.5);
      const efficiency = 1 - Math.abs(this.balance - 0.5) * 0.6;
      const speed = throttle * efficiency * 0.045;
      this.raceProgress = (this.raceProgress + speed * dt) % 1;
      this.raceElapsed += dt;

      this._updateUI();
    }
  }

  _updateUI() {
    if (!this.ui.tempReadout || !this.kiln) return;

    const throttlePct = Math.round(this.kiln.targetHeat * 100);
    const activeHeat = Math.min(1.15, this.kiln.heat + this.kiln.stokeBoost);
    const tempC = this.kiln.getTemperatureC();

    // Sync potentiometer sliders & labels
    if (document.activeElement !== this.ui.potThrottle) {
      this.ui.potThrottle.value = String(throttlePct);
    }
    if (document.activeElement !== this.ui.potBalance) {
      this.ui.potBalance.value = String(Math.round(this.balance * 100));
    }

    this.ui.potThrottleVal.textContent = `${throttlePct}%`;
    this.ui.potResistance.textContent = `${(this.kiln.targetHeat * 10).toFixed(1)} kΩ`;

    const leftShare = Math.round((1 - this.balance) * 100);
    const rightShare = 100 - leftShare;
    this.ui.potBalanceVal.textContent = `${leftShare} / ${rightShare}`;

    // Twin motor power levels
    const motorA = Math.min(100, Math.round(activeHeat * (1.25 - this.balance * 0.5) * 85));
    const motorB = Math.min(100, Math.round(activeHeat * (0.75 + this.balance * 0.5) * 85));
    this.ui.motorAVal.textContent = `${motorA}%`;
    this.ui.motorBVal.textContent = `${motorB}%`;
    this.ui.motorAFill.style.width = `${motorA}%`;
    this.ui.motorBFill.style.width = `${motorB}%`;

    // Voltage distribution across 24.0 V supply
    const totalMotorShare = Math.min(0.92, 0.48 + activeHeat * 0.34);
    const vA = this.supplyVoltage * totalMotorShare * (1 - this.balance * 0.65);
    const vB = this.supplyVoltage * totalMotorShare * (0.35 + this.balance * 0.65);
    const norm = vA + vB;
    const busA = norm > 0 ? (vA / norm) * (this.supplyVoltage * totalMotorShare) : 0;
    const busB = norm > 0 ? (vB / norm) * (this.supplyVoltage * totalMotorShare) : 0;
    const busLoss = Math.max(0, this.supplyVoltage - busA - busB);

    this.voltageA = busA;
    this.voltageB = busB;
    this.voltageLoss = busLoss;

    this.ui.voltAVal.textContent = `${busA.toFixed(1)}V`;
    this.ui.voltBVal.textContent = `${busB.toFixed(1)}V`;
    this.ui.voltLossVal.textContent = `${busLoss.toFixed(1)}V`;
    this.ui.voltSegA.style.width = `${(busA / this.supplyVoltage) * 100}%`;
    this.ui.voltSegB.style.width = `${(busB / this.supplyVoltage) * 100}%`;
    this.ui.voltSegLoss.style.width = `${(busLoss / this.supplyVoltage) * 100}%`;

    // Thermal hazard status
    this.ui.tempReadout.textContent = `${tempC}°C`;
    const hazardPct = Math.min(100, Math.max(0, Math.round(((tempC - 300) / 1100) * 100)));
    this.ui.hazardFill.style.width = `${hazardPct}%`;

    if (tempC >= 1220) {
      this.ui.hazardBadge.textContent = "CRITICAL";
      this.ui.hazardBadge.className = "badge badge-critical";
    } else if (tempC >= 1040) {
      this.ui.hazardBadge.textContent = "CAUTION";
      this.ui.hazardBadge.className = "badge badge-caution";
    } else {
      this.ui.hazardBadge.textContent = "NORMAL";
      this.ui.hazardBadge.className = "badge badge-normal";
    }

    // Racing progress
    const pct = Math.round(this.raceProgress * 100);
    const stage = Math.min(3, Math.floor(this.raceProgress * 3) + 1);
    const mins = String(Math.floor(this.raceElapsed / 60)).padStart(2, "0");
    const secs = (this.raceElapsed % 60).toFixed(1).padStart(4, "0");

    this.ui.raceStage.textContent = `STAGE ${stage}/3`;
    this.ui.raceFill.style.width = `${pct}%`;
    this.ui.racePct.textContent = `${pct}%`;
    this.ui.raceTime.textContent = `${mins}:${secs}`;
  }

  render(ctx) {
    if (this.kiln) {
      this.kiln.render(ctx, this.input);
    }

    if (this.pot && this.kiln) {
      this.pot.render(ctx, {
        balance: this.balance,
        heat: this.kiln.heat + this.kiln.stokeBoost,
        voltageA: this.voltageA,
        voltageB: this.voltageB,
        supplyVoltage: this.supplyVoltage,
      });
    }

    ctx.fillStyle = "rgba(203, 213, 225, 0.55)";
    ctx.font = "12px monospace";
    ctx.fillText(`FPS: ${this.fps}`, this.width - 74, 26);
  }
}
