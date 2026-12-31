import { INK, blend, glow } from './print.js?v=0a5ce89f';

const SEGMENTS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', '°': 'abgf', ' ': '' };
const LIT = '#ff4a35';
const OFF = blend(INK.ink, INK.red, 0.16);

const two = (n) => String(n).padStart(2, '0');

const some = (n, one, few, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? few : many}`;

/** Сколько осталось до Нового года, словами. */
export function untilNewYear(now) {
  if (now.getMonth() === 0 && now.getDate() < 15) return `С новым ${now.getFullYear()} годом!`;
  const minutes = Math.floor((new Date(now.getFullYear() + 1, 0, 1) - now) / 60000);
  const [d, h, m] = [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60];
  const parts = d ? [some(d, 'день', 'дня', 'дней')] : [h && some(h, 'час', 'часа', 'часов'), m && some(m, 'минута', 'минуты', 'минут')];
  return `До Нового года ${parts.filter(Boolean).join(' ') || 'меньше минуты'}`;
}

/** Табло над гастрономом: время, иногда дата и мороз, в последний час обратный счёт. */
export class Clock {
  constructor(sheet, layout) {
    this.sheet = sheet;
    this.r = layout.clock;
    this.shown = '';
    this.fixed = null;
    this.asked = 0;
  }

  /** Спросили: шесть секунд табло показывает, сколько осталось до Нового года. */
  ask(now) { this.asked = now.getTime() + 6000; }

  hit(x, y, slack) {
    const { r } = this;
    return x > r.x - slack && x < r.x + r.w + slack && y > r.y - slack && y < r.y + r.h + slack;
  }

  text(now) {
    if (this.fixed) return this.fixed;
    const s = now.getSeconds();
    const dots = now.getMilliseconds() < 500;
    const newYear = new Date(now.getFullYear() + 1, 0, 1);
    const left = Math.ceil((newYear - now) / 1000);
    if (left <= 60) return `  ${two(left)}`;
    if (left <= 3600 && (s % 10 < 5 || now < this.asked)) return `${two(Math.floor(left / 60))}${dots ? ':' : ' '}${two(left % 60)}`.replace(' ', '|');
    if (now < this.asked) {
      const days = Math.floor(left / 86400);
      return days ? String(days).padStart(4) : `${two(Math.floor(left / 3600))}${dots ? ':' : '|'}${two(Math.floor(left / 60) % 60)}`;
    }
    if (s % 20 === 12 || s % 20 === 13) return `${two(now.getDate())}.${two(now.getMonth() + 1)}`;
    if (s % 20 === 14 || s % 20 === 15) return ' -7°';
    return `${two(now.getHours())}${dots ? ':' : '|'}${two(now.getMinutes())}`;
  }

  draw(now) {
    const text = this.text(now);
    if (text === this.shown) return;
    this.shown = text;
    const { ctx } = this.sheet;
    const { x, y, w, h } = this.r;
    ctx.fillStyle = INK.ink;
    ctx.fillRect(x, y, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    glow(ctx, x + w / 2, y + h / 2, w * 0.7, INK.red, 0.3);
    ctx.restore();
    const mark = /[:.|]/.exec(text)?.[0];
    const digits = [...text.replace(/[:.|]/, '')];
    const dw = w * 0.17;
    const dh = h * 0.7;
    const step = w * 0.215;
    const gap = w * 0.06;
    const left = x + (w - step * 3 - dw - gap) / 2;
    digits.forEach((d, i) => this.digit(ctx, left + i * step + (i > 1 ? gap : 0), y + h * 0.15, dw, dh, SEGMENTS[d]));
    if (mark && mark !== '|') {
      ctx.fillStyle = LIT;
      const s = h * 0.1;
      const cx = left + step * 2 - (step - dw) / 2 + gap / 2 - s / 2;
      for (const k of mark === ':' ? [0.34, 0.6] : [0.76]) ctx.fillRect(cx, y + h * k, s, s);
    }
  }

  digit(ctx, x, y, w, h, on) {
    const t = Math.max(2, h * 0.135);
    const m = h / 2;
    const bars = { a: [0, 0, w, t], g: [0, m - t / 2, w, t], d: [0, h - t, w, t], f: [0, 0, t, m], b: [w - t, 0, t, m], e: [0, m, t, m], c: [w - t, m, t, m] };
    for (const pass of [false, true]) {
      ctx.fillStyle = pass ? LIT : OFF;
      for (const [k, [bx, by, bw, bh]] of Object.entries(bars)) if (on.includes(k) === pass) ctx.fillRect(x + bx + 0.6, y + by + 0.6, bw - 1.2, bh - 1.2);
    }
  }
}
