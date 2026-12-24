// Trasy kuligu: zamknięte krzywe przez punkty kontrolne, zamienione na próbki w równych odstępach.
export const HALF = 50; // pół szerokości ubitej drogi
export const WALL = 70; // dalej są zaspy, których nie da się przejechać
export const GAP = 10; // odstęp między próbkami

/** ice: odcinki lodu, gifts: miejsca z prezentami, oba jako ułamek okrążenia. */
const MAPS = [
  {
    name: 'Wokół rynku',
    points: [[128, 340], [260, 180], [470, 170], [690, 280], [910, 175], [1120, 180], [1240, 330], [1220, 560], [1080, 690], [880, 690], [690, 580], [500, 690], [300, 690], [140, 550]],
    ice: [[0.24, 0.33]], gifts: [0.1, 0.42, 0.69],
  },
  {
    name: 'Zaułki',
    points: [[150, 430], [215, 230], [440, 165], [780, 165], [1090, 180], [1245, 350], [1205, 600], [1030, 700], [890, 590], [800, 420], [600, 400], [500, 560], [370, 695], [200, 630]],
    ice: [[0.62, 0.71]], gifts: [0.14, 0.4, 0.8],
  },
  {
    name: 'Precel',
    points: [[115, 330], [270, 180], [480, 255], [680, 435], [870, 610], [1085, 690], [1235, 560], [1245, 320], [1090, 180], [880, 255], [680, 435], [490, 610], [275, 690], [125, 560]],
    ice: [[0.53, 0.62]], gifts: [0.12, 0.4, 0.85],
  },
  {
    name: 'Leśna pętla',
    points: [[1240, 430], [1140, 210], [920, 170], [770, 310], [570, 330], [410, 185], [205, 190], [120, 390], [240, 545], [450, 520], [620, 650], [860, 700], [1110, 650]],
    ice: [[0.24, 0.33]], gifts: [0.1, 0.45, 0.78],
  },
];

function curve(points) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((d) => points[(i + d + n) % n]);
    for (let j = 0; j < 60; j++) {
      const t = j / 60;
      out.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t)));
    }
  }
  return out;
}

function build(map) {
  const dense = curve(map.points);
  const at = [0];
  for (let i = 1; i <= dense.length; i++) {
    const [a, b] = [dense[i - 1], dense[i % dense.length]];
    at.push(at[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = at.at(-1);
  const n = Math.round(total / GAP);
  const xs = [];
  const ys = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const want = (i / n) * total;
    while (at[j + 1] < want) j++;
    const k = (want - at[j]) / (at[j + 1] - at[j]);
    const [a, b] = [dense[j], dense[(j + 1) % dense.length]];
    xs.push(a[0] + (b[0] - a[0]) * k);
    ys.push(a[1] + (b[1] - a[1]) * k);
  }
  const dir = xs.map((_, i) => Math.atan2(ys[(i + 1) % n] - ys[(i - 1 + n) % n], xs[(i + 1) % n] - xs[(i - 1 + n) % n]));
  const track = { name: map.name, n, x: xs, y: ys, dx: dir.map(Math.cos), dy: dir.map(Math.sin), ice: map.ice.map(([a, b]) => [Math.round(a * n), Math.round(b * n)]), gifts: [] };
  for (const at0 of map.gifts) {
    const i = Math.round(at0 * n) % n;
    for (const side of [-28, 0, 28]) track.gifts.push({ x: Math.round(xs[i] - track.dy[i] * side), y: Math.round(ys[i] + track.dx[i] * side) });
  }
  return track;
}

export const TRACKS = MAPS.map(build);
export const wrap = (track, i) => ((i % track.n) + track.n) % track.n;

/** Punkt na trasie: i to próbka (może być ułamkowa), side to odchylenie w prawo od środka drogi. */
export function pointAt(track, i, side = 0) {
  const a = wrap(track, Math.floor(i));
  const b = (a + 1) % track.n;
  const k = i - Math.floor(i);
  return {
    x: track.x[a] + (track.x[b] - track.x[a]) * k - track.dy[a] * side,
    y: track.y[a] + (track.y[b] - track.y[a]) * k + track.dx[a] * side,
  };
}

export const isIce = (track, i) => { const w = wrap(track, i); return track.ice.some(([a, b]) => w >= a && w <= b); };
