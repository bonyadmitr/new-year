import { hash } from './print.js?v=0a5ce89f';

const STRIKES = 12;
const FIRST = 0.9;
/** Чаще бить нельзя: удары колокола слипаются в гул. */
const BEAT = 1.1;
const SPELL = FIRST + STRIKES * BEAT + 0.9;
const SHOW = 30;
const REST = 80;

/** Полночь: дома гаснут, на каждый удар загорается двенадцатая часть окон, потом из окон складывается надпись. */
export class Finale {
  constructor(parts) {
    Object.assign(this, parts);
    this.t = -1;
  }

  /** Двор построен заново, например телефон повернули: праздник идёт дальше с того же места. */
  settle(parts) {
    const shown = this.clock?.fixed ?? null;
    Object.assign(this, parts);
    if (this.t < 0) return;
    this.clock.fixed = shown;
    this.rooms.list.forEach((w) => { w.lit = false; });
    for (let i = 0; i < this.wall.goal.length; i++) this.wall.set(i, 0);
    for (let k = 0; k < this.strike; k++) this.light(k);
    if (this.spelled) this.wall.spell();
  }

  get running() { return this.t >= 0 && this.t < SPELL + SHOW; }

  start() {
    if (this.running) return;
    this.t = 0;
    this.strike = 0;
    this.spelled = false;
    this.nextShot = 0;
    this.sound.unlock();
    this.sound.stop();
    this.garland.toggle(false);
    this.clock.fixed = '23:59';
    const { wall, rooms, now } = this;
    for (let i = 0; i < wall.goal.length; i++) wall.set(i, 0, { delay: hash(i) * 0.7 });
    rooms.list.forEach((w) => { if (w.lit) { w.lit = false; w.next = now() + hash(w.id) * 0.7; } });
  }

  /** Настоящая полночь важнее показа, который кто-то включил минутой раньше. */
  restart() {
    this.t = -1;
    this.start();
  }

  update(dt) {
    if (this.t < 0) return;
    this.t += dt;
    if (this.strike < STRIKES && this.t > FIRST + this.strike * BEAT) this.hit(this.strike++);
    if (!this.spelled && this.t > SPELL) this.spell();
    if (this.spelled && this.t < SPELL + SHOW) this.show(dt);
    if (this.t > SPELL + 8) this.clock.fixed = null;
    // Звук так и не разрешили: песня не должна грянуть с первой ноты от касания через полчаса.
    if (this.t > SPELL + SHOW && !this.sound.audible) this.sound.stop();
    if (this.t > SPELL + SHOW + REST) this.end();
  }

  light(k) {
    const { wall, rooms, L } = this;
    const { rows, cols } = L.board;
    // Свет поднимается с нижних этажей, будто весь дом бежит к окнам.
    for (let i = 0; i < rows * cols; i++) {
      const level = 1 - Math.floor(i / cols) / rows;
      if (Math.floor((level * 0.8 + hash(i * 2.1) * 0.2) * STRIKES) === k) wall.set(i, 0.6 + hash(i) * 0.35, { delay: hash(i * 5) * 0.4 });
    }
    rooms.list.forEach((w) => {
      if (Math.floor(hash(w.id * 8.7) * STRIKES) === k) rooms.set(w, true, this.now());
    });
  }

  hit(k) {
    const { L } = this;
    this.sound.chime();
    this.light(k);
    if (k === STRIKES - 1) {
      this.clock.fixed = '00:00';
      this.garland.toggle(true);
      this.moon.wake();
      const y = L.H * (L.portrait ? 0.12 : 0.15);
      [0.22, 0.5, 0.78].forEach((x, i) => this.fireworks.launch(L.W * x, y + (i % 2) * -L.H * 0.04, 1.5, { kind: ['peony', 'double', 'peony'][i] }));
    }
  }

  spell() {
    this.spelled = true;
    this.wall.spell();
    this.sound.play('jingle', { volume: 0.55, loop: false, onNote: () => this.wink() });
  }

  wink() {
    const lit = this.rooms.list.filter((w) => w.lit);
    for (let i = 0; i < 2 && lit.length; i++) this.rooms.set(lit[Math.floor(Math.random() * lit.length)], true, this.now());
  }

  /** Залпы идут по краям и поверх крыш, чтобы не спорить с надписью. */
  show(dt) {
    const { L, fireworks } = this;
    this.nextShot -= dt;
    if (this.nextShot > 0) return;
    const left = 1 - (this.t - SPELL) / SHOW;
    this.nextShot = (0.22 + Math.random() * 0.62) * (left < 0.15 ? 0.45 : 1);
    const wide = !L.portrait;
    const x = L.W * (0.06 + Math.random() * 0.88);
    const edge = wide && Math.abs(x / L.W - 0.5) > 0.36;
    const y = L.H * (edge ? 0.08 + Math.random() * 0.28 : 0.05 + Math.random() * (wide ? 0.12 : 0.15));
    fireworks.launch(x, y, 0.85 + Math.random() * 0.95);
  }

  end() {
    this.t = -1;
    if (!this.festive()) this.wall.evening();
  }
}
