/* Forbidden Island's texts and advice for the Help dialog (js/shared/guide.js). Pure: no screens. It works from one
   player's view alone (IslandRules.view): all hands are open in this game, only the order of the piles is not.
     IslandGuide = { goal, turns, moves, now(view, name) }     name(id): how to write a player, already escaped
   Every move in now() and in moves carries a key, for the page's pictures and the tests; it is never shown.
   On my turn it tries every order of the actions left and suggests the first step of the best one. */
const IslandGuide = (() => {
  const R = typeof IslandRules !== "undefined" ? IslandRules : require("./island-rules.js");
  const ALL = R.SPOTS.map((s, i) => i);
  const gap = (i, j) => Math.abs(R.SPOTS[i][0] - R.SPOTS[j][0]) + Math.abs(R.SPOTS[i][1] - R.SPOTS[j][1]);
  // 1: beside, 2: diagonal, 0: neither
  const NEAR = ALL.map(i => ALL.map(j => {
    const r = Math.abs(R.SPOTS[i][0] - R.SPOTS[j][0]), c = Math.abs(R.SPOTS[i][1] - R.SPOTS[j][1]);
    return r + c === 1 ? 1 : r === 1 && c === 1 ? 2 : 0;
  }));
  const CARD = { bell: "Bell", lantern: "Lantern", mask: "Mask", compass: "Compass", lift: "Helicopter", sand: "Sandbags" };

  /* ---------- the texts ---------- */
  const goal = [
    "You all win or lose <b>together</b>. Collect the <b>4 treasures</b>, meet on the Helipad and fly off with a Helicopter card.",
    "You lose if the Helipad sinks, both tiles of a treasure you still need sink, somebody can’t swim to safety, or the water reaches the top."
  ];
  const turns = [
    "<b>Do up to 3 actions:</b> move, shore up a flooded tile, give a card, or take a treasure.",
    "<b>Draw 2 treasure cards.</b> A Waters Rise card raises the water.",
    "<b>Keep at most 5 cards.</b> Throw one away, or play a special card instead.",
    "<b>Draw flood cards.</b> A dry tile floods; a flooded one sinks for good.",
    "<b>Pawn on a sinking tile?</b> It swims to the next tile at once.",
    "Then the next player goes."
  ];
  const moves = [
    { group: "Actions", key: "move", name: "Move", text: "One tile up, down, left or right. A flooded tile is fine; a sunk one is not." },
    { group: "Actions", key: "shore", name: "Shore up", text: "Makes your tile or a neighbor dry again." },
    { group: "Actions", key: "give", name: "Give a card", text: "One treasure card to a player on your tile." },
    { group: "Actions", key: "take", name: "Take a treasure", text: "Give up 4 of its cards while you stand on one of its two tiles." },
    { group: "Actions", key: "done", name: "Done", text: "End your actions and draw your cards." },
    { group: "Cards", key: "draw", name: "Draw a card", text: "Two after your actions." },
    { group: "Cards", key: "flood", name: "Draw a flood card", text: "As many as the water meter shows." },
    { group: "Cards", key: "discard", name: "Throw a card away", text: "When you have more than 5." },
    { group: "Cards", key: "swim", name: "Swim", text: "Leave a tile that has just sunk. If nobody can, the game is lost." },
    { group: "Special cards", key: "lift", name: "Helicopter", text: "Any time: flies one or more pawns from one tile to any other. No action." },
    { group: "Special cards", key: "sand", name: "Sandbags", text: "Any time: dries any flooded tile. No action." },
    { group: "Special cards", key: "win", name: "Fly off the island", text: "All treasures found and everyone on the Helipad: play a Helicopter card and you win." },
    { group: "Roles", key: "explorer", name: "Explorer", text: "Also moves, shores up and swims diagonally." },
    { group: "Roles", key: "fly", name: "Pilot", text: "Once a turn, flies to any tile for one action." },
    { group: "Roles", key: "guide", name: "Navigator", text: "Moves another player up to two tiles for one action." },
    { group: "Roles", key: "engineer", name: "Engineer", text: "Shores up two tiles for one action." },
    { group: "Roles", key: "diver", name: "Diver", text: "Goes through flooded and sunk tiles in one action." },
    { group: "Roles", key: "messenger", name: "Messenger", text: "Gives cards to anyone, however far away." }
  ];

  /* ---------- words ---------- */
  const and = list => list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0] || "";
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const count = (p, card) => p.hand.filter(x => x === card).length;

  /* ---------- what matters on the island ---------- */
  function facts(V, name) {
    const id = V.me.id, c = V.me.can;
    const here = V.players.filter(p => !p.gone);
    const me = here.find(p => p.id === id), mine = here.indexOf(me);
    const alive = i => V.tiles[i].state !== "gone";
    const tile = i => R.TILES[Number(V.tiles[i].k.slice(1))];
    const treasureAt = i => tile(i).treasure;
    const home = ALL.find(i => V.tiles[i].k === R.LANDING);
    const tilesOf = t => ALL.filter(i => alive(i) && treasureAt(i) === t);
    const need = R.TREASURES.filter(t => !V.got.includes(t));
    const worth = i => {
      if (i === home) return 100;
      const t = treasureAt(i);
      if (t && need.includes(t)) return tilesOf(t).length === 1 ? 90 : tilesOf(t).every(j => V.tiles[j].state === "wet") ? 65 : 45;
      return 10 + (gap(i, home) <= 2 ? 10 : 0);
    };
    const inPile = i => !V.floodSeen.includes(i);     // its card can come next
    // where one step of a player can end, from every tile
    const graphs = {};
    function graph(role) {
      const kind = role === "diver" || role === "explorer" ? role : "walk";
      if (graphs[kind]) return graphs[kind];
      return (graphs[kind] = ALL.map(i => {
        if (kind !== "diver") return ALL.filter(j => alive(j) && (NEAR[i][j] === 1 || (kind === "explorer" && NEAR[i][j] === 2)));
        const out = [], seen = new Set([i]), todo = [i];
        while (todo.length) {
          const x = todo.pop();
          for (const y of ALL) {
            if (NEAR[x][y] !== 1 || seen.has(y)) continue;
            seen.add(y);
            if (alive(y)) out.push(y);
            if (V.tiles[y].state !== "dry") todo.push(y);
          }
        }
        return out;
      }));
    }
    // steps from every tile to the nearest goal, moving as p does
    const dists = new Map();
    function far(p, goals) {
      const key = p.role + goals.join();
      if (dists.has(key)) return dists.get(key);
      const next = graph(p.role), d = ALL.map(() => 99), todo = [];
      for (const g of goals) if (alive(g) && d[g]) { d[g] = 0; todo.push(g); }
      for (let k = 0; k < todo.length; k++) {
        const x = todo[k];
        for (const i of ALL) if (d[i] > d[x] + 1 && alive(i) && next[i].includes(x)) { d[i] = d[x] + 1; todo.push(i); }
      }
      dists.set(key, d);
      return d;
    }
    const owner = t => here.reduce((best, p) => (count(p, t) > count(best, t) ? p : best));
    const lifts = here.reduce((s, p) => s + count(p, "lift"), 0);
    const whose = p => p.id === id ? "you" : name(p.id);
    // a tile with the reason it matters
    const matters = i => i === home ? "the only way off the island" : treasureAt(i) && need.includes(treasureAt(i)) ? `a tile for the ${CARD[treasureAt(i)]} you still need`
      : gap(i, home) <= 2 ? "close to the Helipad" : "part of your paths";
    return { V, c, id, name, here, me, mine, alive, tile, treasureAt, home, tilesOf, need, worth, inPile, graph, far, owner, lifts, whose, matters,
      tn: i => i === home ? "the Helipad" : tile(i).name };
  }

  const step = (f, a) => Object.assign(a, { step: f.V.step });

  /* ---------- special cards, swimming, too many cards ---------- */
  function sandMove(f, at, why) {
    return { key: "sand", name: `Use Sandbags on ${f.tn(at)}`, why, how: "Tap your Sandbags card, then that tile, then “Use sandbags”.", act: step(f, { t: "sand", at }) };
  }
  function liftMove(f, from, to, who, why) {
    const names = and(who.map(q => q === f.id ? "yourself" : f.name(q)));
    return { key: "lift", name: `Fly ${names} to ${f.tn(to)}`, why, how: "Tap your Helicopter card, the pawns, then that tile, then “Fly here”.",
      act: step(f, { t: "lift", from, to, who }) };
  }
  // a special card worth playing now, on anybody's turn
  function special(f) {
    const { V, c, here, home, need } = f;
    const urgent = c.sand.filter(i => f.worth(i) >= 45 && f.inPile(i)).sort((a, b) => f.worth(b) - f.worth(a));
    // a tile that would end the game, or nearly, is saved at once
    if (urgent.length && (V.phase === "flood" || V.phase === "discard" || f.worth(urgent[0]) >= 90))
      return sandMove(f, urgent[0], `${urgent[0] === home ? "The Helipad" : f.tn(urgent[0])} is flooded and could sink with the next cards. It is ${f.matters(urgent[0])}.`);
    if (!c.lift) return null;
    if (V.got.length === 4 && f.lifts >= 2) {
      const from = Object.keys(c.lift.from).map(Number).find(i => i !== home);
      if (from !== undefined) return liftMove(f, from, home, c.lift.from[from], "All treasures are found. You have a spare Helicopter, and one more flies you all off.");
    }
    // early on, one Helicopter may go to bring a full set to its tile
    if (V.got.length < 4 && f.lifts >= 1 && V.mark < 6) for (const t of need) {
      const p = f.owner(t), to = f.tilesOf(t)[0];
      if (count(p, t) >= 4 && !f.tilesOf(t).includes(p.at) && Math.min(...f.tilesOf(t).map(j => gap(p.at, j))) > 2)
        return liftMove(f, p.at, to, [p.id], `${p.id === f.id ? "You have" : f.name(p.id) + " has"} 4 ${CARD[t]} cards but ${p.id === f.id ? "are" : "is"} far from its tiles. There is time to draw another Helicopter for the end.`);
    }
    return null;
  }
  function swimMove(f) {
    const { V, c, me, home, need } = f;
    const goals = V.got.length === 4 ? [home] : need.filter(t => count(me, t) >= 3).flatMap(f.tilesOf);
    const d = f.far(me, goals.length ? goals : [home]);
    const score = i => d[i] * 2 + (V.tiles[i].state === "dry" ? 0 : 1) + (f.worth(i) > 40 ? -.5 : 0);
    const to = c.swim.slice().sort((a, b) => score(a) - score(b))[0];
    const where = goals.length && V.got.length < 4 ? `a ${and([...new Set(goals.map(i => CARD[f.treasureAt(i)]))])} tile` : "the Helipad";
    return {
      key: "swim", name: `Swim to ${f.tn(to)}`,
      why: c.swim.length === 1 ? "It is the only tile you can reach." : to === home ? `It is ${V.tiles[to].state === "dry" ? "dry" : "flooded"}, and you have to end up there anyway.` : `It is ${V.tiles[to].state === "dry" ? "dry" : "flooded"} and ${d[to] === 0 ? `is ${where}` : d[to] < 99 ? `${plural(d[to], "step")} from ${where}` : "the best place you can reach"}.`,
      how: "Tap that tile, then “Swim here”.",
      act: step(f, { t: "swim", to })
    };
  }
  function discardMove(f) {
    const { V, c, me } = f;
    const wet = c.sand.slice().sort((a, b) => f.worth(b) - f.worth(a));
    if (wet.length) return sandMove(f, wet[0], "You have one card too many, and playing Sandbags is better than throwing a card away.");
    const value = card => {
      if (card === "lift") return count(me, "lift") > 1 || f.lifts > 1 ? 25 : 1000;
      if (card === "sand") return 60;
      if (V.got.includes(card)) return 0;
      if (count(me, card) > 4) return 1;
      return 10 + count(me, card) * 10 + (f.owner(card).id === me.id ? 5 : 0);
    };
    const card = c.discard.slice().sort((a, b) => value(a) - value(b))[0];
    const why = V.got.includes(card) ? `You already have the ${CARD[card]}, so this card is no use.`
      : card === "lift" ? "Another Helicopter card is still in the team for flying off."
      : card === "sand" ? "No tile is flooded that needs it."
      : count(me, card) > 4 ? `You need only 4 ${CARD[card]} cards and hold ${count(me, card)}.`
      : `You have only ${plural(count(me, card), CARD[card] + " card")}, your weakest set.`;
    return { key: "discard", name: `Throw away ${card === "sand" ? "" : "a "}${CARD[card]}`, why, how: "Tap that card, then “Throw away”.", act: step(f, { t: "discard", card }) };
  }

  /* ---------- my turn: every order of the actions left ---------- */
  function planTurn(f) {
    const { V, c, here, me, mine, home, need, far } = f;
    const WORTH = ALL.map(i => (f.alive(i) ? 1.2 * f.worth(i) * (f.inPile(i) ? 1 : .4) : 0));
    const next = f.graph(me.role);
    const holds = here.map(p => R.TREASURES.map(t => count(p, t)));
    function value(x) {
      let v = 0;
      for (const i of ALL) if (x.wet[i]) v -= WORTH[i];
      const got = V.got.length + (x.took ? 1 : 0);
      const wants = here.map(() => []);
      R.TREASURES.forEach((t, k) => {
        if (V.got.includes(t) || x.took === t) return void (v += 500);
        let best = 0, sum = 0;
        for (let n = 0; n < here.length; n++) {
          sum += x.holds[n][k];
          if (x.holds[n][k] > x.holds[best][k]) best = n;
        }
        const top = x.holds[best][k];
        v += [0, 8, 30, 70, 160][Math.min(top, 4)];
        for (let n = 0; n < here.length; n++) {
          if (n === best && top >= 4) wants[n].push([f.tilesOf(t), 25]);
          else if (x.holds[n][k] && sum >= 4) wants[n].push([f.tilesOf(t), 12]);
          else if (x.holds[n][k] && n !== best && top >= 2 && here[n].role !== "messenger") wants[n].push([[x.at[best]], 7]);
        }
      });
      wants.forEach((list, n) => {
        if (got === 4) return void (v -= 40 * far(here[n], [home])[x.at[n]]);
        let cost = 0;
        for (const [goals, weight] of list) cost = Math.max(cost, weight * Math.min(6, far(here[n], goals)[x.at[n]]));
        v -= n === mine ? cost : cost / 2;
      });
      const d = far(me, [x.at[mine]]);
      for (const i of ALL) if (x.wet[i]) v -= WORTH[i] * .06 * Math.min(5, d[i]);
      return v;
    }
    function steps(x) {
      const out = [], at = x.at[mine];
      const clone = () => ({ at: x.at.slice(), wet: x.wet.slice(), holds: x.holds, took: x.took, left: x.left - 1, free: false, flown: x.flown });
      if (x.left > 0 || x.free) {
        for (const i of [at].concat(ALL.filter(j => NEAR[at][j] === 1 || (me.role === "explorer" && NEAR[at][j] === 2)))) {
          if (!x.wet[i]) continue;
          const y = clone();
          y.wet[i] = false;
          if (x.free) y.left = x.left;
          else y.free = me.role === "engineer";
          out.push([{ t: "shore", at: i }, y]);
        }
      }
      if (x.left <= 0) return out;
      for (const i of next[at]) {
        const y = clone();
        y.at[mine] = i;
        out.push([{ t: "move", to: i }, y]);
      }
      if (me.role === "pilot" && !x.flown) {
        for (const i of ALL) {
          if (i === at || !f.alive(i) || next[at].includes(i)) continue;
          if (!(WORTH[i] >= 30 && x.wet[i]) && !f.treasureAt(i) && i !== home && !x.at.includes(i)) continue;
          const y = clone();
          y.at[mine] = i;
          y.flown = true;
          out.push([{ t: "fly", to: i }, y]);
        }
      }
      for (let n = 0; n < here.length; n++) {
        if (n === mine) continue;
        if (me.role === "messenger" || x.at[n] === at) {
          R.TREASURES.forEach((t, k) => {
            if (!x.holds[mine][k] || x.holds[n][k] >= 4 || V.got.includes(t) || x.took === t) return;
            const y = clone();
            y.holds = x.holds.map(h => h.slice());
            y.holds[mine][k]--;
            y.holds[n][k]++;
            out.push([{ t: "give", id: here[n].id, card: t }, y]);
          });
        }
        if (me.role === "navigator" && c.guide[here[n].id]) {
          for (const i of c.guide[here[n].id]) {
            const y = clone();
            y.at[n] = i;
            out.push([{ t: "guide", id: here[n].id, to: i }, y]);
          }
        }
      }
      const t = f.treasureAt(at), k = R.TREASURES.indexOf(t);
      if (t && !x.took && !V.got.includes(t) && x.holds[mine][k] >= 4) {
        const y = clone();
        y.took = t;
        y.holds = x.holds.map(h => h.slice());
        y.holds[mine][k] -= 4;
        out.push([{ t: "take" }, y]);
      }
      return out;
    }
    if (c.take) return [{ t: "take" }];
    let best = null;
    const seen = new Set();
    (function search(x, path) {
      const v = value(x) + x.left * .5;
      if (!best || v > best.v) best = { v, path };
      for (const [a, y] of steps(x)) {
        const key = y.at.join() + y.wet.map(Number).join("") + y.holds.join() + y.took + y.left + y.free + y.flown;
        if (seen.has(key)) continue;
        seen.add(key);
        search(y, path.concat(a));
      }
    })({ at: here.map(p => p.at), wet: ALL.map(i => V.tiles[i].state === "wet"), holds, took: null, left: V.left, free: V.free, flown: V.left > 0 && !c.fly.length }, []);
    return best.path;
  }

  // why this pawn is better off at "to" than at "from": the first thing it gets closer to
  function towards(f, p, from, to) {
    const { V, home } = f, you = p.id === f.id;
    const closer = goals => goals.length && f.far(p, goals)[to] < f.far(p, goals)[from];
    const says = (goals, what) => {
      const d = f.far(p, goals)[to];
      return d === 0 ? `It puts ${you ? "you" : f.name(p.id)} on ${what}.` : `It is closer to ${what}.`;
    };
    if (V.got.length === 4) return closer([home]) ? "All treasures are found. " + says([home], "the Helipad") : "";
    for (const t of f.need.slice().sort((a, b) => count(p, b) - count(p, a))) {
      if (count(p, t) >= 2 && closer(f.tilesOf(t))) return `${you ? "You have" : f.name(p.id) + " has"} ${count(p, t)} ${CARD[t]} cards. ${says(f.tilesOf(t), `a ${CARD[t]} tile`)}`;
    }
    for (const q of f.here) {
      if (q.id === p.id || !closer([q.at])) continue;
      const t = f.need.find(k => count(p, k) && count(q, k) >= 2);
      if (t) return `${q.id === f.id ? "You have" : f.name(q.id) + " has"} ${CARD[t]} cards too: meet to hand them over.`;
    }
    const wet = ALL.filter(i => V.tiles[i].state === "wet").sort((a, b) => f.worth(b) - f.worth(a)).find(i => closer([i]));
    if (wet !== undefined) return `It brings ${you ? "you" : f.name(p.id)} ${wet === to ? "to" : "nearer to"} ${f.tn(wet)}, which is flooded.`;
    for (const t of f.need) if (count(p, t) && closer(f.tilesOf(t))) return `${you ? "You have" : f.name(p.id) + " has"} ${plural(count(p, t), CARD[t] + " card")}. ${says(f.tilesOf(t), `a ${CARD[t]} tile`)}`;
    return "";
  }

  function turnMove(f) {
    const { V, c, me, name, here } = f;
    const path = planTurn(f);
    const a = path[0], later = path.slice(1);
    if (!a) {
      return {
        key: "done", name: "Done: draw your cards",
        why: V.left <= 0 ? "Your actions are used up." : "Moving now would not help, and nothing near needs shoring up.",
        how: "Tap “Done”.", act: step(f, { t: "done" })
      };
    }
    if (a.t === "take") {
      const t = f.treasureAt(me.at);
      return { key: "take", name: `Take the ${CARD[t]}`, why: `You have 4 ${CARD[t]} cards and you stand on ${f.tn(me.at)}.`,
        how: `Tap your tile, then “Take the ${t}”.`, act: step(f, a) };
    }
    if (a.t === "shore") {
      const i = a.at;
      const tn = f.tn(i);
      return { key: "shore", name: `Shore up ${tn}`,
        why: `${tn.charAt(0).toUpperCase() + tn.slice(1)} is ${f.matters(i)}. ${f.inPile(i) ? "It could sink with the next flood cards." : "Flooded tiles sink when their card comes back."}`,
        how: "Tap that tile, then “Shore up”.", act: step(f, a) };
    }
    if (a.t === "give") {
      const q = here.find(p => p.id === a.id), has = count(q, a.card);
      return { key: "give", name: `Give ${name(q.id)} a ${CARD[a.card]} card`,
        why: has + 1 >= 4 ? `With yours, ${name(q.id)} has all 4 ${CARD[a.card]} cards needed.` : `${name(q.id)} then has ${has + 1} of the 4 ${CARD[a.card]} cards needed.`,
        how: `Tap your ${CARD[a.card]} card, then “Give to ${name(q.id)}”.`, act: step(f, a) };
    }
    const mover = a.t === "guide" ? here.find(p => p.id === a.id) : me;
    let why = "";
    if (a.t !== "guide") {
      const shore = later.find(x => x.t === "shore"), take = later.find(x => x.t === "take"), give = later.find(x => x.t === "give");
      if (take) why = `From there you can take the ${CARD[f.treasureAt(a.to)] || CARD[f.treasureAt(later.filter(x => x.t === "move" || x.t === "fly").map(x => x.to).pop())] || "treasure"} this turn.`;
      else if (give) why = `There you can give ${name(give.id)} a ${CARD[give.card]} card.`;
      else if (shore) why = `From there you can shore up ${f.tn(shore.at)}, ${f.matters(shore.at)}.`;
    }
    if (!why) why = towards(f, mover, mover.at, a.to) || "It is the best place to be for the next turns.";
    if (a.t === "guide") return { key: "guide", name: `Send ${name(a.id)} to ${f.tn(a.to)}`, why, how: `Tap “Send someone”, pick ${name(a.id)}, tap that tile, then “Send ${name(a.id)} here”.`, act: step(f, a) };
    return { key: a.t, name: `${a.t === "fly" ? "Fly" : "Move"} to ${f.tn(a.to)}`, why,
      how: `Tap that tile, then “${a.t === "fly" ? "Fly" : "Move"} here”.`, act: step(f, a) };
  }

  /* ---------- the other moves ---------- */
  function others(f) {
    const { V, c, me } = f, also = [], not = [];
    const acting = V.phase === "act" && V.turn === f.id;
    const list = (key, name, yes, text, why) => (yes ? also : not).push({ key, name, text: yes ? text : why });
    if (V.phase === "swim") return { also, not };
    if (acting) {
      const none = V.left <= 0 ? "No actions left." : "";
      list("move", "Move", c.move.length, `To one of ${plural(c.move.length, "tile")}.`, none || "No tile is next to you.");
      if (me.role === "pilot") list("fly", "Fly", c.fly.length, "To any tile, once a turn.", none || "You have flown this turn.");
      if (me.role === "navigator") list("guide", "Send someone", Object.keys(c.guide).length, "Move another player up to 2 tiles.", none || "Nobody can be moved.");
      list("shore", "Shore up", c.shore.length, and(c.shore.map(f.tn)) + ".", none || "No flooded tile is in your reach.");
      const cards = me.hand.filter(x => R.TREASURES.includes(x));
      list("give", "Give a card", Object.keys(c.give).length, `To ${and(Object.keys(c.give).map(f.name))}.`,
        none || (!cards.length ? "You have no treasure card." : me.role === "messenger" ? "Nobody is left to give to." : "Nobody else is on your tile."));
      const best = f.need.slice().sort((a, b) => count(me, b) - count(me, a))[0];
      list("take", "Take a treasure", c.take, `The ${CARD[c.take]} is ready.`,
        !best ? "All four are found." : count(me, best) < 4 ? `You need 4 cards of one treasure; your best is ${count(me, best)} of ${CARD[best]}.` : none || `Stand on a ${CARD[best]} tile first.`);
      list("done", "Done", true, "End your actions and draw your cards.");
    }
    const hasLift = me.hand.includes("lift"), hasSand = me.hand.includes("sand");
    list("lift", "Helicopter", !!c.lift, "Fly pawns from one tile to any other, no action.", hasLift ? "Not while pawns are swimming." : "You have no Helicopter card.");
    list("sand", "Sandbags", c.sand.length, "Dry any flooded tile, no action.", !hasSand ? "You have no Sandbags card." : "No tile is flooded.");
    if (V.got.length === 4 || c.win) list("win", "Fly off the island", c.win, "Play a Helicopter card and win.",
      !hasLift ? "A player with a Helicopter card does this." : "Everyone must stand on the Helipad first.");
    return { also, not };
  }

  /* ---------- now ---------- */
  function now(V, name = id => id) {
    if (!V || V.over) return null;
    const none = { best: null, also: [], not: [] };
    const who = and(V.wait.who.filter(id => !V.me || id !== V.me.id).map(name));
    const waiting = V.phase === "act" ? `${name(V.turn)} is taking their actions.`
      : V.phase === "draw" ? `${who} is drawing treasure cards.`
      : V.phase === "flood" ? `${who} is drawing the flood cards.`
      : V.phase === "discard" ? `${who} has too many cards.` : `Waiting for ${who} to swim.`;
    if (!V.me) return Object.assign(none, { say: `You are watching. ${waiting}`, mine: false });
    const f = facts(V, name), c = f.c, awaited = V.wait.who.includes(f.id);
    const play = c.win ? { key: "win", name: "Fly everyone off the island", why: "All four treasures are found and everyone is on the Helipad. This wins the game.",
      how: "Tap “Fly everyone off the island”.", act: step(f, { t: "leaveIsland" }) } : V.phase === "swim" ? null : special(f);
    const lists = others(f);
    const out = (say, mine, best) => ({
      say, mine, best,
      also: lists.also.filter(x => !best || x.key !== best.key),
      not: lists.not.filter(x => !best || x.key !== best.key)
    });
    if (!awaited) {
      if (play) return out(`${waiting} You can play a card right now.`, true, play);
      const wet = ALL.filter(i => V.tiles[i].state === "wet").sort((a, b) => f.worth(b) - f.worth(a))[0];
      return out(`${waiting}${wet !== undefined ? ` Meanwhile: ${wet === f.home ? "the Helipad" : f.tn(wet)} is flooded and ${f.matters(wet)}.` : ""}`, false, null);
    }
    if (V.phase === "swim") return out("Your tile has sunk: swim to safety.", true, swimMove(f));
    if (V.phase === "discard") {
      const best = play || discardMove(f);
      const d = out("You have more than 5 cards: throw one away or play a special card.", true, best);
      if (best.key !== "discard") d.also.unshift({ key: "discard", name: "Throw a card away", text: "Any of your cards." });
      return d;
    }
    if (V.phase === "act") return out(`Your turn: ${V.left > 0 ? plural(V.left, "action") + " left" : V.free ? "one free shore up left" : "no actions left"}.`, true, play || turnMove(f));
    const drawing = V.phase === "draw";
    // someone else may want to play a card before the next flood card comes
    const saver = !drawing && !play && f.here.find(p => p.id !== f.id && p.hand.includes("sand"));
    const risk = saver && ALL.filter(i => V.tiles[i].state === "wet" && f.worth(i) >= 45 && f.inPile(i)).sort((a, b) => f.worth(b) - f.worth(a))[0];
    const next = drawing
      ? { key: "draw", name: "Draw a treasure card", why: `${plural(V.toDraw, "card")} still to draw this turn.`, how: "Tap “Draw a card”.", act: step(f, { t: "draw" }) }
      : { key: "flood", name: "Draw a flood card", why: typeof risk === "number"
          ? `${f.name(saver.id)} has Sandbags and ${f.tn(risk)} could sink: give them a moment first.`
          : `${plural(V.toDraw, "card")} to go: a dry tile floods, a flooded one sinks.`, how: "Tap “Draw a flood card”.", act: step(f, { t: "flood" }) };
    const best = play || next;
    const d = out(drawing ? "Draw your treasure cards." : "Draw the flood cards.", true, best);
    if (best !== next) d.also.unshift({ key: next.key, name: next.name, text: next.why });
    return d;
  }

  return { goal, turns, moves, now };
})();
if (typeof module !== "undefined") module.exports = IslandGuide;
