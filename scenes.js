import { INK, TAU, hash } from './print.js?v=c3633ec2';
import { more } from './scenes-more.js?v=c3633ec2';

/**
 * Комнаты. Высота окна всегда 100, ширина W; ноль слева сверху.
 * DARK - люди, MID - мебель: два тона, как в двухцветной печати.
 */
export const DARK = '#3a1f45';
export const MID = '#b8602f';
export const PALE = '#fff0c2';

export const disk = (c, x, y, r, color = DARK) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
export const rect = (c, x, y, w, h, color = MID) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
export const poly = (c, pts, color = DARK) => { c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); c.fill(); };
export const stroke = (c, pts, w = 8, color = DARK) => {
  c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round';
  c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke();
};

/** Человек по пояс; руки заданы углом плеча и локтя, 0 - вниз, плюс - вперёд (вправо). */
export function person(c, x, y, { size = 1, hair = 'short', left = [0.2, 0.2], right = [0.2, 0.2], face = 1, lean = 0, dress = false, color = DARK } = {}) {
  c.save();
  c.translate(x, y);
  c.rotate(lean);
  c.scale(size * face, size);
  const arm = ([a, b], shoulder) => {
    const ex = shoulder + Math.sin(a) * 19;
    const ey = -36 + Math.cos(a) * 19;
    stroke(c, [[shoulder, -36], [ex, ey], [ex + Math.sin(a + b) * 17, ey + Math.cos(a + b) * 17]], 7.5, color);
  };
  poly(c, dress ? [[-12, -42], [12, -42], [11, -14], [23, 34], [-23, 34]] : [[-15, -41], [-9, -45], [9, -45], [15, -41], [14, 34], [-14, 34]], color);
  rect(c, -4, -52, 8, 12, color);
  disk(c, 0, -60, 11, color);
  if (hair === 'bun') disk(c, -7, -72, 6, color);
  if (hair === 'long') { poly(c, [[-12, -62], [2, -72], [6, -62], [-6, -34], [-16, -36]], color); }
  if (hair === 'tail') stroke(c, [[-8, -66], [-18, -60], [-19, -46]], 6, color);
  if (hair === 'curly') for (let i = 0; i < 6; i++) disk(c, Math.cos(i * 0.62 + 3.1) * 11, -62 + Math.sin(i * 0.62 + 3.1) * 11, 5.5, color);
  if (hair === 'cone') poly(c, [[-9, -68], [8, -70], [2, -92]], INK.red);
  if (face) poly(c, [[9, -62], [14, -57], [9, -55]], color);
  arm(left, -11);
  arm(right, 11);
  c.restore();
}

const carpet = (c, x, y, w, h) => {
  rect(c, x, y, w, h, '#b5442f');
  rect(c, x + w * 0.08, y + h * 0.1, w * 0.84, h * 0.8, '#d98a45');
  rect(c, x + w * 0.16, y + h * 0.2, w * 0.68, h * 0.6, '#a03a33');
  poly(c, [[x + w / 2, y + h * 0.26], [x + w * 0.72, y + h / 2], [x + w / 2, y + h * 0.74], [x + w * 0.28, y + h / 2]], '#e3a35a');
};
export const lampshade = (c, x, sway = 0) => {
  stroke(c, [[x, 0], [x + sway, 14]], 1.6, MID);
  poly(c, [[x + sway - 5, 13], [x + sway + 5, 13], [x + sway + 14, 26], [x + sway - 14, 26]], '#d9622e');
  rect(c, x + sway - 13, 25, 26, 2.5, PALE);
};
export const table = (c, W, y = 78) => { rect(c, W * 0.04, y, W * 0.92, 5, '#8a4430'); rect(c, W * 0.04, y + 5, W * 0.92, 30, '#f3d8a6'); };
export const fir = (c, x, y, h, t, lights = true) => {
  for (let i = 0; i < 4; i++) {
    const ty = y - h + i * h * 0.21;
    const half = h * (0.13 + i * 0.075);
    poly(c, [[x, ty], [x + half, ty + h * 0.33], [x + half * 0.3, ty + h * 0.29], [x - half * 0.3, ty + h * 0.29], [x - half, ty + h * 0.33]], '#2f5a4a');
  }
  rect(c, x - 3, y - h * 0.07, 6, h * 0.1, DARK);
  if (lights) {
    for (let i = 0; i < 11; i++) {
      const q = 0.18 + (i / 11) * 0.7;
      const on = (Math.floor(t * 2.2) + i) % 3;
      disk(c, x + Math.sin(i * 2.4) * h * 0.3 * q, y - h + q * h, on ? 2.4 : 3.4, ['#ffd269', '#e8503a', '#8fd0e8'][(i + on) % 3]);
    }
  }
  poly(c, [[x, y - h - 8], [x + 3, y - h - 1], [x + 9, y - h - 1], [x + 4, y - h + 3], [x + 6, y - h + 9], [x, y - h + 5], [x - 6, y - h + 9], [x - 4, y - h + 3], [x - 9, y - h - 1], [x - 3, y - h - 1]], INK.red);
};
export const steam = (c, x, y, t) => {
  for (let i = 0; i < 3; i++) {
    const q = (t * 0.45 + i / 3) % 1;
    c.globalAlpha = 0.65 * (1 - q);
    disk(c, x + Math.sin(q * 6 + i * 2) * 5, y - q * 34, 3 + q * 7, PALE);
  }
  c.globalAlpha = 1;
};
export const bottle = (c, x, y, h = 24, color = '#3f6b4a') => { rect(c, x - 3.4, y - h * 0.62, 6.8, h * 0.62, color); rect(c, x - 1.5, y - h, 3, h * 0.42, color); rect(c, x - 1.8, y - h, 3.6, 4, INK.gold); };

export const scenes = {
  ...more,
  tree(c, W, t) {
    fir(c, W * 0.7, 98, 82, t);
    const up = 0.5 + 0.5 * Math.sin(t * 1.4);
    const a = 1.2 + up * 0.75;
    person(c, W * 0.3, 98, { hair: 'tail', right: [a, 0.35], left: [0.3, 0.6], dress: true });
    const ex = W * 0.3 + 11 + Math.sin(a) * 19 + Math.sin(a + 0.35) * 18;
    const ey = 62 + Math.cos(a) * 19 + Math.cos(a + 0.35) * 18;
    disk(c, ex + 1, ey + 5, 4.6, '#e8503a');
  },
  cat(c, W, t) {
    const x = W * 0.52;
    poly(c, [[0, 0], [W * 0.17, 0], [W * 0.1, 50], [W * 0.13, 100], [0, 100]], '#d9622e');
    poly(c, [[W, 0], [W * 0.83, 0], [W * 0.9, 50], [W * 0.87, 100], [W, 100]], '#d9622e');
    const look = Math.sin(t * 0.7) > 0 ? 1 : -1;
    c.fillStyle = DARK;
    c.beginPath(); c.ellipse(x, 82, 17, 25, 0, 0, TAU); c.fill();
    const hx = x + look * 3;
    const hy = 50 + Math.sin(t * 2.1) * 0.8;
    disk(c, hx, hy, 14);
    poly(c, [[hx - 13, hy - 5], [hx - 11, hy - 22], [hx - 2, hy - 12]]);
    poly(c, [[hx + 13, hy - 5], [hx + 11, hy - 22], [hx + 2, hy - 12]]);
    if (t % 3.7 > 0.18) for (const s of [-1, 1]) { disk(c, hx + s * 5.4 + look * 1.5, hy - 1, 3, '#ffe27a'); rect(c, hx + s * 5.4 + look * 2.4 - 0.6, hy - 3.4, 1.3, 5, DARK); }
    const s = Math.sin(t * 2.6) * 10;
    stroke(c, [[x + 14, 95], [x + 28, 94], [x + 35 + s * 0.3, 84], [x + 33 + s, 72]], 6);
  },
  tv(c, W, t) {
    rect(c, 0, 0, W, 100, `rgba(38,58,128,${0.6 + 0.16 * Math.sin(Math.floor(t * 7) * 2.3)})`);
    const f = 0.72 + 0.28 * hash(Math.floor(t * 6));
    rect(c, W * 0.24, 12, W * 0.52, 44, INK.ink);
    rect(c, W * 0.26, 15, W * 0.48, 38, `rgba(${150 + f * 60},${205 + f * 30},255,${f})`);
    // Спасская башня: её видно в любом телевизоре этой ночью.
    poly(c, [[W * 0.46, 53], [W * 0.46, 32], [W * 0.475, 32], [W * 0.5, 17], [W * 0.525, 32], [W * 0.54, 32], [W * 0.54, 53]], '#a8453d');
    disk(c, W * 0.5, 37, 3.4, INK.gold);
    for (const [k, r] of [[0.2, 12], [0.48, 9], [0.78, 13]]) { disk(c, W * k, 82 - r * 0.4 + Math.sin(t * 1.3 + k * 9) * 1.1, r, INK.ink); }
    rect(c, W * 0.03, 84, W * 0.94, 20, INK.ink);
  },
  dance(c, W, t) {
    lampshade(c, W * 0.5, Math.sin(t * 2) * 1.5);
    const turn = Math.cos(t * 1.5);
    const x = W * 0.5 + Math.sin(t * 0.75) * W * 0.12;
    const tilt = Math.sin(t * 3) * 0.07;
    person(c, x - 11 * turn, 104, { left: [0.5, 0.5], right: [1.35, 0.25], lean: tilt, face: turn < 0 ? -1 : 1 });
    person(c, x + 12 * turn, 105, { size: 0.93, hair: 'long', dress: true, left: [1.2, 0.6], right: [0.5, 0.5], lean: tilt, face: turn < 0 ? 1 : -1, color: '#7a2a3d' });
  },
  olivier(c, W, t) {
    rect(c, W * 0.62, 8, W * 0.3, 28); rect(c, W * 0.76, 8, 1.5, 28, '#8a4430');
    const chop = Math.abs(Math.sin(t * 7));
    person(c, W * 0.36, 94, { hair: 'bun', right: [0.75, 0.9 - chop * 0.45], left: [0.5, 1.1], lean: 0.05 });
    table(c, W);
    poly(c, [[W * 0.7, 62], [W * 0.95, 62], [W * 0.9, 78], [W * 0.75, 78]], '#f8efd8');
    for (let i = 0; i < 7; i++) disk(c, W * (0.72 + i * 0.034), 61 - (i % 3) * 2, 3, ['#8fae4e', '#e58b43', '#f3e2b0'][i % 3]);
    rect(c, W * 0.44, 75, W * 0.2, 3.4, '#8a4430');
    stroke(c, [[W * 0.6, 73 - chop * 9], [W * 0.5, 74 - chop * 3]], 2.6, '#dfe6f5');
  },
  child(c, W, t) {
    // Зайчик с утренника ждёт гостей у стекла.
    const wave = Math.sin(t * 5) * (t % 6 < 2.6 ? 0.45 : 0);
    const x = W * 0.5;
    const nod = Math.sin(t * 1.6) * 1.2;
    const white = '#fffaf0';
    for (const s of [-1, 1]) {
      const tip = s * (13 + Math.sin(t * 2.2 + s) * 2);
      stroke(c, [[x + s * 7, 44 + nod], [x + s * 9, 26 + nod], [x + tip, 12 + nod]], 10, white);
      stroke(c, [[x + s * 8, 36 + nod], [x + s * 9, 26 + nod], [x + tip * 0.95, 17 + nod]], 4, '#f0a08c');
    }
    poly(c, [[x - 24, 102], [x - 15, 76], [x + 15, 76], [x + 24, 102]], white);
    disk(c, x, 57 + nod, 21, white);
    disk(c, x, 60 + nod, 15.5, '#f3c29a');
    for (const s of [-1, 1]) { disk(c, x + s * 5.6, 58 + nod, t % 4.1 < 0.15 ? 0.8 : 2.1); disk(c, x + s * 9, 65 + nod, 3, '#ec9070'); }
    disk(c, x, 63 + nod, 2, '#c8553d');
    stroke(c, [[x - 4, 67.5 + nod], [x, 69.5 + nod], [x + 4, 67.5 + nod]], 1.6);
    stroke(c, [[x - 18, 92], [x - 31, 76]], 9, white);
    disk(c, x - 32, 73, 6, '#f3c29a');
    stroke(c, [[x + 18, 92], [x + 31 + wave * 6, 76], [x + 32 + wave * 22, 60]], 9, white);
    disk(c, x + 32 + wave * 22, 56, 6, '#f3c29a');
  },
  knit(c, W, t) {
    carpet(c, W * 0.4, 6, W * 0.52, 44);
    const rock = Math.sin(t * 1.5) * 0.06;
    c.save();
    c.translate(W * 0.42, 100); c.rotate(rock);
    rect(c, -26, -62, 9, 70, '#8a4430');
    person(c, 0, 0, { hair: 'bun', left: [0.6, 1.0], right: [0.6, 1.0 + Math.sin(t * 9) * 0.12] });
    stroke(c, [[20, -25], [36, -34 + Math.sin(t * 9) * 3]], 1.8, PALE);
    stroke(c, [[22, -22], [37, -23 - Math.sin(t * 9) * 3]], 1.8, PALE);
    poly(c, [[20, -24], [34, -22], [36, 14], [22, 16]], '#c8553d');
    c.restore();
    disk(c, W * 0.82, 92, 8, '#c8553d');
  },
  guitar(c, W, t) {
    const strum = Math.sin(t * 8) * 0.22;
    person(c, W * 0.46, 98, { hair: 'curly', left: [0.7, 0.9], right: [0.35 + strum * 0.4, 1.1 + strum] , lean: Math.sin(t * 2) * 0.03 });
    c.save();
    c.translate(W * 0.5, 80); c.rotate(-0.32);
    c.fillStyle = '#d98a3a';
    c.beginPath(); c.ellipse(9, 0, 13, 13, 0, 0, TAU); c.ellipse(-7, 1, 17, 17, 0, 0, TAU); c.fill();
    disk(c, 1, 0, 5, DARK);
    rect(c, 18, -3, 42, 5, '#7a3b28'); rect(c, 58, -5, 9, 9, '#7a3b28');
    c.restore();
    for (let i = 0; i < 2; i++) {
      const q = (t * 0.4 + i * 0.5) % 1;
      c.globalAlpha = 1 - q;
      const nx = W * 0.76 + Math.sin(q * 5) * 5, ny = 46 - q * 32;
      disk(c, nx, ny, 3.4); stroke(c, [[nx + 3, ny], [nx + 3, ny - 12], [nx + 8, ny - 9]], 1.8);
    }
    c.globalAlpha = 1;
  },
  moroz(c, W, t) {
    const x = W * 0.45, bob = Math.sin(t * 2.4) * 1.5;
    poly(c, [[x + 14, 100], [x + 16, 60], [x + 36, 50], [x + 46, 72], [x + 42, 100]], '#8a5a34');
    poly(c, [[x - 26, 104], [x - 18, 48 + bob], [x + 18, 48 + bob], [x + 26, 104]], INK.red);
    rect(c, x - 5, 56 + bob, 10, 50, PALE);
    disk(c, x, 38 + bob, 13, '#eab38a');
    poly(c, [[x - 15, 32 + bob], [x - 10, 13 + bob], [x + 10, 13 + bob], [x + 15, 32 + bob]], INK.red);
    rect(c, x - 17, 28 + bob, 34, 6, PALE);
    // Борода на резинке: её всё время поправляют.
    const slip = t % 5 < 1 ? 7 * Math.sin((t % 5) * Math.PI) : 0;
    poly(c, [[x - 14, 38 + bob + slip], [x + 14, 38 + bob + slip], [x + 10, 60 + bob + slip], [x, 72 + bob + slip], [x - 10, 60 + bob + slip]], '#fffaf0');
    disk(c, x - 5, 36 + bob, 1.8); disk(c, x + 5, 36 + bob, 1.8);
    stroke(c, [[x - 18, 56 + bob], [x - 30, 68 + bob], [x - 14 , 54 + bob + slip]], 8, '#a92a20');
  },
  stove(c, W, t) {
    rect(c, W * 0.55, 70, W * 0.45, 32, '#f3e3c2'); rect(c, W * 0.6, 80, W * 0.34, 14, INK.amber);
    rect(c, W * 0.66, 56, W * 0.22, 14, DARK); rect(c, W * 0.64, 53, W * 0.26, 3.5, DARK);
    steam(c, W * 0.77, 50, t);
    person(c, W * 0.32, 98, { hair: 'bun', right: [1.15, 0.5 + Math.sin(t * 4) * 0.18], left: [0.2, 0.8] });
    rect(c, W * 0.22, 70, W * 0.17, 30, '#f3d8a6');
  },
  toast(c, W, t) {
    const up = Math.max(0, Math.sin(t * 1.3)) ** 0.6;
    lampshade(c, W * 0.5);
    const a = 1.1 + up * 0.75;
    person(c, W * 0.18, 99, { right: [a, 0.4], left: [0.1, 0.2], hair: 'cone' });
    person(c, W * 0.84, 99, { right: [a, 0.4], left: [0.1, 0.2], face: -1, hair: 'long', color: '#7a2a3d' });
    if (W > 105) person(c, W * 0.51, 103, { size: 0.92, right: [2.4 + up * 0.35, 0.2], left: [0.3, 0.5], hair: 'curly' });
    table(c, W, 86);
    bottle(c, W * 0.38, 86, 28); bottle(c, W * 0.66, 86, 22, '#8a4430');
    if (up > 0.93) { stroke(c, [[W * 0.5, 34], [W * 0.5, 28]], 2, PALE); stroke(c, [[W * 0.45, 37], [W * 0.42, 33]], 2, PALE); stroke(c, [[W * 0.55, 37], [W * 0.58, 33]], 2, PALE); }
  },
  jump(c, W, t) {
    rect(c, 0, 84, W, 20, '#8f4a7a'); rect(c, W * 0.02, 62, 5, 40, '#8a4430');
    for (const [k, phase, hair] of [[0.32, 0, 'tail'], [0.68, 1.5, 'curly']]) {
      const j = Math.abs(Math.sin(t * 3.4 + phase));
      person(c, W * k, 84 - j * 22, { size: 0.72, hair, left: [-1.6 - j * 0.9, -0.2], right: [1.6 + j * 0.9, 0.2], dress: hair === 'tail', face: k < 0.5 ? 1 : -1 });
    }
  },
  bulb(c, W, t) {
    // Гирлянду опять замкнуло.
    const spark = hash(Math.floor(t * 5)) > 0.62;
    if (spark) rect(c, 0, 0, W, 100, 'rgba(60,25,60,0.35)');
    person(c, W * 0.5, 104, { left: [-2.4, -0.4], right: [2.4, 0.4 + Math.sin(t * 6) * 0.08], hair: 'short' });
    for (let i = 0; i < 9; i++) {
      const q = i / 8;
      const y = 12 + Math.sin(q * Math.PI) * 9;
      disk(c, W * (0.05 + q * 0.9), y, 3.6, spark && i % 2 ? '#8a4430' : ['#e8503a', '#ffd269', '#7fc58f'][i % 3]);
    }
    stroke(c, Array.from({ length: 9 }, (_, i) => [W * (0.05 + (i / 8) * 0.9), 9 + Math.sin((i / 8) * Math.PI) * 9]), 1.6, DARK);
  },
  fish(c, W, t) {
    const x = W * 0.46;
    for (let i = 0; i < 6; i++) stroke(c, [[W * 0.85, 82], [W * 0.85 + Math.cos(i * 0.6 - 3) * 13, 60 + Math.sin(i * 0.6 - 3) * 16]], 4.5, '#3d6b50');
    poly(c, [[W * 0.77, 82], [W * 0.93, 82], [W * 0.9, 97], [W * 0.8, 97]], '#c8553d');
    c.fillStyle = 'rgba(120,180,215,0.85)';
    c.beginPath(); c.arc(x, 66, 28, -0.95, Math.PI + 0.95); c.closePath(); c.fill();
    for (let i = 0; i < 2; i++) {
      const a = t * (0.9 + i * 0.35) + i * 2.6;
      const fx = x + Math.cos(a) * 15, fy = 68 + i * 9 - 3 + Math.sin(a * 2.1) * 3, d = Math.sin(a) > 0 ? -1 : 1;
      c.fillStyle = '#e8622e';
      c.beginPath(); c.ellipse(fx, fy, 6.5, 3.8, 0, 0, TAU); c.fill();
      poly(c, [[fx - d * 5, fy], [fx - d * 12, fy - 5], [fx - d * 12, fy + 5]], '#e8622e');
    }
    rect(c, 0, 96, W, 5, '#8a4430');
  },
  phone(c, W, t) {
    carpet(c, W * 0.08, 8, W * 0.4, 38);
    const x = W * (0.5 + 0.25 * Math.sin(t * 0.8));
    const dir = Math.cos(t * 0.8) > 0 ? 1 : -1;
    person(c, x, 100 - Math.abs(Math.sin(t * 4)) * 2, { hair: 'curly', right: [2.0, 1.15], left: [0.9 + Math.sin(t * 3) * 0.5, 1.1], face: dir, dress: true });
  },
  iron(c, W, t) {
    const s = Math.sin(t * 2.2);
    person(c, W * 0.36, 98, { hair: 'short', right: [0.95 + s * 0.22, 0.35], left: [0.3, 0.5] });
    rect(c, W * 0.4, 78, W * 0.54, 4, '#8a4430');
    poly(c, [[W * 0.5, 77], [W * 0.9, 77], [W * 0.86, 90], [W * 0.54, 90]], '#dfe6f5');
    const ix = W * 0.63 + s * W * 0.09;
    poly(c, [[ix - 9, 78], [ix + 13, 78], [ix + 3, 68], [ix - 9, 68]]);
    steam(c, ix + 8, 70, t * 1.5);
  },
  hug(c, W, t) {
    fir(c, W * 0.86, 100, 56, t);
    const s = Math.sin(t * 1.2) * 0.035;
    person(c, W * 0.4, 100, { left: [0.4, 0.4], right: [0.9, 0.8], lean: s + 0.05 });
    person(c, W * 0.4 + 19, 102, { size: 0.9, hair: 'long', left: [0.6, 0.5], right: [1.0, 0.9], lean: s - 0.06, face: -1, color: '#7a2a3d' });
  },
  phyto(c, W, t) {
    // Фитолампа над рассадой: одно розовое окно есть в каждом дворе.
    rect(c, 0, 0, W, 100, 'rgba(214,74,140,0.72)');
    rect(c, W * 0.1, 8, W * 0.8, 6, '#ffd9ea');
    rect(c, 0, 90, W, 12, DARK);
    for (let i = 0; i < 6; i++) {
      const x = W * (0.12 + i * 0.152);
      const h = 24 + hash(i + 3) * 30;
      const s = Math.sin(t * 0.9 + i) * 1.5;
      poly(c, [[x - 6, 78], [x + 6, 78], [x + 4.5, 91], [x - 4.5, 91]], '#6b2350');
      stroke(c, [[x, 80], [x + s, 80 - h]], 2.2);
      for (let k = 1; k < 4; k++) for (const d of [-1, 1]) { c.fillStyle = DARK; c.beginPath(); c.ellipse(x + d * 5 + s * (k / 4), 80 - (h * k) / 3.4, 5.5, 2.6, d * -0.5, 0, TAU); c.fill(); }
    }
  },
  stairs(c, W, t) {
    // Кто-то поднимается с пакетами: пробегает, и снова пусто.
    const q = (t * 0.32) % 2.4;
    stroke(c, [[0, 96], [W, 70]], 5, MID);
    if (q < 1) {
      c.save();
      c.translate(W * (-0.2 + q * 1.4), 104 - q * 24 - Math.abs(Math.sin(t * 6)) * 3);
      c.scale(0.8, 0.8);
      person(c, 0, 0, { left: [0.1, 0.1], right: [0.5 + Math.sin(t * 6) * 0.3, 0.2] });
      rect(c, -20, -6, 13, 18, '#c8553d');
      c.restore();
    }
  },
  /** Сосед, которому попали снежком. */
  neighbour(c, W, t) {
    const x = W * 0.5;
    const shake = Math.sin(t * 13) * 5;
    const skin = '#e9a878';
    poly(c, [[x - 24, 102], [x - 21, 62], [x + 21, 62], [x + 24, 102]], '#fffaf0');
    for (const s of [-1, 1]) poly(c, [[x + s * 22, 80], [x + s * 21, 60], [x + s * 11, 58], [x + s * 15, 78]], skin);
    rect(c, x - 10, 54, 20, 16, skin);
    disk(c, x, 42, 17, skin);
    stroke(c, [[x - 20, 64], [x - 34, 82], [x - 20, 94]], 9, skin);
    stroke(c, [[x + 20, 64], [x + 36, 52], [x + 34 + shake, 28]], 9, skin);
    disk(c, x + 34 + shake, 24, 7.5, skin);
    for (const s of [-1, 1]) { disk(c, x + s * 6, 40, 2.1); stroke(c, [[x + s * 10, 33], [x + s * 3.5, 36]], 2.6); }
    stroke(c, [[x - 9, 49], [x, 46.5], [x + 9, 49]], 4.5);
    c.fillStyle = '#7a2a3d'; c.beginPath(); c.ellipse(x, 53, 4, 1 + Math.abs(Math.sin(t * 9)) * 3, 0, 0, TAU); c.fill();
  },
};
