// Kolędnicy: trzecia szóstka rywali i gwiazda, którą oddają zwycięzcy. Te same jednostki i haki co w costumes.js.
import { crown, down, paint, sway } from './costumes.js';

const TAU = Math.PI * 2;

export const CAROLER_SKINS = {
  turon: { costume: 'turon', brows: -1.4, light: '#d9a877', base: '#80502f', dark: '#4a2a16', line: '#28140a', confetti: ['#80502f', '#d9a877', '#d92b46', '#ffc93c'] },
  gwiazdor: { costume: 'gwiazdor', lids: '#c9d3ff', light: '#a9b8ff', base: '#34439a', dark: '#1b2463', line: '#0c1138', confetti: ['#34439a', '#a9b8ff', '#ffc93c', '#ffffff'] },
  smierc: { costume: 'smierc', lids: '#efe9d8', light: '#fffdf2', base: '#dcd6c4', dark: '#9b9480', line: '#3a3530', confetti: ['#dcd6c4', '#fffdf2', '#4a4462', '#8fe3ff'] },
  diabel: { costume: 'diabel', lids: '#ffb08a', light: '#e58fb4', base: '#6b2f58', dark: '#371633', line: '#18081a', confetti: ['#6b2f58', '#e58fb4', '#ff6a3c', '#ffc93c'] },
  aniol: { costume: 'aniol', light: '#fff4ee', base: '#ffc6c4', dark: '#e18d9c', line: '#8a4058', confetti: ['#ffc6c4', '#ffffff', '#ffd766', '#bfe6ff'] },
  herod: { costume: 'herod', lids: '#ecd2ff', brows: -1.8, light: '#d9a9ff', base: '#7a3aa8', dark: '#44206b', line: '#240b3f', confetti: ['#7a3aa8', '#d9a9ff', '#ffc93c', '#d92b46'] },
};

function star(ctx, r, inner, points, turn = 0) {
  ctx.beginPath();
  for (let k = 0; k < points * 2; k++) {
    const a = turn - Math.PI / 2 + (k * Math.PI) / points;
    const d = k % 2 ? inner : r;
    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
}

// ---------- Turoń: rogi, kudły i drewniana paszcza, która kłapie ----------

function shaggy(ctx, f, s) {
  ctx.save();
  ctx.lineJoin = 'round';
  // Trzy piętra sierści, dolne najciemniejsze
  [[-8, 46, 15, '#5b3520'], [-30, 45, 14, '#6f4327'], [-50, 41, 13, '#8a5936']].forEach(([y, w, h, color], row) => {
    ctx.beginPath();
    ctx.moveTo(-w, y - 9);
    const n = 9;
    for (let k = 0; k <= n; k++) {
      const x = -w + (k / n) * w * 2;
      ctx.lineTo(x, y - 6);
      if (k < n) ctx.lineTo(x + w / n + sway(f) * 2, y + h * (k % 2 ? 0.45 : 0.75) - Math.abs(k - 4) * 0.5 + row);
    }
    ctx.lineTo(w, y - 9);
    ctx.quadraticCurveTo(0, y - 15, -w, y - 9);
    ctx.closePath();
    paint(ctx, color, 'rgba(40,20,10,.45)', 1.4);
  });
  ctx.restore();
}

function turonHead(ctx, f, s, i, cx, time) {
  const swing = sway(f);
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  // Rogi w górę, na końcach dzwonki i wstążki
  for (const k of [-1, 1]) {
    const horn = () => {
      ctx.beginPath();
      ctx.moveTo(k * 15, -113);
      ctx.bezierCurveTo(k * 42, -112, k * 58, -128, k * 47, -158);
      ctx.bezierCurveTo(k * 46, -136, k * 36, -129, k * 17, -126);
      ctx.closePath();
    };
    horn();
    paint(ctx, down(ctx, -158, -112, '#fff2cf', '#d3b179', '#7c5a30'), '#2b1a0c', 2.2);
    ctx.save();
    horn();
    ctx.clip();
    ctx.strokeStyle = 'rgba(70,44,18,.5)';
    ctx.lineWidth = 1.7;
    for (const [x, y] of [[27, -119], [36, -123], [43, -130], [47, -139]]) {
      ctx.beginPath();
      ctx.moveTo(k * (x - 5), y - 9);
      ctx.lineTo(k * (x + 6), y + 7);
      ctx.stroke();
    }
    ctx.restore();
    for (const [color, d] of [['#d92b46', 0], ['#2f9e5b', 5], ['#3d7be0', 10]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(k * 36, -124);
      ctx.quadraticCurveTo(k * (46 + d * 0.4) + swing * 4, -108 + d, k * (41 + d) + swing * 9, -90 + d * 0.7);
      ctx.stroke();
    }
  }
  // Grzywka
  ctx.beginPath();
  ctx.moveTo(-31, -110);
  for (let k = 0; k <= 8; k++) {
    ctx.lineTo(-29 + k * 7.2, -125 - (4 - Math.abs(k - 4)) * 2.2 - (k % 2) * 5);
    ctx.lineTo(-25 + k * 6.2 + swing * 2, -104 - (4 - Math.abs(k - 4)) * 1.4);
  }
  ctx.lineTo(31, -110);
  ctx.closePath();
  paint(ctx, down(ctx, -140, -102, '#8a5936', '#4f2e19'), '#28140a', 2);
  // Paszcza: górna szczęka stoi, dolna kłapie
  const clap = Math.max(0, Math.sin(time * 5.2)) ** 3 * 9 + Math.min(1, Math.abs(f.hat.value)) * 3;
  const x = cx * 1.35;
  ctx.beginPath();
  ctx.moveTo(x - 20, -64);
  ctx.lineTo(x - 17, -48 + clap);
  ctx.quadraticCurveTo(x, -40 + clap, x + 17, -48 + clap);
  ctx.lineTo(x + 20, -64);
  ctx.closePath();
  paint(ctx, '#7d1226', '#28140a', 2);
  ctx.beginPath(); // język
  ctx.ellipse(x, -53 + clap * 0.7, 9, 5 + clap * 0.25, 0, 0, TAU);
  ctx.fillStyle = '#ff5a6e';
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath();
    ctx.moveTo(x + k * 7.4 - 3, -61);
    ctx.lineTo(x + k * 7.4 + 3, -61);
    ctx.lineTo(x + k * 7.4, -54.5);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(x - 22, -52 + clap);
  ctx.quadraticCurveTo(x, -45 + clap, x + 22, -52 + clap);
  ctx.quadraticCurveTo(x + 20, -37 + clap, x, -36 + clap);
  ctx.quadraticCurveTo(x - 20, -37 + clap, x - 22, -52 + clap);
  ctx.closePath();
  paint(ctx, down(ctx, -52 + clap, -36 + clap, '#b9814a', '#7c4f28'), '#28140a', 2.2);
  ctx.beginPath();
  ctx.moveTo(x - 21, -60);
  ctx.bezierCurveTo(x - 25, -76, x - 12, -80, x, -80);
  ctx.bezierCurveTo(x + 12, -80, x + 25, -76, x + 21, -60);
  ctx.quadraticCurveTo(x, -55, x - 21, -60);
  ctx.closePath();
  paint(ctx, down(ctx, -80, -56, '#cf9759', '#8f5d31'), '#28140a', 2.2);
  ctx.fillStyle = '#28140a';
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + k * 8, -72, 2.6, 3.6, k * 0.4, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------- Gwiazdor: gwiazda kolędnicza na kiju i wysoka papierowa czapka ----------

/** Gwiazda z kolorowego papieru. Niesie ją też gracz, który przeszedł wszystkich kolędników. */
export function starPole(ctx, f, s, i, time) {
  const back = i ? 1 : -1;
  ctx.save();
  ctx.translate(back * 37, -34);
  ctx.rotate(back * 0.2 + sway(f) * 0.1);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [w, color] of [[7, '#2b1c12'], [3.8, '#c99a5e']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(0, -72);
    ctx.stroke();
  }
  ctx.translate(0, -96);
  for (const [k, color] of [[-1, '#d92b46'], [0, '#3d7be0'], [1, '#2f9e5b']]) { // wstążki
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(k * 6, 18);
    ctx.quadraticCurveTo(k * 12 + sway(f) * 5, 34, k * 11 - back * 4 + sway(f) * 10, 50 + Math.sin(time * 2 + k) * 2);
    ctx.stroke();
  }
  const turn = time * 0.55;
  star(ctx, 37, 17, 8, turn);
  paint(ctx, '#ffc93c', '#7a4406', 2.4);
  ctx.save(); // co drugie ramię w innym kolorze
  star(ctx, 37, 17, 8, turn);
  ctx.clip();
  for (let k = 0; k < 8; k++) {
    const a = turn - Math.PI / 2 + (k * TAU) / 8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 40, Math.sin(a) * 40);
    ctx.lineTo(Math.cos(a + 0.4) * 18, Math.sin(a + 0.4) * 18);
    ctx.closePath();
    ctx.fillStyle = ['#e8364f', '#fff3c4', '#3f8ef0', '#fff3c4'][k % 4];
    ctx.fill();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, TAU);
  paint(ctx, down(ctx, -14, 14, '#fffbe8', '#ffdf86'), '#7a4406', 2);
  star(ctx, 9, 3.8, 5, -turn);
  ctx.fillStyle = '#e8364f';
  ctx.fill();
  ctx.restore();
}

/** Ciało jak nocne niebo: gwiazdki pod skórą. */
function nightSky(ctx, f, s, i, cx, time) {
  ctx.save();
  ctx.fillStyle = '#fff6cf';
  [[-27, -44, 4.6], [22, -38, 5.4], [-8, -24, 5], [29, -62, 3.4], [-33, -20, 3.2], [9, -48, 3], [30, -16, 3.6]].forEach(([x, y, r], k) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha *= 0.62 + 0.38 * Math.sin(time * 1.3 + k * 2.1);
    star(ctx, r, r * 0.36, 4);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

function paperHat(ctx, f, s) {
  ctx.save();
  ctx.translate(0, -109);
  ctx.rotate(sway(f, 1) * 0.07);
  ctx.lineJoin = 'round';
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-33, 4);
    ctx.lineTo(-24, -37);
    ctx.lineTo(-12, -28);
    ctx.lineTo(0, -52);
    ctx.lineTo(12, -28);
    ctx.lineTo(24, -37);
    ctx.lineTo(33, 4);
    ctx.quadraticCurveTo(0, -9, -33, 4);
    ctx.closePath();
  };
  shape();
  paint(ctx, down(ctx, -52, 4, '#fff0ae', '#f3b52e', '#c97d10'), '#6d3f06', 2.3);
  ctx.save();
  shape();
  ctx.clip();
  ctx.lineWidth = 6;
  for (const [y, color] of [[1, '#d92b46'], [-7, '#2f9e5b']]) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(-36, y + 1);
    ctx.quadraticCurveTo(0, y - 12, 36, y + 1);
    ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(0, -27);
  star(ctx, 9.5, 4, 5);
  paint(ctx, '#e8364f', '#6d1020', 1.4);
  ctx.restore();
  for (const [x, y] of [[-24, -38], [0, -53], [24, -38]]) {
    ctx.beginPath();
    ctx.arc(x, y, 4.6, 0, TAU);
    paint(ctx, '#ffffff', '#6d3f06', 1.6);
  }
  ctx.restore();
}

// ---------- Śmierć: kosa, kaptur i puste oczodoły ----------

function scythe(ctx, f, s, i) {
  const back = i ? 1 : -1;
  ctx.save();
  ctx.translate(back * 40, -30);
  ctx.rotate(back * 0.16 + sway(f) * 0.08);
  ctx.scale(back, 1);
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const [w, color] of [[7.5, '#1d130c'], [4.2, '#9a6f45']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(-2, 26);
    ctx.quadraticCurveTo(6, -40, 0, -118);
    ctx.stroke();
  }
  ctx.beginPath(); // ostrze zagięte nad głową
  ctx.moveTo(4, -120);
  ctx.bezierCurveTo(-20, -142, -58, -140, -84, -112);
  ctx.bezierCurveTo(-56, -126, -24, -124, 3, -106);
  ctx.closePath();
  paint(ctx, down(ctx, -140, -106, '#ffffff', '#b9c9e2', '#7288ae'), '#26314d', 2.2);
  ctx.strokeStyle = 'rgba(255,255,255,.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-74, -117);
  ctx.quadraticCurveTo(-40, -131, -8, -116);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(1, -113, 5.5, 0, TAU);
  paint(ctx, '#6d5230', '#1d130c', 2);
  ctx.restore();
}

function skull(ctx, f, s, i, cx) {
  ctx.save();
  ctx.fillStyle = '#2c2740';
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + k * 14, -87, 14.5, 16.5, k * -0.12, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath(); // nos
  ctx.moveTo(cx, -76);
  ctx.quadraticCurveTo(cx + 6, -69, cx + 3.4, -68);
  ctx.quadraticCurveTo(cx, -70, cx - 3.4, -68);
  ctx.quadraticCurveTo(cx - 6, -69, cx, -76);
  ctx.fill();
  ctx.strokeStyle = 'rgba(58,53,48,.55)'; // żebra
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const [y, w] of [[-38, 21], [-28, 24], [-18, 22]]) {
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(k * 5, y);
      ctx.quadraticCurveTo(k * w * 0.7, y - 1, k * w, y + 6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function hood(ctx, f, s, i, cx) {
  const t = sway(f) * 6;
  const back = i ? 1 : -1;
  ctx.save();
  ctx.lineJoin = 'round';
  // Szwy na uśmiechu
  ctx.strokeStyle = s.line;
  ctx.lineWidth = 1.7;
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath();
    ctx.moveTo(cx + k * 4.6, -65 + (4 - k * k) * 0.8);
    ctx.lineTo(cx + k * 4.9, -59 + (4 - k * k) * 0.8);
    ctx.stroke();
  }
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-40, -42);
    ctx.bezierCurveTo(-52, -66, -50, -108, -34, -124);
    ctx.bezierCurveTo(-20, -138, back * 10, -142, back * 22 + t, -156);
    ctx.bezierCurveTo(back * 26, -138, 34, -134, 38, -120);
    ctx.bezierCurveTo(50, -104, 52, -66, 40, -42);
    ctx.quadraticCurveTo(38, -52, 33, -57);
    ctx.bezierCurveTo(cx * 0.5 + 40, -84, cx * 0.5 + 34, -116, cx * 0.5, -117);
    ctx.bezierCurveTo(cx * 0.5 - 34, -116, cx * 0.5 - 40, -84, -33, -57);
    ctx.quadraticCurveTo(-38, -52, -40, -42);
    ctx.closePath();
  };
  shape();
  paint(ctx, down(ctx, -156, -42, '#6a6290', '#453f63', '#2b2642'), '#12101f', 2.4);
  ctx.strokeStyle = 'rgba(190,182,232,.55)'; // rąbek
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-34, -60);
  ctx.bezierCurveTo(cx * 0.5 - 42, -84, cx * 0.5 - 36, -119, cx * 0.5, -120);
  ctx.bezierCurveTo(cx * 0.5 + 36, -119, cx * 0.5 + 42, -84, 34, -60);
  ctx.stroke();
  ctx.beginPath(); // klamra
  ctx.moveTo(-37, -47);
  ctx.quadraticCurveTo(0, -38, 37, -47);
  ctx.strokeStyle = '#453f63';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -42, 5.5, 0, TAU);
  paint(ctx, down(ctx, -48, -36, '#ffffff', '#9fb0cf'), '#26314d', 1.8);
  ctx.restore();
}

// ---------- Diabeł: rogi, widły, ogon ze strzałką ----------

function devilBack(ctx, f, s, i, time) {
  const back = i ? 1 : -1;
  ctx.save();
  ctx.scale(back, 1);
  ctx.lineCap = ctx.lineJoin = 'round';
  // Ogon macha
  const w = Math.sin(time * 2.6) * 6 + sway(f) * back * 7;
  for (const [width, color] of [[9, s.line], [5, '#8d4173']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(26, -10);
    ctx.bezierCurveTo(62, -2, 74, -26, 62 + w, -48);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(62 + w, -50);
  ctx.rotate(-0.35 + w * 0.02);
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.quadraticCurveTo(6, -6, 12, 3);
  ctx.quadraticCurveTo(0, -2, -12, 3);
  ctx.quadraticCurveTo(-6, -6, 0, -17);
  ctx.closePath();
  paint(ctx, '#ff5a3c', '#5c0d10', 2);
  ctx.restore();
  // Widły
  ctx.translate(33, -36);
  ctx.rotate(0.24 + sway(f) * 0.08);
  for (const [width, color] of [[7, '#1d0c12'], [3.8, '#b98052']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -74);
    ctx.stroke();
  }
  for (const [width, color] of [[7.5, '#1d0c12'], [4, '#d7dcea']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(-15, -106);
    ctx.bezierCurveTo(-17, -84, -10, -76, 0, -76);
    ctx.bezierCurveTo(10, -76, 17, -84, 15, -106);
    ctx.moveTo(0, -76);
    ctx.lineTo(0, -111);
    ctx.stroke();
  }
  ctx.restore();
}

function devilFace(ctx, f, s, i, cx) {
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const k of [-1, 1]) {
    ctx.beginPath(); // uszy
    ctx.moveTo(k * 32, -104);
    ctx.quadraticCurveTo(k * 50, -118, k * 57, -112 - sway(f) * k * 3);
    ctx.quadraticCurveTo(k * 50, -94, k * 36, -88);
    ctx.closePath();
    paint(ctx, '#8d4173', s.line, 2);
    ctx.beginPath(); // rogi
    ctx.moveTo(k * 9, -119);
    ctx.bezierCurveTo(k * 13, -138, k * 26, -146, k * 34, -154);
    ctx.bezierCurveTo(k * 37, -136, k * 34, -124, k * 26, -113);
    ctx.closePath();
    paint(ctx, down(ctx, -154, -114, '#ffd08a', '#ff6a3c', '#b3202a'), '#4a0810', 2.2);
    // Brwi jak płomyki
    if (f.mood >= 0) {
      ctx.beginPath();
      ctx.moveTo(cx + k * 4, -97);
      ctx.quadraticCurveTo(cx + k * 16, -106, cx + k * 29, -113);
      ctx.quadraticCurveTo(cx + k * 20, -100, cx + k * 5, -92);
      ctx.closePath();
      paint(ctx, '#ff6a3c', '#4a0810', 1.4);
    }
  }
  // Czarny kosmyk i kozia bródka
  ctx.beginPath();
  ctx.moveTo(-10, -121);
  ctx.quadraticCurveTo(-2, -140, 9 + sway(f) * 4, -141);
  ctx.quadraticCurveTo(4, -130, 11, -120);
  ctx.quadraticCurveTo(0, -112, -10, -121);
  ctx.closePath();
  paint(ctx, '#23101f', '#0c040b', 1.6);
  ctx.beginPath();
  ctx.moveTo(cx - 8, -52);
  ctx.quadraticCurveTo(cx, -55, cx + 8, -52);
  ctx.quadraticCurveTo(cx + 5, -38, cx + sway(f) * 5, -30);
  ctx.quadraticCurveTo(cx - 5, -38, cx - 8, -52);
  ctx.closePath();
  paint(ctx, '#23101f', '#0c040b', 1.6);
  if (f.mood >= 0) { // pokazuje język
    ctx.beginPath();
    ctx.moveTo(cx + 1, -61);
    ctx.quadraticCurveTo(cx + 3, -49, cx + 8, -51);
    ctx.quadraticCurveTo(cx + 12, -54, cx + 8, -62);
    ctx.closePath();
    paint(ctx, '#ff5a6e', '#7d1226', 1.6);
  }
  ctx.restore();
}

// ---------- Anioł: skrzydła, loki i aureola ----------

function wings(ctx, f, s, i, time) {
  const flap = Math.sin(time * 2.4) * 0.06 + Math.min(0.5, Math.abs(f.dive.value)) * 0.35 + f.squash.value * 0.5;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 28, -62);
    ctx.scale(k, 1);
    ctx.rotate(-flap);
    // Pióra od najdłuższych do puchu przy ciele
    for (const [a, len, w, color] of [[0.42, 40, 10, '#c9d9f5'], [0.12, 47, 10.5, '#dbe6fb'], [-0.18, 52, 11, '#e9f0ff'], [-0.48, 55, 11.5, '#f6f9ff']]) {
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-4, -w * 0.5);
      ctx.bezierCurveTo(len * 0.4, -w * 1.2, len * 0.9, -w, len, 0);
      ctx.bezierCurveTo(len * 0.85, w * 0.9, len * 0.4, w, -4, w * 0.6);
      ctx.closePath();
      paint(ctx, color, 'rgba(90,110,170,.75)', 1.8);
      ctx.restore();
    }
    for (const [x, y, r] of [[7, 5, 10], [13, -6, 11], [12, -18, 10]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      paint(ctx, '#ffffff', 'rgba(90,110,170,.35)', 1.4);
    }
    ctx.restore();
  }
  // Tylna połowa aureoli
  halo(ctx, f, time, Math.PI, TAU);
  ctx.restore();
}

function halo(ctx, f, time, from, to) {
  ctx.save();
  ctx.translate(sway(f) * 5, -153 + Math.sin(time * 1.8) * 2.5);
  ctx.rotate(sway(f, 1) * 0.12);
  for (const [w, color] of [[9, '#8a5a08'], [5.4, '#ffd34d'], [1.8, '#fff6cf']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 8, 0, from, to);
    ctx.stroke();
  }
  ctx.restore();
}

function angelHead(ctx, f, s, i, cx, time) {
  ctx.save();
  // Złote loki
  for (const [x, y, r] of [[-35, -92, 8], [35, -92, 8], [-34, -105, 9.5], [34, -105, 9.5], [-25, -117, 10.5], [25, -117, 10.5], [-12, -125, 11], [12, -125, 11], [0, -122, 11]]) {
    ctx.beginPath();
    ctx.arc(x + sway(f) * 1.6, y, r, 0, TAU);
    paint(ctx, down(ctx, y - r, y + r, '#fff0a8', '#f2b93a'), '#a5660d', 1.8);
    ctx.beginPath();
    ctx.arc(x + sway(f) * 1.6, y, r * 0.45, 0.4, 4.4);
    ctx.strokeStyle = 'rgba(165,102,13,.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  halo(ctx, f, time, 0, Math.PI);
  // Rumieńce i rzęsy
  ctx.fillStyle = 'rgba(255,96,120,.32)';
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + k * 25, -70, 7.5, 5, 0, 0, TAU); ctx.fill(); }
  // Złota lamówka z serduszkiem
  ctx.lineCap = 'round';
  for (const [w, color] of [[7, '#a5660d'], [4, '#ffd766']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(-41, -46);
    ctx.quadraticCurveTo(0, -31, 41, -46);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.bezierCurveTo(-13, -37, -8, -46, 0, -40);
  ctx.bezierCurveTo(8, -46, 13, -37, 0, -27);
  paint(ctx, '#ff5a78', '#8a1230', 1.6);
  ctx.restore();
}

// ---------- Król Herod: gronostaje, czarna broda, ciężka korona ----------

function mantle(ctx, f, s, i, time) {
  const t = sway(f) * 5;
  const wave = Math.sin(time * 1.6) * 2;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, -98);
  ctx.bezierCurveTo(-58, -84, -58 - t, -38, -70 - t + wave, 0);
  ctx.quadraticCurveTo(0, 5, 70 - t + wave, 0);
  ctx.bezierCurveTo(58 - t, -38, 58, -84, 28, -98);
  ctx.closePath();
  paint(ctx, down(ctx, -98, 0, '#e0344c', '#a3142e', '#c9243f'), '#3f0411', 2.4);
  ctx.strokeStyle = '#ffd766';
  ctx.lineWidth = 2;
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(k * 45, -72);
    ctx.quadraticCurveTo(k * 52 - t * 0.6, -36, k * 58 - t + wave, -12);
    ctx.stroke();
  }
  ermine(ctx, 13, (k) => [-68 - t + wave + k * 11.4, -4 + Math.sin(k * 2.1) * 1.2, 8]);
  ctx.restore();
}

/** Rząd białych futerek z czarnymi ogonkami. */
function ermine(ctx, n, at) {
  for (let k = 0; k < n; k++) {
    const [x, y, r] = at(k);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    paint(ctx, '#ffffff', 'rgba(80,60,110,.35)', 1.3);
  }
  ctx.fillStyle = '#241c30';
  for (let k = 0; k < n; k += 2) {
    const [x, y] = at(k);
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 1.8, 4, 0.2, 0, TAU);
    ctx.fill();
  }
}

function beard(ctx, f, s, i, cx) {
  const t = sway(f) * 4;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-37, -88);
  ctx.bezierCurveTo(-34, -74, cx - 24, -74, cx - 13, -72);
  ctx.quadraticCurveTo(cx, -76, cx + 13, -72);
  ctx.bezierCurveTo(cx + 24, -74, 34, -74, 37, -88);
  ctx.bezierCurveTo(43, -62, 34, -44, 24, -38);
  ctx.quadraticCurveTo(21 + t, -26, 12 + t, -32);
  ctx.quadraticCurveTo(7 + t, -18, t, -29);
  ctx.quadraticCurveTo(-7 + t, -18, -12 + t, -32);
  ctx.quadraticCurveTo(-21 + t, -26, -24, -38);
  ctx.bezierCurveTo(-34, -44, -43, -62, -37, -88);
  ctx.closePath();
  paint(ctx, down(ctx, -88, -24, '#3b3247', '#1a1422'), '#0b0711', 2);
  ctx.strokeStyle = 'rgba(190,170,220,.28)';
  ctx.lineWidth = 1.7;
  for (const [x, y] of [[-22, -52], [-9, -44], [8, -44], [22, -52], [0, -36]]) {
    ctx.beginPath();
    ctx.arc(x + t * 0.5, y, 5.5, 0.3, 3.4);
    ctx.stroke();
  }
  ctx.fillStyle = s.light; // usta mają być widoczne
  ctx.beginPath();
  ctx.ellipse(cx, -63, 12.5, 8.5, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function kingFront(ctx, f, s, i, cx) {
  ctx.save();
  ctx.lineJoin = 'round';
  for (const k of [-1, 1]) { // podkręcone wąsy
    ctx.beginPath();
    ctx.moveTo(cx, -74);
    ctx.bezierCurveTo(cx + k * 10, -80, cx + k * 20, -68, cx + k * 31, -80);
    ctx.bezierCurveTo(cx + k * 28, -62, cx + k * 12, -64, cx, -69);
    ctx.closePath();
    paint(ctx, '#241c30', '#0b0711', 1.6);
  }
  ctx.translate(0, -109);
  ctx.rotate(sway(f, 1) * 0.05);
  ctx.beginPath(); // aksamit pod koroną
  ctx.moveTo(-29, -8);
  ctx.bezierCurveTo(-30, -38, 30, -38, 29, -8);
  ctx.closePath();
  paint(ctx, '#b3162f', '#3f0411', 1.6);
  ctx.beginPath();
  ctx.moveTo(-36, 0);
  ctx.lineTo(-42, -34);
  ctx.lineTo(-22, -19);
  ctx.lineTo(-17, -43);
  ctx.lineTo(0, -21);
  ctx.lineTo(17, -43);
  ctx.lineTo(22, -19);
  ctx.lineTo(42, -34);
  ctx.lineTo(36, 0);
  ctx.quadraticCurveTo(0, -14, -36, 0);
  ctx.closePath();
  const gold = ctx.createLinearGradient(-42, 0, 42, 0);
  gold.addColorStop(0, '#b8780f');
  gold.addColorStop(0.25, '#ffe79a');
  gold.addColorStop(0.45, '#f3b52e');
  gold.addColorStop(0.8, '#c4830f');
  gold.addColorStop(1, '#ffd766');
  paint(ctx, gold, '#5e3a06', 2.4);
  for (const [x, y, c] of [[-42, -35, '#ff4d63'], [-17, -44, '#5fd0ff'], [17, -44, '#5fd0ff'], [42, -35, '#ff4d63']]) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, TAU);
    paint(ctx, c, '#5e3a06', 1.8);
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath();
    ctx.arc(x - 1.5, y - 1.6, 1.4, 0, TAU);
    ctx.fill();
  }
  for (const [x, y, c] of [[-20, -10, '#2f9e5b'], [0, -13.5, '#ff4d63'], [20, -10, '#2f9e5b']]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 4.6, 5.4, 0, 0, TAU);
    paint(ctx, c, '#5e3a06', 1.6);
  }
  ermine(ctx, 7, (k) => [-33 + k * 11, 1 - (9 - (k - 3) ** 2) * 0.8, 6.6]);
  ctx.restore();
}

export const CAROLER_COSTUMES = {
  turon: { under: shaggy, front: turonHead },
  gwiazdor: { back: starPole, under: nightSky, front: paperHat },
  smierc: { back: scythe, under: skull, front: hood },
  diabel: { back: devilBack, front: devilFace },
  aniol: { back: wings, front: angelHead },
  herod: { back: mantle, under: beard, front: kingFront },
  star: { back: starPole, front: crown }, // nagroda za Heroda: lodowa korona i gwiazda
};
