// Stroje rywali zza Halnego i korona, którą można im odebrać. Rysuje je glut.js, w tych samych jednostkach co postać.
const TAU = Math.PI * 2;
const INK = 'rgba(20,16,44,.6)';

export const MASTER_SKINS = {
  kominiarz: { costume: 'kominiarz', light: '#a9afc8', base: '#5a6080', dark: '#33374f', line: '#161829', confetti: ['#5a6080', '#a9afc8', '#ffc93c', '#ffffff'] },
  bandzior: { costume: 'bandzior', brows: -2, lids: '#ffe48a', light: '#fff0a0', base: '#f0c22c', dark: '#b07d0c', line: '#5e3f05', confetti: ['#f0c22c', '#fff0a0', '#23202e', '#ffffff'] },
  zawiadowca: { costume: 'zawiadowca', brows: -0.8, light: '#a8c4e8', base: '#48659c', dark: '#283c69', line: '#131f40', confetti: ['#48659c', '#d92b46', '#ffc93c', '#ffffff'] },
  dzwonnik: { costume: 'dzwonnik', light: '#f2b6cf', base: '#b0577f', dark: '#73304f', line: '#3f142a', confetti: ['#b0577f', '#f2b6cf', '#ffc93c', '#ffffff'] },
  lis: { costume: 'lis', brows: -1.6, light: '#ffb37a', base: '#d9562a', dark: '#93300f', line: '#4d1605', confetti: ['#d9562a', '#ffb37a', '#ffffff', '#2c1a14'] },
  zima: { costume: 'zima', brows: -1.2, light: '#ffffff', base: '#cfc9ff', dark: '#857dd8', line: '#38317f', confetti: ['#cfc9ff', '#ffffff', '#8fe3ff', '#857dd8'] },
};

/** Wypełnia i obrysowuje bieżącą ścieżkę. */
export function paint(ctx, fill, line = INK, width = 2) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = width;
  ctx.strokeStyle = line;
  ctx.stroke();
}

export function down(ctx, y0, y1, ...colors) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}

export const sway = (f, max = 1.2) => Math.max(-max, Math.min(max, f.hat.value));

// ---------- Kominiarz: cylinder, szczotka na plecach, złoty guzik na szczęście ----------

function brush(ctx, f, s, i) {
  const back = i ? 1 : -1;
  ctx.save();
  ctx.translate(back * 30, -40);
  ctx.rotate(back * 0.34 + sway(f) * 0.08);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2b1c12';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.lineTo(0, -92);
  ctx.stroke();
  ctx.strokeStyle = '#a8794a';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // Druciana kula ze szczeciną
  for (const [r, w, color] of [[27, 3.4, '#14121f'], [25, 1.8, '#5b5970']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * TAU;
      ctx.moveTo(Math.cos(a) * 5, -98 + Math.sin(a) * 5);
      ctx.lineTo(Math.cos(a) * r, -98 + Math.sin(a) * r * 0.86);
    }
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, -98, 7, 0, TAU);
  paint(ctx, '#7c7f92', '#14121f', 2);
  ctx.restore();
}

function topHat(ctx, f, s, i, cx) {
  const dir = i ? -1 : 1;
  ctx.save();
  // Smuga sadzy na policzku i guzik, za który łapie się na szczęście
  ctx.fillStyle = 'rgba(14,12,26,.5)';
  ctx.beginPath();
  ctx.ellipse(cx + dir * 25, -70, 9, 4, -0.5 * dir, 0, TAU);
  ctx.ellipse(cx + dir * 19, -63, 5, 2.6, -0.5 * dir, 0, TAU);
  ctx.fill();
  for (const y of [-43, -24]) {
    ctx.beginPath();
    ctx.arc(cx * 0.4, y, 5.4, 0, TAU);
    paint(ctx, down(ctx, y - 5, y + 5, '#ffe9a6', '#e0a01c'), '#6d4708', 1.8);
    ctx.fillStyle = 'rgba(109,71,8,.8)';
    for (const k of [-1.6, 1.6]) { ctx.beginPath(); ctx.arc(cx * 0.4 + k, y, 0.9, 0, TAU); ctx.fill(); }
  }
  ctx.translate(0, -112);
  ctx.rotate(sway(f, 1) * 0.06 - dir * 0.09);
  ctx.beginPath();
  ctx.moveTo(-27, 0);
  ctx.bezierCurveTo(-24, -16, -27, -34, -31, -44);
  ctx.quadraticCurveTo(0, -52, 31, -44);
  ctx.bezierCurveTo(27, -34, 24, -16, 27, 0);
  ctx.closePath();
  const silk = ctx.createLinearGradient(-30, 0, 30, 0);
  silk.addColorStop(0, '#191724');
  silk.addColorStop(0.28, '#5d5a78');
  silk.addColorStop(0.45, '#262335');
  silk.addColorStop(1, '#12101b');
  paint(ctx, silk, '#07060d', 2.2);
  ctx.beginPath();
  ctx.moveTo(-26, -4);
  ctx.quadraticCurveTo(0, 4, 26, -4);
  ctx.lineTo(25.4, -14);
  ctx.quadraticCurveTo(0, -6, -25.4, -14);
  ctx.closePath();
  paint(ctx, '#c2304a', 'rgba(50,4,14,.8)', 1.4);
  ctx.beginPath();
  ctx.ellipse(0, 1, 46, 8.5, 0, 0, TAU);
  ctx.moveTo(26, -3);
  ctx.ellipse(0, -3, 26, 4.6, 0, 0, TAU, true);
  paint(ctx, down(ctx, -8, 10, '#3b3850', '#15131f'), '#07060d', 2);
  ctx.restore();
}

// ---------- Bandzior: maska na oczach i czapka w paski ----------

function mask(ctx, f, s, i, cx) {
  const dir = i ? 1 : -1;
  ctx.save();
  ctx.lineJoin = 'round';
  // Końce opaski powiewają z tyłu głowy
  for (const [len, y] of [[26, -84], [20, -76]]) {
    ctx.beginPath();
    ctx.moveTo(dir * 36, -90);
    ctx.quadraticCurveTo(dir * (46 + sway(f) * 4), y - 8, dir * (38 + len), y + sway(f) * 7);
    ctx.quadraticCurveTo(dir * 46, y + 5, dir * 37, -80);
    ctx.closePath();
    paint(ctx, '#23202e', '#0b0911', 1.6);
  }
  ctx.beginPath();
  ctx.moveTo(-38, -96);
  ctx.quadraticCurveTo(cx, -110, 38, -96);
  ctx.lineTo(39, -78);
  ctx.quadraticCurveTo(cx + 24, -66, cx + 7, -76);
  ctx.quadraticCurveTo(cx, -80, cx - 7, -76);
  ctx.quadraticCurveTo(cx - 24, -66, -39, -78);
  ctx.closePath();
  paint(ctx, down(ctx, -106, -68, '#3a3649', '#1b1824'), '#0b0911', 2);
  ctx.restore();
}

function beanie(ctx, f, s) {
  const t = sway(f) * 5;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-35, -106);
    ctx.bezierCurveTo(-36, -134, -17, -145, t, -145);
    ctx.bezierCurveTo(17 + t * 0.4, -145, 36, -134, 35, -106);
    ctx.quadraticCurveTo(0, -116, -35, -106);
    ctx.closePath();
  };
  ctx.save();
  shape();
  ctx.fillStyle = '#f6f1e6';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#23202e';
  ctx.lineWidth = 6.5;
  for (const y of [-112, -126, -140]) {
    ctx.beginPath();
    ctx.moveTo(-40, y);
    ctx.quadraticCurveTo(t, y - 11, 40, y);
    ctx.stroke();
  }
  ctx.restore();
  shape();
  ctx.strokeStyle = '#0b0911';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Zawinięty brzeg i trzydniowy zarost
  ctx.beginPath();
  ctx.moveTo(-38, -102);
  ctx.quadraticCurveTo(0, -115, 38, -102);
  ctx.quadraticCurveTo(41, -109, 37, -115);
  ctx.quadraticCurveTo(0, -128, -37, -115);
  ctx.quadraticCurveTo(-41, -109, -38, -102);
  ctx.closePath();
  paint(ctx, down(ctx, -126, -102, '#4b4660', '#25222f'), '#0b0911', 2);
  ctx.strokeStyle = 'rgba(255,255,255,.16)';
  ctx.lineWidth = 1.6;
  for (let k = -5; k <= 5; k++) {
    ctx.beginPath();
    ctx.moveTo(k * 6.6, -121.5 + k * k * 0.26);
    ctx.lineTo(k * 6.9, -110 + k * k * 0.28);
    ctx.stroke();
  }
  ctx.fillStyle = s.line;
  ctx.globalAlpha *= 0.45;
  for (let k = 0; k < 12; k++) {
    ctx.beginPath();
    ctx.arc(-16 + (k % 6) * 6.4 + (k > 5 ? 3 : 0), -52 + (k > 5 ? 6 : 0) - Math.abs((k % 6) - 2.5), 1.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- Zawiadowca: czerwona czapka, gwizdek i lizak do odprawiania pociągów ----------

function paddle(ctx, f, s, i) {
  const back = i ? 1 : -1;
  ctx.save();
  ctx.translate(back * 40, -34);
  ctx.rotate(back * 0.3 + sway(f) * 0.12);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2b1c12';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.lineTo(0, -52);
  ctx.stroke();
  ctx.strokeStyle = '#d8b98a';
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -72, 22, 0, TAU);
  paint(ctx, '#fffdf6', '#17301f', 2.2);
  ctx.beginPath();
  ctx.arc(0, -72, 16.5, 0, TAU);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#1f9a55';
  ctx.stroke();
  ctx.restore();
}

function stationCap(ctx, f, s, i, cx) {
  const dir = i ? -1 : 1; // daszek w stronę siatki
  ctx.save();
  // Gwizdek na sznurku
  const wx = cx * 0.5 + dir * 9 + sway(f) * 3;
  ctx.strokeStyle = '#ffd766';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-31, -58);
  ctx.quadraticCurveTo(-12, -36, wx, -33);
  ctx.quadraticCurveTo(18, -38, 31, -58);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(wx, -27, 6.4, 0, TAU);
  ctx.rect(wx + (dir > 0 ? 0 : -14), -33.4, 14, 6);
  ctx.fillStyle = '#e9edf5';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(wx, -27, 6.4, 0, TAU);
  paint(ctx, down(ctx, -33, -21, '#ffffff', '#9aa6bf'), '#2b3450', 1.6);
  ctx.beginPath();
  ctx.arc(wx, -27, 2, 0, TAU);
  ctx.fillStyle = '#2b3450';
  ctx.fill();

  ctx.translate(0, -111);
  ctx.rotate(sway(f, 1) * 0.05);
  ctx.beginPath(); // szerokie denko
  ctx.moveTo(-33, -9);
  ctx.bezierCurveTo(-52, -18, -47, -34, -24, -37);
  ctx.quadraticCurveTo(0, -41, 24, -37);
  ctx.bezierCurveTo(47, -34, 52, -18, 33, -9);
  ctx.closePath();
  paint(ctx, down(ctx, -38, -8, '#ff5a62', '#b3162f'), '#4a0413', 2.2);
  ctx.beginPath(); // otok
  ctx.moveTo(-34, 3);
  ctx.quadraticCurveTo(0, -7, 34, 3);
  ctx.lineTo(33.5, -11);
  ctx.quadraticCurveTo(0, -21, -33.5, -11);
  ctx.closePath();
  paint(ctx, '#8e1027', '#4a0413', 1.8);
  ctx.strokeStyle = '#ffd766';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-33, -1.5);
  ctx.quadraticCurveTo(0, -11.5, 33, -1.5);
  ctx.stroke();
  ctx.beginPath(); // daszek
  ctx.moveTo(-28, 1);
  ctx.quadraticCurveTo(dir * 8, -8, 28, 1);
  ctx.quadraticCurveTo(24 + dir * 6, 9, dir * 9, 9);
  ctx.quadraticCurveTo(-24 + dir * 6, 9, -28, 1);
  ctx.closePath();
  paint(ctx, down(ctx, -4, 9, '#4a4760', '#14121d'), '#07060d', 1.8);
  // Skrzydlate koło nad daszkiem
  ctx.beginPath();
  for (const k of [-1, 1]) {
    ctx.moveTo(k * 4, -22);
    ctx.quadraticCurveTo(k * 12, -31, k * 21, -29);
    ctx.quadraticCurveTo(k * 15, -20, k * 4, -18);
  }
  paint(ctx, '#ffd766', '#7a4d06', 1.2);
  ctx.beginPath();
  ctx.arc(0, -21, 5.6, 0, TAU);
  paint(ctx, '#fff0b8', '#7a4d06', 1.6);
  ctx.beginPath();
  ctx.arc(0, -21, 1.8, 0, TAU);
  ctx.fillStyle = '#7a4d06';
  ctx.fill();
  ctx.restore();
}

// ---------- Dzwonnik: dzwon na głowie i sznur ----------

function bell(ctx, f, s, i) {
  const back = i ? 1 : -1;
  const swing = sway(f);
  ctx.save();
  ctx.translate(0, -108);
  ctx.rotate(swing * 0.09);
  // Sznur od ucha dzwonu, z frędzlem
  const tx = back * 56 + swing * 13;
  ctx.lineCap = 'round';
  for (const [w, color] of [[6, '#4c2b12'], [3.4, '#e6c48c']]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.bezierCurveTo(back * 22, -66, back * 56, -46, tx, 6);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(tx - 5, 4);
  ctx.lineTo(tx + 5, 4);
  ctx.lineTo(tx + 8 + swing * 3, 24);
  ctx.lineTo(tx - 8 + swing * 3, 24);
  ctx.closePath();
  paint(ctx, '#d92b46', '#4a0413', 1.8);
  ctx.beginPath();
  ctx.arc(0, -47, 6, 0, TAU);
  ctx.moveTo(3, -47);
  ctx.arc(0, -47, 2.6, 0, TAU, true);
  paint(ctx, '#d99a24', '#5e3a06', 1.8);
  const brass = ctx.createLinearGradient(-46, 0, 46, 0);
  brass.addColorStop(0, '#a5660d');
  brass.addColorStop(0.26, '#ffe89a');
  brass.addColorStop(0.42, '#f0b32c');
  brass.addColorStop(0.8, '#b87411');
  brass.addColorStop(1, '#e8ab3a');
  ctx.beginPath();
  ctx.moveTo(-46, 5);
  ctx.bezierCurveTo(-34, -4, -31, -16, -28, -28);
  ctx.bezierCurveTo(-25, -40, -14, -43, 0, -43);
  ctx.bezierCurveTo(14, -43, 25, -40, 28, -28);
  ctx.bezierCurveTo(31, -16, 34, -4, 46, 5);
  ctx.quadraticCurveTo(0, -8, -46, 5);
  ctx.closePath();
  paint(ctx, brass, '#5e3a06', 2.4);
  ctx.strokeStyle = 'rgba(94,58,6,.65)';
  ctx.lineWidth = 2;
  for (const [y, w] of [[-29, 27], [-24.5, 28.5], [-6, 35]]) {
    ctx.beginPath();
    ctx.moveTo(-w, y);
    ctx.quadraticCurveTo(0, y - 8, w, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#7d4c08'; // gwiazdka odlana w mosiądzu
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const r = k % 2 ? 2.6 : 6.4;
    ctx.lineTo(Math.cos(a) * r, -18.5 + Math.sin(a) * r);
  }
  ctx.fill();
  ctx.restore();
}

// ---------- Lis: uszy, kita, biały pyszczek ----------

function foxTail(ctx, f, s, i, time) {
  const back = i ? 1 : -1;
  ctx.save();
  ctx.translate(back * 30, -14);
  ctx.rotate(back * (0.1 + Math.sin(time * 2.4) * 0.07) + sway(f) * 0.12);
  ctx.scale(back, 1);
  ctx.lineJoin = 'round';
  const tail = () => {
    ctx.beginPath();
    ctx.moveTo(-6, 6);
    ctx.bezierCurveTo(26, 14, 56, -4, 54, -40);
    ctx.bezierCurveTo(53, -58, 44, -70, 30, -82);
    ctx.bezierCurveTo(33, -62, 22, -50, 12, -38);
    ctx.bezierCurveTo(4, -28, -6, -18, -6, 6);
    ctx.closePath();
  };
  tail();
  paint(ctx, down(ctx, -82, 8, '#ff9a5c', '#d9562a', '#93300f'), s.line, 2.4);
  ctx.save();
  tail();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(8, -90);
  ctx.lineTo(66, -90);
  ctx.lineTo(62, -40);
  ctx.lineTo(50, -50);
  ctx.lineTo(43, -41);
  ctx.lineTo(34, -52);
  ctx.lineTo(24, -44);
  ctx.lineTo(16, -58);
  ctx.closePath();
  ctx.fillStyle = '#fff6ea';
  ctx.fill();
  ctx.restore();
  tail();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = s.line;
  ctx.stroke();
  ctx.restore();
}

function foxEars(ctx, f, s) {
  ctx.save();
  ctx.lineJoin = 'round';
  for (const k of [-1, 1]) {
    ctx.save();
    ctx.translate(k * 23, -114);
    ctx.rotate(k * 0.2 + sway(f) * 0.12);
    ctx.beginPath();
    ctx.moveTo(-15, 8);
    ctx.quadraticCurveTo(-13, -20, k * 3, -43);
    ctx.quadraticCurveTo(14, -20, 15, 8);
    ctx.closePath();
    paint(ctx, down(ctx, -43, 6, '#2c1a14', '#2c1a14', '#d9562a', '#d9562a'), s.line, 2.4);
    ctx.beginPath();
    ctx.moveTo(-7.5, 5);
    ctx.quadraticCurveTo(-6, -11, k * 1.5, -25);
    ctx.quadraticCurveTo(7, -11, 7.5, 5);
    ctx.closePath();
    ctx.fillStyle = '#ffd9bd';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function foxMuzzle(ctx, f, s, i, cx) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, -80);
  ctx.bezierCurveTo(cx + 13, -76, cx + 30, -76, cx * 0.4 + 36, -62);
  ctx.bezierCurveTo(cx * 0.4 + 31, -46, cx + 12, -38, cx * 0.7, -30);
  ctx.bezierCurveTo(cx - 12, -38, cx * 0.4 - 31, -46, cx * 0.4 - 36, -62);
  ctx.bezierCurveTo(cx - 30, -76, cx - 13, -76, cx, -80);
  ctx.closePath();
  ctx.fillStyle = down(ctx, -80, -30, '#fffaf2', '#ffe9d2');
  ctx.fill();
  ctx.restore();
}

function foxNose(ctx, f, s, i, cx) {
  foxEars(ctx, f, s);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - 6.5, -76);
  ctx.quadraticCurveTo(cx, -80, cx + 6.5, -76);
  ctx.quadraticCurveTo(cx + 4, -69, cx, -68.5);
  ctx.quadraticCurveTo(cx - 4, -69, cx - 6.5, -76);
  paint(ctx, '#23151a', '#0d0608', 1.4);
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath();
  ctx.ellipse(cx - 2, -75.4, 2, 1.1, -0.3, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(77,22,5,.75)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const k of [-1, 1]) for (const [y, e] of [[-66, -69], [-61, -59]]) { ctx.moveTo(cx + k * 17, y); ctx.lineTo(cx + k * 35, e); }
  ctx.stroke();
  ctx.restore();
}

// ---------- Pani Zima: płaszcz obszyty futrem i korona z lodu ----------

function cloak(ctx, f, s, i, time) {
  const t = sway(f) * 5;
  const wave = Math.sin(time * 1.6) * 2;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-30, -104);
  ctx.bezierCurveTo(-56, -86, -58 - t, -40, -72 - t + wave, 0);
  ctx.quadraticCurveTo(0, 5, 72 - t + wave, 0);
  ctx.bezierCurveTo(58 - t, -40, 56, -86, 30, -104);
  ctx.closePath();
  paint(ctx, down(ctx, -104, 0, '#6d8fe0', '#4a5fc0', '#8fd3ff'), '#1f2a70', 2.4);
  ctx.strokeStyle = 'rgba(255,255,255,.45)';
  ctx.lineWidth = 1.6;
  for (const k of [-1, 1]) for (const x of [54, 62]) {
    ctx.beginPath();
    ctx.moveTo(k * 42, -76);
    ctx.quadraticCurveTo(k * (x - 6) - t * 0.6, -36, k * x - t + wave, -6);
    ctx.stroke();
  }
  // Futro na dole i przy szyi
  for (let k = 0; k <= 12; k++) {
    ctx.beginPath();
    ctx.arc(-70 - t + wave + k * 11.7, -3 + Math.sin(k * 2.1) * 1.4, 8, 0, TAU);
    paint(ctx, '#ffffff', 'rgba(80,90,170,.4)', 1.4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-68 - t + wave, -7, 136, 7);
  ctx.restore();
}

/** Korona z lodu. Nosi ją też gracz, który pokonał Panią Zimę. */
export function crown(ctx, f, s) {
  const spikes = [[-31, 24, -0.42], [-17, 34, -0.2], [0, 46, 0], [17, 34, 0.2], [31, 24, 0.42]];
  ctx.save();
  ctx.translate(0, -110);
  ctx.rotate(sway(f, 1) * 0.05);
  ctx.lineJoin = 'round';
  for (const [x, h, lean] of spikes) {
    ctx.save();
    ctx.translate(x, -4 + Math.abs(x) * 0.16);
    ctx.rotate(lean);
    ctx.beginPath();
    ctx.moveTo(-7.5, 4);
    ctx.lineTo(-5.5, -h * 0.62);
    ctx.lineTo(0, -h);
    ctx.lineTo(5.5, -h * 0.62);
    ctx.lineTo(7.5, 4);
    ctx.closePath();
    paint(ctx, down(ctx, -h, 4, '#ffffff', '#bfeaff', '#6fb4f2'), '#28508f', 2);
    ctx.fillStyle = 'rgba(255,255,255,.75)'; // ścianka kryształu
    ctx.beginPath();
    ctx.moveTo(-5, 2);
    ctx.lineTo(-3.8, -h * 0.6);
    ctx.lineTo(0, -h + 2);
    ctx.lineTo(-0.6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(-37, 6);
  ctx.quadraticCurveTo(0, -9, 37, 6);
  ctx.lineTo(35.5, -5);
  ctx.quadraticCurveTo(0, -20, -35.5, -5);
  ctx.closePath();
  paint(ctx, down(ctx, -16, 6, '#f4fbff', '#9cc9f5'), '#28508f', 2);
  for (const [x, y, c] of [[-22, -4, '#8fe3ff'], [0, -9.5, '#ff8fb8'], [22, -4, '#8fe3ff']]) {
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + 4.4, y);
    ctx.lineTo(x, y + 5);
    ctx.lineTo(x - 4.4, y);
    ctx.closePath();
    paint(ctx, c, '#28508f', 1.4);
  }
  ctx.restore();
}

function winterFace(ctx, f, s, i, cx) {
  crown(ctx, f, s);
  ctx.save();
  // Rzęsy i szron na policzkach
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (f.blink >= 0 && f.mood <= 0) {
    for (const k of [-1, 1]) for (const [a, l] of [[-0.95, 7], [-0.55, 8], [-0.15, 7]]) {
      const x = cx + k * (13 + Math.cos(a) * 10);
      const y = -88 + Math.sin(a) * 12.5;
      ctx.moveTo(x, y);
      ctx.lineTo(x + k * Math.cos(a) * l, y + Math.sin(a) * l);
    }
  }
  ctx.stroke();
  ctx.lineWidth = 1.7;
  ctx.strokeStyle = 'rgba(255,255,255,.95)';
  for (const [x, y, r] of [[-25, -66, 5.5], [25, -66, 5.5]]) {
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3 + 0.3;
      ctx.moveTo(cx + x - Math.cos(a) * r, y - Math.sin(a) * r);
      ctx.lineTo(cx + x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** back: za ciałem, under: na ciele, pod oczami i ustami, front: na wierzchu */
export const MASTER_COSTUMES = {
  kominiarz: { back: brush, front: topHat },
  bandzior: { under: mask, front: beanie },
  zawiadowca: { back: paddle, front: stationCap },
  dzwonnik: { front: bell },
  lis: { back: foxTail, under: foxMuzzle, front: foxNose },
  zima: { back: cloak, front: winterFace },
  crown: { front: crown },
};
