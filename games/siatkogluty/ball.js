// Piłka do siatkówki: 18 paneli, czyli sześć pól po trzy równoległe pasy, każde pole obrócone względem sąsiadów.
// Liczona raz jako rzut prawdziwej kuli, potem tylko obracana.
const WHITE = [255, 250, 241];
const RED = [221, 47, 74];
const SEAM = [122, 24, 48];
const SIZE = 224;
const SAMPLES = 3;

function unit([x, y, z]) {
  const d = Math.hypot(x, y, z);
  return [x / d, y / d, z / d];
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Patrzymy prawie na róg, w którym schodzą się trzy pola: wtedy od razu widać, że to siatkówka.
const FRONT = unit([1, 0.82, 0.68]);
const RIGHT = unit(cross([0, 1, 0], FRONT));
const UP = cross(FRONT, RIGHT);

function sample(px, py) {
  const pz = Math.sqrt(Math.max(0, 1 - px * px - py * py));
  const p = [0, 1, 2].map((i) => RIGHT[i] * px + UP[i] * py + FRONT[i] * pz);
  const abs = p.map(Math.abs);
  const axis = abs.indexOf(Math.max(...abs));
  const warp = (v) => (Math.atan(v / abs[axis]) * 4) / Math.PI; // równa szerokość paneli
  const across = warp(p[(axis + 2) % 3]);
  const along = warp(p[(axis + 1) % 3]);
  const pos = ((across + 1) / 2) * 3;
  const strip = Math.min(2, Math.floor(pos));
  const edge = Math.min(1 - Math.abs(across), 1 - Math.abs(along)); // szew między polami
  const inner = Math.min(Math.abs(pos - 1), Math.abs(pos - 2)) * (2 / 3); // szew między pasami
  if (edge < 0.05 || inner < 0.03) return SEAM;
  return strip === 1 ? RED : WHITE; // środkowy pas każdego pola
}

let cached = null;
export function ballSprite() {
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  const img = g.createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let n = 0;
      const sum = [0, 0, 0];
      for (let j = 0; j < SAMPLES * SAMPLES; j++) {
        const px = ((x + ((j % SAMPLES) + 0.5) / SAMPLES) / SIZE) * 2 - 1;
        const py = 1 - ((y + (Math.floor(j / SAMPLES) + 0.5) / SAMPLES) / SIZE) * 2;
        if (px * px + py * py > 1) continue;
        const color = sample(px, py);
        for (let k = 0; k < 3; k++) sum[k] += color[k];
        n++;
      }
      if (!n) continue;
      const o = (y * SIZE + x) * 4;
      for (let k = 0; k < 3; k++) img.data[o + k] = sum[k] / n;
      img.data[o + 3] = (255 * n) / (SAMPLES * SAMPLES);
    }
  }
  g.putImageData(img, 0, 0);
  cached = c;
  return c;
}
