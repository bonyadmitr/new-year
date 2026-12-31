import { strike } from './bell.js?v=ba7f894e';

const TOLL_RATE = 44100;

const C4 = 60;
const flat = (s) => s.trim().split(/\s+/).map((t) => {
  const [name, beats] = t.split(':');
  if (name === '-') return [null, +beats];
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  const step = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return [step + 12 * (+m[3] + 1), +beats];
});

const shchedrykA = 'Bb5:1 A5:.5 Bb5:.5 G5:1 '.repeat(4);
const shchedrykB = 'D6:1 C6:.5 D6:.5 Bb5:1 '.repeat(4);

/** Мелодия: [нота MIDI или null, длительность в долях]; бас: то же самое. */
export const SONGS = {
  yolochka: {
    title: 'В лесу родилась ёлочка', bpm: 104,
    tune: flat(`G5:.5 E6:.5 E6:.5 D6:.5 E6:.5 C6:.5 G5:.5 G5:.5 G5:.5 E6:.5 E6:.5 F6:.5 D6:.5 G6:1.5
      G5:.5 A5:.5 A5:.5 F6:.5 F6:.5 E6:.5 D6:.5 C6:.5 G5:.5 E6:.5 E6:.5 D6:.5 E6:.5 C6:1.5`),
    bass: flat(`-:.5 C4:1 G4:1 C4:1 E4:1 C4:1 G4:1 G3:1 B3:1 F4:1 A4:1 G3:1 C4:1 G3:1 B3:1 C4:1.5`),
  },
  jingle: {
    title: 'Jingle Bells', bpm: 176,
    tune: flat(`E6:1 E6:1 E6:2 E6:1 E6:1 E6:2 E6:1 G6:1 C6:1.5 D6:.5 E6:4 F6:1 F6:1 F6:1.5 F6:.5 F6:1 E6:1 E6:1 E6:.5 E6:.5
      E6:1 D6:1 D6:1 E6:1 D6:2 G6:2 E6:1 E6:1 E6:2 E6:1 E6:1 E6:2 E6:1 G6:1 C6:1.5 D6:.5 E6:4
      F6:1 F6:1 F6:1.5 F6:.5 F6:1 E6:1 E6:1 E6:.5 E6:.5 G6:1 G6:1 F6:1 D6:1 C6:4`),
    bass: flat(`C4:2 G4:2 C4:2 G4:2 C4:2 G4:2 C4:2 G4:2 F4:2 A4:2 C4:2 G4:2 D4:2 A4:2 G3:2 G4:2
      C4:2 G4:2 C4:2 G4:2 C4:2 G4:2 C4:2 G4:2 F4:2 A4:2 C4:2 G4:2 G3:2 B3:2 C4:4`),
  },
  shchedryk: {
    title: 'Щедрик', bpm: 156,
    tune: flat(shchedrykA + shchedrykA + shchedrykB + shchedrykA + 'G6:1 G6:.5 F6:.5 Eb6:1 D6:1 D6:.5 C6:.5 Bb5:1 C6:1 C6:.5 D6:.5 A5:1 G5:3 ' + shchedrykA + 'G5:3'),
    bass: flat('-:12 G4:3 F4:3 Eb4:3 D4:3 G4:3 F4:3 Eb4:3 D4:3 C4:3 D4:3 Eb4:3 D4:3 C4:3 G4:3 D4:3 G3:3 G4:3 F4:3 Eb4:3 D4:3 G3:3'),
  },
  night: {
    title: 'Тихая ночь', bpm: 96,
    tune: flat(`G5:1.5 A5:.5 G5:1 E5:3 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 B5:3 C6:2 C6:1 G5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1
      G5:1.5 A5:.5 G5:1 E5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 F6:1.5 D6:.5 B5:1 C6:3 E6:3
      C6:1 G5:1 E5:1 G5:1.5 F5:.5 D5:1 C5:6`),
    bass: flat('C4:3 G4:3 C4:3 G4:3 G3:3 D4:3 C4:3 E4:3 F4:3 A4:3 C4:3 G4:3 F4:3 A4:3 C4:3 G4:3 G3:3 D4:3 C4:3 G4:3 G3:3 B3:3 C4:6'),
  },
};
export const ORDER = ['yolochka', 'shchedryk', 'jingle', 'night'];

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export class Sound {
  /** renew: после блокировки телефона создавать звук заново. Старый iPhone оживляет через раз (WebKit 263627). */
  constructor({ renew = false } = {}) {
    this.muted = false;
    this.music = null;
    this.fireLevel = 0;
    this.step = { song: 'yolochka', i: 0 };
    this.asked = -Infinity;
    setTimeout(async () => { this.toll = await strike(TOLL_RATE); }, 1200);
    // На iPhone право на звук даёт конец касания, а не начало, и не каждый раз: поэтому событий несколько.
    for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => this.unlock(), true);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (this.ctx) renew ? this.drop() : this.ctx.suspend().catch(() => {});
      } else if (this.dropped) this.unlock();
      else this.ctx?.resume().catch(() => {});
    });
  }

  drop() {
    this.stop();
    this.ctx.close().catch(() => {});
    this.ctx = this.fireBed = this.tolling = null;
    this.fireLevel = 0;
    this.dropped = true;
  }

  /** Вызывать внутри нажатия: iOS даёт включить звук только там. */
  unlock() {
    if (document.hidden) return;
    if (!this.ctx) this.build();
    if (this.ctx.state === 'running') return;
    this.asked = performance.now();
    this.ctx.resume().catch(() => {});
  }

  /** Пока браузер не разрешил звук, ноты копились бы и потом грянули разом: такие просто пропускаем. */
  get audible() { return !!this.ctx && (this.ctx.state === 'running' || performance.now() - this.asked < 500); }

  get ready() { return !!this.ctx; }

  build() {
    this.dropped = false;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    // Без этого переключатель "без звука" на iPhone глушит Web Audio.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    const ctx = (this.ctx = new Ctx());
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.9;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 8;
    // Браузером управляет тест: у него звук идёт в тишину, чтобы проверки не играли на колонках владельца.
    const ear = ctx.createGain();
    ear.gain.value = navigator.webdriver ? 0 : 1;
    this.out.connect(limiter).connect(ear).connect(ctx.destination);

    const seconds = 2.6;
    const room = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = room.getChannelData(c);
      let low = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / d.length;
        low += (Math.random() * 2 - 1 - low) * (0.55 - 0.45 * t);
        d[i] = low * (1 - t) ** 3.2;
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = room;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.5;
    this.wet.connect(reverb).connect(this.out);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const n = this.noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  }

  setMuted(on) {
    this.muted = on;
    if (this.ctx) this.out.gain.setTargetAtTime(on ? 0 : 0.9, this.ctx.currentTime, 0.08);
  }

  /** Стеклянный колокольчик, как в музыкальной шкатулке. pan от -1 до 1. */
  bell(midi, velocity = 0.6, when = 0, pan = 0) {
    if (!this.audible) return;
    const { ctx } = this;
    const t = Math.max(ctx.currentTime, when || 0);
    const f = hz(midi);
    const bus = ctx.createGain();
    bus.gain.value = velocity * 0.48;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    bus.connect(p);
    p.connect(this.out);
    p.connect(this.wet);
    const long = Math.min(3, 2.4 * (C4 + 24) / midi);
    for (const [ratio, level, decay] of [[1, 1, long], [2.003, 0.16, long * 0.5], [3.98, 0.24, 0.45], [6.27, 0.11, 0.14]]) {
      if (f * ratio > 16000) continue;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f * ratio;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0004, t + decay);
      o.connect(g).connect(bus);
      o.start(t);
      o.stop(t + decay + 0.02);
    }
  }

  /** Следующая нота мелодии: человек сам задаёт ритм касаниями. Возвращает {done, midi, title, long}; long: сколько секунд она звучала бы в песне. */
  nextNote(velocity = 0.7, pan = 0) {
    const song = SONGS[this.step.song];
    const notes = song.tune.filter(([m]) => m !== null);
    const [midi, beats] = notes[this.step.i];
    this.bell(midi, velocity, 0, pan);
    let beat = 0;
    let bass = null;
    const at = notes.slice(0, this.step.i).reduce((s, [, b]) => s + b, 0);
    for (const [m, b] of song.bass) {
      if (Math.abs(beat - at) < 0.01) bass = m;
      beat += b;
    }
    if (bass) this.bell(bass, velocity * 0.55, 0, pan * 0.5);
    this.step.i++;
    const done = this.step.i >= notes.length;
    const result = { done, midi, index: this.step.i, total: notes.length, title: song.title, long: (beats * 60) / song.bpm };
    if (done) this.step = { song: ORDER[(ORDER.indexOf(this.step.song) + 1) % ORDER.length], i: 0 };
    return result;
  }

  /** Играет песню сама; onNote(midi, index) вызывается в момент ноты. После конца идёт следующая. */
  play(id = 'yolochka', { onNote, onSong, volume = 0.5, loop = true } = {}) {
    this.unlock();
    if (!this.ctx) return;
    this.stop();
    const song = SONGS[id];
    const beat = 60 / song.bpm;
    const start = this.ctx.currentTime + 0.12;
    const events = [];
    for (const [line, level] of [[song.tune, volume], [song.bass, volume * 0.6]]) {
      let at = 0;
      for (const [midi, beats] of line) {
        if (midi !== null) events.push({ t: start + at * beat, midi, level, lead: line === song.tune });
        at += beats;
      }
    }
    events.sort((a, b) => a.t - b.t);
    const length = song.tune.reduce((s, [, b]) => s + b, 0) * beat;
    const music = (this.music = { id, i: 0, seen: 0 });
    onSong?.(song.title, id);
    music.timer = setInterval(() => {
      const now = this.ctx.currentTime;
      // Вперёд на полсекунды: таймеры браузера дёргаются, а звук нет.
      while (music.i < events.length && events[music.i].t < now + 0.5) {
        const e = events[music.i++];
        this.bell(e.midi, e.level * (0.9 + Math.random() * 0.2), e.t, e.lead ? 0.15 : -0.2);
      }
      while (music.seen < events.length && events[music.seen].t <= now) {
        const e = events[music.seen++];
        if (e.lead) onNote?.(e.midi, music.seen);
      }
      if (now > start + length + 1.6) {
        this.stop();
        if (loop) this.play(ORDER[(ORDER.indexOf(id) + 1) % ORDER.length], { onNote, onSong, volume, loop });
      }
    }, 30);
  }

  stop() {
    if (this.music) clearInterval(this.music.timer);
    this.music = null;
  }

  /** Короткий шум через фильтр: основа почти всех звуков комнаты и двора. */
  puff({ type = 'bandpass', from = 1000, to = from, q = 1, gain = 0.3, attack = 0.004, decay = 0.2, when = 0, pan = 0, wet = 0.3 }) {
    if (!this.audible) return;
    const { ctx } = this;
    const t = Math.max(ctx.currentTime, when || 0);
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    s.connect(f).connect(g).connect(p);
    p.connect(this.out);
    if (wet) {
      const w = ctx.createGain();
      w.gain.value = wet;
      p.connect(w).connect(this.wet);
    }
    s.start(t, Math.random() * 2);
    s.stop(t + attack + decay + 0.05);
  }

  tone({ from = 200, to = from, gain = 0.4, attack = 0.003, decay = 0.3, type = 'sine', when = 0 }) {
    if (!this.audible) return;
    const t = Math.max(this.ctx.currentTime, when || 0);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + decay);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g);
    g.connect(this.out);
    g.connect(this.wet);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  click() { this.puff({ from: 3200, q: 2, gain: 0.35, decay: 0.03 }); this.tone({ from: 900, to: 500, gain: 0.12, decay: 0.03 }); }
  match() { this.puff({ type: 'highpass', from: 2500, to: 900, gain: 0.35, attack: 0.03, decay: 0.55 }); }
  thud(v = 1) { this.tone({ from: 150, to: 55, gain: 0.5 * v, decay: 0.16 }); this.puff({ from: 700, to: 250, gain: 0.35 * v, decay: 0.12 }); }
  whoosh(pan = 0) { this.puff({ from: 500, to: 2600, q: 3, gain: 0.12, attack: 0.25, decay: 0.7, pan }); }
  boom(v = 1, pan = 0) {
    this.tone({ from: 110, to: 32, gain: 0.7 * v, decay: 0.7 });
    this.puff({ type: 'lowpass', from: 1800, to: 120, gain: 0.7 * v, decay: 0.9, pan, wet: 1 });
    for (let i = 0; i < 14; i++) {
      this.puff({ type: 'highpass', from: 3500, gain: 0.05 * v, decay: 0.03, when: this.ctx ? this.ctx.currentTime + 0.35 + Math.random() * 0.9 : 0, pan });
    }
  }
  snow(v = 1) { for (let i = 0; i < 3; i++) this.puff({ from: 1500 + Math.random() * 1500, to: 700, q: 1.5, gain: 0.16 * v, attack: 0.02, decay: 0.07, when: this.ctx ? this.ctx.currentTime + i * 0.035 : 0 }); }
  snip() { this.puff({ type: 'highpass', from: 5200, gain: 0.25, decay: 0.05 }); this.puff({ from: 2600, q: 6, gain: 0.2, decay: 0.05, when: this.ctx ? this.ctx.currentTime + 0.06 : 0 }); }
  paper(v = 1) { this.puff({ type: 'highpass', from: 1800, to: 3800, gain: 0.12 * v, attack: 0.05, decay: 0.2 }); }

  /** Удар больших часов. Следующий удар приглушает хвост прошлого, как и язык настоящего колокола. */
  chime(when = 0, volume = 0.62) {
    if (!this.audible || !this.toll) return;
    const { ctx } = this;
    if (Array.isArray(this.toll)) {
      const ears = this.toll;
      this.toll = ctx.createBuffer(2, ears[0].length, TOLL_RATE);
      ears.forEach((ear, i) => this.toll.copyToChannel(ear, i));
    }
    const t = Math.max(ctx.currentTime, when);
    this.tolling?.gain.setTargetAtTime(volume * 0.3, t, 0.35);
    const g = (this.tolling = ctx.createGain());
    g.gain.value = volume;
    const s = ctx.createBufferSource();
    s.buffer = this.toll;
    s.connect(g);
    g.connect(this.out);
    const far = ctx.createGain();
    far.gain.value = 0.35;
    g.connect(far).connect(this.wet);
    s.start(t);
  }

  /** Треск камина: level от 0 до 1, можно звать каждый кадр. */
  fire(level) {
    if (!this.audible) return;
    const { ctx } = this;
    if (!this.fireBed) {
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 220;
      this.fireBed = ctx.createGain();
      this.fireBed.gain.value = 0;
      s.connect(f).connect(this.fireBed).connect(this.out);
      s.start();
    }
    if (Math.abs(level - this.fireLevel) > 0.01) {
      this.fireLevel = level;
      this.fireBed.gain.setTargetAtTime(level * 0.4, ctx.currentTime, 0.4);
    }
    if (Math.random() < level * 0.09) {
      this.puff({ from: 1200 + Math.random() * 4500, q: 2 + Math.random() * 5, gain: (0.07 + Math.random() ** 4 * 0.6) * Math.min(1, level + 0.3), attack: 0.001, decay: 0.008 + Math.random() * 0.03, pan: Math.random() * 0.6 - 0.3, wet: 0.15 });
    }
  }
}
