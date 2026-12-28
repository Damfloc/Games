/* Catan rules (3 or 4; Catan book, 5th edition). No screens, network or clock. All luck comes from
   rnd(). opts.turn: 0 = no limit.
   Board (fixed tables, also for the page; unit = a tile's side length, y downwards):
     TILES[19] { x, y, corners (6, clockwise from the top), near: [tiles] }  rows of 3, 4, 5, 4, 3
     CORNERS[54] { x, y, tiles, corners, edges }     EDGES[72] { x, y, corners: [a, b] }
     HARBORS[9] [corner, corner]     WIDTH, HEIGHT
   G (plain JSON):
   step, phase: place | roll | toss | robber | main | over
   order (ids, first player first), turn (id), turnNo, setup: { list, i, want: "town"|"road", at }
   players: [{ id, seat, hand {kind: n}, dev [{ k, turn bought }], knights, roads, towns, cities (left), gone }]
   tiles [{ kind, num }], harbors [{ at, kind: resource | "any" }], robber (tile), towns { corner: { id, city } },
   roads { edge: id }, bank {kind: n}, deck (top = end), out (development cards out of the game)
   dice, gain { id: {kind: n} }, stole { by, from, card }, toss { id: how many }, back (phase after the robber)
   played (a development card this turn), free (roads still to place), offer, offers (this turn), offerN
   army, longest, wait: { who, ms, kind, quiet, more }, log, n, over, winners
   wait.more counts the deals, buildings and purchases of a step: room.js should then put the clock
   back to at least MORE_MS. The step stays, so that answers to an offer are not refused.
   An offer is { n, give, get, answers: { id: "no" | { give, get, yes } } }; give and get in an answer
     are the answerer's: what they hand over and what they want. A deal may repeat them (give, get); it is
     then refused if the answer has changed since.
*/
const CatanRules = (() => {
  const KINDS = ["lumber", "wool", "grain", "brick", "ore"];
  const LAND = { forest: "lumber", pasture: "wool", fields: "grain", hills: "brick", mountains: "ore", desert: null };
  const COST = {
    road: { brick: 1, lumber: 1 },
    town: { brick: 1, lumber: 1, wool: 1, grain: 1 },
    city: { ore: 3, grain: 2 },
    dev: { ore: 1, wool: 1, grain: 1 }
  };
  const SUPPLY = { roads: 15, towns: 5, cities: 4 };
  const BANK = 19;
  const DECK = { knight: 14, vp: 5, roads: 2, plenty: 2, mono: 2 };
  const NUMBERS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  const TERRAIN = ["forest", "forest", "forest", "forest", "pasture", "pasture", "pasture", "pasture",
    "fields", "fields", "fields", "fields", "hills", "hills", "hills", "mountains", "mountains", "mountains", "desert"];
  const HARBOR_KINDS = ["any", "any", "any", "any"].concat(KINDS);
  const DOTS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  const TIMES = { place: 60000, roll: 20000, toss: 45000, robber: 45000, main: 120000 };
  const QUIET_MS = 180000, MORE_MS = 30000, MAX_OFFERS = 6, WIN = 10;

  /* ---------- the board, from hexagon coordinates ---------- */
  const { TILES, CORNERS, EDGES, HARBORS, WIDTH, HEIGHT } = (() => {
    // whole numbers first: across in half tile widths, down in half sides
    const hex = [];
    [3, 4, 5, 4, 3].forEach((len, r) => {
      for (let i = 0; i < len; i++) hex.push({ x: 6 - len + 2 * i, y: 3 * r + 2 });
    });
    const around = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]];
    const at = h => around.map(d => [h.x + d[0], h.y + d[1]]);
    const points = new Map();
    for (const h of hex) for (const p of at(h)) points.set(p.join(), p);
    const sorted = [...points.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const index = new Map(sorted.map((p, i) => [p.join(), i]));
    const round = v => Math.round(v * 10000) / 10000;
    const real = (x, y) => ({ x: round(x * Math.sqrt(3) / 2), y: round(y / 2) });

    const tiles = hex.map(h => Object.assign(real(h.x, h.y), { corners: at(h).map(p => index.get(p.join())), near: [] }));
    const pairs = new Map();
    for (const t of tiles) t.corners.forEach((a, i) => {
      const b = t.corners[(i + 1) % 6], pair = a < b ? [a, b] : [b, a];
      pairs.set(pair.join(), pair);
    });
    const mid = e => [(sorted[e[0]][0] + sorted[e[1]][0]) / 2, (sorted[e[0]][1] + sorted[e[1]][1]) / 2];
    const edges = [...pairs.values()].sort((a, b) => mid(a)[1] - mid(b)[1] || mid(a)[0] - mid(b)[0])
      .map(e => Object.assign(real(...mid(e)), { corners: e }));
    const corners = sorted.map(p => Object.assign(real(p[0], p[1]), { tiles: [], corners: [], edges: [] }));
    tiles.forEach((t, i) => t.corners.forEach(c => corners[c].tiles.push(i)));
    edges.forEach((e, i) => {
      const [a, b] = e.corners;
      corners[a].corners.push(b);
      corners[b].corners.push(a);
      corners[a].edges.push(i);
      corners[b].edges.push(i);
    });
    tiles.forEach((t, i) => {
      t.near = tiles.map((u, j) => j).filter(j => j !== i && tiles[j].corners.filter(c => t.corners.includes(c)).length === 2);
    });
    // harbors: around the coast from the upper left, three or four edges apart
    const middle = real(5, 8);
    const coast = edges.filter(e => e.corners.map(c => corners[c].tiles).reduce((x, y) => x.filter(t => y.includes(t))).length === 1)
      .sort((a, b) => Math.atan2(a.y - middle.y, a.x - middle.x) - Math.atan2(b.y - middle.y, b.x - middle.x));
    const harbors = [0, 3, 6, 10, 13, 16, 20, 23, 26].map(i => coast[i].corners.slice());
    return { TILES: tiles, CORNERS: corners, EDGES: edges, HARBORS: harbors, WIDTH: real(10, 16).x, HEIGHT: 8 };
  })();

  /* ---------- small helpers ---------- */
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const find = (G, id) => G.players.find(p => p.id === id);
  const here = G => G.players.filter(p => !p.gone);
  const pick = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));
  const copy = o => JSON.parse(JSON.stringify(o));
  const total = hand => KINDS.reduce((s, k) => s + (hand[k] || 0), 0);
  const holds = (p, cards) => KINDS.every(k => p.hand[k] >= (cards[k] || 0));
  const none = () => ({ lumber: 0, wool: 0, grain: 0, brick: 0, ore: 0 });
  const range = n => Array.from({ length: n }, (x, i) => i);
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
    const quiet = G.quiet && phase !== "over";
    G.wait = { who, ms: phase === "over" ? 0 : quiet ? QUIET_MS : TIMES[phase], kind: phase, quiet, more: 0 };
  }
  function pay(G, p, cards) {
    for (const k of KINDS) {
      p.hand[k] -= cards[k] || 0;
      G.bank[k] += cards[k] || 0;
    }
  }
  function give(G, p, kind, n) {
    G.bank[kind] -= n;
    p.hand[kind] += n;
  }

  /* ---------- the island ---------- */
  const dots = (tiles, c) => CORNERS[c].tiles.reduce((s, t) => s + (DOTS[tiles[t].num] || 0), 0);
  function fair(tiles) {
    const red = n => n === 6 || n === 8;
    return tiles.every((t, i) => !t.num || TILES[i].near.every(j => {
      const n = tiles[j].num;
      return n !== t.num && !(red(t.num) && red(n));
    })) && range(54).every(c => dots(tiles, c) <= 13);
  }
  function island(rnd) {
    const kinds = shuffle(TERRAIN.slice(), rnd);
    for (let t = 0; ; t++) {
      const nums = shuffle(NUMBERS.slice(), rnd);
      const tiles = kinds.map(kind => ({ kind, num: kind === "desert" ? 0 : nums.pop() }));
      if (fair(tiles)) return tiles;
      if (t % 200 === 199) shuffle(kinds, rnd);
    }
  }

  /* ---------- what is allowed ---------- */
  const townSpots = G => range(54).filter(c => !G.towns[c] && CORNERS[c].corners.every(d => !G.towns[d]));
  const myTowns = (G, id) => townSpots(G).filter(c => CORNERS[c].edges.some(e => G.roads[e] === id));
  function roadSpots(G, id) {
    const reaches = c => {
      const b = G.towns[c];
      return b ? b.id === id : CORNERS[c].edges.some(e => G.roads[e] === id);
    };
    return range(72).filter(e => !has(G.roads, e) && EDGES[e].corners.some(reaches));
  }
  const robTargets = (G, id, tile) => G.players.filter(p => p.id !== id && !p.gone && total(p.hand) > 0 &&
    TILES[tile].corners.some(c => G.towns[c] && G.towns[c].id === p.id)).map(p => p.id);
  function rate(G, id, kind) {
    const at = h => h.at.some(c => G.towns[c] && G.towns[c].id === id);
    return G.harbors.some(h => h.kind === kind && at(h)) ? 2 : G.harbors.some(h => h.kind === "any" && at(h)) ? 3 : 4;
  }
  const playable = (G, p, k) => !G.played && p.dev.some(d => d.k === k && d.turn !== G.turnNo);

  // everything the board and the buttons need to know about one player; act() asks this too
  function choices(G, p) {
    const can = {
      put: [], road: [], town: [], city: [], buy: false, rob: {}, rates: {},
      roll: false, end: false, offer: false, answer: false, yes: false,
      knight: false, roads: false, plenty: false, mono: false
    };
    if (G.over || !p || p.gone) return can;
    for (const k of KINDS) can.rates[k] = rate(G, p.id, k);
    const mine = G.turn === p.id;
    if (!mine) {
      if (G.phase === "main" && G.offer) {
        can.answer = true;
        const { give: g, get } = G.offer;
        can.yes = total(g) > 0 && total(get) > 0 && holds(p, get);
      }
      return can;
    }
    if (G.phase === "place") {
      if (G.setup.want === "town") can.put = townSpots(G);
      else can.road = CORNERS[G.setup.at].edges.filter(e => !has(G.roads, e));
    } else if (G.phase === "robber") {
      for (let t = 0; t < 19; t++) if (t !== G.robber) can.rob[t] = robTargets(G, p.id, t);
    } else if (G.phase === "roll" || G.phase === "main") {
      if (G.free > 0) {
        can.road = roadSpots(G, p.id);
        return can;
      }
      can.knight = playable(G, p, "knight");
      can.roads = playable(G, p, "roads") && p.roads > 0 && roadSpots(G, p.id).length > 0;
      can.plenty = playable(G, p, "plenty") && total(G.bank) > 0;
      can.mono = playable(G, p, "mono");
      if (G.phase === "roll") can.roll = true;
      else {
        can.end = true;
        can.offer = G.offers < MAX_OFFERS;
        if (p.roads > 0 && holds(p, COST.road)) can.road = roadSpots(G, p.id);
        if (p.towns > 0 && holds(p, COST.town)) can.town = myTowns(G, p.id);
        if (p.cities > 0 && holds(p, COST.city)) can.city = range(54).filter(c => G.towns[c] && G.towns[c].id === p.id && !G.towns[c].city);
        can.buy = G.deck.length > 0 && holds(p, COST.dev);
      }
    }
    return can;
  }

  /* ---------- longest road, largest army, points ---------- */
  // the longest line of one player's roads: no road twice, not through another player's building
  function roadLength(G, id) {
    const own = range(72).filter(e => G.roads[e] === id);
    const used = new Set();
    let best = 0;
    const walk = (c, len) => {
      if (len > best) best = len;
      if (len && G.towns[c] && G.towns[c].id !== id) return;
      for (const e of CORNERS[c].edges) {
        if (G.roads[e] !== id || used.has(e)) continue;
        used.add(e);
        const [a, b] = EDGES[e].corners;
        walk(a === c ? b : a, len + 1);
        used.delete(e);
      }
    };
    for (const c of new Set(own.flatMap(e => EDGES[e].corners))) walk(c, 0);
    return best;
  }
  // the holder keeps it while nobody has more; else the only one with the most, if that is enough
  function holder(G, now, count, least) {
    const list = here(G).map(p => [p.id, count(p)]);
    const most = Math.max(0, ...list.map(x => x[1]));
    if (most < least) return null;
    const top = list.filter(x => x[1] === most).map(x => x[0]);
    return top.includes(now) ? now : top.length === 1 ? top[0] : null;
  }
  function awards(G) {
    const longest = holder(G, G.longest, p => roadLength(G, p.id), 5);
    if (longest !== G.longest) log(G, "longest", { a: longest });
    G.longest = longest;
    const army = holder(G, G.army, p => p.knights, 3);
    if (army !== G.army) log(G, "army", { a: army });
    G.army = army;
  }
  const points = (G, id) => Object.values(G.towns).reduce((s, t) => s + (t.id === id ? (t.city ? 2 : 1) : 0), 0) +
    (G.army === id ? 2 : 0) + (G.longest === id ? 2 : 0);
  const hidden = p => p.dev.filter(d => d.k === "vp").length;

  function finish(G, winners) {
    G.over = true;
    G.winners = winners;
    G.offer = null;
    G.free = 0;
    G.toss = {};
    log(G, "win", { a: winners[0] || null });
    go(G, "over", []);
  }
  // ten points on your own turn win at once
  function checkWin(G) {
    if (G.over || G.phase === "place") return;
    const p = find(G, G.turn);
    if (p && !p.gone && points(G, p.id) + hidden(p) >= WIN) finish(G, [p.id]);
  }

  /* ---------- the course of the game ---------- */
  function start(ids, opts, rnd, last) {
    const first = pick(ids.length, rnd);
    const order = ids.slice(first).concat(ids.slice(0, first));
    const tiles = island(rnd);
    const kinds = shuffle(HARBOR_KINDS.slice(), rnd);
    const t = opts && opts.turn;
    const G = {
      step: 0, phase: "place", order, turn: order[0], turnNo: 0,
      setup: { list: order.concat(order.slice().reverse()), i: 0, want: "town", at: null },
      players: ids.map((id, seat) => ({ id, seat, hand: none(), dev: [], knights: 0,
        roads: SUPPLY.roads, towns: SUPPLY.towns, cities: SUPPLY.cities, gone: false })),
      tiles, harbors: HARBORS.map((at, i) => ({ at: at.slice(), kind: kinds[i] })),
      robber: tiles.findIndex(x => x.kind === "desert"), towns: {}, roads: {},
      bank: { lumber: BANK, wool: BANK, grain: BANK, brick: BANK, ore: BANK },
      deck: shuffle(Object.keys(DECK).flatMap(k => Array(DECK[k]).fill(k)), rnd), out: [],
      dice: null, gain: {}, stole: null, toss: {}, back: "main", played: false, free: 0,
      offer: null, offers: 0, offerN: 0, army: null, longest: null,
      quiet: t === 0 || t === "0" || t === "none",
      wait: null, log: [], n: 0, over: false, winners: []
    };
    log(G, "start", { a: order[0] });
    go(G, "place", [order[0]]);
    return G;
  }

  function begin(G) {
    G.turnNo++;
    G.played = false;
    G.free = 0;
    G.offer = null;
    G.offers = 0;
    G.stole = null;
    G.dice = null;
    G.gain = {};
    G.toss = {};
    go(G, "roll", [G.turn]);
    checkWin(G);
  }
  // the next player at or after place i of the order
  function seatFrom(G, i) {
    for (let k = 0; k < G.order.length; k++) {
      const id = G.order[(i + k) % G.order.length];
      if (!find(G, id).gone) return id;
    }
    return G.order[0];
  }
  function nextTurn(G) {
    log(G, "end", { a: G.turn });
    G.turn = seatFrom(G, G.order.indexOf(G.turn) + 1);
    begin(G);
  }
  function setupNext(G) {
    const s = G.setup;
    do s.i++; while (s.i < s.list.length && find(G, s.list[s.i]).gone);
    s.want = "town";
    s.at = null;
    if (s.i >= s.list.length) {
      G.turn = seatFrom(G, 0);
      return begin(G);
    }
    G.turn = s.list[s.i];
    go(G, "place", [G.turn]);
  }

  function putTown(G, p, c) {
    G.towns[c] = { id: p.id, city: false };
    p.towns--;
    log(G, "town", { a: p.id, at: c });
  }
  function putRoad(G, p, e) {
    G.roads[e] = p.id;
    p.roads--;
    log(G, "road", { a: p.id, at: e });
  }
  function setupTown(G, p, c) {
    G.towns[c] = { id: p.id, city: false };
    p.towns--;
    log(G, "put", { a: p.id, at: c });
    G.gain = {};
    if (G.setup.i >= G.order.length) {          // the second settlement pays
      const got = {};
      for (const t of CORNERS[c].tiles) {
        const kind = LAND[G.tiles[t].kind];
        if (!kind) continue;
        give(G, p, kind, 1);
        got[kind] = (got[kind] || 0) + 1;
      }
      G.gain = { [p.id]: got };
      log(G, "gain", { v: copy(G.gain) });
    }
    G.setup.want = "road";
    G.setup.at = c;
    go(G, "place", [p.id]);
  }

  function roll(G, rnd) {
    const a = 1 + pick(6, rnd), b = 1 + pick(6, rnd);
    G.dice = [a, b];
    G.gain = {};
    log(G, "roll", { a: G.turn, v: [a, b] });
    if (a + b === 7) {
      G.toss = {};
      for (const p of here(G)) if (total(p.hand) > 7) G.toss[p.id] = Math.floor(total(p.hand) / 2);
      const who = Object.keys(G.toss);
      G.back = "main";
      return who.length ? go(G, "toss", who) : go(G, "robber", [G.turn]);
    }
    const owed = {};                            // kind -> { id: n }
    G.tiles.forEach((tile, t) => {
      const kind = LAND[tile.kind];
      if (!kind || tile.num !== a + b || t === G.robber) return;
      for (const c of TILES[t].corners) {
        const town = G.towns[c];
        if (!town || find(G, town.id).gone) continue;
        owed[kind] = owed[kind] || {};
        owed[kind][town.id] = (owed[kind][town.id] || 0) + (town.city ? 2 : 1);
      }
    });
    for (const kind of Object.keys(owed)) {
      const ids = Object.keys(owed[kind]);
      const sum = ids.reduce((s, id) => s + owed[kind][id], 0);
      if (sum > G.bank[kind] && ids.length > 1) continue;
      for (const id of ids) {
        const n = Math.min(owed[kind][id], G.bank[kind]);
        if (!n) continue;
        give(G, find(G, id), kind, n);
        (G.gain[id] = G.gain[id] || {})[kind] = n;
      }
    }
    if (Object.keys(G.gain).length) log(G, "gain", { v: copy(G.gain) });
    go(G, "main", [G.turn]);
  }

  function tossed(G, p, cards) {
    pay(G, p, cards);
    log(G, "toss", { a: p.id, v: total(cards) });
    delete G.toss[p.id];
    G.wait.who = G.wait.who.filter(x => x !== p.id);
    if (!G.wait.who.length) afterToss(G);
  }
  function afterToss(G) {
    if (find(G, G.turn).gone) return nextTurn(G);
    go(G, "robber", [G.turn]);
  }

  function rob(G, p, tile, from, rnd) {
    G.robber = tile;
    log(G, "rob", { a: p.id, b: from, at: tile });
    if (from) {
      const v = find(G, from);
      let i = pick(total(v.hand), rnd);
      const card = KINDS.find(k => (i -= v.hand[k]) < 0);
      v.hand[card]--;
      p.hand[card]++;
      G.stole = { by: p.id, from, card };
    }
    go(G, G.back, [G.turn]);
  }

  /* ---------- moves ---------- */
  // { kind: n } from another phone, without the zeros; null if it is anything else
  function bag(o) {
    if (!o || typeof o !== "object" || Array.isArray(o)) return null;
    const out = {};
    for (const k of Object.keys(o)) {
      const n = o[k];
      if (!KINDS.includes(k) || !Number.isInteger(n) || n < 0 || n > BANK) return null;
      if (n) out[k] = n;
    }
    return out;
  }
  const overlap = (a, b) => KINDS.some(k => a[k] && b[k]);
  const same = (a, b) => KINDS.every(k => (a[k] || 0) === (b[k] || 0));

  function answer(G, p, a) {
    if (G.phase !== "main" || !G.offer || a.n !== G.offer.n) return "That offer is gone.";
    if (p.id === G.turn) return "This is your own offer.";
    let said;
    if (a.give !== undefined || a.get !== undefined) {
      const g = bag(a.give), get = bag(a.get);
      if (!g || !get) return "That is not an offer.";
      if (!total(g) || !total(get)) return "A trade needs cards from both sides.";
      if (overlap(g, get)) return "Not the same resource on both sides.";
      if (!holds(p, g)) return "You don’t have those cards.";
      said = { give: g, get, yes: false };
    } else if (a.yes === true) {
      const o = G.offer;
      if (!total(o.give) || !total(o.get)) return "Say what you would trade.";
      if (!holds(p, o.get)) return "You don’t have those cards.";
      said = { give: copy(o.get), get: copy(o.give), yes: true };
    } else if (a.yes === false) said = "no";
    else return "Say yes or no.";
    G.offer.answers[p.id] = said;
    return "";
  }

  function deal(G, p, a) {
    if (!G.offer || a.n !== G.offer.n) return "That offer is gone.";
    if (typeof a.with !== "string" || !has(G.offer.answers, a.with)) return "They have not answered.";
    const x = G.offer.answers[a.with], q = find(G, a.with);
    if (x === "no") return "They said no.";
    // give and get, when sent, are the answer as the player saw it: one changed on the way is not taken
    if (a.give !== undefined || a.get !== undefined) {
      const g = bag(a.give), get = bag(a.get);
      if (!g || !get || !same(g, x.give) || !same(get, x.get)) return "They changed their answer.";
    }
    if (!holds(p, x.get)) return "You don’t have those cards.";
    if (!holds(q, x.give)) return "They no longer have those cards.";
    for (const k of KINDS) {
      const d = (x.give[k] || 0) - (x.get[k] || 0);
      p.hand[k] += d;
      q.hand[k] -= d;
    }
    log(G, "deal", { a: p.id, b: q.id, give: x.get, get: x.give });
    G.offer = null;
    G.wait.more++;
    return "";
  }

  function move(G, p, a, rnd) {
    if (a.t === "answer") return answer(G, p, a);
    if (a.t === "toss") {
      if (G.phase !== "toss") return "There is nothing to throw away now.";
      if (!has(G.toss, p.id)) return "";          // thrown away already
      const cards = bag(a.cards);
      if (!cards || total(cards) !== G.toss[p.id]) return "Choose " + G.toss[p.id] + " cards.";
      if (!holds(p, cards)) return "You don’t have those cards.";
      tossed(G, p, cards);
      return "";
    }
    if (p.id !== G.turn) return "It is not your turn.";
    const can = choices(G, p);
    switch (a.t) {
      case "put":
        if (!can.put.includes(a.at)) return "You can’t put a settlement there.";
        setupTown(G, p, a.at);
        return "";
      case "road": {
        if (!can.road.includes(a.at)) return "You can’t build a road there.";
        if (G.phase === "place") {
          putRoad(G, p, a.at);
          awards(G);
          setupNext(G);
          return "";
        }
        const free = G.free > 0;
        if (!free) pay(G, p, COST.road);
        putRoad(G, p, a.at);
        if (free) G.free = p.roads && roadSpots(G, p.id).length ? G.free - 1 : 0;
        G.wait.more++;
        break;
      }
      case "roll":
        if (!can.roll) return "You can’t roll now.";
        roll(G, rnd);
        return "";
      case "rob": {
        if (G.phase !== "robber") return "The robber stays where it is.";
        if (!Number.isInteger(a.tile) || !has(can.rob, a.tile)) return "Move the robber to another tile.";
        const list = can.rob[a.tile], from = a.from === undefined ? null : a.from;
        if (list.length ? !list.includes(from) : from !== null) return list.length ? "Choose whom to rob." : "There is nobody to rob there.";
        rob(G, p, a.tile, from, rnd);
        return "";
      }
      case "build": {
        const what = a.what;
        if (what !== "road" && what !== "town" && what !== "city") return "That can’t be built.";
        if (G.phase !== "main") return "You can’t build now.";
        if (what === "road" && G.free > 0) return "Place your free road first.";
        if (!can[what].includes(a.at)) return "You can’t build that there.";
        pay(G, p, COST[what]);
        if (what === "road") putRoad(G, p, a.at);
        else if (what === "town") {
          p.towns--;
          G.towns[a.at] = { id: p.id, city: false };
          log(G, "town", { a: p.id, at: a.at });
        } else {
          G.towns[a.at].city = true;
          p.cities--;
          p.towns++;
          log(G, "city", { a: p.id, at: a.at });
        }
        G.wait.more++;
        break;
      }
      case "buy":
        if (!can.buy) return "You can’t buy a card now.";
        pay(G, p, COST.dev);
        p.dev.push({ k: G.deck.pop(), turn: G.turnNo });
        log(G, "buy", { a: p.id });
        G.wait.more++;
        break;
      case "bank": {
        if (G.phase !== "main" || G.free) return "You can’t trade now.";
        if (!KINDS.includes(a.give) || !KINDS.includes(a.get) || a.give === a.get) return "That is not a trade.";
        const n = can.rates[a.give];
        if (p.hand[a.give] < n) return "You need " + n + " of those.";
        if (!G.bank[a.get]) return "The bank has none left.";
        pay(G, p, { [a.give]: n });
        give(G, p, a.get, 1);
        log(G, "bank", { a: p.id, give: a.give, get: a.get, v: n });
        G.wait.more++;
        return "";
      }
      case "offer": {
        if (G.phase !== "main" || G.free) return "You can’t trade now.";
        if (!can.offer) return "No more offers this turn.";
        const g = bag(a.give), get = bag(a.get);
        if (!g || !get) return "That is not an offer.";
        if (!total(g) && !total(get)) return "Choose some cards first.";
        if (overlap(g, get)) return "Not the same resource on both sides.";
        if (!holds(p, g)) return "You don’t have those cards.";
        G.offers++;
        G.offer = { n: ++G.offerN, give: g, get, answers: {} };
        log(G, "offer", { a: p.id, give: copy(g), get: copy(get) });
        return "";
      }
      case "deal":
        if (G.phase !== "main" || G.free) return "You can’t trade now.";
        return deal(G, p, a);
      case "drop":
        if (!G.offer) return "There is no offer.";
        G.offer = null;
        return "";
      case "knight":
        if (!can.knight) return "You can’t play a knight now.";
        useCard(G, p, "knight");
        p.knights++;
        log(G, "knight", { a: p.id });
        G.offer = null;
        awards(G);
        G.back = G.phase;
        go(G, "robber", [p.id]);
        break;
      case "roads":
        if (!can.roads) return "You can’t play road building now.";
        useCard(G, p, "roads");
        G.free = Math.min(2, p.roads);
        G.wait.more++;                              // two roads still to place: late in a short clock too
        log(G, "roads", { a: p.id });
        return "";
      case "plenty": {
        if (!can.plenty) return "You can’t play year of plenty now.";
        const two = total(G.bank) > 1;            // with one card left in the bank, only that one
        if (!KINDS.includes(a.a) || (two ? !KINDS.includes(a.b) : a.b !== undefined && a.b !== null)) return "Choose two cards.";
        const want = {};
        for (const k of two ? [a.a, a.b] : [a.a]) want[k] = (want[k] || 0) + 1;
        if (!KINDS.every(k => G.bank[k] >= (want[k] || 0))) return "The bank doesn’t have those.";
        useCard(G, p, "plenty");
        for (const k of Object.keys(want)) give(G, p, k, want[k]);
        log(G, "plenty", { a: p.id, get: want });
        return "";
      }
      case "mono": {
        if (!can.mono) return "You can’t play monopoly now.";
        if (!KINDS.includes(a.kind)) return "Name a resource.";
        useCard(G, p, "mono");
        const from = {};
        for (const q of here(G)) {
          if (q === p || !q.hand[a.kind]) continue;
          from[q.id] = q.hand[a.kind];
          p.hand[a.kind] += q.hand[a.kind];
          q.hand[a.kind] = 0;
        }
        G.offer = null;
        log(G, "mono", { a: p.id, kind: a.kind, v: from });
        return "";
      }
      case "end":
        if (!can.end) return "You can’t end your turn now.";
        nextTurn(G);
        return "";
      default:
        return "That is not a move.";
    }
    awards(G);
    checkWin(G);
    return "";
  }
  function useCard(G, p, k) {
    p.dev.splice(p.dev.findIndex(d => d.k === k && d.turn !== G.turnNo), 1);
    G.out.push(k);
    G.played = true;
  }

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.gone) return "You are not in this game.";
    return move(G, p, a, rnd);
  }

  /* ---------- the clock ran out ---------- */
  const best = (list, score) => list.reduce((b, x) => (score(x) > score(b) ? x : b), list[0]);

  function timeout(G, rnd) {
    if (G.over) return;
    log(G, "time", { a: G.phase === "toss" ? null : G.turn });
    const p = find(G, G.turn);
    if (G.phase === "place") {
      const can = choices(G, p);
      if (G.setup.want === "town") return setupTown(G, p, best(can.put, c => dots(G.tiles, c)));
      const free = townSpots(G);
      const toward = e => {
        const w = EDGES[e].corners.find(c => c !== G.setup.at);
        return Math.max(0, ...CORNERS[w].corners.filter(c => free.includes(c)).map(c => dots(G.tiles, c)));
      };
      putRoad(G, p, best(can.road, toward));
      awards(G);
      return setupNext(G);
    }
    if (G.phase === "toss") {
      for (const id of Object.keys(G.toss)) {
        const q = find(G, id), cards = {}, left = Object.assign({}, q.hand);
        for (let n = G.toss[id]; n > 0; n--) {
          const most = Math.max(...KINDS.map(k => left[k]));
          const list = KINDS.filter(k => left[k] === most), k = list[pick(list.length, rnd)];
          left[k]--;
          cards[k] = (cards[k] || 0) + 1;
        }
        tossed(G, q, cards);
      }
      return;
    }
    if (G.phase === "robber") {
      const count = (t, mine) => TILES[t].corners.filter(c => G.towns[c] &&
        (mine ? G.towns[c].id === p.id : G.towns[c].id !== p.id && !find(G, G.towns[c].id).gone)).length;
      const tiles = range(19).filter(t => t !== G.robber);
      const tile = best(tiles, t => count(t, false) - 100 * count(t, true));
      const list = robTargets(G, p.id, tile);
      return rob(G, p, tile, list.length ? list[pick(list.length, rnd)] : null, rnd);
    }
    G.free = 0;                                   // free roads not placed are given up
    if (G.phase === "roll") return roll(G, rnd);
    nextTurn(G);
  }

  /* ---------- somebody is gone for good ---------- */
  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.gone) return;
    p.gone = true;
    pay(G, p, Object.assign({}, p.hand));
    G.out.push(...p.dev.map(d => d.k));
    p.dev = [];
    log(G, "left", { a: id });
    if (G.offer) delete G.offer.answers[id];
    const left = here(G);
    awards(G);
    if (left.length < 2) return finish(G, left.map(q => q.id));
    const turn = G.turn === id;
    if (turn) {
      G.offer = null;
      G.free = 0;
    }
    if (G.phase === "place") {
      if (turn) setupNext(G);
      return;
    }
    if (G.phase === "toss") {
      delete G.toss[id];
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) return afterToss(G);
    } else if (turn) return nextTurn(G);
    checkWin(G);
  }

  /* ---------- what one player sees ---------- */
  function view(G, id) {
    const p = find(G, id);
    let me = null;
    if (p && !p.gone) {
      const s = G.stole;
      me = {
        id,
        hand: Object.assign({}, p.hand),
        dev: p.dev.map(d => ({ k: d.k, fresh: d.turn === G.turnNo })),
        points: points(G, id) + hidden(p),
        toss: (G.phase === "toss" && G.toss[id]) || 0,
        stole: s && s.by === id ? s.card : null,
        lost: s && s.from === id ? s.card : null,
        can: choices(G, p)
      };
    }
    const reveal = {};
    if (G.over) for (const q of G.players) reveal[q.id] = hidden(q);
    return copy({
      step: G.step, phase: G.phase, turn: G.turn, dice: G.dice,
      want: G.phase === "place" ? G.setup.want : null, free: G.free,
      tiles: G.tiles, robber: G.robber, harbors: G.harbors, towns: G.towns, roads: G.roads,
      players: G.players.map(q => ({ id: q.id, seat: q.seat, cards: total(q.hand), dev: q.dev.length, knights: q.knights,
        roads: q.roads, towns: q.towns, cities: q.cities, road: roadLength(G, q.id), points: points(G, q.id), gone: q.gone })),
      army: G.army, longest: G.longest, bank: G.bank, devLeft: G.deck.length,
      offer: G.offer, gain: G.gain, over: G.over, winners: G.winners, reveal: G.over ? reveal : null,
      wait: G.wait, log: G.log, me
    });
  }

  return { start, act, view, timeout, leave,
    TILES, CORNERS, EDGES, HARBORS, WIDTH, HEIGHT, KINDS, LAND, COST, SUPPLY, BANK, DECK, DOTS,
    MAX_OFFERS, MORE_MS, roadLength };
})();
if (typeof module !== "undefined") module.exports = CatanRules;
