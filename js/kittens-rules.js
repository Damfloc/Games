/* Exploding Kittens rules (2 to 10). No screens, network or clock. All luck comes from rnd().
   Cards are names: attack skip favor shuffle future nope defuse kitten cat1..cat5 (page names and draws the cats).
   G (plain JSON):
   step, phase: turn | nope | favor | future | defuse | pick | over
   players: [{ id, hand: [cards], out: 0 or the order they went out }] in seat order
   pile: [cards], 0 = top   discard: [cards], newest last
   gone: dead players' cards and spent kittens   box: defuses not used in this game
   held: true while a drawn kitten waits to be put back
   turn: id   turns: how many turns they still owe   attacked: those turns come from an Attack
   play: { by, cards, kind, target, name, nopes: [ids] } or null   said: ids that said ok to the window
   drew: { id, card } the last draw   moved: { n, card, from, to } the last card that changed hands
   slow: longer Nope window
   wait: { who, ms, kind }   log: last 12 public events { n, k, a, b, ... }   n: last log number
   over, winners
*/
const KittensRules = (() => {
  const COUNTS = { attack: 4, skip: 4, favor: 4, shuffle: 4, future: 5, nope: 5, cat1: 4, cat2: 4, cat3: 4, cat4: 4, cat5: 4 };
  const NAMES = Object.keys(COUNTS).concat("defuse");     // everything a hand can hold
  const ALONE = ["attack", "skip", "favor", "shuffle", "future"];

  const find = (G, id) => G.players.find(p => p.id === id);
  const alive = G => G.players.filter(p => !p.out).map(p => p.id);
  const pick = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));
  const given = v => v !== undefined && v !== null;
  const index = (i, list) => Number.isInteger(i) && i >= 0 && i < list.length;

  function shuffle(list, rnd) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = pick(i + 1, rnd);
      [list[i], list[j]] = [list[j], list[i]];
    }
  }
  function log(G, k, more) {
    G.log.push(Object.assign({ n: ++G.n, k }, more));
    if (G.log.length > 12) G.log.shift();
  }
  function go(G, phase, who, ms) {
    G.step++;
    G.phase = phase;
    G.said = [];
    G.wait = { who, ms, kind: phase };
    if (phase === "turn" || phase === "defuse" || phase === "over") G.play = null;
  }
  const turnAgain = G => go(G, "turn", [G.turn], 45000);

  // The next player still in, with `turns` turns.
  function pass(G, turns, attacked) {
    let i = G.players.findIndex(p => p.id === G.turn);
    do i = (i + 1) % G.players.length; while (G.players[i].out);
    G.turn = G.players[i].id;
    G.turns = turns;
    G.attacked = attacked;
    turnAgain(G);
  }
  function endTurn(G) {
    if (G.turns > 1) {
      G.turns--;
      turnAgain(G);
    } else pass(G, 1, false);
  }

  // p is out: cards leave the game face down. Ends the game if one is left.
  function knockOut(G, p) {
    G.gone.push(...p.hand.splice(0));
    p.out = G.players.filter(q => q.out).length + 1;
    // there is always one kitten fewer than players
    const left = alive(G);
    if (G.held && left.length === 1) {
      G.held = false;
      G.gone.push("kitten");
    }
    if (left.length > 1) return;
    G.over = true;
    G.winners = left;
    log(G, "win", { a: left[0] });
    go(G, "over", [], 0);
  }

  function draw(G, rnd) {
    const p = find(G, G.turn);
    const card = G.pile.shift();
    if (card !== "kitten") {
      p.hand.push(card);
      G.drew = { id: p.id, card };
      log(G, "draw", { a: p.id });
      return endTurn(G);
    }
    G.drew = null;
    log(G, "kitten", { a: p.id });
    const i = p.hand.indexOf("defuse");
    if (i >= 0) {
      G.discard.push(p.hand.splice(i, 1)[0]);
      G.held = true;
      return go(G, "defuse", [p.id], 20000);
    }
    G.gone.push(card);
    log(G, "boom", { a: p.id });
    log(G, "out", { a: p.id });
    knockOut(G, p);
    if (!G.over) pass(G, 1, false);
  }

  function hide(G, at) {
    G.pile.splice(at, 0, "kitten");
    G.held = false;
    log(G, "defuse", { a: G.turn });
    endTurn(G);
  }

  function openWindow(G, last) {
    go(G, "nope", alive(G).filter(x => x !== last), G.slow ? 9000 : 5000);
  }

  function transfer(G, from, to, i) {
    const card = from.hand.splice(i, 1)[0];
    to.hand.push(card);
    G.moved = { n: G.n + 1, card, from: from.id, to: to.id };    // n: the event that reports it
  }

  // The window is over: the play happens, or an odd number of Nopes stopped it.
  function close(G, rnd) {
    const { by, kind, target, name, nopes } = G.play;
    if (nopes.length % 2) {
      log(G, "stopped", { a: by, b: target, kind });
      return turnAgain(G);
    }
    log(G, "effect", { a: by, b: target, kind });
    const me = find(G, by);
    const them = target === null ? null : find(G, target);
    if (kind === "attack") return pass(G, G.attacked ? G.turns + 2 : 2, true);
    if (kind === "skip") return endTurn(G);
    if (kind === "shuffle") shuffle(G.pile, rnd);
    else if (kind === "future") return go(G, "future", [by], 15000);
    else if (kind === "five") return go(G, "pick", [by], 25000);
    else if (kind === "favor") {
      // their last card may have gone on a Nope
      if (them.hand.length) return go(G, "favor", [target], 20000);
    } else if (kind === "pair") {
      const got = them.hand.length > 0;
      if (got) transfer(G, them, me, pick(them.hand.length, rnd));
      log(G, "steal", { a: by, b: target, got });
    } else if (kind === "three") {
      const i = them.hand.indexOf(name);
      if (i >= 0) transfer(G, them, me, i);
      log(G, "asked", { a: by, b: target, name, got: i >= 0 });
    }
    turnAgain(G);
  }

  function give(G, i) {
    const { by, target } = G.play;
    transfer(G, find(G, target), find(G, by), i);
    log(G, "favor", { a: target, b: by });
    turnAgain(G);
  }
  function take(G, i) {
    const card = G.discard.splice(i, 1)[0];
    find(G, G.turn).hand.push(card);
    log(G, "effect", { a: G.turn, b: null, kind: "five", card });
    turnAgain(G);
  }

  function start(ids, opts, rnd, last) {
    const n = ids.length;
    const decks = n >= 6 ? 2 : 1;
    const deck = [];
    for (const c in COUNTS) for (let i = 0; i < COUNTS[c] * decks; i++) deck.push(c);
    shuffle(deck, rnd);
    const players = ids.map(id => ({ id, hand: deck.splice(0, 7).concat("defuse"), out: 0 }));
    let box = 6 * decks - n;
    const extra = n === 2 ? 2 : box;
    box -= extra;
    for (let i = 0; i < extra; i++) deck.push("defuse");
    for (let i = 1; i < n; i++) deck.push("kitten");
    shuffle(deck, rnd);
    const winner = last && last.winners && last.winners[0];
    const first = ids.includes(winner) ? winner : ids[pick(n, rnd)];
    const G = {
      step: 0, phase: "turn", players, pile: deck, discard: [], gone: [], box, held: false,
      turn: first, turns: 1, attacked: false, play: null, said: [], drew: null, moved: null,
      slow: !!(opts && opts.slow),
      wait: null, log: [], n: 0, over: false, winners: []
    };
    turnAgain(G);
    return G;
  }

  function playCards(G, p, a) {
    const list = a.cards;
    if (!Array.isArray(list) || !list.length || list.length > 5 || new Set(list).size !== list.length ||
        !Array.from(list).every(i => index(i, p.hand))) return "Choose cards from your hand.";
    const cards = Array.from(list, i => p.hand[i]);
    const same = cards.every(c => c === cards[0]);
    let kind = null;
    if (cards.length === 1 && ALONE.includes(cards[0])) kind = cards[0];
    else if (cards.length === 2 && same) kind = "pair";
    else if (cards.length === 3 && same) kind = "three";
    else if (cards.length === 5 && new Set(cards).size === 5) kind = "five";
    if (!kind) {
      if (cards.length > 1) return "Play two or three of the same card, or five different ones.";
      if (cards[0] === "nope") return "A Nope is played on somebody's card.";
      if (cards[0] === "defuse") return "A Defuse is for when you draw a kitten.";
      return "A cat does nothing alone.";
    }
    let target = null, name = null;
    if (kind === "favor" || kind === "pair" || kind === "three") {
      const t = find(G, a.target);
      if (!t || t === p || t.out) return "Choose another player who is still in.";
      if (!t.hand.length) return "That player has no cards.";
      target = t.id;
    } else if (given(a.target)) return "That play has no target.";
    if (kind === "three") {
      if (!NAMES.includes(a.name)) return "Name the card you want.";
      name = a.name;
    } else if (given(a.name)) return "You do not name a card for that.";
    p.hand = p.hand.filter((c, i) => !list.includes(i));
    G.discard.push(...cards);
    G.play = { by: p.id, cards, kind, target, name, nopes: [] };
    log(G, "play", { a: p.id, b: target, kind, cards: cards.slice(), name });
    openWindow(G, p.id);
    return "";
  }

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.out) return "You are not in this game.";
    const mine = G.turn === id;

    if (a.t === "play" || a.t === "draw") {
      if (G.phase !== "turn" || !mine) return "It is not your turn.";
      if (a.t === "play") return playCards(G, p, a);
      draw(G, rnd);
      return "";
    }
    if (a.t === "nope") {
      if (G.phase !== "nope") return "There is nothing to stop now.";
      const i = p.hand.indexOf("nope");
      if (i < 0) return "You have no Nope.";
      const nopes = G.play.nopes;
      const on = nopes.length ? nopes[nopes.length - 1] : G.play.by;
      G.discard.push(p.hand.splice(i, 1)[0]);
      nopes.push(id);
      log(G, "nope", { a: id, b: on });
      openWindow(G, id);
      return "";
    }
    if (a.t === "ok") {
      if (G.phase !== "nope") return "There is nothing to answer now.";
      if (!G.wait.who.includes(id)) return "";         // said already, or it was their own card
      G.said.push(id);
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) close(G, rnd);
      return "";
    }
    if (a.t === "give") {
      if (G.phase !== "favor" || G.play.target !== id) return "Nobody asked you for a card.";
      if (!index(a.i, p.hand)) return "Pick one of your cards.";
      give(G, a.i);
      return "";
    }
    if (a.t === "done") {
      if (G.phase !== "future" || !mine) return "You are not looking at the pile.";
      turnAgain(G);
      return "";
    }
    if (a.t === "hide") {
      if (G.phase !== "defuse" || !mine) return "You have no kitten to put back.";
      if (!Number.isInteger(a.at) || a.at < 0 || a.at > G.pile.length) return "Choose a place in the pile.";
      hide(G, a.at);
      return "";
    }
    if (a.t === "take") {
      if (G.phase !== "pick" || !mine) return "You are not picking a card now.";
      if (!index(a.i, G.discard)) return "Pick a card from the discard pile.";
      take(G, a.i);
      return "";
    }
    return "That is not a move.";
  }

  function timeout(G, rnd) {
    if (G.over) return;
    if (G.phase === "turn") draw(G, rnd);
    else if (G.phase === "nope") close(G, rnd);
    else if (G.phase === "future") turnAgain(G);
    else if (G.phase === "defuse") hide(G, pick(G.pile.length + 1, rnd));
    else if (G.phase === "pick") take(G, pick(G.discard.length, rnd));
    else if (G.phase === "favor") {
      const hand = find(G, G.play.target).hand;
      let from = hand.map((c, i) => i).filter(i => hand[i] !== "defuse");
      if (!from.length) from = hand.map((c, i) => i);
      give(G, from[pick(from.length, rnd)]);
    }
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.out) return;
    log(G, "left", { a: id });
    const wasTurn = G.turn === id;
    if (wasTurn && G.held) {
      G.held = false;           // the kitten in their hand goes with them
      G.gone.push("kitten");
    } else {
      // one kitten leaves the pile (none there if the only spare one is being put back)
      const at = G.pile.map((c, i) => (c === "kitten" ? i : -1)).filter(i => i >= 0);
      const spare = at.length + (G.held ? 1 : 0) > alive(G).length - 2;
      if (spare && at.length) G.gone.push(...G.pile.splice(at[pick(at.length, rnd)], 1));
    }
    knockOut(G, p);
    if (G.over) return;
    if (wasTurn) return pass(G, 1, false);
    if (G.play && G.play.target === id && (G.phase === "nope" || G.phase === "favor")) return turnAgain(G);
    if (G.phase === "nope") {
      G.said = G.said.filter(x => x !== id);
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) close(G, rnd);
    }
  }

  function view(G, id) {
    const p = find(G, id);
    const P = G.play;
    const mine = p && G.turn === id;
    const m = G.moved;
    return {
      step: G.step, phase: G.phase, turn: G.turn, turns: G.turns, attacked: G.attacked,
      players: G.players.map(q => ({ id: q.id, n: q.hand.length, out: q.out })),
      pile: G.pile.length, kittens: G.pile.filter(c => c === "kitten").length,
      discard: G.discard.slice(-12), discarded: G.discard.length,
      play: P ? { by: P.by, cards: P.cards.slice(), kind: P.kind, target: P.target, name: P.name, nopes: P.nopes.slice() } : null,
      said: G.said.slice(),
      wait: { who: G.wait.who.slice(), ms: G.wait.ms, kind: G.wait.kind },
      log: G.log.map(e => (e.cards ? Object.assign({}, e, { cards: e.cards.slice() }) : Object.assign({}, e))),
      over: G.over, winners: G.winners.slice(),
      me: p ? {
        id: p.id,
        hand: p.hand.slice(),
        future: mine && G.phase === "future" ? G.pile.slice(0, 3) : null,
        drew: G.drew && G.drew.id === id ? G.drew.card : null,
        defusing: mine && G.phase === "defuse",
        choices: mine && G.phase === "pick" ? G.discard.slice() : null,
        moved: m && (m.from === id || m.to === id) ? { n: m.n, card: m.card, from: m.from, to: m.to } : null
      } : null
    };
  }

  return { start, act, view, timeout, leave };
})();
if (typeof module !== "undefined") module.exports = KittensRules;
