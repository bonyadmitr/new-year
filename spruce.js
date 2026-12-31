import { INK, TAU, blend, clamp, cut, dot, fill, hash, line, nick, patch, random, rgba, soft } from './print.js?v=ba7f894e';
import { cap } from './paint-near.js?v=ba7f894e';

const TONES = ['#122444', '#1b4053', '#2b6167'];
/** Ярусы от макушки к земле: настоящая ель растёт неровно, где-то ветки теснятся, где-то просвет. */
const TIERS = [
  { t: 0.055, left: 0.9, right: 0.8 },
  { t: 0.12, left: 1, right: 0.7 }, { t: 0.19, left: 0.75, right: 1.1 }, { t: 0.29, left: 1.12, right: 0.9 },
  { t: 0.36, left: 0.7, right: 1.12 }, { t: 0.47, left: 1.08, right: 0.78 }, { t: 0.57, left: 0.82, right: 1.14 },
  { t: 0.68, left: 1.12, right: 0.92 }, { t: 0.77, left: 0.88, right: 1.08 }, { t: 0.9, left: 1.1, right: 0.98 },
];
const REST = 45;
const SNOWFALL = 70;

/** Ёлка: каждая лапа и каждая подушка снега на ней живут отдельно. */
export class Spruce {
  constructor(parent, layout, { drop }) {
    const { x, base, h } = layout.spruce;
    Object.assign(this, { x, base, h, drop });
    this.sheet = patch(parent, layout, { x: x - h * 0.44, y: base - h * 1.09, w: h * 0.88, h: h * 1.18 });
    this.rnd = random(29);
    this.boughs = TIERS.flatMap((tier, i) => this.tier(tier, i));
    this.boughs.sort((a, b) => (a.layer > 0) - (b.layer > 0) || b.t - a.t || a.depth - b.depth);
    this.pillows = this.boughs.flatMap((b) => b.pillows);
    this.twigs = this.boughs.filter((b) => b.layer > 0).flatMap((b) => b.lights.map((q) => ({ x: 0, y: 0, bough: b, q })));
    this.toys = this.hang();
    this.draw();
  }

  trunk(t) { return this.x + this.h * 0.014 * Math.sin(t * 3.4 + 0.4); }

  tier({ t, left, right }, i) {
    const { h, rnd, base } = this;
    const reach = h * (0.05 + 0.31 * t ** 0.82);
    const count = 5 + Math.round(t * 6);
    return Array.from({ length: count }, (_, k) => {
      const around = ((k + 0.5 + (rnd() - 0.5) * 0.5) / count) * TAU + i * 0.9;
      const aside = Math.cos(around);
      const depth = Math.sin(around);
      const side = aside < 0 ? -1 : 1;
      const layer = depth < -0.35 ? 0 : depth < 0.4 ? 1 : 2;
      const len = reach * (0.42 + 0.58 * Math.abs(aside)) * (side < 0 ? left : right) * (0.86 + rnd() * 0.24);
      return this.bough({
        t, layer, depth, side, len, i: i * 20 + k,
        x: this.trunk(t), y: base - h * (0.99 - 0.93 * t) + depth * h * 0.012,
        droop: 0.2 + t * 0.2 + Math.max(0, depth) * (1 - Math.abs(aside)) * 1.1,
      });
    });
  }

  /** Хребет лапы: от ствола вниз, а кончик снова смотрит вверх. */
  spine(b, q) { return [b.side * b.len * q, b.len * b.droop * (1.75 * q - 1.15 * q ** 3)]; }

  bough(b) {
    const { h, rnd } = this;
    const hang = h * (0.022 + 0.03 * b.t);
    const thick = h * (0.008 + 0.008 * b.t);
    const fingers = Math.max(4, Math.round(b.len / (h * 0.026)));
    const pts = [[0, -thick]];
    for (let k = 1; k <= fingers; k++) {
      const [px, py] = this.spine(b, (k - 0.4) / fingers);
      pts.push([px, py - thick * (0.7 + rnd() * 0.9)], [px + b.side * thick * 0.8, py - thick * 0.25]);
    }
    const [ex, ey] = this.spine(b, 1);
    pts.push([ex + b.side * h * 0.016, ey - h * 0.011]);
    b.marks = new Path2D();
    b.shade = new Path2D();
    for (let k = fingers; k >= 1; k--) {
      const q = (k - 0.35) / fingers;
      const [px, py] = this.spine(b, q);
      const long = hang * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.18 + q * 0.72))) * (0.7 + rnd() * 0.55);
      const lean = b.side * long * (0.25 + 0.5 * q);
      pts.push([px + lean, py + long]);
      const [nx, ny] = this.spine(b, (k - 0.85) / fingers);
      pts.push([nx + lean * 0.3, ny + long * 0.34]);
      const angle = Math.atan2(long, lean);
      if (rnd() < 0.75) nick(b.marks, px + lean * 0.42, py + long * 0.42, long * 0.85, angle, long * 0.055 + 0.25);
      if (rnd() < 0.5) nick(b.shade, px + lean * 0.3 + b.side, py + long * 0.62, long * 0.6, angle, long * 0.08 + 0.3);
    }
    pts.push([0, thick * 1.4]);
    b.path = cut(pts, 0.35, 12);
    b.tone = blend(TONES[b.layer], b.side > 0 ? '#4a8b86' : '#1c3a5a', rnd() * 0.22);
    b.angle = b.speed = 0;
    b.lights = [0.5, 0.92].filter(() => rnd() < 0.62);
    b.pillows = this.pile(b);
    return b;
  }

  pile(b) {
    const { h, rnd } = this;
    if (!b.layer) return [];
    const spots = b.len > h * 0.2 ? [0.48 + rnd() * 0.08, 0.88] : [0.66 + rnd() * 0.22];
    return spots.filter((q) => rnd() < (q < 0.6 ? 0.6 : 0.86)).map((q) => {
      const w = clamp(b.len * (0.3 + rnd() * 0.16), h * 0.036, h * 0.092);
      const tall = w * (0.4 + rnd() * 0.14);
      const steps = 9;
      const [cx, cy] = this.spine(b, q);
      // Подушка лежит положе самой ветки, иначе снег выглядит приклеенным.
      const near = (k) => {
        const [px, py] = this.spine(b, clamp(q + ((k / steps) * 2 - 1) * (w / b.len) * 0.62, 0.02, 1.06));
        return [px, cy + (py - cy) * 0.6];
      };
      const pts = [];
      for (let k = 0; k <= steps; k++) {
        const [px, py] = near(k);
        pts.push([px - cx, py - cy - tall * (0.12 + Math.sin((k / steps) * Math.PI) ** 0.7) * (0.84 + rnd() * 0.3)]);
      }
      for (let k = steps; k >= 0; k--) {
        const [px, py] = near(k);
        pts.push([px - cx, py - cy + tall * 0.22 * Math.sin((k / steps) * Math.PI) * (0.5 + rnd())]);
      }
      const under = new Path2D();
      nick(under, b.side * w * 0.04, -tall * 0.1, w * 1.05, Math.atan2(near(9)[1] - near(3)[1], near(9)[0] - near(3)[0]), tall * 0.13);
      return { bough: b, q, w, tall, path: soft(pts), under, amount: 1, bare: 0 };
    });
  }

  hang() {
    const colors = [INK.red, INK.gold, '#e8e4f4', INK.orange, INK.red, INK.gold, '#7fb6d8', INK.red];
    const tips = this.boughs.filter((b) => b.layer === 2 || (b.layer === 1 && b.t > 0.3));
    return colors.map((color, i) => ({ bough: tips[Math.floor(((i + 0.5) / colors.length) * tips.length)], q: 0.9, color, kind: i % 3 === 2 ? 'icicle' : 'ball' }));
  }

  /** Точка на лапе с учётом того, как она сейчас качнулась. */
  point(b, q) {
    const [px, py] = this.spine(b, q);
    const c = Math.cos(b.angle);
    const s = Math.sin(b.angle);
    return [b.x + px * c - py * s, b.y + px * s + py * c];
  }

  hit(x, y) {
    const down = (y - (this.base - this.h)) / this.h;
    return down > 0 && down < 1.02 && Math.abs(x - this.x) < this.h * (0.05 + 0.33 * down ** 0.82);
  }

  /** Стряхивает ровно те подушки, до которых дотронулись; возвращает, сколько упало. */
  shake(x, y, reach) {
    let fell = 0;
    for (const p of this.pillows) {
      const [px, py] = this.point(p.bough, p.q);
      if (p.amount < 0.3 || Math.hypot(px - x, py - p.tall * 0.4 - y) > reach + p.w * 0.45) continue;
      this.drop(px, py - p.tall * 0.4, p.w, p.tall * p.amount);
      p.amount = 0;
      p.bare = 0;
      p.bough.speed -= p.bough.side * 3.4;
      fell++;
    }
    for (const b of this.boughs) {
      const [px, py] = this.point(b, 0.8);
      if (Math.hypot(px - x, py - y) < reach * 1.3) b.speed += b.side * (fell ? -0.6 : 1.1);
    }
    return fell;
  }

  update(dt) {
    let moving = false;
    for (const b of this.boughs) {
      const load = b.pillows.reduce((s, p) => s + 1 - p.amount, 0);
      const goal = -b.side * load * 0.045;
      if (Math.abs(b.speed) < 0.004 && Math.abs(b.angle - goal) < 0.002) continue;
      b.speed += ((goal - b.angle) * 110 - b.speed * 5.5) * dt;
      b.angle = clamp(b.angle + b.speed * dt, -0.4, 0.4);
      moving = true;
    }
    for (const p of this.pillows) {
      if (p.amount >= 1) continue;
      p.bare += dt;
      if (p.bare < REST) continue;
      const before = Math.floor(p.amount * 24);
      p.amount = Math.min(1, p.amount + dt / SNOWFALL);
      if (Math.floor(p.amount * 24) !== before) moving = true;
    }
    if (moving) this.draw();
  }

  draw() {
    const { ctx } = this.sheet;
    const { x, base, h } = this;
    this.sheet.clear();
    ctx.globalAlpha = 0.55;
    fill(ctx, cut([[x - h * 0.36, base + h * 0.02], [x, base - h * 0.045], [x + h * 0.38, base + h * 0.02], [x, base + h * 0.05]], 1.4, 14, 5), INK.snowDeep);
    ctx.globalAlpha = 1;
    let bare = true;
    for (const b of this.boughs) {
      if (b.layer && bare) { bare = false; this.stem(ctx); }
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      fill(ctx, b.path, b.tone);
      if (b.layer) {
        fill(ctx, b.marks, blend(b.tone, '#9fd0bf', b.layer === 2 ? 0.42 : 0.26));
        fill(ctx, b.shade, rgba(TONES[0], 0.55));
      }
      for (const p of b.pillows) {
        if (p.amount < 0.02) continue;
        ctx.save();
        ctx.translate(...this.spine(b, p.q));
        const s = p.amount ** 0.6;
        ctx.scale(0.35 + 0.65 * s, s);
        fill(ctx, p.path, b.layer === 2 ? '#dfe8fb' : '#b4c3ec');
        fill(ctx, p.under, rgba(INK.snowDeep, 0.65));
        ctx.restore();
      }
      ctx.restore();
    }
    for (const w of this.twigs) [w.x, w.y] = this.point(w.bough, w.q);
    for (const toy of this.toys) this.toy(ctx, toy);
    this.star(ctx);
    cap(ctx, x - h * 0.2, base + h * 0.03, h * 0.42, h * 0.035, 2);
  }

  stem(ctx) {
    const { h, base } = this;
    const pts = [];
    for (let k = 0; k <= 10; k++) pts.push([this.trunk(k / 10) + h * (0.004 + 0.018 * (k / 10)), base - h * (1 - k / 10)]);
    for (let k = 10; k >= 0; k--) pts.push([this.trunk(k / 10) - h * (0.004 + 0.018 * (k / 10)), base - h * (1 - k / 10)]);
    fill(ctx, cut(pts, 0.8, 10, 9), '#33233f');
    const bark = new Path2D();
    for (let k = 1; k < 26; k++) nick(bark, this.trunk(k / 26) + (hash(k) - 0.5) * h * 0.02 * (k / 26), base - h * (1 - k / 26), h * 0.022, 1.35, 0.6);
    fill(ctx, bark, '#7a5560');
  }

  toy(ctx, { bough, q, color, kind }) {
    const [px, py] = this.point(bough, q);
    const r = this.h * 0.021;
    const y = py + this.h * 0.03;
    line(ctx, [[px, py], [px, y]], 0.9, INK.cream);
    if (kind === 'icicle') {
      fill(ctx, cut([[px - r * 0.55, y], [px + r * 0.55, y], [px + r * 0.1, y + r * 3.4]], 0.3, 6, 7), color);
      return;
    }
    dot(ctx, px, y + r, r * 1.08, INK.ink);
    dot(ctx, px, y + r, r * 0.94, color);
    line(ctx, [[px - r * 0.8, y + r * 1.1], [px + r * 0.8, y + r * 0.95]], r * 0.26, INK.cream);
    dot(ctx, px - r * 0.32, y + r * 0.55, r * 0.2, '#ffffff');
  }

  /** Звезда сидит криво: её каждый год поправляют. */
  star(ctx) {
    const { h, base } = this;
    const x = this.trunk(0) + h * 0.004;
    const y = base - h * 1.012;
    const pts = Array.from({ length: 10 }, (_, k) => {
      const a = (k / 10) * TAU - Math.PI / 2 + 0.24;
      const r = h * (k % 2 ? 0.018 : 0.044);
      return [x + Math.cos(a) * r, y + Math.sin(a) * r];
    });
    fill(ctx, cut(pts, 0.3, 20, 11), INK.red);
    dot(ctx, x, y, h * 0.009, INK.gold);
  }
}
