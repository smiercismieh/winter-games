// Skocznie: profil rozbiegu, progu i zeskoku każdej z nich. x rośnie w stronę lotu, y w dół, próg jest w punkcie (0, 0).
export const M = 22; // jednostek świata na metr
export const PULL = 6.8; // przyspieszenie na rozbiegu, m/s²
const STEP = 8;

/**
 * k: punkt K w metrach (za skok do niego jest 60 punktów, a na mamucie 120), hs: koniec bezpiecznego lądowania,
 * v: prędkość na progu w m/s, tak dobrana, żeby idealny skok bez wiatru sięgał tuż za HS, beta: nachylenie zeskoku,
 * field: jak daleko skacze w karierze najsłabszy i najlepszy z rywali.
 */
export const HILLS = [
  { id: 'gorlice', k: 50, hs: 56, v: 20.74, beta: 0.56, field: [45, 57] },
  { id: 'szczyrk', k: 70, hs: 78, v: 23.17, beta: 0.58, field: [60, 80] },
  { id: 'lahti', k: 90, hs: 100, v: 24.81, beta: 0.6, field: [68, 97] },
  { id: 'zakopane', k: 125, hs: 140, v: 26.87, beta: 0.62, field: [82, 125] },
  { id: 'innsbruck', k: 120, hs: 130, v: 26.35, beta: 0.62, field: [88, 122] },
  { id: 'bischofshofen', k: 125, hs: 142, v: 27.41, beta: 0.61, field: [88, 131] },
  { id: 'planica', k: 200, hs: 240, v: 33.67, beta: 0.575, field: [110, 234] },
  { id: 'magura', k: 230, hs: 270, v: 34.99, beta: 0.57, field: [108, 254] },
];

/** Punkty za każdy metr powyżej i poniżej punktu K, jak w prawdziwych zawodach. */
const perMetre = (k) => (k < 60 ? 2.8 : k < 80 ? 2.2 : k < 100 ? 2 : k < 135 ? 1.8 : k < 180 ? 1.6 : 1.2);

/** Nachylenie w radianach (dodatnie w dół) w punkcie x podanym w metrach. run: długość rozbiegu. */
function slope({ k, beta }, run, m) {
  const mix = (a, b, t) => a + (b - a) * (3 - 2 * t) * t * t;
  const at = (from, to) => Math.max(0, Math.min(1, (m - from) / (to - from)));
  const flat = 3.5 + k * 0.022; // równy stół przed progiem
  if (m < -flat) return mix(0.62, 0.18, at(-run * 0.68, -flat));
  if (m < 0) return 0.18;
  if (m < k * 0.88) return mix(0.18, beta, at(0, k * 0.44));
  return mix(beta, -0.035, at(k * 0.88, k * 1.6));
}

const read = (ys, from, x) => {
  const at = Math.max(0, Math.min(ys.length - 1.001, (x - from) / STEP));
  const i = Math.floor(at);
  return ys[i] + (ys[i + 1] - ys[i]) * (at - i);
};

function build(spec) {
  const { k, v } = spec;
  const run = (v * v) / (2 * PULL) * 0.87; // tyle rozbiegu potrzeba w poziomie, żeby nabrać prędkości
  const [from, end] = [-(run + 40) * M, (k * 1.6 + 78) * M];
  const angle = (x) => slope(spec, run, x / M);
  const table = (a, b, y0) => {
    const ys = [y0];
    for (let x = a; x < b; x += STEP) ys.push(ys.at(-1) + Math.tan(angle(x + STEP / 2)) * STEP);
    return ys;
  };
  const start = Math.floor(from / STEP) * STEP;
  const up = table(start, 0, 0);
  const lift = up[-start / STEP];
  const down = table(0, end + 1600, (1.6 + k * 0.013) * M);
  const lengths = [0];
  for (let i = 1; i < down.length; i++) lengths.push(lengths[i - 1] + Math.hypot(STEP, down[i] - down[i - 1]) / M);
  // Belka stoi tam, skąd po rozbiegu wychodzi dokładnie prędkość v
  let gate = 0;
  for (let left = (v * v) / (2 * PULL); left > 0; gate -= STEP) left -= STEP / Math.cos(angle(gate)) / M;
  return {
    ...spec, gate, end, per: perMetre(k), base: k >= 180 ? 120 : 60,
    /** Wysokość śniegu: przed progiem rozbieg, za progiem zeskok. */
    ground: (x) => (x < 0 ? read(up, start, x) - lift : read(down, 0, x)),
    angle,
    /** Odległość w metrach mierzona po zeskoku. */
    metres: (x) => (x <= 0 ? 0 : read(lengths, 0, x)),
    /** Miejsce na zeskoku o podanej odległości. */
    spot(m) {
      let i = 1;
      while (i < lengths.length - 1 && lengths[i] < m) i++;
      return (i - 1 + (m - lengths[i - 1]) / (lengths[i] - lengths[i - 1])) * STEP;
    },
  };
}

const ready = [];
/** Skocznia numer i. Tablice liczą się raz, krok symulacji tylko z nich czyta. */
export const hillAt = (i) => (ready[i] ??= build(HILLS[i]));
