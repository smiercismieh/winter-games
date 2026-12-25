// Warsztat z zabawkami na nocnej zmianie. Ściana, podłoga i dywan malowane raz na rozmiar okna.
import { rounded, seeded } from '/core/fx.js';
import { drawElf } from './elf.js';
import { DOOR, FLOOR } from './sim.js';

const TAU = Math.PI * 2;
export const WALL = 278; // tu ściana schodzi do podłogi
export const CLOCK = { x: 838, y: 176, r: 34 };
export const PANE = { x: 150, y: 92, w: 262, h: 122 };
export const LAMPS = [[262, 500], [680, 470], [1098, 500]];
export const RUG = { l: FLOOR.l - 52, r: FLOOR.r + 52, t: FLOOR.t - 16, b: FLOOR.b + 22 };
export const RAILS = 787;
const GIFTS = [['#c9415a', '#ffe3a1'], ['#3a78a8', '#ffffff'], ['#e0a030', '#b8283f'], ['#6a55a8', '#ffe3a1'], ['#3f8f6b', '#ffffff'], ['#f0e2cc', '#c9415a']];

/** Światełka na belce pod sufitem. */
export const BULBS = [];
for (let i = 0; i < 46; i++) BULBS.push({ x: -260 + i * 42, y: 62 + Math.sin((((i * 42) % 252) / 252) * Math.PI) * 17, c: ['#ffd257', '#ff7f8f', '#8fe3ff', '#c3f08a'][i % 4], s: (i * 1.7) % TAU });

export function paintWorkshop(g, cam) {
  const rand = seeded(12);
  paintFloor(g, cam, rand);
  paintRug(g);
  paintWall(g, cam, rand);
  paintPane(g);
  paintBench(g, 118, 440);
  paintPortrait(g, 512, 172);
  paintDoorway(g);
  paintClock(g);
  paintShelves(g, 914, 1262);
  paintRails(g, cam);
  // Prezenty po bokach pokazują, gdzie kończy się miejsce do chodzenia
  for (let row = 0; row < 7; row++) {
    for (let col = 0; col < 17; col++) {
      const y = 330 + row * 66 + rand() * 10;
      for (const side of [-1, 1]) {
        const x = side < 0 ? 26 - col * 62 - rand() * 12 : 1334 + col * 62 + rand() * 12;
        if (x < cam.left - 60 || x > cam.right + 60) continue;
        paintGift(g, x, y, 46 + rand() * 16, 34 + rand() * 24 + Math.min(4, col) * 7, GIFTS[Math.floor(rand() * GIFTS.length)]);
      }
    }
  }
  if (!cam.film) {
    const shade = g.createRadialGradient(680, 480, 200, 680, 480, 1000);
    shade.addColorStop(0, 'rgba(255,220,150,.12)');
    shade.addColorStop(1, 'rgba(24,10,44,.6)');
    g.fillStyle = shade;
    g.fillRect(cam.left, cam.top, cam.right - cam.left, cam.bottom - cam.top);
  }
}

function paintFloor(g, { left, right, bottom }, rand) {
  let y = WALL;
  let h = 24;
  for (let row = 0; y < bottom; row++) {
    let x = left - rand() * 200;
    while (x < right) {
      const w = 180 + rand() * 190;
      const v = rand() * 22;
      const c = g.createLinearGradient(0, y, 0, y + h);
      c.addColorStop(0, `rgb(${206 - v},${142 - v},${86 - v * 0.8})`);
      c.addColorStop(1, `rgb(${180 - v},${116 - v},${68 - v * 0.8})`);
      g.fillStyle = c;
      g.fillRect(x, y, w - 2, h - 1.6);
      g.strokeStyle = 'rgba(96,48,26,.22)';
      g.lineWidth = 1.4;
      for (let k = 0; k < 2; k++) { const at = y + h * (0.3 + k * 0.36); g.beginPath(); g.moveTo(x + 8, at); g.bezierCurveTo(x + w * 0.3, at + 4 - rand() * 8, x + w * 0.6, at + 4 - rand() * 8, x + w - 10, at); g.stroke(); }
      g.fillStyle = 'rgba(70,32,20,.5)';
      for (const d of [6, w - 9]) { g.beginPath(); g.arc(x + d, y + h / 2, 1.6, 0, TAU); g.fill(); }
      x += w;
    }
    y += h;
    h = Math.min(52, h * 1.12);
  }
}

function paintRug(g) {
  const { l, r, t, b } = RUG;
  g.fillStyle = 'rgba(50,20,24,.35)';
  rounded(g, l - 4, t + 6, r - l + 12, b - t + 4, 20); g.fill();
  // Frędzle
  g.strokeStyle = '#f0d9a8';
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  for (let y = t + 12; y < b - 6; y += 9) { g.moveTo(l, y); g.lineTo(l - 12, y + 3); g.moveTo(r, y); g.lineTo(r + 12, y + 3); }
  g.stroke();
  for (const [d, c] of [[0, '#f0d9a8'], [6, '#3b2350'], [30, '#e0b45c'], [34, '#4b2c5e']]) {
    g.fillStyle = c;
    rounded(g, l + d, t + d * 0.8, r - l - d * 2, b - t - d * 1.6, Math.max(4, 16 - d * 0.3)); g.fill();
  }
  // Szlak z choinek i gwiazdek w obwódce
  g.fillStyle = '#e7c27a';
  const [n, m] = [38, 14];
  for (let i = 0; i < n; i++) for (const y of [t + 15.5, b - 14.5]) motif(g, l + 40 + ((r - l - 80) * i) / (n - 1), y, i % 2);
  for (let i = 1; i < m; i++) for (const x of [l + 18, r - 18]) motif(g, x, t + 16 + ((b - t - 32) * i) / m, i % 2);
  // Wielka śnieżynka na środku, prawie ton w ton
  g.save();
  g.translate(680, 528);
  g.scale(1, 0.62);
  g.strokeStyle = 'rgba(226,190,255,.14)';
  g.lineWidth = 13;
  for (let k = 0; k < 6; k++) {
    g.rotate(Math.PI / 3);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -250);
    for (const [at, len] of [[90, 48], [150, 62], [208, 40]]) { g.moveTo(-len, -at - len * 0.6); g.lineTo(0, -at); g.lineTo(len, -at - len * 0.6); }
    g.stroke();
  }
  g.lineWidth = 9;
  g.beginPath(); g.arc(0, 0, 288, 0, TAU); g.stroke();
  g.restore();
  g.fillStyle = 'rgba(226,190,255,.13)';
  const rand = seeded(5);
  for (let i = 0; i < 46; i++) {
    const x = l + 80 + rand() * (r - l - 160);
    const y = t + 60 + rand() * (b - t - 120);
    if (Math.hypot(x - 680, (y - 528) / 0.62) > 330) star(g, x, y, 8 + rand() * 6);
  }
}

function motif(g, x, y, tree) {
  if (!tree) { star(g, x, y, 7); return; }
  g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 6.5, y + 6); g.lineTo(x - 6.5, y + 6); g.fill();
}

export function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  g.fill();
}

function paintWall(g, { left, right, top }, rand) {
  for (let x = Math.floor(left / 46) * 46; x < right; x += 46) {
    const v = rand() * 10;
    const c = g.createLinearGradient(0, top, 0, WALL);
    c.addColorStop(0, `rgb(${32 + v},${62 + v},${76 + v})`);
    c.addColorStop(1, `rgb(${62 + v},${112 + v},${116 + v})`);
    g.fillStyle = c;
    g.fillRect(x, top, 44.4, WALL - top);
    g.fillStyle = 'rgba(14,26,44,.55)';
    g.fillRect(x + 44.4, top, 1.8, WALL - top);
    g.fillStyle = 'rgba(200,240,230,.07)';
    g.fillRect(x + 2, top, 3, WALL - top);
  }
  // Belka, listwa i cień pod ścianą
  const beam = g.createLinearGradient(0, 30, 0, 60);
  beam.addColorStop(0, '#8a5534'); beam.addColorStop(1, '#53301f');
  g.fillStyle = '#2c1a1c'; g.fillRect(left, top, right - left, Math.max(0, 26 - top));
  g.fillStyle = beam; g.fillRect(left, 26, right - left, 32);
  g.fillStyle = 'rgba(16,12,34,.3)'; g.fillRect(left, 58, right - left, 12);
  g.fillStyle = '#7a4a2e'; g.fillRect(left, WALL - 13, right - left, 13);
  g.fillStyle = '#a56a42'; g.fillRect(left, WALL - 13, right - left, 3.5);
  const shade = g.createLinearGradient(0, WALL, 0, WALL + 30);
  shade.addColorStop(0, 'rgba(40,14,30,.45)'); shade.addColorStop(1, 'rgba(40,14,30,0)');
  g.fillStyle = shade; g.fillRect(left, WALL, right - left, 30);
}

function paintPane(g) {
  const { x, y, w, h } = PANE;
  g.fillStyle = '#6b3f28'; rounded(g, x - 13, y - 13, w + 26, h + 26, 9); g.fill();
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#142356'); sky.addColorStop(1, '#4d74b8');
  g.fillStyle = sky; g.fillRect(x, y, w, h);
  g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(x + 196, y + 34, 15, 0, TAU); g.fill();
  g.fillStyle = '#ffffff';
  for (const [a, b] of [[24, 18], [60, 38], [92, 14], [130, 30], [156, 12], [232, 52], [244, 16]]) { g.beginPath(); g.arc(x + a, y + b, 1.3, 0, TAU); g.fill(); }
  g.fillStyle = '#7f9bd0'; g.beginPath(); g.moveTo(x, y + 88); g.lineTo(x + 52, y + 46); g.lineTo(x + 96, y + 82); g.lineTo(x + 150, y + 40); g.lineTo(x + 214, y + 86); g.lineTo(x + w, y + 62); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
  g.fillStyle = '#dfeaff'; g.beginPath(); g.moveTo(x, y + 100); g.quadraticCurveTo(x + 90, y + 78, x + 170, y + 98); g.quadraticCurveTo(x + 220, y + 106, x + w, y + 92); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
  g.fillStyle = '#23466a';
  for (const [a, s] of [[30, 20], [54, 27], [226, 26], [246, 18]]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + a, y + 104 - s * 1.7 + k * s * 0.42); g.lineTo(x + a + s * (0.3 + k * 0.14), y + 104 - s * 0.9 + k * s * 0.42); g.lineTo(x + a - s * (0.3 + k * 0.14), y + 104 - s * 0.9 + k * s * 0.42); g.fill(); }
  g.restore();
}

/** Szprosy i śnieg na parapecie, malowane po płatkach za szybą. */
export function paintBars(g) {
  const { x, y, w, h } = PANE;
  g.fillStyle = '#8a5534';
  for (const k of [1 / 3, 2 / 3]) g.fillRect(x + w * k - 4, y, 8, h);
  g.fillRect(x, y + h * 0.48, w, 7);
  g.fillStyle = '#f2f7ff';
  for (const k of [0, 1, 2]) { g.beginPath(); g.ellipse(x + w * (k / 3 + 1 / 6), y + h, w * 0.15, 8, 0, Math.PI, TAU); g.fill(); g.beginPath(); g.ellipse(x + w * (k / 3 + 0.13), y + h * 0.48, w * 0.1, 5, 0, Math.PI, TAU); g.fill(); }
}

/** Stół z zabawkami, których nikt jeszcze nie skończył. */
function paintBench(g, l, r) {
  const y = 246;
  g.fillStyle = 'rgba(30,12,30,.4)'; g.fillRect(l + 6, WALL - 2, r - l - 8, 16);
  g.fillStyle = '#5b3423';
  for (const x of [l + 14, r - 30]) g.fillRect(x, y, 16, 44);
  g.fillStyle = '#7f4d30'; g.fillRect(l + 24, y + 22, r - l - 48, 9);
  g.fillStyle = '#c08550'; rounded(g, l, y - 8, r - l, 15, 4); g.fill();
  g.fillStyle = '#8a5534'; g.fillRect(l + 3, y + 3, r - l - 6, 6);
  // Konik na biegunach
  g.save(); g.translate(l + 48, y - 10);
  g.strokeStyle = '#c9415a'; g.lineWidth = 5; g.beginPath(); g.arc(0, -20, 26, 0.24 * Math.PI, 0.76 * Math.PI); g.stroke();
  g.fillStyle = '#f0e2cc'; rounded(g, -17, -28, 32, 14, 7); g.fill(); g.fillRect(-14, -18, 5, 15); g.fillRect(7, -18, 5, 15);
  g.beginPath(); g.moveTo(8, -26); g.lineTo(16, -44); g.lineTo(29, -37); g.lineTo(27, -31); g.lineTo(18, -31); g.lineTo(15, -20); g.fill();
  g.fillStyle = '#b5542a'; g.beginPath(); g.moveTo(8, -26); g.lineTo(13, -46); g.lineTo(17, -44); g.lineTo(11, -22); g.fill(); g.restore();
  // Słoiki z farbą, pędzle, klocki, bączek, młotek
  for (const [dx, c] of [[98, '#ee7a8a'], [120, '#ffd257'], [142, '#7fc4e8']]) { g.fillStyle = '#e9f2f4'; rounded(g, l + dx - 9, y - 28, 18, 20, 3); g.fill(); g.fillStyle = c; g.fillRect(l + dx - 9, y - 20, 18, 12); g.fillStyle = '#8a5534'; g.fillRect(l + dx + 1, y - 42, 3, 20); g.fillStyle = c; g.fillRect(l + dx, y - 47, 5, 7); }
  for (const [dx, dy, c, ch] of [[178, 0, '#c9415a', 'A'], [201, 0, '#3a78a8', 'B'], [190, -21, '#e0a030', 'C']]) { g.fillStyle = c; rounded(g, l + dx - 10, y - 28 + dy, 20, 20, 3); g.fill(); g.fillStyle = '#fff8e6'; g.font = '800 15px Grandstander, sans-serif'; g.textAlign = 'center'; g.fillText(ch, l + dx, y - 12.5 + dy); }
  g.fillStyle = '#6a55a8'; g.beginPath(); g.moveTo(l + 236, y - 28); g.lineTo(l + 268, y - 28); g.lineTo(l + 252, y - 8); g.fill(); g.fillStyle = '#ffd257'; g.fillRect(l + 236, y - 31, 32, 5); g.fillRect(l + 250, y - 42, 4, 12);
  g.save(); g.translate(l + 296, y - 11); g.rotate(-0.1); g.fillStyle = '#d9a86a'; g.fillRect(-16, -3, 34, 5); g.fillStyle = '#8c93a8'; rounded(g, 12, -9, 11, 18, 2); g.fill(); g.restore();
}

/** Elf miesiąca. */
function paintPortrait(g, x, y) {
  g.fillStyle = '#e0b45c'; rounded(g, x - 38, y - 50, 76, 86, 6); g.fill();
  g.fillStyle = '#22405a'; g.fillRect(x - 30, y - 42, 60, 70);
  g.save();
  g.beginPath(); g.rect(x - 30, y - 42, 60, 70); g.clip();
  g.translate(x + 1, y + 62); g.scale(0.9, 0.9);
  drawElf(g, { mood: 0 });
  g.restore();
  g.fillStyle = '#7a4a2e'; rounded(g, x - 47, y + 42, 94, 20, 5); g.fill();
  g.fillStyle = '#ffe9b8'; g.font = '700 12.5px Grandstander, sans-serif'; g.textAlign = 'center'; g.fillText('Elf miesiąca', x, y + 56.5);
}

const arch = (g, x, w, h) => { g.beginPath(); g.moveTo(x - w, DOOR.y + 4); g.lineTo(x - w, DOOR.y - h + w * 0.7); g.quadraticCurveTo(x - w, DOOR.y - h, x, DOOR.y - h); g.quadraticCurveTo(x + w, DOOR.y - h, x + w, DOOR.y - h + w * 0.7); g.lineTo(x + w, DOOR.y + 4); g.closePath(); };

function paintDoorway(g) {
  arch(g, DOOR.x, 70, 164); g.fillStyle = '#6b3f28'; g.fill();
  arch(g, DOOR.x, 64, 158); g.fillStyle = '#a56a42'; g.fill();
  arch(g, DOOR.x, 54, 148); g.fillStyle = '#16244f'; g.fill();
  g.save();
  arch(g, DOOR.x, 54, 148); g.clip();
  const night = g.createLinearGradient(0, DOOR.y - 148, 0, DOOR.y);
  night.addColorStop(0, '#1a2c66'); night.addColorStop(0.7, '#6f95d6'); night.addColorStop(1, '#eaf2ff');
  g.fillStyle = night; g.fillRect(DOOR.x - 60, DOOR.y - 150, 120, 156);
  g.fillStyle = '#ffe9a8'; g.fillRect(DOOR.x + 14, DOOR.y - 62, 9, 11);
  g.fillStyle = '#e6eeff'; g.beginPath(); g.moveTo(DOOR.x + 2, DOOR.y - 66); g.lineTo(DOOR.x + 18, DOOR.y - 88); g.lineTo(DOOR.x + 36, DOOR.y - 66); g.fill();
  g.restore();
}

/** Skrzydła drzwi: open 0-1. */
export function drawDoors(g, open) {
  g.save();
  arch(g, DOOR.x, 54, 148); g.clip();
  for (const side of [-1, 1]) {
    const w = 54 * (1 - open * 0.8);
    const x = side < 0 ? DOOR.x - 54 : DOOR.x + 54 - w;
    g.fillStyle = side < 0 ? '#9c3f3a' : '#8d3535'; g.fillRect(x, DOOR.y - 150, w, 156);
    g.fillStyle = 'rgba(40,10,24,.35)';
    for (const k of [0.33, 0.66]) g.fillRect(x + w * k, DOOR.y - 150, 2, 156);
    g.fillStyle = '#d9a24a';
    for (const y of [-112, -34]) g.fillRect(side < 0 ? x : x + w * 0.35, DOOR.y + y, w * 0.65, 6);
    g.beginPath(); g.arc(side < 0 ? x + w - 8 : x + 8, DOOR.y - 66, 4.5, 0, TAU); g.fill();
  }
  // Wianek zostaje na zamkniętych drzwiach
  if (open < 0.05) {
    g.strokeStyle = '#2f7238'; g.lineWidth = 11; g.beginPath(); g.arc(DOOR.x, DOOR.y - 98, 17, 0, TAU); g.stroke();
    g.fillStyle = '#ff7f8f'; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(DOOR.x + Math.cos(k * 0.9) * 17, DOOR.y - 98 + Math.sin(k * 0.9) * 17, 2.6, 0, TAU); g.fill(); }
  }
  g.restore();
}

function paintClock(g) {
  const { x, y, r } = CLOCK;
  g.fillStyle = 'rgba(14,20,40,.4)'; g.beginPath(); g.arc(x + 4, y + 6, r + 5, 0, TAU); g.fill();
  g.fillStyle = '#d9a24a'; g.beginPath(); g.arc(x, y, r + 5, 0, TAU); g.fill();
  g.fillStyle = '#fff6df'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.strokeStyle = '#4a2f3a'; g.lineWidth = 3; g.lineCap = 'round';
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; g.beginPath(); g.moveTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4)); g.lineTo(x + Math.cos(a) * (r - (k % 3 ? 7 : 11)), y + Math.sin(a) * (r - (k % 3 ? 7 : 11))); g.stroke(); }
}

/** Ile zmiany już minęło: wycinek tarczy i wskazówka. */
export function drawClock(g, k) {
  const { x, y, r } = CLOCK;
  const a = -Math.PI / 2 + Math.min(1, k) * TAU;
  g.fillStyle = k > 0.8 ? 'rgba(214,60,80,.45)' : 'rgba(76,159,74,.4)';
  g.beginPath(); g.moveTo(x, y); g.arc(x, y, r - 1, -Math.PI / 2, a); g.fill();
  g.strokeStyle = '#4a2f3a'; g.lineWidth = 4.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9)); g.stroke();
  g.fillStyle = '#4a2f3a'; g.beginPath(); g.arc(x, y, 4.4, 0, TAU); g.fill();
}

function paintShelves(g, l, r) {
  g.fillStyle = 'rgba(14,20,40,.4)'; g.fillRect(l + 8, 98, r - l + 4, WALL - 92);
  g.fillStyle = '#5b3423'; rounded(g, l, 92, r - l, WALL - 86, 6); g.fill();
  g.fillStyle = '#3c2220'; g.fillRect(l + 9, 101, r - l - 18, WALL - 112);
  for (const y of [156, 215, 272]) { g.fillStyle = '#a56a42'; g.fillRect(l + 5, y, r - l - 10, 9); g.fillStyle = 'rgba(20,8,20,.4)'; g.fillRect(l + 9, y + 9, r - l - 18, 6); }
  const at = (x, y, paint) => { g.save(); g.translate(l + x, y); paint(); g.restore(); };
  const ball = (x, y, s, a, b) => at(x, y - s, () => { g.fillStyle = a; g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(0, 0, s, -0.35, 0.35); g.arc(0, 0, s, Math.PI - 0.35, Math.PI + 0.35); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(-s * 0.35, -s * 0.4, s * 0.25, 0, TAU); g.fill(); });
  const bear = (x, y, c, k = 1) => at(x, y, () => { g.scale(k, k); g.fillStyle = c; for (const [a, b, q] of [[0, -14, 13], [0, -34, 11], [-8, -43, 4.5], [8, -43, 4.5], [-13, -19, 5], [13, -19, 5], [-8, -4, 5.5], [8, -4, 5.5]]) { g.beginPath(); g.arc(a, b, q, 0, TAU); g.fill(); } g.fillStyle = '#ffe2b8'; g.beginPath(); g.ellipse(0, -31, 5, 4, 0, 0, TAU); g.fill(); g.fillStyle = '#2a1a33'; for (const a of [-4, 4]) { g.beginPath(); g.arc(a, -37, 1.6, 0, TAU); g.fill(); } g.beginPath(); g.arc(0, -32.5, 1.8, 0, TAU); g.fill(); g.fillStyle = '#c9415a'; g.beginPath(); g.moveTo(0, -23); g.lineTo(-8, -27); g.lineTo(-8, -19); g.closePath(); g.moveTo(0, -23); g.lineTo(8, -27); g.lineTo(8, -19); g.fill(); });
  const soldier = (x, y) => at(x, y, () => { g.fillStyle = '#22405a'; g.fillRect(-7, -14, 14, 14); g.fillStyle = '#c9415a'; g.fillRect(-8, -31, 16, 18); g.fillStyle = '#ffd257'; g.fillRect(-8, -18, 16, 3); g.fillStyle = '#ffd3ae'; g.fillRect(-6, -41, 12, 11); g.fillStyle = '#2a1a33'; rounded(g, -8, -54, 16, 15, 4); g.fill(); g.fillRect(-4, -37, 2, 3); g.fillRect(2, -37, 2, 3); });
  const robot = (x, y) => at(x, y, () => { g.fillStyle = '#9fb3c4'; rounded(g, -13, -28, 26, 24, 4); g.fill(); rounded(g, -10, -46, 20, 16, 4); g.fill(); g.fillStyle = '#ffd257'; g.fillRect(-6, -41, 4, 5); g.fillRect(2, -41, 4, 5); g.fillStyle = '#c9415a'; g.fillRect(-7, -21, 14, 6); g.fillStyle = '#5f7488'; g.fillRect(-10, -4, 7, 4); g.fillRect(3, -4, 7, 4); });
  const wagon = (x, y, c) => at(x, y, () => { g.fillStyle = c; rounded(g, -21, -26, 42, 18, 4); g.fill(); g.fillStyle = '#2a1a33'; for (const a of [-12, 12]) { g.beginPath(); g.arc(a, -5.5, 5.5, 0, TAU); g.fill(); } });
  soldier(30, 156); soldier(54, 156); soldier(78, 156); ball(118, 156, 17, '#3a78a8', '#ffe3a1'); robot(166, 156); bear(214, 156, '#c98a52', 0.95); ball(258, 156, 14, '#c9415a', '#ffffff'); robot(304, 156);
  bear(38, 215, '#e8c08a', 1); bear(76, 215, '#a86a3e', 0.85); wagon(128, 215, '#c9415a'); wagon(174, 215, '#e0a030'); wagon(220, 215, '#3f8f6b'); soldier(262, 215); ball(302, 215, 18, '#6a55a8', '#ffd257');
  g.save(); g.beginPath(); g.rect(l + 9, 224, r - l - 18, 48); g.clip();
  [[36, 44, 30], [84, 36, 38], [130, 48, 28], [180, 38, 40], [230, 50, 32], [284, 44, 38]].forEach(([x, w, h], i) => paintGift(g, l + x, 272, w, h, GIFTS[i], false));
  g.restore();
}

export function paintGift(g, x, y, w, h, [paper, band], shadow = true) {
  if (shadow) { g.fillStyle = 'rgba(40,14,30,.35)'; g.beginPath(); g.ellipse(x + 5, y, w * 0.62, 9, 0, 0, TAU); g.fill(); }
  g.fillStyle = paper; rounded(g, x - w / 2, y - h, w, h, 3); g.fill();
  g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x - w / 2, y - h, w, Math.min(9, h * 0.25));
  g.fillStyle = 'rgba(24,8,40,.2)'; g.fillRect(x + w * 0.24, y - h, w * 0.26, h);
  g.fillStyle = band; g.fillRect(x - 4, y - h, 8, h);
  g.beginPath(); g.ellipse(x - 7, y - h - 4, 8, 5, 0.5, 0, TAU); g.ellipse(x + 7, y - h - 4, 8, 5, -0.5, 0, TAU); g.fill();
}

function paintRails(g, { left, right }) {
  g.fillStyle = '#7a4a2e';
  for (let x = Math.floor(left / 26) * 26; x < right; x += 26) { rounded(g, x, RAILS - 2, 12, 9, 2); g.fill(); }
  g.fillStyle = '#b9c0d2';
  g.fillRect(left, RAILS - 3, right - left, 3); g.fillRect(left, RAILS + 4, right - left, 2.4);
}

/** Kolejka, która krąży po brzegu podłogi. */
export function drawTrain(g, x, time) {
  const cars = [['#c9415a', 1], ['#e0a030', 0], ['#3f8f6b', 0], ['#3a78a8', 0]];
  cars.forEach(([c, engine], i) => {
    const cx = x - i * 58;
    const y = RAILS - 1 + Math.sin(time * 18 + i) * 0.5;
    g.fillStyle = '#2a1a33';
    if (i) g.fillRect(cx + 22, y - 9, 16, 3);
    g.fillStyle = c; rounded(g, cx - 24, y - 24, 48, 18, 4); g.fill();
    if (engine) {
      g.fillStyle = '#a83248'; g.fillRect(cx - 24, y - 38, 20, 16); g.fillStyle = '#ffe9a8'; g.fillRect(cx - 19, y - 34, 10, 8);
      g.fillStyle = '#2a1a33'; g.fillRect(cx + 10, y - 34, 7, 11); g.fillStyle = '#ffd257'; g.beginPath(); g.arc(cx + 24, y - 15, 4, 0, TAU); g.fill();
    } else {
      g.fillStyle = ['#ffe3a1', '#ff9aa8', '#c3f08a'][i - 1]; g.beginPath(); g.arc(cx - 9, y - 26, 8, 0, TAU); g.arc(cx + 9, y - 26, 7, 0, TAU); g.fill();
      g.fillStyle = c; g.fillRect(cx - 24, y - 24, 48, 12);
    }
    g.fillStyle = '#2a1a33'; for (const d of [-13, 13]) { g.beginPath(); g.arc(cx + d, y - 4, 5.5, 0, TAU); g.fill(); }
    g.fillStyle = '#d9a24a'; for (const d of [-13, 13]) { g.beginPath(); g.arc(cx + d, y - 4, 2.2, 0, TAU); g.fill(); }
  });
}
