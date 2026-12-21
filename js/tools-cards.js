// Kortspil: Ring of Fire, Stimen (højere/lavere), Bussen, Fuck the dealer.
import { h, clear, shuffle, players, playersGate, segmented, confetti, buzz, beep, pick, plural, sfx } from './ui.js?v=mxxn0rtq';
import { RING_RULES, RING_NEUTRAL } from './data.js?v=mxxn0rtq';

const SUITS = [
  { sym: '♠\uFE0E', name: 'spar', red: false },
  { sym: '♥\uFE0E', name: 'hjerter', red: true },
  { sym: '♦\uFE0E', name: 'ruder', red: true },
  { sym: '♣\uFE0E', name: 'klør', red: false },
];
const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SHORT = { J: 'Kn', Q: 'D', K: 'K', A: 'A' };
const LONG = { J: 'Knægt', Q: 'Dame', K: 'Konge', A: 'Es' };
export const rankShort = (r) => SHORT[r] || r;
export const rankLong = (r) => LONG[r] || r;
export const cardName = (c) => `${c.suit.name} ${rankLong(c.r).toLowerCase()}`;

export function newDeck() {
  const d = [];
  SUITS.forEach((suit) => RANKS.forEach((r, i) => d.push({ r, v: i + 2, suit })));
  return shuffle(d);
}

// Et spillekort med for- og bagside. flip() vender det.
export function cardEl(card, up = true, cls = '') {
  const front = h(
    'div',
    { class: 'pc-face pc-front' + (card && card.suit.red ? ' is-red' : '') },
    card ? [h('span', { class: 'pc-rank' }, rankShort(card.r)), h('span', { class: 'pc-suit', 'aria-hidden': 'true' }, card.suit.sym)] : null,
  );
  const el = h(
    'div',
    { class: `pc ${cls}` + (up ? ' is-up' : ''), role: 'img', 'aria-label': up && card ? cardName(card) : 'Kort med bagsiden opad' },
    h('div', { class: 'pc-in' }, front, h('div', { class: 'pc-face pc-back' })),
  );
  // Kortet løfter sig lidt fra bordet, mens det vender. Klassen fjernes igen, så det kan ske næste gang.
  el.addEventListener('animationend', (e) => e.target === el && el.classList.remove('pc-lift'));
  el.flip = (toUp = true) => {
    if (el.classList.contains('is-up') !== toUp) el.classList.add('pc-lift');
    el.classList.toggle('is-up', toUp);
    el.setAttribute('aria-label', toUp && card ? cardName(card) : 'Kort med bagsiden opad');
  };
  return el;
}

const btn = (label, onclick, cls = 'btn btn-accent btn-block') => h('button', { class: cls, type: 'button', onclick }, label);
const later = (fn, ms) => setTimeout(fn, ms);

// ======================= RING OF FIRE =======================
export function ring(root) {
  const names = players.list();
  let deck = newDeck();
  let kings = 0;
  let neutral = false;
  let turn = 0;
  let master = null;
  const rules = [];
  let started = false;

  const ringEl = h('div', { class: 'ring-cards' });
  const cupFill = h('div', { class: 'kcup-fill' });
  const cupLabel = h('span', { class: 'kcup-n' }, '0/4');
  const cup = h('div', { class: 'kcup', role: 'img', 'aria-label': 'Kongekoppen' }, cupFill, cupLabel);
  const table = h('div', { class: 'ring-table' }, ringEl, cup);
  const out = h('div', { class: 'ring-out', 'aria-live': 'polite' });
  const side = h('div', { class: 'ring-side' });
  const opts = h('div', { class: 'tool-actions' });
  root.append(h('div', { class: 'tool' }, opts, table, out, side));

  const ruleFor = (r) => (neutral && RING_NEUTRAL[r]) || RING_RULES[r];
  const who = () => (names.length > 1 ? names[turn % names.length] : null);

  const drawSide = () => {
    clear(side);
    if (master) side.append(h('p', { class: 'note' }, h('strong', {}, 'Spørgsmålsmester: '), master));
    if (rules.length) {
      side.append(h('h3', { class: 'tool-sub' }, 'Regler der gælder'));
      const ul = h('ul', { class: 'bullets' });
      rules.forEach((r) => ul.append(h('li', {}, r)));
      side.append(ul);
    }
  };
  const prompt = () => {
    clear(out);
    const w = who();
    out.append(h('p', { class: 'tool-text tool-text-big' }, deck.length ? (w ? `${w} trækker et kort fra ringen.` : 'Tryk på et kort i ringen.') : 'Ringen er tom.'));
  };
  const drawOpts = () => {
    clear(opts);
    if (!started)
      opts.append(
        segmented([[false, 'Klassisk: 5 fyre, 6 piger'], [true, 'Uden fyre og piger']], neutral, (v) => (neutral = v), 'Regler for 5 og 6'),
      );
  };
  const reset = () => {
    deck = newDeck();
    kings = 0;
    turn = 0;
    master = null;
    rules.length = 0;
    started = false;
    cupFill.style.transform = 'scaleY(0)';
    cupLabel.textContent = '0/4';
    build();
    drawOpts();
    drawSide();
    prompt();
  };

  const draw = (slot) => {
    if (!deck.length || slot.disabled) return;
    sfx('card');
    started = true;
    drawOpts();
    const card = deck.pop();
    const drawer = who();
    slot.disabled = true;
    slot.classList.add('is-gone');
    buzz(20);
    clear(out);
    const pc = cardEl(card, false, 'pc-big');
    const [title, text] = ruleFor(card.r);
    const body = h('div', { class: 'ring-rule' }, h('h3', { class: 'tool-title' }, `${rankLong(card.r)}: ${title}`), h('p', { class: 'tool-text' }, text));
    out.append(h('div', { class: 'ring-drawn' }, pc, body));
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    later(() => pc.flip(true), 60);
    if (card.r === 'K') {
      kings++;
      cupFill.style.transform = `scaleY(${kings / 4})`;
      cupLabel.textContent = `${kings}/4`;
      if (kings === 4) {
        body.append(h('p', { class: 'win' }, 'Fjerde konge. Du tager koppen, og spillet er slut.'));
        buzz([80, 60, 200]);
        confetti();
        ringEl.querySelectorAll('button').forEach((b) => (b.disabled = true));
        body.append(btn('Nyt spil', reset));
        return;
      }
    }
    if (card.r === 'Q') {
      master = drawer || 'den der trak damen';
      drawSide();
    }
    if (card.r === 'J') {
      const input = h('input', { class: 'field', id: 'ring-regel', type: 'text', maxlength: '60', placeholder: 'Skriv reglen, fx "ingen fornavne"', 'aria-label': 'Ny regel' });
      body.append(
        h('form', { class: 'prow', onsubmit: (e) => {
          e.preventDefault();
          const v = input.value.trim();
          if (!v) return;
          rules.push(v);
          input.value = '';
          drawSide();
        } }, input, h('button', { class: 'btn btn-accent', type: 'submit' }, 'Gem')),
      );
    }
    turn++;
    const nxt = who();
    if (nxt && deck.length) body.append(h('p', { class: 'hint' }, `Næste: ${nxt}.`));
  };

  const build = () => {
    clear(ringEl);
    for (let i = 0; i < 52; i++) {
      const b = h('button', { class: 'ring-slot', type: 'button', 'aria-label': `Træk kort ${i + 1}`, style: { '--a': `${(i * 360) / 52}deg`, '--i': String(i) } });
      b.addEventListener('click', () => draw(b));
      ringEl.append(b);
    }
  };
  build();
  drawOpts();
  prompt();
}

// ======================= STIMEN (højere eller lavere) =======================
export function hlCards(root) {
  let deck = newDeck();
  let cur = deck.pop();
  let pile = 1;
  let streak = 0;
  const slot = h('div', { class: 'hl-slot' });
  const info = h('div', { class: 'bigline' });
  const msg = h('p', { class: 'tool-text', role: 'status' }, 'Er næste kort højere eller lavere? Es er højest.');
  const actions = h('div', { class: 'tool-actions' });
  root.append(h('div', { class: 'tool' }, slot, info, msg, actions));

  const show = (card, animate) => {
    const pc = cardEl(card, !animate, 'pc-big');
    clear(slot).append(pc);
    if (animate) later(() => pc.flip(true), 60);
  };
  const render = () => {
    clear(info).append(h('span', {}, `Kort i stakken. ${plural(streak, 'rigtig', 'rigtige')} i træk`), h('strong', {}, String(pile)));
    clear(actions);
    if (!deck.length) {
      msg.textContent = (msg.textContent + ' Bunken er brugt op.').trim();
      actions.append(btn('Bland en ny bunke', () => {
        deck = newDeck();
        cur = deck.pop();
        pile = 1;
        streak = 0;
        show(cur, true);
        msg.textContent = 'Er næste kort højere eller lavere?';
        render();
      }));
      return;
    }
    let locked = false;
    const guess = (up) => () => {
      if (locked) return;
      locked = true;
      setTimeout(() => (locked = false), 450);
      const next = deck.pop();
      sfx('card');
      const right = next.v !== cur.v && next.v > cur.v === up;
      show(next, true);
      if (right) {
        pile++;
        streak++;
        msg.textContent = streak >= 3 ? 'Rigtigt. Du må sende turen videre nu.' : 'Rigtigt. Gæt igen.';
        beep(700, 110);
      } else {
        const sips = Math.min(5, pile);
        msg.textContent = `${next.v === cur.v ? 'Ens tæller som forkert' : 'Forkert'}. ${plural(sips, 'tår', 'tåre')}, og stakken ryddes. Næste spiller.`;
        pile = 1;
        streak = 0;
        buzz([80, 50, 160]);
        beep(200, 300, 'square');
      }
      cur = next;
      render();
    };
    actions.append(h('div', { class: 'duo' }, btn('Højere', guess(true)), btn('Lavere', guess(false))));
  };
  show(cur, true);
  render();
}

// ======================= BUSSEN =======================
export function bussen(root) {
  return playersGate(root, 2, (names) => {
    const el = h('div', { class: 'tool' });
    root.append(el);
    let deck = newDeck();
    const take = () => {
      if (!deck.length) deck = newDeck();
      return deck.pop();
    };
    let hands = names.map(() => []);
    let wrong = names.map(() => 0);
    let round = 0;
    let p = 0;

    const Q = [
      { q: 'Rød eller sort?', opts: [['Rød', (c) => c.suit.red], ['Sort', (c) => !c.suit.red]], win: 'Del en tår ud.' },
      { q: 'Højere eller lavere end dit første kort?', opts: [['Højere', (c, hnd) => c.v > hnd[0].v], ['Lavere', (c, hnd) => c.v < hnd[0].v]], win: 'Del to tåre ud.' },
      {
        q: 'Indenfor eller udenfor dine to kort?',
        opts: [
          ['Indenfor', (c, hnd) => c.v > Math.min(hnd[0].v, hnd[1].v) && c.v < Math.max(hnd[0].v, hnd[1].v)],
          ['Udenfor', (c, hnd) => c.v < Math.min(hnd[0].v, hnd[1].v) || c.v > Math.max(hnd[0].v, hnd[1].v)],
        ],
        win: 'Del tre tåre ud.',
      },
      { q: 'Hvilken kulør?', opts: SUITS.map((s) => [`${s.sym} ${s.name}`, (c) => c.suit === s]), win: 'Del fire tåre ud.' },
    ];

    const handRow = (hnd, extra) => {
      const row = h('div', { class: 'cardrow' });
      hnd.forEach((c) => row.append(cardEl(c, true)));
      if (extra) row.append(extra);
      return row;
    };

    const ask = () => {
      clear(el);
      const q = Q[round];
      el.append(
        h('div', { class: 'turnbar', role: 'status' }, h('span', { class: 'turnbar-label' }, `Gæt ${round + 1} af 4`), h('strong', { class: 'turnbar-name' }, names[p])),
        handRow(hands[p], cardEl(null, false)),
        h('h3', { class: 'tool-title' }, q.q),
      );
      const grid = h('div', { class: q.opts.length > 2 ? 'quad' : 'duo' });
      q.opts.forEach(([label, test]) =>
        grid.append(
          btn(label, () => {
            const c = take();
            const ok = test(c, hands[p]);
            hands[p].push(c);
            if (!ok) wrong[p]++;
            answer(ok, q);
          }),
        ),
      );
      el.append(grid);
    };
    const answer = (ok, q) => {
      clear(el);
      const hnd = hands[p];
      const last = cardEl(hnd[hnd.length - 1], false);
      el.append(
        h('div', { class: 'turnbar', role: 'status' }, h('span', { class: 'turnbar-label' }, `Gæt ${round + 1} af 4`), h('strong', { class: 'turnbar-name' }, names[p])),
        handRow(hnd.slice(0, -1), last),
        h('h3', { class: 'tool-title' }, ok ? 'Rigtigt' : 'Forkert'),
        h('p', { class: 'tool-text' }, ok ? q.win : 'Du tager en tår.'),
      );
      later(() => last.flip(true), 60);
      if (ok) beep(700, 110);
      else buzz([80, 50, 160]);
      el.append(
        btn('Videre', () => {
          p++;
          if (p >= names.length) {
            p = 0;
            round++;
          }
          if (round >= 4) pickRider();
          else ask();
        }),
      );
    };
    const pickRider = () => {
      clear(el);
      const max = Math.max(...wrong);
      const tied = names.filter((_, i) => wrong[i] === max);
      const rider = pick(tied);
      const board = h('div', { class: 'board' });
      names.forEach((n, i) => board.append(h('div', { class: 'board-row' + (n === rider ? ' is-cur' : '') }, h('span', { class: 'board-n' }, n), h('span', { class: 'board-v' }, plural(wrong[i], 'fejl', 'fejl')))));
      el.append(
        h('h3', { class: 'tool-title' }, `${rider} kører med bussen`),
        h('p', { class: 'tool-text' }, tied.length > 1 ? 'Flere havde lige mange fejl, så der blev trukket lod.' : `${plural(max, 'fejl', 'fejl')} i de fire gæt.`),
        board,
        btn('Start busturen', () => bus(rider, 1)),
      );
    };
    const bus = (rider, attempt) => {
      clear(el);
      const cards = Array.from({ length: 5 }, take);
      const els = cards.map((c, i) => cardEl(c, i === 0));
      let at = 0;
      const msg = h('p', { class: 'tool-text', role: 'status' }, 'Er næste kort højere eller lavere? Ens tæller som forkert.');
      const actions = h('div', { class: 'tool-actions' });
      const row = h('div', { class: 'cardrow cardrow-bus' }, els);
      el.append(h('div', { class: 'turnbar', role: 'status' }, h('span', { class: 'turnbar-label' }, `Bustur, forsøg ${attempt}`), h('strong', { class: 'turnbar-name' }, rider)), row, msg, actions);
      let busLock = false;
      const draw = () => {
        clear(actions);
        const guess = (up) => () => {
          if (busLock) return;
          busLock = true;
          setTimeout(() => (busLock = false), 450);
          const prev = cards[at];
          sfx('card');
          const next = cards[at + 1];
          els[at + 1].flip(true);
          const ok = next.v !== prev.v && next.v > prev.v === up;
          at++;
          if (!ok) {
            msg.textContent = 'Forkert. En tår, og du starter forfra med nye kort.';
            buzz([80, 50, 160]);
            beep(200, 300, 'square');
            clear(actions).append(btn('Prøv igen', () => bus(rider, attempt + 1)));
          } else if (at === 4) {
            msg.textContent = `${rider} er af bussen efter ${plural(attempt, 'forsøg', 'forsøg')}.`;
            confetti();
            clear(actions).append(btn('Nyt spil', () => {
              hands = names.map(() => []);
              wrong = names.map(() => 0);
              round = 0;
              p = 0;
              deck = newDeck();
              ask();
            }));
          } else {
            msg.textContent = `Rigtigt. ${4 - at} tilbage.`;
            beep(700, 110);
          }
        };
        actions.append(h('div', { class: 'duo' }, btn('Højere', guess(true)), btn('Lavere', guess(false))));
      };
      draw();
    };
    ask();
  });
}

// ======================= FUCK THE DEALER =======================
export function ftd(root) {
  const el = h('div', { class: 'tool' });
  root.append(el);
  let deck = newDeck();
  const played = {};
  RANKS.forEach((r) => (played[r] = 0));
  let streak = 0;
  let card = null;
  let first = null;
  let mild = false;
  let started = false;

  const boardEl = () => {
    const b = h('div', { class: 'ftd-board', role: 'img', 'aria-label': 'Spillede kort: ' + RANKS.map((r) => `${rankLong(r)} ${played[r]}`).join(', ') });
    RANKS.forEach((r) => {
      const col = h('div', { class: 'ftd-col' + (played[r] === 4 ? ' is-full' : '') }, h('span', { class: 'ftd-r' }, rankShort(r)));
      for (let i = 0; i < 4; i++) col.append(h('i', { class: i < played[r] ? 'on' : '' }));
      b.append(col);
    });
    return b;
  };
  const pad = (onPick, skip) => {
    const g = h('div', { class: 'ftd-pad', role: 'group', 'aria-label': 'Gæt en værdi' });
    RANKS.forEach((r) => {
      const b = h('button', { class: 'claim', type: 'button', 'aria-label': rankLong(r), onclick: () => onPick(r) }, rankShort(r));
      b.disabled = played[r] === 4 || r === skip;
      g.append(b);
    });
    return g;
  };
  const header = () =>
    h('div', { class: 'bigline' }, h('span', {}, `${plural(deck.length + (card ? 1 : 0), 'kort', 'kort')} tilbage. Forkerte i træk`), h('strong', {}, `${streak}/3`));

  const finish = (title, text, wrongTwice) => {
    played[card.r]++;
    streak = wrongTwice ? streak + 1 : 0;
    const shown = card;
    card = null;
    clear(el);
    const pc = cardEl(shown, false, 'pc-big');
    const pass = streak >= 3;
    if (pass) streak = 0;
    el.append(
      h('div', { class: 'hl-slot' }, pc),
      h('h3', { class: 'tool-title' }, title),
      h('p', { class: 'tool-text' }, text + (pass ? ' Tre i træk: dealerrollen går videre til venstre.' : '')),
    );
    later(() => pc.flip(true), 60);
    if (!deck.length) el.append(h('p', { class: 'win' }, 'Bunken er brugt op.'), btn('Nyt spil', () => {
      deck = newDeck();
      RANKS.forEach((r) => (played[r] = 0));
      streak = 0;
      started = false;
      next();
    }));
    else el.append(btn('Næste kort', next));
    el.append(boardEl());
  };

  const next = () => {
    sfx('card');
    card = deck.pop();
    first = null;
    clear(el);
    el.append(
      header(),
      h('div', { class: 'hl-slot' }, cardEl(card, false, 'pc-big')),
      h('h3', { class: 'tool-title' }, 'Første gæt'),
      h('p', { class: 'tool-text' }, 'Spilleren til venstre for dealeren gætter værdien. Dealeren trykker.'),
      !started ? segmented([[false, 'Forskellen, højst 5'], [true, 'Mild: altid én tår']], mild, (v) => (mild = v), 'Straf') : null,
      pad((r) => {
        started = true;
        if (r === card.r) {
          buzz([60, 40, 120]);
          confetti();
          finish('Rigtigt i første forsøg', 'Dealeren tager 4 tåre.', false);
        } else {
          first = r;
          second();
        }
      }),
      boardEl(),
    );
  };
  const second = () => {
    const firstV = RANKS.indexOf(first);
    const cardV = RANKS.indexOf(card.r);
    const dir = cardV > firstV ? 'Højere' : 'Lavere';
    clear(el);
    el.append(
      header(),
      h('div', { class: 'hl-slot' }, cardEl(card, false, 'pc-big')),
      h('h3', { class: 'tool-title' }, `${dir} end ${rankLong(first).toLowerCase()}`),
      h('p', { class: 'tool-text' }, 'Andet og sidste gæt.'),
      pad((r) => {
        if (r === card.r) finish('Rigtigt i andet forsøg', 'Dealeren tager 2 tåre.', false);
        else {
          const diff = Math.abs(RANKS.indexOf(r) - cardV);
          buzz([80, 50, 160]);
          finish('Forkert', `Det var ${rankLong(card.r).toLowerCase()}. Spilleren tager ${mild ? 'en tår' : plural(Math.min(5, diff), 'tår', 'tåre')}.`, true);
        }
      }, first),
      boardEl(),
    );
  };
  next();
}
