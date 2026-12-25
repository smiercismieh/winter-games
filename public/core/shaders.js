// Shadery etapu filmowego (cinema.js). Współrzędne świata są te same co w grze: y rośnie w dół.
export const VERTEX = `#version 300 es
in vec2 at;
out vec2 uv;
void main() { uv = at * 0.5 + 0.5; gl_Position = vec4(at, 0.0, 1.0); }`;

const HEAD = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform float unit; // 0.5, gdy bufor nie mieści jasności powyżej 1
`;

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return s;
}
`;

const WORLD = `
uniform vec3 cam; // przesunięcie x, y i liczba pikseli na jednostkę świata
uniform vec2 size;
vec2 world() { return (vec2(uv.x, 1.0 - uv.y) * size - cam.xy) / cam.z; }
`;

/** Mapa świateł, liczona w ćwiartce rozdzielczości. */
export const LIGHTS = `${HEAD}${WORLD}
uniform vec3 ambient;
uniform float peak; // o ile światło może przekroczyć pełną jasność
uniform int count;
uniform vec4 spot[64]; // x, y, promień, siła
uniform vec4 tint[64]; // kolor i spłaszczenie w pionie
void main() {
  vec2 w = world();
  vec3 c = ambient;
  for (int i = 0; i < 64; i++) {
    if (i >= count) break;
    vec2 d = (w - spot[i].xy) / spot[i].z;
    d.y *= tint[i].w;
    float q = max(0.0, 1.0 - dot(d, d));
    c += tint[i].rgb * spot[i].w * q * q * (0.35 + 0.65 * q);
  }
  // Nakładające się światła nie wypalają obrazu: jasność się wysyca, a barwa zostaje
  float top = max(c.r, max(c.g, c.b));
  c *= (min(top, 0.9) + (1.0 - exp(-max(top - 0.9, 0.0) / (0.1 + peak))) * (0.1 + peak)) / max(top, 0.001);
  color = vec4(c * unit * 0.5, 1.0);
}`;

/** Tła liczone na bieżąco. Rysują się wszędzie tam, gdzie płótno gry jest przezroczyste. */
const SKIES = `
uniform int sky;
uniform float horizon;
uniform vec4 sun; // x, y, promień tarczy, moc
uniform vec4 view; // lewo, góra, prawo, dół

vec3 stars(vec2 w, float amount) {
  vec3 s = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float cell = k == 0 ? 17.0 : 41.0;
    vec2 g = floor(w / cell), f = fract(w / cell) - 0.5;
    float r = hash(g + float(k) * 17.0);
    if (r > (k == 0 ? 0.86 : 0.8)) {
      vec2 o = (vec2(hash(g + 3.1), hash(g + 9.7)) - 0.5) * 0.7;
      float d = length(f - o) * cell;
      float tw = 0.55 + 0.45 * sin(time * (1.0 + r * 3.0) + r * 60.0);
      float big = k == 0 ? 0.7 : 1.25;
      s += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), hash(g + 5.0)) * (smoothstep(big + 0.9, 0.0, d) + (k == 1 ? 0.22 * smoothstep(7.0, 0.0, d) : 0.0)) * tw * (k == 0 ? 0.7 : 1.5);
    }
  }
  return s * amount;
}

vec3 disc(vec2 w, vec3 face, vec3 glow) {
  float d = length(w - sun.xy);
  vec3 c = face * smoothstep(sun.z + 1.2, sun.z - 1.2, d) * sun.w;
  return c + glow * (0.55 * exp(-d / (sun.z * 1.6)) + 0.32 * exp(-d / (sun.z * 6.0)));
}

/** Zmierzch: rozgrzany horyzont, wysokie chmury łapiące ostatnie światło, spadająca gwiazda. */
vec3 dusk(vec2 w) {
  float h = clamp((horizon - w.y) / (horizon - view.y), 0.0, 1.0);
  vec3 c = mix(vec3(1.25, 0.56, 0.3), vec3(0.86, 0.33, 0.42), smoothstep(0.0, 0.14, h));
  c = mix(c, vec3(0.42, 0.22, 0.52), smoothstep(0.1, 0.36, h));
  c = mix(c, vec3(0.12, 0.14, 0.42), smoothstep(0.3, 0.66, h));
  c = mix(c, vec3(0.03, 0.05, 0.2), smoothstep(0.6, 1.0, h));
  c += stars(w, smoothstep(0.32, 0.75, h));
  vec2 q = vec2(w.x * 0.0021 + time * 0.008, (w.y - horizon) * 0.0088);
  float f = fbm(q + 0.7 * vec2(fbm(q * 1.7 + 3.0), fbm(q * 1.7 - time * 0.01)));
  float under = fbm(q + vec2(0.02, 0.16) + 0.7 * vec2(fbm(q * 1.7 + 3.0), 0.4));
  float cover = smoothstep(0.4, 0.66, f) * smoothstep(0.02, 0.16, h) * smoothstep(1.0, 0.45, h);
  vec3 lit = mix(vec3(1.4, 0.62, 0.4), vec3(0.72, 0.3, 0.6), smoothstep(0.08, 0.6, h));
  vec3 cloud = mix(lit, vec3(0.16, 0.12, 0.36), smoothstep(0.3, 0.62, under));
  c = mix(c, cloud, cover * 0.9);
  c += disc(w, vec3(1.7, 1.62, 1.4), vec3(0.5, 0.52, 0.75)) * (1.0 - cover * 0.5);
  float beat = fract(time / 11.0);
  vec2 a = vec2(mix(view.x, view.z, hash(vec2(floor(time / 11.0), 2.0))), view.y + 40.0 + 90.0 * hash(vec2(floor(time / 11.0), 5.0)));
  vec2 dir = normalize(vec2(-0.86, 0.36));
  float head = beat * 5200.0;
  vec2 r = w - a;
  float along = dot(r, dir), off = abs(dot(r, vec2(-dir.y, dir.x)));
  c += vec3(1.3, 1.25, 1.1) * smoothstep(head - 240.0, head, along) * step(along, head) * smoothstep(2.4, 0.0, off) * step(head, 900.0) * smoothstep(900.0, 500.0, head);
  return c;
}

vec3 curtain(vec2 w, float shift, float scale) {
  float x = w.x * 0.0016 * scale + shift;
  float fold = fbm(vec2(x * 1.3 + time * 0.03, time * 0.045 + shift)) * 2.0 - 1.0;
  float base = view.y + (horizon - view.y) * (0.7 + 0.22 * sin(x * 2.1 + time * 0.07) + 0.3 * fold);
  float up = (base - w.y) / (horizon - view.y);
  float ray = 0.45 + 0.55 * noise(vec2(x * 34.0 + fold * 9.0, time * 0.32)) * noise(vec2(x * 90.0 - time * 0.3, 2.0)) * 2.2;
  float body = smoothstep(-0.03, 0.05, up) * exp(-max(0.0, up) * 2.5) * ray;
  vec3 hue = mix(vec3(0.12, 1.3, 0.62), vec3(0.1, 0.7, 1.15), smoothstep(0.05, 0.4, up));
  hue = mix(hue, vec3(0.85, 0.2, 1.05), smoothstep(0.3, 0.9, up + fold * 0.18));
  return hue * body;
}

vec3 polarSky(vec2 w) {
  float h = clamp((horizon - w.y) / (horizon - view.y), 0.0, 1.0);
  vec3 c = mix(vec3(0.16, 0.42, 0.56), vec3(0.05, 0.13, 0.33), smoothstep(0.0, 0.4, h));
  c = mix(c, vec3(0.015, 0.03, 0.13), smoothstep(0.3, 1.0, h));
  c += stars(w, smoothstep(0.1, 0.5, h));
  c += curtain(w, 0.0, 1.0) * 0.95 + curtain(w + vec2(300.0, -22.0), 4.7, 1.35) * 0.6;
  return c + disc(w, vec3(1.8, 1.74, 1.5), vec3(0.42, 0.5, 0.66));
}

/** Noc polarna: zorza i morze, w którym odbija się niebo. */
vec3 polar(vec2 w) {
  if (w.y < horizon) return polarSky(w);
  float z = (w.y - horizon) / (view.w - horizon); // 0 daleko, 1 blisko
  float near = 0.12 + z;
  vec2 p = vec2((w.x - 680.0) / near * 0.0052, 3.2 / near);
  float a = fbm(p * vec2(1.0, 2.6) + vec2(time * 0.11, time * 0.42));
  float b = fbm(p * vec2(2.3, 5.4) - vec2(time * 0.16, time * 0.3));
  float slope = (a - 0.48) + (b - 0.48) * 0.6;
  vec2 m = vec2(w.x + slope * 190.0 * (0.3 + z), horizon - (w.y - horizon) * 0.42 - abs(slope) * 90.0 * z);
  m.y = max(view.y + 2.0, m.y);
  vec3 mirror = polarSky(m);
  vec3 deep = mix(vec3(0.05, 0.22, 0.36), vec3(0.012, 0.075, 0.19), z);
  vec3 c = mix(deep, mirror, 0.62 * (1.0 - z * 0.62));
  c += vec3(0.1, 0.32, 0.42) * smoothstep(0.14, 0.42, slope) * (0.35 + z);
  float path = exp(-abs(w.x - sun.x) / (26.0 + z * 190.0));
  c += vec3(1.5, 1.4, 1.1) * path * smoothstep(0.1, 0.34, slope + 0.05) * (0.3 + 0.6 * (1.0 - z));
  return c;
}

/** Mroźny, słoneczny dzień z kłębiastymi chmurami. */
vec3 day(vec2 w) {
  float h = clamp((horizon - w.y) / (horizon - view.y), 0.0, 1.0);
  vec3 c = mix(vec3(0.98, 0.86, 0.72), vec3(0.56, 0.78, 0.96), smoothstep(0.0, 0.32, h));
  c = mix(c, vec3(0.1, 0.36, 0.78), smoothstep(0.25, 1.0, h));
  vec2 q = vec2(w.x * 0.0026 + time * 0.012, (w.y - horizon) * 0.0062 / (0.55 + h));
  float warp = fbm(q * 2.1 + 5.0);
  float f = fbm(q + 0.55 * warp);
  vec2 to = normalize(sun.xy - w + 0.01) * vec2(0.055, 0.1);
  float lit = clamp((f - fbm(q + to + 0.55 * warp)) * 3.6 + 0.62, 0.0, 1.0);
  float cover = smoothstep(0.5, 0.7, f) * smoothstep(0.0, 0.16, h);
  vec3 cloud = mix(vec3(0.56, 0.66, 0.86), vec3(1.12, 1.05, 0.97), lit);
  c = mix(c, cloud, cover * 0.94);
  return c + disc(w, vec3(2.0, 1.85, 1.45), vec3(0.72, 0.52, 0.24)) * (1.0 - cover * 0.35);
}

/** Świt w górach: złoty pas nad morzem mgieł i długie pióra chmur podświetlone od dołu. */
vec3 dawn(vec2 w) {
  float h = clamp((horizon - w.y) / (horizon - view.y), 0.0, 1.0);
  vec3 c = mix(vec3(1.22, 0.8, 0.5), vec3(1.02, 0.62, 0.52), smoothstep(0.0, 0.16, h));
  c = mix(c, vec3(0.66, 0.56, 0.74), smoothstep(0.12, 0.4, h));
  c = mix(c, vec3(0.28, 0.46, 0.76), smoothstep(0.34, 0.7, h));
  c = mix(c, vec3(0.1, 0.24, 0.56), smoothstep(0.66, 1.0, h));
  vec2 q = vec2(w.x * 0.0012 + w.y * 0.0007 + time * 0.006, (w.y - horizon) * 0.0105);
  float bend = fbm(q * 1.6 + 2.0);
  float f = fbm(q * vec2(1.0, 1.5) + 0.8 * vec2(bend, bend * 0.5));
  float under = fbm(q * vec2(1.0, 1.5) + vec2(0.03, 0.2) + 0.8 * vec2(bend, bend * 0.5));
  float cover = smoothstep(0.42, 0.7, f) * smoothstep(0.05, 0.22, h) * smoothstep(1.05, 0.6, h);
  vec3 lit = mix(vec3(1.3, 0.8, 0.56), vec3(1.0, 0.72, 0.8), smoothstep(0.1, 0.65, h));
  c = mix(c, mix(lit, vec3(0.46, 0.44, 0.68), smoothstep(0.36, 0.62, under)), cover * 0.8);
  return c + disc(w, vec3(1.9, 1.5, 1.0), vec3(0.62, 0.36, 0.16)) * (1.0 - cover * 0.4);
}

/** Noc nad miastem: granat z gwiazdami, księżyc prześwitujący przez chmury i łuna przy horyzoncie. */
vec3 night(vec2 w) {
  float h = clamp((horizon - w.y) / (horizon - view.y), 0.0, 1.0);
  vec3 c = mix(vec3(0.4, 0.33, 0.46), vec3(0.13, 0.17, 0.4), smoothstep(0.0, 0.3, h));
  c = mix(c, vec3(0.025, 0.045, 0.17), smoothstep(0.22, 1.0, h));
  c += stars(w, smoothstep(0.16, 0.56, h));
  vec2 q = vec2(w.x * 0.0017 + time * 0.007, (w.y - horizon) * 0.0082);
  float f = fbm(q + 0.6 * fbm(q * 1.8 + 3.0));
  float cover = smoothstep(0.46, 0.74, f) * smoothstep(0.02, 0.2, h) * smoothstep(1.05, 0.55, h);
  float near = exp(-length(w - sun.xy) / 300.0) * step(0.01, sun.w);
  c = mix(c, vec3(0.2, 0.2, 0.38) + vec3(0.52, 0.55, 0.64) * near, cover * 0.72);
  return c + disc(w, vec3(1.7, 1.66, 1.5), vec3(0.34, 0.4, 0.6) * sun.w) * (1.0 - cover * 0.55);
}

vec3 backdrop(vec2 w) { return sky == 1 ? dusk(w) : sky == 2 ? polar(w) : sky == 4 ? dawn(w) : sky == 5 ? night(w) : day(w); }
`;

/** Składa kadr: tło, gra w świetle, mgła przy ziemi, iskry na śniegu, snopy światła. */
export const COMPOSE = `${HEAD}${WORLD}${NOISE}
uniform float time;
${SKIES}
uniform sampler2D scene;
uniform sampler2D light;
uniform vec4 mist; // góra, dół, gęstość, prędkość
uniform vec3 mistColor;
uniform float glint;
uniform float cloud; // cienie chmur sunące po ziemi
uniform vec4 beam; // źródło snopów światła x, y, moc, zasięg
uniform vec3 beamColor;
void main() {
  vec2 w = world();
  vec4 t = texture(scene, vec2(uv.x, 1.0 - uv.y));
  vec3 l = texture(light, uv).rgb / (unit * 0.5);
  vec3 c = t.rgb * l;
  if (sky > 0 && t.a < 0.996) c += backdrop(w) * (1.0 - t.a);
  if (cloud > 0.0) c *= 1.0 - cloud * smoothstep(0.42, 0.72, fbm(w * 0.0024 + vec2(time * 0.03, time * 0.012)));
  if (glint > 0.0) {
    // Śnieg iskrzy tylko tam, gdzie jest jasny i prawie biały
    float hi = max(t.r, max(t.g, t.b)), lo = min(t.r, min(t.g, t.b));
    float snow = smoothstep(0.72, 0.9, lo) * smoothstep(0.24, 0.08, hi - lo) * step(0.99, t.a);
    vec2 g = floor(w / 9.0);
    float r = hash(g);
    vec2 o = vec2(hash(g + 1.7), hash(g + 4.1)) * 0.6 + 0.2;
    float d = length(fract(w / 9.0) - o) * 9.0;
    float tw = pow(max(0.0, sin(time * (0.7 + r * 1.6) + r * 90.0)), 14.0);
    c += l * vec3(1.0, 0.98, 0.94) * step(0.8, r) * snow * tw * smoothstep(1.7, 0.0, d) * glint;
  }
  if (mist.z > 0.0) {
    float band = smoothstep(mist.x, mix(mist.x, mist.y, 0.65), w.y);
    float f = fbm(vec2(w.x * 0.0034 + time * mist.w, w.y * 0.011 - time * mist.w * 0.3));
    c = mix(c, mistColor * (0.45 + 0.55 * dot(l, vec3(0.333))), clamp(band * smoothstep(0.36, 0.86, f) * mist.z, 0.0, 1.0));
  }
  if (beam.z > 0.0) {
    vec2 r = w - beam.xy;
    float a = atan(r.y, r.x);
    float s = noise(vec2(a * 7.0 + 3.0, time * 0.05)) * 0.6 + noise(vec2(a * 19.0 - time * 0.04, 9.0)) * 0.4;
    c += beamColor * beam.z * smoothstep(0.38, 0.86, s) * exp(-length(r) / beam.w);
  }
  color = vec4(c * unit, 1.0);
}`;

export const BRIGHT = `${HEAD}
uniform sampler2D source;
uniform vec2 texel;
uniform float threshold;
void main() {
  vec3 c = vec3(0.0);
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) c += min(texture(source, uv + (vec2(x, y) * 2.0 - 1.0) * texel).rgb / unit, vec3(4.0));
  c *= 0.25;
  float hi = max(c.r, max(c.g, c.b));
  color = vec4(c * clamp((hi - threshold) / max(hi, 0.001), 0.0, 1.0) * unit, 1.0);
}`;

export const DOWN = `${HEAD}
uniform sampler2D source;
uniform vec2 texel;
void main() {
  vec3 c = texture(source, uv).rgb * 4.0;
  for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) c += texture(source, uv + (vec2(x, y) * 2.0 - 1.0) * texel).rgb;
  color = vec4(c / 8.0, 1.0);
}`;

export const UP = `${HEAD}
uniform sampler2D source;
uniform vec2 texel;
uniform float gain;
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    float a = float(i) * 1.5708;
    vec2 d = vec2(cos(a), sin(a));
    c += texture(source, uv + d * texel * 2.0).rgb + texture(source, uv + (d + vec2(-d.y, d.x)) * texel).rgb * 2.0;
  }
  color = vec4(c / 12.0 * gain, 1.0);
}`;

/** Ostatni etap: kamera, fale uderzeniowe, poświata, kolory, winieta, ziarno. */
export const FINAL = `${HEAD}${WORLD}
uniform float time;
uniform sampler2D source;
uniform sampler2D glow;
uniform float bloom;
uniform vec4 lens; // środek kamery w uv, zbliżenie, obrót
uniform vec2 jolt;
uniform vec4 wave[4]; // x, y, promień, siła
uniform float split;
uniform vec3 shadows;
uniform vec3 highlights;
uniform vec4 grade; // nasycenie, kontrast, winieta, ziarno
uniform vec4 flash;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 roll(vec3 c) { vec3 x = max(c - 0.78, 0.0); return min(c, vec3(0.78)) + 0.22 * (1.0 - exp(-x / 0.3)); }
void main() {
  float ratio = size.x / size.y;
  vec2 p = (uv - lens.xy) * vec2(ratio, 1.0);
  float s = sin(lens.w), q = cos(lens.w);
  p = mat2(q, s, -s, q) * p / lens.z;
  vec2 at = lens.xy + p / vec2(ratio, 1.0) + jolt;
  float tear = split;
  for (int i = 0; i < 4; i++) {
    if (wave[i].w <= 0.0) continue;
    vec2 center = (wave[i].xy * cam.z + cam.xy) / size;
    center.y = 1.0 - center.y;
    vec2 d = (at - center) * vec2(ratio, 1.0);
    float r = length(d), radius = wave[i].z * cam.z / size.y;
    float ring = exp(-pow((r - radius) / 0.034, 2.0)) * wave[i].w;
    at -= d / max(r, 0.001) / vec2(ratio, 1.0) * ring * 0.028;
    tear += ring * 0.004;
  }
  vec2 off = (uv - 0.5) * tear;
  vec3 c = vec3(texture(source, at + off).r, texture(source, at).g, texture(source, at - off).b) / unit;
  c += texture(glow, at).rgb / unit * bloom;
  c = roll(c);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, grade.x);
  c = mix(vec3(0.5), c, grade.y);
  c += shadows * (1.0 - l) * (1.0 - l) + highlights * l * l;
  float edge = length((uv - 0.5) * vec2(1.0, 0.92)) * 1.4142;
  c *= 1.0 - grade.z * smoothstep(0.5, 1.12, edge);
  c = mix(c, flash.rgb, flash.a);
  c += (hash(uv * size + fract(time) * 61.0) - 0.5) * grade.w;
  color = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
