/* Coup rules (2 to 6). No screens, network or clock. All luck comes from rnd().
   G (plain JSON):
   step, phase: turn | react | block | reactBlock | lose | swap | over
   players: [{ id, coins, cards: [face-down characters], up: [turned up], out }] in seat order
   deck: [characters]   bank: coins not held (50 in all)   turn: id of the player whose turn it is
   act: { what, by, target } or null     block: { by, as } or null
   pre: the target's block declared during react (secret until the action stands), or null
   answered: ids that answered the open window    loser: id picking a card to lose, or null
   after: what follows that loss: end | proceed (action stands) | effect (block failed)
   draw: the two cards drawn during a swap    slow: longer windows
   wait: { who, ms, kind }   log: last 12 public events { n, k, a, b, ... }   n: last log number
   over, winners
*/
const CoupRules = (() => {
  const CHARS = ["duke", "assassin", "captain", "ambassador", "contessa"];
  const ACTIONS = {
    income: {},
    aid: { block: ["duke"] },
    coup: { cost: 7, target: true },
    tax: { claim: "duke" },
    kill: { cost: 3, claim: "assassin", target: true, block: ["contessa"] },
    steal: { claim: "captain", target: true, block: ["captain", "ambassador"] },
    swap: { claim: "ambassador" }
  };
  const has = (o, k) => typeof k === "string" && Object.prototype.hasOwnProperty.call(o, k);

  const find = (G, id) => G.players.find(p => p.id === id);
  const alive = G => G.players.filter(p => !p.out).map(p => p.id);
  const others = (G, id) => alive(G).filter(x => x !== id);
  const pick = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));
  const windowMs = G => (G.slow ? 25000 : 12000);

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
    G.answered = [];
    if (phase !== "lose") G.loser = null;
    G.wait = { who, ms, kind: phase };
  }
  function gain(G, p, n) {
    n = Math.min(n, G.bank);
    G.bank -= n;
    p.coins += n;
    return n;
  }
  function pay(G, p, n) {
    p.coins -= n;
    G.bank += n;
  }
  function returnDraw(G, rnd) {
    if (!G.draw.length) return;
    G.deck.push(...G.draw);
    G.draw = [];
    shuffle(G.deck, rnd);
  }

  // Coins to the bank and out of the game; ends the game if one is left.
  function knockOut(G, p, rnd) {
    pay(G, p, p.coins);
    p.out = true;
    const left = alive(G);
    if (left.length > 1) return;
    returnDraw(G, rnd);
    G.act = G.block = G.pre = G.after = null;
    G.over = true;
    G.winners = left;
    log(G, "win", { a: left[0] });
    go(G, "over", [], 0);
  }

  // The action is finished: on to the next player still in.
  function end(G, rnd) {
    returnDraw(G, rnd);
    G.act = G.block = G.pre = G.after = null;
    let i = G.players.findIndex(p => p.id === G.turn);
    do i = (i + 1) % G.players.length; while (G.players[i].out);
    G.turn = G.players[i].id;
    go(G, "turn", [G.turn], 45000);
  }

  function reveal(G, p, i, rnd) {
    const card = p.cards.splice(i, 1)[0];
    p.up.push(card);
    log(G, "lose", { a: p.id, as: card });
    if (!p.cards.length) {
      log(G, "out", { a: p.id });
      knockOut(G, p, rnd);
    }
  }
  // id has to lose a card, then `after` happens. With one card there is nothing to pick.
  function lose(G, id, after, rnd) {
    const p = find(G, id);
    if (!p.out && p.cards.length > 1) {
      go(G, "lose", [id], 25000);
      G.loser = id;
      G.after = after;
      return;
    }
    if (!p.out) reveal(G, p, 0, rnd);
    if (!G.over) resume(G, after, rnd);
  }
  function resume(G, after, rnd) {
    G.after = null;
    if (after === "end" || !G.act || find(G, G.act.by).out) end(G, rnd);
    else if (after === "proceed") proceed(G, rnd);
    else effect(G, rnd);
  }

  const targetOut = G => G.act.target !== null && find(G, G.act.target).out;

  // The action stands (nobody challenged it, or a challenge failed): now blocks.
  function proceed(G, rnd) {
    if (targetOut(G)) return end(G, rnd);
    if (G.pre) return declare(G, G.act.target, G.pre);
    if (ACTIONS[G.act.what].block) return go(G, "block", [G.act.target], windowMs(G));
    effect(G, rnd);
  }
  function declare(G, by, as) {
    G.block = { by, as };
    G.pre = null;
    log(G, "block", { a: by, b: G.act.by, as });
    go(G, "reactBlock", others(G, by), windowMs(G));
  }
  function effect(G, rnd) {
    if (targetOut(G)) return end(G, rnd);
    const { what, by, target } = G.act;
    const p = find(G, by);
    G.block = G.pre = null;
    if (what === "income" || what === "aid" || what === "tax") {
      const v = gain(G, p, what === "income" ? 1 : what === "aid" ? 2 : 3);
      log(G, "coins", { a: by, v });
    } else if (what === "steal") {
      const t = find(G, target);
      const v = Math.min(2, t.coins);
      t.coins -= v;
      p.coins += v;
      log(G, "coins", { a: by, b: target, v });
    } else if (what === "coup" || what === "kill") {
      return lose(G, target, "end", rnd);
    } else if (what === "swap") {
      G.draw = G.deck.splice(0, 2);
      log(G, "swap", { a: by });
      return go(G, "swap", [by], 40000);
    }
    end(G, rnd);
  }

  // Everybody awaited in a window has allowed (or run out of time).
  function close(G, rnd) {
    log(G, "allow", { a: G.act.by });
    if (G.phase === "react") proceed(G, rnd);
    else if (G.phase === "block") effect(G, rnd);
    else end(G, rnd); // the block stands
  }

  function challenge(G, by, rnd) {
    const onBlock = G.phase === "reactBlock";
    const claimer = find(G, onBlock ? G.block.by : G.act.by);
    const as = onBlock ? G.block.as : ACTIONS[G.act.what].claim;
    log(G, "challenge", { a: by, b: claimer.id, as });
    const i = claimer.cards.indexOf(as);
    if (i >= 0) {
      log(G, "shown", { a: claimer.id, as });
      G.deck.push(as);
      shuffle(G.deck, rnd);
      claimer.cards[i] = G.deck.shift();
      return lose(G, by, onBlock ? "end" : "proceed", rnd);
    }
    log(G, "caught", { a: claimer.id, as });
    if (!onBlock && G.act.what === "kill") {
      log(G, "coins", { a: claimer.id, v: gain(G, claimer, ACTIONS.kill.cost) });
    }
    lose(G, claimer.id, onBlock ? "effect" : "end", rnd);
  }

  function start(ids, opts, rnd, last) {
    const deck = [];
    for (const c of CHARS) deck.push(c, c, c);
    shuffle(deck, rnd);
    const winner = last && last.winners && last.winners[0];
    const first = ids.includes(winner) ? winner : ids[pick(ids.length, rnd)];
    const G = {
      step: 0, phase: "turn",
      players: ids.map(id => ({ id, coins: ids.length === 2 && id === first ? 1 : 2, cards: deck.splice(0, 2), up: [], out: false })),
      deck, bank: 50, turn: first,
      act: null, block: null, pre: null, answered: [], loser: null, after: null, draw: [],
      slow: !!(opts && opts.slow),
      wait: null, log: [], n: 0, over: false, winners: []
    };
    for (const p of G.players) G.bank -= p.coins;
    go(G, "turn", [first], 45000);
    return G;
  }

  function doAction(G, p, a, rnd) {
    if (G.phase !== "turn" || p.id !== G.turn) return "It is not your turn.";
    if (!has(ACTIONS, a.what)) return "There is no such action.";
    const A = ACTIONS[a.what];
    if (p.coins >= 10 && a.what !== "coup") return "With 10 or more coins you must do a Coup.";
    if (p.coins < (A.cost || 0)) return "You need " + A.cost + " coins for that.";
    let target = null;
    if (A.target) {
      if (a.target === p.id || !others(G, p.id).includes(a.target)) return "Choose another player who is still in.";
      target = a.target;
    } else if (a.target !== undefined && a.target !== null) return "That action has no target.";
    G.act = { what: a.what, by: p.id, target };
    pay(G, p, A.cost || 0);
    log(G, "do", { a: p.id, b: target, what: a.what });
    if (A.claim) go(G, "react", others(G, p.id), windowMs(G));
    else if (a.what === "aid") go(G, "block", others(G, p.id), windowMs(G));
    else effect(G, rnd);
    return "";
  }

  function answer(G, p, a, rnd) {
    const phase = G.phase;
    if (phase !== "react" && phase !== "block" && phase !== "reactBlock") return "There is nothing to answer now.";
    if (G.answered.includes(p.id)) return a.t === "allow" ? "" : "You have already answered.";
    if (!G.wait.who.includes(p.id)) return "This is not for you to answer.";
    if (a.t === "challenge") {
      if (phase === "block") return "There is no claim to challenge.";
      challenge(G, p.id, rnd);
      return "";
    }
    if (a.t === "block") {
      if (phase === "reactBlock") return "A block cannot be blocked.";
      const allowed = ACTIONS[G.act.what].block;
      if (!allowed || (G.act.target !== null && G.act.target !== p.id)) return "You cannot block this.";
      if (!allowed.includes(a.as)) return "That character cannot block this.";
      if (phase === "block") {
        declare(G, p.id, a.as);
        return "";
      }
      G.pre = a.as;
    }
    G.answered.push(p.id);
    G.wait.who = G.wait.who.filter(x => x !== p.id);
    if (!G.wait.who.length) close(G, rnd);
    return "";
  }

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.out) return "You are not in this game.";
    if (a.t === "do") return doAction(G, p, a, rnd);
    if (a.t === "allow" || a.t === "challenge" || a.t === "block") return answer(G, p, a, rnd);
    if (a.t === "lose") {
      if (G.phase !== "lose" || G.loser !== id) return "You do not have to lose a card now.";
      if (!Number.isInteger(a.i) || a.i < 0 || a.i >= p.cards.length) return "Pick one of your cards.";
      const after = G.after;
      reveal(G, p, a.i, rnd);
      if (!G.over) resume(G, after, rnd);
      return "";
    }
    if (a.t === "keep") {
      if (G.phase !== "swap" || G.act.by !== id) return "You are not swapping cards now.";
      const choice = p.cards.concat(G.draw);
      const keep = a.cards;
      if (!Array.isArray(keep) || keep.length !== p.cards.length || new Set(keep).size !== keep.length ||
          !Array.from(keep).every(i => Number.isInteger(i) && i >= 0 && i < choice.length)) {
        return "Keep exactly " + p.cards.length + (p.cards.length === 1 ? " card." : " cards.");
      }
      p.cards = Array.from(keep, i => choice[i]);
      G.draw = choice.filter((c, i) => !keep.includes(i));
      end(G, rnd);
      return "";
    }
    return "That is not a move.";
  }

  function timeout(G, rnd) {
    if (G.over) return;
    if (G.phase === "turn") {
      const p = find(G, G.turn);
      const foes = others(G, p.id);
      // an empty bank would otherwise leave sleepers below 10 for ever
      const a = p.coins >= 10 || (!G.bank && p.coins >= 7) ? { t: "do", what: "coup", target: foes[pick(foes.length, rnd)] } : { t: "do", what: "income" };
      doAction(G, p, a, rnd);
    } else if (G.phase === "lose") {
      act(G, G.loser, { t: "lose", i: 0, step: G.step }, rnd);
    } else if (G.phase === "swap") {
      end(G, rnd);
    } else {
      close(G, rnd);
    }
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.out) return;
    log(G, "left", { a: id });
    p.up.push(...p.cards.splice(0));
    knockOut(G, p, rnd);
    if (G.over) return;
    const ends = id === G.turn || (G.act !== null && G.act.target === id);
    if (G.phase === "lose") {
      // A card somebody else owes is still lost, even when the action is over.
      if (G.loser === id) resume(G, ends ? "end" : G.after, rnd);
      else if (ends) G.after = "end";
    } else if (ends) {
      end(G, rnd);
    } else if (G.phase === "react" || G.phase === "block" || G.phase === "reactBlock") {
      if (G.phase === "reactBlock" && G.block.by === id) return effect(G, rnd); // nobody left to hold the block (aid)
      G.answered = G.answered.filter(x => x !== id);
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) close(G, rnd);
    }
  }

  function view(G, id) {
    const p = find(G, id);
    const A = G.act;
    return {
      step: G.step, phase: G.phase, turn: G.turn,
      players: G.players.map(q => ({ id: q.id, coins: q.coins, up: q.up.slice(), n: q.cards.length, out: q.out,
        ...(G.over ? { cards: q.cards.slice() } : {}) })),     // nothing is secret once the game is over
      act: A ? { what: A.what, by: A.by, target: A.target, as: ACTIONS[A.what].claim || null } : null,
      block: G.block ? { by: G.block.by, as: G.block.as } : null,
      answered: G.answered.slice(), loser: G.loser, deck: G.deck.length,
      wait: { who: G.wait.who.slice(), ms: G.wait.ms, kind: G.wait.kind },
      log: G.log.map(e => Object.assign({}, e)),
      over: G.over, winners: G.winners.slice(),
      me: p ? {
        id: p.id,
        cards: p.cards.slice(),
        choice: G.phase === "swap" && A.by === id ? p.cards.concat(G.draw) : null,
        block: A && A.target === id ? G.pre : null
      } : null
    };
  }

  return { start, act, view, timeout, leave };
})();
if (typeof module !== "undefined") module.exports = CoupRules;
