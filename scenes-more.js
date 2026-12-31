import { INK, TAU, clamp, ease, glow, hash } from './print.js?v=0a5ce89f';
import { DARK, MID, PALE, bottle, disk, fir, lampshade, person, poly, rect, steam, stroke, table } from './scenes.js?v=0a5ce89f';

/** Ещё комнаты: игры и прочая жизнь этой ночью. Договор тот же, что в scenes.js. */
const WINE = '#7a2a3d';
const WOOD = '#8a4430';
const WHITE = '#fffaf0';
const SKIN = '#eab38a';
const BLUE = '#8fd0e8';
const BULBS = ['#e8503a', '#ffd269', '#7fc58f', BLUE];

const cycle = (t, period) => (t % period) / period;
/** Доля пути от a до b с мягким разгоном: из неё собраны все проделки по очереди. */
const part = (q, a, b) => ease(clamp((q - a) / (b - a), 0, 1));
/** Поднялось к a, держалось, опустилось к b. */
const hold = (q, a, b, soft = 0.05) => part(q, a, a + soft) * (1 - part(q, b - soft, b));

const oval = (c, x, y, rx, ry, color = DARK, turn = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fill(); };
const dim = (c, W, a, color = '38,40,110') => rect(c, 0, 0, W, 100, `rgba(${color},${a})`);
const at = (c, x, y, turn, draw, size = 1) => { c.save(); c.translate(x, y); c.rotate(turn); c.scale(size, size); draw(); c.restore(); };
const heart = (c, x, y, r) => { disk(c, x - r * 0.5, y, r * 0.62, INK.red); disk(c, x + r * 0.5, y, r * 0.62, INK.red); poly(c, [[x - r * 1.05, y + r * 0.25], [x + r * 1.05, y + r * 0.25], [x, y + r * 1.35]], INK.red); };
const burst = (c, x, y, r, color = PALE) => { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3; stroke(c, [[x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55], [x + Math.cos(a) * r, y + Math.sin(a) * r]], 3, color); } };
const snore = (c, x, y, t) => {
  const q = cycle(t, 1.6);
  const s = 4 + q * 4;
  stroke(c, [[x + q * 8 - s, y - q * 14 - s], [x + q * 8 + s, y - q * 14 - s], [x + q * 8 - s, y - q * 14 + s], [x + q * 8 + s, y - q * 14 + s]], 2.8, PALE);
};
/** Дужка и чашки наушников на голове радиусом 11. */
const headset = (c, x, y, color, size = 1) => {
  c.strokeStyle = color; c.lineWidth = 4 * size;
  c.beginPath(); c.arc(x, y, 13 * size, Math.PI, 0); c.stroke();
  for (const s of [-1, 1]) oval(c, x + s * 12 * size, y + 2 * size, 4 * size, 6.5 * size, color);
};
/** Человек в полный рост: y - пол, ноги заданы отлётом ступней вбок и вверх. */
const whole = (c, x, y, size, look, feet = [[-6, 0], [6, 0]]) => {
  const waist = y - 53 * size, hip = waist + (look.dress ? 27 : 2) * size;
  feet.forEach(([dx, dy], i) => { const side = (i ? 6 : -6) * size; stroke(c, [[x + side, hip], [x + (side + dx * size) * 0.62, (hip + y + dy * size) / 2], [x + dx * size, y + (dy - 3) * size]], 8 * size, look.color ?? DARK); });
  c.save();
  // У person туловище до пола: в полный рост оно кончается на поясе.
  if (!look.dress) { c.beginPath(); c.rect(x - 99, waist - 99, 198, 99 + 7 * size); c.clip(); }
  person(c, x, waist, { ...look, size });
  c.restore();
};

export const more = {
  shooter(c, W, t) {
    const n = Math.floor(t / 2.6);
    const q = cycle(t, 2.6);
    const hue = BULBS[n % 4];
    dim(c, W, 0.78);
    glow(c, W * 0.5, 58, W * 0.6, hue, 0.55);
    const l = W * 0.16, w = W * 0.44, spot = (k) => l + w * (0.17 + 0.62 * hash(k));
    rect(c, l - 3, 7, w + 6, 47, INK.ink);
    rect(c, l, 10, w, 41, BLUE);
    rect(c, l, 32, w, 19, '#d98a45');
    rect(c, l + w * 0.1, 22, w * 0.2, 12, '#b5442f');
    const ex = spot(n);
    const down = part(q, 0.55, 0.66);
    at(c, ex, 45, down * 1.5, () => { rect(c, -5, -16, 10, 17, DARK); disk(c, 0, -20, 5.5); });
    const aim = part(q, 0.05, 0.42);
    const ax = spot(n - 1) + (ex - spot(n - 1)) * aim;
    const ay = 30 + Math.sin(q * 9) * 5 * (1 - aim);
    c.strokeStyle = INK.red; c.lineWidth = 2.6; c.beginPath(); c.arc(ax, ay, 8, 0, TAU); c.stroke();
    stroke(c, [[ax - 11, ay], [ax + 11, ay]], 1.8, INK.red); stroke(c, [[ax, ay - 11], [ax, ay + 11]], 1.8, INK.red);
    if (q > 0.46 && q < 0.56) burst(c, ex, 30, 15, '#fff6c8');
    poly(c, [[W * 0.65, 13], [W * 0.87, 8], [W * 0.87, 55], [W * 0.65, 50]], INK.ink);
    for (let i = 0; i < 4; i++) rect(c, W * 0.68, 17 + i * 8, W * (0.07 + 0.09 * hash(i + Math.floor(t * 1.5))), 4, [hue, PALE][i % 2]);
    const x = W * 0.5, joy = hold(q, 0.64, 0.95);
    if (joy) for (const s of [-1, 1]) stroke(c, [[x + s * 15, 86], [x + s * 27, 80 - joy * 18], [x + s * 27, 80 - joy * 44]], 8, INK.ink);
    disk(c, x, 67 - joy * 5, 12, INK.ink);
    headset(c, x, 67 - joy * 5, hue);
    poly(c, [[x - 23, 102], [x - 25, 85], [x - 14, 77], [x + 14, 77], [x + 25, 85], [x + 23, 102]], INK.ink);
    for (const s of [-1, 1]) stroke(c, [[x + s * 13, 83], [x + s * 15, 100]], 3, hue);
  },
  race(c, W, t) {
    dim(c, W, 0.72);
    const l = W * 0.17, w = W * 0.66, half = w / 2;
    rect(c, l - 4, 3, w + 8, 51, INK.ink);
    const bend = (k) => Math.sin(t * 1.3 - k * 0.5);
    for (const k of [0, 1]) {
      const x = l + k * half, b = bend(k);
      c.save();
      c.beginPath(); c.rect(x + (k ? 1.5 : 0), 6, half - 1.5, 45); c.clip();
      rect(c, x, 6, half, 45, BLUE);
      rect(c, x, 21, half, 30, '#7fae5a');
      const mid = x + half / 2, far = mid + b * half * 0.36;
      poly(c, [[far - 3, 21], [far + 3, 21], [mid + b * half * 0.2 + 9, 34], [mid + half * 0.46, 52], [mid - half * 0.46, 52], [mid + b * half * 0.2 - 9, 34]], '#5b4a6a');
      for (let i = 0; i < 3; i++) { const z = cycle(t * 1.6 + i / 3, 1) ** 2; rect(c, mid + b * half * 0.36 * (1 - z) - 1 - z * 1.5, 21 + z * 30, 2 + z * 3, 2 + z * 7, PALE); }
      const cx = mid - b * half * 0.16;
      at(c, cx, 45, b * 0.2, () => { rect(c, -8, -6, 16, 9, k ? '#ffd269' : INK.red); rect(c, -5, -10, 10, 5, k ? '#ffd269' : INK.red); rect(c, -9, 1, 5, 5, DARK); rect(c, 4, 1, 5, 5, DARK); });
      c.restore();
    }
    // Одному хватает кнопок, второй ложится в поворот всем телом.
    const player = (x, lean, reach) => at(c, x, 124, lean, () => {
      disk(c, 0, -57, 12, INK.ink);
      poly(c, [[-16, -42], [-6, -48], [6, -48], [16, -42], [16, 0], [-16, 0]], INK.ink);
      if (reach) { for (const s of [-1, 1]) stroke(c, [[s * 13, -38], [s * 24, -52], [s * 13, -70]], 7, INK.ink); rect(c, -14, -78, 28, 10, PALE); disk(c, -8, -73, 2.6, INK.red); disk(c, 8, -73, 2.6, INK.red); }
    });
    player(W * 0.3, bend(0) * 0.06);
    player(W * 0.66, bend(1) * 0.34, true);
    rect(c, 0, 91, W, 12, '#7a3a6a');
  },
  platformer(c, W, t) {
    const q = cycle(t, 1.7);
    const hop = Math.sin(clamp((q - 0.28) / 0.44, 0, 1) * Math.PI);
    const l = W * 0.43, w = Math.min(W * 0.42, 58);
    stroke(c, [[l + w * 0.5, 20], [l + w * 0.24, 3]], 2.4); stroke(c, [[l + w * 0.5, 20], [l + w * 0.76, 3]], 2.4);
    rect(c, l - 4, 15, w + 8, 58, WOOD);
    rect(c, l + w * 0.1, 73, w * 0.8, 4); rect(c, l - 6, 77, w + 12, 26, MID);
    c.save();
    c.beginPath(); c.rect(l, 19, w, 46); c.clip();
    rect(c, l, 19, w, 46, '#3f63b8');
    rect(c, l, 57, w, 8, '#7fc58f');
    const hero = l + w * 0.36, wall = l + w * (1.12 - q * 1.5);
    rect(c, wall - 5, 45, 10, 13, INK.orange);
    rect(c, wall + w * 0.75 - 5, 45, 10, 13, INK.orange);
    if (q < 0.45) disk(c, wall, 28, 4, INK.gold);
    rect(c, hero - 5, 49 - hop * 23, 10, 9, INK.red); rect(c, hero - 4, 42 - hop * 23, 9, 8, '#ffe0b0');
    c.restore();
    const y = 88 - hop * 13;
    person(c, W * 0.27, y, { size: 0.82, hair: 'curly', left: [0.9, 0.9 + hop * 0.5], right: [0.6, 1.1 + hop * 0.6], lean: 0.05 - hop * 0.12 });
    rect(c, W * 0.27 + 17, y - 29 - hop * 4, 12, 7, '#f8efd8');
    if (hop) stroke(c, [[W * 0.27 - 8, y + 20], [W * 0.27 + 14, y + 20]], 9);
  },
  vr(c, W, t) {
    const q = cycle(t, 4.4);
    const x = W * 0.42, swing = part(q, 0.24, 0.32), since = q - 0.32;
    const lamp = x + 34;
    const sway = since > 0 ? Math.sin(since * 42) * 17 * Math.exp(-since * 5) : 0;
    if (since > 0.02 && since < 0.3 && hash(Math.floor(t * 10)) < 0.4) dim(c, W, 0.4);
    lampshade(c, lamp, sway);
    const jab = Math.sin(t * 6);
    person(c, x, 102, { left: [-1.5 + jab * 0.7, -0.4], right: [0.5 + (swing - part(q, 0.45, 0.6)) * 1.9 + jab * 0.12, 0.2], lean: -0.1 + swing * 0.14 - part(q, 0.5, 0.7) * 0.06 });
    if (since > 0 && since < 0.1) burst(c, x + 32, 34, 16, INK.red);
    rect(c, x - 2, 33, 19, 15, WHITE);
    rect(c, x + 13, 36, 4, 9, '#3f8fc8');
    stroke(c, [[x - 11, 40], [x - 2, 40]], 4, WHITE);
  },
  blanket(c, W, t) {
    // Мама открывает дверь, и под одеялом сразу "спят".
    const q = cycle(t, 7);
    const door = hold(q, 0.56, 0.86, 0.04);
    const hush = hold(q, 0.55, 0.92, 0.02);
    dim(c, W, 0.74);
    const x = W * 0.58, top = 34 + hush * 26;
    rect(c, W * 0.17, 14, 30, 88, INK.ink);
    if (door > 0.02) {
      c.save();
      c.beginPath(); c.rect(W * 0.17, 14, 30 * door, 88); c.clip();
      rect(c, W * 0.17, 14, 30, 88, '#ffe49c');
      person(c, W * 0.17 + 13, 98, { size: 0.95, hair: 'bun', dress: true });
      c.restore();
    }
    rect(c, W * 0.9, 50, 7, 52, WOOD);
    c.fillStyle = hush > 0.3 ? '#4b4f98' : ['#a9dcef', '#8fd0e8', '#b9e6c8'][Math.floor(t * 4) % 3];
    c.beginPath(); c.moveTo(x - 40, 102); c.bezierCurveTo(x - 32, top - 6, x + 26, top - 14, x + 42, 102); c.fill();
    if (hush < 0.3) {
      disk(c, x - 3, 64, 13); poly(c, [[x - 20, 102], [x - 12, 78], [x + 8, 78], [x + 14, 102]]);
      stroke(c, [[x + 4, 86], [x + 18, 82]], 7);
      rect(c, x + 11, 70, 17, 12, INK.ink); rect(c, x + 14, 72, 11, 8, [INK.red, PALE, INK.gold][Math.floor(t * 5) % 3]);
    } else snore(c, x + 14, 48, t);
    rect(c, 0, 95, W, 8, INK.ink);
  },
  streamer(c, W, t) {
    const x = W * 0.5, nod = Math.sin(t * 5) * 1.5;
    dim(c, W, 0.45, '110,50,130');
    glow(c, x, 42, 62, PALE, 0.7);
    c.strokeStyle = WHITE; c.lineWidth = 9; c.beginPath(); c.arc(x, 42, 33, 0, TAU); c.stroke();
    stroke(c, [[x, 76], [x, 100]], 5, INK.ink);
    person(c, x, 104 + nod, { hair: 'curly', left: [-0.9 + Math.sin(t * 3.1) * 0.4, -1.6], right: [0.9 + Math.sin(t * 2.3) * 0.5, 1.6], face: Math.sin(t * 0.9) > 0 ? 1 : -1 });
    headset(c, x, 44 + nod, INK.red);
    for (let i = 0; i < 3; i++) { const q = cycle(t * 0.45 + i / 3, 1); c.globalAlpha = 1 - q * 0.8; heart(c, W * 0.8 + Math.sin(q * 8 + i) * 4, 84 - q * 76, 7); }
    c.globalAlpha = 1;
    // Кота на эфир не звали.
    const q = cycle(t, 8) * 2.6 - 0.3;
    if (q < 1.3) {
      const cx = W * q, step = Math.sin(t * 9) * 4;
      oval(c, cx, 82, 21, 10, INK.ink); disk(c, cx + 23, 73, 9.5, INK.ink);
      poly(c, [[cx + 15, 69], [cx + 16, 57], [cx + 23, 65]], INK.ink); poly(c, [[cx + 23, 65], [cx + 30, 57], [cx + 32, 69]], INK.ink);
      stroke(c, [[cx - 18, 80], [cx - 27, 66], [cx - 22 + step, 46]], 6, INK.ink);
      for (const [d, s] of [[-14, 1], [-7, -1], [8, 1], [15, -1]]) stroke(c, [[cx + d, 88], [cx + d + step * s, 101]], 5, INK.ink);
    }
  },
  arrows(c, W, t) {
    // Танцевальный коврик подарили внуку.
    const beat = Math.floor(t / 0.48);
    const q = cycle(t, 0.48);
    const way = (n) => Math.floor(hash(n) * 3.99);
    const l = W * 0.17, w = W * 0.27;
    rect(c, l - 3, 6, w + 6, 68, INK.ink); rect(c, l, 9, w, 62, '#4a3f9a');
    c.save(); c.beginPath(); c.rect(l, 9, w, 62); c.clip();
    for (let i = 0; i < 4; i++) {
      const k = way(beat + i), hue = BULBS[k];
      at(c, l + w * (k % 2 ? 0.73 : 0.27), 20 + (i - q) * 19, (k * Math.PI) / 2, () => { poly(c, [[-9, 0], [0, -9], [9, 0]], hue); rect(c, -3.5, -1, 7, 9, hue); });
    }
    c.restore();
    const k = way(beat), side = k % 2 ? 1 : -1, kick = Math.sin(q * Math.PI), x = W * 0.67;
    for (let i = 0; i < 4; i++) rect(c, x - 32 + i * 16.5, 90, 15, 8, i === k ? PALE : BULBS[i]);
    whole(c, x + side * 4, 94 - kick * 5, 0.7, { hair: 'bun', dress: true, color: WINE, face: side, lean: side * 0.12 * kick, left: [-1.1 - kick * 0.9, -0.6], right: [1.1 + kick * 0.9, 0.6] },
      side > 0 ? [[-8, 0], [8 + kick * 22, -kick * 10]] : [[-8 - kick * 22, -kick * 10], [8, 0]]);
  },
  lan(c, W, t) {
    const n = Math.floor(t / 3) % 3;
    const q = cycle(t, 3);
    const win = hold(q, 0.45, 0.95);
    dim(c, W, 0.76);
    for (let i = 0; i < 3; i++) {
      const x = W * (0.24 + i * 0.26), up = i === n ? win : 0, sad = i === n ? 0 : win;
      const hue = ['#7fc58f', INK.orange, BLUE][i];
      glow(c, x, 60, 30, hue, 0.75);
      const bob = Math.sin(t * 7 + i * 2) * 1.2;
      const y = 95 - up * 14 + sad * 9 + bob;
      person(c, x, y, { size: 0.86, color: INK.ink, face: i === 2 ? -1 : 1, left: [-0.3 - up * 2.5, -0.1], right: [0.3 + up * 2.5, 0.1], lean: sad * 0.1 });
      headset(c, x, y - 52, hue, 0.86);
      poly(c, [[x - 12.5, 72], [x + 12.5, 72], [x + 14, 91], [x - 14, 91]], '#5b64a8');
      rect(c, x - 12.5, 71, 25, 3, hue);
    }
    rect(c, 0, 90, W, 12, WOOD);
  },
  blocks(c, W, t) {
    const q = cycle(t, 4);
    const s = 9, l = W * 0.65 - s * 3, top = 11;
    dim(c, W, 0.6);
    rect(c, l - 4, top - 4, s * 6 + 8, s * 8 + 8, PALE);
    rect(c, l, top, s * 6, s * 8, INK.ink);
    const cell = (x, y, color) => rect(c, l + x * s + 0.6, top + y * s + 0.6, s - 1.2, s - 1.2, color);
    const turn = q < 0.18 ? 0 : q < 0.36 ? 1 : 2;
    const fall = q > 0.62 ? 6 : Math.floor(q / 0.1);
    const flash = q > 0.7 && q < 0.84;
    if (q < 0.84) {
      for (let x = 0; x < 6; x++) {
        if (x !== 3) cell(x, 7, flash ? WHITE : ['#7fc58f', '#7fc58f', BLUE, 0, BLUE, INK.orange][x]);
        if (x < 2 || x > 4) cell(x, 6, flash ? WHITE : x < 2 ? INK.orange : '#7fc58f');
      }
      for (const [dx, dy] of [[-1, 0], [0, 0], [1, 0], [0, -1]]) {
        const [x, y] = [[dx, dy], [-dy, dx], [-dx, -dy]][turn];
        cell(3 + x, fall + y, flash ? WHITE : INK.red);
      }
    }
    // Голова поворачивается вслед за фигурой.
    const lean = q < 0.62 ? turn * -0.12 : -0.24 * (1 - part(q, 0.62, 0.7));
    const joy = hold(q, 0.7, 0.96);
    person(c, W * 0.29, 101 - joy * 6, { color: INK.ink, lean, left: [0.5 + joy * 2, 1.1 - joy * 0.8], right: [0.8 + joy * 1.7, 1.1 - joy * 0.8] });
  },
  videocall(c, W, t) {
    const q = cycle(t, 4.6);
    const kiss = hold(q, 0.5, 0.75, 0.1);
    const x = W * 0.3, px = Math.max(W * 0.67, x + 38);
    person(c, x + kiss * 5, 100, { hair: 'bun', dress: true, color: WINE, lean: 0.05 + kiss * 0.16, right: [1.2, 0.3], left: [-1.4 + Math.sin(t * 8) * 0.25 * (1 - kiss), -1.4] });
    rect(c, px - 20, 20, 40, 58, INK.ink);
    rect(c, px - 17, 24, 34, 48, '#9fd6ea');
    for (const [s, hair, k] of [[-1, INK.red, 0], [1, '#6b3a2a', 2]]) {
      const y = 52 - Math.abs(Math.sin(t * 5 + k)) * 6;
      rect(c, px + s * 8 - 6, y + 6, 12, 72 - y - 6, s < 0 ? '#5b8f4e' : INK.orange);
      disk(c, px + s * 8, y - 2, 8.6, hair); disk(c, px + s * 8, y + 1, 7, SKIN);
      disk(c, px + s * 8 - 2.6, y, 1.3); disk(c, px + s * 8 + 2.6, y, 1.3);
    }
    const fly = part(q, 0.6, 0.95);
    if (q > 0.6) heart(c, x + 22 + (px - x - 22) * fly, 36 - Math.sin(fly * Math.PI) * 18, 8);
  },
  cork(c, W, t) {
    const q = cycle(t, 5.5);
    const pop = q > 0.36;
    const fly = clamp((q - 0.36) / 0.07, 0, 1);
    const hit = q - 0.43;
    const x = W * 0.29, lamp = W * 0.68;
    const sway = hit > 0 ? Math.sin(hit * 40) * 14 * Math.exp(-hit * 5) : 0;
    if (hit > 0 && hit < 0.3) dim(c, W, Math.floor(hit * 30) % 3 ? 0.6 : 0.15);
    lampshade(c, lamp, sway);
    const jolt = pop ? 0 : Math.sin(t * 24) * 3 * part(q, 0.05, 0.3);
    person(c, x, 99, { hair: 'cone', left: [0.9, 0.5], right: [0.8, 0.5], lean: pop ? -0.14 * (1 - part(q, 0.7, 0.9)) : 0.04 });
    const bx = x + 30, by = 78 + jolt;
    at(c, bx, by, 0.2, () => bottle(c, 0, 0, 40));
    const nx = bx + 8, ny = by - 40;
    if (pop && q < 0.85) {
      for (let i = 0; i < 18; i++) { const z = cycle(t * 1.5 + i / 18, 1); disk(c, nx + z * [24, -17, 11][i % 3], ny - Math.sin(z * 2.6) * 22 + z * z * 40, 3.5 + z * 3, WHITE); }
    }
    const cx = fly < 1 ? nx + (lamp - nx) * fly : lamp - hit * 60, cy = fly < 1 ? ny + (26 - ny) * fly : 26 + hit * hit * 2600;
    if (pop && cy < 110) at(c, cx, cy, t * 9, () => rect(c, -4, -5, 8, 10, WOOD));
    if (hit > 0 && hit < 0.06) burst(c, lamp, 24, 20, INK.red);
  },
  deadline(c, W, t) {
    const q = cycle(t, 6);
    const doze = part(q, 0.55, 0.72) * (1 - part(q, 0.93, 0.97));
    const type = doze ? 0 : Math.sin(t * 19) * 0.16;
    const x = W * 0.36, lx = x + 33;
    dim(c, W, 0.56);
    disk(c, W * 0.72, 23, 16, WOOD); disk(c, W * 0.72, 23, 13, PALE);
    stroke(c, [[W * 0.72, 23], [W * 0.72 + Math.sin(t * 2.4) * 10, 23 - Math.cos(t * 2.4) * 10]], 2.6);
    stroke(c, [[W * 0.72, 23], [W * 0.72 + Math.sin(t * 0.3) * 6, 23 - Math.cos(t * 0.3) * 6]], 3.2);
    glow(c, lx, 62, 36, BLUE, 0.8);
    at(c, x - 6, 98, doze * 0.62, () => person(c, 6, 0, { hair: 'cone', left: [0.7, 0.9 + type], right: [0.6, 1.0 - type] }));
    rect(c, 0, 80, W, 5, WOOD); rect(c, 0, 85, W, 16, MID);
    poly(c, [[lx - 8, 76], [lx + 17, 76], [lx + 17, 80], [lx - 8, 80]], INK.ink);
    poly(c, [[lx + 13, 78], [lx + 23, 50], [lx + 27, 51], [lx + 18, 79]], INK.ink);
    if (doze > 0.9) snore(c, x + 34, 36, t);
  },
  shelf(c, W, t) {
    // По инструкции осталось три лишних винта.
    const q = cycle(t, 6.5);
    const skew = part(q, 0.3, 0.56) * 13 + (q > 0.3 && q < 0.6 ? Math.sin(t * 12) * 1.5 : 0);
    const fall = part(q, 0.58, 0.64) + 1 - part(q, 0, 0.1), panic = hold(q, 0.6, 0.95);
    const x = W * 0.5, h = 62 * (1 - fall) + 7, half = 17 + fall * 6, y = 97;
    const reach = [[1.35 - panic * 0.1, 0.3], [1.5 + panic * 0.6, 0.2 + panic * 1.6]];
    person(c, x - 34, 99, { left: reach[0], right: reach[1], size: 0.92 });
    person(c, x + 34, 100, { left: reach[0], right: reach[1], size: 0.86, face: -1, hair: 'tail', dress: true, color: WINE });
    const s = skew * (1 - fall);
    for (const k of [-1, 1]) poly(c, [[x + k * half - 2.5, y], [x + k * half + 2.5, y], [x + k * half + 2.5 + s, y - h], [x + k * half - 2.5 + s, y - h]], '#a04a2c');
    for (let i = 0; i < 4; i++) { const k = i / 3; at(c, x + s * k, y - h * k, fall * (i - 1.5) * 0.14, () => rect(c, -half - 2, -2.4, half * 2 + 4, 4.8, '#a04a2c')); }
    if (fall > 0.2 && q < 0.72) for (let i = 0; i < 5; i++) disk(c, x - 32 + i * 16, 94 - (q - 0.58) * 70 * (i % 2 ? 1 : 0.6), 8 - (q - 0.58) * 30, PALE);
  },
  dog(c, W, t) {
    const q = cycle(t, 6.5);
    const away = q > 0.4 && q < 0.8;
    const grab = hold(q, 0.46, 0.6, 0.06), gone = q > 0.53, hide = hold(q, 0.6, 0.94, 0.05);
    const x = W * 0.3, plate = W * 0.54, dx = W * 0.79 - grab * W * 0.12, dy = 56 + hide * 50 + (away ? 0 : Math.sin(t * 5) * 1.4);
    const oops = hold(q, 0.8, 0.98);
    person(c, x, 97, { hair: 'curly', face: away ? -1 : 1, right: away ? [1.3 + Math.sin(t * 9) * 0.2, 0.7] : [0.7 + oops * 1.5, 1.1 - oops * 0.7], left: [0.3 + oops * 2, 0.8] });
    poly(c, [[dx - 6, dy + 6], [dx + 20, dy + 2], [dx + 26, 102], [dx - 8, 102]], '#8a4a2a');
    disk(c, dx, dy, 15, '#8a4a2a');
    poly(c, [[dx - 6, dy - 8], [dx - 28, dy + 1], [dx - 28, dy + 9], [dx - 4, dy + 12]], '#8a4a2a');
    disk(c, dx - 27, dy + 1, 4.4);
    oval(c, dx + 11, dy + 3, 6.5, 14, DARK, -0.25);
    disk(c, dx - 7, dy - 4, 3.6, WHITE); disk(c, dx - 8, dy - 4, 2);
    if (gone && hide < 0.9) stroke(c, [[dx - 32, dy + 11], [dx - 16, dy + 11]], 7, INK.red);
    table(c, W);
    oval(c, plate, 76, 20, 4, WHITE);
    if (!gone) stroke(c, [[plate - 10, 70], [plate, 72], [plate + 10, 70]], 8, INK.red);
  },
  naughty(c, W, t) {
    const q = cycle(t, 4.2);
    const poke = q < 0.45 ? Math.max(0, Math.sin(q * 28)) * 0.55 : hold(q, 0.45, 0.62);
    const fall = clamp((q - 0.5) / 0.16, 0, 1) ** 2;
    const x = W * 0.32, tx = W * 0.7, bx = tx - 21;
    at(c, tx, 100, -hold(q, 0.48, 0.6) * 0.07, () => fir(c, 0, 0, 80, t));
    rect(c, x - 21, 66, 38, 36, WOOD); rect(c, x - 17, 72, 30, 11, MID); rect(c, x - 17, 87, 30, 11, MID);
    oval(c, x - 2, 50, 13, 18); stroke(c, [[x - 12, 63], [x - 22, 66], [x - 24, 82 + Math.sin(t * 3) * 4]], 5.5);
    const face = q > 0.62 ? 0 : 4;
    disk(c, x + face, 27, 12);
    poly(c, [[x + face - 11, 23], [x + face - 10, 8], [x + face - 1, 17]]); poly(c, [[x + face + 11, 23], [x + face + 10, 8], [x + face + 1, 17]]);
    for (const s of [-1, 1]) disk(c, x + face + s * 5 + face * 0.4, 27, 3, '#ffe27a');
    stroke(c, [[x + 5, 46], [x + 13 + poke * 6, 46], [Math.min(bx - 3, x + 13 + poke * 20), 50 - poke * 4]], 7);
    if (fall < 1) disk(c, bx + fall * 4, 53 + fall * 40, 8, '#e8503a');
    else if (q < 0.9) for (let i = 0; i < 5; i++) poly(c, [[bx - 14 + i * 8, 97], [bx - 10 + i * 8, 88 - (i % 2) * 4], [bx - 7 + i * 8, 97]], '#e8503a');
    if (fall === 1 && q < 0.74) burst(c, bx + 3, 88, 18, INK.red);
  },
  lullaby(c, W, t) {
    // Почти вышел из детской, и тут пищалка.
    const q = cycle(t, 8);
    const x = W * 0.4 + W * 0.36 * (part(q, 0, 0.5) - part(q, 0.74, 0.95));
    const awake = hold(q, 0.53, 0.86, 0.03), stuck = q > 0.5 && q < 0.74, back = q >= 0.74;
    dim(c, W, 0.58);
    const step = stuck ? 0.9 : Math.sin(t * (back ? 11 : 4.5));
    if (q < 0.5 || stuck) { const s = stuck ? 0.6 : 1; oval(c, W * 0.8, 97 - 5 * s, 9, 6 * s, INK.gold); }
    whole(c, x, 98, 0.73, { face: back ? -1 : 1, left: [-1.5 + step * 0.2, 0.9], right: [1.5 + step * 0.2, 0.9], lean: stuck ? -0.12 : back ? -0.1 : 0.08 },
      [[-6 + step * 9, -Math.max(0, step) * 15], [6 - step * 9, -Math.max(0, -step) * 15]]);
    if (stuck && q < 0.62) burst(c, W * 0.8, 86, 17, INK.gold);
    const l = W * 0.15, w = W * 0.28, by = 72 - awake * 16;
    disk(c, l + w * 0.5, by, 11, SKIN);
    if (awake > 0.3) {
      oval(c, l + w * 0.5, by + 3, 4, 4 + Math.sin(t * 14) * 1.5, WINE);
      for (const s of [-1, 1]) stroke(c, [[l + w * 0.5 + s * 16, by - 6], [l + w * 0.5 + s * 23, by - 11]], 3.2, PALE);
    } else snore(c, l + w * 0.5 + 6, 46, t);
    rect(c, l, 76, w, 20, '#c9765a'); rect(c, l - 2, 64, 4, 38, WHITE); rect(c, l + w - 2, 64, 4, 38, WHITE); rect(c, l, 74, w, 4, WHITE);
    for (let i = 1; i < 4; i++) rect(c, l + (w * i) / 4 - 1.4, 76, 2.8, 22, WHITE);
  },
  bath(c, W, t) {
    const q = cycle(t, 7);
    const dive = hold(q, 0.42, 0.62, 0.05), found = q > 0.52 && q < 0.97;
    const x = W * 0.42, y = 45 + dive * 42 + Math.sin(t * 2) * 1.2;
    dim(c, W, 0.35, '90,170,200');
    for (let i = 1; i < 3; i++) rect(c, 0, i * 22, W, 1.6, 'rgba(255,250,240,0.5)');
    for (let i = 1; i < 8; i++) rect(c, (W * i) / 8, 0, 1.6, 66, 'rgba(255,250,240,0.5)');
    steam(c, W * 0.72, 48, t);
    stroke(c, [[x - 15, 72 + dive * 30], [x + 15, 72 + dive * 30]], 24, SKIN);
    disk(c, x, y, 14, SKIN);
    for (const s of [-1, 1]) disk(c, x + s * 5, y - 1, 2);
    stroke(c, [[x - 4, y + 6], [x, y + 8], [x + 4, y + 6]], 2);
    const duck = (dx, dy) => { oval(c, dx, dy, 11, 7, INK.gold); disk(c, dx + 7, dy - 9, 6.5, INK.gold); poly(c, [[dx + 12, dy - 11], [dx + 20, dy - 8], [dx + 12, dy - 6]], INK.red); disk(c, dx + 9, dy - 11, 1.6); };
    if (found) duck(x - 2, y - 19); else { disk(c, x - 7, y - 13, 6, WHITE); disk(c, x + 6, y - 14, 7, WHITE); disk(c, x, y - 18, 6, WHITE); duck(W * 0.7 + Math.sin(t) * 4, 58 + Math.sin(t * 2.6) * 2); }
    if (!dive && !found) { const s = Math.sin(t * 7) * 5; stroke(c, [[x - 18, 70], [x - 27, 54], [x - 20, 38 + s]], 7.5, SKIN); rect(c, x - 24, 30 + s, 9, 13, WOOD); }
    poly(c, [[W * 0.12, 66], [W * 0.88, 66], [W * 0.8, 97], [W * 0.2, 97]], WHITE); rect(c, W * 0.09, 63, W * 0.82, 5, '#dfe6f5');
    for (let i = 0; i < 8; i++) disk(c, W * (0.16 + i * 0.095), 64 - (i % 3) * 2 - dive * 4 * Math.abs(Math.sin(t * 8 + i)), 6, WHITE);
  },
  karaoke(c, W, t) {
    const wail = 0.5 + 0.5 * Math.sin(t * 2.4);
    dim(c, W, 0.5, '90,30,90');
    for (let i = 0; i < 9; i++) { const a = t * 0.5 + i * 0.7; oval(c, W * (0.5 + 0.5 * Math.sin(a)), 14 + ((i * 29) % 74), 6, 4.5, BULBS[i % 4]); }
    const bx = W * 0.56;
    stroke(c, [[bx, 0], [bx, 8]], 2); disk(c, bx, 19, 12, '#dfe6f5');
    for (let i = 0; i < 6; i++) rect(c, bx - 9 + ((i * 7 + t * 9) % 15), 11 + (i % 3) * 6, 4, 4, i % 2 ? '#5b64a8' : WHITE);
    const x = W * 0.33;
    at(c, x, 100, -0.05 - wail * 0.17, () => {
      person(c, 0, 0, { hair: 'tail', dress: true, color: INK.red, left: [-1.4 - wail * 0.9, -0.3], right: [0.9, 2.0] });
      stroke(c, [[30, -42], [20, -53]], 5, INK.ink); disk(c, 18, -55, 5.5, INK.ink);
    });
    // Второй зритель уже всё понял.
    person(c, W * 0.76, 103 + Math.sin(t * 12) * wail * 1.5, { size: 0.86, face: -1, left: [-1.9, -2.0], right: [1.9, 2.0] });
    const q = cycle(t, 1.2);
    stroke(c, [0, 1, 2, 3].map((i) => [x + 30 + q * 8 + i * 5, 38 - i * 2 + (i % 2 ? 5 : -5)]), 3, PALE);
  },
  smoke(c, W, t) {
    const x = W * 0.33, flap = Math.sin(t * 9);
    const l = W * 0.6, w = W * 0.3;
    rect(c, l, 54, w, 48, WHITE); rect(c, l + 4, 66, w - 8, 26, DARK);
    for (let i = 0; i < 3; i++) { const h = 10 + 9 * hash(Math.floor(t * 8) + i); poly(c, [[l + 6 + (i * (w - 12)) / 3, 91], [l + 6 + ((i + 0.5) * (w - 12)) / 3, 91 - h], [l + 6 + ((i + 1) * (w - 12)) / 3, 91]], i % 2 ? INK.gold : INK.orange); }
    for (let i = 0; i < 9; i++) {
      const q = cycle(t * 0.26 + i / 9, 1);
      c.globalAlpha = 0.72 * Math.min(1, (1 - q) * 2.5);
      disk(c, l + w * 0.5 - q * q * W * 0.55 + Math.sin(i * 4 + t) * 5, 58 - Math.min(1, q * 1.5) * 46, 7 + q * 14, '#57435f');
    }
    c.globalAlpha = 1;
    person(c, x, 99, { hair: 'bun', dress: true, color: WINE, right: [2.1 + flap * 0.5, 0.2], left: [0.3, 1.2], lean: -0.06 });
    const a = 2.2 + flap * 0.5, hx = x + 11 + Math.sin(a) * 34, hy = 63 + Math.cos(a) * 34;
    poly(c, [[hx - 3, hy], [hx + 4, hy + 2], [hx + 22, hy + 6 + flap * 13], [hx + 16, hy + 20 + flap * 13]], BLUE);
  },
  telescope(c, W, t) {
    // Луна надоела. Ой, на нас смотрят.
    const q = cycle(t, 7.5);
    const spy = q > 0.52 && q < 0.82;
    dim(c, W, 0.64);
    const x = W * 0.58;
    for (const s of [-1, 0, 1]) stroke(c, [[x, 58], [x + s * 18, 101]], 4.5, WOOD);
    if (spy) {
      person(c, x + 2, 90, { hair: 'curly', left: [0.3, 0.4], right: [0.3, 0.4], face: -1 });
      disk(c, x, 52, 21, INK.ink); disk(c, x, 52, 17, INK.gold); disk(c, x, 52, 14, BLUE);
      const r = q < 0.6 ? 11 : 6 + Math.sin(t * 6) * 3;
      disk(c, x + 1, 53, 5, INK.ink);
      burst(c, x - 6, 45, r, WHITE);
      return;
    }
    const shy = part(q, 0.82, 0.86);
    const turn = -0.62 + Math.sin(t * 0.9) * 0.08;
    person(c, x - 36 + shy * 2, 99, { hair: 'curly', lean: shy ? -0.08 : 0.24, right: shy ? [0.2, 0.1] : [1.1, 0.4], left: [0.3, 0.3], face: shy ? -1 : 1 });
    at(c, x, 56, turn, () => { rect(c, -26, -4, 14, 8, INK.ink); rect(c, -14, -7, 26, 14, INK.red); rect(c, 10, -10, 28, 20, INK.red); rect(c, 34, -11.5, 6, 23, INK.gold); });
  },
  pelmeni(c, W, t) {
    const flick = Math.sin(t * 5.6);
    const x = W * 0.27, px = W * 0.76, from = x + 26;
    person(c, x, 97, { hair: 'bun', dress: true, color: WINE, right: [1.35 + flick * 0.5, 0.5], left: [0.5, 1.0 - flick * 0.3] });
    table(c, W, 80);
    const dumpling = (dx, dy, turn = 0) => at(c, dx, dy, turn, () => { oval(c, 0, 0, 7, 5, WHITE); poly(c, [[-7, 0], [7, 0], [4, 6], [-4, 6]], '#e8cfa0'); });
    for (let i = 0; i < 3; i++) dumpling(x + 14 + i * 10, 76);
    steam(c, px, 50, t);
    for (let i = 0; i < 3; i++) {
      const q = cycle(t * 0.89 + i / 3, 1);
      dumpling(from + (px - from) * q, 58 - Math.sin(q * Math.PI) * 44, q * 8);
    }
    rect(c, px - 17, 58, 34, 22, INK.ink); rect(c, px - 20, 56, 40, 5, INK.ink); rect(c, px - 24, 64, 48, 4, INK.ink);
    if (cycle(t * 0.89 * 3, 1) < 0.35) for (const s of [-1, 0, 1]) disk(c, px + s * 11, 50 - (s ? 0 : 6), 3.4, BLUE);
  },
  cosmonaut(c, W, t) {
    // Подарили скафандр, и он оказался настоящим.
    dim(c, W, 0.68, '50,60,140');
    lampshade(c, W * 0.2 + 6, Math.sin(t) * 2);
    for (let i = 0; i < 3; i++) at(c, W * (0.24 + i * 0.27), [76, 16, 62][i] + Math.sin(t * 0.9 + i * 2) * 6, t * 0.6, () => { disk(c, 0, 0, 6.5, INK.orange); oval(c, 3, -6, 4, 2, '#4f8a4a', -0.5); });
    const wave = Math.sin(t * 5) * 6;
    at(c, W * 0.5 + Math.sin(t * 0.5) * W * 0.07, 55 + Math.sin(t * 0.8) * 5, Math.sin(t * 0.43) * 0.75, () => {
      rect(c, -20, -12, 40, 28, '#93a7dc');
      for (const s of [-1, 1]) { stroke(c, [[s * 8, 16], [s * 13, 31 + s * wave * 0.4], [s * 11, 42]], 13, WHITE); stroke(c, [[s * 8, 40], [s * 13, 42]], 9, INK.red); }
      stroke(c, [[-12, -4], [-28, 2], [-32, 16]], 12, WHITE);
      stroke(c, [[12, -4], [29, -12], [31 + wave, -30]], 12, WHITE);
      stroke(c, [[-5, 2], [5, 2], [5, 14], [-5, 14]], 19, WHITE);
      disk(c, 0, -22, 18, WHITE); oval(c, 0, -22, 13, 11, INK.ink); oval(c, -5, -26, 4, 2.6, INK.gold, -0.5);
      rect(c, -6, 4, 12, 8, INK.red);
    });
  },
  parrot(c, W, t) {
    const q = cycle(t, 5);
    const x = W * 0.5, y = 70;
    const flip = part(q, 0.56, 0.82) * TAU, bob = flip ? 0 : Math.abs(Math.sin(t * 6)) * 5;
    stroke(c, [[x - 34, 0], [x - 34, y]], 2.6, WOOD); stroke(c, [[x + 34, 0], [x + 34, y]], 2.6, WOOD);
    at(c, x, y, flip, () => {
      poly(c, [[-8, -4], [6, -4], [2, 30], [-9, 27]], '#3f63b8');
      oval(c, 0, -20, 15, 23, '#4f8a4a', 0.12);
      oval(c, -8, -15, 8, 18, '#2f5a4a', 0.2);
      const hy = -44 + bob;
      disk(c, 4, hy, 13, INK.red);
      poly(c, [[-4, hy - 10], [-12, hy - 20], [2, hy - 13]], INK.gold); poly(c, [[0, hy - 11], [-2, hy - 23], [8, hy - 11]], INK.gold);
      disk(c, 8, hy - 2, 4.6, WHITE); disk(c, 9, hy - 2, 2.2);
      const open = !flip && Math.sin(t * 6) > 0 ? 4 : 0;
      poly(c, [[14, hy - 6], [28, hy - 1 - open], [25, hy + 7 - open], [15, hy + 2]]);
      poly(c, [[14, hy + 3], [21, hy + 5 + open], [13, hy + 9]]);
    });
    rect(c, x - 38, y - 2, 76, 6, WOOD);
    if (!flip) for (const s of [0, 1]) stroke(c, [[x + 38 + s * 3, 20 + s * 8], [x + 47 + s * 3, 17 + s * 10]], 3.4, INK.red);
  },
  backstage(c, W, t) {
    // Дед Мороз между вызовами: шуба на крючке, борода рядом, чай.
    const q = cycle(t, 5);
    const sip = hold(q, 0.35, 0.65, 0.12);
    const x = W * 0.33, hx = W * 0.71, y = 40 - sip * 1.5;
    stroke(c, [[hx - 15, 9], [hx + 15, 9]], 4, WOOD);
    poly(c, [[hx - 8, 14], [hx + 8, 14], [hx + 21, 26], [hx + 17, 48], [hx + 19, 92], [hx - 19, 92], [hx - 17, 48], [hx - 21, 26]], INK.red);
    rect(c, hx - 4, 14, 8, 78, WHITE); rect(c, hx - 19, 86, 38, 7, WHITE);
    poly(c, [[hx - 13, 9], [hx + 13, 9], [hx + 9, 32], [hx, 44], [hx - 9, 32]], '#dfe6f5');
    poly(c, [[x - 24, 102], [x - 19, 60], [x - 9, 55], [x + 9, 55], [x + 19, 60], [x + 24, 102]], WHITE);
    for (let i = 0; i < 4; i++) rect(c, x - 20 - i, 63 + i * 10, 40 + i * 2, 4.6, '#3f63b8');
    disk(c, x, y, 14, SKIN);
    poly(c, [[x - 15, y - 6], [x - 10, y - 25], [x + 10, y - 25], [x + 15, y - 6]], INK.red); rect(c, x - 17, y - 11, 34, 7, WHITE);
    disk(c, x - 4, y, 1.9); disk(c, x + 6, y, 1.9); disk(c, x + 2, y + 4, 3, '#d9622e');
    const cx = x + 30 - sip * 17, cy = 76 - sip * 26;
    stroke(c, [[x - 20, 66], [x - 27, 84], [x - 12, 96]], 9, SKIN);
    stroke(c, [[x + 19, 66], [x + 34 - sip * 2, 84 - sip * 10], [cx + 5, cy + 3]], 9, SKIN);
    rect(c, cx - 7, cy - 9, 14, 14, WINE); rect(c, cx - 7, cy - 9, 14, 3.4, PALE);
    if (!sip) steam(c, cx, cy - 12, t);
  },
  drill(c, W, t) {
    // Кто-то в каждом подъезде вешает полку именно сейчас.
    const q = cycle(t, 6);
    const on = q < 0.5, drop = part(q, 0.44, 0.52), worn = hold(q, 0.44, 0.98, 0.01);
    const shake = on ? Math.sin(t * 60) * 1.6 : 0, wall = W * 0.76, x = wall - 52;
    c.save();
    c.translate(shake, shake * 0.6);
    rect(c, wall, -4, W, 110, '#a9573a');
    for (let i = 0; i < 6; i++) { rect(c, wall, i * 18, W, 2.4, '#e3a35a'); rect(c, wall + (i % 2 ? 8 : 19), i * 18, 2.4, 18, '#e3a35a'); }
    person(c, x, 101, { right: on ? [1.35, 0.25] : [0.7, 0.6], left: on ? [1.2, 0.5] : [0.4, 0.4], lean: on ? 0.09 : -0.04 });
    const py = on ? 60 : 78;
    rect(c, x + 28, py - 6, 21, 12, INK.red); rect(c, x + 31, py + 4, 8, 14, INK.red); rect(c, x + 47, py - 2, 12, 4, INK.ink);
    if (on) for (let i = 0; i < 7; i++) { const z = cycle(t * 2.2 + i / 7, 1); disk(c, wall - z * 20, py - 4 + Math.sin(i * 5) * 12 * z + z * z * 22, 5 * (1 - z) + 1.5, WHITE); }
    // Картина не выдержала и села на плечи.
    const fy = worn ? 14 + drop * 38 : 14;
    at(c, x + 2, fy, on ? Math.sin(t * 30) * 0.12 : 0.1, () => {
      c.strokeStyle = INK.gold; c.lineWidth = 5; c.strokeRect(-19, -11, 38, 22);
      if (drop < 0.8) { rect(c, -17, -9, 34, 18, BLUE); poly(c, [[-4, 5], [-4, -7], [8, 5]], WHITE); rect(c, -17, 5, 34, 4, '#3f63b8'); }
    });
    c.restore();
  },
  ballet(c, W, t) {
    // Дочка в пачке, папа с баяном.
    const spin = Math.cos(t * 4.4);
    const pink = '#ffd3e4', rose = '#e2789f';
    // Пачка: круг из оборок в два слоя, складки лучами и лиф, иначе это просто белое пятно.
    const frill = (x, y, w, h, color) => { oval(c, x, y, w * 0.9, h, color); for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU; disk(c, x + Math.cos(a) * w * 0.88, y + Math.sin(a) * h * 0.9, w * 0.15, color); } };
    const tutu = (x, y, w, top) => {
      poly(c, [[x - w * 0.3, y], [x + w * 0.3, y], [x + w * 0.42, y - top], [x + w * 0.16, y - top * 0.82], [x, y - top * 0.7], [x - w * 0.16, y - top * 0.82], [x - w * 0.42, y - top]], rose);
      frill(x, y + w * 0.17, w * 0.92, w * 0.24, rose);
      frill(x, y + w * 0.02, w, w * 0.22, pink);
      for (let i = -3; i <= 3; i++) stroke(c, [[x + i * w * 0.07, y - w * 0.05], [x + i * w * 0.27, y + w * (0.17 - Math.abs(i) * 0.03)]], w * 0.05, rose);
    };
    const gx = W * 0.3, dx = W * 0.72, hop = Math.abs(spin) * 3;
    whole(c, gx, 98 - hop, 0.72, { left: [-2.5, -0.9], right: [2.5, 0.9], hair: 'bun', color: WINE, face: spin < 0 ? -1 : 1 }, [[-3, 0], [14 * Math.abs(spin) + 3, -16]]);
    stroke(c, [[gx - 2, 88 - hop], [gx - 2, 97 - hop]], 5.5, rose);
    // Под пачкой видны трико, а не подол: ноги начинаются от талии.
    tutu(gx, 57 - hop, 20 + Math.abs(spin) * 5, 13);

    const pull = 0.5 + 0.5 * Math.sin(t * 2.2), half = 9 + pull * 9;
    person(c, dx, 104, { size: 0.98, left: [-0.5 - pull * 0.35, 0.7], right: [0.5 + pull * 0.35, -0.7], face: -1, lean: Math.sin(t * 2.2) * 0.05 });
    for (let i = 0; i < 6; i++) rect(c, dx - half + (i * 2 * half) / 6, 72 + (i % 2) * 1.5, (2 * half) / 6 + 0.4, 21 - (i % 2) * 3, i % 2 ? INK.red : '#ffd269');
    for (const s of [-1, 1]) { rect(c, dx + s * (half + 4) - 4.5, 69, 9, 27, WOOD); for (let i = 0; i < 4; i++) disk(c, dx + s * (half + 4), 73.5 + i * 6, 1.6, WHITE); }
  },
  tangled(c, W, t) {
    const x = W * 0.5, j = Math.abs(Math.sin(t * 4));
    const q = cycle(t, 6), tip = Math.sin(t * 4) * 0.09 + hold(q, 0.6, 0.85, 0.12) * 0.24;
    stroke(c, [[0, 92], [W * 0.2, 98], [x, 94]], 2.6, '#2f5a4a');
    at(c, x, 101 - j * 9, tip, () => {
      person(c, 0, 0, { left: [0.1, -0.1], right: [-0.1, 0.1], hair: 'short' });
      poly(c, [[-15, -40], [15, -40], [19, 0], [-19, 0]]);
      for (let i = 0; i < 5; i++) {
        const y = -40 + i * 12, w = 17 + i;
        stroke(c, [[-w, y + 5], [0, y + 3], [w, y - 5]], 3, '#5fa06a');
        for (let k = 0; k < 4; k++) { const n = (i * 3 + k + Math.floor(t * 3)) % 4; disk(c, -w + (k * 2 * w) / 3, y + 4 - k * 3, 4.6, BULBS[n]); }
      }
      stroke(c, [[-13, -62], [0, -68], [12, -64]], 3, '#5fa06a');
      for (const [dx, dy, n] of [[-11, -64, 0], [1, -70, 1], [12, -63, 2]]) disk(c, dx, dy, 4.6, BULBS[(n + Math.floor(t * 3)) % 4]);
    });
  },
};
