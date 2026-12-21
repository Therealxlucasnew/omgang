// Terningspil: Meyer, Yatzy, 10.000, Snyd, Skib-kaptajn-mandskab, Højere/lavere, Tremands, 7-11-dobbelt, frie terninger.
import { h, add, clear, playersGate, holdButton, segmented, die2d, countUp, confetti, pop, buzz, beep, rollDie, plural, sfx, sfxDice } from './ui.js?v=mxxn0rtq';
import { createDice } from './three-stage.js?v=mxxn0rtq';

// Opretter terningscenen og rydder op, også hvis værktøjet lukkes mens 3D hentes.
function withDice(stageEl, opts, ready) {
  let dice = null;
  let dead = false;
  createDice(stageEl, opts).then((d) => {
    if (dead) return d.dispose();
    dice = d;
    stageEl.classList.add('is-ready');
    ready(d);
  });
  return () => {
    dead = true;
    if (dice) dice.dispose();
  };
}

const stageBox = (cls = '') => h('div', { class: 'dice-stage ' + cls, 'aria-label': 'Terninger' });
const btn = (label, onclick, cls = 'btn btn-accent btn-block') => h('button', { class: cls, type: 'button', onclick }, label);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const counts = (vals) => {
  const c = [0, 0, 0, 0, 0, 0, 0];
  vals.forEach((v) => c[v]++);
  return c;
};

function turnBar(names, idx, extra) {
  return h(
    'div',
    { class: 'turnbar', role: 'status' },
    h('span', { class: 'turnbar-label' }, 'Tur'),
    h('strong', { class: 'turnbar-name' }, names[idx]),
    extra ? h('span', { class: 'turnbar-extra' }, extra) : null,
  );
}

// ======================= MEYER =======================
const MEYER = ['32', '41', '42', '43', '51', '52', '53', '54', '61', '62', '63', '64', '65', 'Par 1', 'Par 2', 'Par 3', 'Par 4', 'Par 5', 'Par 6', 'Lille Meyer', 'Meyer'];
export function meyerRank(a, b) {
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  if (hi === 2 && lo === 1) return 20;
  if (hi === 3 && lo === 1) return 19;
  if (hi === lo) return 12 + hi;
  return MEYER.indexOf(`${hi}${lo}`);
}

export function meyer(root) {
  return playersGate(root, 2, (names) => {
    const stage = stageBox('dice-stage-cup');
    const status = h('div', { class: 'tool-status' });
    const lifeRow = h('div', { class: 'lives' });
    const actions = h('div', { class: 'tool-actions' });
    root.append(h('div', { class: 'tool' }, lifeRow, stage, status, actions));

    let startLives = 6;
    let lives = names.map(() => startLives);
    let cur = 0;
    let claim = null; // indeks i MEYER
    let claimer = null;
    let phase = 'start';
    let fresh = true;
    let blind = false;
    let dice = null;

    const alive = () => lives.filter((l) => l > 0).length;
    const nextAlive = (i) => {
      let n = i;
      do n = (n + 1) % names.length;
      while (lives[n] <= 0);
      return n;
    };
    const drawLives = () => {
      clear(lifeRow);
      names.forEach((n, i) =>
        lifeRow.append(
          h(
            'div',
            { class: 'life' + (i === cur ? ' is-cur' : '') + (lives[i] <= 0 ? ' is-out' : '') },
            h('span', { class: 'life-name' }, n),
            h('span', { class: 'life-n', 'aria-label': `${lives[i]} liv` }, String(Math.max(0, lives[i]))),
          ),
        ),
      );
    };
    const say = (title, text) => {
      clear(status);
      status.append(h('h3', { class: 'tool-title' }, title), text ? h('p', { class: 'tool-text' }, text) : null);
    };

    const claimPicker = (min) => {
      const grid = h('div', { class: 'claims', role: 'group', 'aria-label': 'Vælg din melding' });
      MEYER.forEach((label, i) => {
        if (i < min) return;
        grid.append(
          h(
            'button',
            {
              class: 'claim' + (i >= 19 ? ' claim-top' : ''),
              type: 'button',
              onclick: async () => {
                if (phase !== 'look') return;
                phase = 'busy';
                clear(actions);
                peek.release();
                await dice.cup('down', 200);
                claim = i;
                claimer = cur;
                blind = false;
                cur = nextAlive(cur);
                phase = 'decide';
                render();
              },
            },
            label,
          ),
        );
      });
      return grid;
    };
    let peek = { release() {} };

    const shake = async () => {
      clear(actions);
      buzz([30, 40, 30, 40, 60]);
      await dice.shakeRoll();
    };

    const render = () => {
      drawLives();
      clear(actions);
      const me = names[cur];
      if (phase === 'start') {
        say(`${me} starter`, 'Ryst bægeret, kig i skjul, og meld et slag.');
        if (fresh)
          actions.append(
            segmented([[6, '6 liv'], [3, '3 liv']], startLives, (v) => {
              startLives = v;
              lives = names.map(() => v);
              drawLives();
            }, 'Antal liv'),
          );
        actions.append(
          btn('Ryst bægeret', async () => {
            fresh = false;
            await shake();
            phase = 'look';
            render();
          }),
        );
      } else if (phase === 'look') {
        const min = claim == null ? 0 : claim;
        say(`${me}: kig og meld`, claim == null ? 'Hold knappen nede for at kigge. Kun du må se.' : `Du skal melde mindst ${MEYER[claim]}. Sandt eller løgn.`);
        peek = holdButton('Hold for at kigge', () => dice.cup('peek', 260), () => dice.cup('down', 220));
        actions.append(peek, h('p', { class: 'hint' }, 'Vælg din melding:'), claimPicker(min));
      } else if (phase === 'decide') {
        say(`${names[claimer]} melder ${MEYER[claim]}`, `${me}, tror du på det?` + (blind ? ' Slaget er sendt videre uden at kigge.' : ''));
        actions.append(
          btn('Tror på det', () => {
            phase = 'trusted';
            render();
          }),
          btn('Løft bægeret', lift, 'btn btn-ghost btn-block'),
        );
      } else if (phase === 'trusted') {
        say(`${me} slår`, `Du skal melde mindst ${MEYER[claim]}.`);
        actions.append(
          btn('Ryst og kig', async () => {
            await shake();
            phase = 'look';
            render();
          }),
          btn('Det eller derover, uden at kigge', async () => {
            await shake();
            claimer = cur;
            blind = true;
            cur = nextAlive(cur);
            phase = 'decide';
            render();
          }, 'btn btn-ghost btn-block'),
        );
      }
    };

    const lift = async () => {
      clear(actions);
      await dice.cup('off', 520);
      const [a, b] = dice.values;
      const actual = meyerRank(a, b);
      const held = actual >= claim;
      const loser = held ? cur : claimer;
      const cost = claim === 20 ? 2 : 1;
      lives[loser] -= cost;
      buzz(held ? 40 : [60, 40, 120]);
      beep(held ? 330 : 660, 200);
      drawLives();
      const out = lives[loser] <= 0;
      say(
        `Der lå ${MEYER[actual]}`,
        (held ? `Meldingen holdt. ${names[loser]} løftede forgæves` : `${names[claimer]} løj`) +
          ` og mister ${plural(cost, 'liv', 'liv')}.` +
          (out ? ` ${names[loser]} er ude.` : ''),
      );
      if (alive() <= 1) {
        const w = names[lives.findIndex((l) => l > 0)];
        confetti();
        status.append(h('p', { class: 'win' }, `${w} vinder`));
        actions.append(
          btn('Nyt spil', () => {
            lives = names.map(() => startLives);
            cur = 0;
            claim = null;
            phase = 'start';
            fresh = true;
            render();
          }),
        );
        return;
      }
      actions.append(
        btn('Næste runde', () => {
          cur = lives[loser] > 0 ? loser : nextAlive(loser);
          claim = null;
          claimer = null;
          blind = false;
          phase = 'start';
          render();
        }),
      );
    };

    say('Henter terninger', '');
    const off = withDice(stage, { count: 2, cup: true }, (d) => {
      dice = d;
      d.cup('down', 0);
      render();
    });
    return off;
  });
}

// ======================= YATZY =======================
const upper = (n) => (v) => v.filter((x) => x === n).length * n;
const nKind = (n) => (v) => {
  const c = counts(v);
  for (let f = 6; f >= 1; f--) if (c[f] >= n) return f * n;
  return 0;
};
const YATZY_ROWS = [
  ['1', "1'ere", upper(1)], ['2', "2'ere", upper(2)], ['3', "3'ere", upper(3)], ['4', "4'ere", upper(4)], ['5', "5'ere", upper(5)], ['6', "6'ere", upper(6)],
  ['par', 'Et par', nKind(2)],
  ['topar', 'To par', (v) => {
    const c = counts(v);
    const pairs = [6, 5, 4, 3, 2, 1].filter((f) => c[f] >= 2);
    return pairs.length >= 2 ? pairs[0] * 2 + pairs[1] * 2 : 0;
  }],
  ['tre', 'Tre ens', nKind(3)],
  ['fire', 'Fire ens', nKind(4)],
  ['lille', 'Lille straight', (v) => ([1, 2, 3, 4, 5].every((f) => v.includes(f)) ? 15 : 0)],
  ['stor', 'Stor straight', (v) => ([2, 3, 4, 5, 6].every((f) => v.includes(f)) ? 20 : 0)],
  ['hus', 'Hus', (v) => {
    const c = counts(v);
    const three = [6, 5, 4, 3, 2, 1].find((f) => c[f] >= 3);
    const two = [6, 5, 4, 3, 2, 1].find((f) => f !== three && c[f] >= 2);
    return three && two ? three * 3 + two * 2 : 0;
  }],
  ['chance', 'Chance', (v) => sum(v)],
  ['yatzy', 'Yatzy', (v) => (counts(v).some((n) => n === 5) ? 50 : 0)],
];

export function yatzy(root) {
  return playersGate(root, 1, (names) => {
    const stage = stageBox();
    const head = h('div', { class: 'tool-status' });
    const actions = h('div', { class: 'tool-actions' });
    const tableWrap = h('div', { class: 'ytable-wrap' });
    root.append(h('div', { class: 'tool' }, head, stage, actions, tableWrap));

    let mini = false;
    let scores = names.map(() => ({}));
    let cur = 0;
    let rolls = 0;
    let dice = null;
    let over = false;

    const rows = () => (mini ? YATZY_ROWS.slice(0, 6) : YATZY_ROWS);
    const upperSum = (s) => sum(['1', '2', '3', '4', '5', '6'].map((k) => s[k] || 0));
    const bonus = (s) => (upperSum(s) >= 63 ? 50 : 0);
    const total = (s) => sum(rows().map(([k]) => s[k] || 0)) + bonus(s);
    const started = () => scores.some((s) => Object.keys(s).length) || rolls > 0;

    const choose = (key, fn) => {
      if (rolls === 0 || over || dice.busy) return;
      const pts = fn(dice.values);
      scores[cur][key] = pts;
      if (pts === 50 && key === 'yatzy') confetti();
      buzz(20);
      rolls = 0;
      for (let i = 0; i < 5; i++) dice.setState(i, 'free');
      over = scores.every((s) => rows().every(([k]) => k in s));
      if (!over) cur = (cur + 1) % names.length;
      render();
      if (over) confetti();
    };

    const render = () => {
      clear(head);
      clear(actions);
      if (over) {
        const best = Math.max(...scores.map(total));
        const winners = names.filter((_, i) => total(scores[i]) === best);
        head.append(h('h3', { class: 'tool-title' }, winners.length > 1 ? 'Uafgjort' : `${winners[0]} vinder`), h('p', { class: 'tool-text' }, `${best} point.`));
        actions.append(
          btn('Nyt spil', () => {
            scores = names.map(() => ({}));
            cur = 0;
            rolls = 0;
            over = false;
            render();
          }),
        );
      } else {
        head.append(turnBar(names, cur, `Slag ${rolls} af 3`));
        if (!started())
          actions.append(
            segmented([[false, 'Fuld tavle'], [true, "Bar: kun 1'ere til 6'ere"]], mini, (v) => {
              mini = v;
              render();
            }, 'Spiltype'),
          );
        const b = btn(rolls === 0 ? 'Slå terningerne' : rolls < 3 ? 'Slå igen' : 'Vælg et felt på tavlen', async () => {
          if (rolls >= 3 || dice.busy) return;
          if (rolls > 0 && [0, 1, 2, 3, 4].every((i) => dice.state(i) === 'held')) return;
          b.disabled = true;
          (sfxDice(dice), await dice.roll());
          rolls++;
          render();
        });
        b.disabled = rolls >= 3;
        actions.append(b, rolls > 0 && rolls < 3 ? h('p', { class: 'hint' }, 'Tryk på en terning for at holde den.') : null);
      }
      // Tavle
      const t = h('table', { class: 'ytable' });
      const hr = h('tr', {}, h('th', { scope: 'col' }, 'Felt'));
      names.forEach((n, i) => hr.append(h('th', { scope: 'col', class: i === cur && !over ? 'is-cur' : '' }, n)));
      t.append(h('thead', {}, hr));
      const body = h('tbody');
      const line = (label, fn, cls) => {
        const tr = h('tr', { class: cls || '' }, h('th', { scope: 'row' }, label));
        names.forEach((_, i) => tr.append(h('td', { class: i === cur && !over ? 'is-cur' : '' }, String(fn(scores[i])))));
        body.append(tr);
      };
      rows().forEach(([key, label, fn], idx) => {
        const tr = h('tr', {}, h('th', { scope: 'row' }, label));
        names.forEach((_, i) => {
          const s = scores[i];
          if (key in s) tr.append(h('td', { class: 'is-set' + (i === cur && !over ? ' is-cur' : '') }, String(s[key])));
          else if (i === cur && !over && rolls > 0) {
            const pts = fn(dice.values);
            tr.append(
              h('td', { class: 'is-cur' }, h('button', { class: 'ycell' + (pts ? ' has-pts' : ''), type: 'button', 'aria-label': `${label}: ${pts} point`, onclick: () => choose(key, fn) }, String(pts))),
            );
          } else tr.append(h('td', { class: i === cur && !over ? 'is-cur' : '' }, ''));
        });
        body.append(tr);
        if (idx === 5) {
          line('Sum', upperSum, 'yrow-sum');
          line('Bonus ved 63', bonus, 'yrow-sum');
        }
      });
      line('I alt', total, 'yrow-total');
      t.append(body);
      clear(tableWrap).append(t);
    };

    head.append(h('p', { class: 'tool-text' }, 'Henter terninger'));
    return withDice(stage, { count: 5 }, (d) => {
      dice = d;
      d.onTap = (i) => {
        if (rolls === 0 || rolls >= 3 || over) return;
        d.setState(i, d.state(i) === 'held' ? 'free' : 'held');
        buzz(12);
      };
      render();
    });
  });
}

// ======================= 10.000 =======================
// Point for et valg af terninger fra ét slag. valid = alle valgte terninger giver point.
export function scoreSelection(vals) {
  const c = counts(vals);
  const n = vals.length;
  if (n === 0) return { score: 0, valid: false };
  if (n === 6) {
    if (c.some((x) => x === 6)) return { score: 10000, valid: true };
    if ([1, 2, 3, 4, 5, 6].every((f) => c[f] === 1)) return { score: 2000, valid: true };
    if (c.filter((x) => x === 2).length === 3) return { score: 1500, valid: true };
  }
  let score = 0;
  let valid = true;
  for (let f = 1; f <= 6; f++) {
    const k = c[f];
    if (!k) continue;
    if (k >= 3) score += (f === 1 ? 1000 : f * 100) * Math.pow(2, k - 3);
    else if (f === 1) score += 100 * k;
    else if (f === 5) score += 50 * k;
    else valid = false;
  }
  return { score, valid };
}
export function hasScore(vals) {
  const c = counts(vals);
  if (c[1] || c[5] || c.some((x) => x >= 3)) return true;
  return vals.length === 6 && c.filter((x) => x === 2).length === 3;
}

export function titusind(root) {
  return playersGate(root, 1, (names) => {
    const stage = stageBox();
    const head = h('div', { class: 'tool-status' });
    const turnEl = h('div', { class: 'bigline' });
    const actions = h('div', { class: 'tool-actions' });
    const board = h('div', { class: 'board' });
    root.append(h('div', { class: 'tool' }, head, stage, turnEl, actions, board));

    let target = 10000;
    let entry = 500;
    let totals = names.map(() => 0);
    let cur = 0;
    let turn = 0;
    let rolled = false; // er der et slag at vælge fra?
    let dead = false;
    let winner = null;
    let dice = null;
    let started = false;

    const selected = () => dice.values.filter((_, i) => dice.state(i) === 'held');
    const freeCount = () => dice.values.filter((_, i) => dice.state(i) === 'free').length;
    const resetDice = () => {
      for (let i = 0; i < 6; i++) dice.setState(i, 'free');
    };
    const nextPlayer = () => {
      cur = (cur + 1) % names.length;
      turn = 0;
      rolled = false;
      dead = false;
      resetDice();
      render();
    };
    const lockSelection = () => {
      const sel = scoreSelection(selected());
      turn += sel.score;
      dice.values.forEach((_, i) => {
        if (dice.state(i) === 'held') dice.setState(i, 'locked');
      });
      if (dice.values.every((_, i) => dice.state(i) === 'locked')) resetDice();
    };
    const doRoll = async () => {
      started = true;
      clear(actions);
      (sfxDice(dice), await dice.roll());
      const freeVals = dice.values.filter((_, i) => dice.state(i) === 'free');
      rolled = true;
      if (!hasScore(freeVals)) {
        dead = true;
        turn = 0;
        buzz([80, 50, 160]);
        beep(180, 400, 'square');
      }
      render();
    };

    const shown = names.map(() => 0);
    const drawBoard = () => {
      clear(board);
      names.forEach((n, i) => {
        const v = h('span', { class: 'board-v' }, shown[i].toLocaleString('da-DK'));
        v.dataset.v = String(shown[i]);
        shown[i] = totals[i];
        board.append(h('div', { class: 'board-row' + (i === cur && !winner ? ' is-cur' : '') }, h('span', { class: 'board-n' }, n), v));
        countUp(v, totals[i], 400);
      });
    };

    const render = () => {
      clear(head);
      clear(actions);
      clear(turnEl);
      drawBoard();
      if (winner != null) {
        head.append(h('h3', { class: 'tool-title' }, `${names[winner]} vinder`), h('p', { class: 'tool-text' }, `${totals[winner].toLocaleString('da-DK')} point.`));
        actions.append(
          btn('Nyt spil', () => {
            totals = names.map(() => 0);
            cur = 0;
            turn = 0;
            rolled = false;
            dead = false;
            winner = null;
            started = false;
            resetDice();
            render();
          }),
        );
        return;
      }
      head.append(turnBar(names, cur, totals[cur] === 0 && entry ? `Indgang ${entry}` : null));
      if (dead) {
        turnEl.append(h('strong', { class: 'dead' }, 'Død'), h('span', {}, 'Ingen point i slaget. Turens point er tabt.'));
        actions.append(btn('Næste spiller', nextPlayer));
        return;
      }
      const sel = rolled ? scoreSelection(selected()) : { score: 0, valid: false };
      const pot = turn + (sel.valid ? sel.score : 0);
      turnEl.append(h('span', {}, 'Turens point'), h('strong', {}, pot.toLocaleString('da-DK')));
      if (!rolled) {
        if (!started)
          actions.append(
            segmented([[10000, 'Til 10.000'], [5000, 'Til 5.000']], target, (v) => (target = v), 'Mål'),
            segmented([[500, 'Indgang 500'], [1000, 'Indgang 1.000'], [0, 'Ingen indgang']], entry, (v) => {
              entry = v;
              render();
            }, 'Indgang'),
          );
        actions.append(btn(turn ? `Slå ${plural(freeCount(), 'terning', 'terninger')}` : 'Slå terningerne', doRoll));
        return;
      }
      const ok = sel.valid && sel.score > 0;
      const needEntry = totals[cur] === 0 && pot < entry;
      actions.append(
        h('p', { class: 'hint' }, ok ? `Valgt: ${sel.score.toLocaleString('da-DK')} point.` : selected().length ? 'De valgte terninger giver ikke alle point.' : 'Tryk på de terninger, du vil gemme.'),
      );
      const again = btn('Gem og slå videre', async () => {
        lockSelection();
        rolled = false;
        await doRoll();
      });
      again.disabled = !ok;
      const bank = btn(needEntry ? `Du mangler ${entry - pot} til indgangen` : `Stop og gem ${pot.toLocaleString('da-DK')}`, () => {
        totals[cur] += pot;
        buzz(30);
        if (totals[cur] >= target) {
          winner = cur;
          confetti();
          render();
        } else nextPlayer();
      }, 'btn btn-ghost btn-block');
      bank.disabled = !ok || needEntry;
      actions.append(again, bank);
    };

    head.append(h('p', { class: 'tool-text' }, 'Henter terninger'));
    return withDice(stage, { count: 6 }, (d) => {
      dice = d;
      d.onTap = (i) => {
        if (!rolled || dead || winner != null || d.state(i) === 'locked') return;
        d.setState(i, d.state(i) === 'held' ? 'free' : 'held');
        buzz(12);
        render();
      };
      render();
    });
  });
}

// ======================= SKIB, KAPTAJN, MANDSKAB =======================
export function skib(root) {
  return playersGate(root, 2, (names) => {
    const stage = stageBox();
    const head = h('div', { class: 'tool-status' });
    const info = h('div', { class: 'bigline' });
    const actions = h('div', { class: 'tool-actions' });
    const board = h('div', { class: 'board' });
    root.append(h('div', { class: 'tool' }, head, stage, info, actions, board));
    let cur = 0;
    let rolls = 0;
    let need = 6; // 6, så 5, så 4, så 0 = klar
    let results = names.map(() => null);
    let dice = null;

    const cargo = () => (need === 0 ? sum(dice.values.filter((_, i) => dice.state(i) === 'free')) : 0);
    const autoLock = () => {
      let found = true;
      while (need >= 4 && found) {
        const i = dice.values.findIndex((v, k) => v === need && dice.state(k) === 'free');
        found = i >= 0;
        if (found) {
          dice.setState(i, 'locked');
          need = need === 4 ? 0 : need - 1;
        }
      }
    };
    const endTurn = () => {
      results[cur] = cargo();
      cur++;
      rolls = 0;
      need = 6;
      for (let i = 0; i < 5; i++) dice.setState(i, 'free');
      render();
    };
    const render = () => {
      clear(head);
      clear(actions);
      clear(info);
      clear(board);
      names.forEach((n, i) => board.append(h('div', { class: 'board-row' + (i === cur ? ' is-cur' : '') }, h('span', { class: 'board-n' }, n), h('span', { class: 'board-v' }, results[i] == null ? '' : String(results[i])))));
      if (cur >= names.length) {
        const best = Math.max(...results);
        const low = Math.min(...results);
        const w = names.filter((_, i) => results[i] === best);
        head.append(h('h3', { class: 'tool-title' }, w.length > 1 ? `Uafgjort: ${w.join(' og ')}` : `${w[0]} vinder runden`), h('p', { class: 'tool-text' }, `Last ${best}. Laveste last er ${low}.`));
        actions.append(
          btn('Ny runde', () => {
            results = names.map(() => null);
            cur = 0;
            render();
          }),
        );
        return;
      }
      head.append(turnBar(names, cur, `Slag ${rolls} af 3`));
      const have = need === 0 ? 'Skib, kaptajn og mandskab' : need === 6 ? 'Mangler skibet (6)' : need === 5 ? 'Mangler kaptajnen (5)' : 'Mangler mandskabet (4)';
      info.append(h('span', {}, have), h('strong', {}, need === 0 ? `Last ${cargo()}` : 'Last 0'));
      if (rolls < 3)
        actions.append(
          btn(rolls === 0 ? 'Slå terningerne' : need === 0 ? 'Slå lasten om' : 'Slå igen', async () => {
            clear(actions);
            (sfxDice(dice), await dice.roll());
            rolls++;
            autoLock();
            render();
          }),
        );
      if (rolls > 0) actions.append(btn(need === 0 ? `Behold lasten på ${cargo()}` : rolls >= 3 ? 'Ingen last. Næste spiller' : 'Giv op. Næste spiller', endTurn, rolls >= 3 ? 'btn btn-accent btn-block' : 'btn btn-ghost btn-block'));
    };
    return withDice(stage, { count: 5 }, (d) => {
      dice = d;
      render();
    });
  });
}

// ======================= HØJERE ELLER LAVERE (terninger) =======================
export function hlDice(root) {
  const stage = stageBox();
  const out = h('div', { class: 'bigline' });
  const msg = h('p', { class: 'tool-text', role: 'status' }, 'Slå første slag, så alle kan se summen.');
  const actions = h('div', { class: 'tool-actions' });
  root.append(h('div', { class: 'tool' }, stage, out, msg, actions));
  let prev = null;
  let streak = 0;
  let dice = null;
  const render = () => {
    clear(out);
    clear(actions);
    out.append(h('span', {}, prev == null ? 'Sum' : `Sum, ${plural(streak, 'rigtig', 'rigtige')} i træk`), h('strong', {}, prev == null ? '' : String(prev)));
    if (prev == null) {
      actions.append(
        btn('Slå terningerne', async () => {
          clear(actions);
          prev = sum((sfxDice(dice), await dice.roll()));
          msg.textContent = 'Bliver næste slag højere eller lavere?';
          render();
        }),
      );
      return;
    }
    const guess = (dir) => async () => {
      clear(actions);
      const s = sum((sfxDice(dice), await dice.roll()));
      if (s === prev) {
        msg.textContent = `Lige: ${s} igen. Alle skåler.`;
        buzz([40, 40, 40]);
      } else if (s > prev === (dir === 'op')) {
        streak++;
        msg.textContent = streak >= 3 ? 'Tre rigtige i træk. Del tre tåre ud.' : 'Rigtigt. Gæt igen, eller send turen videre.';
        if (streak >= 3) {
          confetti();
          streak = 0;
        }
        beep(700, 120);
      } else {
        streak = 0;
        msg.textContent = 'Forkert. En tår, og turen går videre.';
        buzz([80, 50, 160]);
        beep(200, 300, 'square');
      }
      prev = s;
      render();
    };
    actions.append(h('div', { class: 'duo' }, btn('Højere', guess('op')), btn('Lavere', guess('ned'))));
  };
  return withDice(stage, { count: 2 }, (d) => {
    dice = d;
    render();
  });
}

// ======================= TREMANDS og 7-11-DOBBELT =======================
function readTremands(a, b) {
  const s = a + b;
  const out = [];
  const threes = (a === 3 ? 1 : 0) + (b === 3 ? 1 : 0);
  if (threes) out.push(`Tremanden tager ${plural(threes, 'tår', 'tåre')}.`);
  if (s === 3) out.push('Sum 3: tremanden tager en tår.');
  if (s === 7) out.push('Sum 7: naboen til venstre tager en tår.');
  if (s === 11) out.push('Sum 11: naboen til højre tager en tår.');
  if (s === 10) out.push('Sum 10: fællesskål.');
  if (a === b) out.push('To ens: giv terningerne til en anden, som slår og tager en tår.');
  return out.length ? { hit: true, text: out.join(' ') + ' Slå igen.' } : { hit: false, text: 'Ingenting. Terningerne går videre til venstre.' };
}
function read711(a, b) {
  const s = a + b;
  if (s === 7 || s === 11 || a === b)
    return { hit: true, text: `${a === b ? 'To ens' : 'Sum ' + s}: vælg en, der skal drikke koppen. Slå igen, så snart de rører den.` };
  return { hit: false, text: 'Ingenting. Terningerne går videre til venstre.' };
}
export function diceRules(root, ctx) {
  const read = ctx.game && ctx.game.rules === 'syvelleve' ? read711 : readTremands;
  const stage = stageBox();
  const out = h('div', { class: 'bigline' });
  const msg = h('p', { class: 'tool-text tool-text-big', role: 'status' }, 'Slå to terninger. Telefonen fortæller, hvad slaget betyder.');
  const actions = h('div', { class: 'tool-actions' });
  root.append(h('div', { class: 'tool' }, stage, out, msg, actions));
  return withDice(stage, { count: 2 }, (dice) => {
    const b = btn('Slå terningerne', async () => {
      b.disabled = true;
      const [x, y] = (sfxDice(dice), await dice.roll());
      const r = read(x, y);
      clear(out).append(h('span', {}, 'Sum'), h('strong', {}, String(x + y)));
      msg.textContent = r.text;
      msg.classList.toggle('is-hit', r.hit);
      pop(msg);
      if (r.hit) buzz([40, 30, 80]);
      b.disabled = false;
    });
    actions.append(b);
  });
}

// ======================= FRIE TERNINGER =======================
export function freeDice(root) {
  const stage = stageBox();
  const out = h('div', { class: 'bigline' });
  const actions = h('div', { class: 'tool-actions' });
  root.append(h('div', { class: 'tool' }, stage, out, actions));
  let n = 2;
  return withDice(stage, { count: n }, (dice) => {
    const total = h('strong', {});
    out.append(h('span', {}, 'Sum'), total);
    const show = () => countUp(total, sum(dice.values), 300);
    dice.onTap = (i) => {
      dice.setState(i, dice.state(i) === 'held' ? 'free' : 'held');
      buzz(12);
    };
    const b = btn('Slå terningerne', async () => {
      b.disabled = true;
      (sfxDice(dice), await dice.roll());
      show();
      b.disabled = false;
    });
    actions.append(
      b,
      segmented([1, 2, 3, 4, 5, 6].map((k) => [k, String(k)]), n, (v) => {
        n = v;
        dice.setCount(v);
        show();
      }, 'Antal terninger'),
      h('p', { class: 'hint' }, 'Tryk på en terning for at holde den.'),
    );
    show();
  });
}

// ======================= SNYD =======================
export function snyd(root) {
  return playersGate(root, 2, (names) => {
    const el = h('div', { class: 'tool' });
    root.append(el);
    let left = names.map(() => 4);
    let hands = null;
    let bidN = 1;
    let bidF = 2;
    let revealed = false;
    let onlyLoser = false;
    let fresh = true;

    const inGame = () => left.filter((n) => n > 0).length;
    const deal = () => {
      hands = left.map((n) => Array.from({ length: n }, rollDie));
      revealed = false;
      bidN = 1;
      bidF = 2;
      fresh = false;
      buzz([30, 40, 60]);
      render();
    };
    const stepper = (label, get, set, min, max, fmt) => {
      const v = h('strong', { class: 'step-v' }, fmt(get()));
      const mk = (d, txt) =>
        h('button', { class: 'step-b', type: 'button', 'aria-label': `${label} ${d > 0 ? 'op' : 'ned'}`, onclick: () => {
          set(Math.max(min, Math.min(max, get() + d)));
          v.textContent = fmt(get());
        } }, txt);
      return h('div', { class: 'step' }, h('span', { class: 'step-l' }, label), mk(-1, '−'), v, mk(1, '+'));
    };

    const render = () => {
      clear(el);
      const totalDice = sum(left);
      if (inGame() <= 1) {
        const loser = names[left.findIndex((n) => n > 0)];
        el.append(h('h3', { class: 'tool-title' }, onlyLoser ? `${loser} vinder` : `${loser} har tabt`), h('p', { class: 'tool-text' }, onlyLoser ? 'Sidste spiller med terninger.' : 'Alle andre er sluppet af med deres terninger.'), btn('Nyt spil', () => {
          left = names.map(() => 4);
          hands = null;
          fresh = true;
          render();
        }));
        if (onlyLoser) confetti();
        return;
      }
      if (!hands) {
        el.append(
          h('h3', { class: 'tool-title' }, 'Ny runde'),
          h('p', { class: 'tool-text' }, `Der er ${totalDice} terninger på bordet.`),
          fresh ? segmented([[false, 'Dansk: alle andre lægger en fra'], [true, 'Kun taberen mister en']], onlyLoser, (v) => (onlyLoser = v), 'Regel') : null,
          btn('Slå for alle', deal),
        );
      } else if (!revealed) {
        el.append(h('h3', { class: 'tool-title' }, 'Kig på dine egne'), h('p', { class: 'tool-text' }, 'Send telefonen rundt. Hold din knap nede, og skærm med hånden.'));
        names.forEach((n, i) => {
          if (!left[i]) return;
          const view = h('div', { class: 'hand hand-hidden', 'aria-live': 'off' });
          const hb = holdButton(`${n}: hold for at se`, () => {
            clear(view);
            hands[i].forEach((v) => view.append(die2d(v)));
            view.classList.remove('hand-hidden');
          }, () => {
            clear(view);
            view.classList.add('hand-hidden');
          });
          el.append(h('div', { class: 'handrow' }, hb, view));
        });
        el.append(
          h('h3', { class: 'tool-sub' }, 'Seneste bud'),
          h('div', { class: 'steps' }, stepper('Antal', () => bidN, (v) => (bidN = v), 1, totalDice + 4, String), stepper('Øjne', () => bidF, (v) => (bidF = v), 2, 6, (v) => `${v}'ere`)),
          btn('Løft: vis alle terninger', () => {
            revealed = true;
            buzz([60, 40, 120]);
            render();
          }),
        );
      } else {
        const all = hands.flat();
        const n = all.filter((v) => v === bidF || v === 1).length;
        const held = n >= bidN;
        el.append(
          h('h3', { class: 'tool-title' }, held ? 'Buddet holdt' : 'Det var snyd'),
          h('p', { class: 'tool-text' }, `Buddet var ${bidN} × ${bidF}'ere. Der ligger ${n}, når 1'erne tæller med. ${held ? 'Den der løftede, taber.' : 'Den der bød, taber.'}`),
        );
        names.forEach((nm, i) => {
          if (!left[i]) return;
          const view = h('div', { class: 'hand' });
          hands[i].forEach((v) => view.append(die2d(v, v === bidF || v === 1 ? 'is-hit' : '')));
          el.append(h('div', { class: 'handrow handrow-open' }, h('span', { class: 'hand-name' }, nm), view));
        });
        el.append(h('h3', { class: 'tool-sub' }, 'Hvem tabte runden?'));
        const row = h('div', { class: 'chips' });
        names.forEach((nm, i) => {
          if (!left[i]) return;
          row.append(
            h('button', { class: 'chip', type: 'button', onclick: () => {
              left = left.map((k, j) => (k > 0 && (onlyLoser ? j === i : j !== i) ? k - 1 : k));
              hands = null;
              render();
            } }, nm),
          );
        });
        el.append(row);
      }
      const tally = h('div', { class: 'board' });
      names.forEach((nm, i) => tally.append(h('div', { class: 'board-row' + (left[i] ? '' : ' is-out') }, h('span', { class: 'board-n' }, nm), h('span', { class: 'board-v' }, left[i] ? plural(left[i], 'terning', 'terninger') : onlyLoser ? 'Ude' : 'Fri'))));
      el.append(tally);
    };
    render();
  });
}
