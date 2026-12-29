/**
 * Independent racing motor that responds to its assigned voltage output
 * with physical acceleration, drag, speed, and lap/checkpoint tracking.
 */
class RacingMotor {
  /**
   * @param {string} name
   * @param {string} color
   * @param {number} maxVoltage
   */
  constructor(name, color, maxVoltage = 24.0) {
    this.name = name;
    this.color = color;
    this.maxVoltage = maxVoltage;

    this.voltage = 0;
    this.speed = 0;        // Normalized 0..1 track speed
    this.acceleration = 0; // Normalized units/s^2
    this.rpm = 0;
    this.progress = 0;     // 0..1 route progress (START -> FINISH)
    this.laps = 0;
    this.rotorAngle = 0;
    this.checkpoints = [false, false]; // CP1 (0.33), CP2 (0.66)
  }

  /**
   * Update motor physics from its assigned voltage.
   * @param {number} dt Delta time in seconds
   * @param {number} assignedVoltage Voltage delivered to this motor (V)
   */
  update(dt, assignedVoltage) {
    this.voltage = Math.max(0, Math.min(this.maxVoltage, assignedVoltage));

    const voltageRatio = this.voltage / this.maxVoltage;
    const driveAccel = voltageRatio * 2.4;  // Acceleration scales with voltage
    const drag = this.speed * 1.9;          // Viscous/mechanical drag

    this.acceleration = driveAccel - drag;
    this.speed = Math.max(0, Math.min(1.15, this.speed + this.acceleration * dt));
    this.rpm = Math.round(this.speed * 4200);
    this.rotorAngle += this.speed * dt * 18;

    // Advance along the racing route
    const laneSpeed = this.speed * 0.2;
    this.progress += laneSpeed * dt;

    // Track checkpoints along the route
    if (this.progress >= 0.33) this.checkpoints[0] = true;
    if (this.progress >= 0.66) this.checkpoints[1] = true;

    if (this.progress >= 1) {
      this.progress -= 1;
      this.laps += 1;
      this.checkpoints = [false, false];
    }
  }

  getPowerPercent() {
    return Math.min(100, Math.round(this.speed * 100));
  }
}

/**
 * Single-screen 2D racing track inside the lower pottery kiln chamber,
 * featuring a START position, parallel racing route, CP1/CP2 checkpoints,
 * and a checkered FINISH line.
 */
class MotorRaceTrack {
  constructor(width, y = 446) {
    this.x = 188;
    this.w = width - 376;
    this.y = y;
    this.trackH = 54;
    this.laneGap = 26;
    this.checkpoints = [
      { label: "CP1", t: 0.33 },
      { label: "CP2", t: 0.66 },
    ];
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {RacingMotor} motorA
   * @param {RacingMotor} motorB
   */
  render(ctx, motorA, motorB) {
    ctx.save();

    // 1. Track bed plate inside the kiln hearth
    ctx.fillStyle = "rgba(18, 16, 18, 0.88)";
    ctx.strokeStyle = "#4b3b34";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(this.x - 14, this.y - 8, this.w + 28, this.trackH + 16, 10);
    ctx.fill();
    ctx.stroke();

    // Dashed center lane divider
    ctx.strokeStyle = "rgba(255, 220, 170, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(this.x, this.y + this.trackH / 2);
    ctx.lineTo(this.x + this.w, this.y + this.trackH / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Starting line (left)
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(this.x - 2, this.y - 4, 4, this.trackH + 8);
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText("START", this.x, this.y - 12);

    // 3. Checkpoints (CP1 & CP2)
    this.checkpoints.forEach((cp, idx) => {
      const cx = this.x + cp.t * this.w;
      const lit = motorA.checkpoints[idx] || motorB.checkpoints[idx];

      ctx.strokeStyle = lit ? "#4ade80" : "rgba(251, 191, 36, 0.55)";
      ctx.lineWidth = lit ? 2.5 : 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, this.y - 3);
      ctx.lineTo(cx, this.y + this.trackH + 3);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = lit ? "#4ade80" : "#fbbf24";
      ctx.font = "bold 9px monospace";
      ctx.fillText(cp.label, cx, this.y - 12);
    });

    // 4. Checkered finish line (right)
    const fx = this.x + this.w - 4;
    const tile = 6;
    for (let row = 0; row < Math.ceil(this.trackH / tile); row++) {
      for (let col = 0; col < 2; col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? "#f8fafc" : "#111827";
        ctx.fillRect(fx + col * tile, this.y + row * tile, tile, Math.min(tile, this.trackH - row * tile));
      }
    }
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 9px monospace";
    ctx.fillText("FINISH", fx + 6, this.y - 12);

    // 5. Draw both motor lanes & moving pods
    this._drawLane(ctx, motorA, this.y + 6, "A");
    this._drawLane(ctx, motorB, this.y + 6 + this.laneGap, "B");

    ctx.restore();
  }

  _drawLane(ctx, motor, y, tag) {
    // Progress trail
    const fillW = Math.max(10, motor.progress * this.w);
    ctx.fillStyle = motor.color;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.roundRect(this.x, y, fillW, 14, 7);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Moving motor runner pod
    const px = this.x + 8 + motor.progress * (this.w - 16);
    const py = y + 7;

    ctx.fillStyle = motor.color;
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();

    // Spinning rotor spoke inside pod
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(motor.rotorAngle) * 5, py + Math.sin(motor.rotorAngle) * 5);
    ctx.lineTo(px - Math.cos(motor.rotorAngle) * 5, py - Math.sin(motor.rotorAngle) * 5);
    ctx.stroke();

    // Left tag
    ctx.fillStyle = motor.color;
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "right";
    ctx.fillText(`M-${tag}`, this.x - 20, y + 11);

    // Right RPM & Lap readout
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "11px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`${String(motor.rpm).padStart(4, "0")} RPM  L${motor.laps}`, this.x + this.w + 20, y + 11);
  }
}
