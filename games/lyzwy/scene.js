// Łyżwy: leśny staw oglądany nocą z góry. Malowany raz na rozmiar okna.
import { seeded } from '/core/fx.js';
import { PLAYER_COLORS } from '/shared/constants.js';
import { POND, shore } from './sim.js';

const TAU = Math.PI * 2;

/** Punkt w kierunku a od środka stawu, odległy o d od brzegu (ujemne d leży na lodzie). */
export function rim(a, d = 0) {
  let near = 0;
  let farther = 1200;
  for (let i = 0; i < 24; i++) {
    const mid = (near + farther) / 2;
    if (shore(POND.x + Math.cos(a) * mid, POND.y + Math.sin(a) * mid) > d) farther = mid; else near = mid;
  }
  return [POND.x + Math.cos(a) * near, POND.y + Math.sin(a) * near];
}

/** Latarnie na brzegu, po równo dookoła. */
export const LAMPS = [0.1, 0.62, 1.22, 1.92, 2.52, 3.04, 3.76, 4.4, 5.02, 5.66].map((a) => rim(a, 25));

const wobble = (a) => 3 + Math.sin(a * 9 + 1) * 1.6 + Math.sin(a * 23) * 1.4;

function trace(g, d = 0) {
  g.beginPath();
  for (let i = 0; i < 200; i++) {
    const a = (i / 200) * TAU;
    g.lineTo(...rim(a, d + wobble(a)));
  }
  g.closePath();
}

const blob = (g, x, y, r, color, squash = 1) => {
  const c = g.createRadialGradient(0, 0, 0, 0, 0, r);
  c.addColorStop(0, color);
  c.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  g.save();
  g.translate(x, y);
  g.scale(1, squash);
  g.fillStyle = c;
  g.fillRect(-r, -r, r * 2, r * 2);
  g.restore();
};

export function paintPond(g, cam) {
  const rand = seeded(24);
  const { left, right, top, bottom } = cam;
  const [w, h] = [right - left, bottom - top];
  const land = g.createLinearGradient(left, top, right, bottom);
  land.addColorStop(0, '#b9c6ea');
  land.addColorStop(0.5, '#93a5d4');
  land.addColorStop(1, '#7486bd');
  g.fillStyle = land;
  g.fillRect(left, top, w, h);
  for (let i = 0; i < 70; i++) blob(g, left + rand() * w, top + rand() * h, 50 + rand() * 120, i % 2 ? 'rgba(226,235,255,.34)' : 'rgba(74,92,158,.24)', 0.6);
  paintTracks(g, rand);

  // Zaspa opada do lodu
  g.lineJoin = 'round';
  for (let i = 0; i < 12; i++) {
    g.strokeStyle = 'rgba(238,244,255,.13)';
    g.lineWidth = 66 - i * 4.4;
    trace(g, 4);
    g.stroke();
  }
  paintIce(g, rand);

  // Drzewa: najpierw rzadko przy brzegu, potem gęsto dalej w las
  const trees = [];
  for (let i = 0; i < 1400 && trees.length < 150; i++) {
    const r = 26 + rand() * 40;
    const x = left - 30 + rand() * (w + 60);
    const y = top - 30 + rand() * (h + 60);
    if (shore(x, y) < r + 12) continue;
    if ([...LAMPS, rim(0.24, 40), rim(2.9, 42)].some(([a, b]) => Math.hypot(a - x, b - y) < r + 26)) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < (t.r + r) * 0.62)) continue;
    trees.push({ x, y, r, turn: rand() * TAU });
  }
  trees.sort((a, b) => a.r - b.r);
  for (const t of trees) {
    g.fillStyle = 'rgba(28,38,92,.34)';
    star(g, t.x + t.r * 0.3, t.y + t.r * 0.4, t.r * 1.02, 11, t.turn);
    g.fill();
  }
  for (const t of trees) paintFir(g, t);
  paintThings(g);
  for (const [x, y] of LAMPS) paintLamp(g, x, y);
}

function paintIce(g, rand) {
  g.save();
  trace(g);
  g.clip();
  const ice = g.createRadialGradient(POND.x - 170, POND.y - 90, 40, POND.x, POND.y, 690);
  ice.addColorStop(0, '#2b6183');
  ice.addColorStop(0.45, '#1b4467');
  ice.addColorStop(0.8, '#12304f');
  ice.addColorStop(1, '#0d2340');
  g.fillStyle = ice;
  g.fillRect(0, 0, 1360, 860);
  for (let i = 0; i < 26; i++) blob(g, POND.x + (rand() - 0.5) * 1200, POND.y + (rand() - 0.5) * 640, 90 + rand() * 170, ['rgba(70,160,180,.13)', 'rgba(6,18,44,.24)', 'rgba(118,120,200,.1)'][i % 3], 0.6);
  // Księżyc i gwiazdy przeglądają się w tafli
  blob(g, 430, 262, 210, 'rgba(214,230,255,.16)');
  blob(g, 430, 262, 62, 'rgba(240,246,255,.3)');
  g.fillStyle = 'rgba(214,232,255,.3)';
  for (let i = 0; i < 90; i++) {
    g.beginPath();
    g.arc(POND.x + (rand() - 0.5) * 1190, POND.y + (rand() - 0.5) * 630, 0.5 + rand() * 0.9, 0, TAU);
    g.fill();
  }
  // Pęknięcia: jasna krawędź i zapadająca się w głąb ścianka
  for (let i = 0; i < 9; i++) {
    let a = (i / 9) * TAU + rand() * 0.4;
    let [x, y] = rim(a, 0);
    a += Math.PI + (rand() - 0.5) * 0.9;
    const line = [[x, y]];
    for (let j = 0, n = 5 + rand() * 6; j < n; j++) {
      a += (rand() - 0.5) * 0.8;
      x += Math.cos(a) * (24 + rand() * 34);
      y += Math.sin(a) * (24 + rand() * 34);
      line.push([x, y]);
    }
    g.fillStyle = 'rgba(170,215,240,.055)';
    g.beginPath();
    for (const [cx, cy] of line) g.lineTo(cx, cy);
    for (const [cx, cy] of [...line].reverse()) g.lineTo(cx + 9, cy + 15);
    g.fill();
    g.strokeStyle = 'rgba(206,232,250,.17)';
    g.lineWidth = 1.3;
    g.beginPath();
    for (const [cx, cy] of line) g.lineTo(cx, cy);
    g.stroke();
  }
  // Bąble powietrza zamarznięte jeden nad drugim
  for (let i = 0; i < 30; i++) {
    const [x, y] = rim(rand() * TAU, -30 - rand() * 130);
    const r = 3 + rand() * 9;
    for (let j = 3; j >= 0; j--) {
      g.fillStyle = `rgba(196,228,246,${0.05 + (3 - j) * 0.028})`;
      g.beginPath();
      g.ellipse(x + j * 2.4, y + j * 4, r * (1 - j * 0.13), r * (0.9 - j * 0.13), 0, 0, TAU);
      g.fill();
    }
  }
  // Stare, zatarte ślady łyżew
  g.strokeStyle = 'rgba(200,226,246,.06)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 24; i++) {
    const a = rand() * TAU;
    g.beginPath();
    g.arc(POND.x + (rand() - 0.5) * 1000, POND.y + (rand() - 0.5) * 460, 60 + rand() * 190, a, a + 0.6 + rand() * 1.4);
    g.stroke();
  }
  // Szron przy brzegu i cień zaspy od strony księżyca
  for (let i = 0; i < 14; i++) {
    g.strokeStyle = 'rgba(206,228,250,.03)';
    g.lineWidth = 92 - i * 6.2;
    trace(g);
    g.stroke();
  }
  g.translate(6, 9);
  for (let i = 0; i < 5; i++) {
    g.strokeStyle = 'rgba(6,14,40,.13)';
    g.lineWidth = 20 - i * 3.4;
    trace(g, 4);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = '#eef4ff';
  g.lineWidth = 5;
  trace(g, 3);
  g.stroke();
}

/** Ślady butów prowadzą z lasu na lód. */
function paintTracks(g, rand) {
  for (const a of [0.86, 2.86, 5.36]) {
    let [x, y] = rim(a, 0);
    let dir = a + (rand() - 0.5) * 0.5;
    for (let i = 0; i < 46; i++) {
      dir += (rand() - 0.5) * 0.24;
      x += Math.cos(dir) * 13;
      y += Math.sin(dir) * 13;
      const side = i % 2 ? 5 : -5;
      g.save();
      g.translate(x - Math.sin(dir) * side, y + Math.cos(dir) * side);
      g.rotate(dir);
      g.fillStyle = 'rgba(52,68,132,.5)';
      g.beginPath();
      g.ellipse(0, 0, 6, 3.2, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(236,243,255,.5)';
      g.beginPath();
      g.ellipse(1, 2.6, 5.6, 1.6, 0, 0, TAU);
      g.fill();
      g.restore();
    }
  }
}

/** Kępa gałęzi: gwiazda o miękkich, zaokrąglonych czubkach. */
function star(g, x, y, r, n, turn, inner = 0.78) {
  const at = (i) => {
    const a = turn + (i / (n * 2)) * TAU;
    const d = i % 2 ? r * inner : r * (0.92 + 0.08 * Math.sin(i * 5.3 + turn));
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  };
  const half = ([ax, ay], [bx, by]) => [(ax + bx) / 2, (ay + by) / 2];
  g.beginPath();
  g.moveTo(...half(at(0), at(1)));
  for (let i = 1; i <= n * 2; i++) g.quadraticCurveTo(...at(i), ...half(at(i), at(i + 1)));
  g.closePath();
}

/** Świerk z góry: piętra gałęzi, a na każdym od strony księżyca gruba czapa śniegu. */
function paintFir(g, { x, y, r, turn }) {
  for (let k = 0; k < 5; k++) {
    const size = r * (1 - k * 0.18);
    const [cx, cy] = [x - k * r * 0.03, y - k * r * 0.045];
    g.fillStyle = 'rgba(8,18,46,.35)';
    star(g, cx + 2, cy + 3.5, size, 13 - k, turn + k * 0.9);
    g.fill();
    g.fillStyle = ['#17325a', '#1b3c66', '#214873', '#295581', '#33638f'][k];
    star(g, cx, cy, size, 13 - k, turn + k * 0.9);
    g.fill();
    const snow = g.createLinearGradient(cx - size, cy - size, cx + size * 0.8, cy + size * 0.8);
    snow.addColorStop(0, 'rgba(244,248,255,1)');
    snow.addColorStop(0.5, 'rgba(214,227,252,.92)');
    snow.addColorStop(1, 'rgba(136,160,216,.4)');
    g.fillStyle = snow;
    star(g, cx - size * 0.05, cy - size * 0.08, size * 0.93, 13 - k, turn + k * 0.9, 0.72);
    g.fill();
  }
}

/** Na brzegu ktoś zostawił buty, sanki i bałwana. */
function paintThings(g) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const shade = (x, y, rx, ry) => { g.fillStyle = 'rgba(26,34,84,.32)'; g.beginPath(); g.ellipse(x + 6, y + 8, rx, ry, 0, 0, TAU); g.fill(); };
  // Cztery pary butów czekają, aż właściciele skończą jeździć
  PLAYER_COLORS.forEach((color, i) => {
    const [x, y] = rim(1.77 - i * 0.075, 21);
    for (const d of [-1, 1]) {
      g.save();
      g.translate(x + d * 5, y + (i % 2) * 2);
      g.rotate(d * 0.12 + (i - 1.5) * 0.16);
      shade(-3, -5, 5, 9);
      g.strokeStyle = '#231d44';
      g.lineWidth = 1.6;
      g.fillStyle = '#6b4636';
      g.beginPath(); g.ellipse(0, 0, 4.4, 8.5, 0, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = color;
      g.beginPath(); g.arc(0, 3.4, 3.6, 0, TAU); g.fill(); g.stroke();
      g.restore();
    }
  });
  // Sanki
  const [sx, sy] = rim(0.24, 40);
  g.save();
  g.translate(sx, sy);
  g.rotate(1.28);
  shade(0, 0, 32, 15);
  g.strokeStyle = '#8a5a34';
  g.lineWidth = 4;
  for (const d of [-1, 1]) { g.beginPath(); g.moveTo(-27, d * 12); g.lineTo(24, d * 12); g.quadraticCurveTo(35, d * 11, 34, d * 4); g.stroke(); }
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? '#d8404f' : '#ee5a63';
    g.strokeStyle = '#7d1230';
    g.lineWidth = 1.6;
    g.beginPath(); g.roundRect(-25, -11.5 + i * 6, 47, 5, 2); g.fill(); g.stroke();
  }
  g.strokeStyle = '#e9d9b8';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(34, -4); g.bezierCurveTo(56, -14, 50, 14, 66, 6); g.stroke();
  g.restore();
  // Bałwan
  const [bx, by] = rim(2.9, 42);
  shade(bx + 3, by + 4, 26, 24);
  for (const [r, dx, dy, c0, c1] of [[25, 0, 0, '#f4f8ff', '#a9bbe6'], [17, -3, -4, '#ffffff', '#bccbf0']]) {
    const ball = g.createRadialGradient(bx + dx - r * 0.4, by + dy - r * 0.4, 2, bx + dx, by + dy, r);
    ball.addColorStop(0, c0);
    ball.addColorStop(1, c1);
    g.fillStyle = ball;
    g.beginPath(); g.arc(bx + dx, by + dy, r, 0, TAU); g.fill();
  }
  g.fillStyle = '#f08a34';
  g.beginPath(); g.moveTo(bx + 7, by - 8); g.lineTo(bx + 29, by - 2); g.lineTo(bx + 8, by - 1); g.fill();
  g.fillStyle = '#2b2550';
  g.beginPath(); g.arc(bx - 6, by - 7, 12, 0, TAU); g.fill();
  g.fillStyle = '#453d78';
  g.beginPath(); g.arc(bx - 7, by - 9, 8, 0, TAU); g.fill();
}

function paintLamp(g, x, y) {
  g.fillStyle = 'rgba(26,34,84,.4)';
  g.beginPath();
  g.ellipse(x + 8, y + 11, 13, 9, 0.8, 0, TAU);
  g.fill();
  g.fillStyle = '#2a2340';
  g.strokeStyle = '#17132c';
  g.lineWidth = 2.5;
  g.beginPath();
  for (let i = 0; i < 6; i++) g.lineTo(x + Math.cos(i * TAU / 6 + 0.3) * 14, y + Math.sin(i * TAU / 6 + 0.3) * 14);
  g.closePath();
  g.fill();
  g.stroke();
  const lit = g.createRadialGradient(x, y, 0, x, y, 9);
  lit.addColorStop(0, '#fff6d6');
  lit.addColorStop(0.6, '#ffcf73');
  lit.addColorStop(1, '#f09a3a');
  g.fillStyle = lit;
  g.beginPath();
  g.arc(x, y, 8.5, 0, TAU);
  g.fill();
}
