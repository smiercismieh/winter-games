// Kuchnia w wigilijny wieczór. Ściany, piec, okno i podłoga malowane raz na rozmiar okna.
import { rounded, seeded } from '/core/fx.js';
import { FLOOR, TUB } from './sim.js';

const TAU = Math.PI * 2;
export const WALL = 214; // tu ściana schodzi do podłogi
export const WINDOW = { x: 236, y: 82, w: 176, h: 92 };
export const LAMPS = [];
export const TREE = { x: 1150, y: 236 };
export const POTS = [{ x: 566, y: 128 }, { x: 640, y: 122 }];
export const LANES = [372, 618];
export const FIRE = { x: 661, y: 186 };
/** Girlanda ze światełkami pod sufitem: miejsca żarówek. */
export const GARLAND = [];
const SWAGS = [[-300, -30], [-30, 214], [434, 486], [724, 906], [1030, 1086], [1214, 1390], [1390, 1660]];
for (const [a, b] of SWAGS) {
  const n = Math.max(2, Math.round((b - a) / 34));
  for (let i = 0; i <= n; i++) GARLAND.push([a + ((b - a) * i) / n, 66 + Math.sin((i / n) * Math.PI) * Math.min(26, (b - a) * 0.12)]);
}

/** Lampki na choince: miejsce i kolor. */
for (let i = 0; i < 17; i++) {
  const k = 0.14 + (i / 17) * 0.8;
  LAMPS.push({ x: TREE.x + Math.sin(i * 2.4) * k * 50, y: TREE.y - 170 + k * 150, c: ['#ffd257', '#ff6b7f', '#7fe6ff', '#b8f27a'][i % 4] });
}

export function paintKitchen(g, cam) {
  const { left, right, top, bottom } = cam;
  const wide = right - left;
  const rand = seeded(24);

  // Podłoga w kratę
  const tile = 68;
  for (let j = 0; j < Math.ceil((bottom - WALL) / tile) + 1; j++) {
    for (let i = Math.floor(left / tile) - 1; i < right / tile + 1; i++) {
      const dark = (i + j) & 1;
      const n = rand() * 8;
      const [x, y] = [i * tile, WALL + j * tile];
      g.fillStyle = dark ? `rgb(${176 + n},${116 + n},${94 + n})` : `rgb(${240 - n},${208 - n},${168 - n})`;
      g.fillRect(x, y, tile + 0.6, tile + 0.6);
      // Wypastowane kafle: jaśniejszy skos i żyłki
      const gloss = g.createLinearGradient(x, y, x + tile, y + tile);
      gloss.addColorStop(0, 'rgba(255,246,224,.24)');
      gloss.addColorStop(0.45, 'rgba(255,246,224,0)');
      gloss.addColorStop(1, 'rgba(70,16,30,.16)');
      g.fillStyle = gloss;
      g.fillRect(x, y, tile, tile);
      g.strokeStyle = dark ? 'rgba(96,34,26,.16)' : 'rgba(150,92,60,.16)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x + rand() * tile, y);
      g.quadraticCurveTo(x + rand() * tile, y + tile / 2, x + rand() * tile, y + tile);
      g.stroke();
    }
  }
  g.strokeStyle = 'rgba(120,62,40,.22)';
  g.lineWidth = 2;
  g.beginPath();
  for (let x = Math.floor(left / tile) * tile; x < right; x += tile) { g.moveTo(x, WALL); g.lineTo(x, bottom); }
  for (let y = WALL; y < bottom; y += tile) { g.moveTo(left, y); g.lineTo(right, y); }
  g.stroke();
  const light = g.createRadialGradient(TUB.x, TUB.y - 40, 60, TUB.x, TUB.y, 860);
  light.addColorStop(0, 'rgba(255,240,190,.4)');
  light.addColorStop(0.45, 'rgba(255,214,150,.05)');
  light.addColorStop(1, 'rgba(70,20,52,.55)');
  g.fillStyle = light;
  if (!cam.film) g.fillRect(left, WALL, wide, bottom - WALL);
  moonbeam(g);
  paintRug(g);
  paintWall(g, left, right, top, rand);
  paintSides(g, cam);
}

/** Księżyc rysuje na podłodze okno. */
function moonbeam(g) {
  const { x, w } = WINDOW;
  g.save();
  g.fillStyle = 'rgba(150,196,255,.24)';
  for (const [a, b] of [[0.06, 0.47], [0.53, 0.94]]) {
    for (const [c, d] of [[0, 0.46], [0.54, 1]]) {
      const at = (u, v) => [x + u * w * 1.25 + 40 + v * 110, WALL + 34 + v * 210];
      g.beginPath();
      g.moveTo(...at(a, c)); g.lineTo(...at(b, c)); g.lineTo(...at(b, d)); g.lineTo(...at(a, d));
      g.fill();
    }
  }
  g.restore();
}

function paintRug(g) {
  g.save();
  g.translate(TUB.x, TUB.y + 8);
  g.scale(1, 0.52);
  g.fillStyle = 'rgba(80,30,30,.25)';
  g.beginPath(); g.arc(4, 12, 218, 0, TAU); g.fill();
  for (const [r, color] of [[214, '#f6e7cb'], [204, '#b8283f'], [184, '#f6e7cb'], [176, '#2b6a5b'], [146, '#f6e7cb'], [138, '#b8283f']]) {
    g.fillStyle = color;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  }
  // Haftowane gwiazdki i ząbki
  g.fillStyle = '#ffd98a';
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    g.save();
    g.rotate(a);
    g.translate(194, 0);
    g.rotate(Math.PI / 4);
    g.fillRect(-5, -5, 10, 10);
    g.restore();
  }
  g.fillStyle = '#f6e7cb';
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU;
    g.beginPath();
    g.moveTo(Math.cos(a - 0.09) * 150, Math.sin(a - 0.09) * 150);
    g.lineTo(Math.cos(a) * 171, Math.sin(a) * 171);
    g.lineTo(Math.cos(a + 0.09) * 150, Math.sin(a + 0.09) * 150);
    g.fill();
  }
  g.restore();
}

function paintWall(g, left, right, top, rand) {
  const wall = g.createLinearGradient(0, top, 0, WALL);
  wall.addColorStop(0, '#5d2f52');
  wall.addColorStop(1, '#94506a');
  g.fillStyle = wall;
  g.fillRect(left, top, right - left, WALL - top);
  // Tapeta w drobne gałązki
  g.strokeStyle = 'rgba(255,214,190,.13)';
  g.lineWidth = 2.4;
  g.lineCap = 'round';
  for (let x = Math.floor(left / 46) * 46; x < right; x += 46) {
    for (let y = 150 - 46 * 8; y < 160; y += 46) {
      const ox = x + (Math.round(y / 46) & 1) * 23;
      g.beginPath();
      g.moveTo(ox, y + 9); g.lineTo(ox, y - 9);
      g.moveTo(ox, y + 2); g.lineTo(ox - 7, y - 4);
      g.moveTo(ox, y + 2); g.lineTo(ox + 7, y - 4);
      g.stroke();
    }
  }
  // Kafelki i listwa przy podłodze
  for (let x = Math.floor(left / 30) * 30; x < right; x += 30) {
    for (const y of [154, 180]) {
      const v = rand() * 10;
      g.fillStyle = `rgb(${244 - v},${236 - v},${222 - v})`;
      rounded(g, x + 1, y + 1, 28, 24, 3);
      g.fill();
      if (((x / 30) + (y === 154 ? 0 : 1)) % 3 === 0) {
        g.fillStyle = '#4c79b4';
        g.beginPath();
        for (let i = 0; i < 4; i++) g.ellipse(x + 15 + Math.cos(i * 1.571) * 4, y + 13 + Math.sin(i * 1.571) * 4, 3.4, 2, i * 1.571, 0, TAU);
        g.fill();
      }
    }
  }
  g.fillStyle = '#6d3a2c';
  g.fillRect(left, 204, right - left, 12);
  g.fillStyle = 'rgba(60,20,30,.32)';
  g.fillRect(left, 216, right - left, 12);

  // Jodłowa girlanda na żarówki
  g.lineCap = 'round';
  for (const [a, b] of SWAGS) {
    const n = Math.round((b - a) / 5);
    for (const [color, len] of [['#123f35', 13], ['#2c7a58', 9]]) {
      g.strokeStyle = color;
      g.lineWidth = 2.6;
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const [gx, gy] = [a + ((b - a) * i) / n, 60 + Math.sin((i / n) * Math.PI) * Math.min(26, (b - a) * 0.12)];
        const lean = (rand() - 0.5) * 10;
        g.moveTo(gx - lean, gy - len); g.lineTo(gx + lean, gy + len);
      }
      g.stroke();
    }
  }
  paintShelf(g, 40);
  paintWindow(g);
  paintStove(g, 604);
  paintClock(g, 806, 118);
  paintDresser(g, 906);
  paintTree(g);
  paintShelf(g, 1262);
}

function paintSides(g, { left, right, top, bottom }) {
  const [l, r, b] = [FLOOR.l - 16, FLOOR.r + 16, FLOOR.b + 14];
  // Boczne ściany i próg na dole, widziane od góry
  g.fillStyle = 'rgba(60,20,40,.28)';
  g.fillRect(l, WALL + 14, 12, b - WALL);
  g.fillRect(left, b - 9, right - left, 12);
  for (const [x, w] of [[left, l - left], [r, right - r]]) {
    if (w <= 0) continue;
    const c = g.createLinearGradient(x, 0, x + w, 0);
    c.addColorStop(0, '#4a2743');
    c.addColorStop(1, '#6f3c55');
    g.fillStyle = c;
    g.fillRect(x, WALL, w, bottom - WALL);
  }
  g.fillStyle = '#4a2743';
  g.fillRect(left, b, right - left, bottom - b);
  g.fillStyle = '#8a4b45';
  g.fillRect(l - 5, WALL, 7, b - WALL);
  g.fillRect(r - 2, WALL, 7, b - WALL);
  g.fillRect(l - 5, b, r - l + 10, 7);
  // Cztery przejścia, którymi wchodzi babcia
  for (const y of LANES) {
    for (const [x, d] of [[l, -1], [r, 1]]) {
      const end = d < 0 ? left : right;
      const [a, w] = d < 0 ? [end, x + 3 - end] : [x - 3, end - x + 3];
      const c = g.createLinearGradient(x, 0, x + d * 110, 0);
      c.addColorStop(0, '#f2c98d');
      c.addColorStop(1, '#c47f4e');
      g.fillStyle = c;
      g.fillRect(a, y - 62, w, 124);
      g.fillStyle = '#7a4032';
      g.fillRect(a, y - 72, w, 11);
      g.fillRect(a, y + 61, w, 11);
      g.fillStyle = '#a65a43';
      rounded(g, x - 8, y - 75, 16, 17, 4); g.fill();
      rounded(g, x - 8, y + 58, 16, 17, 4); g.fill();
    }
  }
}

function paintWindow(g) {
  const { x, y, w, h } = WINDOW;
  g.fillStyle = '#5b2f28';
  rounded(g, x - 11, y - 11, w + 22, h + 22, 8);
  g.fill();
  const sky = g.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#14245a');
  sky.addColorStop(1, '#4d6db0');
  g.fillStyle = sky;
  g.fillRect(x, y, w, h);
  g.fillStyle = '#fff2c4';
  g.beginPath(); g.arc(x + 136, y + 25, 10, 0, TAU); g.fill();
  g.fillStyle = '#e8eefb';
  g.beginPath(); g.moveTo(x, y + h); g.quadraticCurveTo(x + 50, y + 56, x + 104, y + 76); g.quadraticCurveTo(x + 140, y + 62, x + w, y + 78); g.lineTo(x + w, y + h); g.fill();
  g.fillStyle = '#ffd97a';
  g.fillRect(x + 46, y + 62, 7, 8);
  g.fillStyle = '#7a3f33';
  g.beginPath(); g.moveTo(x + 35, y + 60); g.lineTo(x + 50, y + 46); g.lineTo(x + 65, y + 60); g.fill();
}

/** Szprosy i firanki, malowane nad śniegiem za oknem. */
export function paintCurtains(g) {
  const { x, y, w, h } = WINDOW;
  g.strokeStyle = '#7d4637';
  g.lineWidth = 6;
  g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
  for (const d of [-1, 1]) {
    const cx = d < 0 ? x - 16 : x + w + 16;
    const c = g.createLinearGradient(cx, 0, cx - d * 56, 0);
    c.addColorStop(0, '#d3405a');
    c.addColorStop(0.5, '#b8283f');
    c.addColorStop(1, '#e8637a');
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(cx, y - 18);
    g.lineTo(cx - d * 76, y - 18);
    g.quadraticCurveTo(cx - d * 56, y + 42, cx - d * 18, y + 62);
    g.quadraticCurveTo(cx - d * 26, y + 90, cx - d * 28, y + h + 14);
    g.lineTo(cx, y + h + 14);
    g.fill();
  }
  g.fillStyle = '#ffd98a';
  rounded(g, x - 28, y - 24, w + 56, 8, 4);
  g.fill();
}

function paintStove(g, x) {
  g.fillStyle = 'rgba(50,16,30,.34)';
  g.fillRect(x - 110, 214, 232, 18);
  // Biały piec kaflowy z ogniem
  g.fillStyle = '#eadfd2';
  rounded(g, x - 112, 132, 224, 92, 8);
  g.fill();
  g.strokeStyle = '#c3ab97';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 1; i < 8; i++) { g.moveTo(x - 112 + i * 28, 140); g.lineTo(x - 112 + i * 28, 222); }
  for (const y of [160, 188]) { g.moveTo(x - 110, y); g.lineTo(x + 110, y); }
  g.stroke();
  g.fillStyle = '#4c3b46';
  rounded(g, x - 118, 124, 236, 13, 5);
  g.fill();
  g.fillStyle = '#3a2a33';
  rounded(g, x + 24, 160, 66, 48, 8);
  g.fill();
  const fire = g.createRadialGradient(x + 57, 200, 2, x + 57, 194, 34);
  fire.addColorStop(0, '#fff0a8');
  fire.addColorStop(0.45, '#ff9b3a');
  fire.addColorStop(1, '#7d2a1c');
  g.fillStyle = fire;
  rounded(g, x + 31, 167, 52, 34, 5);
  g.fill();
  g.strokeStyle = '#3a2a33';
  g.lineWidth = 4;
  g.beginPath(); for (const d of [44, 57, 70]) { g.moveTo(x + d, 167); g.lineTo(x + d, 201); } g.stroke();
  // Garnek barszczu i czajnik
  for (const [px, py, w, h, color, rim] of [[POTS[0].x, 126, 66, 36, '#2f6fae', '#8fc1ea'], [POTS[1].x, 126, 46, 30, '#b8283f', '#f08a98']]) {
    const c = g.createLinearGradient(px - w / 2, 0, px + w / 2, 0);
    c.addColorStop(0, rim);
    c.addColorStop(0.3, color);
    c.addColorStop(1, '#2a1c33');
    g.fillStyle = c;
    rounded(g, px - w / 2, py - h, w, h, 8);
    g.fill();
    g.fillStyle = rim;
    rounded(g, px - w / 2 - 6, py - h - 4, w + 12, 8, 4);
    g.fill();
  }
}

function paintClock(g, x, y) {
  g.fillStyle = '#6d3a2c';
  g.beginPath(); g.arc(x, y, 27, 0, TAU); g.fill();
  g.fillStyle = '#fff6e2';
  g.beginPath(); g.arc(x, y, 21, 0, TAU); g.fill();
  g.strokeStyle = '#3d2430';
  g.lineCap = 'round';
  g.lineWidth = 3;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x - 10, y + 6); g.moveTo(x, y); g.lineTo(x + 2, y - 15); g.stroke();
}

function paintDresser(g, x) {
  g.fillStyle = 'rgba(50,16,30,.34)';
  g.fillRect(x - 58, 216, 180, 16);
  g.fillStyle = '#8f5236';
  rounded(g, x - 62, 92, 176, 134, 8);
  g.fill();
  g.fillStyle = '#5b2f28';
  g.fillRect(x - 54, 100, 160, 62);
  g.fillStyle = '#a9653f';
  g.fillRect(x - 54, 128, 160, 7);
  for (const [px, py, r, c] of [[-34, 114, 12, '#f6ead6'], [-4, 114, 12, '#bfe0f2'], [26, 114, 12, '#f6ead6'], [58, 114, 12, '#ffc9cf'], [88, 114, 12, '#f6ead6']]) {
    g.fillStyle = c;
    g.beginPath(); g.arc(x + px, py, r, 0, TAU); g.fill();
    g.strokeStyle = '#c76a4d';
    g.lineWidth = 2;
    g.beginPath(); g.arc(x + px, py, r * 0.62, 0, TAU); g.stroke();
  }
  for (const [px, c] of [[-40, '#c43a4b'], [-14, '#e0912e'], [12, '#6c9a3d'], [38, '#7a4fa8'], [64, '#c43a4b'], [90, '#e0912e']]) {
    g.fillStyle = c;
    rounded(g, x + px - 9, 141, 18, 21, 4); g.fill();
    g.fillStyle = '#fff3dc';
    rounded(g, x + px - 10, 137, 20, 6, 3); g.fill();
  }
  for (const d of [-54, 28]) {
    g.fillStyle = '#a9653f';
    rounded(g, x + d, 170, 78, 48, 5); g.fill();
    g.strokeStyle = '#6d3a2c';
    g.lineWidth = 2.5;
    rounded(g, x + d + 7, 177, 64, 34, 4); g.stroke();
    g.fillStyle = '#ffd98a';
    g.beginPath(); g.arc(x + d + (d < 0 ? 66 : 12), 194, 3.6, 0, TAU); g.fill();
  }
}

function paintShelf(g, x) {
  g.fillStyle = '#6d3a2c';
  rounded(g, x - 52, 132, 104, 9, 3); g.fill();
  for (const [d, h, c] of [[-38, 26, '#d9a24a'], [-14, 20, '#b8283f'], [10, 30, '#4c79b4'], [36, 22, '#6c9a3d']]) {
    g.fillStyle = c;
    rounded(g, x + d - 9, 132 - h, 18, h, 5); g.fill();
    g.fillStyle = 'rgba(255,255,255,.3)';
    rounded(g, x + d - 6, 135 - h, 4, h - 8, 2); g.fill();
  }
  // Suszone grzyby na sznurku
  g.strokeStyle = '#d8b48c';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(x - 46, 142); g.quadraticCurveTo(x, 172, x + 46, 142); g.stroke();
  for (let i = 0; i < 6; i++) {
    const k = (i + 0.7) / 6.4;
    const [mx, my] = [x - 46 + k * 92, 142 + Math.sin(k * Math.PI) * 15];
    g.fillStyle = '#7a4a2e';
    g.beginPath(); g.ellipse(mx, my + 4, 6, 4.4, 0, 0, TAU); g.fill();
    g.fillStyle = '#d9b48f';
    g.fillRect(mx - 1.8, my + 6, 3.6, 6);
  }
}

function paintTree(g) {
  const { x, y } = TREE;
  g.fillStyle = 'rgba(50,16,30,.34)';
  g.beginPath(); g.ellipse(x + 6, y - 2, 62, 11, 0, 0, TAU); g.fill();
  g.fillStyle = '#b8283f';
  rounded(g, x - 17, y - 26, 34, 25, 5); g.fill();
  g.fillStyle = '#5b2f28';
  g.fillRect(x - 5, y - 38, 10, 14);
  [[60, -28, -92], [47, -72, -134], [32, -114, -176]].forEach(([w, y0, y1]) => {
    const c = g.createLinearGradient(x - w, 0, x + w, 0);
    c.addColorStop(0, '#3f8d5e');
    c.addColorStop(0.6, '#1f6349');
    c.addColorStop(1, '#154a3b');
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x, y + y1);
    g.quadraticCurveTo(x + w * 0.45, y + y0 - 20, x + w, y + y0);
    g.quadraticCurveTo(x + w * 0.5, y + y0 + 10, x, y + y0 + 8);
    g.quadraticCurveTo(x - w * 0.5, y + y0 + 10, x - w, y + y0);
    g.quadraticCurveTo(x - w * 0.45, y + y0 - 20, x, y + y1);
    g.fill();
  });
  g.fillStyle = '#ffe07a';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 6 : 14;
    g.lineTo(x + Math.cos(a) * r, y - 178 + Math.sin(a) * r);
  }
  g.fill();
}

/** Tylna i przednia część wanny osobno, żeby kot mógł schować się za nią. */
export function paintTub(g) {
  const { rx, ry } = TUB;
  g.fillStyle = 'rgba(70,24,30,.34)';
  g.beginPath(); g.ellipse(8, ry * 0.62, rx + 10, ry * 0.8, 0, 0, TAU); g.fill();
  // Mosiężne nóżki
  g.fillStyle = '#c98f3a';
  for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * rx * 0.62, ry * 0.86, 13, 9, d * 0.4, 0, TAU); g.fill(); }
  const side = g.createLinearGradient(-rx, 0, rx, 0);
  side.addColorStop(0, '#ffffff');
  side.addColorStop(0.55, '#e4e6f2');
  side.addColorStop(1, '#aeb3d0');
  g.fillStyle = side;
  g.strokeStyle = '#5a5674';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-rx, -34);
  g.bezierCurveTo(-rx + 2, ry * 0.72, -rx * 0.62, ry * 0.84, 0, ry * 0.84);
  g.bezierCurveTo(rx * 0.62, ry * 0.84, rx - 2, ry * 0.72, rx, -34);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(0, -34, rx + 5, ry * 0.62, 0, 0, TAU); g.fill(); g.stroke();
  const water = g.createRadialGradient(-20, -40, 6, 0, -32, rx);
  water.addColorStop(0, '#c9f1ff');
  water.addColorStop(1, '#4fa3d6');
  g.fillStyle = water;
  g.beginPath(); g.ellipse(0, -31, rx - 9, ry * 0.46, 0, 0, TAU); g.fill();
}

