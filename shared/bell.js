/**
 * Обертоны снятые с записи башенных часов (Нидер-Роден, Wikimedia Commons): частота, сила, затухание до тишины в секундах.
 * Сама запись не годится: на ней улица. Верх приглушён, он и делал бы удар жестяным.
 */
const PARTIALS = [
  [157.4, 0.42, 9], [315.4, 1, 7.5], [377.8, 0.42, 6.5], [475.2, 0.12, 6], [625.7, 0.55, 3.6], [834.8, 0.10, 3.2], [927.2, 0.36, 3],
  [1268.4, 0.09, 2.2], [1385.3, 0.02, 1.6], [1640.1, 0.07, 1.6], [2030.2, 0.05, 1.3], [2491.8, 0.02, 1], [2832.7, 0.03, 0.8], [3624.2, 0.01, 0.5],
];
const LENGTH = 7;

const breath = () => new Promise((done) => setTimeout(done));

/** Два канала одного удара. pitch ниже 1 делает колокол больше. Считается по тону за раз: разом это рывок на слабом телефоне. */
export async function strike(rate, pitch = 0.74) {
  const n = Math.floor(rate * LENGTH);
  const ears = [new Float32Array(n), new Float32Array(n)];
  for (const [k, [freq, level, decay]] of PARTIALS.entries()) {
    await breath();
    // Литой колокол не идеально круглый: каждый тон двоится и медленно дышит.
    for (const [side, split] of [[0, -0.5], [1, 0.5]]) {
      const w = (2 * Math.PI * (freq * pitch + split * (0.35 + 0.11 * (k % 4)))) / rate;
      const fade = Math.exp(-6.9 / (decay * rate));
      const [near, far] = side ? [ears[1], ears[0]] : [ears[0], ears[1]];
      const turn = 2 * Math.cos(w);
      let a = Math.sin(k * 2.1 - w);
      let b = Math.sin(k * 2.1 - 2 * w);
      let gain = level * 0.5;
      // Низ колокола раскачивается не сразу, верх отвечает на удар первым.
      const rise = 1 - Math.exp(-1 / (rate * (0.0012 + 1.1 / (freq * pitch))));
      let open = 0;
      for (let i = 0; i < n; i++) {
        const s = turn * a - b;
        b = a;
        a = s;
        open += (1 - open) * rise;
        gain *= fade;
        const v = s * gain * open;
        near[i] += v;
        far[i] += v * 0.45;
      }
    }
  }
  // Язык колокола: глухой толчок, а не щелчок.
  let low = 0;
  for (let i = 0; i < rate * 0.06; i++) {
    low += (Math.random() * 2 - 1 - low) * 0.09;
    const v = low * 0.8 * Math.exp(-i / (rate * 0.012)) * Math.min(1, i / (rate * 0.002));
    ears[0][i] += v;
    ears[1][i] += v;
  }
  let peak = 0;
  for (const ear of ears) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(ear[i]));
  const tail = rate * 1.5;
  for (const ear of ears) for (let i = 0; i < n; i++) ear[i] = (ear[i] / peak) * Math.min(1, (n - i) / tail);
  return ears;
}
