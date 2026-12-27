/* Saboteur rules (3 to 10). No screens, network or clock. All luck comes from rnd().
   G (plain JSON):
   step, phase: role | turn | peek | roundEnd | over     round: 1..3     turn: id whose turn it is
   players: [{ id, role: digger|saboteur, hand: [cards], broken: [pick|lamp|cart], ready,
               left, gold, gain (this round's), peeks: {goalIndex: gold|stone} }] in seat order
   aside: [roles not dealt]    pile, discard: [cards]    nuggets: [1|2|3] unused gold cards
   cells: [{ x, y, card, flip, by, new }]  laid tunnel; (0,0) is the start (by null)
   goals: [{ x, y, kind: gold|stone, card, shown, flip }]  secret while not shown
   Cards: "p:NS" tunnel with joined exits, "d:NS" dead end (exits not joined), "break:pick",
          "fix:pick", "fix:pick+lamp" (repairs one of the two), "map", "cave". flip = turned 180.
   first: who began round 1    last: who played the last card    looking: goal index in peek
   reached: who reached the gold this round    won: diggers|saboteurs|nobody|null
   ms: turn time    quiet: "no limit" was chosen (3 minutes, clock hidden; see room.js)    wait: { who, ms, kind }    log: last 12 public events, n
   over, winners
   view(G,id) hides roles until roundEnd, gold until over (own total in me), hidden goals always.
*/
const SaboteurRules = (() => {
  const TOOLS = ["pick", "lamp", "cart"];
  const SIDES = [["N", 0, -1, "S"], ["E", 1, 0, "W"], ["S", 0, 1, "N"], ["W", -1, 0, "E"]];
  const TURNED = { N: "S", E: "W", S: "N", W: "E" };
  const TUNNELS = {
    "p:NS": 4, "p:EW": 3, "p:ESW": 5, "p:NES": 5, "p:NESW": 5, "p:ES": 4, "p:SW": 5,
    "d:NESW": 1, "d:ESW": 1, "d:NES": 1, "d:NS": 1, "d:EW": 1, "d:ES": 1, "d:SW": 1, "d:W": 1, "d:S": 1
  };
  const ACTIONS = {
    "break:pick": 3, "break:lamp": 3, "break:cart": 3, "fix:pick": 2, "fix:lamp": 2, "fix:cart": 2,
    "fix:pick+lamp": 1, "fix:lamp+cart": 1, "fix:pick+cart": 1, map: 6, cave: 3
  };
  // players: [saboteurs, diggers] in the role pile, one card more than players
  const ROLES = { 3: [1, 3], 4: [1, 4], 5: [2, 4], 6: [2, 5], 7: [3, 5], 8: [3, 6], 9: [3, 7], 10: [4, 7] };
  const handSize = n => (n <= 5 ? 6 : n <= 7 ? 5 : 4);

  /* What the page needs to draw a card: { type: path|dead|break|fix|map|cave, exits: "NESW" part
     (after the flip), joined, tools }. null for something that is not a card. */
  function card(c, flip) {
    if (typeof c !== "string") return null;
    const tunnel = Object.prototype.hasOwnProperty.call(TUNNELS, c);
    if (!tunnel && !Object.prototype.hasOwnProperty.call(ACTIONS, c)) return null;
    const [kind, rest] = c.split(":");
    if (tunnel) {
      const exits = flip ? "NESW".split("").filter(s => rest.includes(TURNED[s])).join("") : rest;
      return { type: kind === "p" ? "path" : "dead", exits, joined: kind === "p", tools: [] };
    }
    return { type: kind, exits: "", joined: false, tools: rest ? rest.split("+") : [] };
  }

  const key = (x, y) => x + "," + y;
  // Every face-up tunnel by position, and which of them can be reached from the start.
  function survey(cells, goals) {
    const at = new Map();
    for (const c of cells) at.set(key(c.x, c.y), { x: c.x, y: c.y, ...card(c.card, c.flip) });
    goals.forEach(g => { if (g.shown) at.set(key(g.x, g.y), { x: g.x, y: g.y, ...card(g.card, g.flip) }); });
    const reach = new Map();
    const start = at.get("0,0");
    const queue = start ? [start] : [];
    if (start) reach.set("0,0", start);
    while (queue.length) {
      const c = queue.pop();
      for (const [s, dx, dy, o] of SIDES) {
        if (!c.exits.includes(s)) continue;
        const k = key(c.x + dx, c.y + dy);
        const d = at.get(k);
        if (!d || reach.has(k) || !d.joined || !d.exits.includes(o)) continue;
        reach.set(k, d);
        queue.push(d);
      }
    }
    return { at, reach };
  }

  // Legal cells for a tunnel card, from public facts only.
  function spots(cells, goals, c, flip) {
    const info = card(c, flip);
    if (!info || (info.type !== "path" && info.type !== "dead")) return [];
    const { at, reach } = survey(cells, goals);
    const taken = new Set(goals.map(g => key(g.x, g.y)));
    const seen = new Set();
    const out = [];
    for (const r of reach.values()) {
      for (const [s, dx, dy, o] of SIDES) {
        if (!r.exits.includes(s) || !info.exits.includes(o)) continue;
        const x = r.x + dx, y = r.y + dy, k = key(x, y);
        if (seen.has(k) || at.has(k) || taken.has(k)) continue;
        seen.add(k);
        // every face-up neighbour matches; face-down goals are not in `at`
        const fits = SIDES.every(([s2, ex, ey, o2]) => {
          const n = at.get(key(x + ex, y + ey));
          return !n || n.exits.includes(o2) === info.exits.includes(s2);
        });
        if (fits) out.push({ x, y });
      }
    }
    return out;
  }

  const pick = (n, rnd) => Math.max(0, Math.min(n - 1, Math.floor(rnd() * n)));
  function shuffle(list, rnd) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = pick(i + 1, rnd);
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  const many = counts => Object.keys(counts).flatMap(c => Array(counts[c]).fill(c));
  const find = (G, id) => G.players.find(p => p.id === id);
  const here = G => G.players.filter(p => !p.left);
  function log(G, k, more) {
    G.log.push(Object.assign({ n: ++G.n, k }, more));
    if (G.log.length > 12) G.log.shift();
  }
  function go(G, phase, who, ms) {
    G.step++;
    G.phase = phase;
    G.wait = { who, ms, kind: phase };
  }
  // the next player in seat order after id who passes `ok`
  function after(G, id, ok) {
    const n = G.players.length;
    const i = G.players.findIndex(p => p.id === id);
    for (let j = 1; j <= n; j++) {
      const p = G.players[(i + j) % n];
      if (!p.left && ok(p)) return p;
    }
    return null;
  }

  function deal(G, starter, rnd) {
    const list = here(G);
    const [s, d] = ROLES[list.length];
    const roles = shuffle(Array(s).fill("saboteur").concat(Array(d).fill("digger")), rnd);
    G.pile = shuffle(many(TUNNELS).concat(many(ACTIONS)), rnd);
    G.discard = [];
    for (const p of G.players) {
      p.hand = [];
      p.broken = [];
      p.ready = false;
      p.gain = 0;
      p.peeks = {};
      p.role = null;   // whoever has left gets none
    }
    for (const p of list) {
      p.role = roles.pop();
      p.hand = G.pile.splice(0, handSize(list.length));
    }
    G.aside = roles;
    G.cells = [{ x: 0, y: 0, card: "p:NESW", flip: false, by: null, new: false }];
    const under = shuffle([["gold", "p:NESW"], ["stone", "p:ES"], ["stone", "p:SW"]], rnd);
    G.goals = under.map(([kind, c], i) => ({ x: 8, y: 2 * i - 2, kind, card: c, shown: false, flip: false }));
    G.turn = starter;
    G.last = G.looking = G.reached = G.won = null;
    log(G, "round", { v: G.round });
    go(G, "role", list.map(p => p.id), 25000);
  }

  function start(ids, opts, rnd, last) {
    const before = last && ids.indexOf(last.first);
    const first = ids[last && before >= 0 ? (before + 1) % ids.length : pick(ids.length, rnd)];
    const t = opts && opts.turn, quiet = t === 0 || t === "0" || t === "none";
    const G = {
      step: 0, phase: "role", round: 1, turn: first, first,
      players: ids.map(id => ({ id, role: "digger", hand: [], broken: [], ready: false, left: false, gold: 0, gain: 0, peeks: {} })),
      aside: [], pile: [], discard: [],
      nuggets: shuffle(many({ 1: 16, 2: 8, 3: 4 }).map(Number), rnd),
      cells: [], goals: [], last: null, looking: null, reached: null, won: null,
      ms: quiet ? 180000 : 60000, quiet,
      wait: null, log: [], n: 0, over: false, winners: []
    };
    deal(G, first, rnd);
    return G;
  }

  function finish(G) {
    const list = here(G);
    const best = Math.max(...list.map(p => p.gold));
    G.over = true;
    G.winners = list.filter(p => p.gold === best).map(p => p.id);
    G.looking = null;
    log(G, "win", { a: G.winners.slice() });
    go(G, "over", [], 0);
  }

  function endRound(G, won, rnd) {
    G.won = won;
    G.looking = null;
    const list = here(G);
    const pay = (p, v) => { p.gain += v; p.gold += v; };
    if (won === "diggers") {
      const diggers = list.filter(p => p.role === "digger");
      const drawn = G.nuggets.splice(0, diggers.length).sort((a, b) => b - a);
      // the finder first, then against turn order
      const n = G.players.length;
      const from = G.players.findIndex(p => p.id === G.reached);
      let j = 0;
      for (let k = 0; k < n && j < drawn.length; k++) {
        const p = G.players[(from - k + n) % n];
        if (!p.left && p.role === "digger") pay(p, drawn[j++]);
      }
    } else if (won === "saboteurs") {
      const bad = list.filter(p => p.role === "saboteur");
      const v = bad.length === 1 ? 4 : bad.length <= 3 ? 3 : 2;
      bad.forEach(p => pay(p, v));
    }
    log(G, "round", { v: G.round, won });
    go(G, "roundEnd", list.map(p => p.id), 30000);
  }

  // On to the next player with cards; if there is none, the round is over.
  function advance(G, rnd) {
    G.looking = null;
    const next = after(G, G.turn, p => p.hand.length > 0);
    if (!next) return endRound(G, here(G).some(p => p.role === "saboteur") ? "saboteurs" : "nobody", rnd);
    G.turn = next.id;
    go(G, "turn", [next.id], G.ms);
  }
  function begin(G, rnd) {
    const p = find(G, G.turn);
    if (p.left || !p.hand.length) return advance(G, rnd);
    go(G, "turn", [p.id], G.ms);
  }
  function nextRound(G, rnd) {
    if (G.round >= 3) return finish(G);
    G.round++;
    deal(G, after(G, G.last === null ? G.turn : G.last, () => true).id, rnd);
  }

  // Turn over every goal the tunnel has now reached.
  function uncover(G, p, placed) {
    for (let again = true; again;) {
      again = false;
      const { reach } = survey(G.cells, G.goals);
      for (let i = 0; i < G.goals.length; i++) {
        const g = G.goals[i];
        if (g.shown) continue;
        const from = SIDES.filter(([s, dx, dy, o]) => {
          const c = reach.get(key(g.x + dx, g.y + dy));
          return c && c.exits.includes(o);
        });
        if (!from.length) continue;
        g.shown = true;
        again = true;
        if (g.kind === "gold") {
          G.reached = p.id;
          log(G, "gold", { a: p.id, goal: i });
        } else {
          // turned so that it joins the card that reached it, the one just laid first
          const worth = flip => from.reduce((sum, [s, dx, dy]) =>
            sum + (card(g.card, flip).exits.includes(s) ? (g.x + dx === placed.x && g.y + dy === placed.y ? 10 : 1) : 0), 0);
          g.flip = worth(true) > worth(false);
          log(G, "stone", { a: p.id, goal: i });
        }
      }
    }
  }

  // A card left the hand: draw, remember who played.
  function played(G, p) {
    G.last = p.id;
    if (G.pile.length) p.hand.push(G.pile.shift());
  }

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object") return "That is not a move.";
    const p = find(G, id);
    if (!p || p.left) return "You are not in this game.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const t = a.t;
    if (t === "ready") {
      if (G.phase !== "role") return "Not now.";
      if (p.ready) return "";
      p.ready = true;
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) begin(G, rnd);
      return "";
    }
    if (t === "next") {
      if (G.phase !== "roundEnd") return "Not now.";
      nextRound(G, rnd);
      return "";
    }
    if (t === "done") {
      if (G.phase !== "peek" || G.turn !== id) return "Not now.";
      advance(G, rnd);
      return "";
    }
    if (!["lay", "break", "fix", "map", "cave", "discard"].includes(t)) return "That is not a move.";
    if (G.phase !== "turn" || G.turn !== id) return "It is not your turn.";
    if (!Number.isInteger(a.i) || a.i < 0 || a.i >= p.hand.length) return "You do not have that card.";
    const c = p.hand[a.i];
    const info = card(c);
    const use = () => p.hand.splice(a.i, 1)[0];

    if (t === "discard") {
      G.discard.push(use());
      played(G, p);
      log(G, "discard", { a: id });
    } else if (t === "lay") {
      if (info.type !== "path" && info.type !== "dead") return "That is not a tunnel card.";
      if (p.broken.length) return "Repair your tools before you dig.";
      if (typeof a.flip !== "boolean") return "Which way round?";
      if (!spots(G.cells, G.goals, c, a.flip).some(s => s.x === a.x && s.y === a.y)) return "That card does not fit there.";
      use();
      G.cells.forEach(o => { o.new = false; });
      const cell = { x: a.x, y: a.y, card: c, flip: a.flip, by: id, new: true };
      G.cells.push(cell);
      played(G, p);
      log(G, "lay", { a: id, x: a.x, y: a.y, card: c });
      uncover(G, p, cell);
      if (G.reached !== null) { endRound(G, "diggers", rnd); return ""; }
    } else if (t === "break" || t === "fix") {
      if (info.type !== t) return "That card does not do that.";
      const q = find(G, a.target);
      if (!q || q.left) return "Pick a player.";
      const tool = t === "break" ? info.tools[0] : a.tool;
      if (t === "break") {
        if (q === p) return "You cannot break your own tools.";
        if (q.broken.includes(tool)) return "That tool is already broken.";
        q.broken.push(tool);
      } else {
        if (!info.tools.includes(tool)) return "That card does not repair that.";
        if (!q.broken.includes(tool)) return "That tool is not broken.";
        q.broken.splice(q.broken.indexOf(tool), 1);
      }
      G.discard.push(use());
      played(G, p);
      log(G, t, { a: id, b: q.id, tool });
    } else if (t === "map") {
      if (info.type !== "map") return "That is not a map.";
      if (![0, 1, 2].includes(a.goal)) return "Pick a goal.";
      if (G.goals[a.goal].shown) return "That goal is already face up.";
      p.peeks[a.goal] = G.goals[a.goal].kind;
      G.discard.push(use());
      played(G, p);
      log(G, "map", { a: id, goal: a.goal });
      G.looking = a.goal;
      go(G, "peek", [id], 12000);
      return "";
    } else {
      if (info.type !== "cave") return "That is not a cave-in.";
      const j = G.cells.findIndex(o => o.x === a.x && o.y === a.y);
      if (j < 0 || (a.x === 0 && a.y === 0)) return "Pick a tunnel card.";
      G.discard.push(use(), G.cells.splice(j, 1)[0].card);
      played(G, p);
      log(G, "cave", { a: id, x: a.x, y: a.y });
    }
    advance(G, rnd);
    return "";
  }

  function timeout(G, rnd) {
    if (G.over) return;
    if (G.phase === "role") {
      for (const p of here(G)) p.ready = true;
      begin(G, rnd);
    } else if (G.phase === "turn") {
      const p = find(G, G.turn);
      G.discard.push(p.hand.splice(pick(p.hand.length, rnd), 1)[0]);
      played(G, p);
      log(G, "time", { a: p.id });
      advance(G, rnd);
    } else if (G.phase === "peek") advance(G, rnd);
    else nextRound(G, rnd);
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (!p || p.left || G.over) return;
    p.left = true;
    G.discard.push(...p.hand);
    p.hand = [];
    p.broken = [];
    log(G, "left", { a: id });
    if (here(G).length < 3) {
      if (G.phase !== "roundEnd") G.won = "nobody";
      return finish(G);
    }
    G.wait.who = G.wait.who.filter(x => x !== id);
    if (G.phase === "role") {
      if (!G.wait.who.length) begin(G, rnd);
    } else if ((G.phase === "turn" || G.phase === "peek") && G.turn === id) advance(G, rnd);
  }

  function view(G, id) {
    const open = G.phase === "roundEnd" || G.over;
    const V = {
      step: G.step, phase: G.phase, round: G.round, turn: G.turn,
      players: G.players.map(p => ({ id: p.id, n: p.hand.length, broken: p.broken.slice(), ready: p.ready, left: p.left, dealt: !!p.role })),
      cells: G.cells.map(c => ({ x: c.x, y: c.y, card: c.card, flip: c.flip, by: c.by, new: c.new })),
      goals: G.goals.map(g => ({
        x: g.x, y: g.y, shown: g.shown, kind: g.shown ? g.kind : null,
        card: g.shown ? g.card : null, flip: g.flip
      })),
      pile: G.pile.length, discards: G.discard.length, reached: G.reached, last: G.last,
      wait: { who: G.wait.who.slice(), ms: G.wait.ms, kind: G.wait.kind, quiet: G.quiet && G.phase === "turn" },
      log: G.log.map(e => Object.assign({}, e, Array.isArray(e.a) ? { a: e.a.slice() } : null)),
      over: G.over, winners: G.winners.slice(), me: null
    };
    if (open) {
      V.roles = {};
      for (const p of G.players) V.roles[p.id] = p.role;
      V.won = G.won;
    }
    if (G.over) {
      V.gold = {};
      for (const p of G.players) V.gold[p.id] = p.gold;
    }
    const p = find(G, id);
    if (p) {
      V.me = {
        id: p.id, role: p.role, hand: p.hand.slice(), peeks: Object.assign({}, p.peeks),
        looking: G.phase === "peek" && G.turn === id ? G.looking : null, gold: p.gold, gain: p.gain
      };
    }
    return V;
  }

  return { start, act, view, timeout, leave, spots, card, TOOLS };
})();
if (typeof module !== "undefined") module.exports = SaboteurRules;
