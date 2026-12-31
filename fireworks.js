import { TAU, blend, clamp, glow, sheet } from './print.js?v=c3633ec2';

/**
 * Приёмы из разбора салютов Google: хвосты из недостёртого кадра, сложение цвета,
 * ровный шар по сфере Фибоначчи, ракета проходит за кадр десятую часть остатка пути.
 */
const COLORS = ['#ffcf5c', '#ff6a4d', '#8fd3ff', '#ffe9b0', '#7fe0b0', '#ff9ab0'];
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const MAX_BURSTS = 10;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (a, b) => a + Math.random() * (b - a);

export class Fireworks {
  constructor(parent, back, layout, { sound, still }) {
    this.L = layout;
    this.sound = sound;
    this.still = still;
    this.sheet = sheet(parent, layout, { margin: 0, scale: Math.min(layout.scale, 1.5, Math.sqrt(2.6e6 / (layout.W * layout.H))), name: 'fireworks' });
    this.air = sheet(back, layout, { scale: 0.25, name: 'air' });
    this.rockets = [];
    this.bursts = [];
    this.smoke = [];
    this.lights = [];
    this.dirt = 0;
    this.size = clamp(Math.min(layout.W * 1.95, layout.H) / 850, 0.5, 1.7);
  }

  get busy() { return this.rockets.length + this.bursts.length > 0; }

  launch(x, y, power = 1, { from, kind, color } = {}) {
    const { W, houses } = this.L;
    const start = from ?? { x: clamp(x + between(-0.1, 0.1) * W, 20, W - 20), y: Math.max(houses[0].y + 60, this.L.base - 40) };
    this.rockets.push({ x0: start.x, y0: start.y, x: start.x, y: start.y, tx: x, ty: y, power, kind, color: color ?? pick(COLORS), t: 0, wobble: Math.random() < 0.5 ? between(4, 11) : 0 });
    this.sound.puff({ from: 420, to: 2600, q: 5, gain: 0.1, attack: 0.05, decay: 0.55, pan: (x / W) * 1.4 - 0.7 });
    this.sound.tone({ from: 130, to: 60, gain: 0.22, decay: 0.12 });
  }

  explode(r) {
    const { size } = this;
    const kind = r.kind ?? pick(r.power > 1.25 ? ['willow', 'double', 'peony'] : ['peony', 'peony', 'spark', 'willow', 'ring']);
    const second = pick(COLORS.filter((c) => c !== r.color));
    const count = Math.round({ peony: 130, spark: 64, willow: 90, ring: 54, double: 150 }[kind] * clamp(r.power, 0.6, 1.3) * (this.L.W < 600 ? 0.72 : 1));
    const rays = [];
    for (let i = 0; i < count; i++) {
      const sy = 1 - (i / (count - 1)) * 2;
      const ring = Math.sqrt(Math.max(0, 1 - sy * sy));
      const a = GOLDEN * i;
      let speed = (3.3 + (i % 5) * 0.22) * r.power * size;
      let vx = Math.cos(a) * ring;
      let vy = sy;
      let color = r.color;
      if (kind === 'spark') { const q = Math.random() * TAU; vx = Math.cos(q); vy = Math.sin(q); speed = between(0.9, 4.3) * r.power * size; }
      if (kind === 'ring') { const q = (i / count) * TAU; vx = Math.cos(q); vy = Math.sin(q) * 0.42 + Math.cos(q) * 0.2; speed = 4 * r.power * size; }
      if (kind === 'double' && i % 2) { speed *= 0.5; color = second; }
      if (kind === 'willow') { speed *= 0.86; color = '#ffc766'; }
      rays.push({ x: r.x, y: r.y, vx: vx * speed, vy: vy * speed, life: 1, color });
    }
    const slow = kind === 'willow' ? 0.0072 : kind === 'spark' ? 0.013 : 0.0125;
    if (this.bursts.length >= MAX_BURSTS) this.bursts.shift();
    this.bursts.push({ kind, rays, slow, crackle: kind === 'willow' || Math.random() < 0.35 });
    this.lights.push({ x: r.x, y: r.y, color: kind === 'willow' ? '#ffc766' : r.color, energy: 1, power: r.power });
    for (let i = 0; i < 5; i++) this.smoke.push({ x: r.x + between(-34, 34) * r.power * size, y: r.y + between(-26, 26) * r.power * size, r: between(34, 62) * r.power * size, life: 1 });
    if (this.smoke.length > 36) this.smoke.splice(0, this.smoke.length - 36);
    this.sound.boom(clamp(0.35 + r.power * 0.4, 0.3, 1), (r.x / this.L.W) * 1.2 - 0.6);
  }

  update(dt) {
    const f = dt * 60;
    const { ctx } = this.sheet;
    const alive = this.busy;
    if (alive) this.dirt = 1.6;
    else if (this.dirt > 0) this.dirt -= dt;
    if (this.dirt > 0) {
      // Стирание к прозрачному не доходит до нуля из-за округления, поэтому в конце холст чистится совсем.
      if (this.dirt <= dt * 1.5) this.sheet.clear();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0,0,0,${1 - 0.76 ** f})`;
      ctx.fillRect(0, 0, this.L.W, this.L.H);
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      this.fly(ctx, f, dt);
      for (const b of this.bursts) this.burn(ctx, b, f);
      this.bursts = this.bursts.filter((b) => b.rays.length);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    for (const l of this.lights) l.energy -= dt / (0.9 + l.power * 0.5);
    this.lights = this.lights.filter((l) => l.energy > 0);
    this.fog(dt);
  }

  fly(ctx, f, dt) {
    for (const r of this.rockets) {
      const [lx, ly] = [r.x, r.y];
      r.t += dt;
      const k = 1 - 0.9 ** f;
      r.x0 += (r.tx - r.x0) * k;
      r.y0 += (r.ty - r.y0) * k;
      const left = Math.hypot(r.tx - r.x0, r.ty - r.y0);
      r.x = r.x0 + Math.sin(r.t * 24) * r.wobble * Math.min(1, left / 160);
      r.y = r.y0;
      ctx.strokeStyle = '#ffdf9c';
      ctx.lineWidth = 2.2 * this.size + 0.6;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      ctx.fillStyle = '#ffb35c';
      for (let i = 0; i < 2; i++) ctx.fillRect(r.x + between(-3, 3), r.y + between(0, 16), 1.5, 1.5);
      if (left < 6) { r.over = true; this.explode(r); }
    }
    this.rockets = this.rockets.filter((r) => !r.over);
  }

  burn(ctx, b, f) {
    const drag = (b.kind === 'willow' ? 0.968 : 0.982) ** f;
    const fall = (b.kind === 'willow' ? 0.034 : 0.03) * f * this.size;
    ctx.lineWidth = (b.kind === 'willow' ? 1.3 : 1.7) * Math.max(0.8, this.size);
    // Лучи одного цвета идут одним росчерком: сотня отдельных линий стоит в разы дороже.
    for (const tone of new Set(b.rays.map((r) => r.color))) {
      const life = b.rays[0].life;
      ctx.globalAlpha = life ** 0.45 * (b.kind === 'willow' ? 0.8 : 1);
      ctx.strokeStyle = tone;
      ctx.beginPath();
      for (const r of b.rays) {
        if (r.color !== tone) continue;
        const ox = r.x;
        const oy = r.y;
        r.vx *= drag; r.vy = r.vy * drag + fall;
        r.x += r.vx * f * 1.5;
        r.y += r.vy * f * 1.5;
        r.life -= b.slow * f * 1.5;
        if (b.kind === 'spark') {
          const j = between(-5, 5) * this.size;
          ctx.moveTo(r.x + j, r.y - j);
          ctx.lineTo(r.x + j + 0.8, r.y - j + 0.8);
          ctx.moveTo(ox, oy);
          ctx.lineTo(r.x, r.y);
        } else if (b.kind === 'willow') {
          ctx.moveTo(ox, oy);
          ctx.lineTo(r.x, r.y);
        } else {
          ctx.moveTo(r.x - r.vx * 3.4, r.y - r.vy * 3.4);
          ctx.lineTo(r.x, r.y);
        }
      }
      ctx.stroke();
    }
    if (b.crackle && b.rays[0].life < 0.42) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff4d2';
      for (const r of b.rays) {
        if (Math.random() > 0.1) continue;
        const s = between(1, 2.8) * this.size;
        ctx.fillRect(r.x + between(-6, 6) - s / 2, r.y + between(-6, 6) - s / 2, s, s);
      }
    }
    b.rays = b.rays[0].life > 0 ? b.rays : [];
  }

  /** Дым и отсвет в небе: маленький холст, растянутый на экран, всё равно ведь мягко. */
  fog(dt) {
    if (!this.smoke.length && !this.lights.length) { if (this.foggy) { this.air.clear(); this.foggy = false; } return; }
    this.foggy = true;
    const { ctx } = this.air;
    this.air.clear();
    for (const s of this.smoke) {
      s.life -= dt / 6.5;
      s.x += dt * 9;
      s.y += dt * 3;
      s.r += dt * 9;
      let color = '#7f8fcf';
      let lit = 0;
      for (const l of this.lights) {
        const k = l.energy * Math.max(0, 1 - Math.hypot(l.x - s.x, l.y - s.y) / (240 * this.size * l.power));
        if (k > lit) { lit = k; color = l.color; }
      }
      glow(ctx, s.x, s.y, s.r, '#8898d6', 0.3 * Math.max(0, s.life) * (s.life > 0.9 ? (1 - s.life) * 10 : 1));
      if (lit > 0.03) glow(ctx, s.x, s.y, s.r, color, 0.5 * lit);
    }
    this.smoke = this.smoke.filter((s) => s.life > 0);
    for (const l of this.lights) glow(ctx, l.x, l.y, 300 * this.size * l.power, l.color, 0.42 * l.energy ** 1.6 * (this.still ? 0.4 : 1));
  }
}

/** Цвет взрыва на миг ложится на стены и снег: маска помнит, что из них ловит свет. */
export class Reflection {
  constructor(parent, layout, layers) {
    this.L = layout;
    this.sheet = sheet(parent, layout, { margin: 0, scale: 0.25, name: 'reflection' });
    const { canvas } = this.sheet;
    this.mask = document.createElement('canvas');
    this.mask.width = canvas.width;
    this.mask.height = canvas.height;
    const m = this.mask.getContext('2d');
    m.scale(0.25, 0.25);
    for (const [layer, alpha] of layers) {
      m.globalAlpha = alpha;
      m.drawImage(layer.canvas, layer.box.x, layer.box.y, layer.box.w, layer.box.h);
    }
    m.globalAlpha = 0.4;
    m.fillRect(0, layout.ground - 10, layout.W, layout.H);
    this.clean = true;
  }

  draw(lights, still) {
    if (!lights.length) { if (!this.clean) { this.sheet.clear(); this.clean = true; } return; }
    this.clean = false;
    const { ctx } = this.sheet;
    const { W, H } = this.L;
    this.sheet.clear();
    const reach = Math.max(W, H) * 0.95;
    // Чистый красный край холста Safari округляет выше непрозрачности, и на ярких окнах выскакивают зелёные точки.
    for (const l of lights) glow(ctx, l.x, l.y + H * 0.22, reach * (0.7 + l.power * 0.3), blend(l.color, '#9aa6d8', 0.14), clamp(l.energy ** 1.5 * 0.75 * l.power, 0, 0.95) * (still ? 0.4 : 1));
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(this.mask, 0, 0);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }
}
