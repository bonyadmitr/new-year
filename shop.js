import { INK, TAU, box, clamp, cut, dot, ease, fill, glow, hash, line, patch, rgba } from './print.js?v=0a5ce89f';

const HOME_FOR = 80;
const PACE = 0.85;

const SKIN = '#f0bd92';
const COAT = '#c4452f';
const FELT = '#4a4f7c';

/** Семья встречает: мама вернулась с сумкой, дети прыгают вокруг. Окно 100 в высоту, как все комнаты. */
function family(c, W, t) {
  const hop = (p) => Math.abs(Math.sin(t * 4 + p)) * 9;
  c.fillStyle = '#8a4430';
  c.fillRect(0, 84, W, 20);
  const x = W * 0.5;
  fill(c, cut([[x - 23, 104], [x - 14, 52], [x + 14, 52], [x + 23, 104]], 0, 90, 1), COAT);
  dot(c, x, 38, 13, SKIN);
  fill(c, cut([[x - 15, 36], [x - 11, 20], [x + 11, 20], [x + 15, 36]], 0, 90, 1), INK.cream);
  dot(c, x - 5, 40, 1.8, '#3a1f45');
  dot(c, x + 5, 40, 1.8, '#3a1f45');
  c.strokeStyle = '#3a1f45';
  c.lineWidth = 1.8;
  c.beginPath();
  c.arc(x, 42, 5, 0.3, 2.8);
  c.stroke();
  for (const [k, p, color] of [[0.2, 0, '#3f6f8f'], [0.8, 1.4, '#7a2a5d']]) {
    const y = 74 - hop(p);
    const kx = W * k;
    fill(c, cut([[kx - 13, y + 34], [kx - 9, y + 9], [kx + 9, y + 9], [kx + 13, y + 34]], 0, 90, 1), color);
    dot(c, kx, y, 10, SKIN);
    c.fillStyle = '#4a2a35';
    c.beginPath();
    c.arc(kx, y - 2, 10.5, Math.PI, 0);
    c.fill();
    line(c, [[kx + (k < 0.5 ? 8 : -8), y + 13], [x + (k < 0.5 ? -15 : 15), 60 - hop(p) * 0.3]], 5.5, color);
  }
}

/** Гастроном: у него свой свет, вывеска и продавщица, которую можно отпустить домой. */
export class Shop {
  constructor(parent, layout, { sound, rooms, snowStep, onHome, home }) {
    Object.assign(this, { L: layout, sound, rooms, snowStep, onHome });
    const { x, y, w, h } = layout.shop;
    this.sheet = patch(parent, layout, { x: x - 6, y: y - h * 0.06, w: w + 12, h: h * 1.08 });
    this.t = 0;
    this.next = 0;
    this.light = home ? 0 : 1;
    this.sign = home ? 'Все дома' : 'Гастроном';
    this.prints = [];
    this.bubble = null;
    this.doorOpen = 0;
    this.plan();
    this.set(home ? 'home' : 'open');
    if (home) this.settleHome();
  }

  /** Дорога: от двери через снег к зрителю и в подъезд. */
  plan() {
    const { L } = this;
    const { door } = L.shop;
    const u = L.unit;
    const h = L.houses[0];
    const col = h.cols.indexOf('stair');
    const porch = h.x + (col + 0.38) * h.cw;
    const from = [door.x + door.w / 2, L.shop.base + u * 0.05];
    const to = [porch, h.base + u * 0.04];
    const out = L.portrait
      ? [[from[0] + u * 0.25, L.base + (L.ground - L.base) * 0.32], [L.W * 0.475, L.base + (L.ground - L.base) * 0.62], [L.W * 0.36, L.base + (L.ground - L.base) * 0.42]]
      : [[from[0] - u * 0.2, L.base + (L.ground - L.base) * 0.4], [L.W * 0.325, L.base + (L.ground - L.base) * 0.62], [L.W * 0.2, L.base + (L.ground - L.base) * 0.3]];
    this.path = [from, ...out, to];
    const lift = Math.min(3, h.floors - 1);
    this.stairs = this.rooms.list.filter((w) => w.house === 0 && w.kind === 'stair').sort((a, b) => a.floor - b.floor).slice(0, lift);
    this.flat = this.rooms.list.find((w) => w.house === 0 && w.floor === lift && w.col === col - 1);
    this.lengths = this.path.slice(1).map(([x, y], i) => Math.hypot(x - this.path[i][0], y - this.path[i][1]));
    this.total = this.lengths.reduce((a, b) => a + b, 0);
    this.stop = this.lengths[0] + this.lengths[1];
  }

  set(mode) {
    this.mode = mode;
    this.age = 0;
    this.next = 0;
    this.did = new Set();
  }

  /** Один раз за состояние, когда наступит время. */
  once(at, name, act) {
    if (this.age < at || this.did.has(name)) return;
    this.did.add(name);
    act();
  }

  hit(x, y) {
    const { x: sx, y: sy, w, h } = this.L.shop;
    return x > sx && x < sx + w && y > sy - h * 0.1 && y < sy + h;
  }

  hitWalker(x, y, slack) {
    const w = this.walker;
    return !!w && Math.abs(x - w.x) < w.size * 0.3 + slack && y < w.y + slack && y > w.y - w.size - slack;
  }

  poke() {
    if (this.mode === 'open') { this.set('closing'); this.sound.bell(79, 0.3); return; }
    if (this.mode === 'home') { this.set('forgot'); return; }
    if (this.walker) this.greet();
  }

  greet() {
    this.waving = 1.5;
    this.say(this.mode === 'back' ? 'Бегу, бегу!' : 'С наступающим!');
  }

  say(text) {
    this.bubble = { text, t: 0 };
    [72, 76].forEach((n, i) => this.sound.bell(n, 0.22, (this.sound.ctx?.currentTime ?? 0) + i * 0.09));
  }

  settleHome() {
    if (!this.flat) return;
    this.flat.show = family;
    this.rooms.set(this.flat, true, this.rooms.now ?? 0);
  }

  at(d) {
    let left = clamp(d, 0, this.total);
    for (let i = 0; i < this.lengths.length; i++) {
      if (left <= this.lengths[i] || i === this.lengths.length - 1) {
        const q = this.lengths[i] ? left / this.lengths[i] : 0;
        const [a, b] = [this.path[i], this.path[i + 1]];
        return { x: a[0] + (b[0] - a[0]) * q, y: a[1] + (b[1] - a[1]) * ease(clamp(q, 0, 1)), dir: Math.sign(b[0] - a[0]) || 1 };
      }
      left -= this.lengths[i];
    }
    return null;
  }

  walk(dt, forward) {
    const w = this.walker;
    const fast = forward ? 1 : 2.3;
    if (this.waving > 0 && forward) { this.waving -= dt; w.step = 0; return false; }
    this.waving = 0;
    const speed = this.L.unit * PACE * fast * clamp(this.total / (this.L.unit * 6), 0.8, 1.5);
    const before = w.d;
    w.d += (forward ? 1 : -1) * speed * dt;
    w.step = (w.step + (speed * dt) / (w.size * 0.36)) % 2;
    const p = this.at(w.d);
    Object.assign(w, { x: p.x, y: p.y, dir: p.dir * (forward ? 1 : -1), size: this.sizeAt(p.y) });
    if (Math.floor(w.d / (w.size * 0.2)) !== Math.floor(before / (w.size * 0.2))) {
      this.prints.push({ x: w.x + (this.prints.length % 2 ? 1 : -1) * w.size * 0.045, y: w.y + (this.prints.length % 2) * 2, r: w.size * 0.05, t: 0 });
      if (this.prints.length > 90) this.prints.shift();
      this.snowStep(w.x);
    }
    if (forward && before < this.stop && w.d >= this.stop) this.greet();
    return forward ? w.d >= this.total : w.d <= 0;
  }

  sizeAt(y) { return this.L.unit * (0.74 + 0.85 * clamp((y - this.L.base) / (this.L.H * 0.12), 0, 1)); }

  update(dt, now) {
    this.t += dt;
    this.age += dt;
    this.rooms.now = now;
    for (const p of this.prints) p.t += dt;
    if (this.prints.length && this.prints[0].t > 60) this.prints.shift();
    if (this.bubble && (this.bubble.t += dt) > 2.2) this.bubble = null;
    this[this.mode + 'Step']?.(dt, now);
    if (this.t >= this.next) {
      this.next = this.t + (this.mode === 'open' ? 0.12 : 0.05);
      if (this.mode !== 'home' || this.age < 1.5) this.paint();
    }
  }

  closingStep() {
    this.once(1.1, 'dark', () => { this.light = 0; this.sign = ''; this.sound.click(); });
    this.once(1.5, 'door', () => { this.doorOpen = 1; this.sound.tone({ from: 240, to: 180, gain: 0.06, attack: 0.05, decay: 0.3, type: 'triangle' }); });
    this.once(1.75, 'out', () => { const p = this.at(0); this.walker = { d: 0, step: 0, x: p.x, y: p.y, dir: 1, size: this.sizeAt(p.y), back: true }; });
    this.once(2.3, 'shut', () => { this.doorOpen = 0; this.sound.thud(0.25); });
    this.once(2.6, 'key', () => [91, 95, 93].forEach((n, i) => this.sound.bell(n, 0.12, (this.sound.ctx?.currentTime ?? 0) + i * 0.08)));
    if (this.age > 3.3) { this.walker.back = false; this.set('walking'); this.say('Иду домой!'); }
  }

  walkingStep(dt) {
    if (!this.walk(dt, true)) return;
    this.walker = null;
    this.sound.thud(0.3);
    this.set('climbing');
  }

  climbingStep(_, now) {
    this.stairs.forEach((w, i) => this.once(0.45 + i * 0.75, `floor${i}`, () => {
      this.rooms.set(w, true, now);
      this.sound.bell(67 + i * 4, 0.3);
    }));
    const top = 0.45 + this.stairs.length * 0.75 + 0.35;
    this.once(top, 'home', () => {
      this.flat.show = family;
      this.rooms.set(this.flat, true, now);
      [72, 76, 79, 84].forEach((n, i) => this.sound.bell(n, 0.4, (this.sound.ctx?.currentTime ?? 0) + i * 0.1));
    });
    this.once(top + 0.9, 'sign', () => { this.sign = 'Все дома'; this.sound.click(); this.onHome(); });
    if (this.age > top + 1) this.set('home');
  }

  homeStep() { if (this.age > HOME_FOR) this.set('forgot'); }

  forgotStep(_, now) {
    this.once(0, 'gone', () => { this.flat.show = undefined; this.sound.click(); });
    const down = [...this.stairs].reverse();
    down.forEach((w, i) => this.once(0.2 + i * 0.3, `floor${i}`, () => this.rooms.set(w, true, now)));
    if (this.age < 0.4 + down.length * 0.3) return;
    const p = this.at(this.total);
    this.walker = { d: this.total, step: 0, x: p.x, y: p.y, dir: 1, size: this.sizeAt(p.y) };
    this.set('back');
    this.say('Горошек забыла!');
  }

  backStep(dt) {
    if (!this.walk(dt, false)) return;
    this.walker = null;
    this.light = 1;
    this.sign = 'Гастроном';
    this.sound.click();
    this.set('open');
  }

  /** Витрина, вывеска и дверь. */
  paint() {
    const { ctx } = this.sheet;
    const { shop: s } = this.L;
    const { glass: g, door: d } = s;
    this.sheet.clear();
    if (this.light) this.inside(ctx, g);
    for (const k of [0, 0.33, 0.66, 1]) fill(ctx, box(g.x + g.w * k - 1.5, g.y - 1, 3, g.h + 2, 0.4, 16, k * 10 + 1), INK.wallDark);
    fill(ctx, box(g.x - 2, g.y + g.h, g.w + 4, 3.5, 0.6, 16, 4), INK.snow);

    fill(ctx, box(d.x, d.y, d.w, d.h, 0.6, 16, 5), '#20265c');
    if (this.doorOpen) {
      fill(ctx, box(d.x + d.w * 0.12, d.y + d.h * 0.06, d.w * 0.76, d.h * 0.94, 0.4, 16, 6), '#5b3a3f');
      fill(ctx, box(d.x + d.w * 0.12, d.y + d.h * 0.06, d.w * 0.2, d.h * 0.96, 0.4, 16, 7), INK.wallLight);
    } else {
      fill(ctx, box(d.x + d.w * 0.14, d.y + d.h * 0.09, d.w * 0.72, d.h * 0.48, 0.5, 16, 6), this.light ? INK.amber : INK.glass);
      if (this.light) fill(ctx, box(d.x + d.w * 0.26, d.y + d.h * 0.16, d.w * 0.46, d.h * 0.13, 0.4, 16, 8), INK.red);
      else {
        fill(ctx, box(d.x + d.w * 0.2, d.y + d.h * 0.18, d.w * 0.6, d.h * 0.24, 0.5, 9, 8), INK.cream);
        for (const k of [0.25, 0.31, 0.36]) line(ctx, [[d.x + d.w * 0.28, d.y + d.h * k], [d.x + d.w * (k === 0.36 ? 0.55 : 0.72), d.y + d.h * k]], 0.9, INK.wallDark);
      }
      dot(ctx, d.x + d.w * 0.82, d.y + d.h * 0.66, Math.max(1, d.w * 0.05), INK.gold);
    }

    ctx.font = `${s.h * 0.29}px "Marck Script", cursive`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    const wx = s.x + s.w * 0.06;
    const wy = s.y + s.h * 0.12;
    if (this.sign) {
      glow(ctx, wx + s.w * 0.2, wy, s.h * 0.55, INK.amber, 0.5);
      ctx.fillStyle = '#ffdf9a';
      ctx.fillText(this.sign, wx, wy);
    } else {
      ctx.fillStyle = '#4a5596';
      ctx.fillText('Гастроном', wx, wy);
    }
  }

  inside(ctx, g) {
    const wall = ctx.createLinearGradient(0, g.y, 0, g.y + g.h);
    wall.addColorStop(0, '#ffe3a0');
    wall.addColorStop(1, INK.amber);
    ctx.save();
    ctx.beginPath();
    ctx.rect(g.x, g.y, g.w, g.h);
    ctx.clip();
    ctx.fillStyle = wall;
    ctx.fillRect(g.x, g.y, g.w, g.h);
    // Полки и пирамида из мандаринов, как в витрине гастронома.
    // На телефоне справа ёлка, слева ракета: хозяйка стоит в просвете между ними.
    const [shelf, pile, stand] = this.L.portrait ? [6, 0.64, 0.45] : [11, 0.6, 0.86];
    const tins = ['#9a5a35', '#7a7f4a', '#a8483a', '#5f6fa0'];
    for (let r = 0; r < 2; r++) {
      const sy = g.y + g.h * (0.36 + r * 0.3);
      for (let i = 0; i < shelf; i++) {
        const ih = g.h * (0.12 + 0.13 * hash(i + r * 20));
        ctx.fillStyle = tins[Math.floor(hash(i * 3 + r) * 4)];
        ctx.fillRect(g.x + g.w * (0.02 + i * 0.045), sy - ih, g.w * (0.02 + 0.014 * hash(i + r * 7)), ih);
      }
      ctx.fillStyle = '#8a4430';
      ctx.fillRect(g.x, sy, g.w * (0.03 + shelf * 0.0455), Math.max(1.4, g.h * 0.03));
    }
    const or = g.h * 0.08;
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) dot(ctx, g.x + g.w * pile + (i + r * 0.5) * or * 2, g.y + g.h * 0.95 - r * or * 1.75, or, (i + r) % 2 ? INK.orange : '#f79a3e');
    ctx.restore();
    const waving = this.mode === 'closing';
    const sway = Math.sin(this.t * 1.7) * g.h * 0.02;
    const x = g.x + g.w * stand + sway;
    const u = g.h / 100;
    ctx.save();
    ctx.translate(x, g.y + g.h);
    ctx.scale(u, u);
    fill(ctx, cut([[-20, 0], [-15, -48], [15, -48], [20, 0]], 0, 90, 1), '#f4ead6');
    fill(ctx, cut([[-20, 0], [-15, -48], [-8, -48], [-10, 0]], 0, 90, 1), COAT);
    fill(ctx, cut([[20, 0], [15, -48], [8, -48], [10, 0]], 0, 90, 1), COAT);
    const up = waving ? -86 + Math.sin(this.t * 14) * 7 : -20 + Math.sin(this.t * 2.6) * 5;
    line(ctx, [[14, -42], [26, waving ? -62 : -32], [waving ? 24 + Math.sin(this.t * 14) * 7 : 20, up]], 8, COAT);
    line(ctx, [[-14, -42], [-25, -30], [-18, -18]], 8, COAT);
    dot(ctx, 0, -62, 13, SKIN);
    fill(ctx, cut([[-14, -64], [-11, -82], [11, -82], [14, -64]], 0, 90, 1), INK.cream);
    fill(ctx, box(-14, -70, 28, 6, 0, 90, 1), COAT);
    dot(ctx, -4.5, -59, 1.7, '#3a1f45');
    dot(ctx, 4.5, -59, 1.7, '#3a1f45');
    ctx.restore();
  }

  /** Свет витрины на снегу, следы и сама хозяйка: они во дворе, а не на стене. */
  draw(ctx, veil) {
    const { shop: s, unit: u } = this.L;
    if (this.light) {
      ctx.save();
      ctx.translate(s.glass.x + s.glass.w / 2, s.base + u * 0.22);
      ctx.scale(1, 0.26);
      glow(ctx, 0, 0, s.w * 0.46, INK.lamp, 0.5);
      ctx.restore();
    }
    const w = this.walker;
    if (!w && !this.prints.length) return;
    ctx.save();
    ctx.clip(veil(w?.y ?? 0), 'evenodd');
    ctx.fillStyle = INK.snowDeep;
    for (const p of this.prints) {
      ctx.globalAlpha = 0.85 * clamp((60 - p.t) / 12, 0, 1);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, p.r * 0.5, 0.2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (w) this.woman(ctx, w);
    ctx.restore();
  }

  /** Слова поверх всего: их не должна перечёркивать гирлянда. */
  speak(ctx) {
    const w = this.walker;
    if (!w || !this.bubble) return;
    const { text, t } = this.bubble;
    const size = clamp(this.L.unit * 0.4, 17, 34);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 6, (2.2 - t) * 3);
    ctx.font = `${size}px "Marck Script", cursive`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const half = ctx.measureText(text).width / 2;
    const x = clamp(w.x, half + 10, this.L.W - half - 10);
    const y = w.y - w.size * 1.12 - 4 * Math.min(1, t * 4);
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.28;
    ctx.strokeStyle = INK.night;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#fff0c4';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  /** Ростом 100: тулупчик, платок, валенки и авоська с мандаринами и шампанским. */
  woman(ctx, w) {
    const k = w.size / 100;
    const stride = Math.sin(w.step * Math.PI);
    const bob = Math.abs(Math.cos(w.step * Math.PI)) * 2.5;
    const waving = this.waving > 0;
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = INK.night;
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, w.size * 0.2, w.size * 0.045, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.translate(w.x, w.y);
    ctx.scale(k * w.dir, k);
    for (const [s, x] of [[1, -5], [-1, 6]]) {
      const swing = stride * s * 13;
      line(ctx, [[x, -28], [x + swing, -5]], 10.5, INK.ink);
      line(ctx, [[x, -28], [x + swing, -6]], 8, FELT);
      line(ctx, [[x + swing - 1, -4], [x + swing + 6, -4]], 8, FELT);
    }
    ctx.translate(0, -bob);
    this.bag(ctx, stride);
    fill(ctx, cut([[-22.5, -20], [-14, -72], [13, -72], [22.5, -20]], 0.6, 16, 2), INK.ink);
    fill(ctx, cut([[-20, -22], [-12, -70], [11, -70], [20, -22]], 0.6, 16, 2), COAT);
    fill(ctx, cut([[-21, -20], [-20, -28], [20, -28], [21, -20]], 0.8, 7, 3), INK.cream);
    if (!w.back) line(ctx, [[2, -66], [4, -29]], 3.6, INK.cream);
    line(ctx, [[-14, -46], [14, -46]], 3.4, '#8a2f25');
    if (waving) {
      const a = Math.sin(this.t * 11) * 8;
      line(ctx, [[10, -62], [22, -76], [22 + a, -96]], 9, COAT);
      dot(ctx, 22 + a, -99, 5.2, INK.cream);
    } else {
      line(ctx, [[8, -62], [12 - stride * 8, -44], [14 - stride * 14, -32]], 9, '#a93826');
      dot(ctx, 14 - stride * 14, -30, 5, INK.cream);
    }
    dot(ctx, 1, -80, 14.5, INK.ink);
    dot(ctx, 1, -80, 13, w.back ? '#e8b94e' : SKIN);
    if (!w.back) {
      const [e1, e2] = waving ? [-4, 5] : [3, 9.5];
      dot(ctx, e1, -80, 1.7, INK.ink);
      dot(ctx, e2, -80, 1.7, INK.ink);
      dot(ctx, e1 - 3, -75.5, 2.5, '#e58a6c');
      ctx.strokeStyle = INK.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc((e1 + e2) / 2, -77, 3.6, 0.35, 2.7);
      ctx.stroke();
    }
    // Пуховый платок: по нему её видно и в толпе, и на экране в ладонь.
    ctx.fillStyle = '#e8b94e';
    ctx.beginPath();
    ctx.arc(1, -81, 14.6, Math.PI * 0.86, Math.PI * 2.08);
    ctx.quadraticCurveTo(6, -92, -6, -82);
    ctx.quadraticCurveTo(-9, -74, -4, -67);
    ctx.lineTo(-14, -68);
    ctx.fill();
    line(ctx, [[-6, -67], [8, -66]], 5, '#e8b94e');
    dot(ctx, -4, -90, 1.6, INK.red);
    dot(ctx, 5, -93, 1.6, INK.red);
    dot(ctx, -9, -83, 1.6, INK.red);
    ctx.restore();
  }

  bag(ctx, stride) {
    const x = -20 + stride * 7;
    line(ctx, [[-10, -62], [-17 + stride * 4, -46], [x, -36]], 8.5, '#a93826');
    line(ctx, [[x, -35], [x - 7, -23]], 1.6, INK.cream);
    line(ctx, [[x, -35], [x + 7, -23]], 1.6, INK.cream);
    fill(ctx, cut([[x - 1, -40], [x + 3, -40], [x + 7, -20], [x - 1, -18]], 0, 90, 1), '#2f6b4a');
    fill(ctx, box(x - 1.5, -42, 5, 6, 0, 90, 1), INK.gold);
    for (const [dx, dy] of [[-6, -14], [1, -12], [7, -15], [-3, -20], [4, -20]]) dot(ctx, x + dx, dy, 4.6, INK.orange);
    ctx.strokeStyle = rgba(INK.cream, 0.95);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(x, -16, 12, 10.5, 0, 0, TAU);
    for (let i = -1; i <= 1; i++) { ctx.moveTo(x + i * 6 - 6, -24); ctx.lineTo(x + i * 6 + 6, -8); ctx.moveTo(x + i * 6 + 6, -24); ctx.lineTo(x + i * 6 - 6, -8); }
    ctx.stroke();
  }
}
