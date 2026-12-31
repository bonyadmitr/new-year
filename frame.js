import { INK, blend, box, fill, hash, nick, rgba } from './print.js?v=86015c65';

/** Переплёт рисуется и на тёмном окне, и поверх горящего: он всегда ближе комнаты. */
export function frame(ctx, w, lit) {
  const { x, y, w: ww, h, kind, id } = w;
  const color = lit ? blend(INK.frame, '#5b3a3f', 0.55) : hash(id + 2) < 0.3 ? '#8391c9' : '#6574b3';
  const t = Math.max(1.4, ww * 0.045);
  const bars = new Path2D();
  const bar = (bx, by, bw, bh) => bars.addPath(box(bx, by, bw, bh, 0.35, 12));
  bar(x - t * 0.5, y - t * 0.5, ww + t, t);
  bar(x - t * 0.5, y + h - t * 0.5, ww + t, t);
  bar(x - t * 0.5, y, t, h);
  bar(x + ww - t * 0.5, y, t, h);
  if (kind === 'loggia') {
    for (const k of [0.25, 0.5, 0.75]) bar(x + ww * k - t * 0.35, y, t * 0.7, h);
  } else if (kind === 'stair') {
    bar(x, y + h * 0.5 - t * 0.3, ww, t * 0.6);
    bar(x + ww * 0.5 - t * 0.3, y, t * 0.6, h);
  } else {
    // Форточка: створка слева или справа, без неё это не наш двор.
    const flip = hash(id * 3.1) < 0.5;
    const post = flip ? 0.36 : 0.64;
    bar(x + ww * post - t * 0.45, y, t * 0.9, h);
    bar(flip ? x : x + ww * post, y + h * 0.3, ww * 0.36, t * 0.8);
  }
  fill(ctx, bars, color);
  if (kind === 'loggia') return;
  const sill = box(x - t, y + h + t * 0.3, ww + t * 2, Math.max(2.4, h * 0.07), 0.9, 7);
  fill(ctx, sill, lit ? '#f2dcc0' : INK.snow);
}

export function darkGlass(ctx, w) {
  fill(ctx, box(w.x, w.y, w.w, w.h, 0.3), hash(w.id) < 0.5 ? INK.glass : '#20245a');
  const shine = new Path2D();
  const n = w.kind === 'loggia' ? 5 : 3;
  for (let i = 0; i < n; i++) nick(shine, w.x + w.w * (0.2 + 0.7 * hash(w.id * 7 + i)), w.y + w.h * (0.25 + 0.4 * hash(w.id * 5 + i)), w.h * 0.5, -1.0, 1.1);
  fill(ctx, shine, rgba('#5f70b8', 0.75));
  if (w.kind === 'stair' || hash(w.id + 9) > 0.55) return;
  // Занавески видны и в тёмном окне.
  const lace = new Path2D();
  const side = w.w * 0.2;
  for (const from of [w.x, w.x + w.w - side]) for (let i = 0; i < 4; i++) nick(lace, from + (i + 0.5) * (side / 4), w.y + w.h * 0.5, w.h * 0.92, Math.PI / 2, 0.8);
  fill(ctx, lace, rgba('#7483c4', 0.7));
}
