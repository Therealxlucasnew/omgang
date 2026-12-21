// Fælles hjælpere: DOM, tilfældighed, lager, spillere, lyd, nedtælling, konfetti.

// append() skriver ellers "null" som tekst. Her springes tomme værdier over, og lister foldes ud,
// så man kan skrive el.append(a, betingelse ? b : null) overalt på siden.
const nativeAppend = Element.prototype.append;
Element.prototype.append = function (...kids) {
  return nativeAppend.apply(this, kids.flat(Infinity).filter((k) => k != null && k !== false));
};

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [p, val] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, val) : (el.style[p] = val);
    }
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}

export function add(el, kids) {
  for (const kid of [].concat(kids)) {
    if (kid == null || kid === false) continue;
    if (Array.isArray(kid)) add(el, kid);
    else el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export function clear(el) {
  el.replaceChildren();
  return el;
}

export const reducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Tilfældighed ----------
export function rnd(n) {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  } catch {
    return Math.floor(Math.random() * n);
  }
}
export const rollDie = () => 1 + rnd(6);
export const pick = (arr) => arr[rnd(arr.length)];
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Lager (kun denne telefon) ----------
export const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem('runden:' + key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem('runden:' + key, JSON.stringify(value));
    } catch {
      /* lager kan mangle; siden virker uden */
    }
  },
};

// ---------- Spillere ----------
let playerList = store.get('players', []);
const playerSubs = new Set();
export const players = {
  list: () => playerList.slice(),
  set(list) {
    playerList = list.slice(0, 16);
    store.set('players', playerList);
    playerSubs.forEach((fn) => fn(playerList));
  },
  add(name) {
    const n = name.trim().slice(0, 14);
    if (!n || playerList.length >= 16) return false;
    if (playerList.some((p) => p.toLowerCase() === n.toLowerCase())) return false;
    players.set([...playerList, n]);
    return true;
  },
  remove(name) {
    players.set(playerList.filter((p) => p !== name));
  },
  subscribe(fn) {
    playerSubs.add(fn);
    return () => playerSubs.delete(fn);
  },
};

// Fjernelser, der venter på, at brikken er krympet. Tømmes, før et spil starter.
const pendingDrops = new Set();
export function playerEditor() {
  const list = h('ul', { class: 'plist' });
  const input = h('input', {
    class: 'field',
    id: 'player-name-' + Math.random().toString(36).slice(2, 7),
    type: 'text',
    maxlength: '14',
    placeholder: 'Navn',
    autocomplete: 'off',
    enterkeyhint: 'done',
    'aria-label': 'Spillerens navn',
  });
  const note = h('p', { class: 'hint', role: 'status' });
  const form = h(
    'form',
    {
      class: 'prow',
      onsubmit: (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name) return;
        if (players.add(name)) {
          input.value = '';
          note.textContent = '';
        } else {
          note.textContent =
            players.list().length >= 16 ? 'Der er plads til 16 spillere.' : `${name} er allerede med.`;
        }
        input.focus();
      },
    },
    input,
    h('button', { class: 'btn btn-accent', type: 'submit' }, 'Tilføj'),
  );
  // Listen tegnes om ved hver ændring. Kun et navn, der ikke var der før, popper ind.
  let known = null;
  const draw = () => {
    clear(list);
    const ps = players.list();
    if (!ps.length) list.append(h('li', { class: 'plist-empty' }, 'Ingen spillere endnu. Skriv det første navn.'));
    ps.forEach((p) => {
      const li = h('li', { class: 'pchip' + (known && !known.has(p) ? ' pchip-new' : '') }, h('span', {}, p));
      let going = false;
      const x = h(
        'button',
        {
          class: 'pchip-x',
          type: 'button',
          'aria-label': `Fjern ${p}`,
          onclick: () => {
            // Brikken krymper kort, og først derefter fjernes spilleren.
            if (going) return;
            going = true;
            let gone = false;
            const drop = () => {
              if (gone) return;
              gone = true;
              pendingDrops.delete(drop);
              players.remove(p);
            };
            pendingDrops.add(drop);
            li.classList.remove('pchip-new');
            li.classList.add('pchip-out');
            li.addEventListener('animationend', (e) => e.target === li && drop());
            setTimeout(drop, reducedMotion() ? 0 : 180);
          },
        },
        '×',
      );
      li.append(x);
      list.append(li);
    });
    known = new Set(ps);
  };
  const unsub = players.subscribe(draw);
  draw();
  const el = h('div', { class: 'peditor' }, form, note, list);
  el.cleanup = unsub;
  return el;
}

// Viser spillerlisten, indtil der er nok spillere, og starter så værktøjet.
export function playersGate(root, min, start) {
  let cleanup = null;
  let editor = null;
  const begin = () => {
    [...pendingDrops].forEach((d) => d());
    if (editor) editor.cleanup();
    editor = null;
    clear(root);
    cleanup = start(players.list()) || null;
  };
  if (players.list().length >= min) begin();
  else {
    editor = playerEditor();
    const go = h('button', { class: 'btn btn-accent btn-block', type: 'button', disabled: true, onclick: begin }, 'Start');
    const unsub = players.subscribe((ps) => (go.disabled = ps.length < min));
    const oldCleanup = editor.cleanup;
    editor.cleanup = () => {
      oldCleanup();
      unsub();
    };
    root.append(
      h('div', { class: 'gate' }, h('h3', {}, `Tilføj mindst ${plural(min, 'spiller', 'spillere')}`), h('p', { class: 'hint' }, 'Navnene gemmes på denne telefon og bruges i alle spil.'), editor, go),
    );
  }
  return () => {
    if (editor) editor.cleanup();
    if (cleanup) cleanup();
  };
}

// ---------- Lyd og vibration ----------
let audioCtx = null;
export const settings = {
  get sound() {
    return store.get('sound', true);
  },
  set sound(v) {
    store.set('sound', !!v);
  },
};
// iOS åbner kun for lyd inde i et tryk, og lukker igen efter skærmlås. Derfor vækkes lyden ved hvert tryk.
export const wakeAudio = () => {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state !== 'running') audioCtx.resume();
  } catch {
    /* lyd er kun pynt */
  }
};
['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'].forEach((t) => document.addEventListener(t, wakeAudio, { capture: true, passive: true }));
// force: lyden er selve legen (Ram tiden), så den spiller også, når lyd ellers er slået fra.
export function beep(freq = 660, ms = 120, type = 'sine', force = false) {
  if (!settings.sound && !force) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state !== 'running') audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(force ? 0.5 : 0.18, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + ms / 1000);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + ms / 1000);
  } catch {
    /* lyd er kun pynt */
  }
}
// Rigtige lydeffekter. Filerne hentes første gang, de bruges, og spilles gennem samme lydkanal som bippene.
const sfxUrl = (name) => new URL(`../snd/${name}.mp3`, import.meta.url).href;
const sfxBuf = {};
const sfxReady = {};
const sfxLast = {};
const sfxGain = { dice: 0.9, card: 0.8, win: 0.7, buzzer: 0.6, point: 0.6, pen: 0.7 };
function sfxLoad(name) {
  if (!sfxBuf[name]) {
    sfxBuf[name] = fetch(sfxUrl(name))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('mangler'))))
      .then((ab) => new Promise((ok, fail) => audioCtx.decodeAudioData(ab, ok, fail)))
      .then((buf) => (sfxReady[name] = buf))
      .catch(() => {
        sfxBuf[name] = null;
        return null;
      });
  }
  return sfxBuf[name];
}
export function sfx(name) {
  if (!settings.sound) return;
  const now = performance.now();
  if (now - (sfxLast[name] || 0) < 90) return;
  sfxLast[name] = now;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state !== 'running') audioCtx.resume();
    sfxLoad(name).then((buf) => {
      // Kom filen for sent, er øjeblikket forbi, og så er stilhed bedre end en forsinket lyd.
      if (!buf || performance.now() - now > 600) return;
      const src = audioCtx.createBufferSource();
      const g = audioCtx.createGain();
      src.buffer = buf;
      g.gain.value = sfxGain[name] || 0.7;
      src.connect(g).connect(audioCtx.destination);
      src.start();
    });
  } catch {
    /* lyd er kun pynt */
  }
}
// Terninger: filen er én terning. Den spilles én gang pr. terning, lidt forskudt og med hver sin
// tonehøjde, så to slag aldrig lyder ens, og fem terninger lyder som flere end to.
// Ét nedslag fra 3D-terningerne. styrke er 0 til 1 efter hvor hårdt terningen rammer.
export function diceHit(strength = 1, rate = 1, name = 'dice') {
  if (!settings.sound || strength < 0.06) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state !== 'running') audioCtx.resume();
    const buf = sfxReady[name];
    if (!buf) {
      sfxLoad(name);
      return;
    }
    const src = audioCtx.createBufferSource();
    const soft = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();
    src.buffer = buf;
    src.playbackRate.value = rate;
    soft.type = 'lowpass';
    // Hårde slag er lysere, bløde er mere dæmpede.
    soft.frequency.value = name === 'coin' ? 9000 : 1800 + 3600 * strength;
    g.gain.value = 0.85 * Math.pow(strength, 1.4);
    src.connect(soft).connect(g).connect(audioCtx.destination);
    src.start();
  } catch {
    /* lyd er kun pynt */
  }
}
export function sfxDice(dice) {
  if (!settings.sound) return;
  // 3D-terningerne laver selv lyden ved hvert nedslag. Her sørges kun for, at filen er hentet.
  if (dice && dice.is3d) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state !== 'running') audioCtx.resume();
      sfxLoad('dice');
    } catch {
      /* lyd er kun pynt */
    }
    return;
  }
  let n = 2;
  try {
    const vals = (dice && dice.values) || [];
    const free = dice && dice.state ? vals.filter((_, i) => dice.state(i) === 'free').length : vals.length;
    n = Math.max(1, Math.min(6, free || vals.length || 2));
  } catch {
    /* brug to */
  }
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state !== 'running') audioCtx.resume();
    const asked = performance.now();
    sfxLoad('dice').then((buf) => {
      if (!buf || performance.now() - asked > 600) return;
      const t0 = audioCtx.currentTime + 0.01;
      const hit = (when, rate, vol) => {
        const src = audioCtx.createBufferSource();
        const soft = audioCtx.createBiquadFilter();
        const g = audioCtx.createGain();
        src.buffer = buf;
        src.playbackRate.value = rate;
        soft.type = 'lowpass';
        soft.frequency.value = 3200 + Math.random() * 1600;
        g.gain.value = vol;
        src.connect(soft).connect(g).connect(audioCtx.destination);
        src.start(when);
      };
      for (let k = 0; k < n; k++) {
        // Hver terning lander, hopper en eller to gange og bliver svagere og lysere for hvert hop.
        const rate = 0.78 + Math.random() * 0.5;
        const vol = (0.8 / Math.sqrt(n)) * (0.7 + Math.random() * 0.6);
        let when = t0 + (k === 0 ? 0 : Math.random() * 0.06 * k + 0.02);
        const hops = 2 + Math.floor(Math.random() * 2);
        for (let b = 0; b < hops; b++) {
          hit(when, rate * (1 + b * 0.09), vol * Math.pow(0.45, b));
          when += 0.09 + Math.random() * 0.08 - b * 0.02;
        }
      }
    });
  } catch {
    /* lyd er kun pynt */
  }
}
// Hent de mest brugte lyde ved første tryk, så de er klar med det samme.
document.addEventListener('pointerdown', () => {
  if (!settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    ['dice', 'card', 'point', 'win', 'buzzer', 'pen', 'coin'].forEach(sfxLoad);
  } catch {
    /* lyd er kun pynt */
  }
}, { once: true, capture: true });
export function buzz(pattern = 30) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* ikke alle telefoner vibrerer */
  }
}

// ---------- Små effekter ----------
export function toast(msg) {
  const host = document.getElementById('toasts');
  if (!host) return;
  // Højst to beskeder ad gangen: den ældste viger med det samme.
  while (host.children.length >= 2) host.firstElementChild.remove();
  const t = h('div', { class: 'toast', role: 'status' }, msg);
  host.append(t);
  setTimeout(() => t.classList.add('toast-out'), 2200);
  setTimeout(() => t.remove(), 2600);
}

export function countUp(el, to, ms = 500) {
  const from = Number(el.dataset.v || 0);
  el.dataset.v = to;
  if (reducedMotion() || from === to) {
    el.textContent = to.toLocaleString('da-DK');
    return;
  }
  const t0 = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(from + (to - from) * e).toLocaleString('da-DK');
    if (t < 1 && Number(el.dataset.v) === to) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function pop(el) {
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

// Et point er givet eller taget: tallet popper, og et lille "+1" flyver op fra det.
// Kaldes kun fra et enkelt tryk, aldrig i en løkke over rækker (pop() tvinger en layoutberegning).
export function scoreFly(el, d) {
  if (!d) return;
  pop(el);
  if (reducedMotion()) return;
  const r = el.getBoundingClientRect();
  const fly = h('span', { class: 'score-fly' + (d < 0 ? ' is-minus' : ''), 'aria-hidden': 'true', style: { left: `${r.left + r.width / 2}px`, top: `${r.top}px` } }, d > 0 ? `+${d}` : `−${Math.abs(d)}`);
  document.body.append(fly);
  fly.addEventListener('animationend', () => fly.remove());
  setTimeout(() => fly.remove(), 700);
}

export function confetti() {
  sfx('win');
  if (reducedMotion()) return;
  const c = h('canvas', { class: 'confetti', 'aria-hidden': 'true' });
  document.body.append(c);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = (c.width = innerWidth * dpr);
  const H = (c.height = innerHeight * dpr);
  const ctx = c.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const cols = ['--by', '--pre', '--ink', '--ok'].map((v) => css.getPropertyValue(v).trim() || '#fff');
  const parts = Array.from({ length: 110 }, () => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.3,
    y: H * 0.45,
    vx: (Math.random() - 0.5) * 22 * dpr,
    vy: (-Math.random() * 20 - 6) * dpr,
    s: (5 + Math.random() * 7) * dpr,
    r: Math.random() * 6,
    vr: (Math.random() - 0.5) * 0.4,
    c: cols[Math.floor(Math.random() * cols.length)],
  }));
  const t0 = performance.now();
  const tick = (now) => {
    const t = now - t0;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += 0.55 * dpr;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.globalAlpha = Math.max(0, 1 - t / 2200);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    }
    if (t < 2200) requestAnimationFrame(tick);
    else c.remove();
  };
  requestAnimationFrame(tick);
}

// Stor 3-2-1 over hele skærmen. Løses når "NU" vises.
export function countdown321(finalWord = 'NU') {
  return new Promise((resolve) => {
    const ov = h('div', { class: 'cd-overlay', role: 'status', 'aria-live': 'assertive' });
    document.body.append(ov);
    const seq = ['3', '2', '1', finalWord];
    let i = 0;
    // Takten (800, 800, 800, 900 ms) er den samme som altid: andre spil regner med den.
    const next = () => {
      if (i >= seq.length) {
        ov.remove();
        return;
      }
      const last = i === seq.length - 1;
      ov.classList.toggle('cd-go', last);
      // Nyt tal og ny ring for hvert slag, så animationen starter forfra uden en tvungen layoutberegning.
      ov.replaceChildren(h('span', { class: 'cd-ring', 'aria-hidden': 'true' }), h('div', { class: 'cd-num' }, seq[i]));
      beep(last ? 880 : 520, last ? 260 : 110);
      buzz(last ? [60, 40, 120] : 30);
      if (last) {
        resolve();
        // Toner ud til sidst. Laget fjernes på samme tidspunkt som før og spærrer for tryk indtil da.
        setTimeout(() => ov.classList.add('cd-out'), 900 - 160);
      }
      i++;
      setTimeout(next, last ? 900 : 800);
    };
    next();
  });
}

// Rund timer. Farven skifter, når tiden er ved at være brugt.
export function timerRing(seconds, { onDone } = {}) {
  const R = 54;
  const C = 2 * Math.PI * R;
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120');
  svg.setAttribute('class', 'ring-svg');
  const mk = (cls) => {
    const c = document.createElementNS(svgNS, 'circle');
    c.setAttribute('cx', '60');
    c.setAttribute('cy', '60');
    c.setAttribute('r', String(R));
    c.setAttribute('class', cls);
    svg.append(c);
    return c;
  };
  mk('ring-track');
  const bar = mk('ring-bar');
  bar.style.strokeDasharray = String(C);
  const label = h('div', { class: 'ring-label' }, String(seconds));
  const el = h('div', { class: 'ring', role: 'timer', 'aria-live': 'off' }, svg, label);
  let raf = 0;
  let total = seconds;
  let lastWhole = -1;
  const api = {
    el,
    running: false,
    start(secs = total) {
      api.stop();
      total = secs;
      api.running = true;
      const t0 = performance.now();
      el.classList.remove('ring-done', 'ring-low');
      const tick = (now) => {
        const left = Math.max(0, total - (now - t0) / 1000);
        bar.style.strokeDashoffset = String(C * (1 - left / total));
        const whole = Math.ceil(left);
        if (whole !== lastWhole) {
          lastWhole = whole;
          label.textContent = String(whole);
          // De sidste fem sekunder tæller tallet synligt ned. Den lille ring skifter kun farve.
          if (whole <= 5 && whole > 0 && !el.classList.contains('ring-small')) pop(label);
          if (whole <= 3 && whole > 0) {
            el.classList.add('ring-low');
            beep(520, 70);
          }
        }
        if (left <= 0) {
          api.running = false;
          el.classList.add('ring-done');
          label.textContent = '0';
          if (!el.classList.contains('ring-small')) pop(label);
          sfx('buzzer');
          buzz([120, 60, 220]);
          if (onDone) onDone();
          return;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(raf);
      api.running = false;
    },
    reset(secs = total) {
      api.stop();
      total = secs;
      lastWhole = -1;
      el.classList.remove('ring-done', 'ring-low');
      bar.style.strokeDashoffset = '0';
      label.textContent = String(secs);
    },
  };
  return api;
}

// Knap, der kun virker mens den holdes nede (til at kigge i skjul).
export function holdButton(label, onDown, onUp, cls = 'btn btn-ghost btn-block') {
  let down = false;
  const start = (e) => {
    if (down) return;
    down = true;
    b.classList.add('is-held');
    if (e && e.pointerId != null) {
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
        /* ok */
      }
    }
    onDown();
  };
  const end = () => {
    if (!down) return;
    down = false;
    b.classList.remove('is-held');
    onUp();
  };
  const b = h(
    'button',
    {
      class: cls + ' btn-hold',
      type: 'button',
      onpointerdown: start,
      onpointerup: end,
      onpointercancel: end,
      onlostpointercapture: end,
      oncontextmenu: (e) => e.preventDefault(),
      onkeydown: (e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start();
        }
      },
      onkeyup: (e) => {
        if (e.key === ' ' || e.key === 'Enter') end();
      },
      onblur: end,
    },
    label,
  );
  b.release = end;
  return b;
}

// Segmenteret valg (radio-knapper der ligner chips).
export function segmented(options, value, onChange, label) {
  const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': label || 'Valg' });
  wrap.style.setProperty('--seg-n', String(options.length));
  // Knapperne bygges én gang, så fokus bliver stående, og den lyse brik kan glide mellem dem.
  const btns = options.map(([val, text]) =>
    h(
      'button',
      {
        class: 'seg-btn',
        type: 'button',
        onclick: () => {
          if (val === value) return;
          value = val;
          draw();
          onChange(val);
        },
      },
      text,
    ),
  );
  const draw = () => {
    const at = options.findIndex(([val]) => val === value);
    btns.forEach((b, k) => {
      b.classList.toggle('is-on', k === at);
      b.setAttribute('aria-pressed', k === at ? 'true' : 'false');
    });
    wrap.classList.toggle('seg-none', at < 0);
    wrap.style.setProperty('--seg-i', String(Math.max(0, at)));
  };
  wrap.append(btns);
  draw();
  // Sæt valget udefra uden at kalde onChange.
  wrap.set = (val) => {
    value = val;
    draw();
  };
  return wrap;
}

// 2D-terning med øjne (bruges i lister og som reserve uden 3D).
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
export function die2d(value, cls = '') {
  const d = h('span', { class: 'die2d ' + cls, role: 'img', 'aria-label': `Terning: ${value}` });
  for (let i = 1; i <= 9; i++) d.append(h('i', { class: PIPS[value] && PIPS[value].includes(i) ? 'pip' : '' }));
  return d;
}

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
