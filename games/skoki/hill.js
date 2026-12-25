// Skocznia: profil rozbiegu, progu i zeskoku. x rośnie w stronę lotu, y w dół, próg jest w punkcie (0, 0).
export const M = 22; // jednostek świata na metr
export const GATE = -44 * M; // belka startowa
export const END = 262 * M; // koniec wybiegu
export const POINT_K = 120;
const STEP = 8;
const LIP = 3.4 * M; // tyle niżej niż próg zaczyna się bula

/** Nachylenie w radianach (dodatnie w dół) w punkcie x podanym w metrach. */
function slope(m) {
  const mix = (a, b, t) => a + (b - a) * (3 - 2 * t) * t * t;
  const at = (from, to) => Math.max(0, Math.min(1, (m - from) / (to - from)));
  if (m < -30) return 0.62;
  if (m < -7) return mix(0.62, 0.16, at(-30, -7));
  if (m < 0) return 0.16;
  if (m < 54) return mix(0.16, 0.64, at(0, 54));
  if (m < 108) return 0.64;
  return mix(0.64, -0.035, at(108, 190));
}

/** Tablica wysokości co STEP jednostek, liczona raz: krok symulacji tylko z niej czyta. */
const table = (from, to, y0) => {
  const ys = [y0];
  for (let x = from; x < to; x += STEP) ys.push(ys.at(-1) + Math.tan(slope((x + STEP / 2) / M)) * STEP);
  return ys;
};
const down = table(0, END + 400, LIP);
const up = table(GATE - 800, 0, 0);
const shift = up[Math.round((0 - (GATE - 800)) / STEP)];
const read = (ys, from, x) => {
  const at = Math.max(0, Math.min(ys.length - 1.001, (x - from) / STEP));
  const i = Math.floor(at);
  return ys[i] + (ys[i + 1] - ys[i]) * (at - i);
};

/** Wysokość śniegu: przed progiem rozbieg, za progiem zeskok. */
export const ground = (x) => (x < 0 ? read(up, GATE - 800, x) - shift : read(down, 0, x));
export const angleAt = (x) => slope(x / M);

const lengths = [0];
for (let i = 1; i < down.length; i++) lengths.push(lengths[i - 1] + Math.hypot(STEP, down[i] - down[i - 1]) / M);
/** Odległość w metrach mierzona po zeskoku. */
export const metres = (x) => (x <= 0 ? 0 : read(lengths, 0, x));
/** Miejsce na zeskoku o podanej odległości. */
export function spotAt(m) {
  let i = 1;
  while (i < lengths.length - 1 && lengths[i] < m) i++;
  return (i - 1 + (m - lengths[i - 1]) / (lengths[i] - lengths[i - 1])) * STEP;
}
