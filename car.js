import { INK, TAU, clamp, cut, fill, glow, hash, hatch, nick, patch, random, rgba } from './print.js?v=0a5ce89f';

const COLS = 26;
const ROWS = 9;
const ENOUGH = 0.72;
const CLEAN_FOR = 70;
const GETS_DIRTY = 45;

/** Грязь на машине: настоящий слой, палец стирает его там, где прошёл. Тонкой линией можно писать. */
export class Car {
  constructor(parent, layout, { sound, onClean }) {
    this.car = layout.car;
    const { x, w, base, shape } = this.car;
    Object.assign(this, { sound, onClean, shape });
    this.sheet = patch(parent, layout, { x: x - 4, y: base - shape.h - 4, w: w + 8, h: shape.h + 8 });
    this.brush = clamp(shape.h * 0.17, 8, 17);
    this.t = 0;
    this.shine = -1;
    this.level = 1;
    this.smear();
  }

  /** Клетки, по которым считается, сколько уже отмыто. */
  smear() {
    const { ctx } = this.sheet;
    const { x, w, base, shape: { h, body, glass, at } } = this.car;
    this.sheet.clear();
    this.left = new Set();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const px = (c + 0.5) / COLS;
      const py = 0.1 + ((r + 0.5) / ROWS) * 0.74;
      const cabin = px > 0.31 && px < 0.75;
      if (py > (cabin ? 0.1 : 0.45) && !(py > 0.7 && (Math.abs(px - 0.2) < 0.08 || Math.abs(px - 0.79) < 0.08))) this.left.add(r * COLS + c);
    }
    this.total = this.left.size;

    const rnd = random(61);
    ctx.save();
    ctx.globalAlpha = 0.95;
    fill(ctx, body, '#58495a');
    ctx.globalAlpha = 0.45;
    ctx.globalCompositeOperation = 'destination-out';
    fill(ctx, glass, '#000');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = 1;
    hatch(ctx, { x, y: base - h, w, h, gap: 4, len: 20, width: 1, color: '#3d3044', alpha: 0.8, seed: 9, density: (_, py) => 0.25 + 0.6 * ((py - base + h) / h) });
    const splash = new Path2D();
    for (let i = 0; i < 90; i++) {
      const wheel = i % 2 ? 0.2 : 0.79;
      const far = rnd() ** 1.4;
      const [px, py] = at(wheel + (rnd() - 0.5) * 0.5 * far, 0.9 - rnd() * 0.55 * (1 - far * 0.5));
      nick(splash, px, py, h * (0.03 + rnd() * 0.1), -0.5 + rnd(), h * (0.012 + rnd() * 0.022));
    }
    fill(ctx, splash, '#30253a');
    const salt = new Path2D();
    for (let i = 0; i < 46; i++) nick(salt, ...at(rnd(), 0.42 + rnd() * 0.35), h * (0.05 + rnd() * 0.16), 0.05, 0.9);
    fill(ctx, salt, rgba('#cfc4cb', 0.42));
    ctx.globalCompositeOperation = 'destination-out';
    ctx.translate(...at(0.27, 0.6));
    ctx.rotate(-0.035);
    ctx.font = `${h * 0.29}px "Marck Script", cursive`;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    // Водили пальцем, а не пером: линия толще шрифтовой.
    ctx.lineWidth = h * 0.007;
    ctx.lineJoin = 'round';
    ctx.strokeText('помой меня', 0, 0, w * 0.52);
    ctx.fillText('помой меня', 0, 0, w * 0.52);
    ctx.restore();
  }

  get dirty() { return this.level > 0.6 && this.left.size > 0; }

  hit(x, y) {
    const { x: cx, w, base, shape: { h } } = this.car;
    const [px, py] = [(x - cx) / w, (y - base + h) / h];
    return px > 0 && px < 1 && py < 1 && py > (px > 0.3 && px < 0.76 ? 0.08 : 0.43);
  }

  wipe(x0, y0, x1, y1) {
    if (!this.dirty) return;
    const { ctx } = this.sheet;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineWidth = this.brush;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 + 0.1, y1);
    ctx.stroke();
    ctx.restore();
    const { x, w, base, shape: { h } } = this.car;
    const reach = this.brush * 0.62;
    for (const i of this.left) {
      const px = x + (((i % COLS) + 0.5) / COLS) * w;
      const py = base - h + (0.1 + ((Math.floor(i / COLS) + 0.5) / ROWS) * 0.74) * h;
      const [dx, dy] = [x1 - x0, y1 - y0];
      const q = clamp(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      if (Math.hypot(px - x0 - dx * q, py - y0 - dy * q) < reach) this.left.delete(i);
    }
    this.squeak(Math.hypot(x1 - x0, y1 - y0));
    if (1 - this.left.size / this.total > ENOUGH) this.finish();
  }

  squeak(moved) {
    if (moved < 2 || this.t < (this.quiet ?? 0)) return;
    this.quiet = this.t + 0.07;
    this.sound.puff({ from: 1500 + Math.random() * 900, to: 900, q: 1.6, gain: 0.12, attack: 0.012, decay: 0.07 });
    if (Math.random() < 0.3) this.sound.tone({ from: 760 + Math.random() * 240, to: 1080 + Math.random() * 320, gain: 0.035, attack: 0.02, decay: 0.09, type: 'triangle' });
  }

  finish() {
    this.left.clear();
    this.leaving = true;
    this.shine = 0;
    this.clean = 0;
    const at = this.sound.ctx?.currentTime ?? 0;
    for (const [d, long] of [[0.55, 0.09], [0.72, 0.24]]) for (const f of [415, 523]) this.sound.tone({ from: f, gain: 0.07, attack: 0.012, decay: long, type: 'square', when: at + d });
    [84, 88, 91, 96].forEach((n, i) => this.sound.bell(n, 0.35, at + i * 0.07));
    this.onClean();
  }

  update(dt) {
    this.t += dt;
    if (this.shine >= 0 && (this.shine += dt) > 2.4) this.shine = -1;
    const before = this.level;
    if (this.leaving) {
      this.level = Math.max(0, this.level - dt * 2.4);
      if (!this.level) { this.leaving = false; this.smear(); this.left.clear(); }
    } else if (this.level < 1 && (this.clean += dt) > CLEAN_FOR) {
      if (!this.level) this.smear();
      this.level = Math.min(1, this.level + dt / GETS_DIRTY);
    }
    if (this.level !== before) this.sheet.canvas.style.opacity = this.level;
  }

  /** Вымытая машина блестит: по кузову пробегает блик, фары моргают. */
  draw(ctx) {
    if (this.shine < 0) return;
    const { x, w, base, shape: { h, body, at } } = this.car;
    const t = this.shine;
    ctx.save();
    ctx.clip(body);
    for (const [wait, wide] of [[0.15, 0.09], [0.32, 0.035]]) {
      const q = (t - wait) / 0.95;
      if (q < 0 || q > 1) continue;
      const cx = x + (q * 1.4 - 0.2) * w;
      fill(ctx, cut([[cx, base - h], [cx + w * wide, base - h], [cx + w * (wide - 0.13), base], [cx - w * 0.13, base]], 0.6, 14, 3), 'rgba(255,255,255,0.8)');
    }
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const q = (t - 0.5 - i * 0.18) / 0.6;
      if (q < 0 || q > 1) continue;
      const [sx, sy] = at(0.1 + hash(i + 3) * 0.8, 0.15 + hash(i + 8) * 0.5);
      const r = h * 0.17 * Math.sin(q * Math.PI);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) ctx.lineTo(sx + Math.cos((k * TAU) / 8) * (k % 2 ? r * 0.2 : r), sy + Math.sin((k * TAU) / 8) * (k % 2 ? r * 0.2 : r));
      ctx.fill();
    }
    if (t > 0.55 && Math.floor((t - 0.55) * 6) % 2 === 0 && t < 1.5) glow(ctx, ...at(0.98, 0.54), h * 1.1, INK.gold, 0.95);
  }
}
