// Autokros: trasy. Każda to zamknięta linia przez punkty kontrolne, a wszystko inne wynika z obliczeń:
// próbki co STEP jednostek, mapa nawierzchni, najszybsza linia jazdy i prędkość w każdym zakręcie.

export const STEP = 24;
const CELL = 8;
export const SIZE = { w: 4000, h: 2600 };
export const LAPS = 3;

export const OFF = 0;
export const ASPHALT = 1;
export const SNOW = 2;
export const ICE = 3;
export const MUD = 4;
export const SAND = 5;
/** Boczna droga: węższa i wolniejsza, ale krótsza i zwykle pusta. */
export const TRAIL = 6;
export const SERVICE = 7;

/** grip: ile bocznej siły trzyma opona, pull: ile mocy dochodzi do kół, top: jaka część prędkości maksymalnej jest osiągalna. */
export const SURFACES = [
  { grip: 0.13, pull: 0.5, top: 0.4 }, // głęboki śnieg, trawa, wydma
  { grip: 0.27, pull: 1, top: 1 },
  { grip: 0.2, pull: 0.88, top: 0.95 },
  { grip: 0.12, pull: 0.62, top: 0.95 },
  { grip: 0.185, pull: 0.8, top: 0.86 },
  { grip: 0.195, pull: 0.82, top: 0.9 },
  { grip: 0.2, pull: 0.8, top: 0.64 },
  { grip: 0.27, pull: 1, top: 1 },
];

const CODES = { a: ASPHALT, s: SNOW, i: ICE, m: MUD, d: SAND };

/**
 * pts: punkty [x, y, nawierzchnia od tego punktu]. Pierwszy leży na linii startu, a jazda idzie w kolejności listy.
 * alts: boczne drogi, które zaczynają się i kończą na głównej (from i to to punkty najbliższe zjazdowi i powrotowi).
 * oil: plamy [punkt drogi 0-1, odchylenie od środka -1…1, promień], zawsze po przeciwnej stronie niż najszybsza linia, więc uważny kierowca je ominie. secret: skrytka z premią, tylko w karierze.
 */
const DEFS = [
  {
    id: 'rynek', theme: 'town', half: 98, base: 'a', pit: 1,
    pts: [[1500, 2370], [2300, 2370], [3100, 2360], [3640, 2180], [3780, 1800], [3480, 1530], [3050, 1580], [2700, 1820], [2300, 1780], [2160, 1450], [2440, 1210], [2950, 1150], [3420, 960], [3560, 560], [3200, 260], [2720, 330], [2440, 640], [2020, 740], [1640, 520], [1200, 270], [640, 300], [300, 640], [420, 1040], [860, 1200], [1300, 1160], [1560, 1420], [1300, 1720], [780, 1660], [340, 1840], [400, 2240], [860, 2370]],
    alts: [{ from: [1500, 440], to: [800, 1190], half: 56, pts: [[1200, 500], [960, 610], [800, 800], [700, 1010]] }],
    oil: [[0.71, 0.76, 30]],
    secret: [1850, 1080],
  },
  {
    id: 'obwodnica', theme: 'road', half: 108, base: 'a', pit: -1,
    pts: [[2400, 300], [3100, 290], [3640, 470], [3790, 940], [3580, 1400], [3150, 1540], [2760, 1340], [2380, 980], [1900, 880], [1560, 1160], [1720, 1560], [2220, 1720], [2850, 1840], [3480, 1880], [3700, 2150], [3350, 2390], [2500, 2340], [1650, 2300], [900, 2390], [360, 2200], [220, 1740], [500, 1360], [880, 1150], [840, 780], [420, 660], [270, 380], [660, 220], [1500, 300]],
    alts: [{ from: [880, 980], to: [1560, 300], half: 58, pts: [[1090, 830], [1380, 800], [1480, 580], [1260, 420]] }],
    oil: [[0.45, -0.72, 32], [0.74, -0.76, 34]],
    secret: [1180, 1700],
  },
  {
    id: 'magura', theme: 'mountain', half: 90, base: 's', pit: 1,
    pts: [[800, 2380], [1600, 2390], [2400, 2360], [3200, 2400], [3700, 2200], [3740, 1840], [3350, 1690], [2700, 1800], [2000, 1880], [1320, 1880], [940, 1700], [1020, 1420], [1500, 1330], [2200, 1360], [2900, 1240], [3480, 1260], [3780, 1000], [3600, 700], [3100, 700], [2500, 830], [1900, 800], [1460, 560], [1000, 290], [520, 270], [250, 560], [460, 920], [420, 1300], [240, 1700], [330, 2180]],
    alts: [{ from: [2900, 1240], to: [2780, 760], half: 56, pts: [[3180, 1140], [3270, 970], [3130, 850]] }],
    oil: [[0.36, -0.76, 30], [0.88, -0.74, 30]],
    secret: [1500, 1040],
  },
  {
    id: 'zalew', theme: 'lake', half: 100, base: 's', pit: -1,
    pts: [[900, 440], [1500, 420], [2100, 520], [2700, 380], [3300, 290], [3740, 560], [3700, 1000, 'i'], [3260, 1220], [2700, 1130], [2220, 1330], [2340, 1740], [2860, 1800], [3420, 1740], [3770, 2040, 's'], [3480, 2380], [2800, 2320], [2150, 2180], [1500, 2390], [800, 2380], [320, 2140], [300, 1720, 'i'], [720, 1520], [1240, 1650], [1600, 1360], [1360, 960, 's'], [900, 1000], [420, 1080], [230, 780], [420, 500]],
    alts: [{ from: [1100, 1620], to: [980, 1000], half: 56, pts: [[1310, 1460], [1330, 1240], [1190, 1090]] }],
    oil: [[0.62, -0.76, 30]],
    secret: [1900, 1760],
  },
  {
    id: 'tartak', theme: 'mill', half: 96, base: 'm', pit: 1,
    pts: [[3000, 2370], [2400, 2370], [1850, 2280], [1300, 2390], [700, 2360], [270, 2080], [360, 1660], [800, 1500], [1250, 1680], [1720, 1840], [2200, 1720], [2320, 1380], [1960, 1130, 'a'], [1400, 1140], [900, 1060], [420, 980], [240, 620], [560, 290], [1080, 330], [1420, 620], [1900, 700], [2300, 420], [2800, 260], [3400, 300, 'm'], [3770, 620], [3600, 1000], [3140, 1080], [2780, 1360], [2960, 1720], [3480, 1740], [3790, 2020], [3600, 2330]],
    alts: [{ from: [2060, 640], to: [3000, 1150], half: 56, pts: [[2370, 710], [2620, 580], [2900, 530], [3120, 690], [3100, 930]] }],
    oil: [[0.2, -0.74, 32], [0.52, -0.76, 34]],
    secret: [560, 1290],
  },
  {
    id: 'wyrab', theme: 'forest', half: 96, base: 'a', pit: -1,
    pts: [[1300, 2370], [2000, 2380], [2800, 2370], [3560, 2280], [3790, 1840], [3480, 1480, 'm'], [2900, 1500], [2400, 1480], [1840, 1240], [1300, 1060], [760, 1040], [290, 780], [420, 340], [1000, 240, 'a'], [1700, 300], [2400, 250], [3100, 300], [3700, 480], [3740, 900], [3240, 1080], [2700, 860], [2200, 800], [1960, 1200], [2040, 1700], [1600, 1960], [1050, 1700], [480, 1560], [230, 1920], [500, 2300]],
    alts: [{ from: [900, 1050], to: [1160, 250], half: 56, pts: [[640, 890], [560, 690], [680, 500], [910, 410]] }],
    oil: [[0.43, -0.74, 34], [0.6, -0.76, 32]],
    secret: [1300, 640],
  },
  {
    id: 'kopalnia', theme: 'oilfield', half: 98, base: 'a', pit: 1,
    pts: [[1900, 260], [2600, 240], [3300, 320], [3740, 640], [3580, 1020], [3100, 1040], [2700, 780, 'm'], [2200, 720], [1920, 1010], [2220, 1330], [2800, 1420], [3400, 1500, 'a'], [3760, 1840], [3540, 2250], [3000, 2380], [2500, 2160], [2100, 1840], [1640, 1880], [1460, 2250, 'm'], [1000, 2390], [440, 2300], [240, 1900], [520, 1560], [1040, 1490], [1400, 1210, 'a'], [1200, 860], [720, 900], [290, 720], [330, 340], [800, 230]],
    alts: [{ from: [1420, 2300], to: [1000, 1500], half: 56, pts: [[1220, 2150], [920, 2190], [640, 2100], [580, 1880], [750, 1710]] }],
    oil: [[0.27, 0.76, 34], [0.47, -0.74, 34], [0.66, -0.76, 32], [0.86, -0.7, 32]],
    secret: [1700, 640],
  },
  {
    id: 'karawana', theme: 'desert', half: 102, base: 'd', pit: 1,
    pts: [[2600, 2370], [1900, 2370], [1200, 2330], [600, 2390], [240, 2100], [420, 1720], [900, 1640], [1320, 1880], [1800, 1960], [2110, 1660], [1860, 1310], [1340, 1240], [760, 1240], [290, 1000], [300, 560], [700, 280], [1200, 400], [1560, 740], [2060, 760], [2400, 430], [2900, 250], [3500, 320], [3780, 700], [3560, 1060], [3060, 1040], [2700, 1300], [2900, 1660], [3440, 1680], [3780, 1980], [3560, 2330]],
    alts: [{ from: [880, 1240], to: [1260, 440], half: 58, pts: [[640, 1090], [570, 830], [700, 610], [940, 490]] }],
    oil: [[0.33, 0.76, 32], [0.8, 0.74, 34]],
    secret: [2440, 1960],
  },
  {
    id: 'oaza', theme: 'oasis', half: 98, base: 'd', pit: -1,
    pts: [[280, 1500], [270, 1000], [400, 560], [820, 310], [1400, 250], [2050, 350], [2700, 300], [3300, 260], [3750, 560], [3720, 1060], [3300, 1340], [2720, 1280], [2320, 960, 'a'], [1800, 780], [1200, 860], [900, 1240], [1200, 1620], [1800, 1640], [2300, 1780, 'd'], [2850, 1800], [3420, 1740], [3780, 2040], [3440, 2380], [2750, 2340], [2120, 2180], [1500, 2370], [800, 2370], [370, 2080]],
    alts: [{ from: [3040, 1790], to: [2960, 2360], half: 56, pts: [[3330, 1860], [3450, 2030], [3310, 2190]] }],
    oil: [[0.27, -0.76, 34], [0.55, 0.74, 32]],
    secret: [1500, 1240],
  },
  {
    id: 'betlejem', theme: 'bethlehem', half: 96, base: 'd', pit: 1,
    pts: [[2000, 2380], [2700, 2390], [3400, 2340], [3780, 2010], [3620, 1620], [3160, 1570], [2700, 1860], [2200, 1890], [1960, 1560], [2260, 1250, 'a'], [2800, 1190], [3400, 1180], [3770, 880], [3640, 440], [3120, 260], [2620, 440], [2360, 790], [1900, 880], [1560, 620, 'd'], [1200, 300], [640, 260], [260, 560], [380, 960], [860, 1060], [1320, 1230], [1440, 1600], [1060, 1860], [600, 1680], [240, 1940], [440, 2310], [1000, 2390]],
    alts: [{ from: [3380, 1180], to: [2640, 430], half: 56, pts: [[3530, 1010], [3440, 780], [3220, 610], [2930, 530]] }, { from: [1020, 270], to: [1060, 1140], half: 56, pts: [[800, 400], [640, 570], [650, 780], [820, 950]] }],
    oil: [[0.24, -0.74, 32], [0.5, 0.76, 32]],
    secret: [2480, 1560],
  },
];

const wrap = (i, n) => ((i % n) + n) % n;
const mix = (a, b, k) => a + (b - a) * k;

/** Gładka krzywa przez punkty (Catmull-Rom), gęsto próbkowana. */
function curve(pts, closed) {
  const out = [];
  const n = pts.length;
  const at = (i) => (closed ? pts[wrap(i, n)] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let j = 0; j < 40; j++) {
      const t = j / 40;
      const f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([f(0), f(1), i]);
    }
  }
  if (!closed) out.push([...pts[n - 1].slice(0, 2), n - 2]);
  return out;
}

/** Punkty krzywej w równych odstępach, z kierunkiem jazdy w każdym z nich. */
function resample(line, closed) {
  const ring = closed ? [...line, line[0]] : line;
  const at = [0];
  for (let i = 1; i < ring.length; i++) at.push(at[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]));
  const n = Math.max(3, Math.round(at.at(-1) / STEP));
  const count = closed ? n : n + 1;
  const [x, y, part] = [new Float64Array(count), new Float64Array(count), new Uint8Array(count)];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const want = (at.at(-1) * i) / n;
    while (j < ring.length - 2 && at[j + 1] < want) j++;
    const k = (want - at[j]) / Math.max(1e-6, at[j + 1] - at[j]);
    x[i] = mix(ring[j][0], ring[j + 1][0], k);
    y[i] = mix(ring[j][1], ring[j + 1][1], k);
    part[i] = ring[j][2];
  }
  const [dx, dy] = [new Float64Array(count), new Float64Array(count)];
  for (let i = 0; i < count; i++) {
    const a = closed ? wrap(i - 1, count) : Math.max(0, i - 1);
    const b = closed ? wrap(i + 1, count) : Math.min(count - 1, i + 1);
    const d = Math.hypot(x[b] - x[a], y[b] - y[a]) || 1;
    dx[i] = (x[b] - x[a]) / d;
    dy[i] = (y[b] - y[a]) / d;
  }
  return { n: count, x, y, dx, dy, part, length: at.at(-1), closed };
}

/** Najszybsza linia: przesunięcie od środka drogi, które prostuje zakręty. */
function racingLine(road) {
  const { n, x, y, dx, dy, half, closed } = road;
  const line = new Float64Array(n);
  const room = half - 34;
  const near = (i) => (closed ? wrap(i, n) : Math.max(0, Math.min(n - 1, i)));
  for (let pass = 0; pass < 260; pass++) {
    const reach = pass < 130 ? 5 : 2;
    for (let i = 0; i < n; i++) {
      if (!closed && (i === 0 || i === n - 1)) continue;
      const [a, b] = [near(i - reach), near(i + reach)];
      const mx = (x[a] - dy[a] * line[a] + x[b] - dy[b] * line[b]) / 2;
      const my = (y[a] + dx[a] * line[a] + y[b] + dx[b] * line[b]) / 2;
      const goal = -(mx - x[i]) * dy[i] + (my - y[i]) * dx[i];
      line[i] = Math.max(-room, Math.min(room, mix(line[i], goal, 0.55)));
    }
  }
  return line;
}

/** Ile da się jechać w danym miejscu, żeby zmieścić się w zakręcie i zdążyć wyhamować przed następnym. */
function pace(road) {
  const { n, x, y, dx, dy, line, surf, closed } = road;
  const speed = new Float64Array(n);
  const near = (i) => (closed ? wrap(i, n) : Math.max(0, Math.min(n - 1, i)));
  const px = (i) => x[i] - dy[i] * line[i];
  const py = (i) => y[i] + dx[i] * line[i];
  for (let i = 0; i < n; i++) {
    const [a, b] = [near(i - 3), near(i + 3)];
    const [ux, uy, vx, vy] = [px(i) - px(a), py(i) - py(a), px(b) - px(i), py(b) - py(i)];
    const bend = Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) / (3 * STEP);
    speed[i] = Math.min(12, Math.sqrt((SURFACES[surf[i]].grip * 0.9) / Math.max(bend, 1e-4)));
  }
  for (let i = (closed ? 2 : 1) * n - 2; i >= 0; i--) {
    const [here, next] = [i % n, near(i + 1)];
    speed[here] = Math.min(speed[here], Math.sqrt(speed[next] ** 2 + 2 * SURFACES[surf[here]].grip * 0.42 * STEP));
  }
  return speed;
}

function nearest(road, [px, py]) {
  let best = 0;
  let dist = Infinity;
  for (let i = 0; i < road.n; i++) {
    const d = (road.x[i] - px) ** 2 + (road.y[i] - py) ** 2;
    if (d < dist) { dist = d; best = i; }
  }
  return best;
}

/**
 * Barierki po zewnętrznej stronie zakrętów, w dwóch tablicach: po lewej i po prawej stronie drogi.
 * Wartość to odległość od środka drogi, 0 oznacza brak barierki. Przy zjazdach, serwisie i drugiej drodze ich nie ma.
 */
function barriers(road, alts, pit) {
  const { n, x, y, dx, dy, half } = road;
  const lat = half + 44;
  const free = (i, side) => {
    const [px, py] = [x[i] - dy[i] * lat * side, y[i] + dx[i] * lat * side];
    if (side === pit.side && (i < pit.to + 12 || i > n - 12)) return false;
    for (let j = 0; j < n; j++) if (Math.min(wrap(j - i, n), wrap(i - j, n)) > 12 && Math.hypot(x[j] - px, y[j] - py) < half + 70) return false;
    return alts.every((a) => { for (let j = 0; j < a.n; j++) if (Math.hypot(a.x[j] - px, a.y[j] - py) < a.half + 60) return false; return true; });
  };
  return [-1, 1].map((side) => {
    const want = Array.from({ length: n }, (_, i) => {
      const [a, b] = [wrap(i - 4, n), wrap(i + 4, n)];
      const bend = Math.atan2(dx[a] * dy[b] - dy[a] * dx[b], dx[a] * dx[b] + dy[a] * dy[b]);
      return -bend * side > 0.42; // droga skręca w przeciwną stronę
    });
    const wide = want.map((_, i) => want.some((w, j) => w && Math.min(wrap(j - i, n), wrap(i - j, n)) <= 5) && free(i, side));
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      if (!wide[i]) continue;
      let run = 1;
      for (let d = 1; d < 8 && wide[wrap(i + d, n)]; d++) run++;
      for (let d = 1; d < 8 && wide[wrap(i - d, n)]; d++) run++;
      if (run >= 8) out[i] = lat;
    }
    return out;
  });
}

function build(def) {
  const code = [];
  def.pts.forEach((p, i) => code.push(CODES[p[2]] ?? code[i - 1] ?? CODES[def.base]));
  const main = resample(curve(def.pts, true), true);
  main.half = def.half;
  main.surf = main.part.map((p) => code[p]);
  main.line = racingLine(main);
  main.speed = pace(main);

  const alts = (def.alts ?? []).map((a) => {
    const [from, to] = [nearest(main, a.from), nearest(main, a.to)];
    const ends = [from, to].map((i) => [main.x[i], main.y[i]]);
    const road = resample(curve([ends[0], ...a.pts, ends[1]], false), false);
    Object.assign(road, { from, to, half: a.half, surf: new Uint8Array(road.n).fill(TRAIL) });
    road.line = new Float64Array(road.n);
    road.speed = pace(road);
    return road;
  });

  const { w, h } = SIZE;
  const [cols, rows] = [Math.ceil(w / CELL), Math.ceil(h / CELL)];
  const map = new Uint8Array(cols * rows);
  const stamp = (cx, cy, r, value) => {
    for (let j = Math.max(0, Math.floor((cy - r) / CELL)); j <= Math.min(rows - 1, (cy + r) / CELL); j++) {
      for (let i = Math.max(0, Math.floor((cx - r) / CELL)); i <= Math.min(cols - 1, (cx + r) / CELL); i++) {
        if (((i + 0.5) * CELL - cx) ** 2 + ((j + 0.5) * CELL - cy) ** 2 < r * r) map[j * cols + i] = value;
      }
    }
  };
  // Serwis: pas przy prostej startowej, tuż za linią
  const side = def.pit;
  const pit = { side, from: 4, to: 13, lat: side * (def.half + 34), half: 40 };
  for (let i = pit.from; i <= pit.to; i++) stamp(main.x[i] - main.dy[i] * pit.lat, main.y[i] + main.dx[i] * pit.lat, pit.half, SERVICE);
  for (const road of [...alts, main]) for (let i = 0; i < road.n; i++) stamp(road.x[i], road.y[i], road.half, road.surf[i]);

  const rails = barriers(main, alts, pit);
  const oil = (def.oil ?? []).map(([at, lat, r]) => {
    const i = Math.round(at * main.n) % main.n;
    const off = lat * (def.half - r);
    return { x: main.x[i] - main.dy[i] * off, y: main.y[i] + main.dx[i] * off, r, i, off };
  });
  return { id: def.id, pts: def.pts, theme: def.theme, half: def.half, w, h, main, alts, roads: [main, ...alts], map, cols, rows, pit, rails, oil, secret: { x: def.secret[0], y: def.secret[1] } };
}

export const TRACK_IDS = DEFS.map((d) => d.id);
const built = [];
/** Trasa o danym numerze. Liczy się raz, przy pierwszym użyciu, i dalej się nie zmienia. */
export const trackAt = (i) => (built[i] ??= build(DEFS[i]));

export function surfaceAt(track, x, y) {
  const i = Math.floor(x / CELL);
  const j = Math.floor(y / CELL);
  return i < 0 || j < 0 || i >= track.cols || j >= track.rows ? OFF : track.map[j * track.cols + i];
}
