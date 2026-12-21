// Kortbunker, flaske, tilfældig spiller, fingervælger, mønt, timer, pointtavle, hold, turnering,
// tegnelærred, 21-regler, Buzz, Kaptajn Bølle og Paranoia.
import { h, clear, shuffle, rnd, pick, players, playersGate, holdButton, segmented, countdown321, timerRing, confetti, countUp, scoreFly, pop, buzz, beep, store, plural, reducedMotion, sfx } from './ui.js?v=mxxn0rtq';
import { DECKS, DRAW_WORDS, BOLLE_STEPS } from './data.js?v=mxxn0rtq';
import { createBottle, createCoin } from './three-stage.js?v=mxxn0rtq';

const btn = (label, onclick, cls = 'btn btn-accent btn-block') => h('button', { class: cls, type: 'button', onclick }, label);
const WATER = { lead: 'Vandpause', text: 'Alle tager en tår vand.' };

// ---------- Almindelige eller frække kort ----------
// Valget gemmes og gælder alle snakkespil. Det står på "Almindelig", indtil nogen selv slår det til.
const spice = () => store.get('spice', 'mild');
const spicePool = (src) => (!src.spicy || spice() === 'mild' ? src.cards : spice() === 'fræk' ? src.spicy : [...src.cards, ...src.spicy]);
function spiceToggle(onChange) {
  return h(
    'div',
    { class: 'spice' },
    segmented([['mild', 'Almindelig'], ['mix', 'Blandet'], ['fræk', 'Fræk']], spice(), (v) => {
      store.set('spice', v);
      if (onChange) onChange(v);
    }, 'Kort'),
    h('p', { class: 'hint' }, 'Frække kort er for voksne. Man må altid springe et kort over.'),
  );
}

// ---------- Kortbunke med swipe ----------
function promptStack(deckKeyOrCards, { water = true } = {}) {
  const src = typeof deckKeyOrCards === 'string' ? DECKS[deckKeyOrCards] : deckKeyOrCards;
  let level = spice();
  let order = shuffle(spicePool(src));
  let i = -1;
  let shown = 0;
  const slot = h('div', { class: 'prompt-slot' });
  const count = h('p', { class: 'hint prompt-count' });
  const el = h('div', { class: 'prompt-wrap' }, slot, count);
  const api = { el, onNext: null };
  // Retningen på det seneste swipe: det gamle kort flyver ud til den side. Uden swipe til venstre.
  let swipe = 0;
  api.next = () => {
    sfx('card');
    shown++;
    let lead = src.lead;
    let text;
    if (water && shown % 11 === 0) ({ lead, text } = WATER);
    else {
      i++;
      if (i >= order.length || level !== spice()) {
        level = spice();
        order = shuffle(spicePool(src));
        i = 0;
      }
      text = order[i];
    }
    [...slot.children].forEach((old) => {
      if (swipe > 0) {
        old.style.setProperty('--out-x', '70%');
        old.style.setProperty('--out-r', '12deg');
      }
      old.classList.add('prompt-out');
      old.removeAttribute('aria-live');
      setTimeout(() => old.remove(), reducedMotion() ? 0 : 260);
    });
    const card = h('article', { class: 'prompt' + (lead === WATER.lead ? ' prompt-water' : ''), 'aria-live': 'polite' }, h('p', { class: 'prompt-lead' }, lead), h('p', { class: 'prompt-text' }, text));
    slot.append(card);
    count.textContent = `Kort ${Math.min(i + 1, order.length)} af ${order.length}`;
    buzz(12);
    if (api.onNext) api.onNext();
  };
  // Swipe til siden for næste kort
  let x0 = null;
  slot.addEventListener('pointerdown', (e) => (x0 = e.clientX));
  slot.addEventListener('pointerup', (e) => {
    if (x0 != null && Math.abs(e.clientX - x0) > 56) {
      swipe = e.clientX - x0;
      try {
        api.next();
      } finally {
        swipe = 0;
      }
    }
    x0 = null;
  });
  slot.addEventListener('pointercancel', () => (x0 = null));
  return api;
}

export function deck(root, ctx) {
  const g = ctx.game;
  const stack = promptStack(g.deck);
  const actions = h('div', { class: 'tool-actions' });
  const el = h('div', { class: 'tool' }, DECKS[g.deck].spicy ? spiceToggle(() => stack.next()) : null, stack.el);
  let ring = null;
  if (g.timer) {
    // I bestemmer selv tiden. Valget gemmes for hvert spil.
    let secs = Math.min(60, Math.max(2, Number(store.get('tid-' + g.id, g.timer)) || g.timer));
    ring = timerRing(secs);
    const startBtn = btn(`Start ${secs} sekunder`, () => ring.start(secs));
    const v = h('strong', { class: 'step-v', 'aria-live': 'polite' }, `${secs} sek`);
    const step = (d) => () => {
      secs = Math.min(60, Math.max(2, secs + d));
      store.set('tid-' + g.id, secs);
      v.textContent = `${secs} sek`;
      startBtn.textContent = `Start ${secs} sekunder`;
      ring.reset(secs);
      buzz(10);
    };
    el.append(
      h('div', { class: 'ring-row' }, ring.el),
      h('div', { class: 'timepick' }, h('span', { class: 'timepick-l' }, 'Tid pr. tur'), h('button', { class: 'step-b', type: 'button', 'aria-label': 'Kortere tid', onclick: step(-1) }, '−'), v, h('button', { class: 'step-b step-plus', type: 'button', 'aria-label': 'Længere tid', onclick: step(1) }, '+')),
    );
    stack.onNext = () => ring.reset(secs);
    actions.append(startBtn);
  }
  if (g.countdown) actions.append(btn('Tæl ned: 3, 2, 1', () => countdown321(g.id === 'odds' ? 'Vis' : 'Peg')));
  actions.append(btn('Næste kort', stack.next, g.timer || g.countdown ? 'btn btn-ghost btn-block' : 'btn btn-accent btn-block'));
  el.append(actions);
  root.append(el);
  stack.next();
  return () => ring && ring.stop();
}

// ---------- Flaske ----------
function bottleWidget(names) {
  const stage = h('div', { class: 'bottle-stage' });
  const ringEl = h('div', { class: 'bottle-names', 'aria-hidden': 'true' });
  const el = h('div', { class: 'bottle-table' }, stage, ringEl);
  const chips = names.map((n, i) => {
    const c = h('span', { class: 'bottle-name', style: { '--a': `${(i * 360) / names.length}deg` } }, h('b', {}, n));
    ringEl.append(c);
    return c;
  });
  let bottle = null;
  let dead = false;
  const ready = createBottle(stage).then((b) => {
    if (dead) b.dispose();
    else bottle = b;
  });
  let busy = false;
  return {
    el,
    async spin() {
      await ready;
      if (!bottle || busy) return undefined;
      busy = true;
      chips.forEach((c) => c.classList.remove('is-hit'));
      const n = names.length;
      const idx = n ? rnd(n) : -1;
      const slice = n ? 360 / n : 0;
      const target = n ? idx * slice + (Math.random() - 0.5) * slice * 0.5 : Math.random() * 360;
      const base = Math.ceil(bottle.angle / 360) * 360 + 360 * (3 + rnd(3));
      buzz(20);
      await bottle.spinTo(base + target, 3400 + rnd(900));
      busy = false;
      if (dead) return undefined;
      buzz([40, 40, 100]);
      beep(620, 160);
      if (idx >= 0) {
        chips[idx].classList.add('is-hit');
        return names[idx];
      }
      return null;
    },
    dispose() {
      dead = true;
      if (bottle) bottle.dispose();
    },
  };
}

export function bottle(root) {
  const names = players.list();
  const w = bottleWidget(names);
  const msg = h('p', { class: 'tool-text tool-text-big', role: 'status' }, names.length > 1 ? 'Drej flasken, og se hvem den vælger.' : 'Læg telefonen midt på bordet, og drej. Tilføj spillere for at få navne i kanten.');
  const b = btn('Drej flasken', async () => {
    b.disabled = true;
    msg.textContent = '';
    const who = await w.spin();
    if (who === undefined) return;
    msg.textContent = who ? `Flasken peger på ${who}.` : 'Flasken har talt.';
    pop(msg);
    b.disabled = false;
  });
  root.append(h('div', { class: 'tool' }, w.el, msg, h('div', { class: 'tool-actions' }, b)));
  return w.dispose;
}

export function sandhed(root) {
  const names = players.list();
  const w = bottleWidget(names);
  const truths = {};
  const stacks = { sandhed: promptStack('sandhed'), konsekvens: promptStack('konsekvens') };
  const msg = h('p', { class: 'tool-text tool-text-big', role: 'status' }, 'Læg telefonen midt i rundkredsen, og drej flasken.');
  const cardSlot = h('div', {});
  const actions = h('div', { class: 'tool-actions' });
  root.append(h('div', { class: 'tool' }, w.el, msg, cardSlot, actions, spiceToggle()));

  const spinBtn = () =>
    btn('Drej flasken', async () => {
      clear(actions);
      clear(cardSlot);
      msg.textContent = '';
      const who = await w.spin();
      if (who === undefined) return;
      choose(who);
    });
  const choose = (who) => {
    const key = who || '_';
    const locked = (truths[key] || 0) >= 2;
    msg.textContent = (who ? `${who}: ` : '') + 'sandhed eller konsekvens?' + (locked ? ' To sandheder i træk, så nu er det konsekvens.' : '');
    pop(msg);
    const go = (kind) => () => {
      truths[key] = kind === 'sandhed' ? (truths[key] || 0) + 1 : 0;
      clear(cardSlot).append(stacks[kind].el);
      cardSlot.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      stacks[kind].next();
      clear(actions).append(spinBtn(), h('p', { class: 'hint' }, 'Vil du ikke, så sig pas og tag en tår.'));
    };
    const t = btn('Sandhed', go('sandhed'));
    t.disabled = locked;
    clear(actions).append(h('div', { class: 'duo' }, t, btn('Konsekvens', go('konsekvens'))));
  };
  actions.append(spinBtn());
  return w.dispose;
}

// ---------- Tilfældig spiller ----------
export function picker(root) {
  return playersGate(root, 2, (names) => {
    const row = h('div', { class: 'pick-row' });
    const chips = names.map((n) => {
      const c = h('span', { class: 'pick-chip' }, n);
      row.append(c);
      return c;
    });
    const out = h('p', { class: 'pick-out', role: 'status' }, 'Hvem bliver det?');
    let timer = 0;
    const b = btn('Vælg en tilfældig', () => {
      b.disabled = true;
      const winner = rnd(names.length);
      const steps = reducedMotion() ? 1 : 14 + rnd(names.length) + names.length;
      let k = 0;
      let at = (winner - (steps % names.length) + names.length * 4) % names.length;
      const tick = () => {
        chips.forEach((c, i) => c.classList.toggle('is-on', i === at));
        beep(440 + k * 12, 40);
        if (k >= steps) {
          out.textContent = names[at];
          pop(out);
          buzz([40, 40, 100]);
          b.disabled = false;
          b.textContent = 'Vælg igen';
          return;
        }
        k++;
        at = (at + 1) % names.length;
        timer = setTimeout(tick, 60 + Math.pow(k / steps, 3) * 320);
      };
      out.textContent = '';
      tick();
    });
    root.append(h('div', { class: 'tool' }, row, out, h('div', { class: 'tool-actions' }, b)));
    return () => clearTimeout(timer);
  });
}

// ---------- Fingervælger ----------
export function fingers(root) {
  const msg = h('p', { class: 'finger-msg' }, 'Alle lægger en finger på feltet og holder den der.');
  const pad = h('div', { class: 'finger-pad', 'aria-label': 'Fingervælger. Kræver en berøringsskærm.' }, msg);
  root.append(h('div', { class: 'tool' }, pad));
  const dots = new Map();
  let timer = 0;
  let done = false;
  const arm = () => {
    clearTimeout(timer);
    if (done) return;
    pad.classList.toggle('is-armed', dots.size >= 2);
    msg.textContent = dots.size === 0 ? 'Alle lægger en finger på feltet og holder den der.' : dots.size === 1 ? 'Mindst to fingre.' : 'Hold stille ...';
    if (dots.size >= 2)
      timer = setTimeout(() => {
        done = true;
        const ids = [...dots.keys()];
        const win = pick(ids);
        dots.forEach((d, id) => d.classList.add(id === win ? 'is-win' : 'is-lose'));
        msg.textContent = 'Valgt.';
        pad.classList.remove('is-armed');
        buzz([60, 40, 160]);
        beep(700, 220);
      }, 2200);
  };
  const place = (d, e) => {
    const r = pad.getBoundingClientRect();
    d.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px)`;
  };
  const down = (e) => {
    e.preventDefault();
    if (done) {
      if (dots.size) return;
      done = false;
    }
    const d = h('span', { class: 'finger-dot' });
    pad.append(d);
    dots.set(e.pointerId, d);
    place(d, e);
    arm();
  };
  const move = (e) => {
    const d = dots.get(e.pointerId);
    if (d) place(d, e);
  };
  const up = (e) => {
    const d = dots.get(e.pointerId);
    if (!d) return;
    dots.delete(e.pointerId);
    if (done) {
      setTimeout(() => d.remove(), 1600);
      if (!dots.size) setTimeout(() => !dots.size && ((done = false), arm()), 1700);
    } else {
      d.remove();
      arm();
    }
  };
  pad.addEventListener('pointerdown', down);
  pad.addEventListener('pointermove', move);
  pad.addEventListener('pointerup', up);
  pad.addEventListener('pointercancel', up);
  return () => clearTimeout(timer);
}

// ---------- Mønt ----------
function coinWidget() {
  // Flad mønt som reserve. Kan telefonen lave 3D, erstattes den af en rigtig mønt, der kastes med fysik.
  const coin = h('div', { class: 'coin' }, h('div', { class: 'coin-face coin-a' }, 'Krone'), h('div', { class: 'coin-face coin-b' }, 'Plat'));
  const el = h('div', { class: 'coin-stage' }, coin);
  let turns = 0;
  let coin3d = null;
  let dead = false;
  let shown = 'Krone';
  let flipping = null;
  requestAnimationFrame(() => {
    if (dead || !el.isConnected) return;
    const host = h('div', { class: 'coin-3d' });
    el.append(host);
    createCoin(host).then(async (api) => {
      if (!api) return host.remove();
      // Et fladt kast i gang får lov at lande, og 3D-mønten overtager med samme side opad.
      while (flipping) await flipping;
      if (dead) return api.dispose();
      api.show(shown);
      coin3d = api;
      el.classList.add('is-3d');
    });
  });
  return {
    el,
    dispose() {
      dead = true;
      if (coin3d) coin3d.dispose();
    },
    flip() {
      buzz(20);
      if (coin3d) return coin3d.flip();
      const krone = rnd(2) === 0;
      turns += 5 + rnd(3) * 2;
      // lige antal halve omgange viser krone
      if ((turns % 2 === 0) !== krone) turns++;
      coin.style.transform = `rotateX(${turns * 180}deg)`;
      shown = krone ? 'Krone' : 'Plat';
      flipping = new Promise((res) => setTimeout(() => {
        flipping = null;
        res(shown);
      }, reducedMotion() ? 60 : 1150));
      return flipping;
    },
  };
}
export function coin(root) {
  const w = coinWidget();
  const out = h('p', { class: 'pick-out', role: 'status' }, '');
  const b = btn('Kast mønten', async () => {
    b.disabled = true;
    out.textContent = '';
    out.textContent = await w.flip();
    pop(out);
    b.disabled = false;
  });
  root.append(h('div', { class: 'tool' }, w.el, out, h('div', { class: 'tool-actions' }, b)));
  return () => w.dispose();
}

export function paranoia(root) {
  const w = coinWidget();
  const out = h('p', { class: 'tool-text tool-text-big', role: 'status' }, 'Hvisk et spørgsmål, hør svaret, og kast så mønten.');
  const view = h('p', { class: 'secret secret-hidden' }, 'Skjult');
  let q = pick(spicePool(DECKS.paranoia));
  const hold = holdButton('Hold for at se et forslag til spørgsmål', () => {
    view.textContent = q;
    view.classList.remove('secret-hidden');
  }, () => {
    view.textContent = 'Skjult';
    view.classList.add('secret-hidden');
    q = pick(spicePool(DECKS.paranoia));
  });
  const b = btn('Kast mønten', async () => {
    b.disabled = true;
    out.textContent = '';
    const r = await w.flip();
    out.textContent = r === 'Krone' ? 'Krone: spørgsmålet skal afsløres.' : 'Plat: spørgsmålet forbliver hemmeligt.';
    pop(out);
    b.disabled = false;
  });
  root.append(h('div', { class: 'tool' }, w.el, out, h('div', { class: 'tool-actions' }, b, hold), view, spiceToggle()));
  return () => w.dispose();
}

// ---------- Timer og nedtælling ----------
export function countdown(root, ctx) {
  const medusa = ctx.game && ctx.game.id === 'medusa';
  const ring = timerRing(30);
  let secs = 30;
  const start = btn('Start timeren', () => ring.start(secs), 'btn btn-ghost btn-block');
  root.append(
    h(
      'div',
      { class: 'tool' },
      h('div', { class: 'tool-actions' }, btn('Tæl ned: 3, 2, 1', () => countdown321(medusa ? 'Kig' : 'Nu'))),
      h('div', { class: 'ring-row' }, ring.el),
      h(
        'div',
        { class: 'tool-actions' },
        segmented([[5, '5 sek.'], [30, '30 sek.'], [60, '60 sek.'], [120, '2 min.']], secs, (v) => {
          secs = v;
          ring.reset(v);
        }, 'Længde'),
        start,
      ),
    ),
  );
  return () => ring.stop();
}

// ---------- Pointtavle ----------
export function score(root) {
  return playersGate(root, 1, (names) => {
    const saved = store.get('score', {});
    const pts = names.map((n) => saved[n] || 0);
    const list = h('div', { class: 'score' });
    const save = () => store.set('score', Object.fromEntries(names.map((n, i) => [n, pts[i]])));
    const vals = names.map((n, i) => {
      const v = h('strong', { class: 'score-v' }, String(pts[i]));
      v.dataset.v = String(pts[i]);
      const step = (d) => () => {
        pts[i] += d;
        if (d > 0) sfx('point');
        countUp(v, pts[i], 180);
        scoreFly(v, d);
        buzz(10);
        save();
      };
      list.append(
        h('div', { class: 'score-row' }, h('span', { class: 'score-n' }, n), h('button', { class: 'step-b', type: 'button', 'aria-label': `Et point fra ${n}`, onclick: step(-1) }, '−'), v, h('button', { class: 'step-b step-plus', type: 'button', 'aria-label': `Et point til ${n}`, onclick: step(1) }, '+')),
      );
      return v;
    });
    let armed = 0;
    const reset = btn('Nulstil alle', () => {
      if (!armed) {
        reset.textContent = 'Tryk igen for at nulstille';
        armed = setTimeout(() => {
          armed = 0;
          reset.textContent = 'Nulstil alle';
        }, 3000);
        return;
      }
      clearTimeout(armed);
      armed = 0;
      reset.textContent = 'Nulstil alle';
      pts.fill(0);
      vals.forEach((v) => countUp(v, 0, 200));
      save();
    }, 'btn btn-ghost btn-block');
    root.append(h('div', { class: 'tool' }, list, h('div', { class: 'tool-actions' }, reset)));
    return () => clearTimeout(armed);
  });
}

// ---------- Hold ----------
export function teams(root) {
  return playersGate(root, 2, (names) => {
    const el = h('div', { class: 'tool' });
    root.append(el);
    const wins = [0, 0];
    const draw = () => {
      const mix = shuffle(names);
      const half = Math.ceil(mix.length / 2);
      const groups = [mix.slice(0, half), mix.slice(half)];
      clear(el);
      const grid = h('div', { class: 'teams' });
      groups.forEach((g, t) => {
        const v = h('strong', { class: 'score-v' }, String(wins[t]));
        v.dataset.v = String(wins[t]);
        const ul = h('ul', { class: 'bullets' });
        g.forEach((n) => ul.append(h('li', {}, n)));
        grid.append(
          h('section', { class: 'team team-' + t }, h('h3', { class: 'tool-title' }, `Hold ${t + 1}`), ul, h('div', { class: 'team-score' }, h('span', {}, 'Vundne runder'), v, h('button', { class: 'step-b', type: 'button', 'aria-label': `En runde fra hold ${t + 1}`, onclick: () => {
            const before = wins[t];
            wins[t] = Math.max(0, wins[t] - 1);
            countUp(v, wins[t], 180);
            scoreFly(v, wins[t] - before);
            buzz(10);
          } }, '−'), h('button', { class: 'step-b step-plus', type: 'button', 'aria-label': `En runde til hold ${t + 1}`, onclick: () => {
            wins[t]++;
            countUp(v, wins[t], 180);
            scoreFly(v, 1);
            buzz(15);
          } }, '+'))),
        );
      });
      el.append(grid, names.length % 2 ? h('p', { class: 'hint' }, 'Ulige antal: én på det mindste hold går to gange.') : null, h('div', { class: 'tool-actions' }, btn('Tæl ned: 3, 2, 1', () => countdown321('Nu')), btn('Bland holdene igen', draw, 'btn btn-ghost btn-block')));
    };
    draw();
  });
}

// ---------- Turnering ----------
export function bracket(root) {
  return playersGate(root, 3, (names) => {
    const el = h('div', { class: 'tool' });
    const topic = h('input', { class: 'field', type: 'text', maxlength: '40', placeholder: 'Hvad dyster I i? Fx beer pong', value: store.get('bracket-topic', ''), 'aria-label': 'Hvad dyster I i?' });
    topic.addEventListener('input', () => store.set('bracket-topic', topic.value.trim()));
    root.append(h('div', { class: 'tool bracket-topic' }, topic), el);
    let rounds = [];
    const build = () => {
      const ps = shuffle(names);
      let size = 2;
      while (size < ps.length) size *= 2;
      const first = [];
      for (let i = 0; i < size / 2; i++) first.push({ a: ps[i], b: ps[size - 1 - i] || null, w: null });
      rounds = [first];
      for (let n = size / 4; n >= 1; n /= 2) rounds.push(Array.from({ length: n }, () => ({ a: null, b: null, w: null })));
      first.forEach((m, i) => {
        if (!m.b) win(0, i, m.a, true);
      });
    };
    const win = (r, i, name, silent) => {
      const m = rounds[r][i];
      m.w = name;
      if (r + 1 < rounds.length) {
        const nxt = rounds[r + 1][Math.floor(i / 2)];
        nxt[i % 2 ? 'b' : 'a'] = name;
      } else if (!silent) confetti();
      if (!silent) {
        buzz(20);
        draw();
      }
    };
    const title = (r) => {
      const left = rounds.length - r;
      return left === 1 ? 'Finale' : left === 2 ? 'Semifinaler' : left === 3 ? 'Kvartfinaler' : `Runde ${r + 1}`;
    };
    const draw = () => {
      clear(el);
      const champ = rounds[rounds.length - 1][0].w;
      if (champ) el.append(h('p', { class: 'win' }, topic.value.trim() ? `${champ} er mester i ${topic.value.trim()}` : `${champ} er mester`));
      else el.append(h('p', { class: 'hint' }, 'Tryk på vinderen af hver kamp.'));
      rounds.forEach((ms, r) => {
        const sec = h('section', { class: 'bracket-round' }, h('h3', { class: 'tool-sub' }, title(r)));
        ms.forEach((m, i) => {
          const decidedNext = r + 1 < rounds.length && rounds[r + 1][Math.floor(i / 2)].w;
          const side = (name) => {
            if (!name) return h('span', { class: 'match-p is-empty' }, m.a && !m.b && r === 0 ? 'Oversidder' : 'Afventer');
            const b = h('button', { class: 'match-p' + (m.w === name ? ' is-win' : m.w ? ' is-lose' : ''), type: 'button', 'aria-pressed': m.w === name ? 'true' : 'false', onclick: () => win(r, i, name) }, name);
            b.disabled = !(m.a && m.b) || !!decidedNext || (r === rounds.length - 1 && !!m.w);
            return b;
          };
          sec.append(h('div', { class: 'match' }, side(m.a), h('span', { class: 'match-vs', 'aria-hidden': 'true' }, 'mod'), side(m.b)));
        });
        el.append(sec);
      });
      el.append(h('div', { class: 'tool-actions' }, btn('Ny turnering', () => {
        build();
        draw();
      }, 'btn btn-ghost btn-block')));
    };
    build();
    draw();
  });
}

// ---------- Tegnelærred ----------
const PAPER = '#f4ecd8';
const INKS = [['#0b1f19', 'Sort'], ['#e5484d', 'Rød'], ['#1f6feb', 'Blå'], ['#1c8a4f', 'Grøn'], ['#f5a524', 'Gul'], ['#8b4fd6', 'Lilla']];
export function draw(root, ctx) {
  const game = ctx.game && ctx.game.id === 'tegn';
  const canvas = h('canvas', { class: 'paper', 'aria-label': 'Tegnelærred' });
  const g = canvas.getContext('2d');
  let strokes = [];
  let live = null;
  let color = INKS[0][0];
  let size = 5;
  let erasing = false;

  const paint = (s) => {
    g.strokeStyle = s.color;
    g.fillStyle = s.color;
    g.lineWidth = s.size;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const p = s.pts;
    if (p.length === 1) {
      g.beginPath();
      g.arc(p[0][0], p[0][1], s.size / 2, 0, Math.PI * 2);
      g.fill();
      return;
    }
    g.beginPath();
    g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) {
      const mx = (p[i][0] + p[i + 1][0]) / 2;
      const my = (p[i][1] + p[i + 1][1]) / 2;
      g.quadraticCurveTo(p[i][0], p[i][1], mx, my);
    }
    g.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
    g.stroke();
  };
  const redraw = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, canvas.width, canvas.height);
    strokes.forEach(paint);
  };
  const fit = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth;
    const hgt = canvas.clientHeight;
    if (!w || !hgt) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hgt * dpr);
    redraw();
  };
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (live) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ok */
    }
    live = { color: erasing ? PAPER : color, size: erasing ? size * 4 : size, pts: [at(e)], id: e.pointerId };
    strokes.push(live);
    paint(live);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!live || e.pointerId !== live.id) return;
    live.pts.push(at(e));
    const n = live.pts.length;
    paint({ ...live, pts: live.pts.slice(Math.max(0, n - 3)) });
  });
  const end = (e) => {
    if (!live || e.pointerId !== live.id) return;
    redraw();
    live = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  const ro = new ResizeObserver(fit);
  ro.observe(canvas);

  const swatches = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Farve' });
  const tools = h('div', { class: 'draw-tools' });
  const drawBar = () => {
    clear(swatches);
    INKS.forEach(([c, name]) =>
      swatches.append(
        h('button', { class: 'swatch' + (!erasing && c === color ? ' is-on' : ''), type: 'button', 'aria-label': name, 'aria-pressed': !erasing && c === color ? 'true' : 'false', style: { '--c': c }, onclick: () => {
          color = c;
          erasing = false;
          drawBar();
        } }),
      ),
    );
    clear(tools).append(
      segmented([[3, 'Tynd'], [5, 'Mellem'], [11, 'Tyk']], size, (v) => (size = v), 'Stregtykkelse'),
      h('div', { class: 'draw-btns' },
        h('button', { class: 'chip' + (erasing ? ' is-on' : ''), type: 'button', 'aria-pressed': erasing ? 'true' : 'false', onclick: () => {
          erasing = !erasing;
          drawBar();
        } }, 'Viskelæder'),
        h('button', { class: 'chip', type: 'button', onclick: () => {
          strokes.pop();
          redraw();
        } }, 'Fortryd'),
        h('button', { class: 'chip', type: 'button', onclick: () => {
          strokes = [];
          redraw();
        } }, 'Ryd'),
      ),
    );
  };
  drawBar();

  const el = h('div', { class: 'tool tool-draw' });
  let ring = null;
  if (game) {
    let level = 'let';
    let word = pick(DRAW_WORDS[level]);
    const view = h('p', { class: 'secret secret-hidden', 'aria-live': 'off' }, 'Skjult');
    const hold = holdButton('Hold for at se ordet', () => {
      view.textContent = word;
      view.classList.remove('secret-hidden');
    }, () => {
      view.textContent = 'Skjult';
      view.classList.add('secret-hidden');
    }, 'btn btn-ghost');
    ring = timerRing(60);
    ring.el.classList.add('ring-small');
    const pts = [0, 0];
    const plusEls = [];
    const scoreEls = pts.map((_, t) => {
      const v = h('strong', { class: 'score-v' }, '0');
      v.dataset.v = '0';
      const give = (d) => () => {
        const before = pts[t];
        pts[t] = Math.max(0, pts[t] + d);
        countUp(v, pts[t], 200);
        scoreFly(v, pts[t] - before);
        buzz(d > 0 ? 15 : 10);
        if (d > 0) sfx('point');
        if (d > 0 && before < 10 && pts[t] >= 10) confetti();
      };
      const plus = h('button', { class: 'step-b step-plus teampt-plus', type: 'button', 'aria-label': `Point til hold ${t + 1}`, onclick: () => give(level === 'svær' ? 2 : 1)() }, level === 'svær' ? '+2' : '+1');
      plusEls.push(plus);
      return h('div', { class: 'teampt' }, h('span', { class: 'teampt-n' }, `Hold ${t + 1}`), v, h('button', { class: 'step-b', type: 'button', 'aria-label': `Et point fra hold ${t + 1}`, onclick: give(-1) }, '−'), plus);
    });
    const newWord = () => {
      sfx('pen');
      word = pick(DRAW_WORDS[level].filter((w) => w !== word));
      strokes = [];
      redraw();
      ring.reset(60);
      plusEls.forEach((b) => (b.textContent = level === 'svær' ? '+2' : '+1'));
    };
    el.append(
      h('div', { class: 'draw-top' },
        segmented([['let', 'Let'], ['mellem', 'Mellem'], ['svær', 'Svær']], level, (v) => {
          level = v;
          newWord();
        }, 'Sværhedsgrad'),
        h('div', { class: 'draw-word' }, hold, view),
        h('div', { class: 'draw-time' }, ring.el, btn('Start 60 sekunder', () => ring.start(60), 'btn btn-accent'), btn('Nyt ord', newWord, 'btn btn-ghost')),
      ),
    );
    el.append(canvas, swatches, tools, h('div', { class: 'teampts' }, scoreEls));
  } else el.append(canvas, swatches, tools);
  root.append(el);
  requestAnimationFrame(fit);
  return () => {
    ro.disconnect();
    if (ring) ring.stop();
  };
}

// ---------- 21: regelliste ----------
export function regler21(root) {
  const rules = {};
  const grid = h('div', { class: 'numgrid', role: 'group', 'aria-label': 'Tal fra 1 til 21' });
  const editor = h('div', { class: 'tool-actions' });
  const list = h('ul', { class: 'bullets' });
  const drawList = () => {
    clear(list);
    const keys = Object.keys(rules).map(Number).sort((a, b) => a - b);
    if (!keys.length) list.append(h('li', { class: 'plist-empty' }, 'Ingen regler endnu. Taberen opfinder den første.'));
    keys.forEach((k) => list.append(h('li', {}, h('strong', {}, `${k}: `), rules[k])));
    grid.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', !!rules[b.textContent]));
  };
  const edit = (n) => {
    const input = h('input', { class: 'field', id: 'regel-tal', type: 'text', maxlength: '50', placeholder: `Regel for ${n}, fx "klap"`, value: rules[n] || '', 'aria-label': `Regel for ${n}` });
    clear(editor).append(
      h('form', { class: 'prow', onsubmit: (e) => {
        e.preventDefault();
        const v = input.value.trim();
        if (v) rules[n] = v;
        else delete rules[n];
        clear(editor);
        drawList();
      } }, input, h('button', { class: 'btn btn-accent', type: 'submit' }, 'Gem')),
    );
    input.focus();
  };
  for (let n = 1; n <= 21; n++) grid.append(h('button', { class: 'num', type: 'button', onclick: () => edit(n) }, String(n)));
  root.append(h('div', { class: 'tool' }, h('p', { class: 'tool-text' }, 'Tryk på et tal for at give det en regel. Lad telefonen ligge, så alle kan se listen.'), grid, editor, h('h3', { class: 'tool-sub' }, 'Regler der gælder'), list));
  drawList();
}

// ---------- Buzz ----------
export function buzzTool(root) {
  let k = 7;
  let n = 1;
  let best = store.get('buzzBest', 0);
  const big = h('div', { class: 'buzz-n', role: 'status' });
  const info = h('div', { class: 'bigline' });
  const isBuzz = (x) => x % k === 0 || String(x).includes(String(k));
  const render = () => {
    const bz = isBuzz(n);
    big.textContent = bz ? 'Buzz' : String(n);
    big.classList.toggle('is-buzz', bz);
    pop(big);
    clear(info).append(h('span', {}, `Buzz-tal ${k}. Bordets rekord`), h('strong', {}, String(best)));
  };
  root.append(
    h('div', { class: 'tool' },
      h('p', { class: 'tool-text' }, 'Facit til dommeren: tryk videre for hvert tal, der bliver sagt.'),
      big, info,
      h('div', { class: 'tool-actions' },
        btn('Næste tal', () => {
          if (isBuzz(n)) buzz(40);
          if (n > best) {
            best = n;
            store.set('buzzBest', best);
          }
          n++;
          render();
        }),
        btn('Fejl: start forfra', () => {
          n = 1;
          render();
        }, 'btn btn-ghost btn-block'),
        segmented([3, 4, 5, 6, 7, 8, 9].map((x) => [x, String(x)]), k, (v) => {
          k = v;
          n = 1;
          render();
        }, 'Buzz-tal'),
      ),
    ),
  );
  render();
}

// ---------- Kaptajn Bølle ----------
const BOLLE_WORDS = [
  { ord: 'første', n: 'én finger', tår: 'Én tår', bank: 'Ét bank', gange: 'Én gang' },
  { ord: 'anden', n: 'to fingre', tår: 'To tåre', bank: 'To bank', gange: 'To gange' },
  { ord: 'tredje og sidste', n: 'tre fingre', tår: 'Tre tåre', bank: 'Tre bank', gange: 'Tre gange' },
];
export function checklist(root) {
  const el = h('div', { class: 'tool' });
  root.append(el);
  let round = 0;
  let step = 0;
  let tries = 1;
  const render = () => {
    clear(el);
    if (round >= 3) {
      el.append(h('p', { class: 'win' }, 'Fejlfrit. Du er kaptajn.'), h('p', { class: 'tool-text' }, `Klaret i ${tries}. forsøg. Du dømmer de andre resten af aftenen.`), btn('Næste spiller', () => {
        round = 0;
        step = 0;
        tries = 1;
        render();
      }));
      return;
    }
    const w = BOLLE_WORDS[round];
    el.append(h('div', { class: 'bigline' }, h('span', {}, `Runde ${round + 1} af 3. Forsøg ${tries}`), h('strong', {}, w.gange)));
    const ol = h('ol', { class: 'checks' });
    BOLLE_STEPS.forEach(([title, text], i) => {
      const body = text.replace(/\{([^}]+)\}/g, (_, key) => w[key]);
      ol.append(h('li', { class: 'check' + (i < step ? ' is-done' : i === step ? ' is-now' : '') }, h('strong', {}, title), h('span', {}, body)));
    });
    el.append(
      ol,
      h('div', { class: 'tool-actions' },
        btn('Trinnet er klaret', () => {
          step++;
          buzz(12);
          if (step >= BOLLE_STEPS.length) {
            step = 0;
            round++;
            if (round >= 3) confetti();
          }
          render();
        }),
        btn('Fejl: en tår, og forfra', () => {
          round = 0;
          step = 0;
          tries++;
          buzz([80, 50, 160]);
          beep(200, 300, 'square');
          render();
        }, 'btn btn-ghost btn-block'),
      ),
    );
  };
  render();
}
