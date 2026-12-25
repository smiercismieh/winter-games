// Etap filmowy: bierze gotowe płótno gry i na karcie graficznej dodaje niebo, światła, poświatę,
// fale uderzeniowe, ruch kamery i kolory. Bez WebGL2 gra wygląda skromniej, ale działa tak samo.
import * as shaders from './shaders.js';

const LEVELS = 5;
const SKY = { dusk: 1, polar: 2, day: 3, dawn: 4, night: 5 };
const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Opis nastroju jednej gry. Widok tworzy go raz, a w draw() dokłada światła na bieżącą klatkę.
 * Kolory to [r, g, b], gdzie 1 to pełna jasność; wartości powyżej 1 świecą.
 */
export class Look {
  constructor(spec = {}) {
    Object.assign(this, {
      sky: null, horizon: 400, sun: [0, 0, 0, 0], ambient: [1, 1, 1], peak: 0.9, bloom: 0.8, threshold: 1, mist: [0, 0, 0, 0], mistColor: [1, 1, 1], glint: 0, cloud: 0,
      beam: [0, 0, 0, 1], beamColor: [1, 1, 1], shadows: [0, 0, 0], highlights: [0, 0, 0], saturation: 1.06, contrast: 1.04, vignette: 0.24, grain: 0.022,
    }, spec);
    this.lights = [];
    this.flashes = [];
    this.waves = [];
    this.shake = 0;
    this.zoom = 1;
    this.focus = null; // { x, y, zoom }: kamera powoli do tego dąży
    this.spot = null;
    this.tilt = 0;
    this.split = 0;
    this.blink = [1, 1, 1, 0];
    this.time = 0;
  }

  /** Światło na tę jedną klatkę, najwyżej 64, więc najważniejsze dodawaj najpierw. flat > 1 spłaszcza je w pionie, np. na podłodze widzianej z ukosa. */
  light(x, y, r, color, k = 1, flat = 1) {
    if (this.lights.length < 64) this.lights.push([x, y, r, k, color[0], color[1], color[2], flat]);
  }

  /** Błysk, który sam gaśnie. */
  flash(x, y, r, color, k = 1, life = 0.35) { this.flashes.push({ x, y, r, color, k, life, age: 0 }); }

  /** Fala uderzeniowa zniekształcająca obraz. */
  wave(x, y, k = 1, reach = 260) {
    if (calm) return;
    if (this.waves.length >= 4) this.waves.shift();
    this.waves.push({ x, y, k, reach, age: 0 });
  }

  /** Szarpnięcie kamery, 0-1. */
  jolt(k) {
    if (calm) return;
    this.shake = Math.min(1, Math.max(this.shake, k));
    this.split = Math.max(this.split, k * 0.006);
  }

  /** Krótkie zbliżenie w stronę zdarzenia. */
  punch(k, x, y) {
    if (calm) return;
    this.zoom += k;
    this.spot = { x, y };
  }

  /** Kamera zostaje przy tym miejscu, dopóki nie dostanie null. */
  follow(x, y, zoom) { this.focus = calm || x === null ? null : { x, y, zoom }; }

  screen(color, k) { if (!calm) this.blink = [...color, k]; }

  /** Woła Stage przed rysowaniem klatki. */
  begin(dt) {
    this.time += dt;
    this.lights.length = 0;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.split = Math.max(0, this.split - dt * 0.012);
    this.blink[3] = Math.max(0, this.blink[3] - dt * 2.2);
    const goal = this.focus?.zoom ?? 1;
    this.zoom += (goal - this.zoom) * (1 - Math.exp(-dt * (this.focus ? 2.2 : 6)));
    if (this.focus) {
      this.spot ??= { x: this.focus.x, y: this.focus.y };
      this.spot.x += (this.focus.x - this.spot.x) * (1 - Math.exp(-dt * 4));
      this.spot.y += (this.focus.y - this.spot.y) * (1 - Math.exp(-dt * 4));
    }
    this.flashes = this.flashes.filter((f) => (f.age += dt) < f.life);
    for (const f of this.flashes) this.light(f.x, f.y, f.r * (0.75 + 0.4 * (f.age / f.life)), f.color, f.k * (1 - f.age / f.life) ** 1.6);
    this.waves = this.waves.filter((w) => (w.age += dt) < 0.62);
  }

  /** Przesunięcie kadru w jednostkach świata. */
  get sway() {
    const k = this.shake * this.shake * 9;
    return k < 0.01 ? [0, 0] : [Math.sin(this.time * 71) * k, Math.cos(this.time * 63) * k * 0.8];
  }
}

export class Cinema {
  /** Zwraca null, gdy przeglądarka nie ma WebGL2. */
  static create(canvas) {
    try {
      const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
      return gl && new Cinema(canvas, gl);
    } catch (e) {
      console.warn('Bez etapu filmowego:', e);
      return null;
    }
  }

  constructor(canvas, gl) {
    this.canvas = canvas;
    this.gl = gl;
    this.lost = false;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.setup(); this.lost = false; });
    this.setup();
  }

  setup() {
    const { gl } = this;
    this.deep = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.programs = Object.fromEntries(['LIGHTS', 'COMPOSE', 'BRIGHT', 'DOWN', 'UP', 'FINAL'].map((k) => [k, this.program(shaders[k])]));
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.scene = this.texture();
    this.targets = null;
  }

  program(fragment) {
    const { gl } = this;
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, shaders.VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'at');
    gl.linkProgram(p);
    const at = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0;
    for (let i = 0; i < n; i++) {
      const { name } = gl.getActiveUniform(p, i);
      at[name.replace('[0]', '')] = gl.getUniformLocation(p, name);
    }
    return { p, at };
  }

  texture() {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }

  target(w, h) {
    const { gl } = this;
    const t = this.texture();
    if (this.deep) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (this.deep && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      this.deep = false;
      gl.deleteTexture(t);
      gl.deleteFramebuffer(f);
      return this.target(w, h);
    }
    return { t, f, w, h };
  }

  resize(w, h) {
    if (this.canvas.width === w && this.canvas.height === h && this.targets) return;
    this.canvas.width = w;
    this.canvas.height = h;
    const { gl } = this;
    if (this.targets) for (const x of [this.targets.full, this.targets.light, ...this.targets.glow]) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); }
    const part = (n) => this.target(Math.max(2, Math.round(w / n)), Math.max(2, Math.round(h / n)));
    this.targets = { full: part(1), light: part(4), glow: Array.from({ length: LEVELS }, (_, i) => part(2 ** (i + 2))) };
  }

  use(name, target, values, textures = {}) {
    const { gl } = this;
    const { p, at } = this.programs[name];
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.f ?? null);
    gl.viewport(0, 0, target?.w ?? this.canvas.width, target?.h ?? this.canvas.height);
    let unit = 0;
    for (const [key, t] of Object.entries(textures)) {
      if (!at[key]) continue;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(at[key], unit++);
    }
    for (const [key, v] of Object.entries(values)) {
      const loc = at[key];
      if (!loc) continue;
      if (typeof v === 'number') (key === 'sky' || key === 'count' ? gl.uniform1i(loc, v) : gl.uniform1f(loc, v));
      else if (key === 'spot' || key === 'tint' || key === 'wave') gl.uniform4fv(loc, v);
      else gl[`uniform${v.length}fv`](loc, v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  render(source, look, cam) {
    const { gl, targets } = this;
    if (this.lost || !targets) return false;
    const { width: w, height: h } = this.canvas;
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.scene);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

    const unit = this.deep ? 1 : 0.5;
    const base = { unit, time: look.time % 3600, cam: [cam.x, cam.y, cam.px], size: [w, h] };
    const spot = new Float32Array(256);
    const tint = new Float32Array(256);
    look.lights.forEach(([x, y, r, k, cr, cg, cb, flat], i) => { spot.set([x, y, r, k], i * 4); tint.set([cr, cg, cb, flat], i * 4); });
    this.use('LIGHTS', targets.light, { ...base, ambient: look.ambient, peak: look.peak, count: look.lights.length, spot, tint });
    this.use('COMPOSE', targets.full, {
      ...base, sky: SKY[look.sky] ?? 0, horizon: look.horizon, sun: look.sun, view: [cam.left, cam.top, cam.right, cam.bottom],
      mist: look.mist, mistColor: look.mistColor, glint: look.glint, cloud: look.cloud, beam: look.beam, beamColor: look.beamColor,
    }, { scene: this.scene, light: targets.light.t });

    const [first, ...rest] = targets.glow;
    this.use('BRIGHT', first, { unit, threshold: look.threshold, texel: [1 / w, 1 / h] }, { source: targets.full.t });
    let from = first;
    for (const to of rest) { this.use('DOWN', to, { unit, texel: [1 / from.w, 1 / from.h] }, { source: from.t }); from = to; }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = LEVELS - 1; i > 0; i--) this.use('UP', targets.glow[i - 1], { unit, gain: 0.85, texel: [1 / targets.glow[i].w, 1 / targets.glow[i].h] }, { source: targets.glow[i].t });
    gl.disable(gl.BLEND);

    const wave = new Float32Array(16);
    look.waves.forEach((q, i) => { const k = q.age / 0.62; wave.set([q.x, q.y, q.reach * (1 - (1 - k) ** 2.4), q.k * (1 - k) ** 1.4], i * 4); });
    const lens = this.lens(look, cam, w, h);
    this.use('FINAL', null, {
      ...base, bloom: look.bloom, lens: [lens.x / w, 1 - lens.y / h, lens.zoom, look.tilt], jolt: [(lens.sx * cam.px) / w, (-lens.sy * cam.px) / h], wave, split: look.split + 0.0009,
      shadows: look.shadows, highlights: look.highlights, grade: [look.saturation, look.contrast, look.vignette, look.grain], flash: look.blink,
    }, { source: targets.full.t, glow: first.t });
    return true;
  }

  /** Kamera w pikselach płótna. Ten sam opis służy napisom rysowanym nad obrazem. */
  lens(look, cam, w, h) {
    const [sx, sy] = look.sway;
    // Przy wstrząsie minimalne zbliżenie, żeby brzeg kadru nie wyszedł na wierzch
    const zoom = Math.max(1, look.zoom) + look.shake * look.shake * 0.02;
    const x = look.spot ? Math.max(0, Math.min(w, look.spot.x * cam.px + cam.x)) : w / 2;
    const y = look.spot ? Math.max(0, Math.min(h, look.spot.y * cam.px + cam.y)) : h / 2;
    return { x, y, zoom, sx, sy };
  }
}
