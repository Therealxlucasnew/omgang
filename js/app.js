// Forside, navigation og arket, som spil og værktøjer åbner i.
import { h, add, clear, store, players, playerEditor, countUp, pop, reducedMotion, segmented, settings, buzz, shuffle, toast, sfx, sfxDice } from './ui.js?v=mxxn0rtq';
import { GAMES, KIT, KINDS, MODE_TEXT } from './data.js?v=mxxn0rtq';
import { createDice } from './three-stage.js?v=mxxn0rtq';
import * as diceTools from './tools-dice.js?v=mxxn0rtq';
import * as cardTools from './tools-cards.js?v=mxxn0rtq';
import * as partyTools from './tools-party.js?v=mxxn0rtq';
import * as extraTools from './tools-extra.js?v=mxxn0rtq';

const TOOLS = {
  meyer: diceTools.meyer,
  yatzy: diceTools.yatzy,
  titusind: diceTools.titusind,
  skib: diceTools.skib,
  hlDice: diceTools.hlDice,
  diceRules: diceTools.diceRules,
  freeDice: diceTools.freeDice,
  snyd: diceTools.snyd,
  ring: cardTools.ring,
  hlCards: cardTools.hlCards,
  bussen: cardTools.bussen,
  ftd: cardTools.ftd,
  deck: partyTools.deck,
  bottle: partyTools.bottle,
  sandhed: partyTools.sandhed,
  picker: partyTools.picker,
  fingers: partyTools.fingers,
  coin: partyTools.coin,
  paranoia: partyTools.paranoia,
  countdown: partyTools.countdown,
  score: partyTools.score,
  teams: partyTools.teams,
  bracket: partyTools.bracket,
  draw: partyTools.draw,
  regler21: partyTools.regler21,
  buzz: partyTools.buzzTool,
  checklist: partyTools.checklist,
  ramTiden: extraTools.ramTiden,
  imposter: extraTools.imposter,
};

// Små tegninger af spillets ting (ingen emoji).
const ART = {
  dice: '<svg viewBox="0 0 64 48" aria-hidden="true"><g transform="rotate(-10 20 26)"><rect x="6" y="12" width="28" height="28" rx="6" class="a-fill"/><circle cx="14" cy="20" r="2.6" class="a-ink"/><circle cx="20" cy="26" r="2.6" class="a-ink"/><circle cx="26" cy="32" r="2.6" class="a-ink"/></g><g transform="rotate(12 46 22)"><rect x="34" y="8" width="24" height="24" rx="5" class="a-fill"/><circle cx="41" cy="15" r="2.3" class="a-ink"/><circle cx="51" cy="25" r="2.3" class="a-ink"/></g></svg>',
  cup: '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M20 6h24l6 34H14z" class="a-mode"/><path d="M14 40h36" class="a-line"/><path d="M21 12h22" class="a-line a-dim"/><rect x="48" y="30" width="12" height="12" rx="3" class="a-fill" transform="rotate(14 54 36)"/><circle cx="54" cy="36" r="1.8" class="a-ink"/></svg>',
  card: '<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="12" y="8" width="24" height="34" rx="4" class="a-mode" transform="rotate(-12 24 25)"/><rect x="28" y="6" width="24" height="34" rx="4" class="a-fill" transform="rotate(8 40 23)"/><path d="M40 17c-3-4-8 0-4 4l4 4 4-4c4-4-1-8-4-4z" class="a-red" transform="rotate(8 40 23)"/></svg>',
  bottle: '<svg viewBox="0 0 64 48" aria-hidden="true"><g transform="rotate(-24 32 24)"><path d="M8 18h28c4 0 6 3 10 3h8v6h-8c-4 0-6 3-10 3H8c-2 0-3-1-3-3v-6c0-2 1-3 3-3z" class="a-mode"/><rect x="14" y="18" width="14" height="12" class="a-fill"/><rect x="54" y="20" width="4" height="8" rx="1" class="a-fill"/></g></svg>',
  pen: '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M8 38c8-10 12 6 20-4s10-14 18-10" class="a-line a-modeline"/><g transform="rotate(40 46 18)"><rect x="42" y="2" width="8" height="26" rx="2" class="a-fill"/><path d="M42 28l4 8 4-8z" class="a-ink"/></g></svg>',
  people: '<svg viewBox="0 0 64 48" aria-hidden="true"><circle cx="22" cy="16" r="7" class="a-fill"/><path d="M8 42c0-9 6-14 14-14s14 5 14 14z" class="a-fill"/><circle cx="44" cy="18" r="6" class="a-mode"/><path d="M32 42c0-8 5-12 12-12s12 4 12 12z" class="a-mode"/></svg>',
  hand: '<svg viewBox="0 0 64 48" aria-hidden="true"><circle cx="20" cy="24" r="9" class="a-line a-modeline"/><circle cx="20" cy="24" r="3.5" class="a-mode"/><circle cx="44" cy="18" r="7" class="a-line"/><circle cx="44" cy="18" r="2.8" class="a-fill"/><circle cx="46" cy="38" r="5" class="a-line a-dim"/></svg>',
  coin: '<svg viewBox="0 0 64 48" aria-hidden="true"><ellipse cx="32" cy="27" rx="20" ry="14" class="a-modedeep"/><ellipse cx="32" cy="22" rx="20" ry="14" class="a-mode"/><path d="M24 25l3-8 5 5 5-5 3 8z" class="a-ink"/></svg>',
  timer: '<svg viewBox="0 0 64 48" aria-hidden="true"><circle cx="32" cy="27" r="16" class="a-line"/><path d="M32 27V16" class="a-line a-modeline"/><path d="M32 27l8 5" class="a-line"/><rect x="28" y="4" width="8" height="5" rx="2" class="a-fill"/></svg>',
  score: '<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="10" y="26" width="10" height="16" rx="2" class="a-fill"/><rect x="27" y="10" width="10" height="32" rx="2" class="a-mode"/><rect x="44" y="18" width="10" height="24" rx="2" class="a-fill"/></svg>',
};
const NAV_ICON = {
  spil: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="12" height="17" rx="2.5"/><path d="M19 7l1.5.4a2 2 0 011.4 2.5l-2.6 9.6a2 2 0 01-2.5 1.4L15 20.5"/><path d="M10 9.5v4M8 11.5h4"/></svg>',
  terninger: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1" class="dot"/><circle cx="12" cy="12" r="1" class="dot"/><circle cx="15.5" cy="15.5" r="1" class="dot"/></svg>',
  kit: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 6.5v5.5l3.5 2.2"/></svg>',
  folk: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2"/><path d="M3 20c0-3.6 2.6-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9.5" r="2.5"/><path d="M17.5 14.2c2.2.5 3.5 2.4 3.5 5.3"/></svg>',
};

const $ = (id) => document.getElementById(id);
let mode = store.get('mode', 'by');
let folder = null; // null viser mapperne
let view = 'spil'; // 'spil' eller 'kit'

// ---------- Forside: bordet med to terninger ----------
function hero() {
  const stage = h('div', { class: 'dice-stage hero-stage', 'aria-label': 'To terninger' });
  const total = h('strong', { class: 'hero-sum' }, '');
  const b = h('button', { class: 'btn btn-accent btn-block', type: 'button', disabled: true }, 'Slå terningerne');
  const el = h(
    'section',
    { class: 'hero', 'aria-label': 'Bordet' },
    stage,
    h('div', { class: 'hero-line' }, h('p', { class: 'hero-text' }, 'Spil til bordet, i byen og derhjemme.'), h('div', { class: 'hero-sumbox', 'aria-live': 'polite' }, h('span', {}, 'Sum'), total)),
    b,
  );
  createDice(stage, { count: 2 }).then((dice) => {
    stage.classList.add('is-ready');
    const roll = async (e) => {
      b.disabled = true;
      if (e) buzz(15);
      sfxDice(dice);
      const v = await dice.roll();
      countUp(total, v[0] + v[1], 350);
      pop(total);
      b.disabled = false;
    };
    b.addEventListener('click', roll);
    dice.onTap = () => roll(true);
    roll();
  });
  return el;
}

// ---------- Lister ----------
function levelPips(n) {
  const s = h('span', { class: 'lvl', role: 'img', 'aria-label': `Sværhedsgrad ${n} af 3` });
  for (let i = 1; i <= 3; i++) s.append(h('i', { class: i <= n ? 'on' : '' }));
  return s;
}

function gameCard(g, i) {
  const big = !!(g.tool && g.art);
  return h(
    'button',
    { class: 'gcard' + (big ? ' gcard-big' : ''), type: 'button', style: { '--i': String(Math.min(i, 7)) }, onclick: (e) => openGame(g, e.currentTarget) },
    h('span', { class: 'gcard-main' }, h('span', { class: 'gcard-name' }, g.name), h('span', { class: 'gcard-pitch' }, g.pitch), h('span', { class: 'gcard-meta' }, /\d$/.test(g.players) ? `${g.players} spillere` : g.players, levelPips(g.level))),
    big ? h('span', { class: 'gcard-art', html: ART[g.art] }) : null,
    g.tool && !big ? h('span', { class: 'gcard-tag' }, 'Med værktøj') : null,
  );
}

function kitCard(k, i) {
  return h(
    'button',
    { class: 'gcard gcard-big', type: 'button', style: { '--i': String(Math.min(i, 7)) }, onclick: (e) => openTool(k.name, k.tool, {}, e.currentTarget) },
    h('span', { class: 'gcard-main' }, h('span', { class: 'gcard-name' }, k.name), h('span', { class: 'gcard-pitch' }, k.pitch)),
    h('span', { class: 'gcard-art', html: ART[k.art] }),
  );
}

// Forsiden er mapper. En mappe åbner en liste med spil.
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const FOLDER_ICON = {
  alle: svg('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
  nye: svg('<path d="M12 3l2.2 5.6L20 9.3l-4.4 3.9 1.3 5.8L12 16l-4.9 3 1.3-5.8L4 9.3l5.8-.7z"/>'),
  terninger: svg('<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r=".9" fill="currentColor"/><circle cx="15" cy="15" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/>'),
  kort: svg('<rect x="8" y="3.5" width="11" height="15" rx="2.2" transform="rotate(8 13.5 11)"/><rect x="4.5" y="5.5" width="11" height="15" rx="2.2" transform="rotate(-8 10 13)"/>'),
  snak: svg('<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z"/>'),
  fraek: svg('<path d="M12 3c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.2 1.5.8 2.3 1.5 2.5C9.5 9 10.5 5.5 12 3z"/><path d="M12 19.5c-1.2 0-2.2-.9-2.2-2.1 0-1.100.9-1.700 2.200-3.400 1.300 1.700 2.200 2.300 2.200 3.400 0 1.200-1 2.100-2.200 2.100z"/>'),
  andet: svg('<path d="M13 3L5 13.500h5.500L10 21l8-10.500h-5.500z"/>'),
  regler: svg('<path d="M6 4h10.500A1.500 1.500 0 0 1 18 5.500V20H7.500A1.500 1.500 0 0 1 6 18.500z"/><path d="M9.500 9h5M9.500 12.500h5"/>'),
};
const FOLDERS = [
  { id: 'alle', name: 'Alle spil', text: 'Alt, I kan spille på telefonen.', test: (g) => !g.rulesOnly },
  { id: 'nye', name: 'Nyeste', text: 'De seneste spil, der er kommet til.', list: () => GAMES.filter((g) => g.mode.includes(mode) && !g.rulesOnly && g.id !== 'turnering').slice(-3).reverse() },
  { id: 'terninger', name: 'Terninger', text: 'Slå, snyd og saml point.', test: (g) => g.kind === 'terninger' && !g.rulesOnly },
  { id: 'kort', name: 'Kort', text: 'Appen har selv kortspillet.', test: (g) => g.kind === 'kort' && !g.rulesOnly },
  { id: 'snak', name: 'Snak', text: 'Spørgsmål, afsløringer og bluff.', test: (g) => g.kind === 'snak' && !g.rulesOnly },
  { id: 'fraek', name: 'Frække', text: 'Snakkespil med de frække kort slået til.', test: (g) => g.spicy },
  { id: 'andet', name: 'Hurtige', text: 'Tal, timing, hold og tegninger.', test: (g) => (g.kind === 'ingenting' || g.kind === 'ting') && !g.rulesOnly },
  { id: 'regler', name: 'Kun regler', text: 'Spil, I selv styrer. Appen viser bare reglerne.', test: (g) => g.rulesOnly },
];
const inFolder = (f) => (f.list ? f.list() : GAMES.filter((g) => g.mode.includes(mode) && f.test(g)));
let query = '';
const norm = (t) => t.toLowerCase().replace(/[.,]/g, '');

function folderCard(f, n, i) {
  return h(
    'button',
    { class: 'gcard folder folder-' + f.id, type: 'button', style: { '--i': String(Math.min(i, 7)) }, onclick: () => {
      folder = f.id;
      query = '';
      renderControls('fwd');
      renderList({ dir: 'fwd' });
      // Fokus følger med ind i mappen, så tastatur og skærmlæser står ved Tilbage.
      const back = $('controls').querySelector('.folder-back');
      if (back) back.focus({ preventScroll: true });
      window.scrollTo({ top: $('controls').getBoundingClientRect().top + window.scrollY - 76, behavior: 'smooth' });
    } },
    h('span', { class: 'gcard-main' }, h('span', { class: 'gcard-name' }, f.name), h('span', { class: 'gcard-pitch' }, f.text), h('span', { class: 'gcard-meta' }, `${n} spil`)),
    h('span', { class: 'folder-ico', html: FOLDER_ICON[f.id] }),
  );
}

// dir: 'fwd' (ind i en mappe), 'back' (ud igen) eller 'mode' (By/Pre). quiet: søgning, hvor kortene kun toner ind.
// Kortene er nye elementer hver gang, så deres animation starter af sig selv.
function renderList({ dir = '', quiet = false } = {}) {
  const list = $('list');
  clear(list);
  list.classList.toggle('list-in', !quiet);
  list.classList.toggle('list-quiet', quiet);
  if (dir) list.dataset.dir = dir;
  else delete list.dataset.dir;
  if (view === 'kit') {
    KIT.forEach((k, i) => list.append(kitCard(k, i)));
    return;
  }
  const f = FOLDERS.find((x) => x.id === folder);
  if (!f && query) {
    const q = norm(query);
    const hits = GAMES.filter((g) => norm(g.name).includes(q)).concat(GAMES.filter((g) => !norm(g.name).includes(q) && norm(g.pitch).includes(q)));
    list.classList.add('list-search');
    if (!hits.length) list.append(h('p', { class: 'empty' }, `Ingen spil matcher "${query}". Prøv et andet ord.`));
    hits.forEach((g, i) => list.append(gameCard(g, i)));
    return;
  }
  list.classList.remove('list-search');
  if (!f) {
    let i = 0;
    FOLDERS.forEach((x) => {
      const n = inFolder(x).length;
      if (n) list.append(folderCard(x, n, i++));
    });
    return;
  }
  const games = inFolder(f);
  if (!games.length) {
    list.append(h('p', { class: 'empty' }, 'Ingen spil i den mappe her. Prøv en anden.'));
    return;
  }
  games.forEach((g, i) => list.append(gameCard(g, i)));
}

// By/Pre-skifteren bygges én gang og bliver stående i siden, mens resten tegnes om.
// Ellers har brikken intet at glide fra, og fokus ryger ved hvert tryk.
let modeBar = null;
function modeBarEl() {
  if (!modeBar) {
    const sw = h('div', { class: 'modesw', role: 'group', 'aria-label': 'Hvor er I?' });
    [['by', 'By'], ['pre', 'Pre']].forEach(([m, label]) =>
      sw.append(
        h('button', { class: 'modesw-btn', type: 'button', 'data-m': m, onclick: () => {
          if (m === mode) return;
          mode = m;
          store.set('mode', mode);
          const cur = FOLDERS.find((x) => x.id === folder);
          if (cur && !inFolder(cur).length) folder = null;
          renderControls();
          renderList({ dir: 'mode' });
        } }, label),
      ),
    );
    modeBar = h('div', { class: 'modebar' }, sw);
  }
  const sw = modeBar.firstElementChild;
  sw.dataset.at = mode;
  [...sw.children].forEach((b) => {
    const on = b.dataset.m === mode;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  return modeBar;
}

// dir: 'fwd' eller 'back', når en mappe åbnes eller lukkes. Så glider indholdet ind fra den side.
function renderControls(dir = '') {
  const c = $('controls');
  document.documentElement.dataset.mode = mode;
  if (dir) c.dataset.dir = dir;
  else delete c.dataset.dir;
  if (view === 'kit') {
    clear(c);
    c.append(h('h2', { class: 'sec-title' }, 'Værktøjer'), h('p', { class: 'sec-text' }, 'Løse ting til bordet, uden et bestemt spil.'));
    return;
  }
  const bar = modeBarEl();
  [...c.children].forEach((k) => k !== bar && k.remove());
  if (bar.parentNode !== c) c.prepend(bar);
  const f = FOLDERS.find((x) => x.id === folder);
  const surprise = h('button', { class: 'chip chip-plain', type: 'button', onclick: () => {
    const pool = inFolder(f || FOLDERS[0]);
    if (f && f.id === 'fraek') store.set('spice', 'fræk');
    openGame(shuffle(pool)[0]);
  } }, 'Vælg et for os');
  if (!f) {
    c.append(h('p', { class: 'sec-text' }, MODE_TEXT[mode]), (() => {
      const input = h('input', { class: 'field search-in', type: 'search', placeholder: 'Søg spil', value: query, 'aria-label': 'Søg efter et spil', autocomplete: 'off', enterkeyhint: 'search' });
      input.addEventListener('input', () => {
        query = input.value.trim();
        // Mens man skriver, toner resultaterne bare ind. Ingen ny trappe for hvert bogstav.
        renderList({ quiet: true });
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') input.blur();
      });
      return h('div', { class: 'folder-head search-head' }, h('label', { class: 'search' }, h('span', { class: 'search-ico', html: svg('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>') }), input), surprise);
    })());
    return;
  }
  c.append(
    h('div', { class: 'folder-head' },
      h('button', { class: 'chip folder-back', type: 'button', onclick: () => {
        const was = folder;
        folder = null;
        renderControls('back');
        renderList({ dir: 'back' });
        // Fokus lander på den mappe, man kom fra.
        const tile = $('list').querySelector('.folder-' + was);
        if (tile) tile.focus({ preventScroll: true });
      } }, 'Tilbage'),
      surprise,
    ),
    h('h2', { class: 'sec-title' }, f.name),
    h('p', { class: 'sec-text' }, f.text),
  );
}

// ---------- Arket ----------
let sheetCleanup = null;
let lastFocus = null;
let wakeLock = null;
let wantAwake = false;

async function keepAwake(on) {
  wantAwake = on;
  try {
    if (on && navigator.wakeLock) {
      const lock = await navigator.wakeLock.request('screen');
      if (!wantAwake) return lock.release();
      wakeLock = lock;
    } else if (!on && wakeLock) {
      const lock = wakeLock;
      wakeLock = null;
      await lock.release();
    }
  } catch {
    /* skærmlås er kun en hjælp */
  }
}

let closeTimer = 0;
let playersPop = false;
const dropGhosts = () => document.querySelectorAll('.sheet-ghost').forEach((g) => g.remove());

// Et kort vokser op og bliver til arket. Selve arket må ikke skaleres (3D-lærredet måler sin plads),
// så det er en tom flade i arkets farve, der vokser, og arket toner ind oven på den til sidst.
function growFrom(fromEl) {
  const r = fromEl.getBoundingClientRect();
  if (!r.width || !r.height || !document.body.animate) return false;
  const ghost = h('div', { class: 'sheet-ghost', 'aria-hidden': 'true' });
  document.body.append(ghost);
  const W = window.innerWidth;
  const H = window.innerHeight;
  const anim = ghost.animate(
    [
      { transform: `translate(${r.left}px, ${r.top}px) scale(${r.width / W}, ${r.height / H})`, opacity: 0.6 },
      { opacity: 1, offset: 0.3 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 300, easing: 'cubic-bezier(.2, .9, .3, 1.2)', fill: 'both' },
  );
  // Fladen bliver liggende et øjeblik, til arket er tonet helt ind, og fjernes så.
  const done = () => setTimeout(() => ghost.remove(), 250);
  anim.addEventListener('finish', done);
  anim.addEventListener('cancel', () => ghost.remove());
  // Sikkerhedsnet: går billederne i stå (fane i baggrunden), må fladen aldrig blive liggende.
  setTimeout(() => ghost.remove(), 1200);
  return true;
}

// fromEl: kortet, der blev trykket på. Uden det (bundmenuen, Spillere) glider arket op nedefra som før.
function openSheet(title, build, fromEl) {
  closeSheet(true);
  clearTimeout(closeTimer);
  dropGhosts();
  lastFocus = document.activeElement;
  const sheet = $('sheet');
  const body = $('sheet-body');
  clear(body);
  $('sheet-title').textContent = title;
  const grow = !!(fromEl && fromEl.getBoundingClientRect && !reducedMotion() && growFrom(fromEl));
  sheet.classList.toggle('sheet-from-card', grow);
  sheet.hidden = false;
  document.body.classList.add('sheet-open');
  $('app').inert = true;
  body.scrollTop = 0;
  // Blev arket lukket igen inden næste billede (tilbage-knappen), skal det ikke åbnes bagefter.
  requestAnimationFrame(() => !sheet.hidden && document.body.classList.contains('sheet-open') && sheet.classList.add('is-open'));
  sheetCleanup = build(body) || null;
  // Telefonens tilbage-knap lukker arket i stedet for at forlade siden.
  try {
    if (!(history.state && history.state.sheet)) history.pushState({ sheet: 1 }, '');
  } catch {
    /* historik er kun en hjælp */
  }
  $('sheet-close').focus({ preventScroll: true });
  keepAwake(true);
}

window.addEventListener('popstate', () => {
  if (!$('sheet').hidden) closeSheet(false, true);
});

function closeSheet(instant, fromPop) {
  const sheet = $('sheet');
  dropGhosts();
  if (sheet.hidden) return;
  try {
    if (!instant && !fromPop && history.state && history.state.sheet) history.back();
  } catch {
    /* historik er kun en hjælp */
  }
  if (sheetCleanup) {
    try {
      sheetCleanup();
    } catch (err) {
      console.error(err);
    }
  }
  sheetCleanup = null;
  // Lukkes arket, før det er tonet ind, skal det ikke nå at blinke frem.
  const early = sheet.classList.contains('sheet-from-card') && Number(getComputedStyle(sheet).opacity) < 0.5;
  // Arket lukker altid nedad, også når det voksede ud af et kort.
  sheet.classList.remove('sheet-from-card', 'is-open');
  document.body.classList.remove('sheet-open');
  $('app').inert = false;
  keepAwake(false);
  const done = () => {
    sheet.hidden = true;
    clear($('sheet-body'));
  };
  clearTimeout(closeTimer);
  if (instant || early) done();
  else closeTimer = setTimeout(() => !sheet.classList.contains('is-open') && done(), reducedMotion() ? 0 : 300);
  if (lastFocus && lastFocus.focus && !instant) lastFocus.focus({ preventScroll: true });
  // Antallet af spillere ændrede sig, mens arket dækkede knappen: vis det, når den er synlig igen.
  if (playersPop && !instant) {
    playersPop = false;
    setTimeout(() => pop($('players-btn')), reducedMotion() ? 0 : 220);
  }
}

function mountTool(host, toolName, ctx) {
  const fn = TOOLS[toolName];
  const root = h('div', { class: 'tool-root' });
  host.append(root);
  let cleanup = null;
  try {
    cleanup = fn(root, ctx) || null;
  } catch (err) {
    console.error(err);
    root.append(h('p', { class: 'empty' }, 'Værktøjet kunne ikke starte. Luk og prøv igen.'));
  }
  return () => {
    if (cleanup) cleanup();
    root.remove();
  };
}

function rulesView(g) {
  const el = h('div', { class: 'rules' });
  const ol = h('ol', { class: 'rsteps' });
  g.steps.forEach((s) => ol.append(h('li', {}, s)));
  el.append(h('h3', { class: 'tool-sub' }, 'Sådan spiller I'), ol);
  if (g.table) {
    const t = h('table', { class: 'rtable' }, h('caption', {}, g.table.title));
    const tb = h('tbody');
    g.table.rows.forEach(([a, b]) => tb.append(h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, b))));
    t.append(tb);
    el.append(t);
  }
  if (g.variants && g.variants.length) {
    const ul = h('ul', { class: 'bullets' });
    g.variants.forEach((v) => ul.append(h('li', {}, v)));
    el.append(h('h3', { class: 'tool-sub' }, 'Husregler'), ul);
  }
  return el;
}

// Viser en rude med en kort indgang. Klassen fjernes igen, så intet bliver hængende på ruden.
function paneIn(pane, cls) {
  if (reducedMotion()) return;
  pane.classList.add(cls);
  const off = (e) => {
    if (e.target !== pane) return;
    pane.classList.remove(cls);
    pane.removeEventListener('animationend', off);
    pane.removeEventListener('animationcancel', off);
  };
  pane.addEventListener('animationend', off);
  pane.addEventListener('animationcancel', off);
}

function openGame(g, fromEl) {
  // Fra mappen Frække åbner snakkespillene med de frække kort.
  if (folder === 'fraek' && g.spicy) store.set('spice', 'fræk');
  openSheet(g.name, (body) => {
    const intro = h('div', { class: 'ginfo' }, h('p', { class: 'ginfo-pitch' }, g.pitch), h('p', { class: 'ginfo-meta' }, `${/\d$/.test(g.players) ? g.players + ' spillere' : g.players}. ${g.gear}.`));
    const pane = h('div', { class: 'pane' });
    body.append(intro);
    if (!g.tool) {
      body.append(pane);
      pane.append(rulesView(g));
      return null;
    }
    let off = null;
    let tab = store.get('seen:' + g.id, false) ? 'spil' : 'regler';
    // Spillet bliver stående, mens man slår reglerne op: de to visninger skjules kun for hinanden.
    const toolPane = h('div', {});
    const rulesPane = h('div', {});
    let mounted = false;
    pane.append(toolPane, rulesPane);
    let first = true;
    const show = () => {
      const back = tab === 'spil' && mounted && toolPane.hidden;
      intro.hidden = tab === 'spil';
      toolPane.hidden = tab !== 'spil';
      rulesPane.hidden = tab === 'spil';
      if (tab === 'spil' && !mounted) {
        mounted = true;
        store.set('seen:' + g.id, true);
        off = mountTool(toolPane, g.tool, { game: g });
      }
      if (tab !== 'spil') {
        clear(rulesPane).append(rulesView(g), h('button', { class: 'btn btn-accent btn-block', type: 'button', onclick: () => {
          tab = 'spil';
          tabs.set(tab);
          show();
        } }, mounted ? 'Tilbage til spillet' : g.toolLabel || 'Start spillet'));
      }
      if (back && toolPane.getAnimations) {
        // Et skjult spil starter ellers sine indgangsanimationer forfra, når det vises igen.
        // De spoles til slut. Animationer uden ende (fx en puls) kan ikke spoles og kører bare videre.
        try {
          toolPane.getAnimations({ subtree: true }).forEach((a) => {
            try {
              if (a.animationName) a.finish();
            } catch {
              /* uendelig animation */
            }
          });
        } catch {
          /* kun pynt */
        }
      }
      // Skiftet mellem Spil og Regler: reglerne glider ind, spillet toner kun (3D-lærredet må ikke flyttes).
      // Ikke ved åbningen, hvor hele arket allerede er i bevægelse.
      if (!first) paneIn(tab === 'spil' ? toolPane : rulesPane, tab === 'spil' ? 'pane-fade' : 'pane-in');
      first = false;
    };
    const tabs = segmented([['spil', g.toolLabel ? 'Værktøj' : 'Spil'], ['regler', 'Regler']], tab, (v) => {
      tab = v;
      show();
    }, 'Visning');
    body.append(h('div', {}, tabs), pane);
    show();
    return () => off && off();
  }, fromEl);
}

function openTool(title, toolName, ctx, fromEl) {
  openSheet(title, (body) => mountTool(body, toolName, ctx), fromEl);
}

function openPlayers() {
  openSheet('Spillere', (body) => {
    const ed = playerEditor();
    let armed = 0;
    const wipe = h('button', { class: 'btn btn-ghost btn-block', type: 'button', onclick: () => {
      if (!armed) {
        wipe.textContent = 'Tryk igen for at rydde';
        armed = setTimeout(() => {
          armed = 0;
          wipe.textContent = 'Ryd alle';
        }, 3000);
        return;
      }
      clearTimeout(armed);
      armed = 0;
      wipe.textContent = 'Ryd alle';
      players.set([]);
    } }, 'Ryd alle');
    body.append(
      h('p', { class: 'ginfo-meta' }, 'Rækkefølgen er turrækkefølgen. Navnene gemmes kun på denne telefon.'),
      ed,
      h('div', { class: 'tool-actions' },
        h('button', { class: 'btn btn-ghost btn-block', type: 'button', onclick: () => {
          players.set(shuffle(players.list()));
          toast('Rækkefølgen er blandet');
        } }, 'Bland rækkefølgen'),
        wipe,
      ),
      h('h3', { class: 'tool-sub' }, 'Lyd'),
      segmented([[true, 'Lyd til'], [false, 'Lyd fra']], settings.sound, (v) => (settings.sound = v), 'Lyd'),
      h('h3', { class: 'tool-sub' }, 'God stil ved bordet'),
      h('ul', { class: 'bullets' },
        h('li', {}, 'En tår er en lille slurk. Vand, sodavand og alkoholfri øl tæller lige så meget.'),
        h('li', {}, 'Alle må sige pas til et spørgsmål eller en straf uden at forklare sig.'),
        h('li', {}, 'Kør aldrig selv hjem, og hold øje med hinanden.'),
      ),
    );
    return () => {
      ed.cleanup();
      clearTimeout(armed);
    };
  });
}

// ---------- Navigation ----------
function setView(v) {
  view = v;
  document.querySelectorAll('.nav-btn[data-view]').forEach((b) => {
    const on = b.dataset.view === view;
    b.classList.toggle('is-on', on);
    if (on) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $('nav').dataset.at = view === 'kit' ? '2' : '0';
  renderControls();
  renderList();
}
function route() {
  const hash = location.hash.replace('#', '');
  if (hash === 'vaerktoejer') setView('kit');
  else {
    if (hash === 'by' || hash === 'pre') {
      mode = hash;
      store.set('mode', mode);
    }
    setView('spil');
  }
}

let lastCount = -1;
function playerCount() {
  const n = players.list().length;
  $('players-btn').textContent = n ? `${n} ${n === 1 ? 'spiller' : 'spillere'}` : 'Tilføj spillere';
  // Knappen popper, når antallet ændrer sig. Er den dækket af arket, venter det, til arket lukker.
  if (lastCount >= 0 && n !== lastCount) {
    if ($('sheet').hidden) pop($('players-btn'));
    else playersPop = true;
  }
  lastCount = n;
}

function init() {
  $('hero-host').append(hero());
  const nav = $('nav');
  const mk = (key, label, attrs) => h('button', { class: 'nav-btn', type: 'button', ...attrs }, h('span', { class: 'nav-ico', html: NAV_ICON[key] }), h('span', {}, label));
  add(nav, [
    mk('spil', 'Spil', { 'data-view': 'spil', onclick: () => {
      folder = null;
      query = '';
      if (location.hash && location.hash !== '#by' && location.hash !== '#pre') location.hash = mode;
      else setView('spil');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } }),
    mk('terninger', 'Terninger', { onclick: () => openTool('Terninger', 'freeDice', {}) }),
    mk('kit', 'Værktøjer', { 'data-view': 'kit', onclick: () => {
      location.hash = 'vaerktoejer';
      window.scrollTo({ top: 0 });
    } }),
    mk('folk', 'Spillere', { onclick: openPlayers }),
    h('span', { class: 'nav-pill', 'aria-hidden': 'true' }),
  ]);
  $('players-btn').addEventListener('click', openPlayers);
  initFullscreen();
  $('sheet-close').addEventListener('click', () => closeSheet());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('sheet').hidden) closeSheet();
  });
  players.subscribe(playerCount);
  playerCount();
  window.addEventListener('hashchange', route);
  route();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !$('sheet').hidden) keepAwake(true);
  });
}

// ---------- Fuld skærm ----------
// Android og computer: rigtig fuld skærm. iPhone kan det ikke i browseren, så dér peger vi på hjemmeskærmen.
function initFullscreen() {
  const b = $('fs-btn');
  const root = document.documentElement;
  const standalone = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
  const isOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (standalone()) {
    b.hidden = true;
    return;
  }
  const sync = () => {
    b.setAttribute('aria-pressed', String(isOn()));
    b.setAttribute('aria-label', isOn() ? 'Forlad fuld skærm' : 'Fuld skærm');
  };
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  b.addEventListener('click', async () => {
    const enter = root.requestFullscreen || root.webkitRequestFullscreen;
    const leave = document.exitFullscreen || document.webkitExitFullscreen;
    const allowed = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (!enter || !allowed) {
      toast(/iPhone|iPad|iPod/.test(navigator.userAgent) ? 'På iPhone: tryk Del og vælg Føj til hjemmeskærm. Så åbner Omgang i fuld skærm.' : 'Fuld skærm virker ikke her. Læg siden på hjemmeskærmen i stedet.');
      return;
    }
    try {
      if (isOn()) await leave.call(document);
      else await enter.call(root, { navigationUI: 'hide' });
    } catch {
      toast('Fuld skærm blev afvist af browseren.');
    }
  });
}

init();
