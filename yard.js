import { INK, TAU, clamp, dot, glow, nick, fill } from './print.js?v=ba7f894e';
import { drawRocket } from './paint-near.js?v=ba7f894e';

const FLIGHT = 4.2;
/** Высота ракеты на луне в радиусах луны и место посадки: угол от центра. */
const SMALL = 1.25;
const BERTH = -0.42;
/** Раскачали: размах, до которого одним толчком не достать. */
const HIGH = 0.85;

/** Качели, ворона, ракета-лазалка и машина: мелкая жизнь двора. */
export class Yard {
  constructor(layout, { sound, snow, still, moon, shiftMoon, onMoon, onSwing }) {
    Object.assign(this, { L: layout, sound, snow, still, moon, shiftMoon, onMoon, onSwing });
    this.t = 0;
    this.swing = { angle: 0, speed: 0 };
    this.rocket = { mode: 'home', t: 0, x: layout.rocket.x, y: layout.rocket.base - layout.rocket.h / 2, scale: 1, turn: 0 };
    this.trail = [];
    const { head } = layout.lamps[0];
    const perch = [head.x, head.y - layout.unit * 0.17];
    this.crow = { x: perch[0], y: perch[1], home: perch, mode: 'sit', t: 0, face: -1 };
    this.alarm = 0;
    this.crumbs = [];
  }

  hit(x, y, slack) {
    const { L } = this;
    const u = L.unit;
    const near = (px, py, r) => Math.hypot(x - px, y - py) < r + slack;
    if (this.crow.mode === 'sit' && near(this.crow.x, this.crow.y - u * 0.12, u * 0.2)) return 'crow';
    if (near(L.swing.x, L.swing.base - L.swing.h * 0.35, L.swing.h * 0.45)) return 'swing';
    if (this.rocket.mode === 'home' && Math.abs(x - L.rocket.x) < L.rocket.h * 0.2 + slack * 0.5 && y > L.rocket.base - L.rocket.h && y < L.rocket.base) return 'rocket';
    return null;
  }

  poke(name, x, y) {
    this[name + 'Poked'](x, y);
  }

  crowPoked() {
    Object.assign(this.crow, { mode: 'fly', t: 0 });
    for (let i = 0; i < 3; i++) setTimeout(() => {
      this.sound.tone({ from: 620, to: 430, gain: 0.09, attack: 0.02, decay: 0.16, type: 'sawtooth' });
      this.sound.puff({ from: 1300, to: 900, q: 4, gain: 0.2, attack: 0.02, decay: 0.15 });
    }, i * 260);
    this.shed(this.crow.x, this.crow.y, 8, 10);
  }

  /** Толкают всегда в ту сторону, куда качели и так летят: частые касания раскачивают, а не тормозят. */
  swingPoked() {
    const { swing, L } = this;
    if (Math.abs(swing.angle) < 0.15 && Math.abs(swing.speed) < 0.4) this.shed(L.swing.x, L.swing.base - L.swing.h * 0.26, 7, L.swing.h * 0.14);
    swing.speed += (swing.speed < 0 ? -1 : 1) * 1.5;
    this.sound.tone({ from: 740, to: 910, gain: 0.05, attack: 0.08, decay: 0.32, type: 'triangle' });
  }

  carPoked() {
    this.alarm = 2.6;
    this.snow.rattle();
    [0, 0.22, 0.44, 0.9, 1.12, 1.34].forEach((d, i) => this.sound.tone({ from: i % 2 ? 880 : 1180, gain: 0.07, decay: 0.15, type: 'square', when: this.sound.ctx ? this.sound.ctx.currentTime + d : 0 }));
  }

  rocketPoked() {
    Object.assign(this.rocket, { mode: 'shake', t: 0 });
    this.sound.puff({ type: 'lowpass', from: 300, to: 900, gain: 0.5, attack: 0.5, decay: 1.2 });
  }

  /** Снег осыпается с веток комочками. */
  shed(x, y, count, spread) {
    for (let i = 0; i < count; i++) {
      this.crumbs.push({ x: x + (Math.random() - 0.5) * spread * 2, y: y + (Math.random() - 0.5) * spread, vx: (Math.random() - 0.5) * 30, vy: Math.random() * 30, r: 1 + Math.random() * this.L.unit * 0.055, end: Math.max(y + 6, this.L.swing.base) + Math.random() * 14 });
    }
  }

  update(dt) {
    this.t += dt;
    const { swing, rocket, crow, L } = this;
    const u = L.unit;
    const breeze = this.still ? 0 : Math.sin(this.t * 0.9) * 0.12;
    swing.speed += (-Math.sin(swing.angle) * 9 - swing.speed * 0.28 + breeze) * dt;
    const before = swing.speed;
    swing.angle = clamp(swing.angle + swing.speed * dt, -1.15, 1.15);
    if (Math.abs(swing.angle) > HIGH) this.onSwing();
    // Скрипят в крайней точке, как все дворовые качели.
    if (swing.turned !== undefined && Math.sign(before) !== swing.turned && Math.abs(swing.angle) > 0.3) {
      const [from, to] = swing.angle > 0 ? [690, 860] : [820, 640];
      this.sound.tone({ from, to, gain: 0.035 * Math.abs(swing.angle), attack: 0.07, decay: 0.24, type: 'triangle' });
    }
    swing.turned = Math.sign(before);
    this.alarm = Math.max(0, this.alarm - dt);

    this.fly(dt);

    crow.t += dt;
    if (crow.mode === 'fly') {
      const q = crow.t / 7;
      const [hx, hy] = crow.home;
      const loop = Math.sin(Math.min(1, q) * Math.PI);
      crow.x = hx - loop * L.W * 0.55;
      crow.y = hy - Math.sin(Math.min(1, q) * TAU * 1.5) * u * 1.1 - loop * u * 0.8;
      crow.face = q < 0.5 ? -1 : 1;
      if (q >= 1) Object.assign(crow, { mode: 'sit', x: hx, y: hy, face: -1, t: 0 });
    }

    for (const c of this.crumbs) { c.vy += 620 * dt; c.x += c.vx * dt; c.y += c.vy * dt; }
    this.crumbs = this.crumbs.filter((c) => c.y < c.end);
  }

  draw(ctx, veil) {
    this.drawTrail(ctx);
    ctx.save();
    if (this.rocket.mode === 'home') ctx.clip(veil(this.L.rocket.base), 'evenodd');
    this.drawRocket(ctx);
    ctx.restore();
    this.drawSwing(ctx);
    this.drawCrow(ctx);
    if (this.alarm > 0 && Math.floor(this.alarm * 5) % 2) {
      const { front, rear, h } = this.L.car.lights;
      glow(ctx, front[0], front[1], h * 0.9, INK.gold, 0.95);
      glow(ctx, rear[0], rear[1], h * 0.7, '#ff5a3c', 0.95);
    }
    ctx.fillStyle = INK.snow;
    for (const c of this.crumbs) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.fill(); }
  }

  /** Куда садиться: правый бок луны, где нет ни колпака, ни флага. Луну можно таскать, и ракета едет на ней. */
  berth(away = 0) {
    const [mx, my] = this.moon.center;
    const [dx, dy] = this.shiftMoon();
    const { r } = this.moon.m;
    const far = r * (0.97 + away) + (r * SMALL) / 2;
    return { x: mx + dx + Math.cos(BERTH) * far, y: my + dy + Math.sin(BERTH) * far };
  }

  /** Полёт целиком: разгон с площадки, разворот у луны, посадка, стоянка с флагом, дорога домой на парашюте. */
  fly(dt) {
    const { rocket: k, L } = this;
    const { x: px, base, h } = L.rocket;
    const small = (this.moon.m.r * SMALL) / h;
    const next = (mode) => Object.assign(k, { mode, t: 0 });
    k.t += dt;
    for (const p of this.trail) p.t += dt;
    this.trail = this.trail.filter((p) => p.t < p.life);
    if (k.mode === 'shake' && k.t > 0.75) { next('fly'); this.sound.whoosh(); }
    if (k.mode === 'fly') {
      const q = Math.min(1, k.t / FLIGHT);
      const e = q * q * (3 - 2 * q);
      const end = this.berth(1.5);
      const start = [px, base - h / 2];
      const rise = start[1] - end.y;
      const pts = [start, [px, start[1] - rise * 0.55], [end.x - (end.x - px) * 0.1, end.y + rise * 0.45], [end.x, end.y]];
      const at = (i) => { const u = 1 - e; return u ** 3 * pts[0][i] + 3 * u * u * e * pts[1][i] + 3 * u * e * e * pts[2][i] + e ** 3 * pts[3][i]; };
      const [x, y] = [at(0), at(1)];
      if (q > 0.02) k.turn = Math.atan2(x - k.x, k.y - y);
      Object.assign(k, { x, y, scale: 1 + (small - 1) * e ** 1.3 });
      this.smoke(k, h);
      if (q === 1) { next('dock'); k.from = { x, y, turn: k.turn }; }
    } else if (k.mode === 'dock') {
      const q = Math.min(1, k.t / 1.3);
      const e = q * q * (3 - 2 * q);
      const end = this.berth();
      Object.assign(k, { x: k.from.x + (end.x - k.from.x) * e, y: k.from.y + (end.y - k.from.y) * e, turn: k.from.turn + (BERTH + Math.PI / 2 - k.from.turn) * Math.min(1, e * 1.7) });
      if (q === 1) this.touchdown(next);
    } else if (k.mode === 'moon') {
      Object.assign(k, this.berth());
      if (k.t > 6) { next('leave'); k.from = { x: k.x, y: k.y }; this.sound.whoosh(); }
    } else if (k.mode === 'leave') {
      const far = (k.t * 1.15) ** 2.4 * L.unit * 2.4;
      Object.assign(k, { x: k.from.x + Math.cos(BERTH) * Math.min(far, L.unit) , y: k.from.y + Math.sin(BERTH) * Math.min(far, L.unit) - far, turn: (BERTH + Math.PI / 2) * Math.max(0, 1 - k.t * 1.6) });
      this.smoke(k, h);
      if (k.y < -h * small) next('gone');
    } else if (k.mode === 'gone') {
      if (k.t > 1.2) next('land');
    } else if (k.mode === 'land') {
      const q = Math.min(1, k.t / 4.5);
      Object.assign(k, { x: px, y: base - h / 2 - (1 - q) * (base + 40), scale: 1, turn: Math.sin(this.t * 1.6) * 0.09 * (1 - q) });
      if (q === 1) { next('home'); this.sound.thud(0.5); }
    }
  }

  touchdown(next) {
    const { rocket: k } = this;
    const { r } = this.moon.m;
    next('moon');
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1;
      const a = BERTH + side * (Math.PI / 2 - Math.random() * 0.5);
      this.trail.push({ x: k.x - Math.cos(BERTH) * r * 0.5, y: k.y - Math.sin(BERTH) * r * 0.5, vx: Math.cos(a) * r * (0.5 + Math.random()), vy: Math.sin(a) * r * (0.5 + Math.random()), r: r * (0.07 + Math.random() * 0.08), t: 0, life: 1.1, tone: INK.cream });
    }
    this.sound.thud(0.35);
    [79, 84, 88, 91, 96].forEach((n, i) => this.sound.bell(n, 0.36, (this.sound.ctx?.currentTime ?? 0) + 0.12 + i * 0.1));
    this.onMoon();
  }

  /** Дым остаётся там, где пролетели: по нему виден весь путь. */
  smoke(k, h) {
    if (this.t - (this.puffed ?? 0) < 0.035) return;
    this.puffed = this.t;
    const s = h * k.scale;
    this.trail.push({ x: k.x - Math.sin(k.turn) * s * 0.55, y: k.y + Math.cos(k.turn) * s * 0.55, vx: (Math.random() - 0.5) * s * 0.12, vy: s * 0.06, r: s * (0.045 + Math.random() * 0.04), t: 0, life: 2.4, tone: Math.random() < 0.3 ? INK.gold : INK.snow });
  }

  drawTrail(ctx) {
    for (const p of this.trail) {
      const q = p.t / p.life;
      ctx.globalAlpha = 0.6 * (1 - q) ** 1.3;
      dot(ctx, p.x + p.vx * p.t, p.y + p.vy * p.t, p.r * (0.7 + q * 1.6), p.tone);
    }
    ctx.globalAlpha = 1;
  }

  drawRocket(ctx) {
    const { rocket: k, L } = this;
    if (k.mode === 'gone') return;
    const { x, base, h } = L.rocket;
    const parked = k.mode === 'home' || k.mode === 'shake';
    const jitter = k.mode === 'shake' ? Math.sin(this.t * 70) * 1.6 * k.t : 0;
    ctx.save();
    if (parked) ctx.translate(x + jitter, base);
    else {
      ctx.translate(k.x, k.y);
      ctx.rotate(k.turn);
      ctx.scale(k.scale, k.scale);
      ctx.translate(0, h / 2);
    }
    if (['shake', 'fly', 'dock', 'leave'].includes(k.mode)) {
      const fire = h * (0.16 + Math.random() * 0.1) * ({ shake: k.t, dock: 1.1 }[k.mode] ?? 1.9);
      glow(ctx, 0, -h * 0.04, fire * 1.6, INK.amber, 0.9);
      for (const [w, len, color] of [[0.09, 1, INK.orange], [0.05, 0.7, '#fff0b8']]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(-h * w, -h * 0.1);
        ctx.quadraticCurveTo(-h * w * 0.6, fire * len * 0.6, 0, fire * len);
        ctx.quadraticCurveTo(h * w * 0.6, fire * len * 0.6, h * w, -h * 0.1);
        ctx.fill();
      }
    }
    if (k.mode === 'land') {
      const s = h * 0.42;
      ctx.fillStyle = INK.red;
      ctx.beginPath();
      ctx.moveTo(-s, -h * 1.6);
      ctx.quadraticCurveTo(0, -h * 2.5, s, -h * 1.6);
      ctx.quadraticCurveTo(s * 0.5, -h * 1.7, 0, -h * 1.6);
      ctx.quadraticCurveTo(-s * 0.5, -h * 1.7, -s, -h * 1.6);
      ctx.fill();
      ctx.strokeStyle = INK.cream;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const d of [-1, 0, 1]) { ctx.moveTo(d * s, -h * 1.6); ctx.lineTo(0, -h); }
      ctx.stroke();
    }
    // Вдали прутья лазалки тоньше точки экрана: там ракета сплошная.
    drawRocket(ctx, h, clamp((1 - k.scale) * 1.6, 0, 1));
    ctx.restore();
  }

  drawSwing(ctx) {
    const { x, base, h } = this.L.swing;
    const w = h * 0.42;
    const top = base - h;
    const t = Math.max(2, h * 0.026);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#7d3a4a';
    ctx.lineWidth = t;
    ctx.beginPath();
    ctx.moveTo(x - w * 1.12, base); ctx.lineTo(x - w * 0.8, top); ctx.lineTo(x + w * 0.8, top); ctx.lineTo(x + w * 1.12, base);
    ctx.moveTo(x - w * 0.62, base - h * 0.02); ctx.lineTo(x - w * 0.8, top);
    ctx.moveTo(x + w * 0.62, base - h * 0.02); ctx.lineTo(x + w * 0.8, top);
    ctx.stroke();
    const cap = new Path2D();
    nick(cap, x, top - t * 0.9, w * 1.5, 0, t * 0.9);
    fill(ctx, cap, INK.snow);

    // Качаются от зрителя и к нему: сиденье то выше, то ниже и меняет размер.
    const a = this.swing.angle;
    const drop = h * 0.72 * Math.cos(a);
    const scale = 1 + Math.sin(a) * 0.34;
    const seat = w * 0.38 * scale;
    ctx.strokeStyle = INK.snowMid;
    ctx.lineWidth = t * 0.55;
    ctx.beginPath();
    for (const s of [-1, 1]) { ctx.moveTo(x + s * w * 0.4, top); ctx.lineTo(x + s * seat, top + drop); }
    ctx.stroke();
    ctx.fillStyle = '#d9a95a';
    ctx.fillRect(x - seat * 1.15, top + drop, seat * 2.3, h * 0.05 * scale);
    ctx.fillStyle = INK.snow;
    ctx.fillRect(x - seat * 1.05, top + drop - h * 0.022, seat * 2.1, h * 0.025);
  }

  drawCrow(ctx) {
    const { crow, L } = this;
    const s = L.unit * 0.2;
    ctx.save();
    ctx.translate(crow.x, crow.y);
    ctx.scale(crow.face, 1);
    ctx.fillStyle = INK.ink;
    if (crow.mode === 'fly') {
      const flap = Math.sin(this.t * 13);
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.85, s * 0.3, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, 0); ctx.quadraticCurveTo(-s * 0.2, -flap * s * 1.7, -s * 1.1, -flap * s * 1.6); ctx.lineTo(s * 0.4, 0);
      ctx.moveTo(-s * 0.7, 0); ctx.lineTo(-s * 1.4, s * 0.15); ctx.lineTo(-s * 1.35, -s * 0.2);
      ctx.moveTo(s * 0.7, -s * 0.15); ctx.lineTo(s * 1.2, 0); ctx.lineTo(s * 0.7, s * 0.1);
      ctx.fill();
    } else {
      const peck = crow.t % 5 < 0.5 ? Math.sin((crow.t % 5) * TAU * 2) * 0.25 : 0;
      ctx.rotate(-0.45 + peck);
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.55, s * 0.8, s * 0.42, 0, 0, TAU);
      ctx.moveTo(-s * 0.5, -s * 0.55); ctx.lineTo(-s * 1.45, -s * 0.3); ctx.lineTo(-s * 0.6, -s * 0.25);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.72, -s * 0.86, s * 0.31, 0, TAU);
      ctx.moveTo(s * 0.9, -s * 1.02); ctx.lineTo(s * 1.45, -s * 0.76); ctx.lineTo(s * 0.92, -s * 0.7);
      ctx.fill();
      ctx.fillStyle = INK.cream;
      ctx.beginPath(); ctx.arc(s * 0.8, -s * 0.92, s * 0.06, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}
