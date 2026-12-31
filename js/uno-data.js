/**
 * UNO: the deck and the rules, without anything about screens or the network.
 *
 * Two objects describe a game:
 *   st    what everybody may know. The host sends it to all phones.
 *   priv  what only the host knows: the draw pile and the hands.
 * Every function that changes the game takes both, checks that the move is allowed, and returns true if it was.
 *
 * A card is a number: 0-107 Classic (108-215 its second deck), 216-383 No Mercy (384-551 its second deck);
 * card() tells what is on it. Which deck and rules a game uses is st.pack, one of PACKS.
 * A hand can be null: a new host does not know it yet (see recover). Its cards are then still somewhere in priv.draw.
 */
(function (global) {
  'use strict';

  const COLORS = ['red', 'yellow', 'green', 'blue'];
  const HAND = 7;
  const TWO_DECKS_FROM = 8;     // players
  const GRACE_MS = 1500;        // you can still call "UNO" this long after your card was played, before anyone can catch you
  const CATCH_MS = 8000;        // ... and you can be caught at least this long, however quick the next player is
  const RELAXED_MS = 120000;    // "no clock" still ends a turn after this
  const IDLE_MS = 8000;         // turn length for someone who let two turns in a row run out
  const AWAY_MS = 5000;         // turn length for someone whose phone is gone
  const WILD = 4;               // the "color" of a card without one
  const DRAWS = { d2: 2, d4: 4, w4: 4, rd4: 4, d6: 6, d10: 10 };     // cards that make somebody draw, and how many

  function classicCard(n) {     // 108 cards
    if (n >= 104) return { c: WILD, v: 'w4' };
    if (n >= 100) return { c: WILD, v: 'wild' };
    const k = n % 25;
    return { c: Math.floor(n / 25), v: k === 0 ? '0' : k < 19 ? String((k - 1) % 9 + 1) : k < 21 ? 'skip' : k < 23 ? 'rev' : 'd2' };
  }
  function mercyCard(n) {       // 168 cards: 36 of each color, then 24 wilds
    if (n >= 144) return { c: WILD, v: n < 152 ? 'rd4' : n < 156 ? 'd6' : n < 160 ? 'd10' : 'roulette' };
    const k = n % 36;
    return { c: Math.floor(n / 36), v: k < 20 ? String(k % 10) : k < 23 ? 'skip' : k < 26 ? 'rev' : k < 29 ? 'd2' : k < 31 ? 'd4' : k < 34 ? 'discard' : 'skipall' };
  }

  /* The packs: a deck and the rules that go with it. What a pack does not mention is as in Classic.
     A new pack is one more entry here, its cards numbered after the last one's. */
  const PACKS = {
    classic: {
      name: 'Classic',
      note: 'The game as you know it, with 108 cards.',
      first: 0, size: 108, card: classicCard,
      twoDecksFrom: TWO_DECKS_FROM,
      goals: [0, 200, 500],
      stacksOn: (st, v) => v === 'd2',     // what goes on a stack of Draw Twos
      lastDraws: true                      // a draw card played as the last card is still drawn
    },
    mercy: {
      name: 'No Mercy',
      note: '168 rougher cards: draw cards up to +10 that stack, 7 swaps hands, 0 passes them round, and 25 cards knocks you out. Stacking and drawing until you can play are always on.',
      first: 216, size: 168, card: mercyCard,
      twoDecksFrom: 7,
      goals: [0, 200, 500, 1000],
      stacksOn: (st, v) => (DRAWS[v] || 0) >= st.need,
      stack: true, keepDraw: true,         // house rules that are part of this pack, whatever the switches say
      stackDraws: true,                    // every draw card asks: add one, or take the lot. No challenges
      playDrawn: true,                     // draw until a card fits, and that card has to be played
      numberFirst: true,                   // the first card turned up is a number
      handMoves: true,                     // 7 swaps two hands, 0 passes them all on
      mercy: 25,                           // this many cards and you are out of the round
      outPoints: 250,                      // ... which is worth this much to the winner
      lastDraws: false,                    // the last card wins at once, whatever it is
      tapGuard: 400,                       // ms: a double tap must not answer the next question
      how: [
        '168 cards. On your turn, put down a card with the same color, number or symbol. If you can’t, or don’t want to, you draw until one fits, and you have to play it.',
        'Each color has two of every number, 3 Skip, 3 Reverse, 3 Draw Two, 2 Draw Four, 3 Discard All and 2 Skip Everyone. The wilds: 8 Reverse Draw Four, 4 Draw Six, 4 Draw Ten and 8 Color Roulette.',
        'Skip and Reverse work as usual. Skip Everyone: you go again. Discard All: every card of that color in your hand goes with it.',
        'Draw Two, Draw Four, Wild Draw Six, Wild Draw Ten: the next player draws and misses a turn, unless they add a draw card of the same value or higher. Colors don’t matter for that, and the total moves on. No challenges.',
        'Wild Reverse Draw Four: play turns round, then the next player is hit. It counts as 4. With two players it comes back at you, and you can add to it.',
        '7: you must swap hands with a player you choose. 0: everyone passes their hand on, the way play goes.',
        'Color Roulette: the next player picks a color and turns cards until that color comes (wilds don’t count), keeps them all and misses a turn. That color is now in play.',
        'No mercy: with 25 cards or more you’re out of the round at once, and whatever you still had to draw is dropped. Your cards are laid aside until the pile runs out. You watch, and are dealt in again next round. If everyone else is out, you win the round.',
        'Tap “UNO!” before you play down to one card, or right after. If you forget, anyone can catch you, and you draw two. A single card handed to you by a 7 or a 0 needs no call.',
        'Your last card wins at once, whatever it is: no swap, and nobody draws.',
        'Out of time: you draw (or take the stack), and a card that fits is played for you, with a color or player picked by chance.',
        'The first card turned up is always a number. With 7 or more players there are two decks.',
        'The winner scores what the others are still holding (numbers as printed, colored action cards 20, wilds 50) and 250 for each player knocked out.'
      ]
    }
  };
  const MAX_ID = Object.values(PACKS).reduce((n, p) => Math.max(n, p.first + 2 * p.size), 0);
  function pack(st) { return PACKS[st && st.pack] || PACKS.classic; }
  // A house rule: fixed by the pack, or whatever the switch in the lobby says
  function rule(st, name) { const p = pack(st); return name in p ? p[name] : st[name]; }

  function card(id) {
    const p = id < PACKS.mercy.first ? PACKS.classic : PACKS.mercy;
    const x = p.card((id - p.first) % p.size);
    return { id, c: x.c, v: x.v };
  }
  function points(id) {
    const x = card(id);
    return x.c === WILD ? 50 : x.v.length > 1 ? 20 : Number(x.v);
  }
  function isCard(id, decks, st) { const p = pack(st); return Number.isInteger(id) && id >= p.first && id < p.first + p.size * decks; }

  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const ORDER = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'skipall', 'rev', 'd2', 'd4', 'discard', 'wild', 'w4', 'rd4', 'd6', 'd10', 'roulette'];
  function sortHand(ids) {
    return ids.slice().sort((a, b) => {
      const x = card(a), y = card(b);
      return x.c - y.c || ORDER.indexOf(x.v) - ORDER.indexOf(y.v) || a - b;
    });
  }

  function top(st) { return st.discard[st.discard.length - 1]; }
  function matches(st, id) {
    const x = card(id);
    return x.c === WILD || x.c === st.color || x.v === card(top(st)).v;
  }
  // May the player whose turn it is put this card down now? drawn: the card they have just taken from the pile
  function canPlay(st, id, drawn) {
    const v = card(id).v;
    if (st.phase === 'turn') return matches(st, id);
    if (st.phase === 'drew') return id === drawn && matches(st, id);
    if (st.phase === 'stack') return pack(st).stacksOn(st, v);
    if (st.phase === 'challenge') return !!st.stack && v === 'w4';
    return false;
  }
  function next(st, id) {
    const n = st.seats.length;
    return st.seats[(st.seats.indexOf(id) + st.dir + n) % n];
  }
  // What a player has to choose to put this card down, holding n cards: 'color', 'player' or nothing
  function asks(st, cardId, n) {
    const x = card(cardId), p = pack(st);
    if (x.v === 'roulette' || (!p.lastDraws && n === 1)) return null;      // the next one picks; the last card just wins
    if (x.c === WILD) return 'color';
    return p.handMoves && x.v === '7' ? 'player' : null;
  }
  // How many cards are left after putting this one down (Discard All takes its color with it)
  function leaves(hand, cardId) {
    const x = card(cardId);
    return hand.length - 1 - (x.v === 'discard' ? hand.filter(c => c !== cardId && card(c).c === x.c).length : 0);
  }

  function log(st, ev) {
    ev.i = ++st.evN;
    st.log.push(ev);
    if (st.log.length > 4) st.log.shift();
    return ev;
  }

  /* ---------- The draw pile ---------- */
  function unknownCards(st, priv) {
    return st.seats.reduce((n, id) => n + (priv.hands[id] ? 0 : st.counts[id]), 0);
  }
  function left(st, priv) { return priv.draw.length - unknownCards(st, priv); }

  // Has this player got so many cards that they are out? (No Mercy)
  function full(st, id) { const most = pack(st).mercy; return !!most && st.counts[id] >= most; }

  // Deals n cards from the pile, or as many as there are. Returns the cards (null for a hand we do not know)
  function give(st, priv, id, n) {
    const got = [];
    for (let i = 0; i < n; i++) {
      if (full(st, id)) break;                       // what was still to be drawn is dropped
      if (left(st, priv) < 1) {
        // Pile empty: everything under the top card, and the cards laid aside, are shuffled and become the new pile
        const under = st.discard.splice(0, Math.max(0, st.discard.length - 1));
        priv.draw = shuffled(priv.draw.concat(under, st.aside ? st.aside.splice(0) : []));
        if (left(st, priv) < 1) break;
      }
      st.counts[id]++;
      if (priv.hands[id]) {
        const c = priv.draw.pop();
        priv.hands[id].push(c);
        got.push(c);
      } else got.push(null);
    }
    if (got.length) {
      st.hv[id]++;
      delete st.called[id];
      if (st.vuln && st.vuln.id === id) closeCatch(st, priv);
    }
    st.pile = left(st, priv);
    return got;
  }

  // Out of the round for holding too many: the cards are laid open aside. Call after giving cards
  function mercy(st, priv, id) {
    if (st.status !== 'play' || !full(st, id)) return false;
    if (priv.hands[id]) st.aside.push(...priv.hands[id]);      // an unknown hand is in the pile already
    delete priv.hands[id];
    st.seats = st.seats.filter(x => x !== id);
    delete st.counts[id]; delete st.hv[id]; delete st.called[id]; delete st.idle[id];
    st.out.push(id);
    st.passes = 0;
    st.pile = left(st, priv);
    if (st.vuln && st.vuln.id === id) closeCatch(st, priv);
    if (priv.catchBy === id) priv.catchBy = null;
    log(st, { k: 'mercy', a: id });
    if (st.seats.length === 1) endRound(st, priv, st.seats[0]);
    return true;
  }

  // Hands change owner (7 and 0). moves: [[from, to], ...], every "from" also being somebody's "to".
  // A hand we do not know (a phone that is gone) is made up from the pile first, so that real cards move.
  // st.moved says from which version on a hand is its new owner's: older copies on a phone are worthless
  function moveHands(st, priv, moves) {
    moves.forEach(([from]) => { if (!priv.hands[from]) report(st, priv, from, []); });
    const was = moves.map(([from, to]) => ({ to, hand: priv.hands[from], n: st.counts[from] }));
    st.moved = st.moved || {};
    was.forEach(({ to, hand, n }) => {
      priv.hands[to] = hand;
      st.counts[to] = n;
      st.moved[to] = ++st.hv[to];
      delete st.called[to];
      if (st.vuln && st.vuln.id === to) closeCatch(st, priv);
      if (priv.catchBy === to) priv.catchBy = null;
    });
  }

  /* ---------- Turns ---------- */
  function turnMs(st, id) {
    const ms = st.turnSecs ? st.turnSecs * 1000 : RELAXED_MS;
    return (st.idle[id] || 0) >= 2 ? Math.min(ms, IDLE_MS) : ms;
  }
  function setTurn(st, id, phase, now) {
    if (st.counts[st.turn] !== 1 && st.turn !== id) delete st.called[st.turn];
    st.turn = id;
    st.phase = phase;
    st.turnAt = now;
    st.turnEnds = now + turnMs(st, id);
    st.seq++;
    if (phase !== 'challenge' && phase !== 'stack') { st.pend = 0; st.need = 0; st.w4by = null; st.canCh = false; }
  }
  // Somebody has made a move: the time to catch the player before them is running out
  function acted(st, priv, id, now) {
    if (!st.vuln) return;
    st.vuln.acted = true;
    if (now >= st.vuln.at + CATCH_MS) closeCatch(st, priv);
  }
  function closeCatch(st, priv) { st.vuln = null; priv.catchBy = null; }

  function newRound(st, ids, dealer, now) {
    const seats = ids.slice();
    st.key = (st.gameId || 'g') + ':' + (st.round || 0) + ':' + now;
    st.status = 'play';
    st.seats = seats;
    const p = pack(st);
    st.decks = seats.length >= p.twoDecksFrom ? 2 : 1;
    st.dealer = seats.includes(dealer) ? dealer : seats[0];
    st.dir = 1; st.pend = 0; st.w4by = null; st.canCh = false; st.prevColor = null;
    st.counts = {}; st.hv = {}; st.called = {}; st.idle = {}; st.vuln = null;
    st.passes = 0; st.left = null; st.winner = null; st.gained = 0; st.stuck = false; st.nextAt = 0;
    st.log = []; st.discard = [];
    st.need = 0; st.aside = []; st.out = []; st.moved = {}; st.order = seats.slice();
    const all = [];
    for (let i = 0; i < p.size * st.decks; i++) all.push(p.first + i);
    const priv = { key: st.key, draw: shuffled(all), hands: {}, drawn: null, catchBy: null };
    seats.forEach(id => { priv.hands[id] = priv.draw.splice(-HAND); st.counts[id] = HAND; st.hv[id] = 1; });
    // A Wild Draw Four can't be the first card: back into the pile, take another
    while (card(priv.draw[priv.draw.length - 1]).v === 'w4') priv.draw = shuffled(priv.draw);
    openRound(st, priv, priv.draw.pop(), now);
    return priv;
  }

  function openRound(st, priv, first, now) {
    // Where the pack says so, anything but a number goes to the bottom and the next card is turned
    while (pack(st).numberFirst && !/^\d$/.test(card(first).v)) { priv.draw.unshift(first); first = priv.draw.pop(); }
    const x = card(first);
    st.discard = [first];
    st.color = x.c === WILD ? null : x.c;
    st.pile = left(st, priv);
    const one = next(st, st.dealer);
    st.turn = one;
    const ev = log(st, { k: 'deal', card: first, a: one });
    if (x.v === 'wild') setTurn(st, one, 'color', now);
    else if (x.v === 'skip') setTurn(st, next(st, one), 'turn', now);
    else if (x.v === 'rev') { st.dir = -1; ev.a = st.dealer; setTurn(st, st.dealer, 'turn', now); }
    else if (x.v === 'd2') { st.pend = 2; drawTwo(st, priv, one, ev, now); }
    else setTurn(st, one, 'turn', now);
  }

  // Draw Two(s) in front of b: with that house rule on they are asked to add one or draw, whether or not they hold one
  // (skipping the question would tell everyone what is in their hand); with it off they take the lot
  function drawTwo(st, priv, b, ev, now) {
    if (st.stack) {
      ev.fx = 'facing'; ev.b = b; ev.n = st.pend;
      setTurn(st, b, 'stack', now);
      return;
    }
    ev.fx = 'draw'; ev.b = b; ev.n = give(st, priv, b, st.pend).length;
    setTurn(st, next(st, b), 'turn', now);
  }

  function myTurn(st, priv, id) { return st.status === 'play' && !!priv && st.turn === id && st.seats.includes(id); }

  function play(st, priv, id, cardId, color, now, target) {
    if (!myTurn(st, priv, id)) return false;
    const hand = priv.hands[id];
    if (!hand || !hand.includes(cardId) || !canPlay(st, cardId, priv.drawn)) return false;
    const x = card(cardId), p = pack(st);
    const choose = asks(st, cardId, hand.length), colorOk = [0, 1, 2, 3].includes(color);
    if (choose === 'color' && !colorOk) return false;
    if (choose === 'player' && (target === id || !st.seats.includes(target))) return false;

    const stacked = st.phase === 'challenge' || st.phase === 'stack';
    acted(st, priv, id, now);
    hand.splice(hand.indexOf(cardId), 1);
    st.counts[id]--;
    st.hv[id]++;
    // Discard All: the rest of its color goes under it
    const along = x.v === 'discard' ? hand.filter(c => card(c).c === x.c) : [];
    along.forEach(c => hand.splice(hand.indexOf(c), 1));
    st.counts[id] -= along.length;
    st.discard.push(...along, cardId);
    st.prevColor = st.color;
    st.color = x.c === WILD ? (colorOk && x.v !== 'roulette' ? color : null) : x.c;
    st.passes = 0;
    st.idle[id] = 0;
    priv.drawn = null;
    const ev = log(st, { k: 'play', a: id, card: cardId, col: st.color });
    if (x.v === 'discard') ev.n = along.length;
    const b = next(st, id);
    const moving = p.handMoves && (x.v === '7' || x.v === '0');

    if (!hand.length) {
      // Last card. A Draw Two or Draw Four is still drawn; with nothing else in the hand it was always allowed
      if (p.lastDraws && (x.v === 'd2' || x.v === 'w4')) {
        st.pend += x.v === 'd2' ? 2 : 4;
        ev.fx = 'draw'; ev.b = b; ev.n = give(st, priv, b, st.pend).length;
      }
      endRound(st, priv, id);
      return true;
    }

    // A single card that is about to change owner needs no call
    if (hand.length === 1 && !moving) {
      if (st.called[id]) log(st, { k: 'uno', a: id });
      else st.vuln = { id, at: now, acted: false };
      priv.catchBy = null;
    }

    const worth = DRAWS[x.v] || 0;
    if (worth && p.stackDraws) {
      // Wild Reverse Draw Four turns play round first; with two players that brings it back to the one who played it
      if (x.v === 'rd4') st.dir = -st.dir;
      const hit = x.v === 'rd4' && st.seats.length === 2 ? id : next(st, id);
      st.pend += worth;
      st.need = worth;
      ev.fx = 'facing'; ev.b = hit; ev.n = st.pend;
      setTurn(st, hit, 'stack', now);
    }
    else if (x.v === 'skip') { ev.fx = 'skip'; ev.b = b; setTurn(st, next(st, b), 'turn', now); }
    else if (x.v === 'skipall') { ev.fx = 'skipall'; setTurn(st, id, 'turn', now); }
    else if (x.v === 'roulette') { ev.fx = 'roulette'; ev.b = b; setTurn(st, b, 'roulette', now); }
    else if (moving && x.v === '7') {
      moveHands(st, priv, [[id, target], [target, id]]);
      ev.fx = 'swap'; ev.b = target;
      setTurn(st, b, 'turn', now);
    }
    else if (moving) {
      moveHands(st, priv, st.seats.map(s => [s, next(st, s)]));
      ev.fx = 'pass';
      setTurn(st, b, 'turn', now);
    }
    else if (x.v === 'rev') {
      st.dir = -st.dir;
      if (st.seats.length === 2) { ev.fx = 'skip'; ev.b = b; setTurn(st, id, 'turn', now); }
      else { ev.fx = 'rev'; setTurn(st, next(st, id), 'turn', now); }
    }
    else if (x.v === 'd2') { st.pend += 2; drawTwo(st, priv, b, ev, now); }
    else if (x.v === 'w4') {
      st.pend += 4;
      ev.fx = 'facing'; ev.b = b; ev.n = st.pend;
      setTurn(st, b, 'challenge', now);
      st.w4by = id;
      st.canCh = !stacked;     // one stacked on another was the only card allowed there, so nothing to challenge
    }
    else setTurn(st, b, 'turn', now);
    return true;
  }

  // Take a card, or everything you were hit with. why: undefined, 'time' or 'away' when the host does it for you
  function draw(st, priv, id, now, why) {
    if (!myTurn(st, priv, id)) return false;
    if (st.phase === 'stack' || st.phase === 'challenge') {
      acted(st, priv, id, now);
      if (!why) st.idle[id] = 0;
      const after = next(st, id);
      const n = give(st, priv, id, st.pend).length;
      log(st, { k: 'took', a: id, n, why });
      mercy(st, priv, id);
      if (st.status === 'play') setTurn(st, after, 'turn', now);
      return true;
    }
    if (st.phase !== 'turn') return false;
    acted(st, priv, id, now);
    if (!why) st.idle[id] = 0;
    const p = pack(st), after = next(st, id);
    const on = p.playDrawn || (st.keepDraw && !why);      // go on until a card fits
    let n = 0, last = null;
    do {
      const got = give(st, priv, id, 1);
      if (!got.length) { last = null; break; }
      n++; last = got[0];
    } while (on && !full(st, id) && last !== null && !matches(st, last));
    if (!n) {
      log(st, { k: 'nodraw', a: id });
      st.passes++;
      if (st.passes >= st.seats.length) { endStuck(st, priv); return true; }
      setTurn(st, next(st, id), 'turn', now);
      return true;
    }
    st.passes = 0;
    log(st, { k: 'drew', a: id, n, why });
    if (mercy(st, priv, id)) {
      if (st.status === 'play') setTurn(st, after, 'turn', now);
    } else if ((!why || p.playDrawn) && last !== null && matches(st, last)) {
      priv.drawn = last;
      setTurn(st, id, 'drew', now);
      if (why) playForThem(st, priv, id, now);
    } else setTurn(st, after, 'turn', now);
    return true;
  }

  // Time ran out and the drawn card has to be played: any color, any player
  function playForThem(st, priv, id, now) {
    const idle = st.idle[id], others = st.seats.filter(s => s !== id);
    const done = play(st, priv, id, priv.drawn, Math.floor(Math.random() * 4), now, others[Math.floor(Math.random() * others.length)]);
    st.idle[id] = idle;      // that was not them
    return done;
  }

  // Keep the card you have just drawn. Where it has to be played, only when there is nothing to play (a new host)
  function keep(st, priv, id, now, why) {
    if (!myTurn(st, priv, id) || st.phase !== 'drew') return false;
    if (pack(st).playDrawn && priv.hands[id] && priv.drawn !== null) return false;
    if (!why) st.idle[id] = 0;
    priv.drawn = null;
    log(st, { k: 'kept', a: id });
    setTurn(st, next(st, id), 'turn', now);
    return true;
  }

  function challenge(st, priv, id, now) {
    if (!myTurn(st, priv, id) || st.phase !== 'challenge' || !st.canCh || !st.w4by) return false;
    const by = st.w4by, hand = priv.hands[by];
    if (!hand) return draw(st, priv, id, now);     // their phone is gone and nobody can check: just the four cards
    acted(st, priv, id, now);
    st.idle[id] = 0;
    if (hand.some(c => card(c).c === st.prevColor)) {
      const n = give(st, priv, by, st.pend).length;
      log(st, { k: 'guilty', a: by, b: id, n, col: st.prevColor });
      setTurn(st, id, 'turn', now);
    } else {
      const n = give(st, priv, id, st.pend + 2).length;
      log(st, { k: 'innocent', a: by, b: id, n });
      setTurn(st, next(st, id), 'turn', now);
    }
    return true;
  }

  // The round opened with a Wild: the first player names the color, then plays. Or a Color Roulette waits for one
  function pickColor(st, priv, id, color, now, why) {
    if (!myTurn(st, priv, id) || (st.phase !== 'color' && st.phase !== 'roulette') || ![0, 1, 2, 3].includes(color)) return false;
    if (!why) st.idle[id] = 0;
    st.color = color;
    if (st.phase === 'roulette') { roulette(st, priv, id, color, now, why); return true; }
    log(st, { k: 'color', a: id, col: color });
    setTurn(st, id, 'turn', now);
    return true;
  }

  // Turn cards until the color comes, and keep them all. Everybody sees them
  function roulette(st, priv, id, color, now, why) {
    acted(st, priv, id, now);
    const after = next(st, id), cards = [];
    let n = 0;
    if (priv.hands[id]) {
      while (true) {
        const got = give(st, priv, id, 1);
        if (!got.length) break;
        n++; cards.push(got[0]);
        if (card(got[0]).c === color) break;
      }
    } else {
      // Their cards are not known here: count how far down that color lies, and show nothing
      const at = priv.draw.map(c => card(c).c).lastIndexOf(color);
      n = give(st, priv, id, at < 0 ? 1 : priv.draw.length - at).length;
    }
    log(st, { k: 'roulette', a: id, col: color, n, cards, why });
    mercy(st, priv, id);
    if (st.status === 'play') setTurn(st, after, 'turn', now);
  }

  /* ---------- Calling "UNO" ---------- */
  function callUno(st, priv, id) {
    if (st.status !== 'play' || !priv || !st.seats.includes(id)) return false;
    if (st.vuln && st.vuln.id === id) {
      closeCatch(st, priv);
      st.called[id] = true;
      log(st, { k: 'uno', a: id });
      return true;
    }
    const hand = priv.hands[id];
    if (st.turn === id && !st.called[id] && (st.counts[id] === 2 ||
        (hand && hand.some(c => card(c).v === 'discard' && leaves(hand, c) === 1 && canPlay(st, c, priv.drawn))))) { st.called[id] = true; return true; }
    return false;
  }
  function catchUno(st, priv, by, target, now) {
    if (st.status !== 'play' || !priv || !st.vuln || st.vuln.id !== target || by === target || !st.seats.includes(by)) return false;
    if (now < st.vuln.at + GRACE_MS) { if (!priv.catchBy) priv.catchBy = by; return false; }   // decided when their moment is over
    const n = give(st, priv, target, 2).length;      // also ends the chance to catch
    closeCatch(st, priv);
    log(st, { k: 'caught', a: target, b: by, n });
    return true;
  }

  /* ---------- Time ---------- */
  // Called a few times a second by the host. isAway(id): is that phone gone? Returns true if something happened
  function tick(st, priv, now, isAway) {
    if (st.status !== 'play' || !priv) return false;
    let did = false;
    if (st.vuln) {
      if (priv.catchBy && now >= st.vuln.at + GRACE_MS) did = catchUno(st, priv, priv.catchBy, st.vuln.id, now);
      else if (st.vuln.acted && now >= st.vuln.at + CATCH_MS) { closeCatch(st, priv); did = true; }
    }
    const id = st.turn, away = isAway(id);
    if (now < (away ? Math.min(st.turnEnds, st.turnAt + AWAY_MS) : st.turnEnds)) return did;
    return timeUp(st, priv, now, away ? 'away' : 'time') || did;
  }
  function timeUp(st, priv, now, why) {
    const id = st.turn;
    st.idle[id] = (st.idle[id] || 0) + 1;
    if (st.phase === 'drew') return pack(st).playDrawn && priv.hands[id] && priv.drawn !== null ? playForThem(st, priv, id, now) : keep(st, priv, id, now, why);
    if (st.phase === 'color' || st.phase === 'roulette') return pickColor(st, priv, id, Math.floor(Math.random() * 4), now, why);
    return draw(st, priv, id, now, why);
  }

  /* ---------- Leaving ---------- */
  // Someone is out of this round: their cards go back into the pile
  function leave(st, priv, id, now) {
    if (st.status !== 'play' || !priv || !st.seats.includes(id)) return false;
    const after = next(st, id), hadTurn = st.turn === id;
    if (priv.hands[id]) priv.draw = shuffled(priv.draw.concat(priv.hands[id]));
    delete priv.hands[id];
    st.seats = st.seats.filter(x => x !== id);
    delete st.counts[id]; delete st.hv[id]; delete st.called[id]; delete st.idle[id];
    st.passes = 0;
    st.pile = left(st, priv);
    if (st.vuln && st.vuln.id === id) closeCatch(st, priv);
    if (priv.catchBy === id) priv.catchBy = null;
    if (st.w4by === id) { st.w4by = null; st.canCh = false; }
    if (st.dealer === id) st.dealer = st.seats[0] || null;
    log(st, { k: 'left', a: id });
    if (st.seats.length < 2) return true;            // the page decides what that means
    if (hadTurn) {
      priv.drawn = null;
      // A round that opened with a Wild still needs a color
      setTurn(st, after, st.color === null ? 'color' : 'turn', now);
    }
    return true;
  }

  /* ---------- The end of a round ---------- */
  function handPoints(ids) { return ids.reduce((n, c) => n + points(c), 0); }
  function endRound(st, priv, winner) {
    st.seats.forEach(id => { if (!priv.hands[id]) report(st, priv, id, []); });
    st.left = {};
    st.gained = 0;
    st.seats.forEach(id => {
      st.left[id] = sortHand(priv.hands[id]);
      if (id !== winner) st.gained += handPoints(priv.hands[id]);
    });
    st.gained += (pack(st).outPoints || 0) * (st.out ? st.out.length : 0);
    st.winner = winner;
    if (st.players && st.players[winner]) st.players[winner].score += st.gained;
    st.vuln = null; st.turnEnds = 0; st.seq++;
    st.status = 'done';
  }
  // Nobody can play and there is nothing left to draw: the lightest hand wins
  function endStuck(st, priv) {
    st.seats.forEach(id => { if (!priv.hands[id]) report(st, priv, id, []); });
    const best = st.seats.slice().sort((a, b) => handPoints(priv.hands[a]) - handPoints(priv.hands[b]) || st.counts[a] - st.counts[b])[0];
    st.stuck = true;
    endRound(st, priv, best);
  }

  /* ---------- A new host ----------
     The old host's phone had the hands and the pile, and it may be gone. The new one knows every card that was played
     or laid aside, so all others are in a hand or in the pile. Each player tells their own hand; the rest is the pile. */
  function recover(st) {
    const used = new Set(st.discard.concat(st.aside || [])), draw = [], hands = {}, p = pack(st);
    for (let i = p.first; i < p.first + p.size * st.decks; i++) if (!used.has(i)) draw.push(i);
    st.seats.forEach(id => { hands[id] = null; });
    return { key: st.key, draw: shuffled(draw), hands, drawn: null, catchBy: null };
  }
  // A player's own hand. Cards that can't be theirs are left out; missing ones are made up from the pile.
  // v: the version of the phone's copy. One from before the hand changed owner is somebody else's now
  function report(st, priv, id, cards, drawn, v) {
    if (!st.seats.includes(id) || priv.hands[id]) return false;
    if (v !== undefined && v < ((st.moved && st.moved[id]) || 0)) cards = [];
    const hand = [], want = st.counts[id];
    (Array.isArray(cards) ? cards : []).forEach(c => {
      const at = priv.draw.indexOf(c);
      if (hand.length < want && at >= 0) { hand.push(c); priv.draw.splice(at, 1); }
    });
    while (hand.length < want) hand.push(priv.draw.pop());
    priv.hands[id] = hand;
    st.hv[id]++;
    if (st.turn === id && st.phase === 'drew') {
      if (hand.includes(drawn)) priv.drawn = drawn;
      else if (pack(st).playDrawn) { const c = hand.find(x => matches(st, x)); priv.drawn = c === undefined ? null : c; }
    }
    return true;
  }

  global.Uno = {
    COLORS, WILD, HAND, GRACE_MS, CATCH_MS, AWAY_MS, IDLE_MS, RELAXED_MS, TWO_DECKS_FROM, PACKS, DRAWS, MAX_ID,
    card, points, handPoints, isCard, sortHand, shuffled, top, matches, canPlay, next, turnMs, left, pack, rule, asks, leaves,
    newRound, openRound, play, draw, keep, challenge, pickColor, callUno, catchUno, tick, leave, win: endRound, recover, report
  };
})(typeof window !== 'undefined' ? window : globalThis);
