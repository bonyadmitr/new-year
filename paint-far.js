import { INK, TAU, blend, box, cut, fill, glow, grain, hash, hatch, nick, noise, random, rgba } from './print.js?v=0a5ce89f';

/** Небо: три краски и тысячи следов резца, которые огибают луну. */
export function paintSky({ ctx }, L) {
  const { W, H, moon, margin: m } = L;
  const horizon = L.portrait ? L.board.y + H * 0.12 : L.base - H * 0.16;
  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, INK.skyTop);
  g.addColorStop(0.45, INK.skyMid);
  g.addColorStop(0.85, INK.skyLow);
  g.addColorStop(1, blend(INK.skyLow, INK.haze, 0.55));
  ctx.fillStyle = g;
  ctx.fillRect(-m, -m, W + m * 2, H + m * 2);

  const rnd = random(3);
  const tones = [[INK.skyTop, 0.5], [INK.skyLow, 0.42], [blend(INK.skyLow, INK.snow, 0.35), 0.4]];
  const paths = tones.map(() => new Path2D());
  const step = L.low ? 5 : 6;
  for (let y = -m; y < horizon + 40; y += step) {
    for (let x = -m + rnd() * 30; x < W + m; x += 16 + rnd() * 26) {
      const dx = x - moon.x;
      const dy = y - moon.y;
      const d = Math.hypot(dx, dy);
      const near = Math.exp(-((d / (moon.r * 5)) ** 2));
      if (d < moon.r * 1.35) continue;
      const flow = Math.sin(x * 0.0052 + y * 0.011) * 0.2 + Math.sin(x * 0.013 - y * 0.006) * 0.08;
      let angle = flow;
      if (near > 0.08) {
        const around = Math.atan2(dy, dx) + Math.PI / 2;
        angle = Math.atan2(Math.sin(flow) * (1 - near) + Math.sin(around) * near * Math.sign(Math.cos(around) || 1), Math.cos(flow) * (1 - near) + Math.abs(Math.cos(around)) * near);
      }
      const pickLight = near + (Math.sin(x * 0.004 + y * 0.018 + 1.3) + 1) * 0.26 + (y / horizon) * 0.2;
      const r = rnd();
      const tone = r < pickLight * 0.5 ? 2 : r < pickLight ? 1 : 0;
      nick(paths[tone], x, y + rnd() * 3, 14 + rnd() * 24, angle, 0.7 + rnd() * 1.1 + near, (rnd() - 0.5) * 2);
    }
  }
  tones.forEach(([color, alpha], i) => { ctx.globalAlpha = alpha; fill(ctx, paths[i], color); });
  ctx.globalAlpha = 1;

  const stars = new Path2D();
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W;
    const y = rnd() ** 1.4 * horizon * 0.8;
    if (Math.hypot(x - moon.x, y - moon.y) < moon.r * 3) continue;
    const r = 0.9 + rnd() ** 3 * 2.6;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const q = k % 2 ? r * 0.35 : r;
      stars[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    stars.closePath();
  }
  fill(ctx, stars, INK.cream);

  glow(ctx, moon.x, moon.y, moon.r * 5, INK.cream, 0.34);
  grain(ctx, W, H, 0.13);
}

function chimney(ctx, x, base, h, w) {
  const top = base - h;
  fill(ctx, cut([[x - w * 0.36, top], [x + w * 0.36, top], [x + w * 0.62, base], [x - w * 0.62, base]], 0.6), '#5a5f9e');
  // Пар над котельной тянет в одну сторону с дымом салютов.
  const plume = new Path2D();
  const folds = new Path2D();
  for (let i = 0; i < 30; i++) {
    const t = i / 30;
    const r = w * (0.24 + t * 0.85) * (0.75 + 0.4 * hash(i * 3 + h));
    const px = x + w * (0.1 + t * 7);
    const py = top - w * (0.2 + 1.9 * t ** 0.75) + noise(i * 0.7, 2) * w * 0.35;
    const puff = [];
    for (let k = 0; k < 14; k++) puff.push([px + Math.cos((k / 14) * TAU) * r * 1.2, py + Math.sin((k / 14) * TAU) * r * 0.75]);
    plume.addPath(cut(puff, r * 0.08, 6));
    if (i % 2) nick(folds, px, py - r * 0.2, r * 1.6, -0.25, r * 0.13, -r * 0.2);
  }
  ctx.globalAlpha = 0.5;
  fill(ctx, plume, '#7b8ccc');
  fill(ctx, folds, INK.snow);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 3; i++) {
    const y = top + h * (0.03 + i * 0.13);
    fill(ctx, box(x - w * (0.37 + i * 0.03), y, w * (0.74 + i * 0.06), h * 0.065, 0.5), i % 2 ? '#a5abd6' : '#a5485a');
  }
}

function farBlocks(ctx, x0, x1, base, u, seed) {
  const rnd = random(seed);
  const dark = new Path2D();
  for (let x = x0; x < x1;) {
    const w = u * (1.2 + rnd() * 2.4);
    const h = u * (1.6 + rnd() * 2.4);
    const tone = blend(INK.back, INK.skyLow, 0.35 + rnd() * 0.25);
    fill(ctx, box(x, base - h, w, h + 40, 0.8), tone);
    fill(ctx, box(x - 1, base - h - 2, w + 2, 3.5, 0.6), INK.snowMid);
    const p = u * 0.17;
    for (let i = p; i < w - p; i += p) {
      for (let j = p; j < h; j += p * 1.15) {
        if (rnd() < 0.24) fill(ctx, box(x + i, base - h + j, p * 0.5, p * 0.55, 0.2), rgba(rnd() < 0.7 ? INK.gold : INK.orange, 0.75));
        else dark.rect(x + i, base - h + j, p * 0.5, p * 0.55);
      }
    }
    x += w + rnd() * u * 0.5;
  }
  fill(ctx, dark, rgba(INK.night, 0.45));
}

export const cellRect = (B, c, r, big = false) => {
  const s = big ? 0.8 : 0.58;
  return { x: B.x + (c + (1 - s) / 2) * B.pitch, y: B.y + (r + (1 - s) / 2) * B.pitch, w: s * B.pitch, h: s * B.pitch };
};

export function paintBack({ ctx }, L) {
  const { W, H, board: B, portrait, unit: u } = L;
  const p = B.pitch;
  const bottom = B.y + B.h;
  if (!portrait) {
    farBlocks(ctx, -40, W + 40, L.base - u * 0.4, u, 31);
    chimney(ctx, W * 0.872, L.base, u * 7.4, u * 0.5);
    chimney(ctx, W * 0.845, L.base, u * 6.3, u * 0.44);
  } else {
    // В просвете между крышами видна котельная.
    chimney(ctx, W * 0.2, B.y + 30, H * 0.085, u * 0.32);
    chimney(ctx, W * 0.12, B.y + 30, H * 0.06, u * 0.28);
  }

  const over = portrait ? 40 : p * 0.55;
  const x = B.x - over;
  const w = B.w + over * 2;
  const cuts = portrait ? [0, 0.36, 0.7, 1] : [0, 0.24, 0.5, 0.76, 1];
  const steps = portrait ? [0.2, 0.85, 0.3] : [0.35, 1, 0.75, 0.2];
  for (let i = 0; i < steps.length; i++) {
    const sx = x + w * cuts[i];
    const sw = w * (cuts[i + 1] - cuts[i]);
    const top = B.y - p * (0.2 + steps[i]);
    // Машинное отделение лифта и антенны: без них крыша не живая.
    const mx = sx + sw * (0.3 + 0.3 * hash(i + 4));
    fill(ctx, box(mx, top - p * 1.5, p * 3.6, p * 1.8, 0.6), INK.backLight);
    fill(ctx, box(mx - 2, top - p * 1.5 - 2, p * 3.6 + 4, 4, 0.8), INK.snow);
    ctx.strokeStyle = INK.night;
    ctx.lineWidth = Math.max(1, p * 0.1);
    ctx.beginPath();
    const ax = sx + sw * (0.12 + 0.6 * hash(i + 9));
    const ah = p * (2.4 + hash(i) * 2.4);
    ctx.moveTo(ax, top);
    ctx.lineTo(ax, top - ah);
    for (let k = 0; k < 4; k++) {
      const half = p * (0.95 - k * 0.16);
      ctx.moveTo(ax - half, top - ah + k * p * 0.42);
      ctx.lineTo(ax + half, top - ah + k * p * 0.42);
    }
    ctx.stroke();
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, i % 2 ? '#3f5199' : '#394a90');
    g.addColorStop(1, i % 2 ? '#6b7dc0' : '#6476b9');
    ctx.fillStyle = g;
    ctx.fill(box(sx, top, sw + 1, bottom - top + 60, 0.7));
    fill(ctx, box(sx - 2, top - 3, sw + 3, Math.max(4, p * 0.4), 1.2, 9), INK.snow);
    fill(ctx, box(sx, top + p * 0.24, sw, 1.6, 0.6, 9), INK.night);
    if (i) fill(ctx, box(sx - 1, top, 2.2, bottom - top, 0.5), rgba(INK.night, 0.6));
  }

  const seams = new Path2D();
  for (let r = 0; r <= B.rows; r++) seams.addPath(box(x, B.y + r * p - 0.5, w, 0.9, 0.35, 26));
  for (let c = 0; c <= B.cols; c += 2) seams.addPath(box(B.x + c * p - 0.4, B.y, 0.8, B.h, 0.35, 26));
  fill(ctx, seams, rgba(INK.night, 0.42));
  hatch(ctx, { x, y: B.y, w, h: B.h, gap: p * 0.5, len: p * 1.5, width: 0.7, color: '#7f8dcb', alpha: 0.42, seed: 8, density: (px, py) => 0.12 + 0.4 * Math.max(0, Math.sin(px * 0.013 + py * 0.007)) });

  const glass = new Path2D();
  const shine = new Path2D();
  for (let r = 0; r < B.rows; r++) {
    for (let c = 0; c < B.cols; c++) {
      const q = cellRect(B, c, r);
      glass.rect(q.x, q.y, q.w, q.h);
      if (hash(r * 91 + c) < 0.35) nick(shine, q.x + q.w * 0.5, q.y + q.h * 0.4, q.w * 0.8, -0.9, 0.7);
    }
  }
  fill(ctx, glass, '#222a63');
  fill(ctx, shine, rgba(INK.backLight, 0.9));

  const mist = ctx.createLinearGradient(0, L.base - u * 6, 0, L.base);
  mist.addColorStop(0, rgba('#7f8fce', 0));
  mist.addColorStop(1, rgba('#8f9ad2', 0.5));
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = mist;
  ctx.fillRect(-60, L.base - u * 6, W + 120, u * 7);
  ctx.restore();
  grain(ctx, W, H, 0.17);
}
