import { INK, TAU, blend, box, cut, fill, glow, grain, hash, hatch, line, nick, noise, random, rgba } from './print.js?v=0a5ce89f';
import { darkGlass, frame } from './frame.js?v=0a5ce89f';
import { portrait } from './cat.js?v=0a5ce89f';

/** Снежная шапка: сверху бугры, снизу подтёки. */
export function cap(ctx, x, y, w, thick, seed = x, color = INK.snow) {
  const n = Math.max(4, Math.round(w / 9));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const edge = Math.min(1, Math.min(t, 1 - t) * 6 + 0.25);
    pts.push([x - 2 + (w + 4) * t, y - thick * edge * (0.75 + 0.35 * noise(i * 0.6, seed))]);
  }
  for (let i = n; i >= 0; i--) pts.push([x - 2 + (w + 4) * (i / n), y + thick * 0.18 * (1 + noise(i * 1.1, seed + 3))]);
  fill(ctx, cut(pts, 0.4, 30, seed), color);
  const shade = new Path2D();
  for (let i = 0; i < w / 11; i++) nick(shade, x + hash(i + seed) * w, y - thick * 0.12, 6 + hash(i * 3 + seed) * 12, 0, thick * 0.09);
  fill(ctx, shade, INK.snowMid);
}

const RAILS = ['#4f7f8f', '#a8833f', '#8a4a55', '#7480bd', '#5b6fb0', '#8b93c6'];

const junk = {
  skis(ctx, x, y, w, h) {
    for (const [dx, tilt, c] of [[0.05, 0.05, '#d9a95a'], [0.105, 0.03, '#c86a45']]) {
      const bx = x + w * dx;
      line(ctx, [[bx, y + h * 0.86], [bx + w * tilt, y + h * 0.1], [bx + w * tilt + w * 0.03, y + h * 0.03]], Math.max(1.6, w * 0.035), c);
    }
    line(ctx, [[x + w * 0.16, y + h * 0.86], [x + w * 0.12, y + h * 0.2]], 1.1, INK.snowMid);
  },
  sled(ctx, x, y, w, h) {
    const sx = x + w * 0.87;
    line(ctx, [[sx, y + h * 0.88], [sx + w * 0.02, y + h * 0.24], [sx + w * 0.08, y + h * 0.18]], 1.6, INK.snowMid);
    line(ctx, [[sx + w * 0.07, y + h * 0.88], [sx + w * 0.09, y + h * 0.26]], 1.6, INK.snowMid);
    for (let i = 0; i < 5; i++) line(ctx, [[sx, y + h * (0.32 + i * 0.1)], [sx + w * 0.085, y + h * (0.31 + i * 0.1)]], 2, i % 2 ? '#c86a45' : '#d9a95a');
  },
  jars(ctx, x, y, w, h) {
    for (let i = 0; i < 3; i++) {
      const jx = x + w * (0.6 + i * 0.1);
      fill(ctx, box(jx, y + h * 0.5, w * 0.075, h * 0.12, 0.3), ['#9fb35c', '#c8553d', '#b7a24a'][i]);
      fill(ctx, box(jx, y + h * 0.48, w * 0.075, 2, 0.2), INK.cream);
    }
  },
  laundry(ctx, x, y, w, h) {
    line(ctx, [[x + w * 0.06, y + h * 0.2], [x + w * 0.94, y + h * 0.21]], 1, INK.snowMid);
  },
  bike(ctx, x, y, w, h) {
    ctx.strokeStyle = INK.snowMid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x + w * 0.08, y + h * 0.36, h * 0.13, 0, TAU);
    ctx.stroke();
  },
};
const JUNK = Object.keys(junk);

function balcony(ctx, cell, id) {
  const { x, y, w, h } = cell;
  const top = y + h * 0.6;
  const deep = h * 0.34;
  fill(ctx, box(x + w * 0.02, y + h * 0.13, w * 0.96, h * 0.5, 0.4), rgba(INK.night, 0.34));
  junk[JUNK[id % JUNK.length]](ctx, x, y, w, h);
  const color = RAILS[(id * 7) % RAILS.length];
  const style = id % 3;
  if (style === 1) {
    for (let i = 0; i <= 12; i++) line(ctx, [[x + w * (0.05 + i * 0.075), top], [x + w * (0.05 + i * 0.075), top + deep]], 1.3, INK.snowMid);
    fill(ctx, box(x + w * 0.03, top + deep * 0.45, w * 0.94, deep * 0.55, 0.5), rgba(INK.night, 0.75));
  } else {
    fill(ctx, box(x + w * 0.02, top, w * 0.96, deep, 0.7), blend(color, INK.wall, 0.28));
    const ribs = new Path2D();
    const n = style ? 7 : 13;
    for (let i = 0; i < n; i++) nick(ribs, x + w * (0.06 + (0.88 * i) / (n - 1)), top + deep * 0.52, deep * 0.94, Math.PI / 2, style ? 1.6 : 1);
    fill(ctx, ribs, blend(color, INK.night, 0.5));
  }
  fill(ctx, box(x, top + deep, w, h * 0.06, 0.6), INK.wallDark);
  cap(ctx, x + w * 0.02, top + 1, w * 0.96, h * 0.085, id);
}

function loggia(ctx, cell, id) {
  const { x, y, w, h } = cell;
  fill(ctx, box(x + 1, y + h * 0.08, w - 2, h * 0.86, 0.6), INK.wallDark);
  fill(ctx, box(x + 2, y + h * 0.63, w - 4, h * 0.29, 0.6), blend(RAILS[(id * 5) % RAILS.length], INK.wall, 0.55));
  hatch(ctx, { x: x + 3, y: y + h * 0.65, w: w - 6, h: h * 0.25, gap: 4, len: h * 0.18, angle: 1, width: 0.7, color: INK.night, alpha: 0.5, seed: id + 1 });
  fill(ctx, box(x, y + h * 0.92, w, h * 0.08, 0.6), INK.wall);
  cap(ctx, x + 2, y + h * 0.645, w - 4, h * 0.05, id + 4);
}

function outside(ctx, w) {
  const { cell: { x, y, w: cw, h }, id } = w;
  if (id % 5 === 1 && w.floor) {
    // Кондиционер.
    fill(ctx, box(x + cw * 0.3, y + h * 0.85, cw * 0.36, h * 0.15, 0.4), INK.frame);
    ctx.strokeStyle = INK.wallDark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x + cw * 0.42, y + h * 0.925, h * 0.045, 0, TAU);
    ctx.stroke();
    cap(ctx, x + cw * 0.3, y + h * 0.855, cw * 0.36, h * 0.05, id);
  } else if (id % 5 === 3) {
    // Сетка с продуктами за форточкой, холодильник бесплатный.
    const bx = x + cw * 0.89;
    line(ctx, [[bx - cw * 0.05, y + h * 0.3], [bx, y + h * 0.56]], 1, INK.cream);
    fill(ctx, cut([[bx - h * 0.055, y + h * 0.58], [bx + h * 0.05, y + h * 0.57], [bx + h * 0.075, y + h * 0.74], [bx, y + h * 0.8], [bx - h * 0.08, y + h * 0.73]], 0.6, 5), '#a9564c');
  } else if (id % 7 === 2) {
    // Тарелка.
    ctx.save();
    ctx.translate(x + cw * 0.92, y + h * 0.42);
    ctx.rotate(-0.5);
    ctx.fillStyle = INK.snowMid;
    ctx.beginPath();
    ctx.ellipse(0, 0, h * 0.1, h * 0.155, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    line(ctx, [[x + cw * 0.92, y + h * 0.42], [x + cw * 0.82, y + h * 0.48]], 1.4, INK.night);
  }
}

function porch(ctx, h, col, L) {
  const { cw, fh, base } = h;
  const x = h.x + col * cw;
  const y = base - fh;
  fill(ctx, box(x + cw * 0.02, y + fh * 0.12, cw * 0.96, fh * 0.9, 0.6), INK.wallDark);
  fill(ctx, box(x + cw * 0.16, y + fh * 0.26, cw * 0.44, fh * 0.76, 0.6), '#5a3f55');
  hatch(ctx, { x: x + cw * 0.18, y: y + fh * 0.3, w: cw * 0.4, h: fh * 0.7, gap: 4, len: fh * 0.3, angle: 1, width: 0.6, color: '#9a6a68', alpha: 0.7, seed: 4 });
  fill(ctx, box(x + cw * 0.5, y + fh * 0.6, cw * 0.05, fh * 0.12, 0.2), INK.gold);
  // Домофон и листок "не хлопать дверью".
  fill(ctx, box(x + cw * 0.68, y + fh * 0.5, cw * 0.1, fh * 0.16, 0.3), INK.frame);
  fill(ctx, box(x + cw * 0.24, y + fh * 0.4, cw * 0.16, fh * 0.12, 0.4), INK.cream);
  fill(ctx, box(x - cw * 0.12, y + fh * 0.08, cw * 1.24, fh * 0.1, 0.6), INK.wallLight);
  cap(ctx, x - cw * 0.12, y + fh * 0.1, cw * 1.24, fh * 0.17, col + 2);
  const lx = x + cw * 0.8;
  const ly = y + fh * 0.27;
  glow(ctx, lx, ly, fh * 1.1, INK.lamp, 0.55);
  fill(ctx, box(lx - 3, ly - 3, 6, 6, 0.4), '#fff1cf');
  L.pools.push({ x: lx, y: base + fh * 0.2, r: fh * 1.2 });
}

export function paintHouses({ ctx }, L) {
  const { W, H } = L;
  L.pools = [];
  for (const h of L.houses) {
    const { x, y, w, base, cw, fh, kind, seed } = h;
    const tower = kind === 'tower';
    const wall = tower ? '#2f3376' : '#373a80';
    if (tower) {
      fill(ctx, box(x + w - 2, y + fh * 0.12, fh * 0.34, h.h, 0.8), '#232a63');
      fill(ctx, box(x + w * 0.36, y - fh * 0.52, w * 0.34, fh * 0.6, 0.8), INK.wallDark);
      cap(ctx, x + w * 0.36, y - fh * 0.5, w * 0.34, fh * 0.1, 3);
    }
    fill(ctx, box(x, y - 2, w, base - y + 12, 1), wall);

    const rnd = random(seed);
    for (let f = 0; f < h.floors; f++) {
      for (let c = 0; c < h.cols.length; c++) {
        fill(ctx, box(x + c * cw, base - (f + 1) * fh, cw, fh, 0.4), rgba(rnd() < 0.5 ? INK.wallLight : INK.wallDark, rnd() * 0.24));
      }
    }
    hatch(ctx, { x, y, w, h: base - y, gap: 4.5, len: 20, width: 0.75, color: '#7d8bcd', alpha: 0.38, seed, density: (px, py) => 0.14 + 0.5 * Math.max(0, (py - y) / (base - y) - 0.35) + 0.22 * Math.sin(px * 0.03 + py * 0.02) });

    // Швы панелей промазаны битумом: неровно и по-разному толсто.
    const tar = new Path2D();
    for (let f = 0; f <= h.floors; f++) {
      const sy = base - f * fh;
      for (let c = 0; c < h.cols.length; c++) tar.addPath(box(x + c * cw, sy - 1.2 - rnd() * 1.1, cw, 1.6 + rnd() * 2, 1, 8));
    }
    for (let c = 0; c <= h.cols.length; c++) for (let f = 0; f < h.floors; f++) tar.addPath(box(x + c * cw - 1 - rnd() * 0.6, base - (f + 1) * fh, 1.3 + rnd() * 1.5, fh, 0.9, 8));
    fill(ctx, tar, rgba(INK.night, 0.72));

    h.cols.forEach((type, c) => {
      for (let f = 1; f < h.floors; f++) {
        const cell = { x: x + c * cw, y: base - (f + 1) * fh, w: cw, h: fh };
        if (type === 'balcony') balcony(ctx, cell, c * 5 + f + seed);
        if (type === 'loggia') loggia(ctx, cell, c * 3 + f + seed);
      }
    });
    for (const q of L.windows) {
      if (L.houses[q.house] !== h) continue;
      darkGlass(ctx, q);
      frame(ctx, q, false);
      if (q.kind === 'win') outside(ctx, q);
    }

    h.cols.forEach((type, c) => {
      const hidden = L.portrait && x + c * cw > L.shop.x - cw * 0.5 && x + c * cw < L.shop.x + L.shop.w - cw * 0.5;
      if (type === 'stair' && !hidden) porch(ctx, h, c, L);
    });

    roof(ctx, h, L);
    if (tower) {
      // Номер дома.
      const s = fh * 0.24;
      const px = x + w - 2 + fh * 0.03;
      const py = base - fh * 1.3;
      fill(ctx, box(px, py, s * 1.2, s, 0.4), INK.cream);
      ctx.fillStyle = INK.night;
      ctx.font = `${s * 0.86}px Kurale, serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText('17', px + s * 0.2, py + s * 0.54);
    }
    if (L.portrait || (tower && !L.low)) {
      ctx.save();
      // На телефоне понизу стоят ракета и магазин, поэтому писали из окна подъезда.
      if (L.portrait) ctx.translate(x + cw * 2.07, base - fh * 2.2);
      else ctx.translate(x + cw * 3.12, base - fh * 0.06);
      ctx.rotate(-0.05);
      ctx.fillStyle = rgba(INK.cream, L.portrait ? 0.85 : 0.72);
      ctx.font = `${L.portrait ? Math.min(fh * 0.3, cw * 0.29) : fh * 0.24}px "Marck Script", cursive`;
      ctx.fillText('Цой жив', 0, 0);
      ctx.restore();
    }
  }
  shop(ctx, L);
  grain(ctx, W, H, 0.2);
}

function roof(ctx, h, L) {
  const { x, y, w, fh, kind } = h;
  fill(ctx, box(x - 5, y - fh * 0.12, w + 10, fh * 0.15, 0.9), INK.wallDark);
  const rnd = random(h.seed + 5);
  const count = L.portrait ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const ax = x + w * ((i + 0.3 + rnd() * 0.5) / count);
    const ah = fh * (0.7 + rnd() * 0.6);
    const pts = [[ax, y], [ax + 1, y - ah]];
    line(ctx, pts, 1.7, INK.ink);
    for (let k = 0; k < 4; k++) line(ctx, [[ax - fh * (0.26 - k * 0.04), y - ah + k * fh * 0.1], [ax + fh * (0.26 - k * 0.04), y - ah + k * fh * 0.1 + 1]], 1.4, INK.ink);
  }
  for (let i = 0; i < (kind === 'khru' ? 3 : 1); i++) {
    const vx = x + w * (0.16 + i * 0.31);
    fill(ctx, box(vx, y - fh * 0.38, fh * 0.42, fh * 0.32, 0.7), '#5d4a6d');
    cap(ctx, vx, y - fh * 0.36, fh * 0.42, fh * 0.1, i);
  }
  cap(ctx, x - 6, y - fh * 0.1, w + 12, fh * 0.17, h.seed);
  const ice = new Path2D();
  for (let i = 0; i < w / 13; i++) {
    const ix = x + rnd() * w;
    const len = fh * (0.06 + rnd() ** 2 * 0.24);
    ice.moveTo(ix - 1.8, y - fh * 0.07);
    ice.lineTo(ix + 1.8, y - fh * 0.07);
    ice.lineTo(ix + 0.2, y - fh * 0.07 + len);
    ice.closePath();
  }
  fill(ctx, ice, INK.snow);
}

function shop(ctx, L) {
  const { shop: s, clock, unit: u } = L;
  fill(ctx, box(s.x, s.y, s.w, s.h + 10, 1), '#46539a');
  hatch(ctx, { x: s.x, y: s.y, w: s.w, h: s.h, gap: 4, len: 14, width: 0.7, color: '#8b98d6', alpha: 0.5, seed: 14 });
  const gx = s.x + s.w * (L.portrait ? 0.29 : 0.05);
  const gy = s.y + s.h * 0.36;
  const gw = s.w * 0.62;
  const gh = s.h * 0.5;
  fill(ctx, box(gx, gy, gw, gh, 0.6), INK.glass);
  L.shop.glass = { x: gx, y: gy, w: gw, h: gh };
  const door = s.x + s.w * (L.portrait ? 0.055 : 0.76);
  L.shop.door = { x: door, y: s.y + s.h * 0.32, w: s.w * 0.17, h: s.h * 0.68 };
  fill(ctx, box(s.x - 5, s.y - 3, s.w + 10, s.h * 0.27, 0.8), '#2a3272');
  cap(ctx, s.x - 5, s.y - 1, s.w + 10, u * 0.14, 8);

  const pad = clock.h * 0.13;
  fill(ctx, box(clock.x - pad, clock.y - pad, clock.w + pad * 2, clock.h + pad * 2, 0.8), INK.ink);
  cap(ctx, clock.x - pad, clock.y - pad + 1, clock.w + pad * 2, u * 0.11, 5);
}

export function paintYard({ ctx }, L) {
  const { W, H, base, unit: u, margin: m } = L;
  const top = (x) => base + u * 0.03 + noise(x * 0.012, 4) * u * 0.07;
  const pts = [];
  for (let x = -m; x <= W + m; x += 16) pts.push([x, top(x)]);
  const g = ctx.createLinearGradient(0, base, 0, H);
  g.addColorStop(0, '#7e92d0');
  g.addColorStop(0.45, '#8ea3dd');
  g.addColorStop(1, '#a9bbe9');
  ctx.fillStyle = g;
  ctx.fill(cut([...pts, [W + m, H + m], [-m, H + m]], 0.8));

  const rnd = random(15);
  for (let i = 0; i < 5; i++) {
    const y = base + (H - base) * (0.14 + i * 0.13);
    const crest = [];
    for (let x = -m; x <= W + m; x += 22) crest.push([x, y + noise(x * 0.0065 + i * 7, 6 + i) * u * 0.22]);
    const back = crest.map(([x, cy], k) => [x, cy + u * (0.06 + 0.09 * hash(k + i * 31))]).reverse();
    fill(ctx, cut([...crest, ...back], 0.6), rgba(i % 2 ? INK.snow : INK.snowDeep, i % 2 ? 0.5 : 0.4));
  }
  const dents = new Path2D();
  const lights = new Path2D();
  for (let i = 0; i < W * 0.5; i++) {
    const y = base + u * 0.12 + rnd() * (H - base);
    nick(rnd() < 0.55 ? dents : lights, rnd() * W, y, 10 + rnd() * 30, noise(y * 0.03, 2) * 0.12, 0.8 + rnd() * 0.9, rnd() * 3 - 1);
  }
  fill(ctx, dents, rgba(INK.snowDeep, 0.6));
  fill(ctx, lights, rgba('#dfe8fb', 0.75));

  // Тропинка от подъезда: её протоптали, а не расчистили.
  const from = L.portrait ? W * 0.31 : L.houses[0].x + L.houses[0].cw * 2.45;
  const steps = new Path2D();
  const n = L.portrait ? 15 : 26;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const x = from + (L.portrait ? W * 0.32 : W * 0.24) * t ** 1.3 + (i % 2 ? 1 : -1) * u * 0.055;
    const y = base + u * 0.18 + (H * 0.93 - base) * t * 0.72;
    steps.ellipse(x, y, u * 0.055 * (0.7 + t * 0.6), u * 0.028 * (0.7 + t * 0.6), 0.3, 0, TAU);
    steps.closePath();
  }
  fill(ctx, steps, rgba(INK.snowDeep, 0.85));

  for (const p of L.pools) pool(ctx, p.x, p.y, p.r, 0.75);
  for (const lamp of L.lamps) pool(ctx, lamp.x + lamp.side * u * 0.5, lamp.base, u * 2.4, 1);
}

/** Пятно фонаря на снегу: тёплые насечки расходятся от середины. */
function pool(ctx, x, y, r, power) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.26);
  glow(ctx, 0, 0, r, INK.lamp, 0.62 * power);
  ctx.restore();
  const rnd = random(Math.round(x));
  const cuts = new Path2D();
  for (let i = 0; i < r * 0.7; i++) {
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd());
    nick(cuts, x + Math.cos(a) * d * r * 0.85, y + Math.sin(a) * d * r * 0.2, 8 + rnd() * 16, Math.sin(a) * 0.12, 1 + (1 - d) * 1.1);
  }
  ctx.globalAlpha = 0.55 * power;
  fill(ctx, cuts, '#ffe6b0');
  ctx.globalAlpha = 1;
}

export function paintLamps({ ctx }, L) {
  const { unit: u } = L;
  L.lamps.forEach((lamp) => {
    const { x, top, base, side } = lamp;
    const hx = x + side * u * 0.55;
    const hy = top + u * 0.02;
    lamp.head = { x: hx, y: hy };
    const spread = u * 1.35;
    const cone = ctx.createLinearGradient(0, hy, 0, base);
    cone.addColorStop(0, rgba(INK.lamp, 0.5));
    cone.addColorStop(0.35, rgba(INK.lamp, 0.2));
    cone.addColorStop(1, rgba(INK.lamp, 0.05));
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(hx - u * 0.1, hy);
    ctx.lineTo(hx + u * 0.1, hy);
    ctx.lineTo(hx + spread, base);
    ctx.quadraticCurveTo(hx, base + u * 0.4, hx - spread, base);
    ctx.fill();
    const rays = new Path2D();
    const rnd = random(Math.round(x) + 3);
    for (let i = 0; i < 46; i++) {
      const a = Math.PI / 2 + (rnd() - 0.5) * 0.95;
      const d = u * (0.35 + rnd() * 2);
      nick(rays, hx + Math.cos(a) * d, hy + Math.sin(a) * d, u * (0.12 + rnd() * 0.3), a, 0.9);
    }
    ctx.globalAlpha = 0.42;
    fill(ctx, rays, '#ffe2a6');
    ctx.globalAlpha = 1;
    glow(ctx, hx, hy + u * 0.05, u * 1.3, INK.lamp, 0.75);

    const t = Math.max(2.6, u * 0.075);
    fill(ctx, cut([[x - t * 0.6, top + u * 0.2], [x + t * 0.6, top + u * 0.2], [x + t, base + 10], [x - t, base + 10]], 0.7), INK.ink);
    line(ctx, [[x, top + u * 0.26], [x + side * u * 0.08, top + u * 0.05], [hx - side * u * 0.12, hy - u * 0.05]], t * 0.9, INK.ink);
    fill(ctx, cut([[hx - u * 0.2, hy + u * 0.02], [hx - u * 0.13, hy - u * 0.1], [hx + u * 0.13, hy - u * 0.1], [hx + u * 0.2, hy + u * 0.02]], 0.5), INK.ink);
    fill(ctx, box(hx - u * 0.13, hy, u * 0.26, u * 0.07, 0.6), '#fff3d4');
    cap(ctx, hx - u * 0.17, hy - u * 0.09, u * 0.34, u * 0.09, x);
    // Объявление на столбе: "пропал кот".
    const note = lamp.note = { x: x - u * 0.21, y: base - u * 1.12, w: u * 0.42, h: u * 0.52 };
    fill(ctx, box(note.x, note.y, note.w, note.h, 0.6), INK.cream);
    ctx.fillStyle = INK.night;
    ctx.font = `${note.w * 0.4}px Kurale, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('кот', x, note.y + note.h * 0.2);
    ctx.textAlign = 'left';
    portrait(ctx, x, note.y + note.h * 0.64, note.w * 0.23);
    line(ctx, [[x - note.w * 0.28, note.y + note.h * 0.91], [x + note.w * 0.28, note.y + note.h * 0.91]], 1.1, INK.night);
    cap(ctx, x - u * 0.35, base + u * 0.06, u * 0.7, u * 0.13, x + 4);
  });
}

function limb(ctx, x, y, len, angle, width, depth, rnd) {
  const bend = angle + (rnd() - 0.5) * 0.35;
  const ex = x + Math.cos(bend) * len;
  const ey = y + Math.sin(bend) * len;
  const nx = -Math.sin(bend);
  const ny = Math.cos(bend);
  const w2 = width * 0.68;
  fill(ctx, cut([[x + nx * width, y + ny * width], [ex + nx * w2, ey + ny * w2], [ex - nx * w2, ey - ny * w2], [x - nx * width, y - ny * width]], 0.4, 10), INK.ink);
  const flat = Math.abs(Math.cos(bend));
  if (flat > 0.42 && len > 7) {
    const snow = new Path2D();
    nick(snow, (x + ex) / 2, (y + ey) / 2 - width * 0.9 - 0.8, len * 0.9, bend, Math.max(1.1, width * 0.75) * flat);
    fill(ctx, snow, INK.snow);
  }
  if (depth === 0) return;
  const kids = depth > 3 ? 2 : 2 + (rnd() < 0.45 ? 1 : 0);
  for (let i = 0; i < kids; i++) {
    const side = kids === 1 ? 0 : (i / (kids - 1)) * 2 - 1;
    limb(ctx, ex, ey, len * (0.68 + rnd() * 0.18), bend + side * (0.36 + rnd() * 0.22), w2 * 0.92, depth - 1, rnd);
  }
}

export function paintTrees({ ctx }, L) {
  for (const tree of L.trees) {
    limb(ctx, tree.x, tree.base, tree.h * 0.27, -Math.PI / 2 + tree.lean, tree.h * 0.02, 6, random(tree.seed));
    cap(ctx, tree.x - tree.h * 0.09, tree.base + 3, tree.h * 0.18, tree.h * 0.035, 6);
  }
}

/** Кузов и стёкла: по ним же ложится грязь и бежит блик. */
export function carShape({ x, w, base }) {
  const h = w * 0.36;
  const at = (px, py) => [x + px * w, base - h + py * h];
  const body = cut([at(0.0, 0.5), at(0.02, 0.42), at(0.26, 0.38), at(0.35, 0.05), at(0.69, 0.04), at(0.79, 0.39), at(0.985, 0.43), at(1, 0.55), at(0.99, 0.82), at(0.9, 0.86), at(0.86, 0.72), at(0.74, 0.7), at(0.69, 0.88), at(0.3, 0.88), at(0.26, 0.72), at(0.14, 0.72), at(0.1, 0.86), at(0.01, 0.82)], 0.8, 12);
  const glass = cut([at(0.29, 0.38), at(0.37, 0.12), at(0.51, 0.115), at(0.51, 0.38)], 0.5);
  glass.addPath(cut([at(0.535, 0.38), at(0.535, 0.115), at(0.67, 0.12), at(0.74, 0.38)], 0.5));
  return { h, at, body, glass };
}

/** "Копейка": по силуэту её узнают все. Здесь она чистая, грязь лежит отдельным слоем, снег на крыше и капоте кладёт snow.js. */
export function paintCar({ ctx }, L) {
  const { x, w, base } = L.car;
  const shape = L.car.shape = carShape(L.car);
  const { h, at } = shape;
  for (const px of [0.2, 0.79]) {
    ctx.fillStyle = INK.ink;
    ctx.beginPath();
    ctx.arc(...at(px, 0.88), h * 0.19, 0, TAU);
    ctx.fill();
    ctx.fillStyle = INK.frame;
    ctx.beginPath();
    ctx.arc(...at(px, 0.88), h * 0.085, 0, TAU);
    ctx.fill();
  }
  fill(ctx, shape.body, '#39a3ad');
  fill(ctx, cut([at(0.02, 0.63), at(0.99, 0.62), at(0.98, 0.66), at(0.02, 0.67)], 0.5), '#9cc0c4');
  fill(ctx, shape.glass, INK.night);
  const sky = new Path2D();
  for (const [px, py] of [[0.41, 0.24], [0.45, 0.27], [0.6, 0.23], [0.64, 0.27]]) nick(sky, ...at(px, py), h * 0.3, -1.05, h * 0.028);
  fill(ctx, sky, rgba('#9db4ec', 0.8));
  fill(ctx, box(...at(0.522, 0.38), 1.6, h * 0.42, 0.4), INK.night);
  for (const px of [0.44, 0.665]) fill(ctx, box(...at(px, 0.47), w * 0.04, 2.4, 0.3), INK.frame);
  fill(ctx, box(...at(-0.015, 0.73), w * 0.1, h * 0.07, 0.4), INK.frame);
  fill(ctx, box(...at(0.915, 0.73), w * 0.1, h * 0.07, 0.4), INK.frame);
  fill(ctx, box(...at(0.005, 0.5), w * 0.02, h * 0.14, 0.4), INK.red);
  ctx.fillStyle = INK.cream;
  ctx.beginPath();
  ctx.ellipse(...at(0.98, 0.54), w * 0.014, h * 0.075, 0, 0, TAU);
  ctx.fill();
  hatch(ctx, { x: x + w * 0.03, y: base - h * 0.52, w: w * 0.92, h: h * 0.34, gap: 4, len: 16, width: 0.8, color: '#8fd3d6', alpha: 0.6, seed: 3, density: (_, py) => (py < base - h * 0.35 ? 0.5 : 0.18) });
  cap(ctx, x - w * 0.05, base + 4, w * 1.1, h * 0.17, 11, '#a9bbe9');
  L.car.lights = { front: at(0.98, 0.54), rear: at(0.012, 0.56), h };
}

export function paintBench({ ctx }, L) {
  if (!L.bench) return;
  const { x, w, base } = L.bench;
  const h = w * 0.42;
  const shape = L.bench.shape = new Path2D();
  for (const y of [0.96, 0.76, 0.46]) shape.rect(x, base - h * y, w, h * 0.12);
  for (const k of [0.12, 0.84]) {
    shape.rect(x + w * k - w * 0.02, base - h, w * 0.09, h);
    line(ctx, [[x + w * k, base + 3], [x + w * k, base - h * 0.45], [x + w * k - w * 0.02, base - h]], w * 0.028, INK.ink);
    line(ctx, [[x + w * (k + 0.05), base + 4], [x + w * (k + 0.05), base - h * 0.43]], w * 0.028, INK.ink);
  }
  for (const [y, c] of [[0.96, '#6d8f7d'], [0.76, '#6d8f7d'], [0.46, '#8aa893']]) fill(ctx, box(x, base - h * y, w, h * 0.12, 0.6), c);
}

/** Лазалка-ракета из каждого второго двора. Рисуется вокруг (0, 0) у земли. */
export function drawRocket(ctx, h, solid = 0) {
  const tone = ['#c8553d', '#d9a95a', '#7fa9b5'];
  const half = (t) => h * 0.17 * Math.sin(Math.PI * (0.1 + t * 0.78)) ** 0.7;
  const w = Math.max(1.6, h * 0.018) * (1 + solid * 1.6);
  if (solid) {
    const hull = [];
    for (let k = 0; k <= 12; k++) hull.push([half(1 - k / 12) * (k === 12 ? 0.1 : 1), -h * (0.12 + (0.8 * k) / 12)]);
    ctx.globalAlpha = solid;
    fill(ctx, cut([...hull, ...hull.map(([x, y]) => [-x, y]).reverse()], 0, 90, 1), '#f0dcb4');
    ctx.globalAlpha = 1;
  }
  for (let i = -2; i <= 2; i++) {
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      pts.push([(i / 2) * half(1 - t) * (k === 12 ? 0.1 : 1), -h * (0.12 + 0.8 * t)]);
    }
    line(ctx, pts, w, i % 2 ? tone[1] : tone[0]);
  }
  for (const t of [0.12, 0.32, 0.52, 0.7, 0.85]) {
    const r = half(1 - t);
    ctx.strokeStyle = tone[2];
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(0, -h * (0.12 + 0.8 * t), r, r * 0.22, 0, 0, TAU);
    ctx.stroke();
  }
  for (const s of [-1, 1]) line(ctx, [[s * half(0.95) * 1.1, -h * 0.2], [s * h * 0.17, 0], [s * h * 0.1, -h * 0.02]], w * 1.2, tone[0]);
  line(ctx, [[0, -h * 0.92], [0, -h]], w, tone[1]);
  const cap2 = new Path2D();
  nick(cap2, 0, -h * 0.93, h * 0.09, 0, h * 0.022);
  nick(cap2, -h * 0.05, -h * 0.72, h * 0.12, -0.25, h * 0.014);
  nick(cap2, h * 0.07, -h * 0.55, h * 0.1, 0.2, h * 0.012);
  fill(ctx, cap2, INK.snow);
}
