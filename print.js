/** Приёмы ручной печати: рваный край, выборка резцом, непропечатанная краска. */
export const INK = {
  ink: '#16173f',
  night: '#1e2256',
  skyTop: '#1b2059',
  skyMid: '#2c3b83',
  skyLow: '#4d64ad',
  haze: '#c98f7c',
  back: '#36437f',
  backLight: '#4a5a9c',
  wall: '#3d4a8c',
  wallLight: '#5a69ad',
  wallDark: '#2b3270',
  frame: '#98a6d8',
  glass: '#191c4c',
  snow: '#c9d6f3',
  snowMid: '#93a7dc',
  snowDeep: '#5c70b5',
  lamp: '#ffcf7a',
  gold: '#ffd269',
  amber: '#ffae45',
  orange: '#ef7d35',
  red: '#d93a2b',
  cream: '#f6e7c1',
};

export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);

export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
export const noise = (x, seed = 0) => {
  const i = Math.floor(x);
  return mix(hash(i + seed * 57.3), hash(i + 1 + seed * 57.3), ease(x - i)) * 2 - 1;
};
export const random = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const rgba = (hex, a) => `rgba(${channels(hex).join(',')},${a})`;
export const blend = (a, b, t) => {
  const [x, y] = [channels(a), channels(b)];
  return '#' + x.map((v, i) => Math.round(mix(v, y[i], t)).toString(16).padStart(2, '0')).join('');
};

let edgeSeed = 1;
/** Контур, вырезанный ножом: прямые чуть гуляют, углы не идеальны. Рисуешь то же самое каждый кадр: дай seed, иначе край дрожит. */
export function cut(points, amp = 1, step = 16, seed = edgeSeed++) {
  const path = new Path2D();
  let n = 0;
  points.forEach(([x0, y0], i) => {
    const [x1, y1] = points[(i + 1) % points.length];
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const parts = Math.max(1, Math.round(len / step));
    for (let k = 0; k < parts; k++) {
      const off = noise(n++ * 0.73, seed) * amp;
      const t = k / parts;
      const x = mix(x0, x1, t) - ((y1 - y0) / len) * off;
      const y = mix(y0, y1, t) + ((x1 - x0) / len) * off;
      if (n === 1) path.moveTo(x, y);
      else path.lineTo(x, y);
    }
  });
  path.closePath();
  return path;
}
export const box = (x, y, w, h, amp = 0.8, step = 16, seed = undefined) => cut([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], amp, step, seed);

export function fill(ctx, path, color) {
  ctx.fillStyle = color;
  ctx.fill(path);
}

/** След резца: острый вход, толстая середина, острый выход. */
export function nick(path, x, y, len, angle, width, bend = 0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const hx = (c * len) / 2;
  const hy = (s * len) / 2;
  const mx = x - s * bend;
  const my = y + c * bend;
  path.moveTo(x - hx, y - hy);
  path.quadraticCurveTo(mx - s * width, my + c * width, x + hx, y + hy);
  path.quadraticCurveTo(mx + s * width * 0.5, my - c * width * 0.5, x - hx, y - hy);
}

/** Ряды штрихов в прямоугольнике; density(x, y) от 0 до 1 решает, сколько выбрано. */
export function hatch(ctx, { x, y, w, h, gap = 4, len = 18, width = 0.7, angle = 0, color, alpha = 1, seed = 1, density = () => 1 }) {
  const rnd = random(seed);
  const path = new Path2D();
  const long = angle === 0;
  const across = long ? h : w;
  const along = long ? w : h;
  for (let a = gap / 2; a < across; a += gap) {
    for (let b = rnd() * len; b < along; b += len * (0.7 + rnd() * 0.8)) {
      const px = x + (long ? b : a) + (rnd() - 0.5) * gap * 0.6;
      const py = y + (long ? a : b) + (rnd() - 0.5) * gap * 0.6;
      const d = density(px, py);
      if (rnd() > d) continue;
      nick(path, px, py, len * (0.5 + rnd() * 0.7), long ? 0 : Math.PI / 2, width * (0.4 + d * 0.8), (rnd() - 0.5) * 0.8);
    }
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  fill(ctx, path, color);
  ctx.restore();
}

const speckle = (() => {
  let tile;
  return () => {
    if (tile) return tile;
    const size = 256;
    tile = document.createElement('canvas');
    tile.width = tile.height = size;
    const ctx = tile.getContext('2d');
    const img = ctx.createImageData(size, size);
    const rnd = random(5);
    const soft = Array.from({ length: 33 * 33 }, rnd);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const gx = x / 8, gy = y / 8;
        const ix = gx | 0, iy = gy | 0;
        const at = (a, b) => soft[(b % 32) * 33 + (a % 32)];
        const cloud = mix(mix(at(ix, iy), at(ix + 1, iy), gx - ix), mix(at(ix, iy + 1), at(ix + 1, iy + 1), gx - ix), gy - iy);
        const v = rnd();
        const i = (y * size + x) * 4;
        const bare = v > 0.93 - cloud * 0.2;
        const heavy = v < 0.16 * (1 - cloud);
        img.data[i] = bare ? 214 : 14;
        img.data[i + 1] = bare ? 220 : 14;
        img.data[i + 2] = bare ? 246 : 52;
        img.data[i + 3] = bare ? 120 + cloud * 110 : heavy ? 120 : 0;
      }
    }
    ctx.putImageData(img, 0, 0);
    return tile;
  };
})();

/** Зерно краски поверх всего, что уже напечатано на слое. */
export function grain(ctx, w, h, alpha = 0.16) {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ctx.createPattern(speckle(), 'repeat');
  ctx.fillRect(-60, -60, w + 120, h + 120);
  ctx.restore();
}

/** Мягкое пятно света; рисуется спрайтом, потому что градиенты в каждом кадре дороги. */
const glows = new Map();
export function glow(ctx, x, y, r, color, alpha = 1) {
  let sprite = glows.get(color);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = 128;
    const c = sprite.getContext('2d');
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, rgba(color, 1));
    g.addColorStop(0.25, rgba(color, 0.55));
    g.addColorStop(0.6, rgba(color, 0.14));
    g.addColorStop(1, rgba(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    glows.set(color, sprite);
  }
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

/** Холст, который шире экрана на поля: параллакс не открывает края. */
export function sheet(parent, layout, { margin = layout.margin, scale = layout.scale, name = '' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = name;
  const w = layout.W + margin * 2;
  const h = layout.H + margin * 2;
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.style.cssText = `left:${-margin}px;top:${-margin}px;width:${w}px;height:${h}px`;
  parent.append(canvas);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, margin * scale, margin * scale);
  const snap = (v) => Math.round((v + margin) * scale) / scale - margin;
  return {
    canvas, ctx, margin, box: { x: -margin, y: -margin, w, h },
    /** По границам точек экрана: иначе стёртая клетка оставляет по краям бледную рамку. */
    whole: ({ x, y, w: rw, h: rh }) => { const [l, t] = [snap(x), snap(y)]; return { x: l, y: t, w: snap(x + rw) - l, h: snap(y + rh) - t }; },
    clear: () => ctx.clearRect(-margin, -margin, w, h),
  };
}

/** Небольшой холст под один предмет: перерисовать его дешевле, чем весь экран. */
export function patch(parent, layout, { x, y, w, h }) {
  const { scale } = layout;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  canvas.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  parent.append(canvas);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  return { canvas, ctx, box: { x, y, w, h }, clear: () => ctx.clearRect(x, y, w, h) };
}

/** Мягкий комок: ломаная, у которой скруглены все углы. */
export function soft(points) {
  const path = new Path2D();
  const n = points.length;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % n];
    if (!i) path.moveTo((points[n - 1][0] + x) / 2, (points[n - 1][1] + y) / 2);
    path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  });
  path.closePath();
  return path;
}

export const line = (ctx, points, width, color) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.stroke();
};
export const dot = (ctx, x, y, r, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
};
