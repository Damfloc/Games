/* The Mind rules (2 to 8, all together, no turns). No screens, network or clock. All luck comes from rnd().
   Level L: everybody holds L cards from 1 to 100. Together they put all of them down in rising order, without a word.
   Whoever thinks theirs is next plays their lowest card at any moment. If somebody held a lower one, those go too and a life
   is lost. A star, if everybody with cards agrees, takes away everybody's lowest card, face up. No lives left: lost. Last level: won.
   G: step, phase: ready | play | oops | done | over    level, levels, lives, stars    players: [{ id, hand: [low..high], left }]
      top: last card on the pile (0 = none)   ready: [ids]   star: [ids who want one]
      last: null | { k: "oops", a, v, cards: [[id, card]] } | { k: "star", cards }   gift: life | star | null (for this level)
      wait, log, n, over, winners
   The step stays the same while cards go down: two people may play at the same moment. */
const MindRules = (() => {
  const LEVELS = { 2: 12, 3: 10, 4: 8, 5: 7, 6: 6, 7: 5, 8: 5 };
  const GIFT = { 2: "star", 3: "life", 5: "star", 6: "life", 8: "star", 9: "life" };
  const MAX_LIVES = 5, MAX_STARS = 3;
  const PLAY_MS = 300000;

  const find = (G, id) => G.players.find(p => p.id === id);
  const here = G => G.players.filter(p => !p.left);
  const holding = G => here(G).filter(p => p.hand.length).map(p => p.id);

  function log(G, k, more) {
    G.log.push(Object.assign({ n: ++G.n, k }, more));
    if (G.log.length > 12) G.log.shift();
  }
  function go(G, phase, who, ms) {
    G.step++;
    G.phase = phase;
    G.wait = { who, ms, kind: phase };
  }
  function toReady(G) {
    G.ready = [];
    G.star = [];
    go(G, "ready", here(G).map(p => p.id), 90000);
  }
  function toPlay(G) {
    G.last = null;
    if (!holding(G).length) return levelDone(G);   // whoever held the last cards has left
    log(G, "go");
    go(G, "play", holding(G), PLAY_MS);
    G.wait.quiet = true;   // the clock is only there in case nobody moves at all
    G.wait.more = 0;
  }

  function deal(G, rnd) {
    const deck = Array.from({ length: 100 }, (x, i) => i + 1);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rnd() * (i + 1)));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    G.top = 0;
    G.last = null;
    G.gift = null;
    here(G).forEach(p => { p.hand = deck.splice(0, G.level).sort((a, b) => a - b); });
    log(G, "level", { v: G.level });
    toReady(G);
  }

  // a star needs everybody who still holds cards
  const agreed = G => G.star.length > 0 && holding(G).every(id => G.star.includes(id));
  // after cards have gone: is the level done?
  function settle(G) {
    G.star = G.star.filter(id => find(G, id).hand.length);
    const who = holding(G);
    if (!who.length) return levelDone(G);
    G.wait.who = who;
    G.wait.more = (G.wait.more || 0) + 1;
    if (G.stars && agreed(G)) useStar(G);   // the last one who hadn't agreed is out of cards
  }
  function levelDone(G) {
    G.star = [];
    if (G.level >= G.levels) return finish(G, true);
    const g = GIFT[G.level];
    G.gift = g === "life" && G.lives < MAX_LIVES ? "life" : g === "star" && G.stars < MAX_STARS ? "star" : null;
    if (G.gift === "life") G.lives++;
    if (G.gift === "star") G.stars++;
    log(G, "done", { v: G.level });
    go(G, "done", [], 9000);
  }
  function finish(G, won) {
    G.over = true;
    G.winners = won ? here(G).map(p => p.id) : [];
    log(G, won ? "win" : "end");
    go(G, "over", [], 0);
  }

  function play(G, p) {
    const v = p.hand.shift();
    G.top = v;
    log(G, "play", { a: p.id, v });
    const lost = [];
    here(G).forEach(q => {
      while (q.hand.length && q.hand[0] < v) lost.push([q.id, q.hand.shift()]);
    });
    if (!lost.length) return settle(G);
    lost.sort((x, y) => x[1] - y[1]);
    G.lives--;
    G.star = [];
    G.last = { k: "oops", a: p.id, v, cards: lost };
    log(G, "oops", { a: p.id, v });
    if (G.lives <= 0) return finish(G, false);
    go(G, "oops", [], 9000);
  }
  function useStar(G) {
    G.stars--;
    const cards = here(G).filter(p => p.hand.length).map(p => [p.id, p.hand.shift()]).sort((x, y) => x[1] - y[1]);
    G.last = { k: "star", cards };
    G.star = [];
    // everything up to the highest of them is known now, but the pile counts from the lowest card still out
    log(G, "star");
    go(G, "oops", [], 9000);
  }
  function resume(G, rnd) {   // the end of a look at cards, or of a level
    if (G.phase === "done") { G.level++; deal(G, rnd); }
    else if (holding(G).length) toReady(G);
    else levelDone(G);
  }

  function start(ids, opts, rnd) {
    const n = ids.length, easy = !!(opts && opts.easy);
    const G = {
      step: 0, phase: "ready", level: 1, levels: LEVELS[Math.min(8, Math.max(2, n))],
      lives: Math.min(MAX_LIVES, Math.max(2, Math.min(4, n)) + (easy ? 1 : 0)), stars: easy ? 2 : 1,
      players: ids.map(id => ({ id, hand: [], left: false })), top: 0, ready: [], star: [], last: null, gift: null,
      wait: null, log: [], n: 0, over: false, winners: []
    };
    deal(G, rnd);
    return G;
  }

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.left) return "You are not in this game.";
    if (a.t === "ready") {
      if (G.phase !== "ready") return "Everybody is ready already.";
      if (!G.ready.includes(id)) G.ready.push(id);
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) toPlay(G);
      return "";
    }
    if (a.t === "play") {
      if (G.phase !== "play") return "Wait until everybody is ready.";
      if (!p.hand.length) return "You have no cards left.";
      if (a.card !== p.hand[0]) return p.hand.includes(a.card) ? "Your lowest card goes first." : "";   // the same tap sent twice
      play(G, p);
      return "";
    }
    if (a.t === "star") {
      if (G.phase !== "play") return "Not now.";
      if (typeof a.on !== "boolean") return "That is not a move.";
      if (!p.hand.length) return "Only players who still hold cards decide that.";
      if (!a.on) {
        if (G.star.length) log(G, "nostar", { a: id });
        G.star = [];
        return "";
      }
      if (G.stars < 1) return "There are no stars left.";
      if (!G.star.includes(id)) {
        if (!G.star.length) log(G, "ask", { a: id });
        G.star.push(id);
      }
      if (agreed(G)) useStar(G);
      return "";
    }
    if (a.t === "next") {
      if (G.phase !== "oops" && G.phase !== "done") return "There is nothing to skip now.";
      resume(G, rnd);
      return "";
    }
    return "That is not a move.";
  }

  function timeout(G, rnd) {
    if (G.over) return;
    if (G.phase === "ready") toPlay(G);
    else if (G.phase === "play") {
      // nobody moved for a long time (a phone in a pocket): the lowest card of all goes down by itself
      const p = here(G).filter(q => q.hand.length).sort((x, y) => x.hand[0] - y.hand[0])[0];
      log(G, "slow", { a: p.id });
      const step = G.step;
      play(G, p);
      if (!G.over && G.step === step) { go(G, "play", G.wait.who, PLAY_MS); G.wait.quiet = true; G.wait.more = 0; }
    } else resume(G, rnd);
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.left) return;
    p.left = true;
    p.hand = [];
    log(G, "left", { a: id });
    if (here(G).length < 2) return finish(G, false);
    G.ready = G.ready.filter(x => x !== id);
    G.star = G.star.filter(x => x !== id);
    G.wait.who = G.wait.who.filter(x => x !== id);
    if (G.phase === "ready" && !G.wait.who.length) toPlay(G);
    else if (G.phase === "play") settle(G);
  }

  function view(G, id) {
    const p = find(G, id);
    return {
      step: G.step, phase: G.phase, level: G.level, levels: G.levels, lives: G.lives, stars: G.stars, top: G.top,
      players: G.players.map(q => ({ id: q.id, n: q.hand.length, left: q.left, ready: G.ready.includes(q.id), star: G.star.includes(q.id) })),
      last: G.last ? JSON.parse(JSON.stringify(G.last)) : null, gift: G.gift,
      nextGift: GIFT[G.level] || null,
      wait: Object.assign({}, G.wait, { who: G.wait.who.slice() }),
      log: JSON.parse(JSON.stringify(G.log)), over: G.over, winners: G.winners.slice(),
      me: p && !p.left ? { id, hand: p.hand.slice() } : null
    };
  }

  return { start, act, view, timeout, leave };
})();
if (typeof module !== "undefined") module.exports = MindRules;
