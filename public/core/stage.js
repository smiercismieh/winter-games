/**
 * Płótno na cały ekran. Świat gry ma stały rozmiar i zawsze mieści się w kadrze,
 * a to, co wystaje poza niego (szersze lub wyższe okno), gra wypełnia tłem.
 */
export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.view = null;
    this.world = { w: 1200, h: 675 };
    this.region = () => ({ top: 0, bottom: innerHeight });
    this.dirty = true;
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
    const dpr = Math.min(2, devicePixelRatio || 1);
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
    const scale = Math.min(vw / this.world.w, rh / this.world.h);
    const ox = (vw - this.world.w * scale) / 2;
    const oy = top + (rh - this.world.h * scale) * 0.75; // nadmiar wysokości oddajemy niebu
    this.cam = {
      px: scale * dpr, x: ox * dpr, y: oy * dpr, w, h,
      left: -ox / scale, right: (vw - ox) / scale, top: -oy / scale, bottom: (vh - oy) / scale,
    };
    this.view?.resize(this.cam);
  }

  draw(state, frame) {
    if (this.dirty) this.layout();
    const { ctx, cam } = this;
    ctx.setTransform(cam.px, 0, 0, cam.px, cam.x, cam.y);
    this.view.draw(ctx, state, { ...frame, cam });
  }
}
