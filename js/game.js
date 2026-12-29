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
    this.sound = new SoundEngine();
    this.divider = new VoltageDivider({ supplyVoltage: 24.0, totalResistance: 10.0 });
    this.motorA = new RacingMotor("Motor A", "#3b82f6", 24.0);
    this.motorB = new RacingMotor("Motor B", "#22d3ee", 24.0);
    this.vehicle = new TwinMotorVehicle();
    this.raceTrack = null;
    this.kiln = null;
    this.pot = null;

    // Telemetry / racing state
    this.balance = 0.5; // 0 = full Left (Motor A), 1 = full Right (Motor B)
    this.supplyVoltage = 24.0;
    this.voltageA = 9.4;
    this.voltageB = 9.4;
    this.voltageLoss = 5.2;
    this.syncScore = 1.0;   // 0..1 (1 = perfectly synchronized)
    this.syncStatus = "SYNCED";
    this.raceProgress = 0; // 0..1
    this.raceElapsed = 0;
    this.raceDuration = 120.0; // 2:00 countdown
    this.totalDistance = 0;    // meters travelled

    // Calibration challenges (target balance 0..1 = left/right voltage split)
    this.challenges = [
      { name: "Balanced Run", target: 0.50 },
      { name: "Left Bias Trim", target: 0.30 },
      { name: "Right Bias Trim", target: 0.72 },
      { name: "Precision Drift", target: 0.40 },
      { name: "High Torque R", target: 0.80 },
    ];
    this.challengeIdx = 0;
    this.calProgress = 0; // 0..1 hold progress
    this.calCompleted = 0;
    this.calLocked = false;

    // 4-step interactive beginner tutorial
    this.tutorialStep = 0; // 0: slide, 1: divide, 2: sync, 3: finish lap, 4: done
    this.tutorialHold = 0;

    // Level 1 victory / failure state
    this.level1Won = false;
    this.gameFailed = false;
    this.failReason = "";
    this.prevSpotLit = false;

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
    this.raceTrack = new MotorRaceTrack(this.width, 456);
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
      syncBadge: $("sync-badge"),
      syncVal: $("sync-val"),
      syncFill: $("sync-fill"),
      voltSegA: $("volt-seg-a"),
      voltSegB: $("volt-seg-b"),
      voltSegLoss: $("volt-seg-loss"),
      voltAVal: $("volt-a-val"),
      voltBVal: $("volt-b-val"),
      voltLossVal: $("volt-loss-val"),
      raceStage: $("race-stage"),
      raceFill: $("race-fill"),
      racePct: $("race-pct"),
      raceDistance: $("race-distance"),
      raceCheckpoints: $("race-checkpoints"),
      raceTime: $("race-time"),
      calBadge: $("cal-badge"),
      calName: $("cal-name"),
      calScore: $("cal-score"),
      calTarget: $("cal-target"),
      calPct: $("cal-pct"),
      calFill: $("cal-fill"),
      modeBtn: $("mode-btn"),
    };

    if (this.ui.modeBtn) {
      this.ui.modeBtn.addEventListener("click", () => {
        if (!this.kiln) return;
        this.kiln.beginnerMode = !this.kiln.beginnerMode;
        const isBeg = this.kiln.beginnerMode;
        this.ui.modeBtn.textContent = isBeg ? "BEGINNER" : "ADVANCED";
        this.ui.modeBtn.className = isBeg ? "badge badge-normal" : "badge badge-caution";
        // Reset crack hit state immediately when switching to beginner mode
        if (isBeg && this.vehicle) this.vehicle.onCrack = false;
      });
    }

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
        if (this.pot) this.pot.targetBalance = this.balance;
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
      if (this.input.isMousePressed(0) || this.input.keysPressed.size > 0) {
        this.sound.unlock();
      }

      if (this.input.isKeyPressed("KeyR")) {
        this.resetRace();
        return;
      }

      if (this.level1Won || this.gameFailed) {
        if (this.input.isMousePressed(0)) {
          this.resetRace();
        }
        this._updateUI();
        return;
      }

      this.kiln.update(dt, this.input);

      // Smooth keyboard & mouse sliding on the central glaze potentiometer wiper
      if (this.pot) {
        this.balance = this.pot.update(dt, this.input, this.balance);
      }

      // Compute voltage division and drive both independent racing motors
      const activeHeat = Math.min(1.15, this.kiln.heat + this.kiln.stokeBoost);
      const v = this.divider.compute(this.balance, activeHeat);
      this.voltageA = v.voltageA;
      this.voltageB = v.voltageB;
      this.voltageLoss = v.lossVoltage;

      this.motorA.update(dt, v.voltageA);
      this.motorB.update(dt, v.voltageB);

      // Thermal crack collision check against the vehicle's current track position
      const vPos = this.raceTrack ? this.raceTrack.getVehicleWorldPos(this.vehicle) : null;
      this.vehicle.onCrack = vPos ? this.kiln.isPointNearCrack(vPos.x, vPos.y, 18) : false;
      if (this.vehicle.onCrack) {
        // Reduce motor efficiency slightly while crossing a dangerous crack
        this.motorA.speed *= Math.max(0.5, 1 - dt * 0.9);
        this.motorB.speed *= Math.max(0.5, 1 - dt * 0.9);
        this.sound.playCrackHit();
      }

      this.vehicle.update(dt, this.motorA, this.motorB);

      // Synchronization logic: balance voltage/speed between both motors
      const speedDiff = Math.abs(this.motorA.speed - this.motorB.speed);
      const targetSync = Math.max(0, Math.min(1, 1 - speedDiff * 1.8));
      this.syncScore += (targetSync - this.syncScore) * Math.min(1, dt * 6);

      if (this.syncScore >= 0.82) {
        this.syncStatus = "SYNCED";
      } else if (this.syncScore >= 0.52) {
        this.syncStatus = "DRIFTING";
      } else {
        this.syncStatus = "DESYNC";
      }

      // Lead motor drives overall racing progress & distance travelled
      this.raceProgress = Math.max(this.motorA.progress, this.motorB.progress);
      this.totalDistance += this.vehicle.speed * 18 * dt;
      this.raceElapsed = Math.min(this.raceDuration, this.raceElapsed + dt);

      // Update active calibration challenge (tighter tolerance in ADVANCED mode)
      const isAdv = !this.kiln.beginnerMode;
      const current = this.challenges[this.challengeIdx];
      const err = Math.abs(this.balance - current.target);
      const tolerance = isAdv ? 0.04 : 0.06;
      this.calLocked = err <= tolerance;
      if (this.calLocked) {
        this.calProgress = Math.min(1, this.calProgress + dt * (isAdv ? 0.5 : 0.65));
        if (this.calProgress >= 1) {
          this.calCompleted += 1;
          this.calProgress = 0;
          this.challengeIdx = (this.challengeIdx + 1) % this.challenges.length;
        }
      } else {
        this.calProgress = Math.max(0, this.calProgress - dt * 0.45);
      }

      // Update interactive beginner tutorial progression
      if (this.tutorialStep === 0) {
        if (Math.abs(this.balance - 0.5) >= 0.18) {
          this.tutorialStep = 1;
        }
      } else if (this.tutorialStep === 1) {
        if (Math.abs(this.voltageA - this.voltageB) >= 4.0) {
          this.tutorialHold += dt;
          if (this.tutorialHold >= 0.8) {
            this.tutorialStep = 2;
            this.tutorialHold = 0;
          }
        }
      } else if (this.tutorialStep === 2) {
        if (this.syncStatus === "SYNCED") {
          this.tutorialHold += dt;
          if (this.tutorialHold >= 1.2) {
            this.tutorialStep = 3;
            this.tutorialHold = 0;
          }
        }
      } else if (this.tutorialStep === 3) {
        if (Math.max(this.motorA.laps, this.motorB.laps) >= 1) {
          this.tutorialStep = 4;
        }
      }

      // Level 1 victory / failure conditions
      const lapsDone = Math.max(this.motorA.laps, this.motorB.laps);
      if (lapsDone >= 3 && this.raceElapsed < this.raceDuration && this.syncScore >= 0.65) {
        this.level1Won = true;
        this.sound.playVictory();
      } else if (this.raceElapsed >= this.raceDuration) {
        this.gameFailed = true;
        this.failReason = "RACE TIMER EXPIRED";
        this.sound.playFailure();
      } else if (this.vehicle.stability <= 0.11 && this.vehicle.onCrack) {
        this.gameFailed = true;
        this.failReason = "VEHICLE STABILITY LOST";
        this.sound.playFailure();
      }

      this._updateUI();
    }
  }

  resetRace() {
    this.level1Won = false;
    this.gameFailed = false;
    this.failReason = "";
    this.raceElapsed = 0;
    this.raceProgress = 0;
    this.totalDistance = 0;
    this.motorA.progress = 0;
    this.motorA.laps = 0;
    this.motorA.checkpoints = [false, false];
    this.motorB.progress = 0;
    this.motorB.laps = 0;
    this.motorB.checkpoints = [false, false];
    this.vehicle.progress = 0;
    this.vehicle.stability = 1.0;
    this.vehicle.onCrack = false;
    this.balance = 0.5;
    if (this.pot) this.pot.targetBalance = 0.5;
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

    // Compute voltage division directly from wiper position & throttle
    const v = this.divider.compute(this.balance, activeHeat);
    this.voltageA = v.voltageA;
    this.voltageB = v.voltageB;
    this.voltageLoss = v.lossVoltage;

    // Twin motor power levels driven by each motor's actual speed response
    const pA = this.motorA.getPowerPercent();
    const pB = this.motorB.getPowerPercent();
    this.ui.motorAVal.textContent = `${pA}% (${this.motorA.rpm})`;
    this.ui.motorBVal.textContent = `${pB}% (${this.motorB.rpm})`;
    this.ui.motorAFill.style.width = `${pA}%`;
    this.ui.motorBFill.style.width = `${pB}%`;

    // Motor synchronization readout
    const syncPct = Math.round(this.syncScore * 100);
    if (this.ui.syncVal) this.ui.syncVal.textContent = `${syncPct}%`;
    if (this.ui.syncFill) this.ui.syncFill.style.width = `${syncPct}%`;
    if (this.ui.syncBadge) {
      this.ui.syncBadge.textContent = this.syncStatus;
      this.ui.syncBadge.className =
        this.syncStatus === "SYNCED"
          ? "badge badge-normal"
          : this.syncStatus === "DRIFTING"
            ? "badge badge-caution"
            : "badge badge-critical";
    }

    // Voltage distribution across 24.0 V supply
    this.ui.voltAVal.textContent = `${v.voltageA.toFixed(1)}V`;
    this.ui.voltBVal.textContent = `${v.voltageB.toFixed(1)}V`;
    this.ui.voltLossVal.textContent = `${v.lossVoltage.toFixed(1)}V`;
    this.ui.voltSegA.style.width = `${(v.voltageA / v.supplyVoltage) * 100}%`;
    this.ui.voltSegB.style.width = `${(v.voltageB / v.supplyVoltage) * 100}%`;
    this.ui.voltSegLoss.style.width = `${(v.lossVoltage / v.supplyVoltage) * 100}%`;

    // Thermal hazard status
    this.ui.tempReadout.textContent = `${tempC}°C`;
    const hazardPct = Math.min(100, Math.max(0, Math.round(((tempC - 300) / 1100) * 100)));
    this.ui.hazardFill.style.width = `${hazardPct}%`;

    if (this.vehicle.onCrack) {
      this.ui.hazardBadge.textContent = "CRACK HIT";
      this.ui.hazardBadge.className = "badge badge-critical";
    } else if (tempC >= 1220) {
      this.ui.hazardBadge.textContent = "CRITICAL";
      this.ui.hazardBadge.className = "badge badge-critical";
    } else if (tempC >= 1040) {
      this.ui.hazardBadge.textContent = "CAUTION";
      this.ui.hazardBadge.className = "badge badge-caution";
    } else {
      this.ui.hazardBadge.textContent = "NORMAL";
      this.ui.hazardBadge.className = "badge badge-normal";
    }

    // Racing progress tracker: distance, checkpoints, lap progress, remaining time
    const pct = Math.round(this.raceProgress * 100);
    const lap = Math.min(3, Math.max(this.motorA.laps, this.motorB.laps) + 1);
    const cp1Done = this.motorA.checkpoints[0] || this.motorB.checkpoints[0];
    const cp2Done = this.motorA.checkpoints[1] || this.motorB.checkpoints[1];
    const cpCount = (cp1Done ? 1 : 0) + (cp2Done ? 1 : 0);

    const remaining = Math.max(0, this.raceDuration - this.raceElapsed);
    const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
    const secs = (remaining % 60).toFixed(1).padStart(4, "0");

    this.ui.raceStage.textContent = `LAP ${lap}/3`;
    this.ui.raceFill.style.width = `${pct}%`;
    this.ui.racePct.textContent = `${pct}%`;
    if (this.ui.raceDistance) {
      this.ui.raceDistance.textContent = `${this.totalDistance.toFixed(1)} m`;
    }
    if (this.ui.raceCheckpoints) {
      this.ui.raceCheckpoints.textContent = `CP: ${cpCount}/2`;
    }
    this.ui.raceTime.textContent = `LEFT ${mins}:${secs}`;

    // Calibration challenge readout
    const current = this.challenges[this.challengeIdx];
    const tL = Math.round((1 - current.target) * 100);
    const tR = 100 - tL;
    const calPct = Math.round(this.calProgress * 100);
    if (this.ui.calName) this.ui.calName.textContent = current.name;
    if (this.ui.calScore) this.ui.calScore.textContent = `${this.calCompleted} DONE`;
    if (this.ui.calTarget) this.ui.calTarget.textContent = `Target: ${tL} / ${tR}`;
    if (this.ui.calPct) this.ui.calPct.textContent = `${calPct}%`;
    if (this.ui.calFill) this.ui.calFill.style.width = `${calPct}%`;
    if (this.ui.calBadge) {
      this.ui.calBadge.textContent = this.calLocked ? "HOLDING..." : "LOCK TARGET";
      this.ui.calBadge.className = this.calLocked ? "badge badge-normal" : "badge badge-caution";
    }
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
        targetBalance: this.challenges[this.challengeIdx].target,
        calLocked: this.calLocked,
        advancedMode: !this.kiln.beginnerMode,
      });
    }

    if (this.raceTrack) {
      this.raceTrack.render(ctx, this.motorA, this.motorB, this.vehicle);
    }

    // Apply spotlight visibility mask OVER the kiln, potentiometer, track, and vehicle
    if (this.kiln) {
      this.kiln.renderSpotlightOverlay(ctx);
    }

    // Crisp on-canvas telemetry HUD rendered above the spotlight mask
    this._renderCanvasHUD(ctx);

    ctx.fillStyle = "rgba(203, 213, 225, 0.55)";
    ctx.font = "12px monospace";
    ctx.fillText(`FPS: ${this.fps}`, this.width - 74, 26);
  }

  _renderCanvasHUD(ctx) {
    if (!this.kiln) return;

    // Determine whether the rotating spotlight cone currently illuminates the vehicle
    let spotStatus = "HIDDEN";
    if (this.raceTrack) {
      const ox = this.kiln.cx;
      const oy = this.kiln.chamberTop - 16;
      const sweepAngle = Math.PI / 2 + Math.sin(this.kiln.time * 0.65) * 0.62;
      const halfCone = 0.22;
      const vp = this.raceTrack.getVehicleWorldPos(this.vehicle);
      const vAngle = Math.atan2(vp.y - oy, vp.x - ox);
      if (Math.abs(vAngle - sweepAngle) <= halfCone) {
        spotStatus = "VEHICLE LIT";
      }
    }

    const remaining = Math.max(0, this.raceDuration - this.raceElapsed);
    const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
    const secs = (remaining % 60).toFixed(1).padStart(4, "0");
    const lap = Math.min(3, Math.max(this.motorA.laps, this.motorB.laps) + 1);
    const pct = Math.round(this.raceProgress * 100);
    const wiperPct = Math.round(this.balance * 100);
    const crackText = this.vehicle.onCrack ? "CRACK HIT!" : "SAFE";
    const crackColor = this.vehicle.onCrack ? "#f87171" : "#4ade80";
    const spotColor = spotStatus === "VEHICLE LIT" ? "#fde047" : "#94a3b8";

    ctx.save();

    // Compact translucent top-left telemetry strip
    ctx.fillStyle = "rgba(10, 12, 16, 0.78)";
    ctx.strokeStyle = "rgba(255, 190, 110, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(14, 38, 252, 82, 6);
    ctx.fill();
    ctx.stroke();

    ctx.font = "11px monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(`V_L: ${this.voltageA.toFixed(1)}V   V_R: ${this.voltageB.toFixed(1)}V   WIPER: ${wiperPct}%`, 24, 56);
    ctx.fillText(`SPD A:${this.motorA.rpm}  B:${this.motorB.rpm} RPM`, 24, 74);
    ctx.fillText(`ACC A:${this.motorA.acceleration.toFixed(2)}  B:${this.motorB.acceleration.toFixed(2)}`, 24, 92);
    ctx.fillStyle = crackColor;
    ctx.fillText(`CRACK: ${crackText}`, 24, 110);

    // Compact translucent top-right status strip
    ctx.fillStyle = "rgba(10, 12, 16, 0.78)";
    ctx.strokeStyle = "rgba(255, 190, 110, 0.28)";
    ctx.beginPath();
    ctx.roundRect(this.width - 236, 38, 222, 64, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`TIME LEFT: ${mins}:${secs}`, this.width - 226, 56);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillText(`LAP ${lap}/3  ${pct}%  ${this.totalDistance.toFixed(0)}m`, this.width - 226, 74);
    ctx.fillStyle = spotColor;
    ctx.fillText(`SPOTLIGHT: ${spotStatus}`, this.width - 226, 92);

    // Compact bottom-center interactive tutorial prompt
    const tips = [
      "STEP 1/4: Drag the potentiometer wiper or press A/D to slide it left or right.",
      "STEP 2/4: Hold a tilted split (|V_L - V_R| ≥ 4V) to divide voltage between M-A & M-B.",
      "STEP 3/4: Center the wiper (press C or slide to 50/50) until motors show SYNCED.",
      "STEP 4/4: Keep motors running to complete 1 full lap (START → CP1 → CP2 → FINISH).",
      "TUTORIAL COMPLETE! Try ADVANCED mode in the side panel for thermal cracks & spotlight.",
    ];
    const tipText = tips[this.tutorialStep] || tips[4];
    const isDone = this.tutorialStep >= 4;

    ctx.fillStyle = isDone ? "rgba(20, 48, 32, 0.86)" : "rgba(12, 14, 20, 0.82)";
    ctx.strokeStyle = isDone ? "#4ade80" : "rgba(251, 191, 36, 0.5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(140, this.height - 46, this.width - 280, 28, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isDone ? "#86efac" : "#fef08a";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(tipText, this.width / 2, this.height - 28);
    ctx.textAlign = "left";

    // Level 1 victory overlay
    if (this.level1Won) {
      ctx.fillStyle = "rgba(8, 12, 16, 0.82)";
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.fillStyle = "rgba(18, 36, 26, 0.96)";
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(this.width / 2 - 210, this.height / 2 - 86, 420, 172, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#4ade80";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.fillText("LEVEL 1 COMPLETE!", this.width / 2, this.height / 2 - 42);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "13px monospace";
      ctx.fillText(
        `TIME: ${this.raceElapsed.toFixed(1)}s  |  DIST: ${this.totalDistance.toFixed(1)}m  |  SYNC: ${Math.round(this.syncScore * 100)}%`,
        this.width / 2,
        this.height / 2 - 6
      );
      ctx.fillStyle = "#fbbf24";
      ctx.fillText(`CALIBRATIONS COMPLETED: ${this.calCompleted}`, this.width / 2, this.height / 2 + 22);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillText("Press R or Click to restart, or switch to ADVANCED mode.", this.width / 2, this.height / 2 + 56);
      ctx.textAlign = "left";
    } else if (this.gameFailed) {
      ctx.fillStyle = "rgba(12, 6, 6, 0.84)";
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.fillStyle = "rgba(42, 16, 16, 0.96)";
      ctx.strokeStyle = "#f87171";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(this.width / 2 - 210, this.height / 2 - 82, 420, 164, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#f87171";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.fillText("RACE FAILED", this.width / 2, this.height / 2 - 38);

      ctx.fillStyle = "#fde68a";
      ctx.font = "13px monospace";
      ctx.fillText(this.failReason, this.width / 2, this.height / 2 - 4);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "12px monospace";
      ctx.fillText(`DIST: ${this.totalDistance.toFixed(1)}m  |  SYNC: ${Math.round(this.syncScore * 100)}%`, this.width / 2, this.height / 2 + 22);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillText("Press R or Click to restart immediately.", this.width / 2, this.height / 2 + 54);
      ctx.textAlign = "left";
    }

    ctx.restore();
  }
}
