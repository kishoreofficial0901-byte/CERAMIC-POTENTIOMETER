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
   * Handle direct pointer dragging of the wiper contact on the canvas.
   * @param {number} dt
   * @param {InputHandler} input
   * @param {number} balance Current balance (0..1)
   * @returns {number} Updated balance
   */
  update(dt, input, balance) {
    this.time += dt;
    const { x, y } = input.mouse;
    const dist = Math.hypot(x - this.cx, y - this.cy);

    if (input.isMousePressed(0) && dist >= this.radius - 36 && dist <= this.radius + 32) {
      this.dragging = true;
    }
    if (!input.isMouseDown(0)) {
      this.dragging = false;
    }

    if (this.dragging) {
      return this._pointToBalance(x, y);
    }
    return balance;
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
    ctx.fillStyle = "#fff7ed";
    ctx.strokeStyle = "#f59e0b";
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
