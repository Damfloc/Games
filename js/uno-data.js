/**
 * UNO: the deck and the rules, without anything about screens or the network.
 *
 * Two objects describe a game:
 *   st    what everybody may know. The host sends it to all phones.
 *   priv  what only the host knows: the draw pile and the hands.
 * Every function that changes the game takes both, checks that the move is allowed, and returns true if it was.
 *
 * A card is a number (0-107, or 108-215 for the second deck); card() tells what is on it.
 * A hand can be null: a new host does not know it yet (see recover). Its cards are then still somewhere in priv.draw.
 */
(function (global) {
  'use strict';

  const COLORS = ['red', 'yellow', 'green', 'blue'];
  const HAND = 7;
  const TWO_DECKS_FROM = 8;     // players
  const GRACE_MS = 1500;        // you can still call "UNO" this long after your card was played, before anyone can catch you
  const CATCH_MS = 4000;        // ... and you can be caught at least this long, however quick the next player is
  const RELAXED_MS = 120000;    // "no clock" still ends a turn after this
  const IDLE_MS = 8000;         // turn length for someone who let two turns in a row run out
  const AWAY_MS = 5000;         // turn length for someone whose phone is gone
  const WILD = 4;               // the "color" of a card without one

  function card(id) {
    const n = id % 108;
    if (n >= 104) return { id, c: WILD, v: 'w4' };
    if (n >= 100) return { id, c: WILD, v: 'wild' };
    const k = n % 25;
    return { id, c: Math.floor(n / 25), v: k === 0 ? '0' : k < 19 ? String((k - 1) % 9 + 1) : k < 21 ? 'skip' : k < 23 ? 'rev' : 'd2' };
  }
  function points(id) {
    const x = card(id);
    return x.c === WILD ? 50 : x.v.length > 1 ? 20 : Number(x.v);
  }
  function isCard(id, decks) { return Number.isInteger(id) && id >= 0 && id < 108 * decks; }

  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const ORDER = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', 'd2', 'wild', 'w4'];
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
    if (st.phase === 'stack') return v === 'd2';
    if (st.phase === 'challenge') return !!st.stack && v === 'w4';
    return false;
  }
  function next(st, id) {
    const n = st.seats.length;
    return st.seats[(st.seats.indexOf(id) + st.dir + n) % n];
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

  // Deals n cards from the pile, or as many as there are. Returns the cards (null for a hand we do not know)
  function give(st, priv, id, n) {
    const got = [];
    for (let i = 0; i < n; i++) {
      if (left(st, priv) < 1) {
        // Pile empty: everything under the top card is shuffled and becomes the new pile
        const under = st.discard.splice(0, Math.max(0, st.discard.length - 1));
        priv.draw = shuffled(priv.draw.concat(under));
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
    if (phase !== 'challenge' && phase !== 'stack') { st.pend = 0; st.w4by = null; st.canCh = false; }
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
    st.decks = seats.length >= TWO_DECKS_FROM ? 2 : 1;
    st.dealer = seats.includes(dealer) ? dealer : seats[0];
    st.dir = 1; st.pend = 0; st.w4by = null; st.canCh = false; st.prevColor = null;
    st.counts = {}; st.hv = {}; st.called = {}; st.idle = {}; st.vuln = null;
    st.passes = 0; st.left = null; st.winner = null; st.gained = 0; st.stuck = false; st.nextAt = 0;
    st.log = []; st.discard = [];
    const all = [];
    for (let i = 0; i < 108 * st.decks; i++) all.push(i);
    const priv = { key: st.key, draw: shuffled(all), hands: {}, drawn: null, catchBy: null };
    seats.forEach(id => { priv.hands[id] = priv.draw.splice(-HAND); st.counts[id] = HAND; st.hv[id] = 1; });
    // A Wild Draw Four can't be the first card: back into the pile, take another
    while (card(priv.draw[priv.draw.length - 1]).v === 'w4') priv.draw = shuffled(priv.draw);
    openRound(st, priv, priv.draw.pop(), now);
    return priv;
  }

  function openRound(st, priv, first, now) {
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

  function play(st, priv, id, cardId, color, now) {
    if (!myTurn(st, priv, id)) return false;
    const hand = priv.hands[id];
    if (!hand || !hand.includes(cardId) || !canPlay(st, cardId, priv.drawn)) return false;
    const x = card(cardId);
    if (x.c === WILD && ![0, 1, 2, 3].includes(color)) return false;

    const stacked = st.phase === 'challenge' || st.phase === 'stack';
    acted(st, priv, id, now);
    hand.splice(hand.indexOf(cardId), 1);
    st.counts[id]--;
    st.hv[id]++;
    st.discard.push(cardId);
    st.prevColor = st.color;
    st.color = x.c === WILD ? color : x.c;
    st.passes = 0;
    st.idle[id] = 0;
    priv.drawn = null;
    const ev = log(st, { k: 'play', a: id, card: cardId, col: st.color });
    const b = next(st, id);

    if (!hand.length) {
      // Last card. A Draw Two or Draw Four is still drawn; with nothing else in the hand it was always allowed
      if (x.v === 'd2' || x.v === 'w4') {
        st.pend += x.v === 'd2' ? 2 : 4;
        ev.fx = 'draw'; ev.b = b; ev.n = give(st, priv, b, st.pend).length;
      }
      endRound(st, priv, id);
      return true;
    }

    if (hand.length === 1) {
      if (st.called[id]) log(st, { k: 'uno', a: id });
      else st.vuln = { id, at: now, acted: false };
      priv.catchBy = null;
    }

    if (x.v === 'skip') { ev.fx = 'skip'; ev.b = b; setTurn(st, next(st, b), 'turn', now); }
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
      const n = give(st, priv, id, st.pend).length;
      log(st, { k: 'took', a: id, n, why });
      setTurn(st, next(st, id), 'turn', now);
      return true;
    }
    if (st.phase !== 'turn') return false;
    acted(st, priv, id, now);
    if (!why) st.idle[id] = 0;
    let n = 0, last = null;
    do {
      const got = give(st, priv, id, 1);
      if (!got.length) { last = null; break; }
      n++; last = got[0];
    } while (st.keepDraw && !why && last !== null && !matches(st, last));
    if (!n) {
      log(st, { k: 'nodraw', a: id });
      st.passes++;
      if (st.passes >= st.seats.length) { endStuck(st, priv); return true; }
      setTurn(st, next(st, id), 'turn', now);
      return true;
    }
    st.passes = 0;
    log(st, { k: 'drew', a: id, n, why });
    if (!why && last !== null && matches(st, last)) {
      priv.drawn = last;
      setTurn(st, id, 'drew', now);
    } else setTurn(st, next(st, id), 'turn', now);
    return true;
  }

  // Keep the card you have just drawn
  function keep(st, priv, id, now, why) {
    if (!myTurn(st, priv, id) || st.phase !== 'drew') return false;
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

  // The round opened with a Wild: the first player names the color, then plays
  function pickColor(st, priv, id, color, now, why) {
    if (!myTurn(st, priv, id) || st.phase !== 'color' || ![0, 1, 2, 3].includes(color)) return false;
    if (!why) st.idle[id] = 0;
    st.color = color;
    log(st, { k: 'color', a: id, col: color });
    setTurn(st, id, 'turn', now);
    return true;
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
    if (st.turn === id && st.counts[id] === 2 && !st.called[id]) { st.called[id] = true; return true; }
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
    if (st.phase === 'drew') return keep(st, priv, id, now, why);
    if (st.phase === 'color') return pickColor(st, priv, id, Math.floor(Math.random() * 4), now, why);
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
     The old host's phone had the hands and the pile, and it may be gone. The new one knows every card that was played,
     so all others are in a hand or in the pile. Each player tells their own hand; the rest is the pile. */
  function recover(st) {
    const used = new Set(st.discard), draw = [], hands = {};
    for (let i = 0; i < 108 * st.decks; i++) if (!used.has(i)) draw.push(i);
    st.seats.forEach(id => { hands[id] = null; });
    return { key: st.key, draw: shuffled(draw), hands, drawn: null, catchBy: null };
  }
  // A player's own hand. Cards that can't be theirs are left out; missing ones are made up from the pile
  function report(st, priv, id, cards, drawn) {
    if (!st.seats.includes(id) || priv.hands[id]) return false;
    const hand = [], want = st.counts[id];
    (Array.isArray(cards) ? cards : []).forEach(c => {
      const at = priv.draw.indexOf(c);
      if (hand.length < want && at >= 0) { hand.push(c); priv.draw.splice(at, 1); }
    });
    while (hand.length < want) hand.push(priv.draw.pop());
    priv.hands[id] = hand;
    st.hv[id]++;
    if (st.turn === id && st.phase === 'drew' && hand.includes(drawn)) priv.drawn = drawn;
    return true;
  }

  global.Uno = {
    COLORS, WILD, HAND, GRACE_MS, CATCH_MS, AWAY_MS, IDLE_MS, RELAXED_MS, TWO_DECKS_FROM,
    card, points, handPoints, isCard, sortHand, shuffled, top, matches, canPlay, next, turnMs, left,
    newRound, openRound, play, draw, keep, challenge, pickColor, callUno, catchUno, tick, leave, recover, report
  };
})(typeof window !== 'undefined' ? window : globalThis);
