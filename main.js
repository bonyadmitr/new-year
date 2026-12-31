import { Sound } from './shared/sound.js?v=0a5ce89f';
import { TodoList } from './shared/list.js?v=0a5ce89f';
import { createSnow } from './snow.js?v=0a5ce89f';
import { compose } from './layout.js?v=0a5ce89f';
import { INK, clamp, glow, hash, nick, random, rgba, sheet } from './print.js?v=0a5ce89f';
import { paintBack, paintSky } from './paint-far.js?v=0a5ce89f';
import { paintBench, paintCar, paintHouses, paintLamps, paintTrees, paintYard } from './paint-near.js?v=0a5ce89f';
import { Rooms, Wall } from './windows.js?v=0a5ce89f';
import { Garland } from './garland.js?v=0a5ce89f';
import { Fireworks, Reflection } from './fireworks.js?v=0a5ce89f';
import { Yard } from './yard.js?v=0a5ce89f';
import { Spruce } from './spruce.js?v=0a5ce89f';
import { Car } from './car.js?v=0a5ce89f';
import { Shop } from './shop.js?v=0a5ce89f';
import { Moon, Troika } from './moon.js?v=0a5ce89f';
import { Clock, untilNewYear } from './clock.js?v=0a5ce89f';
import { Cat } from './cat.js?v=0a5ce89f';
import { Finale } from './finale.js?v=0a5ce89f';

const $ = (id) => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const SLACK = coarse ? 14 : 5;
/** Экран 120 Гц получает каждый второй кадр: рисовать чаще незачем. */
const SHORTEST = 12;
const LONG_PRESS = 1.5;

const sound = new Sound({ renew: coarse });
const planes = Object.fromEntries(['sky', 'back', 'air', 'front', 'fore'].map((id) => [id, $(id)]));
const DEPTH = { sky: 1, back: 0.72, air: 0.72, front: 0.3 };

let L;
let scene;
let time = 0;
let last = 0;
const view = { x: 0, y: 0, tx: 0, ty: 0 };
/** Что сейчас делает палец: handle, windows, sky, yard, moon, car, spruce или done, когда касание уже отработало. */
let act = null;
const NOWHERE = { x: -1e4, y: -1e4 };
let hover = { ...NOWHERE, at: 0 };

const now = () => time;
const pan = (x) => clamp((x / L.W) * 1.4 - 0.7, -0.7, 0.7);
const shift = (id) => [view.x * DEPTH[id] * L.margin * 0.7, view.y * DEPTH[id] * L.margin * 0.35];
const inPlane = (id, x, y) => { const [dx, dy] = shift(id); return [x - dx, y - dy]; };

/** Первые две недели января надпись из окон горит сама. */
const festive = () => { const d = new Date(); return d.getMonth() === 0 && d.getDate() < 15; };
const finale = new Finale({ sound, now, festive });

const deeds = new TodoList({
  key: 'dvor-deeds',
  title: 'Чем заняться',
  // Каждая строка влезает в ширину телефона: зачёркнутое в две строки читается плохо.
  items: [
    ['song', 'Сыграть песню на окнах'],
    ['garland', 'Дёрнуть за шнурок'],
    ['salute', 'Запустить салют'],
    ['draw', 'Нарисовать светом на доме'],
    ['fir', 'Стряхнуть снег с ёлки'],
    ['snowman', 'Слепить снеговика'],
    ['wash', 'Помыть машину'],
    ['alarm', 'Разбудить сигнализацию'],
    ['crow', 'Спугнуть ворону'],
    ['blink', 'Щёлкнуть по лампочке'],
    ['swing', 'Раскачать качели'],
    ['cat', 'Найти пропавшего кота'],
    ['hit', 'Попасть снежком в окно'],
    ['home', 'Отпустить продавца домой'],
    ['big', 'Подержать палец на небе'],
    ['rocket', 'Отправить ракету на Луну'],
    ['moon', 'Разбудить луну'],
    ['gift', 'Открыть подарок с неба'],
    ['clock', 'Послушать бой часов'],
    // При "меньше движения" снег неподвижен, и листок без этого не дочеркнуть.
  ].filter(([id]) => !still || !['snowman', 'hit'].includes(id)),
  onAll: celebrate,
  encore: 'Показать праздник ещё раз',
});

/** Всё зачёркнуто: на экране остаётся только праздник, без кнопок и подсказок. */
function celebrate() {
  if (deeds.sheet.open) deeds.close();
  document.body.classList.add('show');
  if (!finale.running) finale.restart();
}

/** Safari держит память снятых холстов, пока их размер не ноль; на телефоне это десятки мегабайт за поворот. */
function discard() {
  if (!scene) return;
  scene.snow.destroy();
  for (const canvas of [...document.querySelectorAll('canvas'), scene.reflection.mask]) canvas.width = canvas.height = 0;
}

function build() {
  const lights = scene && { on: scene.garland.on, mode: scene.garland.mode };
  const home = scene && scene.shop.mode !== 'open';
  const flag = scene?.moon.flag;
  const found = scene?.cat.home;
  discard();
  for (const plane of Object.values(planes)) plane.replaceChildren();
  document.querySelectorAll('.reflection, .ledge').forEach((e) => e.remove());
  act = null;
  L = compose();

  const skySheet = sheet(planes.sky, L);
  const backSheet = sheet(planes.back, L);
  const wallSheet = sheet(planes.back, L);
  const frontSheet = sheet(planes.front, L);
  const foreSheet = sheet(planes.fore, L);

  paintSky(skySheet, L);
  paintBack(backSheet, L);
  paintHouses(frontSheet, L);
  paintYard(foreSheet, L);
  paintTrees(foreSheet, L);
  paintLamps(foreSheet, L);
  paintBench(foreSheet, L);
  paintCar(foreSheet, L);

  const moon = Object.assign(new Moon(planes.sky, L, { sound, still }), { flag });
  const spruce = new Spruce(planes.fore, L, { drop: (...a) => dropSnow(...a) });
  const car = new Car(planes.fore, L, { sound, onClean: () => deeds.done('wash') });
  const liveSheet = sheet(planes.fore, L, { margin: 0 });

  const fireworks = new Fireworks(planes.air, planes.sky, L, { sound, still });
  const reflection = new Reflection(document.body, L, [[backSheet, 0.13], [frontSheet, 0.16], [foreSheet, 0.32], [spruce.sheet, 0.3]]);
  const roomSheet = sheet(planes.front, L);
  const rooms = new Rooms(roomSheet, L);
  const shop = new Shop(planes.front, L, { sound, rooms, home, onHome: () => deeds.done('home'), snowStep: (x) => sound.puff({ from: 900 + Math.random() * 500, to: 420, q: 1.3, gain: 0.07, attack: 0.02, decay: 0.09, pan: pan(x) }) });
  const wall = new Wall(wallSheet, L);
  const garland = Object.assign(new Garland(L, { still, twigs: spruce.twigs }), lights);
  const snow = createSnow(snowOptions({ rooms }));
  const ledges = [...document.querySelectorAll('.ledge')];
  snow.rattle = () => ledges.forEach((e) => snow.shake(1.1, e));
  const yard = new Yard(L, { sound, snow, still, moon, shiftMoon: () => shift('sky'), onSwing: () => deeds.done('swing'), onMoon: () => { moon.flag = true; moon.wake(); deeds.done('rocket'); } });
  const troika = new Troika(L, { sound, fireworks, moon, shiftMoon: () => shift('sky'), onOpen: () => deeds.done('gift') });
  const clock = new Clock(roomSheet, L);
  const [px, py] = shop.path.at(-1);
  const cat = new Cat(L, { sound, found, porch: { x: px, y: py }, onFound: () => deeds.done('cat') });
  scene = { fireworks, reflection, rooms, wall, garland, snow, yard, clock, finale, spruce, car, shop, moon, troika, cat, live: liveSheet };

  if (festive()) wall.spell();
  else wall.evening();
  rooms.list.forEach((w) => { if (hash(w.id * 2.9 + 1) < (L.portrait ? 0.3 : 0.26)) { w.lit = w.seen = true; w.at = -9; } });
  finale.settle({ L, wall, rooms, garland, fireworks, clock, moon });
  scene.beacon = rooms.list.filter((w) => w.kind !== 'stair' && w.floor > 0).sort((a, b) => Math.abs(a.x - L.W * (L.portrait ? 0.45 : 0.12)) - Math.abs(b.x - L.W * (L.portrait ? 0.45 : 0.12)) + Math.abs(a.y - L.H * 0.6) - Math.abs(b.y - L.H * 0.6))[0];
}

/** Подушка снега с ветки падает настоящими комьями: они долетают до сугроба и ложатся в него. */
function dropSnow(x, y, w, tall) {
  if (still) return;
  const { world } = scene.snow;
  for (let i = 0; i < 5; i++) {
    const r = Math.max(1.5, tall * (0.16 + Math.random() * 0.2));
    const mass = r * r * Math.PI * 1.7;
    world.fallen += mass;
    world.crumb(x + (Math.random() - 0.5) * w, y - Math.random() * tall, mass, (Math.random() - 0.5) * 46, Math.random() * 40 - 30);
  }
  world.puff(x, y, 0, 3, 40);
}

/** Чем занять палец раньше, чем снегом: иначе сугроб у колёс отбирает машину. */
function busy(x, y) {
  if (scene.garland.nearHandle(x, y, SLACK) || scene.cat.hit(x, y, 2)) return true;
  const { world } = scene.snow;
  if (world.ballAt(x, y, 8) || y > world.floor.topY(x) - 2) return false;
  return !!scene.troika.hit(x, y, SLACK) || scene.shop.hitWalker(x, y, 4) || scene.car.hit(x, y) || scene.spruce.hit(x, y);
}

/** Где идущего человека закрывают предметы, стоящие ближе к зрителю. */
function veil(y) {
  const path = new Path2D();
  path.rect(-50, -50, L.W + 100, L.H + 100);
  const t = Math.max(2.6, L.unit * 0.075);
  for (const lamp of L.lamps) if (lamp.base > y) path.rect(lamp.x - t, lamp.top, t * 2, lamp.base - lamp.top);
  if (y < L.car.base) path.addPath(L.car.shape.body);
  if (L.bench && y < L.bench.base) path.addPath(L.bench.shape);
  return path;
}

function snowOptions({ rooms }) {
  const ledge = (x, y, w) => {
    const e = document.createElement('div');
    e.className = 'ledge';
    e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:10px`;
    document.body.append(e);
    return e;
  };
  const { car, bench } = L;
  const ch = car.w * 0.36;
  const on = [
    ledge(car.x + car.w * 0.355, car.base - ch * 0.955, car.w * 0.33),
    ledge(car.x + car.w * 0.77, car.base - ch * 0.6, car.w * 0.215),
    ledge(car.x + car.w * 0.015, car.base - ch * 0.61, car.w * 0.235),
  ];
  if (bench) on.push(ledge(bench.x, bench.base - bench.w * 0.42 * 0.46, bench.w));
  return {
    on,
    zIndex: 40,
    lift: () => L.lift,
    density: L.scale,
    flakes: coarse ? 420 : 380,
    maxRadius: clamp(L.H * 0.062, 26, 62),
    litAt,
    hooks: {
      light: lampLight,
      busy,
      grab: () => { sound.unlock(); sound.snow(0.8); },
      land: (speed) => sound.thud(clamp(speed / 1500, 0.15, 0.7)),
      shatter: (x) => { sound.snow(1.4); sound.puff({ from: 900, to: 300, gain: 0.4, decay: 0.16, pan: pan(x) }); },
      stack: (x, count) => sound.bell(67 + count * 5, 0.6, 0, pan(x)),
      snowman: () => {
        [72, 76, 79, 84].forEach((n, i) => sound.bell(n, 0.55, sound.ctx ? sound.ctx.currentTime + 0.1 + i * 0.09 : 0));
        deeds.done('snowman');
      },
      wall: (x, y) => {
        const w = rooms.at(...inPlane('front', x, y));
        if (!w) {
          const hit = windowAt(x, y);
          if (!hit) return false;
          wakeFar(hit.far, x);
          deeds.done('hit');
          return true;
        }
        rooms.splat(w, ...inPlane('front', x, y), time);
        sound.tone({ from: 2300, to: 1700, gain: 0.08, decay: 0.09, type: 'triangle' });
        scene.reproach = time + 0.5;
        deeds.done('hit');
        return true;
      },
    },
  };
}

/** Снежок долетел до дальнего дома: проснулся весь угол. */
function wakeFar(i, x) {
  const { wall } = scene;
  const { cols } = L.board;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const c = (i % cols) + dx;
    if (Math.hypot(dx, dy) < 2.4 && c >= 0 && c < cols && wall.goal[i + dx + dy * cols] !== undefined) wall.set(i + dx + dy * cols, 0.9, { delay: Math.hypot(dx, dy) * 0.09 });
  }
  sound.bell(79, 0.4, 0, pan(x));
}

/** Доля света фонаря в точке: снег виден там, где он в луче. */
function litAt(x, y) {
  let light = 0;
  for (const { head, base } of L.lamps) {
    const down = (y - head.y) / (base - head.y);
    if (down < 0 || down > 1.02) continue;
    const half = L.unit * (0.12 + 1.2 * down);
    const aside = Math.abs(x - head.x) / half;
    if (aside < 1) light = Math.max(light, (1 - aside * aside) * (1 - down * 0.45));
  }
  return light;
}

function lampLight(ctx) {
  const u = L.unit;
  for (const lamp of L.lamps) glow(ctx, lamp.x + lamp.side * u * 0.5, L.ground, u * 2.6, INK.lamp, 0.55);
  const g = ctx.createLinearGradient(0, L.ground - u * 0.4, 0, L.H + L.lift);
  g.addColorStop(0, rgba(INK.snowDeep, 0));
  g.addColorStop(1, rgba(INK.snowMid, 0.6));
  ctx.fillStyle = g;
  ctx.fillRect(0, L.ground - u, L.W, L.H);
  L.scratches ??= scratches();
  ctx.fillStyle = rgba(INK.snowDeep, 0.5);
  ctx.fill(L.scratches[0]);
  ctx.fillStyle = 'rgba(236,242,255,0.75)';
  ctx.fill(L.scratches[1]);
}

/** Те же следы резца, что и на снегу во дворе: передний сугроб печатался с той же доски. */
function scratches() {
  const paths = [new Path2D(), new Path2D()];
  const rnd = random(41);
  for (let i = 0; i < L.W * 0.4; i++) {
    const deep = rnd();
    nick(paths[i % 2], rnd() * L.W, L.ground - 8 + deep * (L.lift + 20), 12 + rnd() * 34, Math.sin(i) * 0.06, 0.7 + rnd() * 1.1, rnd() * 3 - 1);
  }
  return paths;
}

const hints = coarse
  ? ['проведи пальцем по окнам', 'а теперь дёрни за шнурок']
  : ['проведи мышкой по окнам', 'а теперь дёрни за шнурок'];
/** Дольше держать незачем: подсказка занимает место, а всё остальное есть в листке. */
const HINT_FOR = 9;
let hintStage = 0;
let hintAt = 2.2;
function used(stage) {
  if (stage !== hintStage) return;
  $('hint').classList.remove('on');
  hintStage++;
  hintAt = time + (hintStage === 1 ? 14 : Infinity);
}
/** На телефоне двор ждёт одного нажатия: движение пальца iPhone разрешением на звук не считает (WebKit 212117). */
let waiting = coarse;
const gate = $('gate');
function enter() {
  if (!waiting) return;
  waiting = false;
  hintAt = time + 1.2;
  gate.classList.add('off');
  setTimeout(() => { if (!waiting) gate.hidden = true; }, 700);
}
/** Вернулись на страницу после блокировки: без нажатия новый звук телефон может не дать, тогда снова вход. */
function comeBack() {
  if (waiting || !sound.ctx) return;
  setTimeout(() => {
    if (document.hidden || waiting) return;
    if (sound.muted || sound.ctx.state === 'running') { if (finale.running) finale.restart(); return; }
    waiting = true;
    if (deeds.sheet.open) deeds.close();
    $('hint').classList.remove('on');
    gate.classList.remove('off', 'miss');
    gate.hidden = false;
  }, 400);
}
gate.addEventListener('click', () => {
  sound.unlock();
  [67, 72, 76, 79, 84].forEach((n, i) => sound.bell(n, 0.4, sound.ctx.currentTime + 0.05 + i * 0.11));
  enter();
  // Праздник начался, пока телефон был заблокирован: со звуком он идёт с первого удара.
  if (finale.running) finale.restart();
  else greetLate();
});
let gateFrom = null;
gate.addEventListener('pointerdown', (e) => { gateFrom = [e.clientX, e.clientY]; gate.classList.remove('miss'); });
// Повели пальцем вместо нажатия: листок качнётся, чтобы было видно, что он ждёт.
gate.addEventListener('pointerup', (e) => { if (gateFrom && Math.hypot(e.clientX - gateFrom[0], e.clientY - gateFrom[1]) > 12) gate.classList.add('miss'); });

let telling = 0;
/** Ответ на касание встаёт на место подсказки. */
function tell(text) {
  if (hintStage < hints.length && $('hint').classList.contains('on')) used(hintStage);
  $('hint').textContent = text;
  $('hint').classList.add('on');
  telling = time + 6;
}
function showHint() {
  if (waiting) return;
  if (telling) {
    if (time < telling && !finale.running) return;
    telling = 0;
    $('hint').classList.remove('on');
    hintAt = Math.max(hintAt, time + 3);
  }
  if (finale.running) { hintStage = hints.length; $('hint').classList.remove('on'); }
  if ($('hint').classList.contains('on')) { if (time > hintAt + HINT_FOR) used(hintStage); return; }
  if (hintStage >= hints.length || time < hintAt) return;
  $('hint').textContent = hints[hintStage];
  $('hint').classList.add('on');
  hintAt = time;
}

/** Окно под пальцем: ближние дома закрывают дальний. */
function windowAt(x, y) {
  const [fx, fy] = inPlane('front', x, y);
  const near = scene.rooms.at(fx, fy);
  if (near) return { near };
  if (onBuilding(fx, fy)) return null;
  const [bx, by] = inPlane('back', x, y);
  const i = scene.wall.index(bx, by);
  return i < 0 ? null : { far: i };
}
const onShop = (x, y) => x > L.shop.x && x < L.shop.x + L.shop.w && y > L.shop.y;

const SONG = 8;
const DRAWING = 12;
let lastNote = 0;
let long = 0;
let played = 0;
/**
 * Каждое окно под пальцем играет следующую ноту: зажглось - звонче, погасло - тише, но песня не рвётся.
 * Дальний дом палец проходит по десятку окон за раз: там ноты ждут своей длины и песня идёт в своём темпе.
 */
function note(x, strength, pause = 75) {
  const t = performance.now();
  if (t - lastNote < pause) return;
  lastNote = t;
  long = sound.nextNote(strength, pan(x)).long;
  if (++played >= SONG) deeds.done('song');
}

function touchWindow(hit, x, first) {
  if (!hit) return;
  const { rooms, wall } = scene;
  if (hit.near) {
    const w = hit.near;
    if (!first && act.seen === w) return;
    act.seen = w;
    if (first && w.lit) {
      rooms.set(w, false, -9);
      act.off = w;
      note(x, 0.42);
      return;
    }
    // Повели дальше: значит, играли, а не гасили, и первое окно тоже загорается.
    if (act.off) { rooms.set(act.off, true, time); act.off = null; }
    rooms.set(w, true, time);
    note(x, 0.7, first ? 75 : 150);
  } else {
    if (act.cell === hit.far) return;
    const erase = first ? wall.goal[hit.far] > 0.05 : act.erase;
    act.erase = erase;
    const { cols } = L.board;
    const from = act.cell ?? hit.far;
    act.cell = hit.far;
    const [c0, r0, c1, r1] = [from % cols, Math.floor(from / cols), hit.far % cols, Math.floor(hit.far / cols)];
    const n = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0), 1);
    for (let k = 0; k <= n; k++) {
      const i = Math.round(r0 + ((r1 - r0) * k) / n) * cols + Math.round(c0 + ((c1 - c0) * k) / n);
      wall.set(i, erase ? 0 : 1, { tone: 1 });
    }
    note(x, erase ? 0.28 : 0.42, first ? 75 : clamp(long * 900, 210, 560));
    act.drawn = (act.drawn ?? 0) + (erase || first ? 0 : n);
    if (act.drawn >= DRAWING) deeds.done('draw');
  }
}

const onBuilding = (x, y) => L.houses.some((h) => x > h.x - 6 && x < h.x + h.w + 6 && y > h.y - 4) || onShop(x, y);

let shaken = 0;
function shakeFir(x, y) {
  const fell = scene.spruce.shake(x, y, L.unit * 0.26);
  if (!fell) return;
  sound.snow(0.35 + Math.min(4, fell) * 0.15);
  if ((shaken += fell) >= 5) deeds.done('fir');
}

function onDown(e) {
  if (act || e.button > 0 || e.target.closest?.('a, button, dialog')) return;
  sound.unlock();
  const { clientX: x, clientY: y } = e;
  const { garland, clock, yard, troika, shop, spruce, car, moon, cat } = scene;
  const [fx, fy] = inPlane('front', x, y);
  act = { id: e.pointerId, x, y, x0: x, y0: y, at: time, kind: 'idle' };
  if (garland.nearHandle(x, y, SLACK)) {
    act.kind = 'handle';
    garland.grab(x, y);
    return;
  }
  const gift = troika.hit(x, y, SLACK);
  if (gift) {
    act.kind = 'done';
    troika.open(gift);
    return;
  }
  if (cat.hit(x, y, SLACK * 0.7)) {
    act.kind = 'done';
    cat.poke();
    return;
  }
  if (clock.hit(fx, fy, SLACK * 0.6)) {
    act.kind = 'done';
    sound.click();
    if (!finale.running) {
      sound.chime();
      if (!festive()) clock.ask(new Date());
      tell(untilNewYear(new Date()));
    }
    deeds.done('clock');
    return;
  }
  if (shop.hitWalker(x, y, SLACK)) {
    act.kind = 'done';
    shop.greet();
    return;
  }
  const bulb = garland.at(x, y, SLACK * 0.5);
  if (bulb >= 0) {
    act.kind = 'done';
    garland.flick(bulb);
    [0, 2, 4, 7, 9].forEach((n, i) => sound.bell(79 + n, 0.4 - i * 0.05, (sound.ctx?.currentTime ?? 0) + i * 0.066, pan(x)));
    deeds.done('blink');
    return;
  }
  const toy = yard.hit(x, y, SLACK * 0.5);
  if (toy) {
    act.kind = 'done';
    yard.poke(toy, x, y);
    if (toy === 'crow') deeds.done('crow');
    return;
  }
  if (car.hit(x, y)) { act.kind = 'car'; return; }
  if (spruce.hit(x, y)) {
    act.kind = 'spruce';
    shakeFir(x, y);
    return;
  }
  if (shop.hit(fx, fy)) {
    act.kind = 'done';
    shop.poke();
    return;
  }
  const [mx, my] = inPlane('sky', x, y);
  if (!onBuilding(fx, fy) && moon.hit(mx, my, SLACK)) {
    act.kind = 'moon';
    moon.grab(mx, my);
    return;
  }
  const hit = windowAt(x, y);
  if (hit) {
    act.kind = 'windows';
    touchWindow(hit, x, true);
    used(0);
    return;
  }
  // Салют пускают с крыш и с неба: стена и магазин его не запускают.
  act.kind = onBuilding(fx, fy) || y > L.board.y + L.board.h ? 'yard' : 'sky';
  if (act.kind === 'sky') sound.puff({ type: 'highpass', from: 4200, gain: 0.08, attack: 0.02, decay: 0.25 });
}

function onMove(e) {
  const { clientX: x, clientY: y } = e;
  if (e.pointerType === 'mouse') {
    view.tx = clamp((x / L.W) * 2 - 1, -1, 1) * -1;
    view.ty = clamp((y / L.H) * 2 - 1, -1, 1) * -1;
  }
  const dt = Math.max(0.008, (e.timeStamp - hover.at) / 1000);
  const vx = (x - hover.x) / dt;
  hover = { x, y, at: e.timeStamp };
  if (Math.abs(vx) < 8000) scene.garland.brush(x, y, vx);
  if (!act) {
    if (e.pointerType === 'mouse') cursor(x, y);
    return;
  }
  if (e.pointerId !== act.id) return;
  if (act.kind === 'handle') {
    if (scene.garland.drag(x, y)) flip();
  } else if (act.kind === 'windows') {
    const batch = e.getCoalescedEvents?.() ?? [];
    for (const q of batch.length ? batch : [e]) touchWindow(windowAt(q.clientX, q.clientY), q.clientX, false);
  } else if (act.kind === 'moon') {
    scene.moon.drag(...inPlane('sky', x, y));
  } else if (act.kind === 'spruce') {
    shakeFir(x, y);
  } else if (act.kind === 'car') {
    if (!act.rubbing && Math.hypot(x - act.x0, y - act.y0) < 5) return;
    act.rubbing = true;
    const batch = e.getCoalescedEvents?.() ?? [];
    for (const q of batch.length ? batch : [e]) {
      scene.car.wipe(act.x, act.y, q.clientX, q.clientY);
      act.x = q.clientX;
      act.y = q.clientY;
    }
  }
  act.x = x;
  act.y = y;
}

function onUp(e) {
  if (!act || e.pointerId !== act.id) return;
  const { kind, x0, y0, at } = act;
  const { clientX: x, clientY: y } = e;
  if (kind === 'handle' && scene.garland.release()) flip();
  if (kind === 'moon') {
    scene.moon.release();
    scene.moon.wake();
    scene.troika.fly();
    deeds.done('moon');
  }
  if (kind === 'car' && !act.rubbing && e.type === 'pointerup') {
    scene.yard.poke('car');
    deeds.done('alarm');
  }
  const flying = scene.fireworks.rockets.length;
  if ((kind === 'sky' || kind === 'yard') && e.type === 'pointerup') {
    const held = Math.min(LONG_PRESS, time - at);
    const power = 0.75 + (held / LONG_PRESS) * 1.1;
    const [dx, dy] = [x - x0, y - y0];
    if (dy < -36) {
      // Взмах вверх: ракета летит туда, куда махнули, и дальше пальца.
      const far = 1.9 + 0.4 * Math.min(1.5, Math.hypot(dx, dy) / 200);
      const ty = Math.max(L.H * 0.06, y0 + dy * far);
      scene.fireworks.launch(clamp(x0 + dx * far, 20, L.W - 20), ty, Math.max(power, 0.95), { from: { x: x0, y: y0 } });
    } else if (kind === 'sky') scene.fireworks.launch(x, y, power);
    if (scene.fireworks.rockets.length > flying) deeds.done('salute');
    if (kind === 'sky' && held > LONG_PRESS * 0.6) deeds.done('big');
  }
  act = null;
}

function flip() {
  const { garland } = scene;
  garland.toggle();
  sound.click();
  deeds.done('garland');
  used(1);
  if (garland.on) [72, 79, 84].forEach((n, i) => sound.bell(n, 0.4, sound.ctx.currentTime + 0.05 + i * 0.07));
}

function cursor(x, y) {
  const [fx, fy] = inPlane('front', x, y);
  const { garland, clock, yard, troika, car, spruce, shop, moon } = scene;
  const over = garland.nearHandle(x, y, 4) || clock.hit(fx, fy, 4) || yard.hit(x, y, 0) || troika.hit(x, y, 4) || scene.cat.hit(x, y, 2) || garland.at(x, y, 2) >= 0 || car.hit(x, y) || spruce.hit(x, y) || shop.hit(fx, fy) || moon.hit(...inPlane('sky', x, y), 4) || windowAt(x, y)?.near;
  document.documentElement.classList.toggle('over-toy', !!over);
}

/** Искра под пальцем растёт, пока держишь: видно, насколько большой будет залп. */
function drawFuse(ctx) {
  if (act?.kind !== 'sky') return;
  const q = Math.min(1, (time - act.at) / LONG_PRESS);
  const r = L.unit * (0.12 + q * 0.42);
  ctx.globalCompositeOperation = 'lighter';
  glow(ctx, act.x, act.y, r * 2.4, INK.amber, 0.5 + q * 0.3);
  ctx.strokeStyle = '#ffeab8';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  for (let i = 0; i < 9 + q * 22; i++) {
    const a = Math.random() * 6.283;
    const from = r * (0.15 + Math.random() * 0.5);
    const to = from + r * Math.random() * 0.7;
    ctx.moveTo(act.x + Math.cos(a) * from, act.y + Math.sin(a) * from);
    ctx.lineTo(act.x + Math.cos(a) * to, act.y + Math.sin(a) * to);
  }
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
}

let nextWhim = 6;
/** Двор живёт и сам: соседи включают и гасят свет, первое окно подмигивает, шнурок качается. */
function whims() {
  const { rooms, wall, garland } = scene;
  if (hintStage === 0 && scene.beacon && time > 1.5) {
    const lit = Math.floor(time * 1.1) % 3 !== 0;
    if (scene.beacon.lit !== lit) rooms.set(scene.beacon, lit, lit ? time : -9);
  }
  if (scene.reproach && time > scene.reproach) {
    scene.reproach = 0;
    [290, 250, 210].forEach((f, i) => sound.tone({ from: f * 1.1, to: f, gain: 0.09, attack: 0.03, decay: 0.12, type: 'sawtooth', when: sound.ctx.currentTime + i * 0.17 }));
  }
  if (time < nextWhim || finale.running) return;
  nextWhim = time + 3 + Math.random() * 4;
  if (!garland.on && !garland.hand && !still) garland.nudge();
  const w = rooms.list[Math.floor(Math.random() * rooms.list.length)];
  if (w !== act?.seen && w !== scene.beacon) rooms.set(w, !w.lit, w.lit ? -9 : time);
  if (finale.t < 0 && !festive()) for (let i = 0; i < 3; i++) {
    const k = Math.floor(Math.random() * wall.goal.length);
    wall.set(k, wall.goal[k] ? 0 : 0.5 + Math.random() * 0.35);
  }
}

const nextNewYear = () => new Date(new Date().getFullYear() + 1, 0, 1).getTime();
let midnight = nextNewYear();

const SEEN = 'dvor-midnight';
/** В окошках мессенджеров хранилища может не быть вовсе или оно бросает исключение. */
const seen = () => { try { return sessionStorage.getItem(SEEN) === '1'; } catch { return false; } };
const remember = () => { try { sessionStorage.setItem(SEEN, '1'); } catch { /* Покажем ещё раз, не беда. */ } };

/** Открыли в первый час года: опоздавшим тоже положены куранты, но один раз. */
function greetLate() {
  const d = new Date();
  if (d.getMonth() || d.getDate() > 1 || d.getHours() || seen()) return;
  remember();
  finale.start();
}

let awake = null;
/** Последние полчаса до полуночи экран не гаснет: иначе телефон проспит куранты. Просить можно только после касания. */
async function stayAwake() {
  const left = midnight - Date.now();
  if (awake || !navigator.wakeLock || document.hidden || left > 30 * 60e3) return;
  try {
    awake = await navigator.wakeLock.request('screen');
    awake.addEventListener('release', () => { awake = null; });
  } catch { /* Режим энергосбережения отказывает: ну и ладно. */ }
}

function advance(dt) {
  time += dt;
  if (Date.now() >= midnight) {
    midnight = nextNewYear();
    remember();
    if (deeds.sheet.open) deeds.close();
    enter();
    finale.restart();
    scene.clock.fixed = '00:00';
  }
  const { fireworks, reflection, rooms, wall, garland, yard, clock, spruce, car, shop, moon, troika, live } = scene;
  if (!finale.running) document.body.classList.remove('show');
  // Под пальцем сцена стоит: на телефоне от едущего фона укачивает.
  if (!still && !coarse) {
    const k = 1 - Math.exp(-dt * 3.2);
    view.x += (view.tx + Math.sin(time * 0.21) * 0.12 - view.x) * k;
    view.y += (view.ty - view.y) * k;
    for (const id of Object.keys(DEPTH)) {
      const [dx, dy] = shift(id);
      planes[id].style.transform = `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0)`;
    }
  }
  whims();
  showHint();
  finale.update(dt);
  garland.update(dt);
  yard.update(dt);
  spruce.update(dt);
  car.update(dt);
  shop.update(dt, time);
  moon.update(dt, act?.kind === 'moon' || !coarse ? hover : NOWHERE);
  troika.update(dt);
  scene.cat.update(dt);
  fireworks.update(dt);
  reflection.draw(fireworks.lights, still);
  wall.draw(dt);
  rooms.draw(time, still);
  clock.draw(new Date());
  live.clear();
  const walker = shop.walker?.y;
  if (walker) troika.drawBehind(live.ctx, walker);
  shop.draw(live.ctx, veil);
  yard.draw(live.ctx, veil);
  car.draw(live.ctx);
  scene.cat.draw(live.ctx, veil);
  garland.draw(live.ctx);
  troika.draw(live.ctx, walker);
  shop.speak(live.ctx);
  drawFuse(live.ctx);
}

function tick(stamp) {
  requestAnimationFrame(tick);
  if (last && stamp - last < SHORTEST) return;
  const dt = last ? Math.min((stamp - last) / 1000, 0.05) : 1 / 60;
  last = stamp;
  const from = performance.now();
  advance(dt);
  window.__dvor.spent = performance.now() - from;
}

let resizing = 0;
function onResize() {
  clearTimeout(resizing);
  resizing = setTimeout(() => {
    const W = document.documentElement.clientWidth;
    // Панель браузера на телефоне меняет высоту на полсотни точек: ради неё двор не перестраивать.
    if (Math.abs(W - L.W) > 1 || Math.abs(innerHeight - L.H) > 90) build();
  }, 180);
}

$('sound').addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  sound.unlock();
  $('sound').setAttribute('aria-pressed', String(!sound.muted));
});
addEventListener('pointerdown', onDown);
addEventListener('pointermove', onMove, { passive: true });
addEventListener('pointerup', onUp);
addEventListener('pointerup', stayAwake);
addEventListener('pointercancel', onUp);
addEventListener('resize', onResize);
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('visibilitychange', () => {
  last = 0;
  if (coarse && !document.hidden) comeBack();
});

await Promise.race([Promise.all([document.fonts.load('20px Kurale', 'двор'), document.fonts.load('20px "Marck Script"', 'Гастроном')]), new Promise((r) => setTimeout(r, 1500))]);
build();
gate.hidden = !waiting;
if (!waiting) greetLate();
$('scene').classList.add('ready');
requestAnimationFrame(tick);

window.__dvor = {
  get scene() { return scene; },
  get layout() { return L; },
  get time() { return time; },
  deeds,
  finale: () => finale.start(),
  spent: 0,
};
