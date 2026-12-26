// Postacie Siatkoglutów: ciało z galaretki, mina i strój. Ten sam kod rysuje grę i karty rywali w menu.
import { glowSprite } from '/core/fx.js';
import { CAROLER_COSTUMES, CAROLER_SKINS } from './carolers.js';
import { MASTER_COSTUMES, MASTER_SKINS } from './costumes.js';
import { BLOB, GROUND } from './sim.js';

const TAU = Math.PI * 2;

export const PLAYERS = [
  { light: '#ff9aa8', base: '#ee4a63', dark: '#a81f3d', line: '#7d1230', hat: '#1f8a5b', hatDark: '#12603f', confetti: ['#ee4a63', '#ff9aa8', '#ffc44d', '#ffffff'] },
  { light: '#8ff0e2', base: '#17b3a3', dark: '#0b7470', line: '#07504f', hat: '#d92b46', hatDark: '#9c1530', confetti: ['#17b3a3', '#8ff0e2', '#ffc44d', '#ffffff'] },
];

/** Wygląd rywali z game.json. brows: stałe brwi (ujemne to zmarszczone), lids: kolor zamkniętych oczu, gdy giną na masce. */
export const RIVAL_SKINS = {
  kluska: { costume: 'kluska', light: '#fff4d8', base: '#e9cb95', dark: '#b88e52', line: '#6d4a22', confetti: ['#e9cb95', '#fff4d8', '#6fae4a', '#ffffff'] },
  babcia: { costume: 'babcia', light: '#e0c8ff', base: '#a87fdc', dark: '#6c479f', line: '#43246e', confetti: ['#a87fdc', '#e0c8ff', '#d92b46', '#ffffff'] },
  cwaniak: { costume: 'cwaniak', light: '#ffd29a', base: '#f0892e', dark: '#a9530f', line: '#6e3207', confetti: ['#f0892e', '#ffd29a', '#6b4a35', '#ffffff'] },
  taran: { costume: 'taran', brows: -3, light: '#a9c0ff', base: '#4c6bd6', dark: '#2a3f94', line: '#182765', confetti: ['#4c6bd6', '#a9c0ff', '#f2dfb8', '#ffffff'] },
  mur: { costume: 'mur', brows: -0.6, light: '#d3dfd2', base: '#8ba38d', dark: '#566d5c', line: '#2f4337', confetti: ['#8ba38d', '#d3dfd2', '#7a5236', '#ffffff'] },
  halny: { costume: 'halny', brows: -1.5, light: '#ffffff', base: '#b9dcf4', dark: '#6b9ccd', line: '#274a7c', confetti: ['#b9dcf4', '#ffffff', '#ffc93c', '#d92b46'] },
  ...MASTER_SKINS,
  ...CAROLER_SKINS,
};

function blobPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.bezierCurveTo(-54, -3, -52, -44, -43, -66);
  ctx.bezierCurveTo(-38, -78, -38, -84, -35.5, -95);
  ctx.bezierCurveTo(-32, -117, -17, -126, 0, -126);
  ctx.bezierCurveTo(17, -126, 32, -117, 35.5, -95);
  ctx.bezierCurveTo(38, -84, 38, -78, 43, -66);
  ctx.bezierCurveTo(52, -44, 54, -3, 34, 0);
  ctx.closePath();
}

/**
 * Rysuje postać. b: glut ze stanu gry, f: sprężyny i mina, side: strona boiska.
 * ball i rally: za czym wodzi oczami i czy trwa wymiana.
 */
export function drawGlut(ctx, b, f, { skin: s, side: i, ball, rally = false, time = 0, alpha = 1 }) {
  s.glow ??= glowSprite(s.base);
  const breathe = Math.sin(time * 2.2 + i * 2) * 0.012;
  const joy = f.mood > 0 && b.y >= GROUND ? Math.abs(Math.sin(time * 9)) * 0.07 : 0;
  const sy = Math.max(0.62, Math.min(1.3, 1 + f.squash.value + breathe + joy));
  const sx = 1 / Math.sqrt(sy);

  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.transform(1, 0, -f.lean.value * 0.09, 1, 0, 0);
  ctx.translate(0, -BLOB.bodyY);
  ctx.rotate(f.dive.value * 0.15);
  ctx.translate(0, BLOB.bodyY);
  ctx.scale(sx, sy);

  const wear = COSTUMES[s.costume ?? 'cap'];
  wear.back?.(ctx, f, s, i, time);

  // Galaretka: ciemniejsza przy brzegu, podświetlona od spodu
  blobPath(ctx);
  const body = ctx.createLinearGradient(0, -126, 0, 0);
  body.addColorStop(0, s.base);
  body.addColorStop(0.5, s.dark);
  body.addColorStop(0.74, s.base);
  body.addColorStop(1, s.light);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.5 * alpha;
  ctx.drawImage(s.glow, -58, -62, 116, 92);
  ctx.globalAlpha = 0.42 * alpha;
  ctx.drawImage(s.glow, -52, -142, 84, 84);
  // Pęcherzyki powoli płyną w górę
  ctx.fillStyle = s.light;
  for (let j = 0; j < 7; j++) {
    const k = (time * (0.06 + j * 0.011) + j * 0.37) % 1;
    const w = 34 - k * 14;
    ctx.globalAlpha = 0.5 * Math.sin(k * Math.PI) * alpha;
    ctx.beginPath();
    ctx.arc(Math.sin(j * 2.6 + time * 0.5) * w, -8 - k * 104, 2.2 + (j % 3) * 1.7, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // Grubość ścianki: cień przy brzegu i jasny kontur od środka
  ctx.globalAlpha = 0.34 * alpha;
  ctx.strokeStyle = s.line;
  ctx.lineWidth = 19;
  blobPath(ctx);
  ctx.stroke();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.55 * alpha;
  const rim = ctx.createLinearGradient(-50, 0, 50, 0);
  rim.addColorStop(0, s.light);
  rim.addColorStop(0.35, 'rgba(255,255,255,0)');
  rim.addColorStop(0.72, 'rgba(255,190,130,0)');
  rim.addColorStop(1, '#ffc59a');
  ctx.strokeStyle = rim;
  ctx.lineWidth = 8;
  blobPath(ctx);
  ctx.stroke();
  ctx.restore();

  ctx.globalAlpha = 0.85 * alpha;
  blobPath(ctx);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = s.line;
  ctx.stroke();
  ctx.globalAlpha = alpha;

  // Mokry połysk: długi refleks i dwa ostre odblaski
  const shine = ctx.createLinearGradient(-38, -96, -24, -18);
  shine.addColorStop(0, 'rgba(255,255,255,.95)');
  shine.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine;
  ctx.beginPath();
  ctx.moveTo(-29, -104);
  ctx.bezierCurveTo(-34, -86, -43, -62, -42, -34);
  ctx.bezierCurveTo(-41, -20, -37, -16, -35, -26);
  ctx.bezierCurveTo(-36, -52, -30, -76, -23, -98);
  ctx.quadraticCurveTo(-25, -108, -29, -104);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.beginPath();
  ctx.ellipse(34, -30, 3.4, 9, 0.12, 0, TAU);
  ctx.ellipse(31, -48, 2, 3.4, 0.2, 0, TAU);
  ctx.fill();

  wear.under?.(ctx, f, s, i, turnOf(ball.x - b.x), time);
  const cx = drawFace(ctx, b, f, s, ball, rally);
  wear.front(ctx, f, s, i, cx, time);
  ctx.restore();
}

/** O ile twarz obraca się w bok, za piłką. */
const turnOf = (dx) => Math.max(-1, Math.min(1, dx / 170)) * 7;

/** Zwraca, o ile twarz jest przesunięta w bok, żeby okulary i wąsy trafiły na miejsce. */
function drawFace(ctx, b, f, s, ball, rally) {
  const dx = ball.x - b.x;
  const dy = ball.y - (b.y - 92);
  const d = Math.hypot(dx, dy) || 1;
  const cx = turnOf(dx);
  const eyeY = -88;
  const shut = f.blink < 0;
  const happy = f.mood > 0;
  const sad = f.mood < 0;
  // Zmarszczone brwi: glut leci do piłki przed sobą i zaraz zetnie
  const fierce = !happy && !sad && rally && b.y < GROUND - 60 && d < 280 && b.push * dx > 30;

  ctx.fillStyle = 'rgba(255,255,255,.2)';
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + k * 24, -71, 7, 4.5, 0, 0, TAU);
    ctx.fill();
  }
  for (const k of [-1, 1]) {
    const ex = cx + k * 13;
    if (shut || happy) {
      ctx.strokeStyle = s.lids ?? s.line;
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (happy) ctx.arc(ex, eyeY + 4, 7.5, Math.PI * 1.1, Math.PI * 1.9);
      else { ctx.moveTo(ex - 7, eyeY); ctx.lineTo(ex + 7, eyeY); }
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, 10, 12.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#1b1f3a';
    ctx.beginPath();
    ctx.arc(ex + (dx / d) * 4.2, eyeY + (dy / d) * 5.5, 5.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(ex + (dx / d) * 4.2 - 1.8, eyeY + (dy / d) * 5.5 - 2.2, 1.8, 0, TAU);
    ctx.fill();
    if (sad || fierce || (s.brows && !happy)) {
      const tilt = sad ? 2.5 : fierce ? -3.5 : s.brows;
      ctx.strokeStyle = s.line;
      ctx.lineWidth = s.brows ? 6 : sad ? 3 : 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - k * 7, eyeY - 14.5 - tilt);
      ctx.lineTo(ex + k * 8, eyeY - 14.5 + tilt);
      ctx.stroke();
    }
  }
  const my = -64;
  ctx.strokeStyle = s.line;
  ctx.fillStyle = s.line;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (happy) {
    ctx.arc(cx, my - 5, 10, 0.08 * Math.PI, 0.92 * Math.PI);
    ctx.closePath();
    ctx.fill();
  } else if (sad) {
    ctx.arc(cx, my + 7, 8, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
  } else if (rally && d < 190) {
    ctx.ellipse(cx, my, 5, 6.5, 0, 0, TAU);
    ctx.fill();
  } else {
    ctx.arc(cx, my - 5, 8, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  return cx;
}

/** Miękka czapka z pomponem. Opada na tył głowy, więc nie udaje, że odbija piłkę. */
function cap(ctx, f, s, i) {
  const back = i ? 1 : -1;
  const flop = Math.max(-1.2, Math.min(1.2, f.hat.value));
  const tipX = back * 30 + flop * 22;
  const tipY = -128 + Math.abs(flop) * 9;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-29, -110);
  ctx.bezierCurveTo(-24, -140, back * 6 + flop * 6 - 6, -154, tipX, tipY - 8);
  ctx.quadraticCurveTo(tipX + 2, tipY + 2, tipX - back * 6, tipY + 5);
  ctx.bezierCurveTo(back * 18 + flop * 6, -134, 26, -126, 29, -110);
  ctx.closePath();
  const g = ctx.createLinearGradient(-back * 26, -146, back * 30, -112);
  g.addColorStop(0, s.hat);
  g.addColorStop(1, s.hatDark);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,16,44,.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fffaf2';
  ctx.strokeStyle = 'rgba(60,60,110,.3)';
  ctx.beginPath();
  ctx.moveTo(-33, -106);
  ctx.quadraticCurveTo(0, -124, 33, -106);
  ctx.quadraticCurveTo(37, -113, 31, -118);
  ctx.quadraticCurveTo(0, -135, -31, -118);
  ctx.quadraticCurveTo(-37, -113, -33, -106);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tipX, tipY, s.gold ? 10 : 8.5, 0, TAU);
  if (s.gold) { ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#9a5b0c'; }
  ctx.fill();
  ctx.stroke();
  if (s.gold) {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath();
    ctx.ellipse(tipX - 3, tipY - 3.5, 3.4, 2.2, -0.6, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- stroje rywali ----------

/** Wypełnia i obrysowuje bieżącą ścieżkę. */
function paint(ctx, fill, line = 'rgba(20,16,44,.55)', width = 2) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = width;
  ctx.strokeStyle = line;
  ctx.stroke();
}

/** Kluska: gałązka koperku i ziarenka pieprzu. */
function dill(ctx, f, s, i, cx) {
  const sway = Math.max(-1.2, Math.min(1.2, f.hat.value)) * 16;
  ctx.save();
  ctx.lineCap = 'round';
  for (const [lean, len] of [[-13, 25], [2, 36], [16, 27]]) {
    const tip = [lean + sway * (len / 34), -122 - len];
    ctx.strokeStyle = '#3d7a2c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(lean * 0.15, -122);
    ctx.quadraticCurveTo(lean * 0.4, -122 - len * 0.6, tip[0], tip[1]);
    ctx.stroke();
    ctx.strokeStyle = '#5fa63f';
    ctx.lineWidth = 2.4;
    for (let k = 1; k <= 4; k++) {
      const q = 0.35 + k * 0.16;
      const x = lean * 0.15 + (tip[0] - lean * 0.15) * q;
      const y = -122 - len * q;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 6);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 8, y - 6);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(80,52,24,.6)';
  for (const [x, y, r] of [[-22, -48, 1.8], [-9, -34, 1.4], [15, -42, 1.9], [27, -56, 1.3], [4, -20, 1.6]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Babcia: chustka w grochy i okrągłe okulary. */
function scarf(ctx, f, s, i, cx) {
  const sway = Math.max(-1, Math.min(1, f.hat.value)) * 6;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const k of [-1, 1]) { // rogi pod brodą
    ctx.beginPath();
    ctx.moveTo(0, -50);
    ctx.quadraticCurveTo(k * 12 + sway, -46, k * 21 + sway, -29);
    ctx.quadraticCurveTo(k * 8 + sway, -33, 0, -44);
    ctx.closePath();
    paint(ctx, '#b81f38');
  }
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.bezierCurveTo(-24, -48, -45, -66, -44, -92);
    ctx.bezierCurveTo(-43, -124, -22, -139, 0, -139);
    ctx.bezierCurveTo(22, -139, 43, -124, 44, -92);
    ctx.bezierCurveTo(45, -66, 24, -48, 0, -46);
    ctx.moveTo(cx * 0.5 + 33.5, -83);
    ctx.ellipse(cx * 0.5, -83, 33.5, 30, 0, 0, TAU);
  };
  shape();
  ctx.fillStyle = '#d92b46';
  ctx.fill('evenodd');
  ctx.save();
  ctx.clip('evenodd');
  ctx.fillStyle = '#fff3e2';
  for (let y = -136, row = 0; y < -44; y += 13, row++) for (let x = -46 + (row % 2) * 8; x < 48; x += 16) { ctx.beginPath(); ctx.arc(x, y, 2.7, 0, TAU); ctx.fill(); }
  ctx.restore();
  shape();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(70,8,24,.7)';
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -47, 6.5, 5, 0, 0, TAU);
  paint(ctx, '#b81f38');
  ctx.strokeStyle = '#f3c14b';
  ctx.lineWidth = 2.6;
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + k * 13.5, -87, 13, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Cwaniak: kaszkiet na bakier i cienkie wąsy. */
function flatCap(ctx, f, s, i, cx) {
  const dir = i ? -1 : 1; // daszek w stronę siatki
  const tip = Math.max(-1, Math.min(1, f.hat.value)) * 0.07;
  ctx.save();
  ctx.translate(0, -112);
  ctx.rotate(tip + dir * 0.1);
  ctx.scale(dir, 1);
  ctx.beginPath(); // daszek
  ctx.moveTo(12, -1);
  ctx.quadraticCurveTo(38, -8, 57, 6);
  ctx.quadraticCurveTo(38, 10, 12, 8);
  ctx.closePath();
  paint(ctx, '#4d3222');
  ctx.beginPath();
  ctx.moveTo(-38, 7);
  ctx.bezierCurveTo(-47, -20, -22, -33, 4, -31);
  ctx.bezierCurveTo(30, -30, 44, -14, 42, 1);
  ctx.quadraticCurveTo(4, 9, -38, 7);
  ctx.closePath();
  paint(ctx, '#7a573d');
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,222,176,.22)';
  ctx.lineWidth = 1.6;
  for (let k = -60; k < 70; k += 10) {
    ctx.beginPath();
    ctx.moveTo(k, -36);
    ctx.lineTo(k + 16, 12);
    ctx.moveTo(k + 16, -36);
    ctx.lineTo(k, 12);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(3, -31, 3.6, 0, TAU);
  paint(ctx, '#4d3222');
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = '#4a2408';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + k * 1.5, -72.5);
    ctx.quadraticCurveTo(cx + k * 9, -71, cx + k * 17, -77.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** Taran: zakręcone rogi po bokach głowy. */
function horns(ctx) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const k of [-1, 1]) {
    const spiral = [];
    for (let a = 0; a <= 20; a++) {
      const q = a / 20;
      const angle = -2.35 + q * 5.2;
      const r = 21 - q * 13;
      spiral.push([k * (43 + Math.cos(angle) * r), -98 + Math.sin(angle) * r, 13 - q * 8.5]);
    }
    for (const [color, extra] of [['#5a3d1c', 4], ['#e8cf9d', 0]]) {
      ctx.strokeStyle = color;
      for (let a = 1; a < spiral.length; a++) {
        ctx.lineWidth = spiral[a][2] + extra;
        ctx.beginPath();
        ctx.moveTo(spiral[a - 1][0], spiral[a - 1][1]);
        ctx.lineTo(spiral[a][0], spiral[a][1]);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(120,82,38,.6)';
    ctx.lineWidth = 1.8;
    for (let a = 3; a < 18; a += 3) {
      const [x, y, w] = spiral[a];
      const [px, py] = spiral[a - 1];
      const d = Math.hypot(x - px, y - py) || 1;
      ctx.beginPath();
      ctx.moveTo(x - ((y - py) / d) * w * 0.45, y + ((x - px) / d) * w * 0.45);
      ctx.lineTo(x + ((y - py) / d) * w * 0.45, y - ((x - px) / d) * w * 0.45);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Taran: kłąb wełny na czole i kółko w nosie. */
function wool(ctx, f, s, i, cx) {
  ctx.save();
  for (const [x, y, r] of [[-17, -118, 9], [17, -118, 9], [-8, -127, 10], [9, -127, 10], [0, -116, 10]]) {
    ctx.beginPath();
    ctx.arc(x + f.hat.value * 2, y, r, 0, TAU);
    paint(ctx, '#f7f1e3', 'rgba(60,50,90,.4)');
  }
  ctx.fillStyle = '#f7f1e3';
  ctx.beginPath();
  ctx.ellipse(f.hat.value * 2, -120, 19, 8, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ffc93c';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, -72, 5, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

/** Mur: futrzana uszanka i zarost. */
function ushanka(ctx, f, s, i, cx) {
  const flap = Math.max(-1, Math.min(1, f.hat.value)) * 5;
  const fur = (x, y, w, h, turn, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.beginPath();
    const n = 16;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * TAU;
      const r = k % 2 ? 1 : 0.88;
      ctx.lineTo(Math.cos(a) * w * r, Math.sin(a) * h * r);
    }
    ctx.closePath();
    ctx.lineJoin = 'round';
    paint(ctx, color, '#3c2415', 2.2);
    ctx.restore();
  };
  ctx.save();
  for (const k of [-1, 1]) fur(k * 44 + flap * 0.4, -85, 9, 25, k * -0.1 + flap * 0.02, '#8a5d3c');
  ctx.beginPath();
  ctx.moveTo(-37, -108);
  ctx.bezierCurveTo(-38, -139, -20, -147, 0, -147);
  ctx.bezierCurveTo(20, -147, 38, -139, 37, -108);
  ctx.closePath();
  paint(ctx, '#5b3a25', '#3c2415', 2.2);
  fur(0, -114, 42, 13, 0, '#8a5d3c');
  ctx.fillStyle = s.line;
  ctx.globalAlpha *= 0.5;
  for (let k = 0; k < 13; k++) {
    ctx.beginPath();
    ctx.arc(cx - 18 + (k % 7) * 6 + (k > 6 ? 3 : 0), -53 + (k > 6 ? 6 : 0) - Math.abs((k % 7) - 3) * 0.8, 1.3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** Halny: góralski kapelusz z piórem i kostkami, siwe wąsy. */
function feather(ctx, f, s, i) {
  const dir = i ? 1 : -1;
  const sway = Math.max(-1.2, Math.min(1.2, f.hat.value)) * 0.24;
  ctx.save();
  ctx.translate(dir * 25, -126);
  ctx.rotate(dir * 0.42 + sway);
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(-11, -14, -8, -42, 3, -55);
  ctx.bezierCurveTo(11, -40, 10, -14, 0, 4);
  paint(ctx, '#fffaf0', '#3b2a1c');
  ctx.beginPath();
  ctx.moveTo(3, -55);
  ctx.bezierCurveTo(9, -45, 9.5, -37, 8.5, -31);
  ctx.quadraticCurveTo(1, -35, -6, -32);
  ctx.quadraticCurveTo(-5, -46, 3, -55);
  ctx.fillStyle = '#4a3423';
  ctx.fill();
  ctx.strokeStyle = 'rgba(59,42,28,.7)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.quadraticCurveTo(-1, -26, 3, -53);
  ctx.stroke();
  ctx.restore();
}

function highlander(ctx, f, s, i, cx) {
  ctx.save();
  ctx.translate(0, -111);
  ctx.rotate(Math.max(-1, Math.min(1, f.hat.value)) * 0.05);
  ctx.beginPath();
  ctx.ellipse(0, 0, 51, 10, 0, 0, TAU);
  paint(ctx, '#23202e', '#0d0b16');
  ctx.beginPath();
  ctx.moveTo(-31, -2);
  ctx.bezierCurveTo(-33, -29, -21, -37, 0, -37);
  ctx.bezierCurveTo(21, -37, 33, -29, 31, -2);
  ctx.quadraticCurveTo(0, 7, -31, -2);
  paint(ctx, '#2f2b3d', '#0d0b16');
  ctx.beginPath();
  ctx.moveTo(-31.5, -12);
  ctx.quadraticCurveTo(0, -3, 31.5, -12);
  ctx.lineTo(31, -3);
  ctx.quadraticCurveTo(0, 6, -31, -3);
  ctx.closePath();
  paint(ctx, '#c92a3e', 'rgba(60,6,16,.8)', 1.4);
  ctx.fillStyle = '#fffaf0';
  for (let k = -4; k <= 4; k++) {
    ctx.beginPath();
    ctx.ellipse(k * 6.7, -3.4 - (k * k) * 0.27, 2.5, 3.1, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, -74);
    ctx.bezierCurveTo(cx + k * 9, -79, cx + k * 20, -74, cx + k * 25, -58);
    ctx.bezierCurveTo(cx + k * 17, -65, cx + k * 9, -65, cx, -69);
    ctx.closePath();
    paint(ctx, '#ffffff', s.line, 1.8);
  }
  ctx.restore();
}

const COSTUMES = {
  cap: { front: cap },
  kluska: { front: dill },
  babcia: { front: scarf },
  cwaniak: { front: flatCap },
  taran: { back: horns, front: wool },
  mur: { front: ushanka },
  halny: { back: feather, front: highlander },
  ...MASTER_COSTUMES,
  ...CAROLER_COSTUMES,
};

const still = (value = 0) => ({ value });

/** Portret rywala na karcie w menu. hidden: sama sylwetka, bo jeszcze nie przyszła na niego pora. */
export function drawPortrait(canvas, id, { hidden = false } = {}) {
  const ctx = canvas.getContext('2d');
  const k = canvas.height / 196;
  ctx.setTransform(k, 0, 0, k, canvas.width / 2, canvas.height - 9 * k);
  const f = { squash: still(), lean: still(), dive: still(), hat: still(0.3), blink: 1, mood: 0 };
  drawGlut(ctx, { x: 0, y: 0, push: 0 }, f, { skin: RIVAL_SKINS[id], side: 1, ball: { x: -150, y: -110 }, time: 2 });
  if (!hidden) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#0d1338';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
