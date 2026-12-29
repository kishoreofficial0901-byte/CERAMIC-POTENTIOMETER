/**
 * Procedural 2D pottery kiln chamber renderer with ceramic firebrick walls,
 * glowing side furnaces, heated shelves/pottery, equipment, rising embers,
 * and interactive thermal lighting.
 */
class KilnScene {
  /**
   * @param {number} width
   * @param {number} height
   */
  constructor(width, height) {
    this.width = width;
    this.height = height;

    this.time = 0;
    this.heat = 0.72; // 0.15 (warm) -> 1.0 (white-hot peak firing)
    this.targetHeat = 0.72;
    this.stokeBoost = 0;
    this.beginnerMode = true;

    // Chamber geometry
    this.cx = width / 2;
    this.chamberLeft = 170;
    this.chamberRight = width - 170;
    this.chamberTop = 78;
    this.floorY = 442;
    this.wallThickness = 46;

    // Pre-generate deterministic brick courses for the chamber walls & arch
    this.backBricks = this._generateBackBricks();
    this.archBricks = this._generateArchBricks();
    this.floorBricks = this._generateFloorBricks();
    this.floorCracks = this._generateFloorCracks();

    // Embers & heat wisps
    this.embers = [];
    for (let i = 0; i < 42; i++) {
      this.embers.push(this._spawnEmber(true));
    }

    // Pottery pieces arranged across two kiln shelves
    this.pieces = [
      // Lower shelf (y = 352)
      { type: "amphora", x: 325, y: 352, w: 68, h: 102, baseColor: "#9c563a", glaze: "#d97a4a" },
      { type: "bowl", x: 480, y: 352, w: 96, h: 52, baseColor: "#8a5a44", glaze: "#c99a6b" },
      { type: "pitcher", x: 632, y: 352, w: 64, h: 96, baseColor: "#7a4d3f", glaze: "#b86b52" },
      // Upper shelf (y = 228)
      { type: "jar", x: 392, y: 228, w: 62, h: 82, baseColor: "#8f5c43", glaze: "#d2966a" },
      { type: "vase", x: 515, y: 228, w: 48, h: 98, baseColor: "#70483a", glaze: "#c26d52" },
      { type: "cup", x: 608, y: 228, w: 38, h: 40, baseColor: "#8d634d", glaze: "#d8b08a" },
    ];
  }

  _rand(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  _generateBackBricks() {
    const bricks = [];
    const bw = 54;
    const bh = 22;
    let seed = 1;
    for (let y = this.chamberTop; y < this.floorY; y += bh) {
      const row = Math.floor((y - this.chamberTop) / bh);
      const offset = (row % 2) * (bw / 2);
      for (let x = this.chamberLeft - bw; x < this.chamberRight + bw; x += bw) {
        const shade = (this._rand(seed++) - 0.5) * 0.14;
        const crack = this._rand(seed++) > 0.88;
        bricks.push({ x: x + offset, y, w: bw - 2, h: bh - 2, shade, crack });
      }
    }
    return bricks;
  }

  _generateFloorCracks() {
    const cracks = [];
    const seeds = [
      { x: this.chamberLeft + 46, y: this.floorY + 2, dir: 1, len: 135, seed: 11 },
      { x: this.chamberLeft + 150, y: this.floorY + 4, dir: 0.4, len: 92, seed: 23 },
      { x: this.cx - 58, y: this.floorY + 1, dir: -0.35, len: 110, seed: 37 },
      { x: this.cx + 42, y: this.floorY + 3, dir: 0.45, len: 118, seed: 41 },
      { x: this.chamberRight - 140, y: this.floorY + 4, dir: -0.5, len: 96, seed: 53 },
      { x: this.chamberRight - 44, y: this.floorY + 2, dir: -1, len: 140, seed: 67 },
    ];

    for (const s of seeds) {
      const pts = [{ x: s.x, y: s.y }];
      let px = s.x;
      let py = s.y;
      const steps = 6;
      for (let i = 1; i <= steps; i++) {
        const jx = (this._rand(s.seed + i * 7) - 0.5) * 18 + s.dir * (s.len / steps);
        const jy = 5 + this._rand(s.seed + i * 13) * 8;
        px = Math.max(this.chamberLeft - 10, Math.min(this.chamberRight + 10, px + jx));
        py = Math.min(this.floorY + 52, py + jy);
        pts.push({ x: px, y: py });
      }
      cracks.push({ pts, phase: s.seed * 0.3 });
    }
    return cracks;
  }

  _generateArchBricks() {
    const bricks = [];
    const rx = (this.chamberRight - this.chamberLeft) / 2 + 18;
    const ry = 148;
    const cy = this.chamberTop + ry - 8;
    const count = 26;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const angle = Math.PI + t * Math.PI;
      bricks.push({
        angle,
        x: this.cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
        shade: (this._rand(i + 90) - 0.5) * 0.16,
      });
    }
    return { bricks, rx, ry, cy };
  }

  _generateFloorBricks() {
    const bricks = [];
    const bw = 58;
    const bh = 20;
    let seed = 500;
    for (let y = this.floorY; y < this.floorY + 56; y += bh) {
      const row = Math.floor((y - this.floorY) / bh);
      const offset = (row % 2) * (bw / 2);
      for (let x = this.chamberLeft - 40; x < this.chamberRight + 40; x += bw) {
        bricks.push({
          x: x + offset,
          y,
          w: bw - 2,
          h: bh - 2,
          shade: (this._rand(seed++) - 0.5) * 0.12,
        });
      }
    }
    return bricks;
  }

  _generateFloorCracks() {
    const cracks = [];
    const seeds = [
      { x: this.chamberLeft + 46, y: this.floorY + 2, dir: 1, len: 135, seed: 11 },
      { x: this.chamberLeft + 150, y: this.floorY + 4, dir: 0.4, len: 92, seed: 23 },
      { x: this.cx - 58, y: this.floorY + 1, dir: -0.35, len: 110, seed: 37 },
      { x: this.cx + 42, y: this.floorY + 3, dir: 0.45, len: 118, seed: 41 },
      { x: this.chamberRight - 140, y: this.floorY + 4, dir: -0.5, len: 96, seed: 53 },
      { x: this.chamberRight - 44, y: this.floorY + 2, dir: -1, len: 140, seed: 67 },
    ];

    for (const s of seeds) {
      const pts = [{ x: s.x, y: s.y }];
      let px = s.x;
      let py = s.y;
      const steps = 6;
      for (let i = 1; i <= steps; i++) {
        const jx = (this._rand(s.seed + i * 7) - 0.5) * 18 + s.dir * (s.len / steps);
        const jy = 5 + this._rand(s.seed + i * 13) * 8;
        px = Math.max(this.chamberLeft - 10, Math.min(this.chamberRight + 10, px + jx));
        py = Math.min(this.floorY + 52, py + jy);
        pts.push({ x: px, y: py });
      }
      cracks.push({ pts, phase: s.seed * 0.3 });
    }
    return cracks;
  }

  _spawnEmber(randomY = false) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const baseX = side < 0 ? this.chamberLeft + 34 : this.chamberRight - 34;
    return {
      x: baseX + (Math.random() - 0.5) * 44,
      y: randomY ? 120 + Math.random() * (this.floorY - 140) : this.floorY - 36 - Math.random() * 28,
      vx: (Math.random() - 0.5) * 26 - side * 14,
      vy: -(28 + Math.random() * 58),
      size: 1.2 + Math.random() * 2.4,
      life: Math.random(),
      maxLife: 1.8 + Math.random() * 2.2,
    };
  }

  stoke() {
    this.stokeBoost = Math.min(0.45, this.stokeBoost + 0.25);
  }

  adjustHeat(delta) {
    this.targetHeat = Math.max(0.18, Math.min(1.0, this.targetHeat + delta));
  }

  getTemperatureC() {
    const effective = Math.min(1.15, this.heat + this.stokeBoost * 0.6);
    return Math.round(280 + effective * 1020);
  }

  /**
   * Returns true if the given canvas point is within `radius` px of any floor thermal crack.
   * Uses live shifted crack positions in ADVANCED mode.
   * @param {number} x
   * @param {number} y
   * @param {number} [radius=16]
   */
  isPointNearCrack(x, y, radius = 16) {
    if (this.beginnerMode) return false;
    const r2 = radius * radius;
    for (const crack of this.floorCracks) {
      const pts = this._getActiveCrackPoints(crack);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len2 = dx * dx + dy * dy;
        let t = len2 > 0 ? ((x - a.x) * dx + (y - a.y) * dy) / len2 : 0;
        t = Math.max(0, Math.min(1, t));
        const px = a.x + t * dx;
        const py = a.y + t * dy;
        const ex = x - px;
        const ey = y - py;
        if (ex * ex + ey * ey <= r2) {
          return true;
        }
      }
    }
    return false;
  }

  _getActiveCrackPoints(crack) {
    const shiftX = Math.sin(this.time * 0.48 + crack.phase) * 26;
    const spread = 1 + Math.sin(this.time * 0.72 + crack.phase * 1.3) * 0.14;
    return crack.pts.map((pt, idx) => ({
      x: Math.max(this.chamberLeft - 10, Math.min(this.chamberRight + 10, pt.x + shiftX * (0.4 + idx * 0.1))),
      y: Math.min(this.floorY + 54, this.floorY + (pt.y - this.floorY) * spread),
    }));
  }

  /**
   * @param {number} dt
   * @param {InputHandler} input
   */
  update(dt, input) {
    this.time += dt;

    // Keyboard & wheel heat controls
    if (input.isKeyDown("ArrowUp") || input.isKeyDown("KeyW")) {
      this.adjustHeat(0.42 * dt);
    }
    if (input.isKeyDown("ArrowDown") || input.isKeyDown("KeyS")) {
      this.adjustHeat(-0.42 * dt);
    }
    if (input.mouse.wheelDelta !== 0) {
      this.adjustHeat(-Math.sign(input.mouse.wheelDelta) * 0.04);
    }
    if (input.isMousePressed(0) || input.isKeyPressed("Space")) {
      this.stoke();
    }

    // Smoothly approach target heat and decay stoke boost
    this.heat += (this.targetHeat - this.heat) * Math.min(1, dt * 3.5);
    this.stokeBoost = Math.max(0, this.stokeBoost - dt * 0.35);

    const activeHeat = Math.min(1.15, this.heat + this.stokeBoost);

    // Update rising embers
    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      e.life += dt;
      e.x += (e.vx + Math.sin(this.time * 4 + i) * 14) * dt;
      e.y += e.vy * (0.65 + activeHeat * 0.65) * dt;
      if (e.life >= e.maxLife || e.y < this.chamberTop - 10) {
        this.embers[i] = this._spawnEmber(false);
      }
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {InputHandler} input
   */
  render(ctx, input) {
    const activeHeat = Math.min(1.15, this.heat + this.stokeBoost);
    const flicker =
      Math.sin(this.time * 13.7) * 0.04 +
      Math.sin(this.time * 27.3) * 0.025 +
      Math.cos(this.time * 7.1) * 0.03;
    const glow = Math.max(0.1, Math.min(1.25, activeHeat + flicker));

    // Outer workshop background
    this._drawWorkshopBackground(ctx);

    // Clip to interior kiln arch chamber
    ctx.save();
    this._traceChamberPath(ctx);
    ctx.clip();

    this._drawBackWall(ctx, glow);
    this._drawFlueVent(ctx, glow);
    this._drawFireboxes(ctx, glow);
    this._drawKilnShelves(ctx, glow);
    this._drawPyrometricCones(ctx, activeHeat, glow);
    this._drawPottery(ctx, glow);
    this._drawThermalGlows(ctx, glow);
    this._drawEmbers(ctx, glow);
    this._drawHeatShimmer(ctx, glow);

    ctx.restore();

    // Thick arched ceramic firebrick frame & floor
    this._drawChamberFrame(ctx, glow);
    this._drawFloor(ctx, glow);

    // Side pottery equipment & pyrometer probe
    this._drawPyrometer(ctx, activeHeat);
    this._drawSideEquipment(ctx, glow);

    // Subtle mouse thermal inspection aura
    if (input.mouse.inside) {
      const { x, y } = input.mouse;
      const r = ctx.createRadialGradient(x, y, 2, x, y, 70);
      r.addColorStop(0, `rgba(255, 210, 140, ${0.14 * glow})`);
      r.addColorStop(1, "rgba(255, 140, 40, 0)");
      ctx.fillStyle = r;
      ctx.beginPath();
      ctx.arc(x, y, 70, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vignette & minimal HUD (spotlight mask is now applied on top of track/vehicle in Game.render)
    this._drawVignette(ctx);
  }

  _traceChamberPath(ctx) {
    const archTopY = this.chamberTop;
    const shoulderY = 232;
    ctx.beginPath();
    ctx.moveTo(this.chamberLeft, this.floorY);
    ctx.lineTo(this.chamberLeft, shoulderY);
    ctx.quadraticCurveTo(this.chamberLeft, archTopY, this.cx, archTopY);
    ctx.quadraticCurveTo(this.chamberRight, archTopY, this.chamberRight, shoulderY);
    ctx.lineTo(this.chamberRight, this.floorY);
    ctx.closePath();
  }

  _drawWorkshopBackground(ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, this.height);
    bg.addColorStop(0, "#120f10");
    bg.addColorStop(0.6, "#191314");
    bg.addColorStop(1, "#0d0a0b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawBackWall(ctx, glow) {
    // Base mortar color
    ctx.fillStyle = "#1c1311";
    ctx.fillRect(this.chamberLeft, this.chamberTop, this.chamberRight - this.chamberLeft, this.floorY - this.chamberTop);

    // Individual ceramic firebricks heated by distance to burners & floor
    for (const b of this.backBricks) {
      const bcx = b.x + b.w / 2;
      const bcy = b.y + b.h / 2;
      const dLeft = Math.hypot(bcx - (this.chamberLeft + 30), bcy - (this.floorY - 40));
      const dRight = Math.hypot(bcx - (this.chamberRight - 30), bcy - (this.floorY - 40));
      const dMin = Math.min(dLeft, dRight);
      const localHeat = Math.max(0, 1 - dMin / 360) * glow;

      const r = Math.min(255, Math.round(58 + b.shade * 80 + localHeat * 145));
      const g = Math.min(255, Math.round(41 + b.shade * 60 + localHeat * 68));
      const bl = Math.min(255, Math.round(35 + b.shade * 50 + localHeat * 22));
      ctx.fillStyle = `rgb(${r},${g},${bl})`;
      ctx.fillRect(b.x, b.y, b.w, b.h);

      if (b.crack) {
        ctx.strokeStyle = "rgba(18, 10, 8, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(b.x + 8, b.y + 4);
        ctx.lineTo(b.x + 18, b.y + b.h - 4);
        ctx.stroke();
      }
    }

    // Soot darkening near the vaulted ceiling
    const soot = ctx.createLinearGradient(0, this.chamberTop, 0, this.chamberTop + 135);
    soot.addColorStop(0, "rgba(10, 6, 5, 0.72)");
    soot.addColorStop(1, "rgba(10, 6, 5, 0)");
    ctx.fillStyle = soot;
    ctx.fillRect(this.chamberLeft, this.chamberTop, this.chamberRight - this.chamberLeft, 135);
  }

  _drawFlueVent(ctx, glow) {
    const vx = this.cx;
    const vy = this.chamberTop + 14;
    ctx.fillStyle = "#0b0706";
    ctx.beginPath();
    ctx.ellipse(vx, vy, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rising warm exhaust haze
    const exhaust = ctx.createRadialGradient(vx, vy + 18, 4, vx, vy + 18, 62);
    exhaust.addColorStop(0, `rgba(255, 130, 45, ${0.14 * glow})`);
    exhaust.addColorStop(1, "rgba(255, 90, 20, 0)");
    ctx.fillStyle = exhaust;
    ctx.beginPath();
    ctx.arc(vx, vy + 18, 62, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawFireboxes(ctx, glow) {
    const drawBurner = (x, dir) => {
      const y = this.floorY - 46;
      const w = 52;
      const h = 68;

      // Recessed arched firebox opening
      ctx.fillStyle = "#160805";
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y + h / 2);
      ctx.lineTo(x - w / 2, y - 6);
      ctx.quadraticCurveTo(x, y - h * 0.7, x + w / 2, y - 6);
      ctx.lineTo(x + w / 2, y + h / 2);
      ctx.closePath();
      ctx.fill();

      // White-hot / amber coal bed
      const coal = ctx.createRadialGradient(x, y + 18, 3, x, y + 12, 34);
      coal.addColorStop(0, `rgba(255, 250, 210, ${Math.min(1, glow * 0.95)})`);
      coal.addColorStop(0.45, `rgba(255, 155, 35, ${Math.min(1, glow * 0.85)})`);
      coal.addColorStop(1, "rgba(180, 35, 10, 0)");
      ctx.fillStyle = coal;
      ctx.fillRect(x - w / 2, y - h / 2, w, h + 10);

      // Animated layered flames
      for (let i = 0; i < 4; i++) {
        const sway = Math.sin(this.time * (9 + i * 2.3) + i * 1.9 + dir) * (6 + glow * 4);
        const fh = (34 + i * 9) * (0.65 + glow * 0.55);
        const fx = x + (i - 1.5) * 9;

        const fg = ctx.createLinearGradient(fx, y + 26, fx + sway, y + 26 - fh);
        fg.addColorStop(0, `rgba(255, 248, 200, ${0.85 * Math.min(1, glow)})`);
        fg.addColorStop(0.35, `rgba(255, 150, 30, ${0.75 * Math.min(1, glow)})`);
        fg.addColorStop(0.8, `rgba(220, 50, 15, ${0.42 * Math.min(1, glow)})`);
        fg.addColorStop(1, "rgba(120, 10, 5, 0)");

        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(fx - 10, y + 28);
        ctx.quadraticCurveTo(fx - 6 + sway * 0.5, y + 10 - fh * 0.5, fx + sway + dir * 6, y + 26 - fh);
        ctx.quadraticCurveTo(fx + 10 + sway * 0.4, y + 12 - fh * 0.45, fx + 10, y + 28);
        ctx.closePath();
        ctx.fill();
      }
    };

    drawBurner(this.chamberLeft + 34, 1);
    drawBurner(this.chamberRight - 34, -1);
  }

  _drawKilnShelves(ctx, glow) {
    const drawShelf = (x, y, w, h, stiltH) => {
      // Refractory stilts/posts
      const stiltColor = `rgb(${Math.round(92 + glow * 70)}, ${Math.round(66 + glow * 32)}, ${Math.round(52 + glow * 14)})`;
      ctx.fillStyle = stiltColor;
      ctx.fillRect(x + 28, y + h, 18, stiltH);
      ctx.fillRect(x + w - 46, y + h, 18, stiltH);

      // Silicon-carbide kiln shelf slab
      const sg = ctx.createLinearGradient(x, y, x, y + h);
      sg.addColorStop(0, `rgb(${Math.round(115 + glow * 95)}, ${Math.round(78 + glow * 45)}, ${Math.round(58 + glow * 18)})`);
      sg.addColorStop(1, `rgb(${Math.round(58 + glow * 50)}, ${Math.round(40 + glow * 22)}, ${Math.round(32 + glow * 10)})`);
      ctx.fillStyle = sg;
      ctx.fillRect(x, y, w, h);

      // Hot top edge rim light
      ctx.fillStyle = `rgba(255, 195, 120, ${0.28 * glow})`;
      ctx.fillRect(x, y, w, 2);
    };

    // Lower shelf + upper shelf
    drawShelf(268, 352, 424, 14, this.floorY - 366);
    drawShelf(328, 228, 304, 13, 111);
  }

  _drawPyrometricCones(ctx, activeHeat, glow) {
    // Three witness cones on the lower shelf right side that bend with temperature
    const baseX = 562;
    const baseY = 352;
    const cones = [
      { offset: -12, threshold: 0.42, h: 24 },
      { offset: 0, threshold: 0.68, h: 26 },
      { offset: 12, threshold: 0.88, h: 24 },
    ];

    for (const c of cones) {
      const bend = Math.max(0, Math.min(1, (activeHeat - c.threshold) / 0.25)) * 1.15;
      ctx.save();
      ctx.translate(baseX + c.offset, baseY);
      ctx.rotate(bend);
      ctx.fillStyle = `rgb(${Math.round(165 + glow * 75)}, ${Math.round(112 + glow * 55)}, ${Math.round(80 + glow * 25)})`;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.lineTo(0, -c.h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawPottery(ctx, glow) {
    for (const p of this.pieces) {
      ctx.save();
      ctx.translate(p.x, p.y);

      // Contact shadow on shelf
      ctx.fillStyle = "rgba(18, 8, 5, 0.55)";
      ctx.beginPath();
      ctx.ellipse(0, 0, p.w * 0.42, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Build ceramic body gradient (darker cool center, glowing warm rim)
      const grad = ctx.createLinearGradient(-p.w / 2, -p.h / 2, p.w / 2, -p.h / 2);
      grad.addColorStop(0, `rgba(255, 165, 65, ${0.42 + glow * 0.35})`);
      grad.addColorStop(0.28, p.baseColor);
      grad.addColorStop(0.55, p.glaze);
      grad.addColorStop(0.82, p.baseColor);
      grad.addColorStop(1, `rgba(255, 155, 55, ${0.45 + glow * 0.35})`);

      ctx.fillStyle = grad;
      ctx.beginPath();

      if (p.type === "amphora") {
        ctx.moveTo(-p.w * 0.24, 0);
        ctx.bezierCurveTo(-p.w * 0.52, -p.h * 0.32, -p.w * 0.48, -p.h * 0.72, -p.w * 0.16, -p.h * 0.85);
        ctx.lineTo(-p.w * 0.22, -p.h);
        ctx.lineTo(p.w * 0.22, -p.h);
        ctx.lineTo(p.w * 0.16, -p.h * 0.85);
        ctx.bezierCurveTo(p.w * 0.48, -p.h * 0.72, p.w * 0.52, -p.h * 0.32, p.w * 0.24, 0);
        ctx.closePath();
        ctx.fill();

        // Handles
        ctx.strokeStyle = p.baseColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-p.w * 0.32, -p.h * 0.76, 11, Math.PI * 0.45, Math.PI * 1.55);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(p.w * 0.32, -p.h * 0.76, 11, -Math.PI * 0.55, Math.PI * 0.55);
        ctx.stroke();
      } else if (p.type === "bowl") {
        ctx.moveTo(-p.w * 0.25, 0);
        ctx.quadraticCurveTo(-p.w * 0.52, -p.h * 0.25, -p.w * 0.5, -p.h);
        ctx.lineTo(p.w * 0.5, -p.h);
        ctx.quadraticCurveTo(p.w * 0.52, -p.h * 0.25, p.w * 0.25, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = "rgba(40, 15, 8, 0.55)";
        ctx.beginPath();
        ctx.ellipse(0, -p.h, p.w * 0.48, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "pitcher") {
        ctx.moveTo(-p.w * 0.28, 0);
        ctx.bezierCurveTo(-p.w * 0.5, -p.h * 0.3, -p.w * 0.42, -p.h * 0.72, -p.w * 0.18, -p.h);
        ctx.lineTo(p.w * 0.22, -p.h);
        ctx.bezierCurveTo(p.w * 0.44, -p.h * 0.72, p.w * 0.5, -p.h * 0.3, p.w * 0.28, 0);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = p.glaze;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(p.w * 0.32, -p.h * 0.62, 13, -Math.PI * 0.65, Math.PI * 0.55);
        ctx.stroke();
      } else if (p.type === "jar") {
        ctx.moveTo(-p.w * 0.32, 0);
        ctx.bezierCurveTo(-p.w * 0.5, -p.h * 0.4, -p.w * 0.45, -p.h * 0.8, -p.w * 0.26, -p.h * 0.86);
        ctx.lineTo(p.w * 0.26, -p.h * 0.86);
        ctx.bezierCurveTo(p.w * 0.45, -p.h * 0.8, p.w * 0.5, -p.h * 0.4, p.w * 0.32, 0);
        ctx.closePath();
        ctx.fill();

        // Lid
        ctx.fillStyle = p.baseColor;
        ctx.beginPath();
        ctx.ellipse(0, -p.h * 0.88, p.w * 0.28, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -p.h * 0.96, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "vase") {
        ctx.moveTo(-p.w * 0.3, 0);
        ctx.bezierCurveTo(-p.w * 0.55, -p.h * 0.35, -p.w * 0.22, -p.h * 0.72, -p.w * 0.2, -p.h);
        ctx.lineTo(p.w * 0.2, -p.h);
        ctx.bezierCurveTo(p.w * 0.22, -p.h * 0.72, p.w * 0.55, -p.h * 0.35, p.w * 0.3, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        // Teacup
        ctx.moveTo(-p.w * 0.32, 0);
        ctx.quadraticCurveTo(-p.w * 0.46, -p.h * 0.45, -p.w * 0.44, -p.h);
        ctx.lineTo(p.w * 0.44, -p.h);
        ctx.quadraticCurveTo(p.w * 0.46, -p.h * 0.45, p.w * 0.32, 0);
        ctx.closePath();
        ctx.fill();
      }

      // Specular incandescent rim highlight
      ctx.strokeStyle = `rgba(255, 220, 150, ${0.22 * glow})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawThermalGlows(ctx, glow) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const addLight = (x, y, radius, alpha) => {
      const g = ctx.createRadialGradient(x, y, 6, x, y, radius);
      g.addColorStop(0, `rgba(255, 210, 115, ${alpha * glow})`);
      g.addColorStop(0.45, `rgba(255, 110, 28, ${alpha * 0.55 * glow})`);
      g.addColorStop(1, "rgba(180, 25, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    };

    addLight(this.chamberLeft + 34, this.floorY - 38, 250, 0.52);
    addLight(this.chamberRight - 34, this.floorY - 38, 250, 0.52);
    addLight(this.cx, this.floorY - 20, 290, 0.24);

    ctx.restore();
  }

  _drawEmbers(ctx, glow) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const e of this.embers) {
      const alpha = (1 - e.life / e.maxLife) * Math.min(1, glow * 0.95);
      ctx.fillStyle = `rgba(255, 200, 85, ${alpha})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawHeatShimmer(ctx, glow) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 215, 150, ${0.06 * glow})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const baseX = i < 3 ? this.chamberLeft + 26 + i * 16 : this.chamberRight - 58 + (i - 3) * 16;
      ctx.beginPath();
      for (let y = this.floorY - 90; y >= this.chamberTop + 40; y -= 18) {
        const wave = Math.sin(y * 0.045 + this.time * 6 + i * 1.4) * 5;
        if (y === this.floorY - 90) ctx.moveTo(baseX + wave, y);
        else ctx.lineTo(baseX + wave, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawChamberFrame(ctx, glow) {
    ctx.save();
    ctx.lineWidth = 22;
    ctx.strokeStyle = "#3a2924";
    this._traceChamberPath(ctx);
    ctx.stroke();

    // Inner glowing rim along the arch frame
    ctx.lineWidth = 4;
    ctx.strokeStyle = `rgba(255, 130, 48, ${0.32 * glow})`;
    this._traceChamberPath(ctx);
    ctx.stroke();

    // Outer thick brick border
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#1c1210";
    this._traceChamberPath(ctx);
    ctx.stroke();
    ctx.restore();
  }

  _drawFloor(ctx, glow) {
    for (const b of this.floorBricks) {
      const dCenter = Math.abs(b.x + b.w / 2 - this.cx) / 400;
      const localHeat = (1 - dCenter * 0.45) * glow;
      const r = Math.min(255, Math.round(52 + b.shade * 70 + localHeat * 85));
      const g = Math.min(255, Math.round(37 + b.shade * 50 + localHeat * 34));
      const bl = Math.min(255, Math.round(31 + b.shade * 45 + localHeat * 10));
      ctx.fillStyle = `rgb(${r},${g},${bl})`;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }

    // Floor edge highlight line
    ctx.fillStyle = `rgba(255, 145, 52, ${0.22 * glow})`;
    ctx.fillRect(this.chamberLeft - 12, this.floorY, this.chamberRight - this.chamberLeft + 24, 3);

    // Glowing thermal crack lines indicating dangerous heated surfaces (disabled in beginner mode)
    if (this.beginnerMode) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const crack of this.floorCracks) {
      const pulse = 0.78 + Math.sin(this.time * 4.2 + crack.phase) * 0.22;
      const intensity = Math.min(1.2, glow * pulse);

      const livePts = this._getActiveCrackPoints(crack);
      const trace = () => {
        ctx.beginPath();
        livePts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
      };

      // Outer molten glow halo
      ctx.strokeStyle = `rgba(255, 92, 20, ${0.38 * intensity})`;
      ctx.lineWidth = 7;
      trace();
      ctx.stroke();

      // Core glowing orange-red crack
      ctx.strokeStyle = `rgba(255, 155, 38, ${0.85 * intensity})`;
      ctx.lineWidth = 2.6;
      trace();
      ctx.stroke();

      // White-hot inner fissure at elevated temperatures
      if (glow > 0.62) {
        ctx.strokeStyle = `rgba(255, 245, 195, ${Math.min(1, (glow - 0.55) * 1.4) * pulse})`;
        ctx.lineWidth = 1.1;
        trace();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawPyrometer(ctx, activeHeat) {
    const tempC = this.getTemperatureC();
    const x = 92;
    const y = 210;

    // Probe shaft into left kiln wall
    ctx.strokeStyle = "#7c8491";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 28, y + 36);
    ctx.lineTo(this.chamberLeft + 18, y + 36);
    ctx.stroke();

    // Dial housing
    ctx.fillStyle = "#1d222b";
    ctx.strokeStyle = "#6c7382";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heat arc
    ctx.strokeStyle = activeHeat > 0.85 ? "#ff5c33" : "#f59e0b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 31, Math.PI * 0.78, Math.PI * 0.78 + Math.min(1, activeHeat) * Math.PI * 1.44);
    ctx.stroke();

    // Needle
    const angle = Math.PI * 0.78 + Math.min(1, activeHeat) * Math.PI * 1.44;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * 26, y + Math.sin(angle) * 26);
    ctx.stroke();

    // Readout
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 12px monospace";
    ctx.textAlign = "center";
    ctx.fillText(`${tempC}°C`, x, y + 26);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "10px system-ui, sans-serif";
    ctx.fillText("PYROMETER", x, y - 48);
    ctx.textAlign = "left";
  }

  _drawSideEquipment(ctx, glow) {
    // Small workshop rack on the right with kiln tongs & paddle
    const rx = this.chamberRight + 46;
    const ry = this.floorY;

    // Stand legs
    ctx.fillStyle = "#2b211f";
    ctx.fillRect(rx, ry - 90, 56, 8);
    ctx.fillRect(rx + 6, ry - 82, 6, 82);
    ctx.fillRect(rx + 44, ry - 82, 6, 82);

    // Ceramic sponge / tool box
    ctx.fillStyle = "#8a5a3a";
    ctx.fillRect(rx + 12, ry - 102, 24, 12);

    // Metal kiln tongs leaning beside the wall
    ctx.strokeStyle = `rgb(${Math.round(115 + glow * 45)}, ${Math.round(110 + glow * 25)}, 108)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.chamberRight + 28, ry);
    ctx.lineTo(this.chamberRight + 16, ry - 118);
    ctx.moveTo(this.chamberRight + 33, ry);
    ctx.lineTo(this.chamberRight + 20, ry - 118);
    ctx.stroke();
  }

  /**
   * Public rotating spotlight overlay that restricts visibility strictly
   * to the illuminated sweeping cone across the chamber, track, and vehicle.
   */
  renderSpotlightOverlay(ctx) {
    const activeHeat = Math.min(1.15, this.heat + this.stokeBoost);
    const flicker = Math.sin(this.time * 13.7) * 0.03;
    const glow = Math.max(0.1, Math.min(1.25, activeHeat + flicker));

    this._drawRotatingSpotlight(ctx, glow);
    this._drawHUD(ctx, activeHeat);
  }

  _drawRotatingSpotlight(ctx, glow) {
    const ox = this.cx;
    const oy = this.chamberTop - 16;
    const sweepSpeed = this.beginnerMode ? 0.65 : 0.95;
    const sweepAngle = Math.PI / 2 + Math.sin(this.time * sweepSpeed) * 0.68;
    const halfCone = this.beginnerMode ? 0.24 : 0.19;
    const beamLen = 580;

    // 1. Darken outside the spotlight cone (gentle in beginner mode)
    ctx.save();
    ctx.fillStyle = this.beginnerMode ? "rgba(8, 6, 7, 0.25)" : "rgba(6, 4, 5, 0.86)";
    ctx.beginPath();
    ctx.rect(0, 0, this.width, this.height);
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, beamLen, sweepAngle - halfCone, sweepAngle + halfCone);
    ctx.closePath();
    ctx.fill("evenodd");

    // 2. Soft volumetric warm light cone sweeping the chamber
    const bx = ox + Math.cos(sweepAngle) * beamLen;
    const by = oy + Math.sin(sweepAngle) * beamLen;
    const beamGrad = ctx.createLinearGradient(ox, oy, bx, by);
    beamGrad.addColorStop(0, `rgba(255, 236, 185, ${0.24 + glow * 0.08})`);
    beamGrad.addColorStop(0.55, `rgba(255, 195, 120, ${0.11 + glow * 0.05})`);
    beamGrad.addColorStop(1, "rgba(255, 150, 60, 0)");

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.arc(ox, oy, beamLen, sweepAngle - halfCone, sweepAngle + halfCone);
    ctx.closePath();
    ctx.fill();

    // Lamp emitter glow at the top arch
    const lamp = ctx.createRadialGradient(ox, oy, 2, ox, oy, 20);
    lamp.addColorStop(0, "rgba(255, 250, 225, 0.95)");
    lamp.addColorStop(1, "rgba(255, 190, 90, 0)");
    ctx.fillStyle = lamp;
    ctx.beginPath();
    ctx.arc(ox, oy, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawVignette(ctx) {
    const v = ctx.createRadialGradient(this.cx, this.height / 2, 180, this.cx, this.height / 2, 560);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.62)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  _drawHUD(ctx, activeHeat) {
    ctx.fillStyle = "rgba(255, 224, 190, 0.85)";
    ctx.font = "12px monospace";
    ctx.fillText(`KILN TEMP: ${this.getTemperatureC()}°C  |  HEAT: ${Math.round(activeHeat * 100)}%`, 18, 26);

    ctx.fillStyle = "rgba(203, 213, 225, 0.6)";
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText("W/S or ↑/↓ or Scroll: Adjust Temperature   •   Click / Space: Stoke Flames", 18, this.height - 16);
  }
}
