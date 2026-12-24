import { TICK_RATE } from '/shared/constants.js';
import { GameAudio, silentAudio } from '/core/audio.js';
import { Connection } from '/core/connection.js';
import { BarHider, canFullscreen, enterFullscreen, isTouch, needsHomeScreen } from '/core/fullscreen.js';
import { blockGestures } from '/core/gestures.js';
import { Input } from '/core/input.js';
import { LinkMeter } from '/core/link.js';
import { setupNav } from '/core/nav.js';
import { LocalSession, NetSession } from '/core/session.js';
import { Stage } from '/core/stage.js';

const $ = (sel) => document.querySelector(sel);
const LEVELS = ['Łatwy', 'Średni', 'Trudny'];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const store = {
  get: (k) => { try { return localStorage.getItem(`gorlicjada.${k}`); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(`gorlicjada.${k}`, v); } catch { /* tryb prywatny */ } },
};

/** Tworzy element. Tekst zawsze idzie przez textContent, więc imiona są bezpieczne. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'style') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

const stage = new Stage($('#stage'));
const input = new Input();
const audio = new GameAudio(store.get('muted') === '1');
const bar = new BarHider($('#swipe'));

const info = await fetch('/api/info').then((r) => r.json());
const games = info.games;

const app = {
  selected: games.find((g) => g.id === store.get('game')) ?? games[0],
  lobby: { players: [null, null], proposal: null, match: null, seat: null },
  online: false,
  joined: false,
  version: null,
  stale: false, // serwer ma nowszą wersję gry niż ta strona
  replaced: false,
  play: null, // { mode: 'solo' | 'duo' | 'net', game, session, names, seat, ... }
  ask: store.get('name') ? null : 'name', // okno otwarte przez gracza: name | level | install
  attract: null,
};

// ---------- moduły gier ----------

const modules = new Map();
function loadGame(id) {
  if (!modules.has(id)) {
    const parts = ['sim', 'client', 'bot'].map((f) => import(`/games/${id}/${f}.js`));
    modules.set(id, Promise.all(parts).then(([sim, client, bot]) => ({ sim, client, bot })).catch((e) => {
      modules.delete(id);
      throw e;
    }));
  }
  return modules.get(id);
}

const newSeed = () => (Math.random() * 2 ** 31) | 0;

function botDriver(bot, seat, level) {
  const memory = bot.createBotMemory(newSeed(), level);
  return (state) => bot.bot(state, seat, memory);
}

// ---------- pokaz w menu ----------

async function startAttract() {
  const game = app.selected;
  try {
    const { sim, client, bot } = await loadGame(game.id);
    if (app.play || app.selected !== game) return;
    const view = client.createView({ audio: silentAudio, calm });
    const session = new LocalSession({ sim, seed: newSeed(), onEvent: (e) => view.event(e), drivers: [botDriver(bot, 0, 1), botDriver(bot, 1, 1)] });
    session.match.count = 1;
    app.attract = { view, session };
    // Scena siedzi nad zaspą z menu
    stage.show(view, sim.WORLD, () => ({ top: 0, bottom: Math.max(120, $('#bank').offsetTop - $('#hub').scrollTop + Math.min(26, innerHeight * 0.02)) }));
  } catch (e) {
    console.error(e);
    toast(`${game.title}: gra się nie wczytała.`);
  }
}

// ---------- rozgrywka ----------

async function beginPlay({ mode, game, level = 1, seat = 0, id = null }) {
  app.ask = null;
  let mod;
  try {
    mod = await loadGame(game.id);
  } catch (e) {
    console.error(e);
    toast(`${game.title}: gra się nie wczytała.`);
    if (mode === 'net') conn.send({ t: 'leave' });
    return;
  }
  if (mode === 'net' && app.lobby.match === null) return;
  app.attract = null;
  const view = mod.client.createView({ audio, calm });
  const onEvent = (e) => view.event(e);
  const play = { mode, game, level, seat, id, view, score: [0, 0], shownCount: null, overAt: 0, lastStatus: null };
  if (mode === 'net') {
    play.session = new NetSession({ sim: mod.sim, seat, send: (m) => conn.send(m), onEvent });
  } else {
    const human = (i) => () => input.read(i);
    play.session = new LocalSession({ sim: mod.sim, seed: newSeed(), onEvent, drivers: [human(0), mode === 'duo' ? human(1) : botDriver(mod.bot, 1, level)] });
  }
  app.play = play;
  document.body.dataset.screen = 'game';
  document.body.classList.add('playing');
  $('#hub').hidden = true;
  $('#game').hidden = false;
  input.mountTouch($('#touch'), game.touch ?? { pad: ['left', 'right'], buttons: ['a'] });
  input.start(mode === 'duo' ? 'duo' : 'solo');
  renderHelp(game, mode);
  document.querySelectorAll('.side .score').forEach((el) => { el.textContent = '0'; });
  stage.show(view, mod.sim.WORLD);
  bar.start();
  document.activeElement?.blur();
  render();
  if (mode === 'net') conn.send({ t: 'loaded', id });
}

function endPlay() {
  if (app.stale) { location.reload(); return; }
  app.play = null;
  input.stop();
  document.body.dataset.screen = 'hub';
  document.body.classList.remove('playing');
  $('#hub').hidden = false;
  $('#game').hidden = true;
  bar.stop();
  render();
  startAttract();
  focusFirst($('#actions'));
}

function leavePlay() {
  if (app.play?.mode === 'net' && app.online) conn.send({ t: 'leave' });
  else endPlay();
}

function pausePlay() {
  const p = app.play;
  if (!p || !['playing', 'countdown'].includes(p.session.info.status)) return;
  p.session.pause();
  render();
}

function resumePlay() {
  app.play?.session.resume();
  render();
}

function names() {
  const p = app.play;
  const mine = store.get('name') || 'Gracz 1';
  if (p.mode === 'solo') return [mine, `Bot (${LEVELS[p.level].toLowerCase()})`];
  if (p.mode === 'duo') return [mine, 'Gracz 2'];
  return app.lobby.players.map((x, i) => x?.name ?? `Gracz ${i + 1}`);
}

// ---------- pętla ----------

let lastFrame = performance.now();
let time = 0;
function frame(now) {
  requestAnimationFrame(frame);
  stage.measure(now - lastFrame);
  const ms = Math.min(100, now - lastFrame);
  lastFrame = now;
  time += ms / 1000;
  const current = app.play ?? app.attract;
  if (!current) return;
  const { session, view } = current;
  session.advance(ms, () => input.read(0));
  const status = session.info.status;
  const frozen = app.play && status === 'paused';
  session.view((state) => stage.draw(state, { dt: frozen ? 0 : ms / 1000, time, status, hub: !app.play, seat: current.seat ?? null, mode: current.mode ?? null }));
  if (app.play) updateHud(app.play, now);
  else if (status === 'over') {
    current.overAt ??= now;
    if (now - current.overAt > 4500) { app.attract = null; startAttract(); }
  }
  if (view !== stage.view) stage.dirty = true;
}

function updateHud(p, now) {
  const { status, count, score } = p.session.info;
  ['.side.left .score', '.side.right .score'].forEach((sel, i) => {
    if (p.score[i] === score[i]) return;
    const el = $(sel);
    el.textContent = score[i];
    el.classList.remove('bump');
    void el.offsetWidth;
    if (score[i] > p.score[i]) el.classList.add('bump');
    p.score[i] = score[i];
  });
  const digit = status === 'countdown' && (p.mode !== 'net' || p.session.synced) ? Math.max(1, Math.ceil(count / TICK_RATE)) : null;
  if (digit !== p.shownCount) {
    p.shownCount = digit;
    $('#count').replaceChildren(...(digit ? [h('span', {}, String(digit))] : []));
    if (digit) audio.tick(false);
    else if (status === 'playing') { audio.tick(true); setTimeout(() => $('#help').classList.add('off'), 5000); }
  }
  if (status !== p.lastStatus) {
    p.lastStatus = status;
    if (status === 'over') p.overAt = now;
    if (status !== 'over') p.overAt = 0;
    render();
  }
  // Chwila na radość, zanim wynik zasłoni ekran
  if (status === 'over' && !p.showResult && now - p.overAt > 1900) { p.showResult = true; render(); }
}

// ---------- stan połączenia ----------

const linkText = () => {
  const fps = `${stage.fps} kl./s`;
  return app.play?.mode === 'net' ? `Opóźnienie ${Math.round(meter.rtt)} ms, najgorsze ${Math.round(meter.worst)} ms, ${fps}` : `Płynność: ${fps}`;
};

function toggleLink() {
  $('#net').hidden = !$('#net').hidden;
  $('#net').textContent = linkText();
}

setInterval(() => {
  if (app.play?.mode === 'net' && app.online) meter.tick(stage.fps);
  if (!$('#net').hidden) $('#net').textContent = linkText();
}, 1000);

// ---------- widok menu ----------

function renderHub() {
  const { players, seat, proposal } = app.lobby;
  const g = app.selected;
  document.documentElement.style.setProperty('--accent', g.accent ?? '#cf2747');
  $('#game-title').textContent = g.title;
  $('#game-desc').textContent = g.description;

  keepFocus($('#games'), games.length < 2 ? [] : games.map((x) => h('button', {
    class: 'tile', type: 'button', 'aria-current': String(x === g), onfocus: () => select(x), onclick: () => { select(x); focusFirst($('#actions')); },
  }, x.title)));

  const other = seat === null ? null : players[1 - seat];
  const buttons = [];
  if (other?.online) {
    const waiting = proposal?.by === seat;
    buttons.push(waiting
      ? button(`Czekam na: ${other.name}. Anuluj`, cancelProposal)
      : button(`Zagraj z: ${other.name}`, () => { audio.ui(); conn.send({ t: 'propose', game: g.id }); }, true));
  }
  buttons.push(button('Zagraj solo', () => { audio.ui(); app.ask = 'level'; render(); }, !other?.online));
  if (!isTouch) buttons.push(button('Dwie osoby, jedna klawiatura', () => { audio.ui(); beginPlay({ mode: 'duo', game: g }); }));
  if (needsHomeScreen) buttons.push(button('Pełny ekran', () => { app.ask = 'install'; render(); }));
  keepFocus($('#actions'), buttons);

  keepFocus($('#room'), roomContent());
}

function roomContent() {
  const { players, seat } = app.lobby;
  if (!app.joined) return [h('p', { class: 'cap' }, 'Łączę z serwerem gry…')];
  if (seat === null) {
    return [h('p', {}, 'Oba miejsca są zajęte, więc na razie możesz grać na tym urządzeniu.')];
  }
  const alone = players.some((p) => !p);
  const url = info.urls[0];
  const join = !alone ? null : url
    ? h('div', { class: 'join' },
      h('img', { src: '/api/qr.svg', alt: `Kod QR z adresem ${url}`, width: 116, height: 116 }),
      h('p', {}, 'Drugi gracz, w tej samej sieci Wi-Fi, wpisuje w przeglądarce:', h('strong', {}, url)))
    : h('p', { class: 'join-off' }, 'Ten komputer nie jest w żadnej sieci. Włącz Wi-Fi i uruchom grę ponownie, żeby zagrać na dwóch urządzeniach.');
  const seatEl = (p, i) => h('div', { class: `seat${p ? '' : ' free'}`, style: `--c:var(--p${i + 1})` },
    h('span', { class: 'who' }, p ? p.name : 'Wolne miejsce'),
    p && i === seat && h('button', { class: 'me', type: 'button', onclick: () => { app.ask = 'name'; render(); } }, 'zmień imię'));
  const wins = players.map((p) => p?.wins ?? 0);
  return [join, h('div', { class: 'seats' },
    seatEl(players[0], 0),
    alone ? h('span') : h('div', {}, h('div', { class: 'tally' }, String(wins[0]), h('i', {}, ':'), String(wins[1])), h('div', { class: 'cap' }, 'wygrane mecze')),
    seatEl(players[1], 1))];
}

function cancelProposal() {
  app.cancelled = true;
  conn.send({ t: 'cancel' });
}

function select(game) {
  if (app.selected === game) return;
  app.selected = game;
  store.set('game', game.id);
  renderHub();
  startAttract();
}

function renderHelp(game, mode) {
  const labels = { left: ['←', 'A'], right: ['→', 'D'], up: ['↑', 'W'], down: ['↓', 'S'], a: ['Enter', 'Spacja'], b: ['Prawy Shift', 'Lewy Shift'] };
  const row = (who, col) => h('span', {}, who && `${who}: `, ...game.keys.flatMap((k) => [...k.buttons.map((b) => h('kbd', {}, labels[b][col])), ` ${k.label}  `]));
  $('#help').classList.remove('off');
  $('#help').replaceChildren(...(mode === 'duo' ? [row('Lewy gracz', 1), row('Prawy gracz', 0)] : [row('', 0)]));
}

// ---------- okna ----------

/** Które okno ma być teraz na ekranie. Wynika wyłącznie ze stanu, więc nic się nie rozjeżdża. */
function currentDialog() {
  const p = app.play;
  const { lobby } = app;
  if (app.replaced) return { title: 'Gra otwarta w innej karcie', text: 'Ta karta jest już nieaktywna.', acts: [['Graj tutaj', () => location.reload()]] };
  if (p?.mode === 'net' && !app.online) return { title: 'Brak połączenia', text: 'Serwer nie odpowiada. Łączę ponownie…', acts: [['Wróć do menu', endPlay]] };
  if (app.ask === 'name') {
    return { title: 'Kto gra?', input: { label: 'Twoje imię', value: store.get('name') ?? '' }, acts: [['Gotowe', saveName]], esc: store.get('name') ? closeAsk : null };
  }

  const inviter = lobby.proposal && lobby.seat !== null && lobby.proposal.by !== lobby.seat ? lobby.players[lobby.proposal.by] : null;
  if (inviter && p?.mode !== 'net') {
    const game = games.find((g) => g.id === lobby.proposal.game);
    if (p) p.session.pause();
    const refuse = () => conn.send({ t: 'cancel' });
    return { title: `${inviter.name} chce zagrać`, text: game.title, acts: [['Gramy!', () => conn.send({ t: 'propose', game: game.id })], ['Nie teraz', refuse]], esc: refuse };
  }
  if (app.ask === 'level') {
    const last = Number(store.get('level') ?? 0);
    const pick = (level) => () => { store.set('level', level); audio.ui(); beginPlay({ mode: 'solo', game: app.selected, level }); };
    return { title: 'Zagraj solo', text: 'Jak dobry ma być bot?', acts: LEVELS.map((l, i) => [l, pick(i)]), focus: last, plain: true, esc: closeAsk };
  }
  if (app.ask === 'install') {
    return {
      title: 'Gra bez paska adresu',
      list: ['Dotknij „Udostępnij” (kwadrat ze strzałką). Jeśli go nie widać, jest w menu z trzema kropkami.', 'Wybierz „Do ekranu początkowego”.', 'Uruchom grę z nowej ikony GORLICJADA.'],
      acts: [['Rozumiem', closeAsk]], esc: closeAsk,
    };
  }
  if (!p) return null;

  const { status, winner, score } = p.session.info;
  const who = names();
  if (p.mode === 'net') {
    const other = lobby.players[1 - p.seat];
    if (!other?.online) return { title: `${who[1 - p.seat]}: utracone połączenie`, text: 'Mecz poczeka. Ruszy sam, gdy drugi gracz wróci.', acts: [['Wróć do menu', leavePlay]] };
    if (status === 'over' && p.showResult) {
      const asked = lobby.match?.rematch ?? [false, false];
      const again = asked[p.seat] ? [`Czekam na: ${who[1 - p.seat]}`, null] : ['Rewanż', () => conn.send({ t: 'rematch' })];
      const wins = lobby.players.map((x) => x?.wins ?? 0);
      const text = asked[1 - p.seat] && !asked[p.seat] ? `${who[1 - p.seat]} chce rewanżu.` : `Wygrane mecze: ${who[0]} ${wins[0]}, ${who[1]} ${wins[1]}`;
      return { title: `Wygrywa ${who[winner]}!`, result: score, text, acts: [again, ['Wróć do menu', leavePlay]] };
    }
    if (status === 'paused') {
      const by = lobby.match?.pausedBy;
      return pauseDialog(by !== null && by !== undefined && by !== p.seat ? `Pauzę włącza ${who[by]}.` : null);
    }
    return null;
  }
  if (status === 'over' && p.showResult) {
    const again = () => beginPlay({ mode: p.mode, game: p.game, level: p.level });
    const change = p.mode === 'solo' && ['Zmień poziom', () => { endPlay(); app.ask = 'level'; render(); }];
    return { title: p.mode === 'solo' && winner === 1 ? 'Tym razem bot' : `Wygrywa ${who[winner]}!`, result: score, acts: [['Jeszcze raz', again], change, ['Wróć do menu', leavePlay]].filter(Boolean) };
  }
  return status === 'paused' ? pauseDialog(null) : null;
}

function pauseDialog(text) {
  return {
    title: 'Pauza', text, note: linkText(), esc: resumePlay,
    acts: [
      ['Graj dalej', resumePlay],
      [audio.muted ? 'Włącz dźwięk' : 'Wycisz dźwięk', toggleSound],
      canFullscreen && [document.fullscreenElement ? 'Zamknij pełny ekran' : 'Pełny ekran', toggleFullscreen],
      ['Wróć do menu', leavePlay],
    ].filter(Boolean),
  };
}

let dialog = null;
let dialogKey = '';
function renderDialog() {
  dialog = currentDialog();
  const key = dialog ? JSON.stringify([dialog.title, dialog.text, dialog.result, !!dialog.input, dialog.acts.map((a) => [a[0], !a[1]])]) : '';
  const box = $('#overlay');
  if (key === dialogKey) return;
  const sameTitle = dialog && box.dataset.title === dialog.title;
  const focused = sameTitle ? [...box.querySelectorAll('.btn')].indexOf(document.activeElement) : -1;
  dialogKey = key;
  $('#hub').inert = !!dialog;
  if (!dialog) {
    box.hidden = true;
    box.replaceChildren();
    box.dataset.title = '';
    if (app.play) input.start(app.play.mode === 'duo' ? 'duo' : 'solo');
    else focusFirst($('#actions'));
    return;
  }
  input.stop();
  const acts = dialog.acts.map(([label, run], i) => {
    const b = button(label, () => dialog.acts[i]?.[1]?.(), i === 0 && !dialog.plain);
    b.disabled = !run;
    return b;
  });
  const field = dialog.input && h('input', { id: 'field', value: dialog.input.value, maxLength: 14, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
  const card = h('form', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dlg-title', onsubmit: (e) => { e.preventDefault(); if (dialog.input) dialog.acts[0][1](); } },
    h('h3', { id: 'dlg-title' }, dialog.title),
    dialog.result && h('div', { class: 'result' }, dialog.result.join(' : ')),
    dialog.text && h('p', {}, dialog.text),
    dialog.list && h('ol', {}, ...dialog.list.map((x) => h('li', {}, x))),
    dialog.note && h('p', { class: 'net' }, dialog.note),
    field && h('label', {}, dialog.input.label, field),
    h('div', { class: 'acts' }, ...acts));
  box.replaceChildren(card);
  box.dataset.title = dialog.title;
  box.hidden = false;
  if (field) { field.focus(); field.select(); }
  else (acts[focused >= 0 ? focused : dialog.focus ?? 0]?.disabled ? acts.find((a) => !a.disabled) : acts[focused >= 0 ? focused : dialog.focus ?? 0])?.focus();
}

function saveName() {
  const name = $('#field').value.trim();
  if (!name) return $('#field').focus();
  const first = !store.get('name');
  store.set('name', name);
  if (first) conn.greet();
  else conn.send({ t: 'name', name });
  audio.ui();
  closeAsk();
}

function closeAsk() {
  app.ask = null;
  render();
}

function toggleSound() {
  audio.setMuted(!audio.muted);
  store.set('muted', audio.muted ? '1' : '0');
  toast(audio.muted ? 'Dźwięk wyłączony' : 'Dźwięk włączony');
  render();
}

let leavingFullscreen = false;
function toggleFullscreen() {
  if (document.fullscreenElement) { leavingFullscreen = true; document.exitFullscreen(); }
  else enterFullscreen().catch(() => toast('Przeglądarka nie pozwala na pełny ekran.'));
}

// ---------- pomocnicze ----------

function button(label, run, primary = false) {
  // Na telefonie i tablecie pierwsze dotknięcie przycisku włącza pełny ekran, jeśli system na to pozwala.
  const onclick = () => {
    if (isTouch && !/ekran|menu/i.test(label)) enterFullscreen().catch(() => {});
    run();
  };
  return h('button', { class: `btn${primary ? ' primary' : ''}`, type: 'button', onclick }, label);
}

function focusFirst(root) {
  if (isTouch) return;
  root.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}

/** Podmienia zawartość, nie gubiąc zaznaczenia klawiatury. */
function keepFocus(root, nodes) {
  const old = [...root.querySelectorAll('button')].indexOf(document.activeElement);
  root.replaceChildren(...nodes.filter(Boolean));
  if (old < 0) return;
  const all = root.querySelectorAll('button:not(:disabled)');
  all[Math.min(old, all.length - 1)]?.focus({ preventScroll: true });
}

let toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 2800);
}

function render() {
  if (app.play) {
    const [a, b] = names();
    $('.side.left .name').textContent = a;
    $('.side.right .name').textContent = b;
  } else {
    renderHub();
    stage.dirty = true;
  }
  renderDialog();
}

// ---------- serwer ----------

const meter = new LinkMeter((m) => conn.send(m));
const conn = new Connection({
  hello: () => store.get('name') && { token: store.get('token'), name: store.get('name') },
  onStatus: (online) => {
    app.online = online;
    if (!online) app.joined = false;
    if (!online) app.lobby = { players: [null, null], proposal: null, match: null, seat: null };
    render();
  },
  onMessage: (msg) => {
    const p = app.play;
    switch (msg.t) {
      case 'welcome':
        store.set('token', msg.token);
        app.joined = true;
        if (app.version && msg.v !== app.version) app.stale = true;
        app.version = msg.v;
        if (app.stale && p?.mode !== 'solo' && p?.mode !== 'duo') location.reload();
        break;
      case 'lobby': {
        const before = app.lobby;
        const { t, ...lobby } = msg;
        app.lobby = lobby;
        const other = lobby.seat === null ? null : lobby.players[1 - lobby.seat];
        const had = before.seat === null ? null : before.players[1 - before.seat];
        if (other?.online && before.seat !== null && !had && p?.mode !== 'net') { toast(`${other.name} dołącza do pokoju`); audio.bell(784, 0); audio.bell(1046, 0.12); }
        if (had && !other && p?.mode !== 'net') toast(`${had.name} wychodzi z pokoju`);
        if (before.proposal && !lobby.proposal && !lobby.match && before.proposal.by === before.seat && other && !app.cancelled) toast(`${other.name}: nie teraz`);
        app.cancelled = false;
        if (p?.mode === 'net' && !lobby.match) endPlay();
        else render();
        break;
      }
      case 'start':
        beginPlay({ mode: 'net', game: games.find((g) => g.id === msg.game), seat: msg.seat, id: msg.id });
        break;
      case 's':
        if (p?.mode === 'net') p.session.receive(msg);
        break;
      case 'o':
        if (p?.mode === 'net') p.session.opponent(msg.k, msg.b);
        break;
      case 'p':
        meter.receive(msg.x);
        break;
      case 'stop':
        if (p?.mode === 'net') endPlay();
        if (msg.reason) toast(msg.reason);
        break;
      case 'replaced':
        app.replaced = true;
        render();
        break;
      default:
    }
  },
});

// ---------- klawiatura i okno ----------

setupNav({ scope: () => (dialog ? $('#overlay') : app.play ? null : $('#hub')), onMove: () => audio.tone({ freq: 520, dur: 0.04, type: 'triangle', gain: 0.05 }) });

addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = document.activeElement?.matches?.('input');
  if (e.code === 'Escape') {
    if (dialog) dialog.esc?.();
    else if (app.play) pausePlay();
    else if (app.lobby.proposal?.by === app.lobby.seat && app.lobby.seat !== null) cancelProposal();
  } else if (typing) {
    return;
  } else if (e.code === 'KeyP' && app.play && !dialog) pausePlay();
  else if (e.code === 'KeyI') toggleLink();
  else if (e.code === 'KeyM') toggleSound();
  else if (e.code === 'KeyF') toggleFullscreen();
});

$('#pause-btn').addEventListener('click', pausePlay);
document.addEventListener('visibilitychange', () => { if (document.hidden) pausePlay(); });
document.addEventListener('fullscreenchange', () => {
  // Esc w pełnym ekranie zjada przeglądarka, więc traktujemy wyjście jak pauzę.
  if (!document.fullscreenElement && !leavingFullscreen) pausePlay();
  leavingFullscreen = false;
  render();
});
blockGestures();

render();
if (!dialog) focusFirst($('#actions'));
startAttract();
document.fonts?.load('900 40px Grandstander').then(() => { stage.dirty = true; });
requestAnimationFrame(frame);

// Dla testów przeglądarkowych (tools/e2e.js)
window.__app = Object.assign(app, { input, stage });
