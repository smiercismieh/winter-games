// Napis z menu: ciepłe litery z czapami śniegu i soplami. Rysowany raz, śnieg liczy się z kształtu liter.
import { seeded } from './fx.js';

export async function drawLogo(canvas, text) {
  const size = 200; // wysokość liter w pikselach obrazka, wyświetlany jest mniejszy
  const font = `900 ${size}px Grandstander`;
  await document.fonts?.load(font, text).catch(() => {});
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.font = font;
  const letters = [...text].map((ch) => ({ ch, w: g.measureText(ch).width - 7 }));
  const total = letters.reduce((s, l) => s + l.w, 0);
  const [W, H] = [Math.ceil(total + 130), 300];
  canvas.width = W;
  canvas.height = H;
  const rand = seeded(12);
  let x = 65;
  for (const [i, l] of letters.entries()) { l.x = x + l.w / 2; l.y = 176 + Math.sin(i * 1.9) * 7; l.a = Math.sin(i * 2.7) * 0.045; x += l.w; }
  const each = (ctx, paint) => {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const l of letters) { ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.a); paint(l.ch); ctx.restore(); }
  };

  // Same litery, z których odczytamy górne krawędzie
  each(g, (ch) => g.fillText(ch, 0, 0));
  const { data } = g.getImageData(0, 0, W, H);
  const solid = (px, py) => py >= 0 && py < H && data[(py * W + px) * 4 + 3] > 128;
  g.clearRect(0, 0, W, H);

  g.strokeStyle = 'rgba(16,22,58,.4)';
  g.lineWidth = 54;
  each(g, (ch) => g.strokeText(ch, 0, 12));
  g.strokeStyle = '#141d3d';
  g.lineWidth = 40;
  each(g, (ch) => g.strokeText(ch, 0, 7));
  each(g, (ch) => {
    g.fillStyle = '#a3243d';
    g.fillText(ch, 0, 9);
    const fill = g.createLinearGradient(0, -80, 0, 74);
    fill.addColorStop(0, '#fff3c4');
    fill.addColorStop(0.42, '#ffc24a');
    fill.addColorStop(0.75, '#ff7a4f');
    fill.addColorStop(1, '#f0466a');
    g.fillStyle = fill;
    g.fillText(ch, 0, 0);
  });

  // Śnieg kładzie się na każdej krawędzi, nad którą jest wolne miejsce
  let run = [];
  const flush = () => {
    if (run.length > 16) {
      const last = run.length - 1;
      const up = (i) => 12 * Math.sin((Math.PI * Math.min(i, last - i, 16)) / 32) ** 0.7;
      const deep = run.map((_, i) => 6 + 5 * Math.sin(i * 0.17 + run[0][0]) + 3 * Math.sin(i * 0.41));
      for (const [color, dy, more] of [['rgba(92,116,196,.55)', 5, 2], ['#ffffff', 0, 0]]) {
        g.fillStyle = color;
        g.beginPath();
        run.forEach(([px, py], i) => g.lineTo(px, py - up(i) + dy));
        for (let i = last; i >= 0; i--) g.lineTo(run[i][0], run[i][1] + Math.max(0, deep[i]) * Math.min(1, Math.min(i, last - i) / 8) + dy + more);
        g.fill();
      }
      // Sople
      for (let i = 14; i < last - 12; i += 18 + rand() * 30) {
        const [px, py] = run[Math.floor(i)];
        const long = 12 + rand() * 20;
        const ice = g.createLinearGradient(0, py, 0, py + long + 8);
        ice.addColorStop(0, '#ffffff');
        ice.addColorStop(1, 'rgba(178,222,255,.75)');
        g.fillStyle = ice;
        g.beginPath(); g.moveTo(px - 5, py + 5); g.lineTo(px + 5, py + 5); g.lineTo(px, py + 8 + long); g.fill();
      }
    }
    run = [];
  };
  for (let px = 0; px < W; px++) {
    let py = 0;
    while (py < 190 && !solid(px, py)) py++;
    if (py >= 190) { flush(); continue; }
    if (run.length && Math.abs(run.at(-1)[1] - py) > 2) flush();
    run.push([px, py]);
  }
  flush();
}
