/** Буквы из окон: # - горящее окно. */
const WIDE = {
  С: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  Н: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  О: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  В: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  Ы: ['#....#', '#....#', '#....#', '###..#', '#..#.#', '#..#.#', '###..#'],
  М: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  Г: ['#####', '#....', '#....', '#....', '#....', '#....', '#....'],
  Д: ['..###..', '..#.#..', '..#.#..', '..#.#..', '.#..#..', '#######', '#.....#'],
  '!': ['#', '#', '#', '#', '#', '.', '#'],
  ' ': ['..', '..', '..', '..', '..', '..', '..'],
};
const NARROW = {
  ...WIDE,
  С: ['.##.', '#..#', '#...', '#...', '#...', '#..#', '.##.'],
  Н: ['#..#', '#..#', '#..#', '####', '#..#', '#..#', '#..#'],
  О: ['.##.', '#..#', '#..#', '#..#', '#..#', '#..#', '.##.'],
  В: ['###.', '#..#', '#..#', '###.', '#..#', '#..#', '###.'],
  ' ': ['.', '.', '.', '.', '.', '.', '.'],
};
const SEGMENTS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];

function digit(n, w, h) {
  const mid = Math.floor((h - 2) / 2);
  const bars = {
    a: [0, 0, w, 2], g: [0, mid, w, 2], d: [0, h - 2, w, 2],
    f: [0, 0, 2, mid + 2], b: [w - 2, 0, 2, mid + 2],
    e: [0, mid, 2, h - mid], c: [w - 2, mid, 2, h - mid],
  };
  const rows = Array.from({ length: h }, () => Array(w).fill('.'));
  for (const s of SEGMENTS[n]) {
    const [x, y, bw, bh] = bars[s];
    for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) rows[j][i] = '#';
  }
  return rows.map((r) => r.join(''));
}

function word(text, font) {
  const rows = Array(7).fill('');
  [...text].forEach((ch, i) => rows.forEach((_, j) => { rows[j] += (i ? '.' : '') + font[ch][j]; }));
  return rows;
}

function year(value, w, h, gap) {
  const rows = Array(h).fill('');
  [...String(value)].forEach((ch, i) => digit(+ch, w, h).forEach((r, j) => { rows[j] += (i ? '.'.repeat(gap) : '') + r; }));
  return rows;
}

const size = (lines) => ({ cols: Math.max(...lines.map((l) => l.rows[0].length)), rows: lines.reduce((s, l) => s + l.rows.length, 0) });

/** Надпись с раскладкой под экран: клетки {c, r, line} внутри своей рамки cols x rows. */
export function greeting(value, portrait) {
  const lines = portrait
    ? [word('С НОВЫМ', NARROW), word('ГОДОМ!', NARROW), year(value, 7, 10, 2)]
    : [word('С НОВЫМ ГОДОМ!', WIDE), year(value, 9, 13, 3)];
  const boxed = lines.map((rows) => ({ rows }));
  const { cols, rows } = size(boxed);
  const gap = 2;
  const cells = [];
  let top = 0;
  boxed.forEach(({ rows: glyph }, line) => {
    const left = Math.floor((cols - glyph[0].length) / 2);
    glyph.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') cells.push({ c: left + i, r: top + j, line, year: line === lines.length - 1 }); }));
    top += glyph.length + gap;
  });
  return { cells, cols, rows: rows + gap * (lines.length - 1) };
}

export const comingYear = (now = new Date()) => (now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear());
