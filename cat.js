import { INK, TAU, clamp, cut, dot, fill, line } from './print.js?v=ba7f894e';

const AWAY = 75;
const FUR = '#ef8a3a';
const DARK = '#b7541f';

/** Рыжий кот с объявления на столбах. Прячется каждый раз в другом месте, найденный бежит домой. */
export class Cat {
  constructor(layout, { sound, porch, onFound, found = false }) {
    Object.assign(this, { L: layout, sound, porch, onFound, t: 0, home: found });
    this.size = layout.unit * 0.42;
    this.spots = this.places();
    this.last = Math.floor(Math.random() * this.spots.length);
    this.hide();
    if (found) this.settle();
  }

  /** Все места видны целиком и не лежат под тем, что само ждёт касания. */
  places() {
    const { L } = this;
    const { shop: s, clock, houses: [h], unit: u } = L;
    const roof = [h.x + h.w * (L.portrait ? 0.56 : 0.8), h.y - u * 0.14];
    if (L.portrait) return [[clock.x + clock.w * 0.78, clock.y - u * 0.12], roof, [L.swing.x - L.swing.h * 0.62, L.swing.base + u * 0.12]];
    return [[s.x + s.w * 0.14, s.y - u * 0.12], roof, [L.bench.x + L.bench.w * 0.5, L.bench.base + u * 0.02], [L.rocket.x + L.rocket.h * 0.32, L.rocket.base + u * 0.05]];
  }

  hide() {
    this.last = (this.last + 1 + Math.floor(Math.random() * (this.spots.length - 1))) % this.spots.length;
    const [x, y] = this.spots[this.last];
    Object.assign(this, { mode: 'sit', x, y, age: 0, dir: x > this.L.W / 2 ? -1 : 1 });
  }

  settle() { Object.assign(this, { mode: 'home', age: 0 }); }

  hit(x, y, slack) {
    const s = this.size;
    return this.mode === 'sit' && Math.abs(x - this.x) < s * 0.42 + slack && y < this.y + slack * 0.6 && y > this.y - s - slack * 0.6;
  }

  meow(high = 1) {
    this.sound.tone({ from: 520 * high, to: 860 * high, gain: 0.09, attack: 0.05, decay: 0.16, type: 'sawtooth' });
    this.sound.tone({ from: 860 * high, to: 430 * high, gain: 0.08, attack: 0.04, decay: 0.42, type: 'triangle', when: (this.sound.ctx?.currentTime ?? 0) + 0.17 });
  }

  /** С крыши сначала на снег, потом бегом к своему подъезду. */
  poke() {
    const { L } = this;
    const land = L.base + (L.ground - L.base) * 0.42;
    const from = [this.x, this.y];
    const low = Math.max(this.y, land);
    const mid = [this.x + (this.porch.x > this.x ? 1 : -1) * L.unit * 0.9, low];
    this.path = [from, mid, [this.porch.x + (this.x > this.porch.x ? 1 : -1) * L.unit * 0.8, land], [this.porch.x, this.porch.y]];
    Object.assign(this, { mode: 'run', leg: 0, q: 0, age: 0 });
    this.meow();
  }

  update(dt) {
    this.t += dt;
    this.age += dt;
    if (this.mode === 'home' && this.age > AWAY) { this.home = false; this.hide(); }
    if (this.mode !== 'run' || this.age < 0.35) return;
    const [a, b] = [this.path[this.leg], this.path[this.leg + 1]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    this.q += (this.L.unit * (this.leg ? 5.2 : 4.4) * dt) / long;
    const q = Math.min(1, this.q);
    const hop = this.leg ? 0 : Math.sin(q * Math.PI) * this.L.unit * 0.35 * (1 - q * 0.4);
    this.dir = Math.sign(b[0] - a[0]) || this.dir;
    this.x = a[0] + (b[0] - a[0]) * q;
    this.y = a[1] + (b[1] - a[1]) * (this.leg ? q : q * q) - hop;
    if (q < 1) return;
    if (!this.leg) this.sound.snow(0.4);
    this.q = 0;
    if (++this.leg < this.path.length - 1) return;
    this.settle();
    this.home = true;
    this.meow(1.2);
    this.onFound();
  }

  draw(ctx, veil) {
    if (this.home) this.stamp(ctx);
    if (this.mode === 'home') return;
    const k = this.size / 100;
    ctx.save();
    if (this.mode === 'run' && this.leg) ctx.clip(veil(this.y), 'evenodd');
    ctx.translate(this.x, this.y);
    ctx.scale(k * this.dir, k);
    // Светлая кайма: рыжее на тёмном доме читается, а на освещённом снегу без неё пропадает.
    for (const rim of [7, 0]) this.mode === 'run' ? this.running(ctx, rim) : this.sitting(ctx, rim);
    ctx.restore();
  }

  sitting(ctx, rim) {
    const c = rim ? INK.ink : FUR;
    const flick = Math.sin(this.t * 2.1) * 9 + (this.t % 5 < 0.5 ? Math.sin(this.t * 24) * 6 : 0);
    line(ctx, [[-20, -8], [-44, -10], [-56, -26 + flick * 0.5], [-50, -44 + flick]], 11 + rim, c);
    const body = cut([[-32, 0], [-34, -26], [-16, -58], [12, -60], [26, -30], [28, 0]], 0, 90, 1);
    fill(ctx, body, c);
    if (rim) { ctx.strokeStyle = c; ctx.lineWidth = rim; ctx.stroke(body); }
    this.head(ctx, 12, -72, rim);
    if (rim) return;
    for (const y of [-44, -32, -20]) line(ctx, [[-28, y], [-14, y - 3]], 4, DARK);
    fill(ctx, cut([[8, 0], [6, -34], [22, -34], [26, 0]], 0, 90, 1), INK.cream);
  }

  running(ctx, rim) {
    const c = rim ? INK.ink : FUR;
    const p = this.age * 17;
    const s = Math.sin(p);
    line(ctx, [[-34, -40], [-58, -52 + s * 5], [-76, -44 + s * 10]], 10 + rim, c);
    for (const [x, a] of [[-28, s], [-20, Math.sin(p + 0.7)], [22, -s], [28, Math.sin(p + 3.7)]]) line(ctx, [[x, -30], [x + a * 13, -16], [x + a * 25, -4 - Math.max(0, a) * 5]], 9 + rim, c);
    line(ctx, [[-30, -38 + s * 2], [28, -40 - s * 2]], 25 + rim, c);
    this.head(ctx, 44, -54 - s * 3, rim);
    if (!rim) for (const x of [-22, -8, 6]) line(ctx, [[x, -50], [x - 3, -37]], 4, DARK);
  }

  head(ctx, x, y, rim) {
    const c = rim ? INK.ink : FUR;
    dot(ctx, x, y, 21 + rim * 0.5, c);
    for (const d of [-1, 1]) {
      const ear = cut([[x + d * 18, y - 6], [x + d * 17, y - 33], [x + d * 3, y - 18]], 0, 90, 1);
      fill(ctx, ear, c);
      if (rim) { ctx.strokeStyle = c; ctx.lineWidth = rim; ctx.stroke(ear); }
    }
    if (rim) return;
    const shut = this.mode === 'sit' && this.t % 4.1 < 0.16;
    for (const d of [-1, 1]) {
      if (shut) line(ctx, [[x + d * 8 - 4, y - 2], [x + d * 8 + 4, y - 2]], 2.5, INK.ink);
      else { dot(ctx, x + d * 8, y - 2, 5.4, '#e8f48a'); dot(ctx, x + d * 8, y - 2, 2.6, INK.ink); }
    }
    dot(ctx, x, y + 6, 2.8, '#7a2f2a');
    dot(ctx, x - 5, y + 11, 5, INK.cream);
    dot(ctx, x + 5, y + 11, 5, INK.cream);
  }

  /** Кота вернули: поверх объявлений красным. */
  stamp(ctx) {
    for (const { note: n } of this.L.lamps) {
      ctx.save();
      ctx.translate(n.x + n.w / 2, n.y + n.h * 0.56);
      ctx.rotate(-0.3);
      ctx.strokeStyle = INK.red;
      ctx.lineWidth = clamp(n.w * 0.1, 1.6, 4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-n.w * 0.32, 0);
      ctx.lineTo(-n.w * 0.08, n.w * 0.26);
      ctx.lineTo(n.w * 0.4, -n.w * 0.32);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** Портрет для объявления: одна голова, вокруг (x, y). */
export function portrait(ctx, x, y, r) {
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  for (const d of [-1, 1]) { ctx.moveTo(x + d * r * 0.92, y); ctx.lineTo(x + d * r * 0.85, y - r * 1.55); ctx.lineTo(x + d * r * 0.1, y - r * 0.85); }
  ctx.fill();
  for (const d of [-1, 1]) dot(ctx, x + d * r * 0.38, y - r * 0.05, r * 0.17, INK.ink);
}
