/* Forbidden Island rules (2 to 4, all together). No screens, network or clock. All luck comes from
   rnd(). opts.level: "novice" | "normal" | "elite" | "legendary"; opts.turn: 0 = no limit.
   Tiles are named by their index 0..23 (position: SPOTS), cards by name: the four treasures,
   "lift" (Helicopter), "sand" (Sandbags), "rise" (Waters Rise, never in a hand).
   G (plain JSON):
   step, phase: act | draw | discard | flood | swim | over     turn: whose turn     left: actions left
   free: the Engineer's second tile is still free     flown: the Pilot has flown this turn
   players: [{ id, role, at, hand, gone }] in seat order
   tiles: [{ k: "t0".."t23", state: dry | wet | gone }] by position
   mark: water meter 1..10     toDraw: cards or floods still to come     got: treasures taken
   pile, thrown: treasure pile (top = end) and discards     floodPile, floodSeen: the same for flood cards
   back: what follows a discard     swim: { at, done: { id: to } } or null
   quiet, wait: { who, ms, kind, quiet }     log: last 12 public events { n, k, a, ... }     n
   over, won, why: { k: meter | landing | treasure | swim | left, ... }, winners
*/
const IslandRules = (() => {
  const TREASURES = ["bell", "lantern", "mask", "compass"];
  const NAMES = [
    "Bell tower", "Bell bridge", "Lighthouse", "Lantern hall", "Mask theater", "Mask market", "Compass court", "Compass cliff",
    "Helipad", "Old harbor", "Rope bridge", "Workshop", "Map room", "Post office",
    "Palm beach", "Tide pools", "Fern valley", "Hot springs", "Parrot woods", "Salt caves", "Moon gate", "Stone garden", "Crab bay", "Whale bones"
  ];
  const TILES = NAMES.map((name, i) => ({ k: "t" + i, name, treasure: i < 8 ? TREASURES[i >> 1] : null }));
  const LANDING = "t8";
  const ROLES = ["explorer", "pilot", "navigator", "engineer", "diver", "messenger"];
  const STARTS = { pilot: LANDING, diver: "t9", explorer: "t10", engineer: "t11", navigator: "t12", messenger: "t13" };
  const METER = [2, 2, 3, 3, 3, 4, 4, 5, 5];   // flood cards at marks 1 to 9
  const LAST_MARK = 10;
  const LEVELS = { novice: 1, normal: 2, elite: 3, legendary: 4 };
  const CARDS = { bell: 5, lantern: 5, mask: 5, compass: 5, rise: 3, lift: 3, sand: 2 };
  const LIMIT = 5;
  const TIMES = { act: 120000, draw: 12000, flood: 12000, discard: 30000, swim: 30000 };
  const QUIET_MS = 180000;

  // positions: rows of 2, 4, 6, 6, 4, 2 in a square of six
  const SPOTS = [[2, 3], [1, 4], [0, 5], [0, 5], [1, 4], [2, 3]]
    .flatMap(([from, to], row) => Array.from({ length: to - from + 1 }, (x, i) => [row, from + i]));
  const ALL = SPOTS.map((s, i) => i);
  const gap = (i, j) => Math.abs(SPOTS[i][0] - SPOTS[j][0]) + Math.abs(SPOTS[i][1] - SPOTS[j][1]);
  const NEXT = ALL.map(i => ALL.filter(j => gap(i, j) === 1));
  const CORNERS = ALL.map(i => ALL.filter(j => gap(i, j) === 2 &&
    Math.abs(SPOTS[i][0] - SPOTS[j][0]) === 1));

  const find = (G, id) => G.players.find(p => p.id === id);
  const here = G => G.players.filter(p => !p.gone);
  const pick = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));
  const rateOf = mark => METER[Math.min(mark, METER.length) - 1];
  const alive = (G, i) => G.tiles[i].state !== "gone";
  const landing = G => G.tiles.findIndex(t => t.k === LANDING);
  const around = (p, i) => (p.role === "explorer" ? NEXT[i].concat(CORNERS[i]) : NEXT[i]);

  function shuffle(list, rnd) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = pick(i + 1, rnd);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function log(G, k, more) {
    G.log.push(Object.assign({ n: ++G.n, k }, more));
    if (G.log.length > 12) G.log.shift();
  }
  function go(G, phase, who) {
    G.step++;
    G.phase = phase;
    const quiet = G.quiet && phase === "act";
    G.wait = { who, ms: quiet ? QUIET_MS : TIMES[phase] || 0, kind: phase, quiet };
  }
  // an empty pile is made new from its discards at once
  function refill(G, rnd) {
    if (!G.pile.length) G.pile = shuffle(G.thrown.splice(0), rnd);
    if (!G.floodPile.length) G.floodPile = shuffle(G.floodSeen.splice(0), rnd);
  }

  /* ---------- where pawns can go ---------- */

  // the Diver passes through any number of flooded or missing tiles and ends on a tile
  function dives(G, from) {
    const out = new Set(), seen = new Set([from]), todo = [from];
    while (todo.length) {
      for (const j of NEXT[todo.pop()]) {
        if (seen.has(j)) continue;
        seen.add(j);
        if (alive(G, j)) out.add(j);
        if (G.tiles[j].state !== "dry") todo.push(j);
      }
    }
    return [...out].sort((a, b) => a - b);
  }
  const moves = (G, p) => (p.role === "diver" ? dives(G, p.at) : around(p, p.at).filter(i => alive(G, i)).sort((a, b) => a - b));
  // where the Navigator may send p: one or two straight steps, no gaps
  function guided(G, p) {
    const out = new Set();
    for (const i of NEXT[p.at]) {
      if (!alive(G, i)) continue;
      out.add(i);
      for (const j of NEXT[i]) if (alive(G, j)) out.add(j);
    }
    out.delete(p.at);
    return [...out].sort((a, b) => a - b);
  }
  // where p may swim from a tile that has sunk
  function swims(G, p) {
    const open = ALL.filter(i => i !== p.at && alive(G, i));
    if (p.role === "pilot") return open;
    if (p.role === "diver") {
      const near = Math.min(...open.map(i => gap(i, p.at)));
      return open.filter(i => gap(i, p.at) === near);
    }
    return around(p, p.at).filter(i => alive(G, i)).sort((a, b) => a - b);
  }
  const shores = (G, p) => [p.at].concat(around(p, p.at)).filter(i => G.tiles[i].state === "wet").sort((a, b) => a - b);

  /* ---------- everything a player may do now (act accepts exactly this) ---------- */
  function choices(G, p) {
    const c = { move: [], fly: [], guide: {}, shore: [], give: {}, take: null, lift: null, sand: [], win: false,
      done: false, draw: false, flood: false, discard: [], swim: [] };
    if (G.over || !p || p.gone) return c;
    const awaited = G.wait.who.includes(p.id);
    if (G.phase === "swim") {              // no special cards while a sinking tile is being resolved
      if (awaited) c.swim = swims(G, p);
      return c;
    }
    if (p.hand.includes("lift")) {
      const from = {};
      for (const q of here(G)) (from[q.at] = from[q.at] || []).push(q.id);
      c.lift = { from, to: ALL.filter(i => alive(G, i)) };
      c.win = G.got.length === TREASURES.length && here(G).every(q => q.at === landing(G));
    }
    if (p.hand.includes("sand")) c.sand = ALL.filter(i => G.tiles[i].state === "wet");
    if (G.phase === "discard" && awaited) c.discard = [...new Set(p.hand)];
    if (G.phase === "draw") c.draw = awaited;
    if (G.phase === "flood") c.flood = awaited;
    if (G.phase !== "act" || G.turn !== p.id) return c;
    c.done = true;
    if (G.left > 0 || G.free) c.shore = shores(G, p);
    if (G.left <= 0) return c;
    c.move = moves(G, p);
    if (p.role === "pilot" && !G.flown) c.fly = ALL.filter(i => i !== p.at && alive(G, i));
    const cards = [...new Set(p.hand.filter(x => TREASURES.includes(x)))];
    for (const q of here(G)) {
      if (q === p) continue;
      if (p.role === "navigator") {
        const to = guided(G, q);
        if (to.length) c.guide[q.id] = to;
      }
      if (cards.length && (p.role === "messenger" || q.at === p.at)) c.give[q.id] = cards.slice();
    }
    const t = TILES[Number(G.tiles[p.at].k.slice(1))].treasure;
    if (t && !G.got.includes(t) && p.hand.filter(x => x === t).length >= 4) c.take = t;
    return c;
  }

  /* ---------- the turn ---------- */

  function end(G, won, why) {
    G.over = true;
    G.won = won;
    G.why = why;
    G.swim = null;
    G.toDraw = 0;
    G.winners = won ? here(G).map(p => p.id) : [];
    log(G, won ? "won" : "lost", why ? Object.assign({ why: why.k }, why.treasure && { card: why.treasure }, why.a && { a: why.a }) : {});
    go(G, "over", []);
  }
  // who taps the flood cards: the player on turn, or the next one if they have left
  function tapper(G) {
    const at = G.players.findIndex(p => p.id === G.turn);
    for (let i = 0; i < G.players.length; i++) {
      const p = G.players[(at + i) % G.players.length];
      if (!p.gone) return p.id;
    }
  }
  function nextTurn(G) {
    const at = G.players.findIndex(p => p.id === G.turn);
    for (let i = 1; i <= G.players.length; i++) {
      const p = G.players[(at + i) % G.players.length];
      if (p.gone) continue;
      G.turn = p.id;
      break;
    }
    G.left = 3;
    G.free = G.flown = false;
    G.toDraw = 0;
    go(G, "act", [G.turn]);
  }
  function beginDraw(G) {
    G.free = false;
    G.left = 0;
    G.toDraw = 2;
    go(G, "draw", [G.turn]);
  }
  function beginFlood(G) {
    G.free = false;
    G.left = 0;
    G.toDraw = rateOf(G.mark);
    go(G, "flood", [tapper(G)]);
  }
  // back to what was going on: "act", "draw" or "flood"
  function resume(G, to) {
    G.back = null;
    if (to === "flood") return beginFlood(G);
    if (to === "draw") return go(G, "draw", [G.turn]);
    if (G.left <= 0 && !(G.free && shores(G, find(G, G.turn)).length)) return beginDraw(G);
    go(G, "act", [G.turn]);
  }
  // the hand limit holds at once
  function limit(G, p, then) {
    if (p.hand.length <= LIMIT) return resume(G, then);
    G.back = then;
    go(G, "discard", [p.id]);
  }
  function drop(G, p, card, rnd) {
    p.hand.splice(p.hand.indexOf(card), 1);
    G.thrown.push(card);
    refill(G, rnd);
  }

  function drawCard(G, rnd) {
    const p = find(G, G.turn);
    const card = G.pile.pop();
    G.toDraw--;
    log(G, "draw", { a: p.id, card });
    if (card === "rise") {
      G.thrown.push(card);
      G.mark++;
      log(G, "rise", { v: G.mark });
      if (G.mark >= LAST_MARK) return end(G, false, { k: "meter" });
      G.floodPile.push(...shuffle(G.floodSeen.splice(0), rnd));
    } else p.hand.push(card);
    refill(G, rnd);
    limit(G, p, G.toDraw ? "draw" : "flood");
  }

  function afterWater(G) {
    if (G.toDraw > 0) go(G, "flood", [tapper(G)]);
    else nextTurn(G);
  }

  function floodCard(G, rnd) {
    const i = G.floodPile.pop();
    const tile = G.tiles[i];
    G.toDraw--;
    if (tile.state === "dry") {
      tile.state = "wet";
      G.floodSeen.push(i);
      log(G, "wet", { at: i });
      refill(G, rnd);
      return afterWater(G);
    }
    tile.state = "gone";                  // its card leaves the game
    log(G, "sink", { at: i });
    refill(G, rnd);
    if (tile.k === LANDING) return end(G, false, { k: "landing", at: i });
    const t = TILES[Number(tile.k.slice(1))].treasure;
    if (t && !G.got.includes(t) && G.tiles.every((x, j) => TILES[Number(x.k.slice(1))].treasure !== t || !alive(G, j))) {
      return end(G, false, { k: "treasure", treasure: t });
    }
    const on = here(G).filter(p => p.at === i);
    if (!on.length) return afterWater(G);
    const stuck = on.find(p => !swims(G, p).length);
    if (stuck) return end(G, false, { k: "swim", a: stuck.id, at: i });
    G.swim = { at: i, done: {} };
    go(G, "swim", on.map(p => p.id));
  }

  function swimTo(G, p, to) {
    p.at = to;
    G.swim.done[p.id] = to;
    G.wait.who = G.wait.who.filter(x => x !== p.id);
    log(G, "swim", { a: p.id, at: to });
    if (!G.wait.who.length) {
      G.swim = null;
      afterWater(G);
    }
  }

  /* ---------- the five functions ---------- */

  function start(ids, opts, rnd) {
    const level = opts && Object.prototype.hasOwnProperty.call(LEVELS, opts.level) ? opts.level : "novice";
    const t = opts && opts.turn;
    const tiles = shuffle(TILES.map(x => x.k), rnd).map(k => ({ k, state: "dry" }));
    const floodPile = shuffle(ALL.slice(), rnd), floodSeen = [];
    for (let i = 0; i < 6; i++) {
      const at = floodPile.pop();
      tiles[at].state = "wet";
      floodSeen.push(at);
    }
    const roles = shuffle(ROLES.slice(), rnd);
    // dealt before the Waters Rise cards go in, which is the same as swapping them back
    const pile = shuffle(Object.keys(CARDS).filter(c => c !== "rise").flatMap(c => Array(CARDS[c]).fill(c)), rnd);
    const players = ids.map((id, i) => ({ id, role: roles[i], at: tiles.findIndex(x => x.k === STARTS[roles[i]]),
      hand: [pile.pop(), pile.pop()], gone: false }));
    pile.push(...Array(CARDS.rise).fill("rise"));
    shuffle(pile, rnd);
    const G = {
      step: 0, phase: "act", turn: ids[pick(ids.length, rnd)], left: 3, free: false, flown: false,
      players, tiles, mark: LEVELS[level], toDraw: 0, got: [],
      pile, thrown: [], floodPile, floodSeen, back: null, swim: null,
      quiet: t === 0 || t === "0" || t === "none",
      wait: null, log: [], n: 0, over: false, won: false, why: null, winners: []
    };
    log(G, "start", { a: G.turn });
    go(G, "act", [G.turn]);
    return G;
  }

  const NO = "You cannot do that now.";
  const has = (o, k) => (typeof k === "string" || Number.isInteger(k)) && Object.prototype.hasOwnProperty.call(o, k);

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.gone) return "You are not in this game.";
    const c = choices(G, p);
    // a swim sent twice does nothing
    if (a.t === "swim" && G.swim && has(G.swim.done, id)) return G.swim.done[id] === a.to ? "" : "You have already swum.";

    // an action of the turn that costs one of the three
    const spend = (k, more) => {
      G.left--;
      G.free = false;
      log(G, k, Object.assign({ a: id }, more));
    };

    switch (a.t) {
      case "move":
        if (!c.move.includes(a.to)) return "You cannot move there.";
        p.at = a.to;
        spend("move", { at: a.to });
        resume(G, "act");
        return "";
      case "fly":
        if (!c.fly.includes(a.to)) return "You cannot fly there now.";
        p.at = a.to;
        G.flown = true;
        spend("fly", { at: a.to });
        resume(G, "act");
        return "";
      case "guide":
        if (!has(c.guide, a.id) || !c.guide[a.id].includes(a.to)) return "You cannot move them there.";
        find(G, a.id).at = a.to;
        spend("guide", { b: a.id, at: a.to });
        resume(G, "act");
        return "";
      case "shore":
        if (!c.shore.includes(a.at)) return "You cannot shore up that tile.";
        G.tiles[a.at].state = "dry";
        if (G.free) G.free = false;
        else {
          G.left--;
          G.free = p.role === "engineer";
        }
        log(G, "shore", { a: id, at: a.at });
        resume(G, "act");
        return "";
      case "give":
        if (!has(c.give, a.id) || !c.give[a.id].includes(a.card)) return "You cannot give that card to them.";
        p.hand.splice(p.hand.indexOf(a.card), 1);
        find(G, a.id).hand.push(a.card);
        spend("give", { b: a.id, card: a.card });
        limit(G, find(G, a.id), "act");
        return "";
      case "take": {
        const t = c.take;
        if (!t) return "You cannot take a treasure here.";
        for (let i = 0; i < 4; i++) drop(G, p, t, rnd);
        G.got.push(t);
        spend("take", { card: t });
        resume(G, "act");
        return "";
      }
      case "done":
        if (!c.done) return NO;
        beginDraw(G);
        return "";
      case "draw":
        if (!c.draw) return NO;
        drawCard(G, rnd);
        return "";
      case "flood":
        if (!c.flood) return NO;
        floodCard(G, rnd);
        return "";
      case "discard":
        if (!c.discard.includes(a.card)) return "You cannot throw that away now.";
        drop(G, p, a.card, rnd);
        log(G, "throw", { a: id, card: a.card });
        limit(G, p, G.back);
        return "";
      case "swim":
        if (!c.swim.includes(a.to)) return "You cannot swim there.";
        swimTo(G, p, a.to);
        return "";
      case "lift": {
        if (!c.lift || !has(c.lift.from, a.from) || !Number.isInteger(a.from)) return "You cannot fly from there.";
        if (!c.lift.to.includes(a.to) || a.to === a.from) return "You cannot fly there.";
        const who = a.who, on = c.lift.from[a.from];
        if (!Array.isArray(who) || !who.length || new Set(who).size !== who.length ||
            !Array.from(who).every(x => on.includes(x))) return "Pick who flies.";
        for (const x of who) find(G, x).at = a.to;
        drop(G, p, "lift", rnd);
        log(G, "lift", { a: id, from: a.from, at: a.to, who: Array.from(who) });
        special(G);
        return "";
      }
      case "sand":
        if (!c.sand.includes(a.at)) return "You cannot use Sandbags there.";
        G.tiles[a.at].state = "dry";
        drop(G, p, "sand", rnd);
        log(G, "sand", { a: id, at: a.at });
        special(G);
        return "";
      case "leaveIsland":
        if (!c.win) return "You cannot fly off yet.";
        drop(G, p, "lift", rnd);
        end(G, true, null);
        return "";
    }
    return "That is not a move.";
  }

  // a special card keeps phase and turn; only if it ends a discard does the game go on
  function special(G) {
    if (G.phase === "discard" && find(G, G.wait.who[0]).hand.length <= LIMIT) resume(G, G.back);
    else G.step++;
  }

  function timeout(G, rnd) {
    if (G.over) return;
    log(G, "time");
    if (G.phase === "act") beginDraw(G);
    else if (G.phase === "draw") drawCard(G, rnd);
    else if (G.phase === "flood") floodCard(G, rnd);
    else if (G.phase === "discard") {
      const p = find(G, G.wait.who[0]);
      const plain = p.hand.filter(c => TREASURES.includes(c));
      const list = plain.length ? plain : p.hand;
      const count = c => p.hand.filter(x => x === c).length;
      const card = list.reduce((best, c) => (count(c) < count(best) ? c : best));
      drop(G, p, card, rnd);
      log(G, "throw", { a: p.id, card });
      limit(G, p, G.back);
    } else {
      for (const id of G.wait.who.slice()) {
        const p = find(G, id), all = swims(G, p), dry = all.filter(i => G.tiles[i].state === "dry");
        const list = dry.length ? dry : all;
        swimTo(G, p, list[pick(list.length, rnd)]);
      }
    }
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.gone) return;
    p.gone = true;
    G.thrown.push(...p.hand.splice(0));
    refill(G, rnd);
    log(G, "left", { a: id });
    if (here(G).length < 2) return end(G, false, { k: "left", a: id });
    const turn = G.turn === id, awaited = G.wait.who.includes(id);
    if (G.phase === "act" || G.phase === "draw") {
      if (turn) beginFlood(G);
    } else if (G.phase === "discard") {
      if (turn) G.back = "flood";
      if (awaited) resume(G, G.back);
    } else if (G.phase === "flood") {
      if (awaited) go(G, "flood", [tapper(G)]);
    } else if (awaited) {
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) {
        G.swim = null;
        afterWater(G);
      }
    }
  }

  function view(G, id) {
    const p = find(G, id);
    return {
      step: G.step, phase: G.phase, turn: G.turn, left: G.left, free: G.free,
      players: G.players.map(q => ({ id: q.id, role: q.role, at: q.gone ? null : q.at, hand: q.hand.slice(), gone: q.gone })),
      tiles: G.tiles.map(t => ({ k: t.k, state: t.state })),
      mark: G.mark, rate: rateOf(G.mark), toDraw: G.toDraw, got: G.got.slice(),
      piles: { treasure: G.pile.length, flood: G.floodPile.length },
      thrown: G.thrown.slice(), floodSeen: G.floodSeen.slice(),
      over: G.over, won: G.won, why: G.why && Object.assign({}, G.why), winners: G.winners.slice(),
      wait: { who: G.wait.who.slice(), ms: G.wait.ms, kind: G.wait.kind, quiet: G.wait.quiet },
      log: JSON.parse(JSON.stringify(G.log)),
      me: p && !p.gone ? { id, can: choices(G, p) } : null
    };
  }

  return { start, act, view, timeout, leave,
    TREASURES, TILES, SPOTS, LANDING, ROLES, STARTS, METER, LAST_MARK, LEVELS, CARDS, LIMIT };
})();
if (typeof module !== "undefined") module.exports = IslandRules;
