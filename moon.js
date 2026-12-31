import { INK, TAU, blend, box, clamp, cut, dot, fill, glow, line, nick, patch, random, rgba } from './print.js?v=0a5ce89f';

const AWAKE = 9;
const FACE = '#8d7449';

/** Луна спит в колпаке. Тронь: проснётся, улыбнётся и позовёт тройку. */
export class Moon {
  constructor(parent, layout, { sound, still }) {
    const { moon: m } = layout;
    Object.assign(this, { m, sound, still, t: 0, awake: 0, off: { x: 0, y: 0 }, speed: { x: 0, y: 0 }, gaze: { x: 0, y: 0 }, held: null, flag: false });
    this.patch = patch(parent, layout, { x: m.x - m.r * 2.1, y: m.y - m.r * 2.3, w: m.r * 4.2, h: m.r * 4 });
    const disk = Array.from({ length: 40 }, (_, k) => [m.x + Math.cos((k / 40) * TAU) * m.r, m.y + Math.sin((k / 40) * TAU) * m.r]);
    this.disk = cut(disk, 0.7, 6, 71);
    this.seas = new Path2D();
    const rnd = random(12);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * TAU;
      const d = Math.sqrt(rnd()) * m.r * 0.78;
      nick(this.seas, m.x + Math.cos(a) * d, m.y + Math.sin(a) * d, m.r * 0.4 * rnd() + 2, -0.4, m.r * 0.045);
    }
    this.draw();
  }

  get center() { return [this.m.x + this.off.x, this.m.y + this.off.y]; }

  hit(x, y, slack) {
    const [cx, cy] = this.center;
    return Math.hypot(x - cx, y - cy) < this.m.r * 1.1 + slack;
  }

  grab(x, y) { this.held = { x, y, ox: this.off.x, oy: this.off.y }; }

  drag(x, y) {
    const dx = this.held.ox + x - this.held.x;
    const dy = this.held.oy + y - this.held.y;
    const d = Math.hypot(dx, dy) || 1;
    const far = this.m.r * 2.4 * (1 - Math.exp(-d / (this.m.r * 2.4)));
    this.off = { x: (dx / d) * far, y: (dy / d) * far };
  }

  release() { this.held = null; }

  wake() {
    this.awake = AWAKE;
    this.yawn = this.t;
    const at = this.sound.ctx?.currentTime ?? 0;
    [60, 67, 72, 76].forEach((n, i) => this.sound.bell(n, 0.4, at + i * 0.14));
  }

  update(dt, pointer) {
    this.t += dt;
    this.awake = Math.max(0, this.awake - dt);
    if (!this.held) for (const k of ['x', 'y']) {
      this.speed[k] += (-this.off[k] * 46 - this.speed[k] * 2.6) * dt;
      this.off[k] += this.speed[k] * dt;
    }
    this.patch.canvas.style.transform = `translate(${this.off.x.toFixed(2)}px,${this.off.y.toFixed(2)}px)`;
    const [cx, cy] = this.center;
    const d = Math.hypot(pointer.x - cx, pointer.y - cy) || 1;
    const goal = pointer.x > -1e3 ? { x: (pointer.x - cx) / d, y: (pointer.y - cy) / d } : { x: 0, y: 0.6 };
    this.gaze.x += (goal.x - this.gaze.x) * Math.min(1, dt * 5);
    this.gaze.y += (goal.y - this.gaze.y) * Math.min(1, dt * 5);
    const peek = !this.still && this.t % 8 > 7.2;
    const key = this.awake ? Math.floor(this.t * 14) : `${peek}${Math.floor(this.t * 1.2)}${this.flag}`;
    if (key !== this.key) { this.key = key; this.peek = peek; this.draw(); }
  }

  draw() {
    const { ctx } = this.patch;
    const { x, y, r } = this.m;
    this.patch.clear();
    if (this.flag) {
      line(ctx, [[x + r * 0.42, y - r * 0.86], [x + r * 0.62, y - r * 1.62]], Math.max(1.2, r * 0.06), INK.snow);
      fill(ctx, cut([[x + r * 0.62, y - r * 1.62], [x + r * 1.2, y - r * 1.5], [x + r * 0.56, y - r * 1.24]], 0.4, 6, 5), INK.red);
    }
    fill(ctx, this.disk, this.awake ? '#fff2cf' : INK.cream);
    ctx.globalAlpha = this.awake ? 0.3 : 0.5;
    fill(ctx, this.seas, '#cbb893');
    ctx.globalAlpha = 1;
    this.face(ctx);
    this.cap(ctx);
  }

  face(ctx) {
    const { x, y, r } = this.m;
    const w = Math.max(1.1, r * 0.075);
    const yawning = this.awake && this.t - this.yawn < 1.1;
    const blink = this.t % 3.3 < 0.13;
    ctx.strokeStyle = FACE;
    ctx.lineCap = 'round';
    ctx.lineWidth = w;
    for (const s of [-1, 1]) {
      const ex = x + s * r * 0.36;
      const ey = y - r * 0.02;
      const open = this.awake ? !yawning && !blink : this.peek && s > 0;
      if (open) {
        dot(ctx, ex, ey, r * 0.17, '#ffffff');
        dot(ctx, ex + this.gaze.x * r * 0.065, ey + this.gaze.y * r * 0.065, r * 0.1, INK.ink);
        ctx.beginPath(); ctx.arc(ex, ey, r * 0.19, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(ex, ey - r * 0.04, r * 0.17, 0.25, Math.PI - 0.25); ctx.stroke();
      }
      dot(ctx, x + s * r * 0.58, y + r * 0.27, r * 0.13, rgba('#e59a6a', this.awake ? 0.85 : 0.45));
    }
    if (yawning) {
      ctx.fillStyle = '#7a3b3a';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 0.46, r * 0.15, r * 0.21 * Math.sin(((this.t - this.yawn) / 1.1) * Math.PI), 0, 0, TAU);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    if (this.awake) ctx.arc(x, y + r * 0.22, r * 0.34, 0.45, Math.PI - 0.45);
    else ctx.ellipse(x + r * 0.05, y + r * 0.47, r * 0.09, r * (Math.floor(this.t * 1.2) % 2 ? 0.055 : 0.08), 0, 0, TAU);
    ctx.stroke();
  }

  cap(ctx) {
    const { x, y, r } = this.m;
    const flop = this.awake ? Math.sin(this.t * 5) * 0.1 : 0;
    const tip = [x - r * (1.42 + flop), y - r * (0.62 - flop)];
    const hat = new Path2D();
    hat.moveTo(x - r * 0.96, y - r * 0.4);
    hat.quadraticCurveTo(x - r * 0.75, y - r * 1.5, x + r * 0.1, y - r * 1.36);
    hat.quadraticCurveTo(x + r * 0.55, y - r * 1.25, x + r * 0.74, y - r * 0.74);
    hat.quadraticCurveTo(x - r * 0.1, y - r * 0.9, x - r * 0.96, y - r * 0.4);
    const tail = new Path2D();
    tail.moveTo(x - r * 0.2, y - r * 1.36);
    tail.quadraticCurveTo(x - r * 1.15, y - r * 1.72, tip[0], tip[1]);
    tail.quadraticCurveTo(x - r * 1.0, y - r * 1.1, x - r * 0.78, y - r * 0.85);
    fill(ctx, tail, '#5c74c4');
    fill(ctx, hat, '#6f88d6');
    const folds = new Path2D();
    for (const [dx, dy, l, a] of [[-0.3, -1.12, 0.5, -0.7], [0.12, -1.1, 0.42, -1.2], [0.42, -1.0, 0.34, 1.1]]) nick(folds, x + dx * r, y + dy * r, l * r, a, r * 0.03);
    fill(ctx, folds, '#3f55a4');
    const brim = [];
    for (let k = 0; k <= 8; k++) { const a = Math.PI * (1.13 + 0.63 * (k / 8)); brim.push([x + Math.cos(a) * r * 1.03, y + Math.sin(a) * r * (0.86 + 0.1 * Math.sin((k / 8) * Math.PI))]); }
    line(ctx, brim, r * 0.22, INK.snow);
    dot(ctx, ...tip, r * 0.17, INK.snow);
  }
}

const KINDS = ['mandarins', 'hare', 'sparks', 'bird'];
const FLIGHT = 6.4;

/** Тройка пролетает мимо луны и роняет подарки на парашютах; они ложатся в снег и ждут, пока их откроют. */
export class Troika {
  constructor(layout, { sound, fireworks, moon, shiftMoon, onOpen }) {
    Object.assign(this, { L: layout, sound, fireworks, moon, shiftMoon, onOpen, t: 0, flight: -1, gifts: [], bits: [], dust: [] });
    const { W, H, portrait } = layout;
    const { swing: w, unit: u } = layout;
    this.spots = portrait
      ? [[W * 0.5, w.base + u * 0.42], [W * 0.655, H * 0.905], [W * 0.45, w.base - w.h - u * 0.1], [W * 0.6, w.base - w.h - u * 0.07]]
      : [[0.385, 0.9], [0.455, 0.872], [0.53, 0.912], [0.815, 0.905], [0.943, 0.912]].map(([x, y]) => [x * W, y * H]);
  }

  fly() {
    if (this.flight >= 0) return;
    this.flight = 0;
    this.left = this.spots.map(([x, y], i) => ({ x, y, kind: KINDS[(i + (this.runs ?? 0)) % KINDS.length] }));
    this.runs = (this.runs ?? 0) + 1;
    this.gifts = this.gifts.filter((g) => g.opened);
  }

  get size() { return this.L.unit * (this.L.portrait ? 2.5 : 2.7); }

  place(q) {
    const { W, H } = this.L;
    const x = W * (-0.3 + q * 1.6);
    const [dx, dy] = this.shiftMoon();
    const far = (x - this.moon.m.x - dx) / W;
    return [x, this.moon.m.y + dy + far * far * H * 0.075 + Math.sin(this.t * 3) * 2, Math.atan(far * 0.15)];
  }

  hit(x, y, slack) {
    const u = this.L.unit;
    return this.gifts.find((g) => !g.opened && Math.abs(x - g.x) < u * 0.24 + slack && y < g.y + slack * 0.6 && y > g.y - u * (g.landed ? 0.4 : 1.1) - slack);
  }

  open(g) {
    const u = this.L.unit;
    const at = this.sound.ctx?.currentTime ?? 0;
    Object.assign(g, { opened: true, t: 0 });
    this.sound.paper(1);
    this.sound.puff({ from: 700, to: 2200, q: 2, gain: 0.25, decay: 0.12 });
    [79, 83, 86, 91].forEach((n, i) => this.sound.bell(n, 0.35, at + 0.06 + i * 0.07));
    if (g.kind === 'mandarins') for (let i = 0; i < 7; i++) this.bits.push({ x: g.x, y: g.y - u * 0.2, vx: (i - 3) * u * 0.5 + Math.random() * 14, vy: -u * (3.4 + Math.random() * 1.6), floor: g.y + (i % 3) * u * 0.05, r: u * 0.075, t: 0 });
    if (g.kind === 'sparks') this.fireworks.launch(g.x, this.L.H * 0.1, 1.15, { from: { x: g.x, y: g.y - u * 0.3 }, kind: 'peony' });
    this.onOpen();
  }

  update(dt) {
    this.t += dt;
    if (this.flight >= 0) this.pass(dt);
    const u = this.L.unit;
    for (const g of this.gifts) {
      g.t += dt;
      if (g.landed || g.opened) { g.fold = Math.min(1, (g.fold ?? 0) + dt * 1.6); continue; }
      const fall = Math.min(1, g.t / g.long);
      g.x = g.gx + Math.sin(g.t * 1.9 + g.gx) * u * 0.22 * (1 - fall);
      g.y = g.y0 + (g.gy - g.y0) * fall;
      if (fall === 1) { g.landed = true; this.sound.snow(0.5); }
    }
    this.gifts = this.gifts.filter((g) => !g.opened || g.t < 4.2);
    for (const b of this.bits) {
      b.t += dt;
      b.vy += u * 13 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > b.floor) { b.y = b.floor; b.vy *= -0.42; b.vx *= 0.62; }
    }
    this.bits = this.bits.filter((b) => b.t < 7);
    for (const d of this.dust) d.t += dt;
    this.dust = this.dust.filter((d) => d.t < 1.6);
  }

  pass(dt) {
    this.flight += dt / FLIGHT;
    const [x, y] = this.place(this.flight);
    const u = this.L.unit;
    if (Math.floor(this.t * 7) !== Math.floor((this.t - dt) * 7)) {
      const n = Math.floor(this.t * 7);
      this.sound.bell([91, 95, 91, 98][n % 4], 0.13, 0, clamp((x / this.L.W) * 1.4 - 0.7, -0.8, 0.8));
    }
    for (let i = 0; i < 2; i++) this.dust.push({ x: x - this.size * (0.3 + Math.random() * 0.2), y: y + this.size * (0.05 + Math.random() * 0.12), t: 0, r: 0.8 + Math.random() * u * 0.035 });
    for (const g of this.left.filter((g) => g.x < x - this.size * 0.3)) {
      this.gifts.push({ kind: g.kind, gx: g.x, gy: g.y, x: g.x, y, y0: y + this.size * 0.1, t: 0, long: 3.4 + Math.random() * 1.6, color: [INK.red, '#3f8f7a', INK.gold, '#6d7fd0'][this.gifts.length % 4] });
      this.sound.puff({ from: 1800, to: 500, q: 2, gain: 0.07, attack: 0.03, decay: 0.25 });
    }
    this.left = this.left.filter((g) => g.x >= x - this.size * 0.3);
    if (this.flight >= 1) this.flight = -1;
  }

  /** Подарки дальше линии y: идущий по двору человек проходит перед ними. */
  drawBehind(ctx, y) {
    for (const g of this.gifts) if (g.gy < y) this.gift(ctx, g);
  }

  draw(ctx, y = -Infinity) {
    for (const d of this.dust) dot(ctx, d.x, d.y + d.t * 9, d.r * (1 - d.t / 1.6), INK.gold);
    if (this.flight >= 0) this.sleigh(ctx);
    for (const g of this.gifts) if (g.gy >= y) this.gift(ctx, g);
    for (const b of this.bits) {
      ctx.globalAlpha = Math.min(1, (7 - b.t) * 2);
      dot(ctx, b.x, b.y - b.r, b.r * 1.12, INK.ink);
      dot(ctx, b.x, b.y - b.r, b.r, INK.orange);
      dot(ctx, b.x - b.r * 0.3, b.y - b.r * 1.35, b.r * 0.25, '#ffd9a0');
      ctx.globalAlpha = 1;
    }
  }

  sleigh(ctx) {
    const [x, y, tilt] = this.place(this.flight);
    const k = this.size / 100;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(k, k);
    // Светлая кайма, потом тёмный силуэт: виден и на ночном небе, и на диске луны.
    for (const [extra, tint] of [[2.6, '#c5d2f6'], [0, null]]) {
      const ink = tint ?? INK.ink;
      const red = tint ?? '#c2382a';
      const wood = tint ?? '#7a3b2c';
      const L = (pts, w, c) => line(ctx, pts, w + extra, c);
      L([[-46, 13], [-20, 14], [-8, 10], [-6, 3]], 1.8, ink);
      L([[-40, 13], [-38, 7]], 1.4, ink);
      L([[-20, 14], [-20, 7]], 1.4, ink);
      const seat = cut([[-47, -7], [-43, 7], [-14, 8], [-9, -1], [-17, 1], [-33, 0], [-38, -9]], 0, 90, 1);
      ctx.fillStyle = wood; ctx.fill(seat);
      if (tint) { ctx.strokeStyle = tint; ctx.lineWidth = extra; ctx.stroke(seat); }
      L([[-37, -6], [-35, 0]], 11, tint ?? '#a2683a');
      L([[-37, -12], [-36, -13]], 3, tint ?? '#a2683a');
      L([[-23, -10], [-22, 0]], 10.5, red);
      L([[-20, -9], [-12, -5]], 4, red);
      L([[-22, -18], [-22, -18.5]], 7, tint ?? '#e8b08c');
      L([[-20.5, -14], [-20, -9]], 5.5, tint ?? INK.cream);
      L([[-24, -21.5], [-19.5, -21]], 2.6, tint ?? INK.cream);
      L([[-23.5, -24], [-21.5, -24.5]], 4, red);
      L([[-12, -5], [10, -4], [30, -5]], 0.7, ink);
      L([[-13, -2], [8, 1], [28, -1]], 0.7, ink);
      [[4, -4, 0.7], [-3, 4, 2.4], [0, 0, 0]].forEach(([dx, dy, phase], i) => this.horse(L, 24 + dx, dy, this.t * 11 + phase, tint ?? [blend(INK.ink, '#5a4a7a', 0.35), blend(INK.ink, '#5a4a7a', 0.2), INK.ink][i]));
      // Дуга с бубенцом: без неё это просто сани.
      ctx.strokeStyle = tint ?? INK.gold;
      ctx.lineWidth = 1.7 + extra * 0.7;
      ctx.beginPath();
      ctx.ellipse(31, -8, 5, 11, 0.12, Math.PI, 0);
      ctx.stroke();
      if (!tint) dot(ctx, 32, -17, 1.4, INK.gold);
    }
    ctx.restore();
  }

  horse(L, x, y, t, color) {
    const s = Math.sin(t);
    const c = Math.cos(t);
    y += s * 1.2;
    L([[x - 9, y], [x + 8, y - 0.5]], 8.4, color);
    L([[x + 9, y - 2], [x + 15, y - 11]], 5.4, color);
    L([[x + 15, y - 11.5], [x + 20.5, y - 8]], 3.6, color);
    L([[x + 14.5, y - 13], [x + 14, y - 15.5]], 1.4, color);
    L([[x + 8, y - 6], [x + 4 - c * 2, y - 9], [x - 1 - c * 2, y - 8]], 1.6, color);
    L([[x - 12, y - 2], [x - 18, y - 3 + s * 2], [x - 23, y + s * 3]], 2.2, color);
    for (const [lx, p] of [[8, 0], [6, 0.8]]) { const a = Math.sin(t + p); L([[x + lx, y + 3], [x + lx + 4 + a * 5, y + 7 - a * 1.5], [x + lx + 3 + a * 9, y + 12 - Math.abs(a) * 2]], 1.8, color); }
    for (const [lx, p] of [[-9, 2.6], [-11, 3.4]]) { const a = Math.sin(t + p); L([[x + lx, y + 2], [x + lx - 2 + a * 4, y + 7], [x + lx - 5 + a * 9, y + 12 - Math.abs(a) * 2]], 1.9, color); }
  }

  gift(ctx, g) {
    const u = this.L.unit;
    const s = u * 0.34;
    ctx.save();
    ctx.translate(g.x, g.y);
    const fade = g.opened ? clamp((4.2 - g.t) * 1.6, 0, 1) : 1;
    ctx.globalAlpha = fade;
    if (!g.landed && !g.opened) ctx.rotate(Math.cos(g.t * 1.9 + g.gx) * 0.12);
    const fold = g.fold ?? 0;
    if (fold < 1) this.canopy(ctx, s, 1 - fold);
    ctx.fillStyle = rgba(INK.night, 0.28);
    if (g.landed || g.opened) { ctx.beginPath(); ctx.ellipse(0, 0, s * 0.72, s * 0.16, 0, 0, TAU); ctx.fill(); }
    // Нетронутый подарок изредка подпрыгивает, чтобы его заметили.
    const hop = g.landed && !g.opened ? Math.max(0, Math.sin(g.t * 2.2 + g.gx)) ** 14 * s * 0.28 : 0;
    ctx.translate(0, -hop);
    if (g.opened) this.surprise(ctx, g, s);
    fill(ctx, box(-s * 0.54, -s * 0.84, s * 1.08, s * 0.86, 0.5, 9, 21), INK.ink);
    fill(ctx, box(-s * 0.48, -s * 0.78, s * 0.96, s * 0.74, 0.5, 9, 22), g.color);
    fill(ctx, box(-s * 0.09, -s * 0.78, s * 0.18, s * 0.74, 0.3, 9, 23), INK.cream);
    ctx.save();
    if (g.opened) {
      const q = Math.min(1, g.t * 3.5);
      ctx.translate(s * 0.6 * q, -s * (0.8 + 0.5 * Math.sin(q * Math.PI)) + s * 0.75 * q * q);
      ctx.rotate(q * 1.3);
    } else ctx.translate(0, -s * 0.8);
    fill(ctx, box(-s * 0.6, -s * 0.2, s * 1.2, s * 0.28, 0.4, 9, 24), INK.ink);
    fill(ctx, box(-s * 0.54, -s * 0.15, s * 1.08, s * 0.19, 0.4, 9, 25), blend(g.color, '#ffffff', 0.18));
    for (const d of [-1, 1]) { ctx.strokeStyle = INK.cream; ctx.lineWidth = s * 0.1; ctx.beginPath(); ctx.ellipse(d * s * 0.17, -s * 0.28, s * 0.17, s * 0.1, d * 0.5, 0, TAU); ctx.stroke(); }
    ctx.restore();
    ctx.restore();
  }

  canopy(ctx, s, open) {
    const top = -s * 3.6 * (0.4 + 0.6 * open);
    const half = s * 1.35 * open;
    const rim = top + s * 1.0 * open;
    ctx.strokeStyle = INK.cream;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const k of [-1, -0.34, 0.34, 1]) { ctx.moveTo(k * half, rim); ctx.lineTo(0, -s * 0.9); }
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const [a, b] = [-1 + i * 0.5, -0.5 + i * 0.5];
      ctx.fillStyle = i % 2 ? INK.cream : INK.red;
      ctx.beginPath();
      ctx.moveTo(a * half, rim);
      ctx.quadraticCurveTo(a * half * 0.95, top + s * 0.1, 0, top);
      ctx.quadraticCurveTo(b * half * 0.95, top + s * 0.1, b * half, rim);
      ctx.quadraticCurveTo(((a + b) / 2) * half, rim - s * 0.22, a * half, rim);
      ctx.fill();
    }
  }

  surprise(ctx, g, s) {
    const t = g.t;
    if (g.kind === 'hare') {
      const pop = 1 - Math.exp(-t * 7) * Math.cos(t * 13);
      const y = -s * 0.7 - pop * s * 1.15;
      ctx.save();
      ctx.rotate(Math.sin(t * 6) * 0.1 * Math.exp(-t * 0.8));
      const coil = Array.from({ length: 13 }, (_, k) => [(k % 2 ? 1 : -1) * s * 0.16, -s * 0.5 + (y + s * 0.5) * (k / 12)]);
      line(ctx, coil, s * 0.07, INK.snowMid);
      for (const d of [-1, 1]) {
        line(ctx, [[d * s * 0.15, y - s * 0.3], [d * s * (0.22 + Math.sin(t * 5) * 0.05), y - s * 0.95]], s * 0.25, INK.ink);
        line(ctx, [[d * s * 0.15, y - s * 0.3], [d * s * (0.22 + Math.sin(t * 5) * 0.05), y - s * 0.95]], s * 0.18, '#fffaf0');
      }
      dot(ctx, 0, y, s * 0.42, INK.ink);
      dot(ctx, 0, y, s * 0.38, '#fffaf0');
      for (const d of [-1, 1]) { dot(ctx, d * s * 0.14, y - s * 0.05, s * 0.05, INK.ink); dot(ctx, d * s * 0.23, y + s * 0.1, s * 0.07, '#f0a08c'); }
      dot(ctx, 0, y + s * 0.07, s * 0.05, INK.red);
      ctx.restore();
    } else if (g.kind === 'bird') {
      const q = t / 4.2;
      const x = s * (0.6 * Math.sin(t * 2.2) + q * 9);
      const y = -s * (0.8 + q * 17);
      const flap = Math.sin(t * 24);
      for (const [r, c] of [[1.14, INK.ink], [1, null]]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(r, r);
        ctx.fillStyle = c ?? '#59638f';
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.42, s * 0.3, -0.3, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.05); ctx.lineTo(-s * 0.45, -flap * s * 0.75); ctx.lineTo(s * 0.18, -s * 0.05); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-s * 0.3, 0); ctx.lineTo(-s * 0.8, s * 0.2); ctx.lineTo(-s * 0.7, -s * 0.05); ctx.fill();
        if (!c) { ctx.fillStyle = '#e0503c'; ctx.beginPath(); ctx.ellipse(s * 0.12, s * 0.06, s * 0.28, s * 0.23, -0.3, 0, TAU); ctx.fill(); }
        dot(ctx, s * 0.32, -s * 0.2, s * 0.19, INK.ink);
        line(ctx, [[s * 0.48, -s * 0.18], [s * 0.6, -s * 0.13]], s * 0.08, INK.gold);
        ctx.restore();
      }
    } else if (t < 1.4) {
      glow(ctx, 0, -s * 0.8, s * 2 * (1 - t / 1.4), INK.gold, 0.8);
      ctx.strokeStyle = '#ffeab8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) { const a = -Math.PI * (0.15 + 0.7 * ((i + 0.5) / 18)); const f = s * (0.5 + ((t * 2.4 + i * 0.37) % 1) * 1.6); ctx.moveTo(Math.cos(a) * f, -s * 0.8 + Math.sin(a) * f); ctx.lineTo(Math.cos(a) * (f + s * 0.25), -s * 0.8 + Math.sin(a) * (f + s * 0.25)); }
      ctx.stroke();
    }
  }
}
