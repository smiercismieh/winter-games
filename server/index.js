import { spawn } from 'node:child_process';
import { createApp } from './app.js';

const app = await createApp({ port: Number(process.env.PORT) || 2412, log: console.log });
const local = `http://localhost:${app.port}`;
const [first, ...rest] = app.urls();

console.log(`
  GORLICJADA działa.

  Ten komputer:   ${local}
  Inni gracze:    ${first ?? 'brak sieci lokalnej, włącz Wi-Fi i uruchom ponownie'}
${rest.map((u) => `  (albo:          ${u})\n`).join('')}
  Gry: ${app.games.map((g) => g.title).join(', ')}
  Zatrzymanie: Ctrl+C
`);

if (process.argv.includes('--open')) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [local]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', local]]
      : ['xdg-open', [local]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => app.close().then(() => process.exit(0)));
