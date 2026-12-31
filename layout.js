import { clamp, random } from './print.js?v=c3633ec2';
import { greeting, comingYear } from './pixels.js?v=c3633ec2';

/** На телефоне видно 22 комнаты из 45: каждый заход показывает другие, а поворот экрана - те же самые. */
const SCENES = ['tree', 'cat', 'tv', 'dance', 'olivier', 'child', 'knit', 'guitar', 'moroz', 'stove', 'toast', 'jump', 'bulb', 'fish', 'phone', 'iron', 'hug', 'phyto',
  'shooter', 'race', 'platformer', 'vr', 'blanket', 'streamer', 'arrows', 'lan', 'blocks', 'videocall', 'cork', 'deadline', 'shelf', 'dog', 'naughty',
  'lullaby', 'bath', 'karaoke', 'smoke', 'telescope', 'pelmeni', 'cosmonaut', 'parrot', 'backstage', 'drill', 'ballet', 'tangled'].sort(() => Math.random() - 0.5);

/** Дом: сетка клеток cw x fh, вид каждой колонки задаёт, что в ней построено. */
function house({ x, base, floors, cw, fh, cols, kind, seed, skip = () => false }) {
  const rnd = random(seed);
  const w = cols.length * cw;
  const roof = base - floors * fh;
  const windows = [];
  for (let f = 0; f < floors; f++) {
    cols.forEach((type, c) => {
      if (skip(c, f)) return;
      const cell = { x: x + c * cw, y: base - (f + 1) * fh, w: cw, h: fh };
      if (type === 'stair' && f === 0) return;
      const shape = {
        win: [0.17, 0.2, 0.66, 0.56],
        balcony: [0.14, 0.14, 0.72, 0.44],
        loggia: [0.06, 0.14, 0.88, 0.46],
        stair: [0.28, 0.02, 0.44, 0.34],
      }[f === 0 ? 'win' : type];
      windows.push({
        kind: f === 0 ? 'win' : type, floor: f, col: c, cell, seed: rnd(),
        x: cell.x + shape[0] * cw, y: cell.y + shape[1] * fh, w: shape[2] * cw, h: shape[3] * fh,
      });
    });
  }
  return { x, y: roof, w, h: base - roof, base, floors, cw, fh, cols, kind, seed, windows };
}

function board(area, portrait) {
  const text = greeting(comingYear(), portrait);
  const margin = portrait ? 2 : 3;
  const least = text.cols + margin * 2;
  const pitch = Math.min(area.w / least, area.h / (text.rows + 2.4));
  // На планшете надпись упирается в высоту: дом всё равно тянется от края до края.
  const cols = portrait ? least + 2 * Math.ceil((area.w / pitch - least) / 2) : least;
  const side = (cols - text.cols) / 2;
  const w = cols * pitch;
  const x = area.x + (area.w - w) / 2;
  const rows = Math.ceil((area.base - area.y) / pitch);
  text.cells.forEach((cell) => { cell.c += side; cell.r += portrait ? 1 : 2; });
  return { x, y: area.y, w, h: rows * pitch, cols, rows, pitch, text: text.cells };
}

/** Лампочка гирлянды: её полуширина, в высоту она втрое с половиной больше. */
export const bulbSize = (unit) => clamp(unit * 0.128, 5.2, 13);

export function compose() {
  const W = document.documentElement.clientWidth;
  const H = window.innerHeight;
  const portrait = W / H < 0.85;
  const low = !portrait && H < 520;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const scale = Math.min(dpr, Math.sqrt(6.5e6 / (W * H)));
  // На телефоне двор глубже: в два ряда предметы не заслоняют ни дом, ни друг друга.
  const base = H * (portrait ? 0.768 : 0.8);
  const lift = H * (portrait ? 0.082 : 0.06);
  const ground = H - lift;
  const L = { W, H, portrait, low, scale, margin: 26, base, lift, ground };

  if (portrait) {
    const fh = clamp(H * 0.0635, 36, 74);
    const count = clamp(Math.round(W / (fh * 0.92)), 6, 14);
    const cw = (W + 24) / count;
    const pattern = ['balcony', 'win', 'stair', 'win', 'balcony', 'win', 'win', 'balcony', 'win', 'stair', 'win', 'balcony', 'win', 'win'];
    const shopFrom = 3;
    const shopTo = shopFrom + 4;
    L.houses = [house({ x: -12, base, floors: 4, cw, fh, cols: pattern.slice(0, count), kind: 'khru', seed: 12, skip: (c, f) => c >= shopFrom && (f === 0 ? c < shopTo : f === 1 && c < shopFrom + 2) })];
    const h = L.houses[0];
    L.shop = { x: h.x + shopFrom * cw - 2, w: 4 * cw + 4, h: fh * 1.04, y: base - fh * 1.04, base };
    L.board = board({ x: -2, w: W + 4, y: H * 0.156, h: h.y - H * 0.156, base: h.y + fh * 2 }, true);
    L.lamps = [{ x: W * 0.075, top: base - fh * 1.95, base: H * 0.868, side: 1 }, { x: W * 0.94, top: base - fh * 2.35, base: H * 0.852, side: -1 }];
    L.spruce = { x: W * 0.81, base: H * 0.895, h: H * 0.2 };
    L.car = { x: W * 0.03, w: W * 0.4, base: H * 0.908 };
    L.rocket = { x: W * 0.158, base: Math.min(H * 0.848, L.car.base - L.car.w * 0.34), h: H * 0.112 };
    L.swing = { x: W * 0.525, base: H * 0.888, h: fh * 1.36 };
    L.bench = null;
    L.trees = [];
    L.moon = { x: W * 0.7, y: H * 0.085, r: clamp(H * 0.028, 19, 34) };
  } else {
    // Почти квадратное окно: размеры держит ширина, иначе машина встаёт на скамейку.
    const fh = clamp(Math.min(H * 0.076, W * 0.055), 27, 96);
    const cw = fh * 0.98;
    const leftCols = ['loggia', 'win', 'stair', 'win', 'loggia'];
    const room = W * (low ? 0.17 : 0.185);
    const left = room - leftCols.length * cw;
    L.houses = [
      house({ x: left, base, floors: Math.min(9, Math.floor((base - H * (low ? 0.16 : 0.05)) / fh)), cw, fh, cols: leftCols, kind: 'tower', seed: 4 }),
      house({ x: W * (low ? 0.815 : 0.805), base: base + H * 0.012, floors: 5, cw: cw * 1.02, fh, cols: ['win', 'balcony', 'stair', 'win', 'balcony', 'win', 'win', 'balcony', 'stair', 'win'].slice(0, Math.ceil((W * 0.2) / cw) + 1), kind: 'khru', seed: 21 }),
    ];
    const shopW = clamp(W * 0.2, fh * 3.6, 520);
    // Середина двора: только гастроном под гирляндой. Остальное разошлось по краям.
    L.shop = { x: W * 0.44 - shopW / 2, w: shopW, h: fh * 1.25, base: base - H * 0.004 };
    L.shop.y = L.shop.base - L.shop.h;
    const from = room + W * 0.012;
    const to = L.houses[1].x - W * 0.008;
    L.board = board({ x: from, w: to - from, y: H * 0.17, h: H * 0.47, base: base - H * 0.03 }, false);
    L.lamps = [{ x: W * 0.235, top: base - fh * 3.6, base: H * 0.878, side: 1 }, { x: W * 0.648, top: base - fh * 3.7, base: H * 0.87, side: -1 }];
    L.spruce = { x: W * 0.738, base: H * 0.915, h: Math.min(H * 0.37, W * 0.24) };
    L.car = { x: W * 0.045, w: clamp(Math.min(H * 0.27, W * 0.17), 100, 330), base: H * 0.925 };
    L.rocket = { x: W * 0.862, base: H * 0.9, h: Math.min(H * 0.2, W * 0.13) };
    L.swing = { x: W * 0.588, base: H * 0.892, h: fh * 1.75 };
    L.bench = { x: W * 0.262, w: fh * 1.9, base: H * 0.905 };
    L.trees = [{ x: W * 0.968, base: H * 0.885, h: H * 0.42, lean: 0.1, seed: 9 }];
    L.moon = { x: W * 0.915, y: H * (low ? 0.15 : 0.145), r: H * 0.04 };
  }
  const unit = L.houses[0].fh;
  L.unit = unit;
  const shop = L.shop;
  // На телефоне часы висят на стене вместо двух окон: по ним надо попасть пальцем.
  const clockH = portrait ? L.houses[0].cw * 0.68 : clamp(unit * 0.62, 22, 60);
  L.clock = { w: clockH * 2.55, h: clockH, y: portrait ? shop.y - clockH - unit * 0.24 : shop.y - clockH * 0.66 };
  L.clock.x = portrait ? L.houses[0].x + L.houses[0].cw * 4 - L.clock.w / 2 : shop.x + shop.w - L.clock.w - unit * 0.3;
  // Фонари такой высоты, чтобы лампочки на проводе не задевали табло под ним.
  const sag = portrait ? 0.13 : 0.05;
  if (!portrait) {
    const room = unit * 0.42 + (L.lamps[1].x - L.lamps[0].x) * sag * 1.7 + bulbSize(unit) * 3.6 + unit * 0.16;
    for (const lamp of L.lamps) lamp.top = Math.min(lamp.top, L.clock.y - room);
  }
  const [from, to] = L.lamps.map((l) => [l.x, l.top + unit * 0.42]);
  // На телефоне провод прицеплен к табло: ни вывеску, ни витрину лампочки не закрывают.
  const { clock } = L;
  L.wire = portrait
    ? { points: [from, [clock.x - unit * 0.08, clock.y + unit * 0.1], [clock.x + clock.w + unit * 0.08, clock.y + unit * 0.1], to], bare: 1, sag, gap: 0.44, cord: { span: 0, at: 0.86, links: 9 } }
    : { points: [from, to], bare: -1, sag, gap: 0.58, cord: { span: 0, at: 0.13, links: 13 } };
  L.windows = L.houses.flatMap((h, i) => h.windows.map((w) => ({ ...w, house: i })));

  const rnd = random(77);
  let deck = [];
  for (const [i, w] of L.windows.entries()) {
    w.id = i;
    if (w.kind === 'stair') { w.scene = 'stairs'; continue; }
    if (deck.length < 6) deck = [...SCENES.map((s) => [rnd(), s]).sort((a, b) => a[0] - b[0]).map((p) => p[1]), ...deck];
    // Два одинаковых соседа рядом выдали бы, что комнаты нарисованы под копирку.
    const twin = (scene) => L.windows.some((q) => q.scene === scene && q.house === w.house && Math.abs(q.floor - w.floor) < 3 && Math.abs(q.col - w.col) < 3);
    const at = deck.findLastIndex((scene) => !twin(scene));
    [w.scene] = deck.splice(at < 0 ? deck.length - 1 : at, 1);
  }
  let turn = L.windows.length;
  /** Кто теперь за этим окном: сцена, которой сейчас нет нигде во дворе. */
  L.invite = () => {
    const busy = new Set(L.windows.map((w) => w.scene));
    for (let i = 0; i < SCENES.length; i++) {
      const scene = SCENES[turn++ % SCENES.length];
      if (!busy.has(scene)) return scene;
    }
    return SCENES[turn++ % SCENES.length];
  };
  return L;
}
