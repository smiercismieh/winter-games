import { BOT_NAMES, MAX_SEATS, TICK_RATE, playersOf, stageFor } from '/shared/constants.js';
import { ARCADE, CUP, TRIO, cupById, cupOver, menuOf, newCup, nextCup, scoreCup, standings } from '/shared/cup.js';
import { GameAudio, silentAudio } from '/core/audio.js';
import { PODIUM as TOP, finishRace, isMaster, openStage, readCareer, takeCar } from '/core/career.js';
import { Connection } from '/core/connection.js';
import { BarHider, canFullscreen, enterFullscreen, isTouch, needsHomeScreen } from '/core/fullscreen.js';
import { blockGestures } from '/core/gestures.js';
import { Input } from '/core/input.js';
import { LinkMeter } from '/core/link.js';
import { drawLogo } from '/core/logo.js';
import { setupNav } from '/core/nav.js';
import { exportProgress, importProgress } from '/core/progress.js';
import { recordOf } from '/core/records.js';
import { WORLD as PODIUM, createPodium } from '/core/podium.js';
import { LocalSession, NetSession } from '/core/session.js';
import { Stage } from '/core/stage.js';

const $ = (sel) => document.querySelector(sel);
const LEVELS = ['Łatwy', 'Średni', 'Trudny'];
const LEVELS_MANY = ['Łatwe', 'Średnie', 'Trudne'];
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

const stage = new Stage($('#stage'), $('#screen'), $('#labels'));
const input = new Input();
const audio = new GameAudio(store.get('muted') === '1');
const bar = new BarHider($('#swipe'));

/** Wersja solo to jeden plik otwierany z dysku (tools/solo.js). Nie ma w niej serwera, więc nie ma też gry z innymi. */
const solo = globalThis.GORLICJADA_SOLO ?? null;
const info = solo ? { games: solo.games, urls: [] } : await fetch('/api/info').then((r) => r.json());
const games = info.games;
const menu = menuOf(games); // turniej i trójbój stoją w menu obok gier, starsze gry za kaflem Arcade
const entries = [...menu.main, ...menu.arcade];
const poster = (game) => {
  const url = games.includes(game) ? `/games/${game.id}/poster.jpg` : `/${game.id}.jpg`;
  return solo ? solo.images[url] : url;
};
const isParty = (game) => playersOf(game).max > 2; // gra dla więcej niż dwóch osób

const emptyLobby = () => ({ players: Array(MAX_SEATS).fill(null), proposal: null, match: null, seat: null });

const app = {
  selected: entries.find((g) => g.id === store.get('game')) ?? games[0],
  lobby: emptyLobby(),
  online: false,
  joined: false,
  version: null,
  stale: false, // serwer ma nowszą wersję gry niż ta strona
  replaced: false,
  play: null, // { mode: 'solo' | 'duo' | 'net', game, session, slot, players, … }
  ask: store.get('name') ? null : 'name', // okno otwarte przez gracza: name | solo | garage | duo | net | install | progress
  short: null, // długość turnieju wybrana w oknie przed startem
  attract: null,
  lastStage: null, // ostatnia trasa kariery
  lastRival: null, // z kim był ostatni mecz, jeśli rywal wciąż jest do pokonania
};

// ---------- rywale: gra z polem rivals w game.json ----------

/** Najlepszy wynik z każdym pokonanym rywalem: { kluska: [11, 6], … }. Zapisane w przeglądarce, osobno dla każdej gry. */
function beaten(game) {
  try { return JSON.parse(store.get(`rivals.${game.id}`)) ?? {}; } catch { return {}; }
}

/** Który rywal jest następny do pokonania. Równe liczbie rywali, gdy pokonani są wszyscy. */
function nextRival(game) {
  const done = beaten(game);
  const i = game.rivals.findIndex((r) => !done[r.id]);
  return i < 0 ? game.rivals.length : i;
}

/** Po której stronie gracz stoi w trybie solo: 0 po lewej, 1 po prawej. Wybiera się to w grach z `sides` w game.json. */
const sideOf = (game) => (game.sides && store.get(`side.${game.id}`) === '1' ? 1 : 0);

/** Przycisk do okna przed grą solo: przechodzi na drugą stronę. */
function sideAct(game) {
  const side = sideOf(game);
  return game.sides && [`Strona: ${side ? 'prawa' : 'lewa'}`, () => { audio.ui(); store.set(`side.${game.id}`, String(1 - side)); render(); }];
}

const isChampion = (game) => !!game.rivals && nextRival(game) === game.rivals.length;

/** Ile nagród (`prize` w game.json) gracz już zdobył. */
const prizesOf = (game) => (game.rivals ?? []).filter((r) => r.prize && beaten(game)[r.id]).length;

/** Zapisuje wygraną. Zwraca nagrodę, jeśli rywal ją ma i padł po raz pierwszy. */
function beatRival(game, rival, [mine, theirs]) {
  const done = beaten(game);
  const best = done[rival.id];
  if (!best || mine - theirs > best[0] - best[1]) done[rival.id] = [mine, theirs];
  store.set(`rivals.${game.id}`, JSON.stringify(done));
  return best ? null : rival.prize ?? null;
}

// ---------- kariera: gra z polami stages i garage w game.json ----------

const careerOf = (game) => readCareer(store.get(`career.${game.id}`), game);
const upper = (text) => text[0].toUpperCase() + text.slice(1);
/** Jak gra nazywa swoje trasy (pole place w game.json): mianownik, biernik, dopełniacz i pytanie przy wyborze. */
const placeOf = (game) => ({ nom: 'trasa', acc: 'trasę', gen: 'trasy', ask: 'Którą trasą?', ...game.place });
/** Czy wynik to miejsce w stawce. W grze z polem points ludzie liczą między sobą punkty, a stawka jest tylko w karierze. */
const placed = (game, career) => !!game.field && (career || !game.points);
const saveCareer = (game, career) => store.set(`career.${game.id}`, JSON.stringify(career));
/** Podpis własnego rekordu na karcie: pole records w game.json to jednostka, np. metry. */
function ownRecord(game, stage) {
  const best = game.records && recordOf(game.id, stage.id);
  return best ? `rekord ${String(best).replace('.', ',')}\u00a0${game.records}` : null;
}
const zl = (n) => `${String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}\u00a0zł`;

/** Inne osoby, które są teraz w pokoju. */
const others = () => app.lobby.players.filter((p, i) => p?.online && i !== app.lobby.seat);
const inMatch = () => app.lobby.match?.slots.some((s) => s.seat === app.lobby.seat && s.seat !== null);

// ---------- moduły gier ----------

const modules = new Map();
function loadGame(id) {
  if (!modules.has(id)) {
    const parts = ['sim', 'client', 'bot'].map((f) => import(`${solo ? 'app' : ''}/games/${id}/${f}.js`));
    modules.set(id, Promise.all(parts).then(([sim, client, bot]) => ({ sim, client, bot })).catch((e) => {
      modules.delete(id);
      throw e;
    }));
  }
  return modules.get(id);
}

const newSeed = () => (Math.random() * 2 ** 31) | 0;

function botDriver(bot, slot, level) {
  const memory = bot.createBotMemory(newSeed(), level);
  return (state) => bot.bot(state, slot, memory);
}

// ---------- pokaz w menu ----------

let turn = 0;
let turnTimer = 0;

async function startAttract() {
  const game = app.selected;
  // Scena siedzi między napisem a panelem menu
  const region = () => ({ top: $('#logo').getBoundingClientRect().bottom * (game === CUP ? 0.62 : 0.4), bottom: Math.max(120, $('#bank').offsetTop - $('#hub').scrollTop + innerHeight * 0.07), open: true });
  if (game === CUP) {
    const view = createPodium({ audio: silentAudio, calm, order: [0, 1, 2, 3] });
    app.attract = { view, podium: true };
    stage.show(view, PODIUM, region);
    return;
  }
  // Trójbój i Arcade pokazują po kolei swoje gry
  const reel = game === TRIO ? TRIO.games : game === ARCADE ? menu.arcade.filter((g) => games.includes(g)).map((g) => g.id) : null;
  const shown = reel ? games.find((g) => g.id === reel[turn % reel.length]) : game;
  clearTimeout(turnTimer);
  if (reel) {
    turn++;
    turnTimer = setTimeout(() => { if (!app.play && app.selected === game) startAttract(); }, 14000);
  }
  try {
    const { sim, client, bot } = await loadGame(shown.id);
    if (app.play || app.selected !== game) return;
    const view = client.createView({ audio: silentAudio, calm, game: shown, prizes: prizesOf(shown) });
    const drivers = Array.from({ length: playersOf(shown).max }, (_, i) => botDriver(bot, i, 1));
    const session = new LocalSession({ sim, seed: newSeed(), onEvent: (e) => view.event(e), drivers, setup: { stage: stageFor(shown) } });
    session.match.count = 1;
    app.attract = { view, session, names: [] };
    stage.show(view, sim.WORLD, region);
  } catch (e) {
    console.error(e);
    toast(`${game.title}: gra się nie wczytała.`);
  }
}

// ---------- rozgrywka ----------

/**
 * bots: poziom botów na wolnych miejscach, id rywala (rivals w game.json) albo null (bez botów). cup: trwający turniej w grze na jednym urządzeniu.
 * pick: wybrana trasa (null: losowa), route: trasa narzucona przez serwer, career: wyścig kariery na trasie pick.
 */
async function beginPlay({ mode, game, bots = null, slot = 0, players = 2, n = 0, id = null, short = false, cup = null, pick = null, route = null, career = false }) {
  const last = app.play?.game === game ? app.play.stage : null;
  app.ask = null;
  app.short = null;
  if (cupById(game.id)) {
    cup = newCup(game, games, bots === null ? 2 : playersOf(game).max, short);
    game = games.find((g) => g.id === cup.games[0]);
  }
  let mod;
  try {
    mod = await loadGame(game.id);
  } catch (e) {
    console.error(e);
    toast(`${game.title}: gra się nie wczytała.`);
    if (mode === 'net') conn.send({ t: 'leave' });
    return;
  }
  if (mode === 'net' && !inMatch()) return;
  app.attract = null;
  const rival = (!cup && game.rivals?.find((r) => r.id === bots)) || null;
  if (mode === 'solo' && !cup) slot = sideOf(game);
  route ??= stageFor(game, pick, last);
  const own = career && careerOf(game);
  const setup = own ? { stage: route, career: true, pace: own.pace, car: game.garage ? own.car : null } : { stage: route, car: null };
  const view = mod.client.createView({ audio, calm, game, rival, side: mode === 'solo' ? slot : 0, prizes: mode === 'net' ? 0 : prizesOf(game) });
  const onEvent = (e) => view.event(e);
  const play = { mode, game, bots, rival, slot, id, cup, pick, stage: route, career, view, shownCount: null, overAt: 0, lastStatus: null };
  if (mode === 'net') {
    play.session = new NetSession({ sim: mod.sim, slot, players, n, send: (m) => conn.fast(m), onEvent, setup });
  } else {
    const humans = mode === 'duo' ? 2 : 1;
    const total = cup ? cup.points.length : bots === null ? humans : playersOf(game).max;
    const drivers = Array.from({ length: total }, (_, i) => (i >= slot && i < slot + humans ? () => input.read(i - slot) : botDriver(mod.bot, i, bots)));
    play.session = new LocalSession({ sim: mod.sim, seed: newSeed(), onEvent, drivers, setup });
    players = total;
    if (mode === 'duo') play.slot = null;
  }
  play.players = players;
  play.score = Array(players).fill(placed(game, career) ? null : 0);
  app.play = play;
  if (rival) app.lastRival = rival.id;
  // Pierwsza gra turnieju czeka, aż wszyscy przeczytają zasady. Zasady następnych są przy tabeli wyników.
  play.intro = cupOf(play)?.at === 0 && !(mode === 'net' && app.lobby.match?.started);
  if (play.intro && mode !== 'net') play.session.pause();
  document.body.dataset.screen = 'game';
  document.body.classList.add('playing');
  document.body.classList.remove('finale');
  $('#hub').hidden = true;
  $('#game').hidden = false;
  input.mountTouch($('#touch'), game.touch ?? { pad: ['left', 'right'], buttons: ['a'] });
  input.start(mode === 'duo' ? 'duo' : 'solo');
  renderHelp(game, mode);
  buildHud(play);
  stage.show(view, mod.sim.WORLD, isTouch ? touchRegion(game) : undefined);
  bar.start();
  document.activeElement?.blur();
  render();
  if (mode === 'net' && !play.intro) conn.send({ t: 'loaded', id });
}

/** Miejsce na scenę obok przycisków telefonu. */
function touchRegion(game) {
  const round = ['up', 'down'].every((b) => game.touch?.pad?.includes(b));
  // Okrągły pad stoi z boku planszy. W grach oglądanych z boku postacie chodzą przy dole ekranu, więc scena idzie wyżej.
  return () => (round ? { top: 0, bottom: innerHeight, left: Math.min(196, innerWidth * 0.23), right: innerWidth } : { top: 0, bottom: innerHeight - 64 });
}

/** Turniej, w którym gra ten mecz, albo undefined. */
const cupOf = (p) => (p?.mode === 'net' ? app.lobby.match?.cup : p?.cup) ?? undefined;

function closeIntro() {
  const p = app.play;
  p.intro = false;
  if (p.mode === 'net') conn.send({ t: 'loaded', id: p.id });
  else p.session.resume();
  render();
}

/** Koniec turnieju: scena z podium zamiast planszy. */
function showPodium(p, cup) {
  p.podium = true;
  p.finaleAt = performance.now();
  document.body.classList.add('finale');
  stage.show(createPodium({ audio, calm, order: standings(cup), names: names(), notes: cup.points.map((x) => `${x} pkt`) }), PODIUM,
    () => ({ top: 0, bottom: innerHeight - Math.min(112, innerHeight * 0.26) })); // pod sceną jest miejsce na przyciski
}

function endPlay() {
  if (app.stale) { location.reload(); return; }
  app.play = null;
  input.stop();
  document.body.dataset.screen = 'hub';
  document.body.classList.remove('playing', 'finale');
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
  if (p.mode === 'net') conn.send({ t: 'pause' });
  else p.session.pause();
  render();
}

function resumePlay() {
  const p = app.play;
  backToFullscreen();
  if (p?.mode === 'net') conn.send({ t: 'resume' });
  else p?.session.resume();
  render();
}

function names() {
  const p = app.play;
  if (p.mode === 'net') {
    const slots = app.lobby.match?.slots;
    return Array.from({ length: p.players }, (_, i) => slots?.[i]?.name ?? p.names?.[i] ?? `Gracz ${i + 1}`);
  }
  const mine = store.get('name') || 'Gracz 1';
  if (p.career) return [mine];
  if (!isParty(p.game) && !p.cup) {
    const both = [mine, p.rival?.name ?? (p.mode === 'solo' ? `Bot (${LEVELS[p.bots].toLowerCase()})` : 'Gracz 2')];
    return p.slot === 1 ? both.reverse() : both;
  }
  const humans = p.mode === 'duo' ? [mine, 'Gracz 2'] : [mine];
  return [...humans, ...BOT_NAMES].slice(0, p.players);
}

// ---------- pętla ----------

let lastFrame = performance.now();
let time = 0;
function frame(now) {
  requestAnimationFrame(frame);
  stage.measure(now - lastFrame);
  if (app.play && now - lastFrame < 5000) meter.frame = Math.max(meter.frame, now - lastFrame);
  const ms = Math.min(100, now - lastFrame);
  lastFrame = now;
  time += ms / 1000;
  const current = app.play ?? app.attract;
  if (!current) return;
  const { session } = current;
  session?.advance(ms, () => input.read(0));
  if (current.podium) {
    stage.draw(null, { dt: ms / 1000, time, hub: !app.play, slot: null, names: [] });
    if (app.play && !current.finale && now - current.finaleAt > 3600) { current.finale = true; render(); }
    return;
  }
  const { status, count } = session.info;
  const frozen = app.play && status === 'paused';
  session.view((state) => stage.draw(state, {
    dt: frozen ? 0 : ms / 1000, time, status, count, hub: !app.play, slot: current.slot ?? null, names: current.names ?? [],
  }));
  if (app.play) updateHud(app.play, now);
  else if (status === 'over') {
    current.overAt ??= now;
    if (now - current.overAt > 4500) { app.attract = null; startAttract(); }
  }
}

/** W grze z pełną stawką (field w game.json) zamiast punktów liczy się miejsce, także wśród zawodników komputera. */
const shownScore = (p, value) => (placed(p.game, p.career) ? `${p.game.field - value}.` : Number.isInteger(value) ? value : value.toFixed(1).replace('.', ','));

/** Gry dla dwóch osób mają duży wynik po bokach, gry grupowe rząd plakietek u góry. */
function buildHud(p) {
  const party = isParty(p.game);
  $('#game').classList.toggle('party', party);
  const field = placed(p.game, p.career);
  $('#game').classList.toggle('field', field);
  $('#hud').className = party ? 'chips' : 'sides';
  $('#hud').hidden = p.career || (field && p.mode !== 'net'); // miejsce każdego gracza widać wtedy w jego kadrze
  $('#hud').replaceChildren(...Array.from({ length: p.players }, (_, i) => h('div', { class: party ? 'chip' : `side ${i ? 'right' : 'left'}`, style: `--c:var(--p${i + 1})` },
    h('span', { class: 'name' }), h('span', { class: 'score' }, field ? '–' : '0'))));
}

function updateHud(p, now) {
  const { status, count, score } = p.session.info;
  score.forEach((value, i) => {
    if (p.score[i] === value || (placed(p.game, p.career) && status === 'countdown')) return; // na starcie nie ma jeszcze miejsc
    const el = $('#hud').children[i]?.querySelector('.score');
    if (!el) return;
    el.textContent = shownScore(p, value);
    el.classList.remove('bump');
    void el.offsetWidth;
    if (value > p.score[i]) el.classList.add('bump');
    p.score[i] = value;
  });
  const digit = status === 'countdown' && (p.mode !== 'net' || p.session.synced) ? Math.max(1, Math.ceil(count / TICK_RATE)) : null;
  if (digit !== p.shownCount) {
    p.shownCount = digit;
    $('#count').replaceChildren(...(digit ? [h('span', {}, String(digit))] : []));
    if (digit) audio.tick(false);
    else if (status === 'playing') { audio.tick(true); helpTimer = setTimeout(() => $('#help').classList.add('off'), 5000); }
  }
  if (status !== p.lastStatus) {
    p.lastStatus = status;
    p.overAt = status === 'over' ? now : 0;
    if (status === 'over' && p.cup) p.cup = scoreCup(p.cup, score, p.session.info.winner, p.game.span);
    if (status === 'over' && p.rival && p.session.info.winner === p.slot) {
      p.prize = beatRival(p.game, p.rival, [score[p.slot], score[1 - p.slot]]);
      app.lastRival = null; // na kartach czeka już następny
    }
    if (status === 'over' && p.career) {
      p.outcome = finishRace(careerOf(p.game), p.stage, p.game.field - score[0], !!p.session.match.state.secret);
      saveCareer(p.game, p.outcome.career);
    }
    render();
  }
  // Chwila na radość, zanim wynik zasłoni ekran
  if (status === 'over' && !p.showResult && now - p.overAt > (p.game.points ? 4200 : cupOf(p) ? 2600 : 1900)) { // noty trzeba zdążyć przeczytać
    p.showResult = true;
    const cup = cupOf(p);
    if (cup && cupOver(cup)) showPodium(p, cup);
    render();
  }
}

// ---------- stan połączenia ----------

const linkText = () => {
  const fps = `${stage.fps} kl./s`;
  if (app.play?.mode !== 'net') return `Płynność: ${fps}`;
  return `${conn.fastLink.fresh ? 'UDP' : 'TCP'}, opóźnienie ${Math.round(meter.rtt)} ms, przerwy do ${Math.round(meter.gap)} ms, ${fps}`;
};

function toggleLink() {
  $('#net').hidden = !$('#net').hidden;
  $('#net').textContent = linkText();
}

setInterval(() => {
  if (app.play?.mode === 'net' && app.online) meter.tick({ session: app.play.session, fps: stage.fps, udp: conn.fastLink.fresh });
  if (!$('#net').hidden) $('#net').textContent = linkText();
}, 1000);

// ---------- widok menu ----------

function renderHub() {
  const g = app.selected;
  document.documentElement.style.setProperty('--accent', g.accent ?? '#cf2747');
  $('#game-title').textContent = g.title;
  $('#game-desc').textContent = g.description;
  $('#game-size').textContent = solo ? '' : g === ARCADE ? `${menu.arcade.length} pozycji, dla 2-4 osób` : isParty(g) ? `2-${playersOf(g).max} osoby` : '2 osoby';

  const inside = menu.arcade.includes(g); // otwarta półka Arcade
  const tile = (x) => h('button', {
    class: 'tile', type: 'button', 'aria-current': String(x === g), style: `--c:${x.accent ?? '#cf2747'};background-image:url(${poster(x)})`,
    onfocus: () => select(x), onclick: () => { if (x === ARCADE) openArcade(); else { select(x); focusFirst($('#actions')); } },
  }, h('span', {}, x.title));
  const back = inside && h('button', { class: 'back', type: 'button', 'aria-label': 'Wróć do głównych gier', onclick: closeArcade }, arrow());
  $('#games').classList.toggle('shelf', inside);
  $('#key-back').hidden = !inside;
  keepFocus($('#games'), entries.length < 2 ? [] : [back, ...(inside ? menu.arcade : menu.main).map(tile)]);

  const near = others();
  const buttons = [];
  if (g === ARCADE) {
    keepFocus($('#actions'), [button('Otwórz Arcade', openArcade, true)]);
    keepFocus($('#room'), roomContent());
    return;
  }
  if (near.length && !app.lobby.match) {
    buttons.push(button(near.length === 1 ? `Zagraj z: ${near[0].name}` : 'Zagraj razem', () => {
      audio.ui();
      if (g === CUP || g.stages || near.length + 1 < playersOf(g).max) { app.ask = 'net'; render(); } else conn.send({ t: 'propose', game: g.id }); // komplet ludzi: boty zbędne
    }, true));
  }
  buttons.push(button('Zagraj solo', () => { audio.ui(); app.ask = 'solo'; render(); }, !buttons.length));
  if (!isTouch && !solo) {
    buttons.push(button('Dwie osoby, jedna klawiatura', () => {
      audio.ui();
      if (isParty(g)) { app.ask = 'duo'; render(); } else beginPlay({ mode: 'duo', game: g });
    }));
  }
  if (needsHomeScreen && !solo) buttons.push(button('Pełny ekran', () => { app.ask = 'install'; render(); }));
  keepFocus($('#actions'), buttons);

  keepFocus($('#room'), roomContent());
}

function roomContent() {
  const { players, seat, match } = app.lobby;
  const move = h('button', { class: 'me', type: 'button', onclick: () => { audio.ui(); app.ask = 'progress'; render(); } }, 'przenieś postępy');
  const nameButton = () => h('button', { class: 'me', type: 'button', onclick: () => { app.ask = 'name'; render(); } }, 'zmień imię');
  if (solo) {
    return [h('div', { class: 'crew one' }, h('div', { class: 'seat', style: '--c:var(--p1)' }, h('span', { class: 'who' }, store.get('name') ?? ''),
      h('span', { class: 'cap' }, 'Wersja solo, działa bez serwera'), h('div', { class: 'mine' }, nameButton(), move)))];
  }
  if (!app.joined) return [h('p', { class: 'cap' }, 'Łączę z serwerem gry…')];
  if (seat === null) return [h('p', {}, 'Wszystkie miejsca są zajęte, więc na razie możesz grać na tym urządzeniu.')];
  const url = info.urls[0];
  const present = players.map((p, i) => ({ p, i })).filter((x) => x.p);
  const rename = (i) => i === seat && (present.length > 1 ? nameButton() : h('div', { class: 'mine' }, nameButton(), move));
  const out = [];

  if (present.length < 2) {
    out.push(url
      ? h('div', { class: 'join' },
        h('img', { src: '/api/qr.svg', alt: `Kod QR z adresem ${url}`, width: 116, height: 116 }),
        h('p', {}, 'Kolejne osoby, w tej samej sieci Wi-Fi, wpisują w przeglądarce:', h('strong', {}, url)))
      : h('p', { class: 'join-off' }, 'Ten komputer nie jest w żadnej sieci. Włącz Wi-Fi i uruchom grę ponownie, żeby zagrać na kilku urządzeniach.'));
  }
  if (present.length === 2) {
    const [a, b] = present;
    const seatEl = ({ p, i }) => h('div', { class: 'seat', style: `--c:var(--p${i + 1})` }, h('span', { class: 'who' }, p.name), rename(i));
    out.push(h('div', { class: 'seats' }, seatEl(a),
      h('div', {}, h('div', { class: 'tally' }, String(a.p.wins), h('i', {}, ':'), String(b.p.wins)), h('div', { class: 'cap' }, 'wygrane mecze'), a.p.cups + b.p.cups > 0 && h('div', { class: 'cap' }, `puchary ${a.p.cups} : ${b.p.cups}`)),
      seatEl(b)));
  } else {
    out.push(h('div', { class: `crew${present.length > 1 ? '' : ' one'}` }, ...present.map(({ p, i }) => h('div', { class: 'seat', style: `--c:var(--p${i + 1})` },
      h('span', { class: 'who' }, p.name), h('span', { class: 'cap' }, `wygrane: ${p.wins}${p.cups ? `, puchary: ${p.cups}` : ''}`), rename(i)))));
  }
  if (match) out.push(h('p', { class: 'cap left' }, `Trwa mecz: ${match.slots.filter((s) => s.seat !== null).map((s) => s.name).join(', ')}`));
  else if (present.length > 1 && present.length < MAX_SEATS && url) out.push(h('p', { class: 'cap left' }, 'Kolejna osoba: ', h('strong', {}, url)));
  return out;
}

/** Kafel Arcade zamienia rząd gier na swoją zawartość. */
function openArcade() {
  swapShelf(menu.arcade.find((g) => g.id === store.get('arcade')) ?? menu.arcade[0]);
}

function closeArcade() {
  swapShelf(ARCADE);
}

function swapShelf(game) {
  audio.ui();
  document.activeElement?.blur(); // inaczej zaznaczenie przeszłoby na przypadkowy kafel w tym samym miejscu
  select(game);
  if (!isTouch) $('#games [aria-current=true]')?.focus({ preventScroll: true });
}

function arrow() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M14.5 5l-7 7 7 7');
  svg.append(path);
  return svg;
}

function select(game) {
  if (app.selected === game) return;
  app.selected = game;
  store.set('game', game.id);
  if (menu.arcade.includes(game)) store.set('arcade', game.id);
  renderHub();
  startAttract();
}

let helpTimer;
function renderHelp(game, mode) {
  clearTimeout(helpTimer); // licznik z przerwanej gry zgasiłby podpowiedzi w następnej
  const labels = { left: ['←', 'A'], right: ['→', 'D'], up: ['↑', 'W'], down: ['↓', 'S'], a: ['Enter', 'Spacja'], b: ['Prawy Shift', 'Lewy Shift'] };
  const caps = (list) => list.map((x) => h('kbd', {}, x));
  // W pojedynkę działają oba zestawy naraz: WSAD i strzałki
  const both = (buttons) => {
    const ways = ['up', 'left', 'down', 'right'].filter((b) => buttons.includes(b));
    const keys = [1, 0].map((col) => ways.map((b) => labels[b][col]));
    const extra = buttons.filter((b) => b === 'a' || b === 'b').map((b) => (b === 'a' ? 'Spacja' : 'Shift'));
    return [...caps(keys[0]), keys[0].length > 0 && h('i', {}, 'lub'), ...caps(keys[1]), keys[0].length > 0 && extra.length > 0 && h('i', {}, 'lub'), ...caps(extra)].filter(Boolean);
  };
  const row = (who, col) => h('span', {}, who && `${who}: `, ...game.keys.map((k) => h('span', { class: 'use' }, ...(col === null ? both(k.buttons) : caps(k.buttons.map((b) => labels[b][col]))), ` ${k.label}`)));
  $('#help').classList.remove('off');
  const pause = h('span', {}, h('kbd', {}, 'P'), ' pauza');
  $('#help').replaceChildren(...(mode === 'duo' ? [row('Pierwsza osoba', 1), row('Druga osoba', 0)] : [row('', null)]), pause);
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

  const invite = inviteDialog();
  if (invite) return invite;
  if (app.ask === 'progress') {
    return {
      title: 'Przenieś postępy', plain: true, esc: closeAsk,
      text: `Pokonani rywale, kariera i rekordy są zapisane osobno w grze z serwerem i w wersji solo. ${solo ? 'Zapisz je tu do pliku i wczytaj w grze z serwerem albo na odwrót.' : 'Zapisz je tu do pliku i wczytaj w „Graj solo” albo na odwrót.'}`,
      note: 'Przy wczytywaniu zostaje lepszy z dwóch wyników.',
      acts: [['Zapisz do pliku', saveProgress], ['Wczytaj z pliku', loadProgress], ['Wróć', closeAsk]],
    };
  }
  if (app.ask === 'garage') return garageDialog(app.selected);
  if (app.ask === 'solo' || app.ask === 'duo' || app.ask === 'net') return botDialog(app.ask);
  if (app.ask === 'install') {
    return {
      title: 'Gra bez paska adresu',
      list: ['Dotknij „Udostępnij” (kwadrat ze strzałką). Jeśli go nie widać, jest w menu z trzema kropkami.', 'Wybierz „Do ekranu początkowego”.', 'Uruchom grę z nowej ikony GORLICJADA.'],
      acts: [['Rozumiem', closeAsk]], esc: closeAsk,
    };
  }
  if (!p) return null;

  const slots = (p.mode === 'net' && lobby.match?.slots) || [];
  const lost = slots.filter((s) => !s.online);
  if (p.podium && !p.finale) return null;
  if (lost.length) {
    const acts = [['Wróć do menu', leavePlay]];
    if (isParty(p.game)) acts.unshift(['Graj dalej z botem', () => conn.send({ t: 'drop' })]);
    const text = p.session.info.status === 'over' ? 'Można poczekać, aż połączenie wróci.' : 'Mecz poczeka i ruszy sam, gdy wróci połączenie.';
    return { title: `${lost.map((s) => s.name).join(', ')}: utracone połączenie`, text, acts };
  }
  if (p.podium) return finaleDialog(p);
  if (p.intro) return introDialog(p);
  const cup = cupOf(p);
  const { status, winner, score } = p.session.info;
  const who = names();
  const over = status === 'over' && p.showResult;
  const result = over && (cup ? cupResult(p, cup, who, winner) : isParty(p.game)
    ? { title: `Wygrywa ${who[winner]}!`, table: who.map((name, i) => ({ name, score: score[i], i })).sort((a, b) => (b.i === winner) - (a.i === winner) || b.score - a.score).map((r) => ({ ...r, score: shownScore(p, r.score) })), note: p.game.stages && `${upper(placeOf(p.game).nom)}: ${p.game.stages[p.stage].name}` }
    : { title: `Wygrywa ${who[winner]}!`, result: score });

  if (p.mode === 'net') {
    if (over) {
      const people = slots.filter((s) => s.seat !== null);
      const asked = people.filter((s) => s.rematch && s.seat !== lobby.seat).map((s) => s.name);
      const wins = people.map((s) => `${s.name} ${lobby.players[s.seat]?.wins ?? 0}`).join(', ');
      const text = result.text ?? (asked.length && !slots[p.slot]?.rematch ? `Rewanżu chce: ${asked.join(', ')}` : `Wygrane mecze: ${wins}`);
      return { ...result, text, acts: [againNet(p, cup ? 'Następna gra' : 'Rewanż'), ['Wróć do menu', leavePlay]] };
    }
    if (cup && lobby.match && !lobby.match.started) {
      const reading = slots.filter((s) => !s.loaded).map((s) => s.name);
      if (reading.length) return { title: p.game.title, text: `Czekam na: ${reading.join(', ')}`, acts: [['Wróć do menu', leavePlay]], plain: true };
    }
    if (status === 'paused') {
      const by = lobby.match?.pausedBy;
      return pauseDialog(by !== null && by !== undefined && by !== lobby.seat ? `Pauzę włącza ${lobby.players[by]?.name}.` : null);
    }
    return null;
  }
  if (over) {
    if (cup) return { ...result, acts: [['Następna gra', () => nextLocal(p)], ['Wróć do menu', leavePlay]] };
    const again = () => beginPlay({ mode: p.mode, game: p.game, bots: p.bots, pick: p.pick, career: p.career });
    if (p.rival) return rivalResult(p, result, winner === p.slot, again);
    if (p.career) return careerResult(p, again);
    const change = (p.bots !== null || p.game.stages) && [p.game.stages ? `Inna ${placeOf(p.game).nom}` : 'Zmień poziom', () => { endPlay(); app.ask = p.mode; render(); }];
    const title = !isParty(p.game) && p.mode === 'solo' && winner !== p.slot ? 'Tym razem bot' : result.title;
    return { ...result, title, acts: [['Jeszcze raz', again], change, ['Wróć do menu', leavePlay]].filter(Boolean) };
  }
  return status === 'paused' ? pauseDialog(null) : null;
}

/** Po wygranej z rywalem droga prowadzi do kart, na których odsłania się następny. */
function rivalResult(p, result, won, again) {
  const pick = () => { endPlay(); app.ask = 'solo'; render(); };
  const more = won && !isChampion(p.game);
  const acts = [['Jeszcze raz', again], [more ? 'Następny rywal' : 'Inny rywal', pick], ['Wróć do menu', leavePlay]];
  if (more) acts.unshift(acts.splice(1, 1)[0]);
  return {
    ...result, title: p.prize ? p.prize.title : won ? result.title : `Tym razem ${p.rival.name}`,
    text: `${p.rival.name}: „${won ? p.rival.loses : p.rival.wins}”`, note: p.prize?.text ?? null, acts,
  };
}

/** Karty rywali. Zakryty jest każdy, kto czeka za jeszcze niepokonanym. */
function rivalDialog(game) {
  const done = beaten(game);
  const next = nextRival(game);
  const last = game.rivals.findIndex((r) => r.id === app.lastRival);
  return {
    title: 'Wybierz rywala', plain: true, esc: closeAsk, focus: last >= 0 ? last : Math.min(next, game.rivals.length - 1), grid: game.rivals.length > 12 ? 'six folk many' : game.rivals.length > 6 ? 'six folk' : '',
    cards: game.rivals.map((r, i) => ({
      name: i > next ? '?' : r.name, about: r.about, hidden: i > next,
      mark: done[r.id] ? done[r.id].join(' : ') : i === next ? 'do pokonania' : '',
      draw: (canvas) => loadGame(game.id).then(({ client }) => client.drawPortrait(canvas, r.id, { hidden: i > next })).catch(console.error),
      run: () => { audio.ui(); beginPlay({ mode: 'solo', game, bots: r.id }); },
    })),
    acts: [sideAct(game), ['Wróć', closeAsk]].filter(Boolean),
  };
}

/** Kariera: trasy po kolei. Zamknięta jest każda za tą, na której nie było jeszcze podium. */
function careerDialog(game) {
  const career = careerOf(game);
  const open = openStage(career);
  const last = app.lastStage ?? open;
  const { nom, acc } = placeOf(game);
  const faster = () => { audio.ui(); saveCareer(game, { ...career, pace: (career.pace + 1) % game.paces.length }); render(); };
  return {
    title: 'Kariera', plain: true, esc: closeAsk, focus: Math.min(last, open), canvas: [264, 176], grid: game.stages.length % 5 ? 'four' : 'five',
    text: `${isMaster(career) ? 'Puchar stoi na półce.' : `Miejsce na podium otwiera następną ${acc}.`}${game.garage ? ` Twoje auto: ${game.garage[career.car].name}.` : ''}`,
    cards: game.stages.map((stage, i) => ({
      name: i > open ? '?' : stage.name, about: stage.about, hidden: i > open, label: `Zamknięta ${nom}`,
      mark: career.places[i] ? `${career.places[i]}. miejsce` : i === open ? `nowa ${nom}` : '', good: career.places[i] > 0 && career.places[i] <= TOP,
      record: i <= open && ownRecord(game, stage),
      draw: (canvas) => loadGame(game.id).then(({ client }) => client.drawStage(canvas, i, { hidden: i > open })).catch(console.error),
      run: () => { audio.ui(); app.lastStage = i; beginPlay({ mode: 'solo', game, pick: i, career: true }); },
    })),
    acts: [
      game.garage && [`Garaż (${zl(career.cash)})`, () => { audio.ui(); app.ask = 'garage'; render(); }],
      game.paces && [`Rywale: ${game.paces[career.pace]}`, faster],
      ['Wróć', closeAsk],
    ].filter(Boolean),
  };
}

function garageDialog(game) {
  const career = careerOf(game);
  const back = () => { audio.ui(); app.ask = 'solo'; render(); };
  return {
    title: `Garaż: ${zl(career.cash)}`, id: 'garage', plain: true, esc: back, focus: career.car, canvas: [264, 176], grid: 'five',
    text: 'Każde następne auto jest szybsze i pewniej skręca, ale rywale na dalszych trasach też mają coraz lepsze.',
    cards: game.garage.map((car, i) => {
      const owned = career.cars.includes(i);
      return {
        name: car.name, about: car.about, mark: i === career.car ? 'jedziesz' : owned ? 'twoje' : zl(car.price), good: owned, dim: !owned && car.price > career.cash,
        draw: (canvas) => loadGame(game.id).then(({ client }) => client.drawCar(canvas, i, { hidden: !owned && car.price > career.cash })).catch(console.error),
        run: () => {
          const next = takeCar(career, game, i);
          if (!next) { audio.tone({ freq: 180, to: 130, dur: 0.16, type: 'triangle', gain: 0.12 }); toast(`Brakuje ${zl(car.price - career.cash)}`); return; }
          if (owned) audio.ui();
          else [784, 988, 1318].forEach((f, k) => audio.bell(f, k * 0.08, 0.12, 0.5));
          saveCareer(game, next);
          render();
        },
      };
    }),
    acts: [['Na trasę', back]],
  };
}

function careerResult(p, again) {
  const { career, place, prize, secret, opened, crowned } = p.outcome;
  const { nom, acc, gen } = placeOf(p.game);
  const { sim, match } = p.session;
  const go = (ask) => () => { endPlay(); app.ask = ask; render(); };
  const next = opened !== null && [`Dalej: ${p.game.stages[opened].name}`, () => { app.lastStage = opened; beginPlay({ mode: 'solo', game: p.game, pick: opened, career: true }); }];
  const finale = p.stage === p.game.stages.length - 1;
  const hint = place > TOP && !isMaster(career) && p.stage === openStage(career) ? `Miejsce na podium ${finale ? 'daje puchar' : `otwiera następną ${acc}`}.` : null;
  return {
    title: crowned ? 'Puchar jest twój!' : `${place}. miejsce`,
    text: p.game.garage ? `Nagroda: ${zl(prize)}${secret ? ', w tym premia za skrytkę' : ''}` : sim.summary?.(match.state),
    note: crowned ? p.game.champion : opened !== null ? `Otwarta nowa ${nom}: ${p.game.stages[opened].name}` : hint,
    acts: [next, ['Jeszcze raz', again], p.game.garage && ['Garaż', go('garage')], [`Wybór ${gen}`, go('solo')], ['Wróć do menu', leavePlay]].filter(Boolean),
  };
}

/** Trasa na wyścig z ludźmi. Tu otwarte są wszystkie. */
function stageDialog(game, mode) {
  const ride = (pick) => {
    audio.ui();
    if (mode === 'net') { closeAsk(); conn.send({ t: 'propose', game: game.id, stage: pick }); } else beginPlay({ mode, game, pick });
  };
  const card = (name, about, i) => ({ name, about, mark: '', draw: (canvas) => loadGame(game.id).then(({ client }) => client.drawStage(canvas, i)).catch(console.error), run: () => ride(i) });
  return {
    title: placeOf(game).ask, plain: true, esc: closeAsk, focus: 0, canvas: [264, 176], grid: 'six',
    cards: [card('Losowa', 'Niech los wybierze za was.', null), ...game.stages.map((s, i) => card(s.name, s.about, i))],
    acts: [['Wróć', closeAsk]],
  };
}

/** Przycisk „dalej” w grze po sieci: ruszamy, gdy wcisną go wszyscy. */
function againNet(p, label) {
  const slots = app.lobby.match?.slots ?? [];
  const waiting = slots.filter((s) => s.seat !== null && !s.rematch).map((s) => s.name);
  return slots[p.slot]?.rematch ? [`Czekam na: ${waiting.join(', ')}`, null] : [label, () => conn.send({ t: 'rematch' })];
}

function nextLocal(p) {
  const cup = nextCup(p.cup, games);
  beginPlay({ mode: p.mode, game: games.find((g) => g.id === cup.games[cup.at]), bots: p.bots, cup });
}

// ---------- turniej ----------

function introDialog(p) {
  const cup = cupOf(p);
  const list = cup.games.map((id) => games.find((g) => g.id === id).title).join(', ');
  const rule = cup.kind === TRIO.id ? 'Zwycięzca konkurencji dostaje 100 punktów, a przegrany tym mniej, im dalej został w tyle.' : 'Ostatnia gra liczy się podwójnie.';
  return {
    title: `Na początek: ${p.game.title}`, text: p.game.description, note: `Plan: ${list}. ${rule}`,
    acts: [['Gramy', closeIntro], ['Wróć do menu', leavePlay]],
  };
}

function cupResult(p, cup, who, winner) {
  const next = games.find((g) => g.id === cup.games[cup.at + 1]);
  const final = cup.at + 2 === cup.games.length;
  const trio = cup.kind === TRIO.id;
  const stage = final ? (trio ? 'Ostatnia konkurencja' : 'Finał za podwójne punkty') : `${trio ? 'Konkurencja' : 'Gra'} ${cup.at + 2} z ${cup.games.length}`;
  return {
    title: `${p.game.title}: wygrywa ${who[winner]}`,
    table: standings(cup).map((i) => ({ name: who[i], extra: cup.gain?.[i] ? `+${cup.gain[i]}` : '', score: cup.points[i], i })),
    text: next && `${stage}: ${next.title}. ${next.description}`,
  };
}

function finaleDialog(p) {
  const more = `Jeszcze jeden ${cupById(cupOf(p).kind).title.toLowerCase()}`;
  const again = p.mode === 'net' ? againNet(p, more) : [more, () => nextLocal(p)];
  return { title: `Puchar zdobywa ${names()[standings(cupOf(p))[0]]}!`, low: true, acts: [again, ['Wróć do menu', leavePlay]] };
}

function inviteDialog() {
  const { proposal, seat, players } = app.lobby;
  const p = app.play;
  if (!proposal || seat === null || p?.mode === 'net') return null;
  const game = entries.find((g) => g.id === proposal.game);
  const { nom } = placeOf(game);
  const route = game.stages && (proposal.stage === null ? `${nom} losowa` : `${nom} ${game.stages[proposal.stage].name}`);
  const what = game === CUP ? `Turniej, ${proposal.short ? 'trzy gry' : 'wszystkie gry'}` : route ? `${game.title}, ${route}` : game.title;
  const nameOf = (s) => players[s]?.name ?? '';
  if (proposal.by === seat) {
    const waiting = players.map((x, i) => i).filter((i) => players[i]?.online && i !== seat && !proposal.yes.includes(i) && !proposal.no.includes(i));
    const cancel = () => { app.cancelled = true; conn.send({ t: 'cancel' }); };
    const ready = proposal.yes.length ? `Gra: ${proposal.yes.map(nameOf).join(', ')}. ` : '';
    return {
      title: what, text: `${ready}Czekam na: ${waiting.map(nameOf).join(', ')}`, esc: cancel,
      acts: [...(proposal.yes.length ? [['Zaczynamy', () => conn.send({ t: 'go' })]] : []), ['Anuluj', cancel]],
    };
  }
  if (proposal.no.includes(seat)) return null;
  if (proposal.yes.includes(seat)) return { title: what, text: 'Zaraz zaczynamy, czekam na pozostałych.', acts: [['Rezygnuję', () => conn.send({ t: 'decline' })]] };
  if (p) p.session.pause();
  const refuse = () => conn.send({ t: 'decline' });
  return { title: `${nameOf(proposal.by)} chce zagrać`, text: what, acts: [['Gramy!', () => conn.send({ t: 'accept' })], ['Nie teraz', refuse]], esc: refuse };
}

/** Wybór poziomu botów. Solo zawsze z botami, pozostałe tryby mogą się bez nich obyć. */
function botDialog(mode) {
  const game = app.selected;
  const party = isParty(game);
  if (mode === 'solo' && game.rivals) return rivalDialog(game);
  if (game.stages) return mode === 'solo' ? careerDialog(game) : stageDialog(game, mode);
  if (game === CUP && app.short === null) {
    const pick = (short) => { audio.ui(); app.short = short; if (mode === 'net' && others().length + 1 >= MAX_SEATS) run(null); else render(); };
    return { title: 'Turniej', text: 'Jak długo gramy?', acts: [['Krótki: trzy gry', () => pick(true)], ['Długi: wszystkie gry', () => pick(false)]], plain: true, esc: closeAsk };
  }
  function run(bots) {
    const { short } = app;
    audio.ui();
    if (bots !== null) store.set('level', bots);
    if (mode === 'net') { closeAsk(); conn.send({ t: 'propose', game: game.id, bots, short: !!short }); } else beginPlay({ mode, game, bots, short });
  }
  const levels = (party ? LEVELS_MANY : LEVELS).map((label, i) => [label, () => run(i)]);
  const last = Number(store.get('level') ?? 0);
  if (mode === 'solo') return { title: 'Zagraj solo', text: party ? 'Jak dobre mają być boty?' : 'Jak dobry ma być bot?', acts: levels, focus: last, plain: true, esc: closeAsk };
  return { title: 'Dobrać boty?', text: game === CUP ? 'Bez nich turniej we dwoje ma więcej różnych gier.' : 'Mogą zająć wolne miejsca w grze.', acts: [['Bez botów', () => run(null)], ...levels], focus: 0, plain: true, esc: closeAsk };
}

function pauseDialog(text) {
  const dropped = full.wanted && !document.fullscreenElement; // Esc zamknął pełny ekran, choć miał tylko zapauzować
  return {
    title: 'Pauza', text: text ?? (dropped ? 'Klawisz P pauzuje bez zamykania pełnego ekranu.' : null), note: linkText(), esc: resumePlay,
    acts: [
      ['Graj dalej', resumePlay],
      [audio.muted ? 'Włącz dźwięk' : 'Wycisz dźwięk', toggleSound],
      canFullscreen && (dropped ? ['Zostań w oknie', () => { full.wanted = false; render(); }] : [document.fullscreenElement ? 'Zamknij pełny ekran' : 'Pełny ekran', toggleFullscreen]),
      ['Wróć do menu', leavePlay],
    ].filter(Boolean),
  };
}

let dialog = null;
let dialogKey = '';
function renderDialog() {
  dialog = currentDialog();
  const key = dialog ? JSON.stringify([dialog.title, dialog.text, dialog.result, dialog.table, !!dialog.input, dialog.cards?.map((c) => [c.name, c.mark, c.dim, c.record]), dialog.acts.map((a) => [a[0], !a[1]])]) : '';
  const box = $('#overlay');
  if (key === dialogKey) return;
  const sameTitle = dialog && box.dataset.title === (dialog.id ?? dialog.title);
  const focused = sameTitle ? [...box.querySelectorAll('.btn, .card')].indexOf(document.activeElement) : -1;
  dialogKey = key;
  $('#hub').inert = !!dialog;
  box.classList.toggle('low', !!dialog?.low);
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
  const about = dialog.cards && h('p', { class: 'about' });
  const cards = (dialog.cards ?? []).map((c) => {
    const [width, height] = dialog.canvas ?? [220, 264];
    const canvas = h('canvas', { width, height, 'aria-hidden': 'true' });
    c.draw(canvas);
    const pick = (e) => e.currentTarget.focus({ preventScroll: true });
    return h('button', { class: 'card', type: 'button', 'data-row': 'cards', disabled: c.hidden, 'aria-label': c.hidden ? c.label ?? 'Zakryty rywal' : [c.name, c.mark, c.record].filter(Boolean).join(', '), onclick: tap(c.name, c.run), onfocus: () => { about.textContent = c.about; }, onmouseenter: pick },
      canvas, h('span', { class: 'who' }, c.name), (c.mark || !dialog.grid || dialog.grid.includes('folk')) && h('span', { class: `mark${c.good === false ? ' plain' : ''}` }, c.mark), c.record && h('span', { class: 'record' }, c.record));
  });
  const field = dialog.input && h('input', { id: 'field', value: dialog.input.value, maxLength: 14, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
  const card = h('form', { class: `dialog${dialog.cards ? ' wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dlg-title', onsubmit: (e) => { e.preventDefault(); if (dialog.input) dialog.acts[0][1](); } },
    h('h3', { id: 'dlg-title' }, dialog.title),
    dialog.result && h('div', { class: 'result' }, dialog.result.join(' : ')),
    dialog.table && h('div', { class: 'table' }, ...dialog.table.map((r) => h('div', { style: `--c:var(--p${r.i + 1})` }, h('span', { class: 'who' }, r.name), r.extra !== undefined && h('span', { class: 'extra' }, r.extra), h('b', {}, String(r.score))))),
    dialog.cards && h('div', { class: `cards ${dialog.grid ?? ''}` }, ...cards),
    about,
    dialog.text && h('p', {}, dialog.text),
    dialog.list && h('ol', {}, ...dialog.list.map((x) => h('li', {}, x))),
    dialog.note && h('p', { class: 'net' }, dialog.note),
    field && h('label', {}, dialog.input.label, field),
    h('div', { class: `acts${acts.length > 3 ? ' many' : ''}` }, ...acts));
  box.replaceChildren(card);
  box.dataset.title = dialog.id ?? dialog.title;
  box.hidden = false;
  if (field) { field.focus(); field.select(); return; }
  const all = [...cards, ...acts];
  const wanted = all[focused >= 0 ? focused : dialog.focus ?? 0];
  (wanted && !wanted.disabled ? wanted : all.find((a) => !a.disabled))?.focus();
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

function saveProgress() {
  audio.ui();
  const url = URL.createObjectURL(new Blob([exportProgress(games, store.get)], { type: 'application/json' }));
  h('a', { href: url, download: 'gorlicjada-postepy.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast('Plik z postępami jest w folderze Pobrane');
}

function loadProgress() {
  audio.ui();
  const field = h('input', { type: 'file', accept: '.json,application/json' });
  field.addEventListener('change', async () => {
    const changes = importProgress(games, store.get, await field.files[0].text().catch(() => ''));
    if (!changes) { toast('To nie jest plik z postępami z GORLICJADY'); return; }
    Object.entries(changes).forEach(([key, value]) => store.set(key, value));
    toast(Object.keys(changes).length ? 'Postępy wczytane' : 'Ten plik nie ma nic nowego');
    app.lastRival = null;
    app.lastStage = null;
    closeAsk();
    if (!app.play) startAttract(); // glut w menu mógł dostać nagrodę
  });
  field.click();
}

function closeAsk() {
  app.ask = null;
  app.short = null;
  render();
}

function toggleSound() {
  audio.setMuted(!audio.muted);
  store.set('muted', audio.muted ? '1' : '0');
  toast(audio.muted ? 'Dźwięk wyłączony' : 'Dźwięk włączony');
  render();
}

/** `wanted`: gracz chce grać na pełnym ekranie, nawet gdy Esc właśnie go zamknął. `lostAt`: kiedy to się stało. */
const full = { wanted: false, lostAt: -Infinity };
function toggleFullscreen() {
  full.wanted = !document.fullscreenElement;
  if (full.wanted) enterFullscreen().catch(() => { full.wanted = false; toast('Przeglądarka nie pozwala na pełny ekran.'); });
  else document.exitFullscreen();
}

/** Przeglądarka wpuszcza na pełny ekran tylko po naciśnięciu klawisza albo przycisku, więc powrót robi wznowienie gry. */
function backToFullscreen() {
  if (full.wanted) enterFullscreen().catch(() => {});
}

// ---------- pomocnicze ----------

/** Na telefonie i tablecie pierwsze dotknięcie przycisku włącza pełny ekran, jeśli system na to pozwala. */
const tap = (label, run) => () => {
  if (isTouch ? !/ekran|menu/i.test(label) : full.wanted && !/oknie|dźwięk/i.test(label)) enterFullscreen().catch(() => {});
  run();
};

function button(label, run, primary = false) {
  return h('button', { class: `btn${primary ? ' primary' : ''}`, type: 'button', onclick: tap(label, run) }, label);
}

function focusFirst(root) {
  if (isTouch) return;
  root.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}

/** Podmienia zawartość, nie gubiąc zaznaczenia klawiatury. */
function keepFocus(root, nodes) {
  const old = [...root.querySelectorAll('button')].indexOf(document.activeElement);
  const label = document.activeElement?.textContent;
  root.replaceChildren(...nodes.filter(Boolean));
  if (old < 0) return;
  const all = [...root.querySelectorAll('button:not(:disabled)')];
  // Najpierw ten sam przycisk, bo gdy ktoś dołącza do pokoju, kolejność się zmienia
  (all.find((b) => b.textContent === label) ?? all[Math.min(old, all.length - 1)])?.focus({ preventScroll: true });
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
    app.play.names = names();
    app.play.names.forEach((name, i) => { $('#hud').children[i].querySelector('.name').textContent = name; });
  } else {
    renderHub();
    stage.dirty = true;
  }
  renderDialog();
}

// ---------- serwer ----------

function onLobby(lobby) {
  const before = app.lobby;
  const p = app.play;
  app.lobby = lobby;
  if (before.seat !== null && p?.mode !== 'net') {
    lobby.players.forEach((x, i) => {
      if (i === lobby.seat) return;
      if (x?.online && !before.players[i]) { toast(`${x.name} dołącza do pokoju`); audio.bell(784, 0); audio.bell(1046, 0.12); }
      if (!x && before.players[i]) toast(`${before.players[i].name} wychodzi z pokoju`);
    });
  }
  if (before.proposal?.by === before.seat && before.seat !== null && !lobby.proposal && !lobby.match && others().length && !app.cancelled) toast('Nikt nie chce teraz grać');
  app.cancelled = false;
  if (p?.mode === 'net' && !inMatch()) endPlay();
  else render();
}

const meter = new LinkMeter((m) => (m.t === 'p' ? conn.fast(m) : conn.send(m)));
/** W wersji solo nikt nie słucha, więc wiadomości do serwera po prostu przepadają. */
const nobody = { fastLink: { fresh: false }, greet() {}, send() {}, fast() {} };
const conn = solo ? nobody : new Connection({
  hello: () => store.get('name') && { token: store.get('token'), name: store.get('name') },
  onStatus: (online) => {
    app.online = online;
    if (!online) {
      app.joined = false;
      app.lobby = emptyLobby();
    }
    render();
  },
  onMessage: (msg) => {
    const p = app.play;
    switch (msg.t) {
      case 's':
        if (p?.mode === 'net') p.session.receive(msg);
        break;
      case 'o':
        if (p?.mode === 'net' && msg.n === p.session.n) p.session.opponent(msg.p, msg.c);
        break;
      case 'p':
        meter.receive(msg.x);
        break;
      case 'welcome':
        store.set('token', msg.token);
        app.joined = true;
        if (app.version && msg.v !== app.version) app.stale = true;
        app.version = msg.v;
        if (app.stale && p?.mode !== 'solo' && p?.mode !== 'duo') location.reload();
        break;
      case 'lobby': {
        const { t, ...lobby } = msg;
        onLobby(lobby);
        break;
      }
      case 'start':
        beginPlay({ mode: 'net', game: games.find((g) => g.id === msg.game), slot: msg.slot, players: msg.players, n: msg.n, id: msg.id, route: msg.stage });
        break;
      case 'note':
        toast(msg.text);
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
  if (e.code === 'Escape' && (dialog || app.play || menu.arcade.includes(app.selected))) e.preventDefault(); // Safari zamykałoby też pełny ekran włączony zielonym przyciskiem
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const typing = document.activeElement?.matches?.('input');
  if (app.play?.session.info.status === 'countdown' && !dialog) backToFullscreen(); // pauzę mogła zakończyć druga osoba
  if (e.code === 'Escape') {
    // Drugie Esc zaraz po wyjściu z pełnego ekranu to wciąż to samo „pauza!”, a nie wznowienie
    if (dialog?.esc === resumePlay && performance.now() - full.lostAt < 800) return;
    if (dialog) dialog.esc?.();
    else if (app.play) pausePlay();
    else if (menu.arcade.includes(app.selected)) closeArcade();
  } else if (typing) {
    return;
  } else if (e.code === 'KeyP' && app.play) {
    if (!dialog) pausePlay();
    else if (dialog.esc === resumePlay) resumePlay();
  } else if (e.code === 'KeyI') toggleLink();
  else if (e.code === 'KeyM') toggleSound();
  else if (e.code === 'KeyF' && (dialog || !app.play)) toggleFullscreen(); // w trakcie gry nie, bo F leży tuż obok D
});

$('#pause-btn').addEventListener('click', pausePlay);
document.addEventListener('visibilitychange', () => { if (document.hidden) pausePlay(); });
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) full.wanted = true;
  else if (full.wanted) {
    // Nie F i nie przycisk, więc Esc, które zjadła przeglądarka: robimy to, co zrobiłoby w oknie
    if (isTouch) full.wanted = false; // tam na pełny ekran wraca się pierwszym dotknięciem przycisku
    if (app.play) { full.lostAt = performance.now(); pausePlay(); }
    else if (app.ask) dialog?.esc?.();
    else if (menu.arcade.includes(app.selected)) closeArcade();
    else full.wanted = false;
  }
  render();
});
blockGestures();

drawLogo($('#logo'), 'GORLICJADA');
render();
if (!dialog) focusFirst($('#actions'));
startAttract();
document.fonts?.load('900 40px Grandstander').then(() => { stage.dirty = true; });
requestAnimationFrame(frame);

// Dla testów przeglądarkowych (tools/e2e.js)
window.__app = Object.assign(app, { input, stage, conn });
