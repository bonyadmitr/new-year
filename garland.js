import { INK, TAU, blend, clamp, glow, hash } from './print.js?v=0a5ce89f';
import { bulbSize } from './layout.js?v=0a5ce89f';

const COLORS = ['#ff5a3c', '#ffc648', '#58c98a', '#6cb8ff'];
/** В долях этажа: заданная в точках, на маленьком экране она растягивала бы провод до самого табло. */
const GRAVITY = 22;
const STEP = 1 / 60;
/** Лампочек в секунду пробегает вспышка. */
const WAVE = 15;

/** Режимы старых гирлянд с коробочкой: яркость лампы i в момент t. */
const MODES = [
  (i, t) => ((i + Math.floor(t * 4.2)) % 4 === 0 ? 1 : 0.1),
  (i, t) => (0.5 + 0.5 * Math.sin(i * 0.55 - t * 3.6)) ** 2,
  (i, t) => Math.max(0, Math.sin(t * 1.5 + (i % 4) * (Math.PI / 2))) ** 0.7,
  (i, t) => (hash(i * 13 + Math.floor(t * 3 + hash(i) * 5)) > 0.45 ? 1 : 0.12),
  () => 0.95,
];

export class Garland {
  constructor(layout, { still, twigs }) {
    const { wire, unit: u } = layout;
    this.u = u;
    this.size = bulbSize(u);
    this.still = still;
    this.on = false;
    this.mode = -1;
    this.t = 0;
    this.rope = [];
    this.bulbs = [];
    wire.points.slice(1).forEach(([bx, by], s) => {
      const [ax, ay] = wire.points[s];
      const dist = Math.hypot(bx - ax, by - ay);
      const bare = s === wire.bare;
      const n = bare ? 2 : Math.max(4, Math.round(dist / clamp(u * wire.gap, 21, 62)));
      const sag = bare ? 0 : wire.sag;
      const len = (dist * (1 + sag * sag * 2.67)) / n;
      if (s === wire.cord.span) this.knot = this.rope.length + Math.round(n * wire.cord.at) - (s ? 1 : 0);
      for (let i = s ? 1 : 0; i <= n; i++) {
        const t = i / n;
        const x = ax + (bx - ax) * t;
        const y = ay + (by - ay) * t + Math.sin(t * Math.PI) * dist * sag;
        const pin = i === 0 || i === n;
        const p = { x, y, px: x, py: y, pin, bare, len };
        this.rope.push(p);
        if (!pin && !bare && p !== this.rope[this.knot]) this.bulbs.push({ p, angle: 0, speed: 0, level: 0, color: COLORS[this.bulbs.length % 4] });
      }
    });
    const k = this.rope[this.knot];
    this.cordSeg = u * 0.17;
    this.cord = Array.from({ length: wire.cord.links }, (_, i) => ({ x: k.x, y: k.y + i * this.cordSeg, px: k.x, py: k.y + i * this.cordSeg }));
    this.twigs = twigs.map((p, i) => Object.assign(p, { level: 0, color: COLORS[(i * 7) % 4] }));
    this.hand = null;
    this.wave = null;
    for (let i = 0; i < 240; i++) this.step(STEP);
  }

  get handle() { return this.cord[this.cord.length - 1]; }

  nearHandle(x, y, slack) {
    const h = this.handle;
    return Math.hypot(x - h.x, y - h.y - this.u * 0.08) < this.u * 0.22 + slack;
  }

  grab(x, y) {
    const h = this.handle;
    this.hand = { x, y, dx: h.x - x, dy: h.y - y, restY: h.y, pulled: false };
  }

  drag(x, y) {
    const { hand } = this;
    Object.assign(hand, { x, y });
    if (!hand.pulled && y + hand.dy - hand.restY > this.u * 0.3) { hand.pulled = true; return true; }
    return false;
  }

  /** Короткое касание без рывка тоже щёлкает выключателем. */
  release() {
    const { pulled } = this.hand;
    this.hand = null;
    this.handle.py = this.handle.y + this.u * 0.05;
    return !pulled;
  }

  toggle(on = !this.on) {
    if (on && !this.on) this.mode = (this.mode + 1) % MODES.length;
    this.on = on;
    this.t = 0;
  }

  /** Лампочка под пальцем или -1. */
  at(x, y, slack) {
    let best = -1;
    let near = this.size * 1.5 + slack;
    this.bulbs.forEach((b, i) => {
      const d = Math.hypot(x - b.p.x + Math.sin(b.angle) * this.size * 2, y - b.p.y - Math.cos(b.angle) * this.size * 2);
      if (d < near) { near = d; best = i; }
    });
    return best;
  }

  /** Щелчок по лампочке: от неё в обе стороны бежит вспышка, а за ней огни мигают уже по-новому. */
  flick(i) {
    const before = this.on ? this.mode : -1;
    this.mode = (this.mode + 1) % MODES.length;
    this.on = true;
    this.wave = { from: i, before, t: 0 };
    this.bulbs[i].speed += (Math.random() < 0.5 ? -1 : 1) * 9;
  }

  nudge() {
    this.handle.px = this.handle.x - this.u * 0.07;
    this.handle.py = this.handle.y - this.u * 0.04;
  }

  /** Толкает лампочки рядом с указателем. */
  brush(x, y, vx) {
    const reach = this.u * 0.36;
    for (const b of this.bulbs) {
      const d = Math.hypot(b.p.x - x, b.p.y + this.size * 1.6 - y);
      if (d > reach) continue;
      const k = 1 - d / reach;
      b.speed += clamp(vx, -900, 900) * 0.012 * k;
      b.p.px -= clamp(vx, -900, 900) * 0.0016 * k;
    }
  }

  /** Шаг постоянный: с шагом в целый кадр провод при 30 кадрах в секунду провисал вдвое сильнее, до самого табло. */
  update(dt) {
    for (let i = Math.max(1, Math.round(dt / STEP)); i > 0; i--) this.step(STEP);
  }

  step(dt) {
    const { rope, cord } = this;
    this.t += dt;
    if (this.wave && (this.wave.t += dt) * WAVE > this.bulbs.length + 2) this.wave = null;
    const move = (p) => {
      const vx = (p.x - p.px) * 0.985;
      const vy = (p.y - p.py) * 0.985;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + GRAVITY * this.u * dt * dt;
    };
    const wind = this.still ? 0 : Math.sin(this.t * 0.8) * 3.5 + Math.sin(this.t * 2.1) * 2;
    for (const p of rope) if (!p.pin) { move(p); p.x += wind * dt * 0.35; }
    for (let i = 1; i < cord.length; i++) move(cord[i]);
    if (this.hand) {
      const h = this.handle;
      const { hand } = this;
      const reach = cord.length * this.cordSeg + this.u * 0.75;
      const k = rope[this.knot];
      let tx = hand.x + hand.dx;
      let ty = hand.y + hand.dy;
      const d = Math.hypot(tx - k.x, ty - k.y);
      if (d > reach) { tx = k.x + ((tx - k.x) * reach) / d; ty = k.y + ((ty - k.y) * reach) / d; }
      h.x = tx; h.y = ty;
    }
    for (let n = 0; n < 14; n++) {
      const k = rope[this.knot];
      const c0 = cord[0];
      // Шнурок лёгкий: он тянет провод за собой, только когда за него дёргают.
      const pull = this.hand ? 0.3 : 0.04;
      const ex = c0.x - k.x;
      const ey = c0.y - k.y;
      k.x += ex * pull; k.y += ey * pull;
      c0.x = k.x; c0.y = k.y;
      const link = (list) => {
        for (let i = 1; i < list.length; i++) {
          const a = list[i - 1];
          const b = list[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1;
          const off = (d - (b.len ?? this.cordSeg)) / d;
          const fa = a.pin ? 0 : b.pin ? 1 : 0.5;
          const fb = b.pin || (this.hand && b === this.handle) ? 0 : 1 - fa;
          a.x += dx * off * fa; a.y += dy * off * fa;
          b.x -= dx * off * fb; b.y -= dy * off * fb;
        }
      };
      link(rope);
      link(cord);
    }
    this.bulbs.forEach((b, i) => {
      const jerk = (b.p.x - b.p.px) / dt;
      b.speed += (-Math.sin(b.angle) * 60 - b.speed * 1.8 - jerk * 0.05) * dt;
      b.angle = clamp(b.angle + b.speed * dt, -1.5, 1.5);
      this.warm(b, i, dt);
    });
    this.twigs.forEach((b, i) => this.warm(b, i * 3, dt));
  }

  /** Нить накала греется быстро, остывает медленнее. */
  warm(b, i, dt) {
    const glows = (mode) => (mode < 0 ? 0 : MODES[mode](i, this.still ? 1 : this.t));
    let goal = this.on ? glows(this.mode) : 0;
    if (this.wave && b.p) {
      const ahead = Math.abs(i - this.wave.from) - this.wave.t * WAVE;
      if (ahead > 0) goal = glows(this.wave.before);
      else if (ahead > -2.2) goal = 1.35;
    }
    b.level += (goal - b.level) * Math.min(1, dt * (goal > b.level ? 18 : 9));
  }

  draw(ctx) {
    const { rope, cord, u } = this;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = INK.ink;
    ctx.lineWidth = Math.max(1.3, u * 0.032);
    ctx.beginPath();
    rope.forEach((p, i) => {
      if (!i || p.bare) { ctx.moveTo(p.x, p.y); return; }
      if (p.pin) { ctx.lineTo(p.x, p.y); return; }
      const next = rope[i + 1];
      ctx.quadraticCurveTo(p.x, p.y, (p.x + next.x) / 2, (p.y + next.y) / 2);
    });
    ctx.stroke();
    const { size } = this;
    for (const b of this.bulbs) this.bulb(ctx, b, size);
    for (const b of this.twigs) {
      ctx.globalAlpha = 0.35 + 0.65 * Math.min(1, b.level);
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, size * 0.5, 0, TAU);
      ctx.fill();
      if (b.level > 0.05) this.shine(ctx, b.x, b.y, b, size * 0.62);
    }
    ctx.globalAlpha = 1;

    ctx.strokeStyle = INK.cream;
    ctx.lineWidth = Math.max(1.2, u * 0.026);
    ctx.beginPath();
    cord.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y));
    ctx.stroke();
    const h = this.handle;
    const q = cord[cord.length - 2];
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(Math.atan2(h.y - q.y, h.x - q.x) - Math.PI / 2);
    const r = u * 0.125;
    ctx.fillStyle = INK.red;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, 0);
    ctx.quadraticCurveTo(-r * 1.25, r * 1.5, -r * 0.7, r * 2.3);
    ctx.lineTo(r * 0.7, r * 2.3);
    ctx.quadraticCurveTo(r * 1.25, r * 1.5, r * 0.45, 0);
    ctx.fill();
    ctx.fillStyle = INK.cream;
    ctx.fillRect(-r * 0.95, r * 1.25, r * 1.9, r * 0.28);
    ctx.restore();
  }

  bulb(ctx, b, size) {
    const { p, color, level } = b;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(b.angle);
    const glass = new Path2D();
    glass.moveTo(-size * 0.5, size * 0.8);
    glass.bezierCurveTo(-size * 1.35, size * 1.9, -size * 0.75, size * 3, 0, size * 3.5);
    glass.bezierCurveTo(size * 0.75, size * 3, size * 1.35, size * 1.9, size * 0.5, size * 0.8);
    ctx.fillStyle = ctx.strokeStyle = INK.ink;
    ctx.lineWidth = Math.max(1.2, size * 0.24);
    ctx.stroke(glass);
    ctx.fillRect(-size * 0.5, -size * 0.25, size, size * 1.25);
    // Погасшая лампочка цветная, но тёмная: видно, что она есть и что она не горит.
    ctx.fillStyle = blend(color, INK.night, 0.42 * (1 - Math.min(1, level)));
    ctx.fill(glass);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(-size * 0.4, size * 1.75, size * 0.14, size * 0.42, 0.2, 0, TAU);
    ctx.fill();
    ctx.restore();
    if (level > 0.05) this.shine(ctx, p.x - Math.sin(b.angle) * size * 2, p.y + Math.cos(b.angle) * size * 2, b, size);
  }

  shine(ctx, x, y, b, size) {
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x, y, size * 5.5, b.color, Math.min(1, b.level) * 0.7);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fff6dc';
    ctx.globalAlpha = Math.min(1, b.level) * 0.85;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.55, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
