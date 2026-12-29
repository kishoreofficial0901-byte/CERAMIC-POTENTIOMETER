/**
 * Independent racing motor that responds to its assigned voltage output
 * with physical acceleration, drag, speed, and lap tracking.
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
    this.progress = 0;     // 0..1 lap progress
    this.laps = 0;
    this.rotorAngle = 0;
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

    // Advance along the racing lane
    const laneSpeed = this.speed * 0.22;
    this.progress += laneSpeed * dt;
    if (this.progress >= 1) {
      this.progress -= 1;
      this.laps += 1;
    }
  }

  getPowerPercent() {
    return Math.min(100, Math.round(this.speed * 100));
  }
}

/**
 * Renders both independent racing motor lanes across the lower hearth area.
 */
class MotorRaceTrack {
  constructor(width, y = 456) {
    this.x = 186;
    this.w = width - 372;
    this.y = y;
    this.laneGap = 28;
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {RacingMotor} motorA
   * @param {RacingMotor} motorB
   */
  render(ctx, motorA, motorB) {
    this._drawLane(ctx, motorA, this.y, "A");
    this._drawLane(ctx, motorB, this.y + this.laneGap, "B");
  }

  _drawLane(ctx, motor, y, tag) {
    ctx.save();

    // Recessed track slot
    ctx.fillStyle = "rgba(15, 18, 24, 0.85)";
    ctx.strokeStyle = "#333945";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(this.x, y, this.w, 16, 8);
    ctx.fill();
    ctx.stroke();

    // Progress trail
    const fillW = Math.max(12, motor.progress * this.w);
    ctx.fillStyle = motor.color;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.roundRect(this.x + 2, y + 2, fillW - 4, 12, 6);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Moving motor runner pod
    const px = this.x + 8 + motor.progress * (this.w - 16);
    const py = y + 8;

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
    ctx.fillText(`M-${tag}`, this.x - 10, y + 12);

    // Right RPM & Lap readout
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "11px monospace";
    ctx.textAlign = "left";
    ctx.fillText(`${String(motor.rpm).padStart(4, "0")} RPM  L${motor.laps}`, this.x + this.w + 10, y + 12);

    ctx.restore();
  }
}
