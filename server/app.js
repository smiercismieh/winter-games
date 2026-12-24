import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import qrcode from 'qrcode-generator';
import { WebSocketServer } from 'ws';
import { discoverGames } from './games.js';
import { lanAddresses } from './lan.js';
import { Room } from './room.js';
import { Tally } from './tally.js';
import { UdpLink, udpAvailable } from './udp.js';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8',
};

/** Na zewnątrz widać tylko te trzy katalogi. */
function resolvePath(url) {
  let path;
  try {
    path = decodeURIComponent(new URL(url, 'http://x').pathname);
  } catch {
    return null;
  }
  if (path.includes('\0')) return null;
  const [base, rel] = path.startsWith('/shared/') ? ['shared', path.slice(8)]
    : path.startsWith('/games/') ? ['games', path.slice(7)]
      : ['public', path === '/' ? 'index.html' : path.slice(1)];
  const dir = join(ROOT, base);
  const file = normalize(join(dir, rel));
  return file.startsWith(dir + sep) ? file : null;
}

function qrSvg(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><path d="${d}" fill="#1b2a4a"/></svg>`;
}

export async function createApp({ port = 2412, tallyFile = join(ROOT, 'data', 'tally.json'), tries = 10, log, udp = 'lan' } = {}) {
  const games = discoverGames(ROOT);
  const room = new Room({
    games,
    log,
    version: String(Date.now()), // po restarcie otwarte strony wczytają się od nowa
    tally: new Tally(tallyFile),
    loadGame: async (id) => {
      const load = (file) => import(pathToFileURL(join(ROOT, 'games', id, file)).href);
      const [sim, bot] = await Promise.all([load('sim.js'), load('bot.js')]);
      return { sim, bot };
    },
  });

  const urls = () => lanAddresses().map((a) => `http://${a}:${server.address().port}`);

  const server = createServer(async (req, res) => {
    const send = (code, type, body) => {
      res.writeHead(code, { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, TYPES['.txt'], 'Method not allowed');
    const path = req.url.split('?')[0];
    if (path === '/api/info') return send(200, TYPES['.json'], JSON.stringify({ games, urls: urls() }));
    if (path === '/api/qr.svg') return send(200, TYPES['.svg'], qrSvg(urls()[0] ?? `http://localhost:${server.address().port}`));
    const file = resolvePath(req.url);
    if (!file) return send(404, TYPES['.txt'], 'Nie ma takiej strony');
    try {
      send(200, TYPES[extname(file)] ?? 'application/octet-stream', await readFile(file));
    } catch {
      send(404, TYPES['.txt'], 'Nie ma takiej strony');
    }
  });

  await listen(server, port, tries);

  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16384,
    perMessageDeflate: false,
    // Obce strony otwarte w przeglądarce nie mogą sterować grą.
    verifyClient: ({ origin, req }) => {
      if (!origin) return true;
      try { return new URL(origin).host === req.headers.host; } catch { return false; }
    },
  });

  // udp: 'lan' (domyślnie, bez kanału dla tego samego komputera), 'always' (testy) albo 'off'
  const wantsUdp = (address) => udpAvailable && udp !== 'off' && (udp === 'always' || !/^(::1|127\.|::ffff:127\.)/.test(address ?? ''));

  wss.on('connection', (ws, req) => {
    let link = null;
    const sendText = (text) => { if (ws.readyState === ws.OPEN) ws.send(text); };
    const send = (msg) => sendText(JSON.stringify(msg));
    // Dopóki kanał UDP się nie sprawdzi, te same dane idą też pewną drogą. Odbiorca pomija powtórki.
    const fast = (msg) => {
      const text = JSON.stringify(msg);
      link?.send(text);
      if (!link?.fresh) sendText(text);
    };
    const client = room.connect(send, () => ws.close(4000, 'replaced'), fast);
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('message', (data) => {
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      if (msg?.t === 'rtc') {
        if (msg.want && !link && wantsUdp(req.socket.remoteAddress)) link = new UdpLink({ signal: send, onMessage: (m) => room.message(client, m) });
        else link?.signal(msg);
        return;
      }
      room.message(client, msg);
    });
    ws.on('close', () => { link?.close(); room.disconnect(client); });
    ws.on('error', () => ws.terminate());
  });

  // Uśpiony telefon albo zerwane Wi-Fi nie zamyka gniazda, więc sprawdzamy sami.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 3000);

  return {
    server, room, games, urls,
    port: server.address().port,
    close: () => new Promise((done) => {
      clearInterval(heartbeat);
      clearTimeout(room.timer);
      room.session = null;
      for (const ws of wss.clients) ws.terminate();
      if (udpAvailable) UdpLink.cleanup();
      wss.close();
      server.close(() => done());
      server.closeAllConnections?.();
    }),
  };
}

function listen(server, port, tries) {
  return new Promise((resolve, reject) => {
    const attempt = (p, left) => {
      const onError = (e) => {
        server.off('listening', onListening);
        if (e.code === 'EADDRINUSE' && left > 0 && p !== 0) attempt(p + 1, left - 1);
        else reject(e);
      };
      const onListening = () => { server.off('error', onError); resolve(); };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(p, '0.0.0.0');
    };
    attempt(port, tries);
  });
}
