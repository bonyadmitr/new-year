import { INK, blend, box, cut, fill, glow, hash, nick, noise, rgba } from './print.js?v=0a5ce89f';
import { frame } from './frame.js?v=0a5ce89f';
import { scenes } from './scenes.js?v=0a5ce89f';
import { cellRect } from './paint-far.js?v=0a5ce89f';

const LIGHTS = [['#ffd878', '#f7a844'], ['#ffcb62', '#ee8a35'], ['#ffe49c', '#ffbe5c'], ['#ffc05a', '#e8763a'], ['#ffdf8e', '#f2a24a']];
/** Комнаты двигаются рывками, как в кукольном мультфильме; заодно это впятеро дешевле. */
const STEP = 0.095;
const POPPED = 0.32;

/** Окна ближних домов: в каждом горящем живёт своя сцена. */
export class Rooms {
  constructor(sheet, layout) {
    this.sheet = sheet;
    this.list = layout.windows;
    this.invite = layout.invite;
    for (const w of this.list) {
      const r = hash(w.id * 1.7);
      Object.assign(w, { lit: false, at: -9, next: 0, start: r * 40, hue: LIGHTS[Math.floor(r * LIGHTS.length)], splat: null, guest: 0, field: sheet.whole(w.cell) });
    }
  }

  at(x, y) {
    let best = null;
    let near = Infinity;
    for (const w of this.list) {
      const { cell: c } = w;
      if (x < c.x || x > c.x + c.w || y < c.y || y > c.y + c.h) continue;
      const d = Math.hypot(x - (w.x + w.w / 2), y - (w.y + w.h / 2));
      if (d < near) { near = d; best = w; }
    }
    return best;
  }

  set(w, lit, now) {
    // Погасло и снова зажглось: там уже другие соседи, иначе все сцены за один вечер не увидеть.
    if (lit && !w.lit && w.seen && w.kind !== 'stair') w.scene = this.invite();
    w.seen ||= lit;
    w.lit = lit;
    w.at = now;
    w.next = 0;
  }

  splat(w, x, y, now) {
    w.splat = { x, y, at: now };
    w.guest = now + 6;
    this.set(w, true, now);
  }

  draw(now, still) {
    for (const w of this.list) {
      if (now < w.next) continue;
      const popping = now - w.at < POPPED;
      if (!w.lit && !w.splat && !popping) {
        this.wipe(w);
        w.next = Infinity;
        continue;
      }
      this.paint(w, now);
      w.next = popping ? 0 : still && !w.splat ? Infinity : now + STEP * (0.9 + hash(w.id + now) * 0.3);
    }
  }

  wipe({ field: c }) {
    this.sheet.ctx.clearRect(c.x, c.y, c.w, c.h);
  }

  paint(w, now) {
    const { ctx } = this.sheet;
    const { field: c } = w;
    ctx.save();
    ctx.beginPath();
    ctx.rect(c.x, c.y, c.w, c.h);
    ctx.clip();
    this.wipe(w);
    if (w.lit) this.room(ctx, w, now);
    if (w.splat) this.snow(ctx, w, now);
    ctx.restore();
  }

  room(ctx, w, now) {
    const [top, low] = w.hue;
    glow(ctx, w.x + w.w / 2, w.y + w.h / 2, w.cell.w * 0.78, INK.amber, 0.34);
    ctx.save();
    ctx.beginPath();
    ctx.rect(w.x, w.y, w.w, w.h);
    ctx.clip();
    const g = ctx.createLinearGradient(0, w.y, 0, w.y + w.h);
    g.addColorStop(0, top);
    g.addColorStop(1, low);
    ctx.fillStyle = g;
    ctx.fillRect(w.x, w.y, w.w, w.h);
    const k = w.h / 100;
    ctx.translate(w.x, w.y);
    ctx.scale(k, k);
    const W = w.w / k;
    if (w.kind !== 'stair') {
      // Обои в полоску.
      ctx.fillStyle = rgba(low, 0.4);
      for (let x = 6 + hash(w.id) * 8; x < W; x += 15) ctx.fillRect(x, 0, 5, 100);
    }
    const show = w.guest > now ? scenes.neighbour : w.show ?? scenes[w.scene];
    show(ctx, W, now + w.start);
    if (w.kind !== 'stair' && w.scene !== 'cat' && hash(w.id * 4.4) < 0.75) this.curtains(ctx, w, W, low);
    const age = now - w.at;
    if (age < POPPED) {
      ctx.fillStyle = `rgba(255,246,214,${0.85 * (1 - age / POPPED)})`;
      ctx.fillRect(0, 0, W, 100);
    }
    ctx.restore();
    frame(ctx, w, true);
  }

  curtains(ctx, w, W, low) {
    const tone = hash(w.id * 9) < 0.22 ? INK.red : blend(low, '#8a3f3a', 0.4 + hash(w.id * 6) * 0.35);
    const wide = W * 0.15;
    for (const side of [0, 1]) {
      const x = side ? W : 0;
      const s = side ? -1 : 1;
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + s * wide * 1.25, 0);
      ctx.quadraticCurveTo(x + s * wide * 1.1, 50, x + s * wide * 0.55, 66);
      ctx.lineTo(x + s * wide * 0.8, 100);
      ctx.lineTo(x, 100);
      ctx.fill();
      const folds = new Path2D();
      for (let i = 0; i < 2; i++) nick(folds, x + s * wide * (0.25 + i * 0.35), 42, 78, Math.PI / 2, 1.5);
      fill(ctx, folds, blend(tone, '#3a1f45', 0.45));
    }
  }

  snow(ctx, w, now) {
    const { x, y, at } = w.splat;
    const age = now - at;
    if (age > 14) { w.splat = null; return; }
    const r = w.cell.w * 0.2;
    const slide = Math.max(0, age - 1.4) * 1.6;
    ctx.globalAlpha = Math.min(1, (14 - age) / 3);
    const pts = [];
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      const ray = Math.max(0, Math.sin(i * 1.43 + w.id)) ** 3;
      const q = r * (0.74 + 0.12 * hash(i + w.id) + 0.5 * ray) * Math.min(1, 0.4 + age * 9);
      pts.push([x + Math.cos(a) * q, y + slide + Math.sin(a) * q * (Math.sin(a) > 0 ? 1.3 : 0.9)]);
    }
    fill(ctx, cut(pts, 0.5, 5), INK.snow);
    const dents = new Path2D();
    for (let i = 0; i < 9; i++) nick(dents, x + (hash(i + 20) - 0.4) * r * 0.9, y + slide + (hash(i + 30) - 0.2) * r * 0.9, r * 0.5, 0.3, r * 0.05);
    fill(ctx, dents, INK.snowMid);
    for (let i = 0; i < 7; i++) {
      const a = hash(i * 3 + w.id) * 6.28;
      const q = r * (1.15 + hash(i + 4) * 0.8);
      fill(ctx, box(x + Math.cos(a) * q, y + slide * 0.6 + Math.sin(a) * q, 2.6, 2.6, 0.8, 2), INK.snow);
    }
    ctx.globalAlpha = 1;
  }
}

/** Дальний дом: сотни мелких окон, на которых можно рисовать светом. */
export class Wall {
  constructor(sheet, layout) {
    this.sheet = sheet;
    this.B = layout.board;
    const n = this.B.cols * this.B.rows;
    this.level = new Float32Array(n);
    this.goal = new Float32Array(n);
    this.delay = new Float32Array(n);
    this.tone = new Uint8Array(n);
    this.busy = new Set();
    this.letters = new Map(this.B.text.map((t) => [t.r * this.B.cols + t.c, t.year ? 2 : 1]));
  }

  index(x, y) {
    const c = Math.floor((x - this.B.x) / this.B.pitch);
    const r = Math.floor((y - this.B.y) / this.B.pitch);
    return c < 0 || r < 0 || c >= this.B.cols || r >= this.B.rows ? -1 : r * this.B.cols + c;
  }

  /** tone: 0 - обычное окно, 1 и 2 - буква и цифра надписи, крупнее и ярче. */
  set(i, goal, { tone = 0, delay = 0 } = {}) {
    if (goal === 0 && this.level[i] === 0 && this.goal[i] === 0) return;
    this.goal[i] = goal;
    this.delay[i] = delay;
    if (goal > 0) this.tone[i] = tone;
    this.busy.add(i);
  }

  /** Соседние квартиры горят вместе: ровный разброс похож на помехи, а не на дом. */
  evening() {
    const { cols } = this.B;
    const share = (i) => 0.05 + 0.3 * Math.max(0, noise((i % cols) * 0.21, 3) * 0.5 + noise(Math.floor(i / cols) * 0.33, 8) * 0.5 + 0.35);
    for (let i = 0; i < this.goal.length; i++) this.set(i, hash(i * 3.3 + 5) < share(i) ? 0.5 + hash(i) * 0.35 : 0, { delay: hash(i * 7) * 1.2 });
  }

  spell() {
    const { cols, text } = this.B;
    const below = (Math.max(...text.map((t) => t.r)) + 3) * cols;
    for (let i = 0; i < this.goal.length; i++) {
      if (i >= below && hash(i * 3.3 + 5) < 0.16) { this.set(i, 0.55, { delay: hash(i) }); continue; }
      const tone = this.letters.get(i);
      const wave = (i % cols) * 0.012 + hash(i) * 0.35;
      this.set(i, tone ? 1 : 0, { tone, delay: wave });
    }
  }

  draw(dt) {
    for (const i of this.busy) {
      if ((this.delay[i] -= dt) > 0) continue;
      const gap = this.goal[i] - this.level[i];
      this.level[i] = Math.abs(gap) < 0.03 ? this.goal[i] : this.level[i] + gap * Math.min(1, dt * (gap > 0 ? 22 : 7));
      if (this.level[i] === this.goal[i]) this.busy.delete(i);
      this.cell(i);
    }
  }

  cell(i) {
    const { ctx } = this.sheet;
    const { cols, pitch, x, y } = this.B;
    const c = i % cols;
    const r = (i / cols) | 0;
    const field = this.sheet.whole({ x: x + c * pitch, y: y + r * pitch, w: pitch, h: pitch });
    ctx.clearRect(field.x, field.y, field.w, field.h);
    const a = this.level[i];
    if (a < 0.02) return;
    const tone = this.tone[i];
    const q = cellRect(this.B, c, r, tone > 0);
    ctx.globalAlpha = Math.min(1, a * 0.4);
    ctx.fillStyle = tone === 2 ? INK.orange : INK.amber;
    ctx.fillRect(field.x, field.y, field.w, field.h);
    ctx.globalAlpha = Math.min(1, a * 1.15);
    const v = hash(i * 1.9);
    ctx.fillStyle = tone === 2 ? '#ff9a4a' : tone === 1 ? '#fff0b8' : v < 0.08 ? '#a9cdf5' : v < 0.45 ? '#ffc35c' : v < 0.8 ? '#ffd98a' : '#f29a4a';
    ctx.fillRect(q.x, q.y, q.w, q.h);
    if (!tone && q.w > 5) {
      ctx.fillStyle = 'rgba(80,40,60,0.55)';
      ctx.fillRect(q.x + q.w * (v < 0.5 ? 0.32 : 0.62), q.y, Math.max(0.8, q.w * 0.09), q.h);
      if (v > 0.6) ctx.fillRect(q.x + q.w * 0.12, q.y + q.h * 0.45, q.w * 0.3, q.h * 0.55);
    }
    ctx.globalAlpha = 1;
  }
}
