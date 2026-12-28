/* Ticket to Ride rules (2 to 5). No screens, network or clock. All luck comes from rnd().
   Map: TICKET_MAP from js/ticket-map.js. opts.turn: 0 | "0" | "none" = no limit on a turn (not on the first
   choice of tickets).
   Cards: red blue green yellow black white orange pink and "loco". A route's color is one of the 8 or "grey".
   G (plain JSON):
   step, phase: pick | turn | second | keep | over     turn: id of whose turn it is     first: who began
   players: [{ id, seat, hand: { color: number }, tickets: [ids], offer: [ticket ids to choose from] | null,
     trains, points (from routes), gone }] in seat order     n0: players at the start
   owner: { route id: player id }     closed: [route ids nobody can take any more]
   pile, discards: [colors]     open: 5 x color or null     tpile: [ticket ids], first = top
   togo: null, or the ids who still have a last turn (the one playing included)
   idle: turns in a row in which nothing happened (everybody: the game ends)
   final, paths: the count, once over     wait: { who, ms, kind, quiet }     log: last 12 public events { n, k, a, ... }
   Events (n is the number of the event): start a; open a, b color; blind a; wipe; claim a, r route, len, points;
   tickets a, count (kept); pass a; last a; time a (one per player who ran out); left a; win a [ids].
   Actions { t, step }: open { i, card } | blind | claim { r, color, wild } | tickets | keep { list }.
   With only locomotives: color "loco", wild = the length of the route.
*/
const TicketRules = (() => {
  const MAP = typeof TICKET_MAP !== "undefined" ? TICKET_MAP : require("./ticket-map.js");
  const COLORS = ["red", "blue", "green", "yellow", "black", "white", "orange", "pink"];
  const CARDS = COLORS.concat("loco");
  const POINTS = [0, 1, 2, 4, 7, 10, 15];
  const TIMES = { pick: 90000, turn: 75000, second: 25000, keep: 60000 };
  const QUIET_MS = 180000, TRAINS = 45, BONUS = 10;
  // the other half of a double route, if there is one
  const TWIN = MAP.routes.map(r => {
    const t = MAP.routes.find(q => q !== r && ((q.a === r.a && q.b === r.b) || (q.a === r.b && q.b === r.a)));
    return t ? t.id : -1;
  });
  const ROUTE = {}, TICKET = {};
  for (const r of MAP.routes) ROUTE[r.id] = r;
  for (const t of MAP.tickets) TICKET[t.id] = t;

  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const find = (G, id) => G.players.find(p => p.id === id);
  const here = G => G.players.filter(p => !p.gone);
  const pick = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));
  const copy = o => JSON.parse(JSON.stringify(o));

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
    const quiet = G.quiet && who.length > 0 && phase !== "pick";
    G.wait = { who, ms: quiet ? QUIET_MS : TIMES[phase] || 0, kind: phase, quiet };
  }

  /* ---------- the cards ---------- */
  function reshuffle(G, rnd) {
    if (!G.pile.length && G.discards.length) G.pile = shuffle(G.discards.splice(0), rnd);
  }
  function fill(G, rnd) {
    for (let i = 0; i < 5; i++) {
      reshuffle(G, rnd);
      if (G.open[i] === null && G.pile.length) G.open[i] = G.pile.pop();
    }
    reshuffle(G, rnd);
  }
  // after every change of the cards: an empty pile is made new, empty places are filled, three locomotives are thrown away
  function settle(G, rnd) {
    fill(G, rnd);
    const plain = list => list.filter(c => c !== "loco").length;
    for (let t = 0; t < 3; t++) {
      if (G.open.filter(c => c === "loco").length < 3 || plain(G.pile) + plain(G.discards) < 3) break;
      for (let i = 0; i < 5; i++) {
        if (G.open[i] !== null) G.discards.push(G.open[i]);
        G.open[i] = null;
      }
      log(G, "wipe");
      fill(G, rnd);
    }
  }
  const gain = (p, c) => { p.hand[c]++; };

  /* ---------- what a player may do ---------- */
  const openable = (G, second) => [0, 1, 2, 3, 4].filter(i => G.open[i] !== null && !(second && G.open[i] === "loco"));

  // all ways to pay for a route, fewest locomotives first; [] if it cannot be claimed
  function ways(G, p, r) {
    if (has(G.owner, r.id) || G.closed.includes(r.id) || p.trains < r.n) return [];
    if (TWIN[r.id] >= 0 && G.owner[TWIN[r.id]] === p.id) return [];
    const out = [], colors = r.color === "grey" ? COLORS : [r.color];
    for (let wild = 0; wild <= Math.min(r.n, p.hand.loco); wild++) {
      if (wild === r.n) out.push(["loco", wild]);
      else for (const c of colors) if (p.hand[c] >= r.n - wild) out.push([c, wild]);
    }
    return out;
  }
  const canAny = (G, p) => G.pile.length > 0 || openable(G, false).length > 0 || G.tpile.length > 0 ||
    MAP.routes.some(r => ways(G, p, r).length > 0);

  /* ---------- turns ---------- */
  // the next present player after G.turn gets the turn; who can do nothing passes by itself
  function nextTurn(G) {
    for (;;) {
      const at = find(G, G.turn).seat, n = G.players.length;
      let p;
      for (let i = 1; i <= n; i++) {
        p = G.players[(at + i) % n];
        if (!p.gone) break;
      }
      G.turn = p.id;
      if (canAny(G, p)) return go(G, "turn", [p.id]);
      log(G, "pass", { a: p.id });
      G.idle++;
      if (!countDown(G)) return;
    }
  }
  // one turn is over: false if that was the end of the game
  function countDown(G) {
    if (G.togo) G.togo = G.togo.filter(x => x !== G.turn);
    if ((G.togo && !G.togo.length) || G.idle >= here(G).length) {
      finish(G);
      return false;
    }
    return true;
  }
  function endTurn(G) {
    const p = find(G, G.turn);
    if (!G.togo && !p.gone && p.trains <= 2) {
      // everybody, this player too, has one more turn
      const n = G.players.length;
      G.togo = [];
      for (let i = 1; i <= n; i++) {
        const q = G.players[(p.seat + i) % n];
        if (!q.gone) G.togo.push(q.id);
      }
      log(G, "last", { a: p.id });
      if (G.idle >= here(G).length) return finish(G);
    } else if (!countDown(G)) return;
    nextTurn(G);
  }

  /* ---------- the count ---------- */
  function joined(G, id) {
    const up = {};
    const root = c => {
      while (up[c] !== undefined) c = up[c];
      return c;
    };
    for (const r of MAP.routes) {
      if (G.owner[r.id] !== id) continue;
      const a = root(r.a), b = root(r.b);
      if (a !== b) up[a] = b;
    }
    return t => root(TICKET[t].a) === root(TICKET[t].b);
  }
  const ticketList = (G, p) => {
    const done = joined(G, p.id);
    return p.tickets.map(t => ({ id: t, done: done(t) }));
  };

  /* The longest continuous path through these routes ([{ id, a, b, n }]): no route twice, cities may repeat.
     -> { length, routes: [ids] }. Each connected part is done on its own. With 0 or 2 cities of odd degree the
     whole part is one path. Otherwise the best path starts at an odd city, so only those are tried, after
     chains through cities with two routes are made into one, and hopeless branches are cut. */
  function longestPath(routes) {
    let edges = routes.map(r => ({ u: r.a, v: r.b, w: r.n, ids: [r.id] }));
    const at = {};
    const add = e => {
      (at[e.u] = at[e.u] || []).push(e);
      (at[e.v] = at[e.v] || []).push(e);
    };
    edges.forEach(add);
    const seen = new Set();
    let best = { length: 0, routes: [] };
    for (const start of Object.keys(at)) {
      if (seen.has(start)) continue;
      const nodes = [start], part = new Set();
      seen.add(start);
      for (let i = 0; i < nodes.length; i++) {
        for (const e of at[nodes[i]]) {
          part.add(e);
          for (const x of [e.u, e.v]) if (!seen.has(x)) {
            seen.add(x);
            nodes.push(x);
          }
        }
      }
      const list = [...part];
      const total = list.reduce((s, e) => s + e.w, 0);
      if (total <= best.length) continue;
      const found = nodes.filter(x => at[x].length % 2).length <= 2
        ? { length: total, routes: [].concat(...list.map(e => e.ids)) }
        : search(nodes, list, total);
      if (found.length > best.length) best = found;
    }
    return best;
  }
  function search(nodes, list, total) {
    const num = {};
    nodes.forEach((x, i) => { num[x] = i; });
    let E = list.map(e => ({ u: num[e.u], v: num[e.v], w: e.w, ids: e.ids }));
    // two routes through a city that has no other are used together or not at all
    for (let again = true; again;) {
      again = false;
      for (let x = 0; x < nodes.length && !again; x++) {
        const two = E.filter(e => e.u === x || e.v === x);
        if (two.length !== 2 || two.some(e => e.u === e.v) || two.reduce((s, e) => s + (e.u === x) + (e.v === x), 0) !== 2) continue;
        const [p, q] = two, far = e => (e.u === x ? e.v : e.u);
        E = E.filter(e => e !== p && e !== q);
        E.push({ u: far(p), v: far(q), w: p.w + q.w, ids: p.ids.concat(q.ids) });
        again = true;
      }
    }
    const adj = nodes.map(() => []);
    E.forEach((e, i) => {
      adj[e.u].push([i, e.v]);
      if (e.u !== e.v) adj[e.v].push([i, e.u]);
    });
    for (const a of adj) a.sort((x, y) => E[y[0]].w - E[x[0]].w);
    const odd = nodes.map((x, i) => i).filter(i => adj[i].reduce((s, [k]) => s + (E[k].u === E[k].v ? 2 : 1), 0) % 2);
    const least = Math.min(...E.map(e => e.w));
    // k odd cities: at least k/2 - 1 routes must be left out
    const top = total - Math.max(0, odd.length / 2 - 1) * least;
    const used = E.map(() => false), mark = nodes.map(() => 0), deg = nodes.map(() => 0), path = [];
    let stamp = 0, length = 0, ids = [];
    // the most that could still be added from city x: the unused routes it can reach, less what parity loses
    function bound(x) {
      stamp++;
      const queue = [x], reached = [];
      mark[x] = stamp;
      let sum = 0, odds = 0;
      for (let i = 0; i < queue.length; i++) {
        const c = queue[i];
        let d = 0;
        for (const [k, y] of adj[c]) {
          if (used[k]) continue;
          d += E[k].u === E[k].v ? 2 : 1;
          sum += E[k].u === E[k].v ? 2 * E[k].w : E[k].w;
          if (mark[y] !== stamp) {
            mark[y] = stamp;
            queue.push(y);
          }
        }
        if (d % 2) odds++;
      }
      return sum / 2 - Math.max(0, odds / 2 - 1) * least;
    }
    const tried = new Set(), bit = E.map((e, i) => 1n << BigInt(i));
    function walk(x, sum, mask) {
      if (sum > length) {
        length = sum;
        ids = path.slice();
      }
      if (length >= top) return;
      // the same routes used and standing in the same city: already tried
      const key = mask * 64n + BigInt(x);
      if (tried.has(key)) return;
      if (tried.size < 200000) tried.add(key);
      if (sum + bound(x) <= length) return;
      for (const [k, y] of adj[x]) {
        if (used[k]) continue;
        used[k] = true;
        path.push(k);
        walk(y, sum + E[k].w, mask | bit[k]);
        path.pop();
        used[k] = false;
      }
    }
    for (const x of odd) walk(x, 0, 0n);
    return { length, routes: [].concat(...ids.map(k => E[k].ids)) };
  }

  function finish(G) {
    const rows = G.players.map(p => {
      const tickets = p.gone ? [] : ticketList(G, p);
      const long = longestPath(MAP.routes.filter(r => G.owner[r.id] === p.id));
      return {
        id: p.id, gone: p.gone, routes: p.points, tickets, long,
        tix: tickets.reduce((s, t) => s + (t.done ? 1 : -1) * TICKET[t.id].pts, 0),
        done: tickets.filter(t => t.done).length
      };
    });
    const most = Math.max(0, ...rows.filter(r => !r.gone).map(r => r.long.length));
    for (const r of rows) {
      r.bonus = !r.gone && most > 0 && r.long.length === most ? BONUS : 0;
      r.total = r.routes + r.tix + r.bonus;
    }
    // points, then tickets completed, then the longest path; who left is last
    const rank = (a, b) => a.gone - b.gone || b.total - a.total || b.done - a.done || b.long.length - a.long.length;
    rows.sort(rank);
    const left = here(G);
    G.winners = left.length === 1 ? [left[0].id] : rows.filter(r => !r.gone && rank(r, rows[0]) === 0).map(r => r.id);
    G.final = rows.map(r => ({ id: r.id, routes: r.routes, tickets: r.tickets, tix: r.tix, path: r.long.length, bonus: r.bonus, total: r.total }));
    G.paths = {};
    for (const r of rows) G.paths[r.id] = r.long.routes;
    G.over = true;
    G.togo = null;
    log(G, "win", { a: G.winners.slice() });
    go(G, "over", []);
  }

  /* ---------- moves ---------- */
  function start(ids, opts, rnd, last) {
    const before = last ? ids.indexOf(last.first) : -1;
    const first = ids[before >= 0 ? (before + 1) % ids.length : pick(ids.length, rnd)];
    const t = opts && opts.turn;
    const pile = [];
    for (const c of CARDS) for (let i = 0; i < (c === "loco" ? 14 : 12); i++) pile.push(c);
    const G = {
      step: 0, phase: "pick", turn: first, first, n0: ids.length,
      players: ids.map((id, seat) => ({ id, seat, hand: {}, tickets: [], offer: null, trains: TRAINS, points: 0, gone: false })),
      owner: {}, closed: [], pile: shuffle(pile, rnd), discards: [], open: [null, null, null, null, null],
      tpile: shuffle(MAP.tickets.map(x => x.id), rnd),
      togo: null, idle: 0, final: null, paths: null,
      quiet: t === 0 || t === "0" || t === "none",
      wait: null, log: [], n: 0, over: false, winners: []
    };
    for (const p of G.players) {
      for (const c of CARDS) p.hand[c] = 0;
      for (let i = 0; i < 4; i++) gain(p, G.pile.pop());
      p.offer = G.tpile.splice(0, 3);
    }
    log(G, "start", { a: first });
    settle(G, rnd);
    go(G, "pick", ids.slice());
    return G;
  }

  function begin(G) {
    // the player before the first one "had the last turn"
    const n = G.players.length;
    G.turn = G.players[(find(G, G.first).seat + n - 1) % n].id;
    nextTurn(G);
  }

  function takeOpen(G, p, i, rnd) {
    const c = G.open[i];
    gain(p, c);
    G.open[i] = null;
    log(G, "open", { a: p.id, b: c });
    settle(G, rnd);
    took(G, c === "loco");
  }
  function takeBlind(G, p, rnd) {
    gain(p, G.pile.pop());
    log(G, "blind", { a: p.id });
    settle(G, rnd);
    took(G, false);
  }
  // one card was taken: on to the second, or the turn is over
  function took(G, loco) {
    G.idle = 0;
    if (G.phase === "turn" && !loco && (G.pile.length || openable(G, true).length)) go(G, "second", [G.turn]);
    else endTurn(G);
  }

  function claim(G, p, a, rnd) {
    if (!Number.isInteger(a.r) || !has(ROUTE, a.r)) return "There is no such route.";
    const r = ROUTE[a.r];
    if (has(G.owner, r.id)) return "That route is taken.";
    if (G.closed.includes(r.id)) return "With 2 or 3 players only one of the two routes can be used.";
    if (TWIN[r.id] >= 0 && G.owner[TWIN[r.id]] === p.id) return "You already have the other route between these cities.";
    if (p.trains < r.n) return "You do not have enough trains left.";
    if (!ways(G, p, r).some(w => w[0] === a.color && w[1] === a.wild)) return "Those cards do not pay for this route.";
    for (let i = 0; i < r.n; i++) G.discards.push(i < a.wild ? "loco" : a.color);
    p.hand.loco -= a.wild;
    if (a.color !== "loco") p.hand[a.color] -= r.n - a.wild;
    p.trains -= r.n;
    p.points += POINTS[r.n];
    G.owner[r.id] = p.id;
    if (TWIN[r.id] >= 0 && G.n0 <= 3) G.closed.push(TWIN[r.id]);
    log(G, "claim", { a: p.id, r: r.id, len: r.n, points: POINTS[r.n] });
    G.idle = 0;
    settle(G, rnd);
    endTurn(G);
    return "";
  }

  function choose(G, p, list) {
    for (const t of p.offer) if (!list.includes(t)) G.tpile.push(t);
    p.tickets.push(...p.offer.filter(t => list.includes(t)));
    p.offer = null;
    log(G, "tickets", { a: p.id, count: list.length });
  }
  const atLeast = G => Math.min(G.phase === "pick" ? 2 : 1, 3);

  function keep(G, p, a) {
    if (G.phase !== "pick" && G.phase !== "keep") return "There are no tickets to choose now.";
    const list = a.list;
    if (G.phase === "pick" && !p.offer) {
      const same = Array.isArray(list) && list.length === p.tickets.length && p.tickets.every(t => list.includes(t));
      return same ? "" : "You have already chosen.";
    }
    if (!G.wait.who.includes(p.id) || !p.offer) return "It is not your turn.";
    const min = Math.min(atLeast(G), p.offer.length);
    if (!Array.isArray(list) || list.length < min || new Set(list).size !== list.length ||
        !Array.from(list).every(t => p.offer.includes(t))) return "Keep at least " + min + " of these tickets.";
    choose(G, p, Array.from(list));
    G.idle = 0;
    if (G.phase === "keep") endTurn(G);
    else {
      G.wait.who = G.wait.who.filter(x => x !== p.id);
      if (!G.wait.who.length) begin(G);
    }
    return "";
  }

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.gone) return "You are not in this game.";
    if (a.t === "keep") return keep(G, p, a);
    if (!["open", "blind", "claim", "tickets"].includes(a.t)) return "That is not a move.";
    if (G.phase !== "turn" && G.phase !== "second") return "You cannot do that now.";
    if (G.turn !== id) return "It is not your turn.";
    const second = G.phase === "second";
    if (a.t === "open") {
      if (!Number.isInteger(a.i) || a.i < 0 || a.i > 4 || G.open[a.i] === null) return "There is no card there.";
      if (a.card !== G.open[a.i]) return "That card has just changed.";
      if (second && a.card === "loco") return "A locomotive cannot be your second card.";
      takeOpen(G, p, a.i, rnd);
      return "";
    }
    if (a.t === "blind") {
      if (!G.pile.length) return "There are no cards left in the pile.";
      takeBlind(G, p, rnd);
      return "";
    }
    if (second) return "Take your second card first.";
    if (a.t === "claim") return claim(G, p, a, rnd);
    if (!G.tpile.length) return "There are no tickets left.";
    p.offer = G.tpile.splice(0, 3);
    G.idle = 0;
    go(G, "keep", [id]);
    return "";
  }

  // the safe move for one card: from the pile, else an open one (no locomotive if there is another)
  function safeCard(G, p, rnd) {
    if (G.pile.length) takeBlind(G, p, rnd);
    else {
      const list = openable(G, G.phase === "second");
      const i = list.find(k => G.open[k] !== "loco");
      if (list.length) takeOpen(G, p, i === undefined ? list[0] : i, rnd);
      else return false;
    }
    return true;
  }
  const cheapest = list => list.reduce((b, t) => (TICKET[t].pts < TICKET[b].pts ? t : b));

  function timeout(G, rnd) {
    if (G.over) return;
    for (const id of G.wait.who) log(G, "time", { a: id });
    if (G.phase === "pick") {
      for (const id of G.wait.who) choose(G, find(G, id), find(G, id).offer.slice());
      begin(G);
      return;
    }
    const p = find(G, G.turn);
    if (G.phase === "keep") {
      choose(G, p, [cheapest(p.offer)]);
      endTurn(G);
    } else if (G.phase === "second") {
      if (!safeCard(G, p, rnd)) endTurn(G);
    } else {
      const step = G.step;
      if (!safeCard(G, p, rnd)) {      // no cards at all: the turn is passed
        log(G, "pass", { a: p.id });
        G.idle++;
        endTurn(G);
      } else if (!G.over && G.phase === "second" && G.turn === p.id && G.step === step + 1) {
        if (!safeCard(G, p, rnd)) endTurn(G);
      }
    }
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.gone) return;
    p.gone = true;
    log(G, "left", { a: id });
    for (const c of CARDS) {
      for (let i = 0; i < p.hand[c]; i++) G.discards.push(c);
      p.hand[c] = 0;
    }
    G.tpile.push(...p.tickets.splice(0));
    if (p.offer) G.tpile.push(...p.offer);
    p.offer = null;
    settle(G, rnd);
    G.idle = 0;      // the cards given back are something new: the passes before no longer say the game is stuck
    if (here(G).length < 2) return finish(G);
    if (G.togo && G.turn !== id) G.togo = G.togo.filter(x => x !== id);
    if (G.phase === "pick") {
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) begin(G);
    } else if (G.turn === id) {
      if (countDown(G)) nextTurn(G);
    } else if (G.phase === "second" && !G.pile.length && !openable(G, true).length) endTurn(G);
  }

  /* ---------- what one player sees ---------- */
  function view(G, id) {
    const p = find(G, id);
    let me = null;
    if (p && !p.gone) {
      const mine = !G.over && G.wait.who.includes(id);
      const acting = mine && (G.phase === "turn" || G.phase === "second");
      const can = { open: [], blind: false, tickets: false, claim: {} };
      if (acting) {
        can.open = openable(G, G.phase === "second");
        can.blind = G.pile.length > 0;
        if (G.phase === "turn") {
          can.tickets = G.tpile.length > 0;
          for (const r of MAP.routes) {
            const w = ways(G, p, r);
            if (w.length) can.claim[r.id] = w;
          }
        }
      }
      me = {
        id,
        hand: Object.assign({}, p.hand),
        tickets: ticketList(G, p),
        offer: p.offer ? p.offer.slice() : [],
        min: p.offer ? Math.min(atLeast(G), p.offer.length) : 0,
        can
      };
    }
    const v = {
      step: G.step, phase: G.phase, turn: G.turn,
      last: G.togo ? G.togo.length : 0,
      players: G.players.map(q => ({
        id: q.id, seat: q.seat, trains: q.trains, cards: CARDS.reduce((s, c) => s + q.hand[c], 0),
        tickets: q.tickets.length, points: q.points, gone: q.gone
      })),
      open: G.open.slice(),
      piles: { cards: G.pile.length, discards: G.discards.length, tickets: G.tpile.length },
      owner: Object.assign({}, G.owner),
      closed: G.closed.slice(),
      wait: { who: G.wait.who.slice(), ms: G.wait.ms, kind: G.wait.kind, quiet: G.wait.quiet },
      log: copy(G.log),
      over: G.over, winners: G.winners.slice(),
      me
    };
    if (G.over) {
      v.final = copy(G.final);
      v.paths = copy(G.paths);
    }
    return v;
  }

  return { start, act, view, timeout, leave, longestPath };
})();
if (typeof module !== "undefined") module.exports = TicketRules;
