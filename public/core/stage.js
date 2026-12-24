const QUALITY = [1, 0.75, 0.55];
const SLOW_MS = 19.5; // poniżej ok. 51 klatek na sekundę
const WINDOW = 75;

/**
 * Płótno na cały ekran. Świat gry ma stały rozmiar i zawsze mieści się w kadrze razem z marginesem
 * po bokach (`WORLD.margin`), a to, co wystaje poza niego, gra wypełnia tłem.
 * Gdy urządzenie nie nadąża, zmniejsza się rozdzielczość płótna, nie płynność.
 */
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.view = null;
    this.world = { w: 1200, h: 675 };
    this.region = () => ({ top: 0, bottom: innerHeight });
    this.dirty = true;
    this.level = 0;
    this.fps = 60;
    this.samples = [];
    this.trial = null;
    addEventListener('resize', () => { this.dirty = true; });
  }

  show(view, world, region) {
    this.view = view;
    this.world = world;
    this.region = region ?? (() => ({ top: 0, bottom: innerHeight }));
    this.dirty = true;
  }

  layout() {
    this.dirty = false;
    const dpr = Math.min(2, devicePixelRatio || 1) * QUALITY[this.level];
    const vw = innerWidth;
    const vh = innerHeight;
    const w = Math.round(vw * dpr);
    const h = Math.round(vh * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const { top, bottom } = this.region();
    const rh = Math.max(120, bottom - top);
    const scale = Math.min(vw / (this.world.w + 2 * (this.world.margin ?? 0)), rh / this.world.h);
    const ox = (vw - this.world.w * scale) / 2;
    const oy = top + (rh - this.world.h * scale) * 0.75; // nadmiar wysokości oddajemy niebu
    this.cam = {
      px: scale * dpr, x: ox * dpr, y: oy * dpr, w, h,
      left: -ox / scale, right: (vw - ox) / scale, top: -oy / scale, bottom: (vh - oy) / scale,
    };
    // Napisy z wynikiem trzymają się boiska, nie krawędzi okna
    const root = document.documentElement.style;
    root.setProperty('--court-left', `${Math.max(0, ox)}px`);
    root.setProperty('--court-right', `${Math.max(0, ox)}px`);
    this.view?.resize(this.cam);
  }

  /** Wołane co klatkę z czasem od poprzedniej. Dobiera rozdzielczość do możliwości urządzenia. */
  measure(ms) {
    if (ms > 250) { this.samples.length = 0; return; } // karta była w tle
    this.samples.push(ms);
    if (this.samples.length < WINDOW) return;
    const median = this.samples.sort((a, b) => a - b)[WINDOW >> 1];
    this.samples = [];
    this.fps = Math.round(1000 / median);
    if (this.trial) {
      // Niższa jakość nic nie dała (np. ekran 30 Hz albo tryb oszczędzania): wracamy do ładnego obrazu.
      if (median > this.trial.before * 0.88) { this.setLevel(this.trial.from); this.locked = true; }
      this.trial = null;
    } else if (!this.locked && median > SLOW_MS && this.level < QUALITY.length - 1) {
      this.trial = { from: this.level, before: median };
      this.setLevel(this.level + 1);
    }
  }

  setLevel(level) {
    this.level = level;
    this.dirty = true;
  }

  draw(state, frame) {
    if (this.dirty) this.layout();
    const { ctx, cam } = this;
    ctx.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    this.view.draw(ctx, state, { ...frame, cam });
  }
}
