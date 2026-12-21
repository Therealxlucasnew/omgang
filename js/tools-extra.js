// Ram tiden (lydleg med bip) og Imposter.
import { h, clear, shuffle, rnd, pick, playersGate, holdButton, segmented, timerRing, countdown321, confetti, scoreFly, pop, buzz, beep, wakeAudio, store, plural } from './ui.js?v=mxxn0rtq';
import { IMPOSTER_PACKS } from './data.js?v=mxxn0rtq';

const btn = (label, onclick, cls = 'btn btn-accent btn-block') => h('button', { class: cls, type: 'button', onclick }, label);
const secs = (ms) => (ms / 1000).toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Point tælles automatisk, men kan rettes op og ned, hvis noget gik galt.
function fixPoints(names, arr, onChange) {
  const rows = h('div', { class: 'score' });
  names.forEach((nm, i) => {
    const v = h('strong', { class: 'score-v' }, String(arr[i]));
    const step = (d) => () => {
      const before = arr[i];
      arr[i] = Math.max(0, arr[i] + d);
      v.textContent = String(arr[i]);
      scoreFly(v, arr[i] - before);
      buzz(10);
      onChange();
    };
    rows.append(h('div', { class: 'score-row' }, h('span', { class: 'score-n' }, nm), h('button', { class: 'step-b', type: 'button', 'aria-label': `Et point fra ${nm}`, onclick: step(-1) }, '−'), v, h('button', { class: 'step-b step-plus', type: 'button', 'aria-label': `Et point til ${nm}`, onclick: step(1) }, '+')));
  });
  return h('details', { class: 'fixpts' }, h('summary', {}, 'Ret point'), rows);
}

// ---------- Ram tiden ----------
// Én laver en tid med to bip. De andre lytter og prøver at ramme samme længde. Tættest på vinder.
export function ramTiden(root) {
  return playersGate(root, 2, (names) => {
    const wins = names.map(() => 0);
    let leader = rnd(names.length);
    let target = 0;
    let order = [];
    let at = 0;
    let tries = [];
    let t0 = 0;
    let running = false;
    let lockUntil = 0;
    let tick = 0;
    let alive = true;

    const el = h('div', { class: 'tool' });
    root.append(el);

    // Den store knap: første tryk starter med et lyst bip, andet tryk stopper med et dybt.
    const tapper = (onDone) => {
      const label = h('span', { class: 'tap-label' }, 'Start');
      const dots = h('span', { class: 'tap-dots', 'aria-hidden': 'true' });
      const b = h('button', { class: 'tap-big', type: 'button' }, label, dots);
      let done = false;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const now = e.timeStamp || performance.now();
        if (done || now < lockUntil) return;
        if (!running) {
          running = true;
          t0 = now;
          lockUntil = now + 350;
          beep(1040, 130, 'sine', true);
          buzz(20);
          b.classList.add('is-running');
          label.textContent = 'Stop';
        } else {
          running = false;
          done = true;
          const ms = now - t0;
          beep(520, 200, 'sine', true);
          buzz(40);
          b.classList.remove('is-running');
          b.disabled = true;
          onDone(ms);
        }
      });
      // Tastatur: mellemrum og Enter virker som et tryk.
      b.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (!e.repeat) b.dispatchEvent(new PointerEvent('pointerdown'));
        }
      });
      return b;
    };

    const scoreRow = () =>
      h('div', { class: 'chips-static' }, names.map((n, i) => h('span', { class: 'life' + (i === leader ? ' is-cur' : '') }, h('span', {}, n), h('b', { class: 'life-n' }, String(wins[i])))));

    const setPhase = () => {
      wakeAudio();
      running = false;
      clear(el).append(
        scoreRow(),
        h('div', { class: 'turnbar', role: 'status' }, h('span', { class: 'turnbar-label' }, 'Laver tiden'), h('strong', { class: 'turnbar-name' }, names[leader])),
        h('p', { class: 'tool-text tool-text-big' }, 'Alle andre lytter. Tryk for at starte, og tryk igen for at stoppe. Tiden vises ikke.'),
        tapper((ms) => {
          if (ms < 1000) {
            setPhase();
            el.querySelector('.tool-text-big').textContent = 'Det var under et sekund. Prøv igen med en længere tid.';
            return;
          }
          target = ms;
          // Start efter den, der lavede tiden, og gå bordet rundt.
          order = names.slice(1).map((_, k) => (leader + k + 1) % names.length);
          at = 0;
          tries = [];
          handPhase();
        }),
        h('p', { class: 'hint' }, 'Skru op for lyden, og slå lydløs fra. Bippene er hele legen.'),
      );
    };

    const handPhase = () => {
      const who = names[order[at]];
      clear(el).append(
        scoreRow(),
        h('p', { class: 'win' }, at === 0 ? 'Tiden er sat' : 'Gemt'),
        h('p', { class: 'tool-text tool-text-big', role: 'status' }, `Giv telefonen til ${who}.`),
        btn(`${who} er klar`, tryPhase),
        at === 0 ? btn('Lav tiden om', setPhase, 'btn btn-ghost btn-block') : null,
      );
    };

    const tryPhase = () => {
      wakeAudio();
      running = false;
      const who = names[order[at]];
      clear(el).append(
        scoreRow(),
        h('div', { class: 'turnbar', role: 'status' }, h('span', { class: 'turnbar-label' }, `Forsøg ${at + 1} af ${order.length}`), h('strong', { class: 'turnbar-name' }, who)),
        h('p', { class: 'tool-text tool-text-big' }, 'Ram den samme tid. Tryk for at starte, og tryk igen, når du tror, tiden er gået.'),
        tapper((ms) => {
          tries.push({ i: order[at], ms });
          at++;
          setTimeout(() => alive && (at < order.length ? handPhase() : resultPhase()), 450);
        }),
      );
    };

    const resultPhase = () => {
      const ranked = tries.map((t) => ({ ...t, diff: t.ms - target })).sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff));
      const best = ranked[0];
      // To spillere: den ene gætter alene, så der skal rammes inden for et halvt sekund.
      const solo = ranked.length === 1;
      const hit = Math.abs(best.diff) < 500;
      wins[solo && !hit ? leader : best.i]++;
      const big = h('strong', {}, '0,00');
      const rows = h('div', { class: 'score' });
      ranked.forEach((r, k) => {
        rows.append(
          h(
            'div',
            // Den dårligste afsløres først, og vinderen popper til sidst.
            { class: 'ram-row' + (k === 0 ? ' is-best' : ''), style: { '--i': String(ranked.length - 1 - k) } },
            h('span', { class: 'ram-n' }, `${k + 1}. ${names[r.i]}`),
            h('span', { class: 'ram-t' }, `${secs(r.ms)} sek.`),
            h('span', { class: 'ram-d' }, `${r.diff >= 0 ? '+' : '−'}${secs(Math.abs(r.diff))}`),
          ),
        );
      });
      const last = ranked[ranked.length - 1];
      clear(el).append(
        scoreRow(),
        h('div', { class: 'bigline' }, h('span', {}, 'Den rigtige tid i sekunder'), big),
        h('p', { class: 'win' }, solo ? (hit ? `${names[best.i]} ramte tiden` : `${names[leader]} vinder runden`) : `${names[best.i]} er tættest på`),
        rows,
        h('p', { class: 'tool-text' }, ranked.length > 1 ? `${names[last.i]} var længst fra og tager en tår.` : `Inden for et halvt sekund tæller som ramt. ${hit ? names[leader] : names[best.i]} tager en tår.`),
        btn('Næste runde', () => {
          leader = (leader + 1) % names.length;
          setPhase();
        }),
        fixPoints(names, wins, () => el.firstElementChild.replaceWith(scoreRow())),
      );
      // Tæl op til den rigtige tid, så afsløringen har lidt spænding.
      const start = performance.now();
      cancelAnimationFrame(tick);
      const step = (now) => {
        const t = Math.min(1, (now - start) / 900);
        big.textContent = secs(target * (1 - Math.pow(1 - t, 3)));
        if (t < 1) tick = requestAnimationFrame(step);
      };
      tick = requestAnimationFrame(step);
      beep(880, 160, 'sine', true);
      confetti();
    };

    setPhase();
    return () => {
      alive = false;
      cancelAnimationFrame(tick);
    };
  });
}

// ---------- Imposter ----------
// Alle ser det samme ord, undtagen imposteren. Én telefon går rundt, og man holder for at kigge.
export function imposter(root) {
  return playersGate(root, 3, (names) => {
    const n = names.length;
    const suggest = n >= 11 ? 3 : n >= 7 ? 2 : 1;
    const maxImp = Math.max(1, Math.min(3, Math.floor((n - 1) / 2)));
    const cfg = store.get('imp-cfg', {});
    let packs = new Set((cfg.packs || Object.keys(IMPOSTER_PACKS)).filter((k) => IMPOSTER_PACKS[k]));
    if (!packs.size) packs = new Set(Object.keys(IMPOSTER_PACKS));
    let count = Math.min(maxImp, cfg.count && cfg.n === n ? cfg.count : suggest);
    let hint = cfg.hint !== false;
    let talk = cfg.talk ?? 120;
    const points = names.map(() => 0);
    let lastImp = -1;
    let round = null;
    let ring = null;

    const el = h('div', { class: 'tool' });
    root.append(el);
    const save = () => store.set('imp-cfg', { packs: [...packs], count, n, hint, talk });
    const stopRing = () => {
      if (ring) ring.stop();
      ring = null;
    };
    const scoreRow = () => h('div', { class: 'chips-static' }, names.map((nm, i) => h('span', { class: 'life' }, h('span', {}, nm), h('b', { class: 'life-n' }, String(points[i])))));

    // ----- Indstillinger -----
    const setup = () => {
      stopRing();
      const chips = h('div', { class: 'imp-packs', role: 'group', 'aria-label': 'Kategorier' });
      const start = btn('Del ordene ud', deal);
      const drawChips = () => {
        clear(chips);
        Object.entries(IMPOSTER_PACKS).forEach(([key, p]) => {
          const on = packs.has(key);
          chips.append(
            h('button', { class: 'chip' + (on ? ' is-on' : ''), type: 'button', 'aria-pressed': String(on), onclick: () => {
              if (on) packs.delete(key);
              else packs.add(key);
              save();
              drawChips();
            } }, p.name),
          );
        });
        start.disabled = !packs.size;
      };
      drawChips();
      const impOpts = [];
      for (let k = 1; k <= maxImp; k++) impOpts.push([k, plural(k, 'imposter', 'impostere')]);
      clear(el).append(
        h('h3', { class: 'tool-title' }, 'Vælg kategorier'),
        chips,
        maxImp > 1 ? segmented(impOpts, count, (v) => {
          count = v;
          save();
        }, 'Antal impostere') : null,
        segmented([[true, 'Med hint'], [false, 'Uden hint']], hint, (v) => {
          hint = v;
          save();
        }, 'Hint'),
        segmented([[0, 'Ingen timer'], [120, '2 minutter'], [180, '3 minutter']], talk, (v) => {
          talk = v;
          save();
        }, 'Snak'),
        h('p', { class: 'hint' }, `${plural(n, 'spiller', 'spillere')}. Telefonen går rundt, og hver spiller holder knappen nede for at se sit ord.`),
        start,
      );
    };

    // ----- Ny runde -----
    const deal = () => {
      const all = [...packs].flatMap((key) => IMPOSTER_PACKS[key].words.map((w) => ({ key, word: w[0], hint: w[1] })));
      let used = store.get('imp-used', []);
      let pool = all.filter((w) => !used.includes(w.word));
      if (!pool.length) {
        used = [];
        pool = all;
      }
      const w = pick(pool);
      store.set('imp-used', [...used, w.word].slice(-400));
      // Samme spiller er ikke imposter to runder i træk, når der kun er én.
      let order = shuffle(names.map((_, i) => i));
      // Kun i større grupper: i små grupper ville reglen selv afsløre, hvem det ikke er.
      if (count === 1 && n >= 6 && order[0] === lastImp) order.push(order.shift());
      const imps = order.slice(0, count);
      lastImp = count === 1 ? imps[0] : -1;
      round = { ...w, cat: IMPOSTER_PACKS[w.key].name, imps, starter: rnd(n), at: 0, ties: 0 };
      pass();
    };

    // ----- Telefonen går rundt -----
    const pass = () => {
      const i = round.at;
      const isImp = round.imps.includes(i);
      const lead = h('p', { class: 'imp-lead' }, 'Skjult');
      const word = h('p', { class: 'imp-word' }, 'Hold knappen nede');
      const card = h('div', { class: 'imp-card is-hidden' }, lead, word);
      let seenAt = 0;
      let seen = false;
      let open = false;
      const shownAt = performance.now();
      const next = btn(i === n - 1 ? 'Alle har set deres ord' : 'Skjul og giv videre', () => {
        round.at++;
        if (round.at >= n) play();
        else pass();
      });
      next.disabled = true;
      const hold = holdButton('Hold for at se dit ord', () => {
        // Et dobbelttryk fra forrige skærm må ikke vise ordet.
        if (performance.now() - shownAt < 500) return;
        open = true;
        seenAt = performance.now();
        card.classList.remove('is-hidden');
        // Samme korte indgang for alle, så den ikke afslører, hvem der er imposter.
        word.classList.add('word-in');
        lead.textContent = isImp ? (hint ? 'Du er imposter. Dit hint' : 'Du er imposter') : 'Dit ord';
        word.textContent = isImp ? (hint ? round.hint : 'Bluf') : round.word;
      }, () => {
        if (!open) return;
        open = false;
        card.classList.add('is-hidden');
        word.classList.remove('word-in');
        lead.textContent = 'Skjult';
        word.textContent = 'Hold knappen nede';
        if (performance.now() - seenAt > 350) seen = true;
        // Samme ventetid for alle, så en hurtig eller langsom spiller ikke afslører noget.
        if (seen) setTimeout(() => (next.disabled = false), 400);
      }, 'btn btn-accent btn-block');
      clear(el).append(
        h('div', { class: 'turnbar', role: 'status' }, h('span', { class: 'turnbar-label' }, `Spiller ${i + 1} af ${n}`), h('strong', { class: 'turnbar-name' }, names[i])),
        h('p', { class: 'tool-text tool-text-big' }, `Kun ${names[i]} må se skærmen.`),
        card,
        hold,
        next,
        h('p', { class: 'hint' }, `Kategori: ${round.cat}.`),
      );
    };

    // ----- Ord, snak og afstemning -----
    const play = (msg) => {
      stopRing();
      const laps = n >= 8 ? 1 : 2;
      const voteHost = h('div', { class: 'tool-actions' });
      const kids = [
        scoreRow(),
        h('div', { class: 'bigline' }, h('span', {}, 'Kategori'), h('strong', {}, round.cat)),
        h('p', { class: 'tool-text tool-text-big', role: 'status' }, msg || `${names[round.starter]} starter. Sig ét ord hver, der passer til det hemmelige ord. ${laps === 2 ? 'To omgange' : 'Én omgang'}, og så snakker I.`),
      ];
      if (talk) {
        ring = timerRing(talk);
        const r = ring;
        kids.push(h('div', { class: 'ring-row' }, ring.el), h('button', { class: 'btn btn-ghost btn-block', type: 'button', onclick: (e) => {
          e.currentTarget.disabled = true;
          r.start(talk);
        } }, `Start ${talk / 60} minutters snak`));
      }
      const showVote = () => {
        clear(voteHost).append(
          h('p', { class: 'tool-text' }, 'Hvem fik flest stemmer? Tryk på navnet, og tryk igen for at afsløre.'),
          h('div', { class: 'imp-packs' }, names.map((nm, i) => h('button', { class: 'chip', type: 'button', 'aria-pressed': 'false', onclick: (e) => {
            // Første tryk vælger, andet tryk på samme navn afslører. Så kan et fejltryk rettes.
            const b = e.currentTarget;
            if (b.classList.contains('is-on')) return verdict(i);
            voteHost.querySelectorAll('.chip').forEach((c) => {
              c.classList.remove('is-on');
              c.setAttribute('aria-pressed', 'false');
              c.textContent = c.dataset.n;
            });
            b.classList.add('is-on');
            b.setAttribute('aria-pressed', 'true');
            b.textContent = `Afslør ${nm}`;
          }, 'data-n': nm }, nm))),
          btn(round.ties ? 'Stemmelighed igen' : 'Stemmelighed', () => {
            if (round.ties) return reveal(null, 'tie');
            round.ties++;
            play('Stemmelighed. Tag én omgang ord mere, og stem igen.');
          }, 'btn btn-ghost btn-block'),
        );
        voteHost.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
      voteHost.append(btn('Stem: tæl ned fra tre', () => {
        countdown321('Peg');
        setTimeout(showVote, 3400);
      }));
      kids.push(voteHost);
      clear(el).append(kids);
    };

    // ----- Dommen -----
    const impNames = () => {
      const a = round.imps.map((i) => names[i]);
      return a.length > 1 ? `${a.slice(0, -1).join(', ')} og ${a[a.length - 1]}` : a[0];
    };
    const impWord = () => (round.imps.length > 1 ? 'Imposterne' : 'Imposteren');
    const verdict = (i) => {
      stopRing();
      if (!round.imps.includes(i)) return reveal(i, 'miss');
      const guessHost = h('div', { class: 'tool-actions' });
      guessHost.append(
        btn('Vis ordet', () => {
          clear(guessHost).append(
            h('div', { class: 'imp-card' }, h('p', { class: 'imp-lead' }, 'Ordet var'), h('p', { class: 'imp-word' }, round.word)),
            h('p', { class: 'tool-text' }, `Gættede ${names[i]} rigtigt?`),
            h('div', { class: 'duo' }, btn('Ja', () => reveal(i, 'steal')), btn('Nej', () => reveal(i, 'caught'), 'btn btn-ghost btn-block')),
          );
        }),
      );
      clear(el).append(
        h('p', { class: 'win' }, `${names[i]} er imposter`),
        h('p', { class: 'tool-text tool-text-big', role: 'status' }, `Fanget. ${names[i]} får ét gæt på det hemmelige ord. Sig det højt, før ordet vises.`),
        guessHost,
      );
      buzz([40, 40, 120]);
      beep(520, 220);
    };

    const reveal = (voted, how) => {
      stopRing();
      const groupWins = how === 'caught';
      names.forEach((_, i) => {
        const imp = round.imps.includes(i);
        if (groupWins && !imp) points[i] += 1;
        if (!groupWins && imp) points[i] += how === 'steal' && i !== voted ? 1 : 2;
      });
      const title = groupWins ? 'Gruppen vinder' : how === 'steal' ? `${names[voted]} gættede ordet` : round.imps.length > 1 ? 'Imposterne slap væk' : 'Imposteren slap væk';
      const text =
        how === 'caught' ? `${impNames()} tager en tår.`
        : how === 'steal' ? (round.imps.length > 1 ? `${names[voted]} stjæler sejren. Alle, der ikke er impostere, tager to tåre.` : 'Imposteren stjæler sejren. Alle andre tager to tåre.')
        : how === 'miss' ? `${names[voted]} var uskyldig. ${impWord()} var ${impNames()}. Alle andre tager en tår.`
        : `Ingen blev stemt ud. ${impWord()} var ${impNames()}. Alle andre tager en tår.`;
      clear(el).append(
        scoreRow(),
        h('p', { class: 'win' }, title),
        how === 'caught' || how === 'steal' ? null : h('div', { class: 'imp-card' }, h('p', { class: 'imp-lead' }, 'Ordet var'), h('p', { class: 'imp-word' }, round.word)),
        round.imps.length > 1 && (how === 'caught' || how === 'steal') ? h('p', { class: 'tool-text' }, `Imposterne var ${impNames()}.`) : null,
        h('p', { class: 'tool-text tool-text-big', role: 'status' }, text),
        btn('Ny runde', deal),
        btn('Skift kategorier', setup, 'btn btn-ghost btn-block'),
        fixPoints(names, points, () => el.firstElementChild.replaceWith(scoreRow())),
      );
      if (groupWins) confetti();
      pop(el.querySelector('.win'));
      beep(groupWins ? 880 : 300, 260, groupWins ? 'sine' : 'square');
    };

    setup();
    return stopRing;
  });
}
