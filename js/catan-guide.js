/* Catan's texts and advice for the Help dialog (js/shared/guide.js). Pure: no screens. It works from one
   player's view alone (CatanRules.view), so it can't know more than that player does.
     CatanGuide = { goal, turns, moves, now(view, name) }     name(id): how to write a player, already escaped
   Every move in now() and in moves carries a key, for the page's pictures and the tests; it is never shown. */
const CatanGuide = (() => {
  const R = typeof CatanRules !== "undefined" ? CatanRules : require("./catan-rules.js");
  const { TILES, CORNERS, EDGES, KINDS, COST, DOTS, LAND } = R;

  /* ---------- the texts ---------- */
  const goal = [
    "Be the first with <b>10 points</b> on your own turn. The game ends at once.",
    "A settlement is 1 point, a city 2. The longest road and the largest army are 2 each, a victory point card 1."
  ];
  const turns = [
    "<b>Before the first turn</b> everyone places two settlements, each with a road. The second one gives you your first cards.",
    "<b>Roll.</b> Every tile with that number pays: 1 card to each settlement on its corners, 2 to each city. The tile with the robber pays nothing.",
    "<b>Rolled a 7?</b> Nobody is paid. With more than 7 cards you throw away half. Whoever rolled moves the robber and takes a card.",
    "<b>Trade</b> if you like: with the other players or with the bank.",
    "<b>Build or buy</b> as often as your cards allow: road, settlement, city, development card.",
    "<b>End your turn.</b> The next player rolls."
  ];
  const price = what => KINDS.filter(k => COST[what][k]).map(k => `${COST[what][k]} ${k}`).join(", ");
  const moves = [
    { group: "On your turn", key: "roll", name: "Roll the dice", text: "Every turn starts with this. The tiles with that number pay." },
    { group: "On your turn", key: "end", name: "End your turn", text: "The next player rolls. An offer you left open goes away." },
    { group: "Build", key: "road", name: "Road", cost: price("road"), text: "Goes next to your own road or building, never on through another player’s building." },
    { group: "Build", key: "town", name: "Settlement", cost: price("town"), text: "1 point. Goes on your road, never on a corner right next to another building. It gets cards from every tile it touches." },
    { group: "Build", key: "city", name: "City", cost: price("city"), text: "Takes the place of your settlement: 2 points, and 2 cards where the settlement got 1." },
    { group: "Build", key: "buy", name: "Development card", cost: price("dev"), text: "A hidden card from the pile. Play at most one a turn, never one you have just bought." },
    { group: "Trade", key: "offer", name: "Trade with players", text: "Only with whoever is on turn. They say what they give and want; everyone says yes, no or changes it; they pick one." },
    { group: "Trade", key: "bank", name: "Trade with the bank", text: "Give 4 of one kind for any 1 card." },
    { group: "Trade", key: "harbor", name: "Harbors", text: "A settlement or city on a harbor’s corner gives you its price: 3:1 takes 3 of any one kind, 2:1 takes 2 of the kind shown." },
    { group: "Development cards", key: "knight", name: "Knight", text: "Move the robber and take a card, also before you roll." },
    { group: "Development cards", key: "roads", name: "Road building", text: "Place two roads for free." },
    { group: "Development cards", key: "plenty", name: "Year of plenty", text: "Take any two cards from the bank." },
    { group: "Development cards", key: "mono", name: "Monopoly", text: "Name a resource: everyone else gives you all they have of it." },
    { group: "Development cards", key: "vp", name: "Victory point", text: "1 point. It stays hidden and counts by itself." },
    { group: "The robber", key: "rob", name: "Move the robber", text: "After a 7 or a knight: put it on another tile, which pays nothing while it stands there. Take one card from a player with a building on it." },
    { group: "The robber", key: "toss", name: "Throw away", text: "On a 7, everyone with more than 7 cards throws away half, rounded down." },
    { group: "Extra points", key: "longest", name: "Longest road", text: "The first line of 5 roads or more: 2 points. Whoever builds a longer one takes it over." },
    { group: "Extra points", key: "army", name: "Largest army", text: "The first to play 3 knights: 2 points. Whoever plays more takes it over." }
  ];

  /* ---------- words ---------- */
  const sum = b => KINDS.reduce((s, k) => s + (b[k] || 0), 0);
  const and = list => list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0] || "";
  const words = b => and(KINDS.filter(k => b[k] > 0).map(k => `${b[k]} ${k}`));
  const moreWords = b => and(KINDS.filter(k => b[k] > 0).map(k => `${b[k]} more ${k}`));
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const lack = (hand, cost) => {
    const need = {};
    for (const k of KINDS) if ((cost[k] || 0) > hand[k]) need[k] = cost[k] - hand[k];
    return need;
  };
  const top = (list, score) => list.reduce((b, x) => (b === null || score(x) > score(b) ? x : b), null);

  /* ---------- places, by their tiles ---------- */
  const tileName = (V, t) => V.tiles[t].kind === "desert" ? "the desert" : `${V.tiles[t].num} ${LAND[V.tiles[t].kind]}`;
  const tilesOf = (V, list) => list.slice().sort((a, b) => (DOTS[V.tiles[b].num] || 0) - (DOTS[V.tiles[a].num] || 0)).map(t => tileName(V, t));
  const harborAt = (V, c) => V.harbors.find(h => h.at.includes(c));
  const harborName = h => h.kind === "any" ? "the 3:1 harbor" : `the ${h.kind} harbor`;
  // which way a point lies from another, in words
  function way(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const ns = dy < -.3 ? "top" : dy > .3 ? "bottom" : "", ew = dx < -.3 ? "left" : dx > .3 ? "right" : "";
    return ns && ew ? `${ns} ${ew}` : ns || ew || "middle";
  }
  function cornerBase(V, c) {
    const t = CORNERS[c].tiles, names = tilesOf(V, t);
    if (t.length === 3) return `the corner between ${names[0]}, ${names[1]} and ${names[2]}`;
    if (t.length === 2) return `the coast corner between ${names[0]} and ${names[1]}`;
    return `the ${way(TILES[t[0]], CORNERS[c])} corner of ${names[0]}`;
  }
  // two places that would read the same are told apart by where they lie
  function apart(places, i, base) {
    const text = base(i), same = places.map((x, j) => j).filter(j => base(j) === text);
    if (same.length < 2) return text;
    const middle = { x: same.reduce((s, j) => s + places[j].x, 0) / same.length, y: same.reduce((s, j) => s + places[j].y, 0) / same.length };
    return `${text} (the ${way(middle, places[i])} one)`;
  }
  function cornerName(V, c) {
    const text = apart(CORNERS, c, d => cornerBase(V, d)), h = harborAt(V, c);
    return h ? `${text}, on ${harborName(h)}` : text;
  }
  const tilesAt = e => CORNERS[EDGES[e].corners[0]].tiles.filter(t => CORNERS[EDGES[e].corners[1]].tiles.includes(t));
  function edgeBase(V, e) {
    const t = tilesAt(e), names = tilesOf(V, t);
    return t.length > 1 ? `the side between ${names[0]} and ${names[1]}` : `the coast side on the ${way(TILES[t[0]], EDGES[e])} of ${names[0]}`;
  }
  const edgeName = (V, e) => apart(EDGES, e, d => edgeBase(V, d));

  /* ---------- what this player has ---------- */
  function facts(V) {
    const me = V.me, id = me.id, self = V.players.find(p => p.id === id);
    const mine = Object.keys(V.towns).map(Number).filter(c => V.towns[c].id === id);
    const settlements = mine.filter(c => !V.towns[c].city);
    const produces = {};                    // kind -> dots my buildings have on it
    for (const c of mine) for (const t of CORNERS[c].tiles) {
      const k = LAND[V.tiles[t].kind];
      if (k) produces[k] = (produces[k] || 0) + DOTS[V.tiles[t].num] * (V.towns[c].city ? 2 : 1);
    }
    const open = c => !V.towns[c] && CORNERS[c].corners.every(d => !V.towns[d]);
    const roadAt = c => CORNERS[c].edges.some(e => V.roads[e] === id);
    const spots = self.towns > 0 ? CORNERS.map((x, c) => c).filter(c => open(c) && roadAt(c)) : [];

    // how good a corner is: how often it pays, what it adds, its harbor
    function worth(c) {
      let score = 0;
      const seen = new Set();
      for (const t of CORNERS[c].tiles) {
        const k = LAND[V.tiles[t].kind];
        if (!k) continue;
        score += DOTS[V.tiles[t].num] * (k === "wool" ? .9 : k === "ore" || k === "grain" ? 1.1 : 1);
        if (!produces[k] && !seen.has(k)) score += 2;
        if (seen.has(k)) score -= .5;
        seen.add(k);
      }
      const h = harborAt(V, c);
      if (h) score += h.kind === "any" ? 1 : (produces[h.kind] || 0) >= 4 ? 2 : .5;
      return score;
    }

    // the best free corner that needs more road: { edge: the next road, to, len }
    function path() {
      if (!(self.towns > 0) || !self.roads) return null;
      let front = [];
      CORNERS.forEach((x, c) => {
        if (V.towns[c] ? V.towns[c].id === id : roadAt(c)) front.push([c, null]);
      });
      const seen = new Set(front.map(f => f[0]));
      let found = null;
      for (let len = 1; len <= 4 && front.length; len++) {
        const next = [];
        for (const [c, first] of front) for (const e of CORNERS[c].edges) {
          if (V.roads[e] !== undefined && V.roads[e] !== id) continue;
          const d = EDGES[e].corners.find(x => x !== c);
          if (seen.has(d) || (V.towns[d] && V.towns[d].id !== id)) continue;
          seen.add(d);
          const free = V.roads[e] === undefined, edge = first === null && free ? e : first;
          next.push([d, edge]);
          const score = worth(d) - 4 * (len - 1);
          if (edge !== null && open(d) && (!found || score > found.score)) found = { edge, to: d, len, score };
        }
        front = next;
      }
      return found;
    }

    const lengthWith = e => R.roadLength({ roads: Object.assign({}, V.roads, { [e]: id }), towns: V.towns }, id);
    const takesLongest = e => V.longest !== id && lengthWith(e) >= 5 && lengthWith(e) > Math.max(0, ...V.players.filter(p => p.id !== id && !p.gone).map(p => p.road));
    const blocked = !!V.tiles[V.robber].num && TILES[V.robber].corners.some(c => V.towns[c] && V.towns[c].id === id);
    return { V, me, id, self, hand: me.hand, mine, settlements, produces, open, spots, worth, path: path(), takesLongest, lengthWith, blocked };
  }

  // what I could save for, the nearest first
  function goals(f) {
    const { V, self } = f, list = [];
    if (self.cities > 0 && f.settlements.length) list.push({ what: "city", name: "a city", cost: COST.city, bias: -.6 });
    if (f.spots.length) list.push({ what: "town", name: "a settlement", cost: COST.town, bias: -.8 });
    else if (f.path) {
      const cost = Object.assign({}, COST.town);
      cost.brick += f.path.len; cost.lumber += f.path.len;
      list.push({ what: "road", name: "a road and then a settlement", cost, now: COST.road, bias: -.5 });
    }
    if (V.devLeft) list.push({ what: "dev", name: "a development card", cost: COST.dev, bias: 1.2 });
    const far = g => sum(lack(f.hand, g.cost)) + g.bias;
    return list.sort((a, b) => far(a) - far(b));
  }
  // the goal in hand: what is missing for the next step of it
  const stillNeed = (f, g) => g ? lack(f.hand, g.now && sum(lack(f.hand, g.now)) ? g.now : g.cost) : {};

  // cards I can give up without hurting goal g
  const spare = (f, g, k) => f.hand[k] - ((g && g.cost[k]) || 0);

  /* ---------- the moves on my turn: each gives { key, name, why, how, act } or null ---------- */
  const step = (V, a) => Object.assign(a, { step: V.step });
  const harborNote = (f, c) => {
    const h = harborAt(f.V, c);
    const had = h && (h.kind === "any" ? KINDS.every(k => f.me.can.rates[k] < 4) : f.me.can.rates[h.kind] === 2);
    return !h || had ? "" : h.kind === "any" ? " It also opens the 3:1 harbor, so the bank takes 3 of a kind instead of 4." : ` It also opens ${harborName(h)}: 2 ${h.kind} buy any 1 card.`;
  };
  const kindsAt = (V, c) => [...new Set(CORNERS[c].tiles.map(t => LAND[V.tiles[t].kind]).filter(Boolean))];
  const dotsAt = (V, c) => CORNERS[c].tiles.reduce((s, t) => s + (DOTS[V.tiles[t].num] || 0), 0);

  function cityMove(f) {
    const { V, me } = f;
    if (!me.can.city.length) return null;
    const at = top(me.can.city, c => dotsAt(V, c) - (CORNERS[c].tiles.includes(V.robber) ? .5 : 0));
    const win = me.points + 1 >= 10;
    return {
      key: "city", name: "Build a city",
      why: `Make your settlement on ${cornerName(V, at)} a city. ${win ? "That is your 10th point: you win." : `It is 1 more point, and it gets 2 cards where it got 1${me.can.city.length > 1 ? ". Of your settlements it is the one that pays most often" : ""}.`}`,
      how: "Tap City, tap that settlement, then “Build here”.",
      act: step(V, { t: "build", what: "city", at })
    };
  }
  function townMove(f) {
    const { V, me } = f;
    if (!me.can.town.length) return null;
    const at = top(me.can.town, f.worth), fresh = kindsAt(V, at).filter(k => !f.produces[k]);
    const win = me.points + 1 >= 10;
    return {
      key: "town", name: "Build a settlement",
      why: `Build it on ${cornerName(V, at)}. ${win ? "That is your 10th point: you win." : `It is 1 more point${fresh.length ? ` and brings you ${and(fresh)}, which you don’t get yet` : " and more cards when the dice are rolled"}.`}${win ? "" : harborNote(f, at)}`,
      how: "Tap Settlement, tap that corner, then “Build here”.",
      act: step(V, { t: "build", what: "town", at })
    };
  }
  function knightMove(f) {
    const { V, me, self } = f;
    if (!me.can.knight) return null;
    const most = Math.max(0, ...V.players.filter(p => p.id !== f.id && !p.gone).map(p => p.knights));
    const army = V.army !== f.id && self.knights + 1 >= 3 && self.knights + 1 > most;
    if (!f.blocked && !army) return null;
    return {
      key: "knight", name: "Play your knight",
      why: army ? `It is your knight number ${self.knights + 1}: you get the largest army, 2 points${me.points + 2 >= 10 ? ", and win" : ""}.`
        : `The robber stands on your ${tileName(V, V.robber).replace("the ", "")}. The knight moves it away${V.phase === "roll" ? " before you roll, so that tile can pay you again" : " so that tile pays you again"}.`,
      how: "Tap Knight, or My cards and then Play.",
      act: step(V, { t: "knight" })
    };
  }
  // the best road to build or place: toward the best corner, else the one that makes my line longest
  function bestEdge(f) {
    const can = f.me.can.road;
    if (!can.length) return null;
    const winner = can.find(f.takesLongest);
    if (winner !== undefined && (f.spots.length || !f.path)) return winner;
    if (f.path && can.includes(f.path.edge)) return f.path.edge;
    if (winner !== undefined) return winner;
    return top(can, e => f.lengthWith(e) * 10 + Math.max(...EDGES[e].corners.map(f.worth)));
  }
  function roadWhy(f, e) {
    const { V } = f;
    const long = f.takesLongest(e) ? ` It gives you the longest road: 2 points${f.me.points + 2 >= 10 ? ", and you win" : ""}.` : "";
    if (f.path && f.path.edge === e) return (f.path.len > 1 ? `It heads for ${cornerName(V, f.path.to)}, a good place for your next settlement, ${f.path.len} roads from here.`
      : `It reaches ${cornerName(V, f.path.to)}, a good place for your next settlement.`) + long;
    return long.trim() || `It makes your line of roads ${f.lengthWith(e)} long. The longest line of 5 or more is worth 2 points.`;
  }
  function freeRoadMove(f) {
    const e = bestEdge(f);
    return e === null ? null : {
      key: "road", name: "Place a free road",
      why: `Put it on ${edgeName(f.V, e)}. ${roadWhy(f, e)}`,
      how: "Tap that side of the tile on the island, then “Build here”.",
      act: step(f.V, { t: "road", at: e })
    };
  }
  function longestMove(f, g) {
    const e = f.me.can.road.find(f.takesLongest);
    if (e === undefined) return null;
    const win = f.me.points + 2 >= 10;
    if (!win && g && g.what !== "road" && g.what !== "dev" && (spare(f, g, "brick") < 1 || spare(f, g, "lumber") < 1)) return null;
    return buildRoad(f, e);
  }
  const buildRoad = (f, e) => ({
    key: "road", name: "Build a road",
    why: `Build it on ${edgeName(f.V, e)}. ${roadWhy(f, e)}`,
    how: "Tap Road, tap that side, then “Build here”.",
    act: step(f.V, { t: "build", what: "road", at: e })
  });
  // a road to get to a place for a settlement
  function pathMove(f) {
    if (f.spots.length || !f.path || !f.me.can.road.includes(f.path.edge)) return null;
    const m = buildRoad(f, f.path.edge);
    m.why = `You have no free corner for a settlement yet. ` + m.why;
    return m;
  }
  function plentyMove(f, list) {
    const { V, me } = f;
    if (!me.can.plenty) return null;
    for (const g of list) {
      if (g.what === "dev") continue;
      const need = lack(f.hand, g.now || g.cost), n = sum(need);
      if (n < 1 || n > 2 || !KINDS.every(k => (need[k] || 0) <= V.bank[k])) continue;
      const take = KINDS.flatMap(k => Array(need[k] || 0).fill(k));
      if (take.length < 2 && sum(V.bank) > 1) {
        const after = lack(f.hand, g.cost);
        const more = KINDS.find(k => after[k] > (need[k] || 0) && V.bank[k] > (need[k] || 0)) || top(KINDS.filter(k => V.bank[k] > (need[k] || 0)), k => -f.hand[k]);
        take.push(more);
      }
      const got = {};
      take.forEach(k => got[k] = (got[k] || 0) + 1);
      return {
        key: "plenty", name: "Play year of plenty",
        why: `Take ${words(got)} from the bank: then you have the cards for ${g.what === "road" ? "a road" : g.name}.`,
        how: "Tap Plenty, or My cards and then Play. Then pick those cards.",
        act: step(V, sum(got) > 1 ? { t: "plenty", a: take[0], b: take[1] } : { t: "plenty", a: take[0] })
      };
    }
    return null;
  }
  function monoMove(f, g) {
    const { V, me } = f;
    if (!me.can.mono) return null;
    const others = V.players.filter(p => p.id !== f.id && !p.gone), held = others.reduce((s, p) => s + p.cards, 0);
    if (held < 6) return null;
    // whose cards are what can't be seen: guess from what their buildings make
    const made = k => Object.keys(V.towns).reduce((s, c) => V.towns[c].id === f.id ? s : s + CORNERS[c].tiles.reduce((x, t) => x + (LAND[V.tiles[t].kind] === k ? DOTS[V.tiles[t].num] * (V.towns[c].city ? 2 : 1) : 0), 0), 0);
    const need = stillNeed(f, g), wanted = KINDS.filter(k => need[k] && made(k) > 0);
    const kind = top(wanted.length ? wanted : KINDS, made);
    return {
      key: "mono", name: "Play monopoly",
      why: `Name ${kind}: everyone else must give you all of it. The others hold ${held} cards, and their buildings make ${kind} often.`,
      how: "Tap Monopoly, or My cards and then Play. Then name it.",
      act: step(V, { t: "mono", kind })
    };
  }
  function roadsMove(f) {
    const { V, me } = f;
    if (!me.can.roads) return null;
    const toward = !f.spots.length && !!f.path;
    if (!toward && !(f.self.road >= 3 && V.longest !== f.id)) return null;
    return {
      key: "roads", name: "Play road building",
      why: toward ? "Two free roads take you toward your next settlement without using any cards."
        : `Two free roads: your line is ${f.self.road} long, and the longest line of 5 or more is worth 2 points.`,
      how: "Tap Roads, or My cards and then Play.",
      act: step(V, { t: "roads" })
    };
  }

  /* ---------- trading ---------- */
  // an answer to my offer that brings me closer: { id, a, need }
  function goodAnswer(f, g) {
    const { V } = f;
    if (!V.offer) return null;
    const goalCost = g ? g.cost : {}, before = sum(lack(f.hand, goalCost));
    let best = null;
    for (const id of Object.keys(V.offer.answers)) {
      const a = V.offer.answers[id];
      if (a === "no" || !KINDS.every(k => f.hand[k] >= (a.get[k] || 0))) continue;
      const after = {};
      for (const k of KINDS) after[k] = f.hand[k] + (a.give[k] || 0) - (a.get[k] || 0);
      const gain = before - sum(lack(after, goalCost));
      if (gain > 0 && sum(a.get) <= sum(a.give) + 1 && (!best || gain > best.gain)) best = { id, a, gain, need: lack(after, goalCost) };
    }
    return best;
  }
  function dealMove(f, g, name) {
    const x = goodAnswer(f, g);
    if (!x) return null;
    return {
      key: "deal", name: `Trade with ${name(x.id)}`,
      why: `You give ${words(x.a.get)} and get ${words(x.a.give)}. ${sum(x.need) ? `Then only ${moreWords(x.need)} and you have ${g.name}.` : `Then you have the cards for ${g.name}.`}`,
      how: "Tap Trade, then the Trade button beside their name.",
      act: step(f.V, { t: "deal", n: f.V.offer.n, with: x.id, give: x.a.give, get: x.a.get })
    };
  }
  const silent = (f) => f.V.offer ? f.V.players.filter(p => p.id !== f.id && !p.gone && f.V.offer.answers[p.id] === undefined).map(p => p.id) : [];
  function waitMove(f, name) {
    const who = silent(f);
    if (!who.length) return null;
    return {
      key: "drop", name: "Give them a moment",
      why: `${and(who.map(name))} ${who.length > 1 ? "have" : "has"} not answered your offer yet. If nobody takes it, take it back and look here again.`,
      how: "Tap Trade, then “Take back”.",
      act: step(f.V, { t: "drop" })
    };
  }
  // offers of mine since the dice were last rolled (from the last few things that happened)
  function offered(f) {
    const out = [];
    for (let i = f.V.log.length - 1; i >= 0; i--) {
      const e = f.V.log[i];
      if (e.k === "roll" || e.k === "end") break;
      if (e.k === "offer" && e.a === f.id) out.push(e);
    }
    return out;
  }
  function offerMove(f, g) {
    const { V, me } = f;
    if (!g || !me.can.offer || V.offer || offered(f).length >= 2) return null;
    const need = stillNeed(f, g), n = sum(need);
    if (n < 1 || n > 2) return null;
    const give = top(KINDS.filter(k => spare(f, g, k) > 0), k => spare(f, g, k));
    if (!give || !V.players.some(p => p.id !== f.id && !p.gone && p.cards > 0)) return null;
    const want = top(KINDS.filter(k => need[k]), k => need[k] * 100 - (f.produces[k] || 0));
    if (offered(f).some(e => e.give[give] && e.get[want])) return null;
    return {
      key: "offer", name: `Offer 1 ${give} for 1 ${want}`,
      why: `You need ${moreWords(need)} for ${g.name}, and you can spare the ${give}. A player may say yes, which costs far less than the bank.`,
      how: `Tap Trade, set I give ${give} and I want ${want}, then “Offer this”.`,
      act: step(V, { t: "offer", give: { [give]: 1 }, get: { [want]: 1 } })
    };
  }
  // one trade with the bank toward goal g (or, with loose set, any surplus away)
  function bankMove(f, g) {
    const { V, me } = f;
    if (!g) return null;
    const need = stillNeed(f, g);
    const want = top(KINDS.filter(k => need[k] && V.bank[k] > 0), k => need[k] * 100 - (f.produces[k] || 0));
    if (!want) return null;
    const give = top(KINDS.filter(k => k !== want && spare(f, g, k) >= me.can.rates[k]), k => spare(f, g, k) - me.can.rates[k]);
    if (!give) return null;
    const after = sum(need) - 1;
    return {
      key: "bank", name: `Trade ${me.can.rates[give]} ${give} for 1 ${want}`,
      why: `Give the bank ${me.can.rates[give]} ${give} and take 1 ${want}. ${after ? `Then you are ${plural(after, "card")} short of ${g.name}.` : `Then you have the cards for ${g.what === "road" && g.now ? "a road" : g.name}.`}`,
      how: `Tap Trade, set I give ${give} and I want ${want}, then “Ask the bank”.`,
      act: step(V, { t: "bank", give, get: want })
    };
  }
  function buyMove(f, g, many) {
    const { V, me } = f;
    if (!me.can.buy) return null;
    const after = {};
    for (const k of KINDS) after[k] = f.hand[k] - (COST.dev[k] || 0);
    const harmless = !g || g.what === "dev" || sum(lack(after, g.cost)) <= sum(lack(f.hand, g.cost));
    if (!harmless && !many) return null;
    return {
      key: "buy", name: "Buy a development card",
      why: many ? `You hold ${sum(f.hand)} cards, and a 7 would make you throw away half. A development card puts 3 of them to use.`
        : "You have the cards to spare. It may be a knight, a point or a free present from the bank; you can play it from your next turn.",
      how: "Tap Card.",
      act: step(V, { t: "buy" })
    };
  }
  function endMove(f, g) {
    const { V } = f, n = sum(f.hand), need = g ? lack(f.hand, g.cost) : {};
    let why = !g ? "There is nothing more you can do this turn."
      : sum(need) ? `Keep your cards: for ${g.name} you still need ${moreWords(need)}.`
        : "Keep your cards for later: nothing else helps you now.";
    if (n > 7) why += ` You hold ${n}, so a 7 before your next turn would cost you half.`;
    return { key: "end", name: "End your turn", why, how: "Tap “End my turn”.", act: step(V, { t: "end" }) };
  }

  function turnMove(f, name) {
    const list = goals(f), g = list[0] || null, many = sum(f.hand) > 7;
    const first = (...tries) => { for (const t of tries) { const m = t(); if (m) return m; } return null; };
    const close = f.me.points + 2 >= 10;            // two more points win: the army or the longest road first
    return first(
      () => close ? knightMove(f) : null,
      () => close ? longestMove(f, g) : null,
      () => cityMove(f),
      () => townMove(f),
      () => knightMove(f),
      () => plentyMove(f, list),
      () => longestMove(f, g),
      () => roadsMove(f),
      () => monoMove(f, g),
      () => dealMove(f, g, name),
      () => pathMove(f),
      () => buyMove(f, g, false),
      () => waitMove(f, name),
      () => offerMove(f, g),
      () => first(...list.filter(x => x.what !== "dev" && sum(stillNeed(f, x)) === 1).map(x => () => bankMove(f, x))),
      () => bankMove(f, g),
      () => many ? buyMove(f, g, true) : null,
      () => many && bestEdge(f) !== null && spare(f, g, "brick") > 0 && spare(f, g, "lumber") > 0 ? buildRoad(f, bestEdge(f)) : null,
      () => endMove(f, g)
    );
  }

  function rollMove(f) {
    const knight = f.blocked ? knightMove(f) : null;
    if (knight) return knight;
    return {
      key: "roll", name: "Roll the dice",
      why: "Each tile with the number you roll pays everyone who has a building on it.",
      how: "Tap “Roll”.",
      act: step(f.V, { t: "roll" })
    };
  }

  /* ---------- setting up ---------- */
  function placeMove(f) {
    const { V, me } = f;
    if (V.want === "town") {
      const at = top(me.can.put, f.worth), kinds = kindsAt(V, at), second = f.mine.length > 0;
      const got = {};
      for (const t of CORNERS[at].tiles) { const k = LAND[V.tiles[t].kind]; if (k) got[k] = (got[k] || 0) + 1; }
      const fresh = kinds.filter(k => !f.produces[k]);
      return {
        key: "put", name: "Place your settlement here",
        why: `Take ${cornerName(V, at)}. The dots under a number show how often it is rolled; this corner has ${dotsAt(V, at)} of them (more is better) and gives ${and(kinds)}.` +
          (second ? ` You get ${words(got)} right away${fresh.length && fresh.length < kinds.length ? ` (${and(fresh)} ${fresh.length > 1 ? "are" : "is"} new to you)` : ""}.` : "") + harborNote(f, at),
        how: "Tap the white dot there, then “Build here”.",
        act: step(V, { t: "put", at })
      };
    }
    const from = f.mine.find(c => !CORNERS[c].edges.some(e => V.roads[e] === f.id));
    const ahead = e => {
      const w = EDGES[e].corners.find(c => c !== from);
      const next = CORNERS[w].corners.filter(c => c !== from && f.open(c));
      return { e, to: next.length ? top(next, f.worth) : null };
    };
    const best = top(me.can.road.map(ahead), x => x.to === null ? -1 : f.worth(x.to));
    return {
      key: "put", name: "Place your road here",
      why: `Put it on ${edgeName(V, best.e)}.` + (best.to === null ? "" : ` It points toward ${cornerName(V, best.to)}, a good place for your next settlement.`),
      how: "Tap that side next to your settlement, then “Build here”.",
      act: step(V, { t: "road", at: best.e })
    };
  }

  /* ---------- a 7 ---------- */
  function tossMove(f) {
    const { V, me } = f;
    const g = goals(f).find(x => x.what !== "dev") || { name: "a development card", cost: COST.dev };
    const hand = Object.assign({}, f.hand), cards = {};
    for (let n = me.toss; n > 0; n--) {
      const k = top(KINDS.filter(x => hand[x] > 0), x => (hand[x] - (g.cost[x] || 0)) * 100 + hand[x]);
      hand[k]--;
      cards[k] = (cards[k] || 0) + 1;
    }
    const need = lack(hand, g.cost), kept = Object.fromEntries(KINDS.map(k => [k, Math.min(hand[k], g.cost[k] || 0)]));
    return {
      key: "toss", name: `Throw away ${words(cards)}`,
      why: !sum(need) ? `You keep ${words(kept)}: enough for ${g.name}.`
        : sum(kept) ? `You keep ${words(kept)}, the cards closest to ${g.name} (still missing ${words(need)}).` : "These are the ones you have most of.",
      how: "Use plus to pick those cards, then tap the Throw away button.",
      act: step(V, { t: "toss", cards })
    };
  }

  /* ---------- the robber ---------- */
  function robMove(f, name) {
    const { V, me } = f;
    const on = t => TILES[t].corners.filter(c => V.towns[c]).map(c => V.towns[c]);
    const lead = id => V.players.find(p => p.id === id);
    const theirs = t => on(t).filter(b => b.id !== f.id && !lead(b.id).gone);
    const score = t => on(t).reduce((s, b) => {
      const dots = DOTS[V.tiles[t].num] || 0;
      return b.id === f.id ? s - 30 - dots : lead(b.id).gone ? s : s + (b.city ? 2 : 1) * dots * (1 + lead(b.id).points / 4);
    }, 0) + (me.can.rob[t].length ? 3 + Math.max(...me.can.rob[t].map(id => lead(id).points)) : 0);
    const tile = +top(Object.keys(me.can.rob), t => score(+t));
    const from = top(me.can.rob[tile], id => lead(id).points * 100 + lead(id).cards);
    const whose = theirs(tile), ids = [...new Set(whose.map(b => b.id))];
    const own = on(tile).some(b => b.id === f.id);
    let why = `Put it on ${tileName(V, tile)}. `;
    why += ids.length ? `That stops ${and(ids.map(id => `${name(id)} (${plural(lead(id).points, "point")})`))} from getting cards there` : "Nobody else builds there";
    why += !own ? ", and none of your buildings are on it." : ids.length ? "; one of your buildings is on it too." : "; only you have a building on it.";
    if (from !== null) why += ` You take a card from ${name(from)}.`;
    return {
      key: "rob", name: "Move the robber",
      why,
      how: `Tap that tile${me.can.rob[tile].length > 1 ? `, choose ${name(from)}` : ""}, then “Move the robber”.`,
      act: step(V, from === null ? { t: "rob", tile } : { t: "rob", tile, from })
    };
  }

  /* ---------- somebody else's offer ---------- */
  const terms = (V, name) => {
    const o = V.offer;
    return `${name(V.turn)} ${sum(o.give) ? `gives ${words(o.give)}` : "asks what you want"} and ${sum(o.get) ? `wants ${words(o.get)}` : "asks what you give"}.`;
  };
  function answerMove(f, name) {
    const { V, me } = f, o = V.offer;
    const g = goals(f).find(x => x.what !== "dev") || null, cost = g ? g.cost : COST.dev, goalName = g ? g.name : "a development card";
    const turn = V.players.find(p => p.id === V.turn);
    const say = (key, label, why, how, a) => ({ key, name: label, why, how, act: step(V, Object.assign({ t: "answer", n: o.n }, a)) });
    const no = why => say("no", "Say no", why, "Tap “No”.", { yes: false });
    if (turn.points >= 8) return no(`${name(V.turn)} has ${turn.points} points and is close to winning: don’t help.`);
    const before = sum(lack(f.hand, cost));
    if (me.can.yes) {
      const after = {};
      for (const k of KINDS) after[k] = f.hand[k] + (o.give[k] || 0) - (o.get[k] || 0);
      const need = lack(after, cost);
      if (sum(need) < before) return say("yes", "Say yes", `You give ${words(o.get)} and get ${words(o.give)}. ${sum(need) ? `That brings you closer to ${goalName}.` : `Then you have the cards for ${goalName}.`}`, "Tap “Yes”.", { yes: true });
    }
    const give = top(KINDS.filter(k => f.hand[k] > (cost[k] || 0)), k => f.hand[k] - (cost[k] || 0));
    const need = lack(f.hand, cost);
    // ask for what they offer, if I need it; else for what I need most
    const want = KINDS.filter(k => k !== give && need[k]);
    const get = want.find(k => o.give[k]) || (sum(o.give) ? null : want[0]);
    if (give && get) return say("change", "Change the offer", `Offer 1 ${give} for 1 ${get} instead: you can spare the ${give}, and you need ${get} for ${goalName}.`,
      `Tap “${sum(o.give) && sum(o.get) ? "Change it" : "Make an offer"}”, set I give ${give} and I want ${get}, then “Send this back”.`, { give: { [give]: 1 }, get: { [get]: 1 } });
    return no(before ? `This trade would not bring you closer to ${goalName}.` : `You already have the cards for ${goalName}: keep them.`);
  }

  /* ---------- every other move, legal or not ---------- */
  const BUILD = [
    ["road", "Build a road", "road", "roads", "No free side next to your roads and buildings."],
    ["town", "Build a settlement", "town", "towns", "No free corner on your roads: build a road first."],
    ["city", "Build a city", "city", "cities", "You have no settlement to turn into a city."],
    ["buy", "Buy a development card", "dev", null, ""]
  ];
  const LEFT = { roads: "roads", towns: "settlements", cities: "cities" };
  const PLAY = { knight: "Play a knight", roads: "Play road building", plenty: "Play year of plenty", mono: "Play monopoly" };
  const PLAY_TEXT = { knight: "Move the robber and take a card.", roads: "Two free roads.", plenty: "Any two cards from the bank.", mono: "Everyone’s cards of one kind." };
  function others(f) {
    const { V, me, self } = f, also = [], not = [];
    const mine = V.turn === f.id, main = mine && V.phase === "main" && !V.free, late = !mine ? "Only on your turn." : V.phase === "roll" ? "Roll first." : "";
    const yes = (key, name, text) => also.push({ key, name, text });
    const no = (key, name, text) => not.push({ key, name, text });
    for (const [key, name, cost, left, nowhere] of BUILD) {
      const legal = main && (key === "buy" ? me.can.buy : me.can[key].length > 0);
      const need = lack(f.hand, COST[cost]);
      if (legal) { yes(key, name, `Costs ${words(COST[cost])}.`); continue; }
      const short = sum(need) ? `You need ${moreWords(need)}.` : "You have the cards.";
      if (left && !self[left]) no(key, name, `You have no ${LEFT[left]} left.`);
      else if (key === "buy" && !V.devLeft) no(key, name, "No development cards are left.");
      else if (!main) no(key, name, `${late || "Place your free road first."} ${short}`);
      else no(key, name, sum(need) ? short : nowhere);
    }
    const banks = KINDS.filter(k => f.hand[k] >= me.can.rates[k] && KINDS.some(x => x !== k && V.bank[x] > 0));
    if (main && banks.length) yes("bank", "Trade with the bank", `You can give ${and(banks.map(k => `${me.can.rates[k]} ${k}`)).replace(/ and ([^,]*)$/, " or $1")} for any 1 card.`);
    else no("bank", "Trade with the bank", !main ? late || "Place your free road first." : `You need ${Math.min(...KINDS.map(k => me.can.rates[k]))} or more of one kind.`);
    if (main && me.can.offer) yes("offer", "Offer a trade", "Say what you give and want; the others answer.");
    else no("offer", "Offer a trade", !mine ? "Only whoever is on turn can offer. Answer their offers." : !main ? late || "Place your free road first." : "No more offers this turn.");
    if (main && V.offer) {
      const can = Object.keys(V.offer.answers).some(id => { const a = V.offer.answers[id]; return a !== "no" && KINDS.every(k => f.hand[k] >= (a.get[k] || 0)); });
      if (can) yes("deal", "Take an answer to your offer", "Tap Trade to see who said what.");
      yes("drop", "Take your offer back", "Nothing is lost: you can offer again.");
    }
    let held = 0;
    for (const k of Object.keys(PLAY)) {
      const mineK = me.dev.filter(d => d.k === k);
      if (!mineK.length) continue;
      held++;
      if (me.can[k]) yes(k, PLAY[k], PLAY_TEXT[k]);
      else no(k, PLAY[k], !mine ? "Only on your turn." : mineK.every(d => d.fresh) ? "Bought this turn: play it next turn."
        : V.free ? "Place your free road first." : k === "roads" && !self.roads ? "You have no roads left." : k === "plenty" && !sum(V.bank) ? "The bank is empty."
          : k === "roads" && !EDGES.some((e, i) => V.roads[i] === undefined && e.corners.some(c => V.towns[c] ? V.towns[c].id === f.id : CORNERS[c].edges.some(x => V.roads[x] === f.id))) ? "No free place for a road."
            : "One development card a turn.");
    }
    if (!held) no("dev", "Play a development card", "You have none to play.");
    if (main) yes("end", "End your turn", "The next player rolls.");
    else if (mine) no("end", "End your turn", V.phase === "roll" ? "Roll first." : "Place your free road first.");
    return { also, not };
  }

  /* ---------- what is going on ---------- */
  function waiting(f, V, name) {
    const them = name(V.turn);
    if (V.phase === "place") return `${them} is placing a ${V.want === "town" ? "settlement" : "road"}.`;
    if (V.phase === "toss") return `Waiting for ${and(V.wait.who.map(name))} to throw away cards.`;
    if (V.phase === "robber") return `${them} is moving the robber.`;
    if (V.free > 0) return `${them} is placing free roads.`;
    if (V.phase === "roll") return `${them} is about to roll.`;
    const a = f && V.offer && V.offer.answers[f.id];
    if (a) return a === "no" ? `You said no to ${them}.` : `${a.yes ? "You said yes" : "You sent your own offer"}: ${them} decides.`;
    return `${them} is trading and building.`;
  }
  function meanwhile(f) {
    if (f.V.phase === "place") return f.mine.length < 2 ? "Meanwhile: look for a free corner with many dots." : "";
    const g = goals(f)[0];
    if (!g) return "";
    const need = lack(f.hand, g.cost);
    return sum(need) ? `Meanwhile: for ${g.name} you still need ${moreWords(need)}.` : `Meanwhile: you have the cards for ${g.name}. Build on your turn.`;
  }

  function now(V, name = id => id) {
    if (!V || V.over) return null;
    const none = { best: null, also: [], not: [] };
    if (!V.me) return Object.assign(none, { say: `You are watching. ${waiting(null, V, name)}`, mine: false });
    const f = facts(V), me = V.me, mine = V.turn === f.id;
    const result = (say, best, lists) => {
      const out = { say, mine: true, best, also: [], not: [] };
      if (lists) {
        out.also = lists.also.filter(x => !best || x.key !== best.key);
        out.not = lists.not.filter(x => !best || x.key !== best.key);
      }
      return out;
    };
    const wait = lists => {
      const out = result(`${waiting(f, V, name)} ${meanwhile(f)}`.trim(), null, lists);
      out.mine = false;
      return out;
    };
    const after = text => ({ key: "after", name: "Build and trade", text });

    if (V.phase === "place") {
      if (!mine) return wait();
      const town = V.want === "town";
      return result(town ? `Setting up: place your ${f.mine.length ? "second" : "first"} settlement.` : "Now place a road next to that settlement.", placeMove(f),
        { also: [{ key: "other", name: town ? "Another corner" : "Another side", text: `Any lit ${town ? "corner" : "side"} is allowed.` }], not: [] });
    }
    if (V.phase === "toss") {
      if (!me.toss) return wait();
      return result(`A 7 was rolled: throw away ${plural(me.toss, "card")}.`, tossMove(f),
        { also: [{ key: "other", name: "Pick other cards", text: `Any ${me.toss} of your cards will do.` }], not: [after("After the throwing away and the robber.")] });
    }
    if (V.phase === "robber") {
      if (!mine) return wait();
      return result("You move the robber: pick a tile, and whom to take a card from.", robMove(f, name),
        { also: [{ key: "other", name: "Another tile", text: "Any tile but the one it stands on." }], not: [after("First move the robber.")] });
    }
    if (mine) {
      if (V.free > 0) {
        const best = freeRoadMove(f);
        return result("Road building: place your free road.", best,
          { also: [{ key: "other", name: "Another side", text: "Any lit side is allowed." }], not: [after("First place your free roads.")] });
      }
      if (V.phase === "roll") return result("Your turn: roll the dice.", rollMove(f), others(f));
      return result("Your turn: trade, build or end your turn.", turnMove(f, name), others(f));
    }
    if (V.offer && me.can.answer && V.offer.answers[f.id] === undefined) {
      const best = answerMove(f, name), o = V.offer, also = [], not = [];
      if (me.can.yes) also.push({ key: "yes", name: "Say yes", text: `You give ${words(o.get)} and get ${words(o.give)}.` });
      else {
        const short = lack(f.hand, o.get);
        not.push({ key: "yes", name: "Say yes", text: !sum(o.give) || !sum(o.get) ? "Their offer is only one side: make your own instead." : `You need ${moreWords(short)}.` });
      }
      also.push({ key: "no", name: "Say no", text: "Nothing happens to your cards." });
      if (sum(f.hand)) also.push({ key: "change", name: "Change the offer", text: "Say what you would give and want instead." });
      else not.push({ key: "change", name: "Change the offer", text: "You have no cards to give." });
      return result(`An offer for you: ${terms(V, name)}`, best, { also, not });
    }
    return wait(others(f));
  }

  return { goal, turns, moves, now };
})();
if (typeof module !== "undefined") module.exports = CatanGuide;
