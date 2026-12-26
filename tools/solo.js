// Składa wersję solo: jeden plik „Graj solo.html”, który działa po dwukliku, bez serwera i bez Node.js.
// node tools/solo.js (npm run solo). Po każdej zmianie w public/, shared/ i games/ trzeba go złożyć na nowo, pilnuje tego test.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { discoverGames } from '../server/games.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const SOLO_FILE = join(ROOT, 'Graj solo.html');

/** Adres z przeglądarki (np. /core/fx.js) na plik w repo, tak samo jak robi to serwer. */
const fileOf = (url) => join(ROOT, /^\/(shared|games)\//.test(url) ? url : `public${url}`);
const text = (url) => readFileSync(fileOf(url), 'utf8').replaceAll('\r\n', '\n');
const dataUrl = (url, type) => `data:${type};base64,${readFileSync(fileOf(url)).toString('base64')}`;

// Import na początku wiersza: import … from '…', import '…' albo export … from '…'
const IMPORT = /^((?:import|export)\b[^'"`;]*?\bfrom\s*|import\s*)(['"])([^'"]+)\2/gm;

/** Moduł i wszystko, co wczytuje. Przeglądarka nie wczytuje modułów z dysku, więc każdy dostaje nazwę app/…, a mapa importów podstawia jego treść. */
function collect(url, modules) {
  if (modules.has(url)) return;
  modules.set(url, null); // moduły mogą wskazywać na siebie nawzajem
  modules.set(url, text(url).replace(IMPORT, (_, head, quote, target) => {
    const full = target.startsWith('/') ? target : posix.join(posix.dirname(url), target);
    collect(full, modules);
    return `${head}${quote}app${full}${quote}`;
  }));
}

/** Uruchamia się przed grą: robi mapę importów i podaje grze to, co zwykle daje serwer. */
function boot() {
  const parts = JSON.parse(document.getElementById('solo-data').textContent);
  window.GORLICJADA_SOLO = parts;
  if (!HTMLScriptElement.supports?.('importmap')) {
    document.body.textContent = 'Ta przeglądarka jest za stara. Otwórz ten plik w nowszej, na przykład w Chrome, Edge, Firefoksie albo Safari.';
    return;
  }
  const imports = {};
  for (const el of document.querySelectorAll('script[data-module]')) {
    const name = `app${el.dataset.module}`;
    imports[name] = `data:text/javascript;charset=utf-8,${encodeURIComponent(`${el.textContent}\n//# sourceURL=${name}`)}`;
    el.remove();
  }
  const map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({ imports });
  document.head.append(map);
  const start = document.createElement('script');
  start.type = 'module';
  start.textContent = "import 'app/app.js';";
  document.body.append(start);
}

export function buildSolo() {
  const games = discoverGames(ROOT);
  const modules = new Map();
  collect('/app.js', modules);
  for (const { id } of games) for (const part of ['sim', 'client', 'bot']) collect(`/games/${id}/${part}.js`, modules);

  const images = Object.fromEntries([...games.map((g) => `/games/${g.id}/poster.jpg`), '/trojboj.jpg', '/turniej.jpg', '/arcade.jpg'].map((url) => [url, dataUrl(url, 'image/jpeg')]));
  const css = text('/app.css').replace(/url\((\/fonts\/[^)]+)\)/g, (_, url) => `url(${dataUrl(url, 'font/woff2')})`);
  const scripts = [...modules].map(([url, code]) => {
    if (/<\/script|<!--/i.test(code)) throw new Error(`${url}: tekst „</script” albo „<!--” zepsułby plik solo`);
    return `<script type="text/plain" data-module="${url}">\n${code.trimEnd()}\n</script>`;
  });
  const data = JSON.stringify({ games, images }).replaceAll('<', '\\u003c');

  return text('/index.html')
    .replace('<!doctype html>\n', '<!doctype html>\n<!-- Plik składa tools/solo.js (npm run solo). Zmiany rób w public/, shared/ i games/, a nie tutaj. -->\n')
    .replace(/<link rel="(manifest|apple-touch-icon|preload)".*>\n/g, '')
    .replace('href="/icon.svg"', () => `href="${dataUrl('/icon.svg', 'image/svg+xml')}"`)
    .replace('<link rel="stylesheet" href="/app.css">', () => `<style>\n${css}</style>`)
    .replace('<script type="module" src="/app.js"></script>', () => `<script type="application/json" id="solo-data">${data}</script>\n${scripts.join('\n')}\n<script>(${boot})();</script>`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const html = buildSolo();
  writeFileSync(SOLO_FILE, html);
  console.log(`Graj solo.html: ${(Buffer.byteLength(html) / 1e6).toFixed(1)} MB`);
}
