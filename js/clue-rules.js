/* Clue rules (3 to 6). No screens, network or clock. All luck comes from rnd().
   Cards: suspects s1..s6, weapons w1..w6, rooms r1..r9 (the page has the names).
   r1 Study, r2 Hall, r3 Lounge, r4 Library, r5 Dining room, r6 Billiard room,
   r7 Conservatory, r8 Ballroom, r9 Kitchen.
   opts.time: "normal" | "long" (double).
   G (plain JSON):
   step, phase: move | suggest | show | seen | decide | over    turn, starter: ids    long
   players: [{ id, suspect, cards, out, left, moved, seen: [{card, from, n}], peek }] in seat order
   envelope: [s, w, r]     pawns: { s: room or [x, y] }     weapons: { w: room }
   dice: [a, b] or null    from: room left this turn        walk: squares of the last move
   history: every suggestion [{ n, by, who, what, room, cant: [ids], shown: id or null, none }]
   ask: null, or this turn's suggestion { at: id being asked or null } (the last of history)
   wait: { who, ms, kind }   log: last 12 public events { n, k, a, ... }   n   over, winners
*/
const ClueRules = (() => {
  const SUSPECTS = ["s1", "s2", "s3", "s4", "s5", "s6"];
  const WEAPONS = ["w1", "w2", "w3", "w4", "w5", "w6"];
  const ROOMS = ["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8", "r9"];
  const MS = { move: 45000, suggest: 60000, show: 30000, seen: 20000, decide: 45000 };

  /* ---------- the house ---------- */
  // A mansion seen from above, 24 x 24. rows: A..I = r1..r9, "." = corridor, "#" = the staircase
  // (closed; the envelope lies on it). doors: [room, corridor square in front of it].
  // starts: one square for each suspect, s1..s6. passages: between opposite corner rooms.
  const board = {
    rows: [
      "AAAAAAA..BBBBBB..CCCCCCC",
      "AAAAAAA..BBBBBB..CCCCCCC",
      "AAAAAAA..BBBBBB..CCCCCCC",
      "AAAAAAA..BBBBBB..CCCCCCC",
      ".........BBBBBB..CCCCCCC",
      ".........BBBBBB..CCCCCCC",
      "DDDDDDD.................",
      "DDDDDDD.................",
      "DDDDDDD..#####..EEEEEEEE",
      "DDDDDDD..#####..EEEEEEEE",
      "DDDDDDD..#####..EEEEEEEE",
      ".........#####..EEEEEEEE",
      "FFFFFF...#####..EEEEEEEE",
      "FFFFFF...#####..EEEEEEEE",
      "FFFFFF...#####..EEEEEEEE",
      "FFFFFF..................",
      "FFFFFF..................",
      "........HHHHHHHH..IIIIII",
      "........HHHHHHHH..IIIIII",
      "GGGGGG..HHHHHHHH..IIIIII",
      "GGGGGG..HHHHHHHH..IIIIII",
      "GGGGGG..HHHHHHHH..IIIIII",
      "GGGGGG..HHHHHHHH..IIIIII",
      "GGGGGG..HHHHHHHH..IIIIII"
    ],
    doors: [
      ["r1", [5, 4]], ["r2", [8, 4]], ["r2", [13, 6]], ["r2", [15, 2]], ["r3", [18, 6]],
      ["r4", [7, 7]], ["r4", [5, 11]], ["r5", [17, 7]], ["r5", [17, 15]], ["r6", [6, 13]],
      ["r6", [3, 17]], ["r7", [5, 18]], ["r8", [10, 16]], ["r8", [14, 16]], ["r8", [7, 18]],
      ["r8", [16, 19]], ["r9", [17, 18]]
    ],
    starts: [[7, 0], [23, 6], [23, 16], [7, 23], [0, 11], [0, 4]],
    passages: { r1: "r9", r9: "r1", r3: "r7", r7: "r3" }
  };
  const W = board.rows[0].length, H = board.rows.length;
  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const open = (x, y) => inside(x, y) && board.rows[y][x] === ".";
  const doorsOf = room => board.doors.filter(d => d[0] === room).map(d => d[1]);
  const key = q => q[0] + "," + q[1];
  const around = q => [[q[0] + 1, q[1]], [q[0] - 1, q[1]], [q[0], q[1] + 1], [q[0], q[1] - 1]].filter(n => open(n[0], n[1]));

  // steps to every corridor square; first: [[square, steps]] all with the same number of steps
  function flood(first) {
    const d = {}, list = [];
    for (const [q, n] of first) {
      d[key(q)] = n;
      list.push(q);
    }
    for (let i = 0; i < list.length; i++) {
      for (const q of around(list[i])) {
        if (key(q) in d) continue;
        d[key(q)] = d[key(list[i])] + 1;
        list.push(q);
      }
    }
    return { d, list };
  }
  // from a pawn's place: leaving a room, the square in front of a door is the first step
  const floodFrom = at => flood(typeof at === "string" ? doorsOf(at).map(q => [q, 1]) : [[at, 0]]);
  const toRoom = (flooded, room) => 1 + Math.min(...doorsOf(room).map(q => flooded.d[key(q)]));
  function nearest(at, not) {
    const f = floodFrom(at);
    let best = null;
    for (const r of ROOMS) if (r !== not && r !== at && (!best || toRoom(f, r) < toRoom(f, best))) best = r;
    return best;
  }
  // the squares of a shortest way to the room, as far as the dice carry and a square is free
  function walk(at, room, most, taken) {
    const f = floodFrom(at), length = toRoom(f, room);
    const back = flood(doorsOf(room).map(q => [q, 1]));      // steps still needed to be in the room
    const onWay = q => f.d[key(q)] + back.d[key(q)] === length;
    const pathTo = q => {
      const path = [q];
      const first = typeof at === "string" ? 1 : 0;
      while (f.d[key(path[0])] > first) path.unshift(around(path[0]).find(p => f.d[key(p)] === f.d[key(path[0])] - 1));
      return typeof at === "string" ? path : path.slice(1);
    };
    if (length <= most) {
      const door = doorsOf(room).find(q => f.d[key(q)] === length - 1);
      return { enters: true, path: pathTo(door) };
    }
    for (let i = most; i > 0; i--) {
      const q = f.list.find(p => f.d[key(p)] === i && onWay(p) && !taken.has(key(p)));
      if (q) return { enters: false, path: pathTo(q) };
    }
    return { enters: false, path: [] };
  }

  /* ---------- helpers ---------- */
  const find = (G, id) => G.players.find(p => p.id === id);
  const canWin = G => G.players.filter(p => !p.out && !p.left);
  const pick = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));
  const copy = o => JSON.parse(JSON.stringify(o));
  const entry = G => G.history[G.history.length - 1];
  const where = G => G.pawns[find(G, G.turn).suspect];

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
    G.wait = { who: who ? [who] : [], ms: who ? MS[phase] * (G.long ? 2 : 1) : 0, kind: phase };
  }

  function beginTurn(G, id) {
    G.turn = id;
    G.dice = null;
    G.from = null;
    G.ask = null;
    go(G, "move", id);
  }
  function nextTurn(G) {
    const n = G.players.length, at = G.players.findIndex(p => p.id === G.turn);
    for (let i = 1; i <= n; i++) {
      const p = G.players[(at + i) % n];
      if (!p.out && !p.left) return beginTurn(G, p.id);
    }
  }
  function finish(G, winners, more) {
    G.over = true;
    G.winners = winners;
    log(G, "win", Object.assign({ a: winners.slice() }, more));
    go(G, "over", null);
  }

  function start(ids, opts, rnd, last) {
    const n = ids.length;
    let first = null;
    if (last && last.players && last.starter !== undefined) {
      const old = last.players.map(p => p.id), at = old.indexOf(last.starter);
      for (let i = 1; at >= 0 && first === null && i <= old.length; i++) {
        const id = old[(at + i) % old.length];
        // the seat after the last starter, in today's seats if the starter is still there
        if (ids.includes(last.starter)) first = ids[(ids.indexOf(last.starter) + 1) % n];
        else if (ids.includes(id)) first = id;
      }
    }
    if (first === null) first = ids[pick(n, rnd)];
    const suspects = shuffle(SUSPECTS.slice(), rnd);
    const envelope = [SUSPECTS, WEAPONS, ROOMS].map(list => list[pick(list.length, rnd)]);
    const deck = shuffle(SUSPECTS.concat(WEAPONS, ROOMS).filter(c => !envelope.includes(c)), rnd);
    const players = ids.map((id, i) => ({ id, suspect: suspects[i], cards: [], out: false, left: false, moved: false, seen: [], peek: null }));
    deck.forEach((c, i) => players[(ids.indexOf(first) + i) % n].cards.push(c));
    const pawns = {}, weapons = {};
    SUSPECTS.forEach((s, i) => (pawns[s] = board.starts[i].slice()));
    const rooms = shuffle(ROOMS.slice(), rnd);
    WEAPONS.forEach((w, i) => (weapons[w] = rooms[i]));
    const G = {
      step: 0, phase: "move", turn: first, starter: first,
      long: !!(opts && opts.time === "long"),
      players, envelope, pawns, weapons,
      dice: null, from: null, walk: [], history: [], ask: null,
      wait: null, log: [], n: 0, over: false, winners: []
    };
    beginTurn(G, first);
    return G;
  }

  /* ---------- moving ---------- */
  const canPassage = G => G.phase === "move" && !G.dice && typeof where(G) === "string" && !!board.passages[where(G)];
  const canStay = G => G.phase === "move" && !G.dice && typeof where(G) === "string" && find(G, G.turn).moved;

  function roll(G, rnd) {
    const at = where(G);
    G.dice = [1 + pick(6, rnd), 1 + pick(6, rnd)];
    G.from = typeof at === "string" ? at : null;
    G.walk = [];
    find(G, G.turn).moved = false;
    log(G, "roll", { a: G.turn, v: G.dice.slice() });
    go(G, "move", G.turn);
  }
  function goTo(G, room) {
    const p = find(G, G.turn), at = G.pawns[p.suspect];
    const taken = new Set(SUSPECTS.filter(s => s !== p.suspect && typeof G.pawns[s] !== "string").map(s => key(G.pawns[s])));
    const way = walk(at, room, G.dice[0] + G.dice[1], taken);
    G.walk = copy(way.path);
    if (way.enters) G.pawns[p.suspect] = room;
    else if (way.path.length) G.pawns[p.suspect] = way.path[way.path.length - 1].slice();
    log(G, "go", { a: p.id, room, in: way.enters });
    go(G, way.enters ? "suggest" : "decide", p.id);
  }
  function arrive(G, k, room) {
    const p = find(G, G.turn);
    p.moved = false;
    G.walk = [];
    G.pawns[p.suspect] = room;
    log(G, k, { a: p.id, room });
    go(G, "suggest", p.id);
  }

  /* ---------- asking ---------- */
  // ask the players after "after", up to the asker; who has none of the three is passed at once
  function askOn(G, after) {
    const e = entry(G), n = G.players.length;
    const named = [e.who, e.what, e.room];
    const asker = G.players.findIndex(p => p.id === e.by);
    const begin = (G.players.findIndex(p => p.id === after) - asker + n) % n;
    for (let i = begin + 1; i < n; i++) {
      const p = G.players[(asker + i) % n];
      if (p.left) continue;                                  // their cards lie open
      if (p.cards.some(c => named.includes(c))) {
        G.ask.at = p.id;
        return go(G, "show", p.id);
      }
      e.cant.push(p.id);
      log(G, "cant", { a: p.id });
    }
    G.ask.at = null;
    e.none = true;
    go(G, "decide", e.by);
  }
  function suggest(G, who, what) {
    const p = find(G, G.turn), room = G.pawns[p.suspect];
    const other = G.players.find(q => q.suspect === who && q !== p);
    const moved = !!other && G.pawns[who] !== room;
    if (moved) other.moved = true;
    G.pawns[who] = room;
    G.weapons[what] = room;
    G.history.push({ n: G.history.length + 1, by: p.id, who, what, room, cant: [], shown: null, none: false });
    G.ask = { at: null };
    log(G, "suggest", { a: p.id, who, what, room, moved });
    askOn(G, p.id);
  }
  function show(G, card) {
    const e = entry(G), shower = G.ask.at;
    e.shown = shower;
    G.ask.at = null;
    find(G, e.by).seen.push({ card, from: shower, n: e.n });
    log(G, "showed", { a: shower, b: e.by });
    go(G, "seen", e.by);
  }
  const matching = (G, p) => {
    const e = entry(G);
    return p.cards.filter(c => c === e.who || c === e.what || c === e.room);
  };

  function accuse(G, who, what, room) {
    const p = find(G, G.turn);
    const said = { who, what, room };
    if ([who, what, room].every((c, i) => c === G.envelope[i])) return finish(G, [p.id], said);
    p.out = true;
    p.peek = G.envelope.slice();
    if (typeof G.pawns[p.suspect] !== "string") G.pawns[p.suspect] = nearest(G.pawns[p.suspect], null);
    log(G, "wrong", Object.assign({ a: p.id }, said));
    if (canWin(G).length < 2) return finish(G, canWin(G).map(q => q.id));
    nextTurn(G);
  }
  function endTurn(G) {
    log(G, "end", { a: G.turn });
    nextTurn(G);
  }

  /* ---------- the five functions ---------- */
  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.left) return "You are not in this game.";
    if (!G.wait.who.includes(id)) return G.phase === "show" || G.phase === "seen" ? "Wait for the card to be shown." : "It is not your turn.";
    const room = G.phase === "move" || G.phase === "suggest" || G.phase === "decide" ? G.pawns[p.suspect] : null;
    switch (a.t) {
      case "roll":
        if (G.phase !== "move" || G.dice) return "You cannot roll now.";
        roll(G, rnd);
        return "";
      case "go":
        if (G.phase !== "move" || !G.dice) return "Roll the dice first.";
        if (!ROOMS.includes(a.room)) return "There is no such room.";
        if (a.room === G.from || a.room === room) return "You cannot go back into the room you just left.";
        goTo(G, a.room);
        return "";
      case "passage":
        if (!canPassage(G)) return "There is no passage to take now.";
        G.from = room;
        arrive(G, "passage", board.passages[room]);
        return "";
      case "stay":
        if (!canStay(G)) return "You can only stay if a suggestion brought you here.";
        arrive(G, "stay", room);
        return "";
      case "suggest":
        if (G.phase !== "suggest") return "You cannot make a suggestion now.";
        if (!SUSPECTS.includes(a.who) || !WEAPONS.includes(a.what)) return "Pick a suspect and a weapon.";
        suggest(G, a.who, a.what);
        return "";
      case "show":
        if (G.phase !== "show") return "Nobody asks you for a card.";
        if (typeof a.card !== "string" || !matching(G, p).includes(a.card)) return "Pick one of your cards that was named.";
        show(G, a.card);
        return "";
      case "ok":
        if (G.phase !== "seen") return "There is no card to look at.";
        go(G, "decide", p.id);
        return "";
      case "accuse":
        if (G.phase !== "suggest" && G.phase !== "decide") return "You cannot accuse now.";
        if (!SUSPECTS.includes(a.who) || !WEAPONS.includes(a.what) || !ROOMS.includes(a.room)) return "Pick a suspect, a weapon and a room.";
        accuse(G, a.who, a.what, a.room);
        return "";
      case "end":
        if (G.phase !== "suggest" && G.phase !== "decide") return "You cannot end your turn now.";
        endTurn(G);
        return "";
    }
    return "That is not a move.";
  }

  function timeout(G, rnd) {
    if (G.over) return;
    log(G, "time", { a: G.wait.who[0] });
    if (G.phase === "move") {
      if (!G.dice) roll(G, rnd);
      goTo(G, nearest(where(G), G.from));
    } else if (G.phase === "suggest") go(G, "decide", G.turn);
    else if (G.phase === "show") {
      const cards = matching(G, find(G, G.ask.at));
      show(G, cards[pick(cards.length, rnd)]);
    } else if (G.phase === "seen") go(G, "decide", G.turn);
    else endTurn(G);
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.left) return;
    p.left = true;
    log(G, "left", { a: id });
    if (canWin(G).length < 2) return finish(G, canWin(G).map(q => q.id));
    if (G.turn === id) nextTurn(G);
    else if (G.phase === "show" && G.ask.at === id) askOn(G, id);
  }

  function view(G, id) {
    const p = find(G, id);
    const e = G.ask ? entry(G) : null;
    let me = null;
    if (p && !p.left) {
      let reach = null;
      if (!G.over && G.turn === id && G.phase === "move" && G.dice) {
        const at = G.pawns[p.suspect], f = floodFrom(at);
        reach = {};
        for (const r of ROOMS) if (r !== G.from && r !== at) reach[r] = toRoom(f, r);
      }
      const asked = G.phase === "show" && G.ask.at === id;
      me = {
        id,
        hand: p.cards.slice(),
        reach,
        match: asked ? matching(G, p) : [],
        seen: copy(p.seen),
        just: G.phase === "seen" && G.turn === id ? p.seen[p.seen.length - 1].card : null,
        peek: p.peek ? p.peek.slice() : null,
        accused: p.out
      };
    }
    return {
      step: G.step, phase: G.phase, turn: G.turn,
      // once it is over everybody's cards are shown
      players: G.players.map(q => Object.assign({ id: q.id, suspect: q.suspect, n: q.cards.length, out: q.out, left: q.left }, G.over && { cards: q.cards.slice() })),
      pawns: copy(G.pawns), weapons: copy(G.weapons),
      dice: G.dice && G.dice.slice(), from: G.from,
      can: { passage: canPassage(G), stay: canStay(G) },
      walk: copy(G.walk),
      ask: e && { by: e.by, who: e.who, what: e.what, room: e.room, asked: e.cant.slice(), at: G.ask.at, shown: e.shown },
      history: copy(G.history),
      open: G.players.filter(q => q.left).map(q => ({ id: q.id, cards: q.cards.slice() })),
      wait: copy(G.wait),
      log: copy(G.log),
      over: G.over, winners: G.winners.slice(),
      envelope: G.over ? G.envelope.slice() : null,
      me
    };
  }

  return { start, act, view, timeout, leave, board, SUSPECTS, WEAPONS, ROOMS };
})();
if (typeof module !== "undefined") module.exports = ClueRules;
