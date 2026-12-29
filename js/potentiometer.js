/**
 * Central kiln-glaze potentiometer assembly drawn on the canvas.
 * Features a ceramic resistive track, draggable sliding wiper contact,
 * voltage input terminal (Vin), and two output terminals (OUT A / OUT B).
 */
class PotentiometerAssembly {
  /**
   * @param {number} cx Center X coordinate on the canvas
   * @param {number} cy Center Y coordinate on the canvas
   * @param {number} [radius=108]
   */
  constructor(cx, cy, radius = 108) {
    this.cx = cx;
    this.cy = cy;
    this.radius = radius;

    // Arc spans from left-bottom (PI * 0.85) over the top to right-bottom (PI * 2.15)
    // Using a clean upper semicircle: PI -> 2*PI
    this.startAngle = Math.PI * 0.9;
    this.endAngle = Math.PI * 2.1;

    this.dragging = false;
    this.hovering = false;
    this.velocity = 0;
    this.targetBalance = 0.5;
    this.time = 0;
  }

  /**
   * Convert normalized balance (0..1) to track angle.
   * @param {number} balance
   */
  _balanceToAngle(balance) {
    return this.startAngle + balance * (this.endAngle - this.startAngle);
  }

  /**
   * Convert mouse coordinates to normalized balance (0..1).
   */
  _pointToBalance(x, y) {
    let angle = Math.atan2(y - this.cy, x - this.cx);
    if (angle < this.startAngle - 0.5) {
      angle += Math.PI * 2;
    }
    const t = (angle - this.startAngle) / (this.endAngle - this.startAngle);
    return Math.max(0, Math.min(1, t));
  }

  /**
   * Returns true if the given canvas coordinates lie near the resistive track.
   */
  isPointOnTrack(x, y) {
    const dist = Math.hypot(x - this.cx, y - this.cy);
    return dist >= this.radius - 36 && dist <= this.radius + 32;
  }

  /**
   * Handle smooth keyboard and mouse controls for sliding the wiper contact.
   * @param {number} dt
   * @param {InputHandler} input
   * @param {number} balance Current balance (0..1)
   * @returns {number} Updated balance
   */
  update(dt, input, balance) {
    this.time += dt;
    const { x, y } = input.mouse;
    this.hovering = input.mouse.inside && this.isPointOnTrack(x, y);

    if (input.isMousePressed(0) && this.hovering) {
      this.dragging = true;
    }
    if (!input.isMouseDown(0)) {
      this.dragging = false;
    }

    if (this.dragging) {
      // Smoothly glide toward the dragged pointer position
      this.targetBalance = this._pointToBalance(x, y);
      const next = balance + (this.targetBalance - balance) * Math.min(1, dt * 18);
      this.velocity = 0;
      return Math.max(0, Math.min(1, next));
    }

    // Keyboard directional input with smooth acceleration & damping
    const left = input.isKeyDown("ArrowLeft") || input.isKeyDown("KeyA");
    const right = input.isKeyDown("ArrowRight") || input.isKeyDown("KeyD");
    const fine = input.isKeyDown("ShiftLeft") || input.isKeyDown("ShiftRight");
    const dir = (right ? 1 : 0) - (left ? 1 : 0);

    if (input.isKeyPressed("KeyC")) {
      this.targetBalance = 0.5;
      this.velocity = 0;
    }

    if (dir !== 0) {
      const accel = fine ? 1.4 : 3.2;
      const maxSpeed = fine ? 0.25 : 0.72;
      this.velocity += dir * accel * dt;
      this.velocity = Math.max(-maxSpeed, Math.min(maxSpeed, this.velocity));
      this.targetBalance = Math.max(0, Math.min(1, balance + this.velocity * dt));
      return this.targetBalance;
    }

    // Apply gentle damping when keys are released
    this.velocity *= Math.max(0, 1 - dt * 12);
    if (Math.abs(this.velocity) > 0.002) {
      this.targetBalance = Math.max(0, Math.min(1, balance + this.velocity * dt));
      return this.targetBalance;
    }

    // Mouse wheel while hovering over the track nudges the wiper
    if (this.hovering && input.mouse.wheelDelta !== 0) {
      const step = fine ? 0.015 : 0.04;
      this.targetBalance = Math.max(
        0,
        Math.min(1, balance + Math.sign(input.mouse.wheelDelta) * step)
      );
    }

    // Smoothly settle toward targetBalance
    const settled = balance + (this.targetBalance - balance) * Math.min(1, dt * 14);
    return Math.max(0, Math.min(1, settled));
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {object} telemetry
   * @param {number} telemetry.balance 0..1
   * @param {number} telemetry.heat 0..1.15
   * @param {number} telemetry.voltageA
   * @param {number} telemetry.voltageB
   * @param {number} telemetry.supplyVoltage
   */
  render(ctx, telemetry) {
    const { balance, heat, voltageA, voltageB, supplyVoltage } = telemetry;
    const glow = Math.min(1.2, heat);
    const wiperAngle = this._balanceToAngle(balance);

    const startX = this.cx + Math.cos(this.startAngle) * this.radius;
    const startY = this.cy + Math.sin(this.startAngle) * this.radius;
    const endX = this.cx + Math.cos(this.endAngle) * this.radius;
    const endY = this.cy + Math.sin(this.endAngle) * this.radius;

    ctx.save();

    // 1. Ceramic glazed mounting plate behind the track
    ctx.fillStyle = "rgba(28, 22, 22, 0.84)";
    ctx.strokeStyle = `rgba(255, 160, 75, ${0.22 + glow * 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.radius + 26, this.startAngle - 0.16, this.endAngle + 0.16);
    ctx.arc(this.cx, this.cy, this.radius - 34, this.endAngle + 0.16, this.startAngle - 0.16, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Resistive glaze track base
    ctx.lineCap = "round";
    ctx.strokeStyle = "#332826";
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.radius, this.startAngle, this.endAngle);
    ctx.stroke();

    // Active left segment (OUT A)
    const shareA = Math.max(0.1, 1 - balance);
    ctx.strokeStyle = `rgba(59, 130, 246, ${0.4 + shareA * 0.55})`;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.radius, this.startAngle, wiperAngle);
    ctx.stroke();

    // Active right segment (OUT B)
    const shareB = Math.max(0.1, balance);
    ctx.strokeStyle = `rgba(34, 211, 238, ${0.4 + shareB * 0.55})`;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, this.radius, wiperAngle, this.endAngle);
    ctx.stroke();

    // Glaze resistive tick marks along inner arc
    const nodes = telemetry.advancedMode ? [0.2, 0.35, 0.5, 0.65, 0.8] : [0.25, 0.75];
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      const a = this.startAngle + (i / 10) * (this.endAngle - this.startAngle);
      const r1 = this.radius - 13;
      const r2 = this.radius - (i % 5 === 0 ? 24 : 19);
      ctx.strokeStyle = i % 5 === 0 ? "#fde68a" : "rgba(255, 225, 185, 0.5)";
      ctx.beginPath();
      ctx.moveTo(this.cx + Math.cos(a) * r1, this.cy + Math.sin(a) * r1);
      ctx.lineTo(this.cx + Math.cos(a) * r2, this.cy + Math.sin(a) * r2);
      ctx.stroke();
    }

    // Highlighted potentiometer calibration nodes
    for (const n of nodes) {
      const na = this._balanceToAngle(n);
      const nx = this.cx + Math.cos(na) * this.radius;
      const ny = this.cy + Math.sin(na) * this.radius;
      ctx.fillStyle = telemetry.advancedMode ? "#fb923c" : "#fde047";
      ctx.beginPath();
      ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Calibration target marker notch on outer arc
    if (typeof telemetry.targetBalance === "number") {
      const ta = this._balanceToAngle(telemetry.targetBalance);
      const tx1 = this.cx + Math.cos(ta) * (this.radius + 11);
      const ty1 = this.cy + Math.sin(ta) * (this.radius + 11);
      const tx2 = this.cx + Math.cos(ta) * (this.radius + 24);
      const ty2 = this.cy + Math.sin(ta) * (this.radius + 24);
      ctx.strokeStyle = telemetry.calLocked ? "#4ade80" : "#fbbf24";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tx1, ty1);
      ctx.lineTo(tx2, ty2);
      ctx.stroke();
    }

    // 3. Voltage input lead (Vin) coming from below to the central hub
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.cx, this.cy + 54);
    ctx.lineTo(this.cx, this.cy);
    ctx.stroke();

    // Animated current pulse along Vin lead
    const pulseY = this.cy + 54 - ((this.time * 48) % 54);
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(this.cx, pulseY, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 4. Sliding wiper arm & contact shoe
    const wx = this.cx + Math.cos(wiperAngle) * this.radius;
    const wy = this.cy + Math.sin(wiperAngle) * this.radius;

    ctx.strokeStyle = "#e2b872";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(this.cx, this.cy);
    ctx.lineTo(wx, wy);
    ctx.stroke();

    // Glowing contact shoe
    if (this.hovering || this.dragging) {
      ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
      ctx.beginPath();
      ctx.arc(wx, wy, 17, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#fff7ed";
    ctx.strokeStyle = this.dragging ? "#fde047" : "#f59e0b";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(wx, wy, this.dragging ? 11 : 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5. Center Vin hub terminal
    ctx.fillStyle = "#1f242d";
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(this.cx, this.cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`Vin ${supplyVoltage.toFixed(0)}V`, this.cx, this.cy + 68);

    // 6. Two output terminals (OUT A / OUT B)
    this._drawTerminal(ctx, startX, startY, "OUT A", `${voltageA.toFixed(1)}V`, "#3b82f6", -38, 24);
    this._drawTerminal(ctx, endX, endY, "OUT B", `${voltageB.toFixed(1)}V`, "#22d3ee", 38, 24);

    // Subtle label on top
    ctx.fillStyle = "rgba(255, 232, 200, 0.78)";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText("GLAZE POTENTIOMETER", this.cx, this.cy - this.radius - 32);

    ctx.restore();
  }

  _drawTerminal(ctx, x, y, label, voltText, color, labelOffsetX, labelOffsetY) {
    ctx.fillStyle = "#181c24";
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText(label, x + labelOffsetX, y + labelOffsetY);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "11px monospace";
    ctx.fillText(voltText, x + labelOffsetX, y + labelOffsetY + 14);
  }
}
