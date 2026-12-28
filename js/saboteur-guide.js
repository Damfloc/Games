/* Saboteur's texts and advice for the Help dialog (js/shared/guide.js). Pure: no screens. It works from one
   player's view alone (SaboteurRules.view).
     SaboteurGuide = { goal, turns, moves, now(view, name) }     name(id): how to write a player, already escaped
   Every move in now() and in moves carries a key, for the page's pictures and the tests; it is never shown.

   The phone lies on a table. say, best, also and not are the same for a digger and a saboteur, and whatever
   I saw with a map: they give advice for both sides, from the mine and my cards alone (the page shows those
   openly). What depends on my role and my maps is only in `secret` (held down to read), and its move is in
   `secretAct` (never shown; the tests play it). */
const SaboteurGuide = (() => {
  const R = typeof SaboteurRules !== "undefined" ? SaboteurRules : require("./saboteur-rules.js");
  const { card, spots, TOOLS } = R;
  const TOOL = { pick: "pickaxe", lamp: "lantern", cart: "cart" };
  const GOAL = ["top", "middle", "bottom"];
  const SIDES = [["N", 0, -1, "S"], ["E", 1, 0, "W"], ["S", 0, 1, "N"], ["W", -1, 0, "E"]];
  const WAY = { N: "up", E: "right", S: "down", W: "left" };

  /* ---------- the texts ---------- */
  const goal = [
    "<b>Diggers</b> want a tunnel from the start to the gold under one of the three goal cards. <b>Saboteurs</b> want the cards to run out first.",
    "Roles are secret. After three rounds, whoever has the most gold wins."
  ];
  const turns = [
    "<b>Look at your role</b> and tap Ready.",
    "<b>Play one card</b>: a tunnel, a broken or repaired tool, a map or a cave-in.",
    "<b>Or discard</b> one face down if you don’t want to play.",
    "<b>You draw</b> a new card while the pile lasts.",
    "<b>A round ends</b> when the tunnel reaches the gold, or when nobody has cards left."
  ];
  const moves = [
    { group: "Cards", key: "lay", name: "Tunnel", text: "Must join the tunnel from the start and fit every card next to it. It may be turned upside down." },
    { group: "Cards", key: "dead", name: "Dead end", text: "A tunnel card with a rock in the middle: nobody gets through." },
    { group: "Cards", key: "break", name: "Break a tool", text: "Put it on another player. With any broken tool they can’t lay tunnel." },
    { group: "Cards", key: "fix", name: "Repair a tool", text: "For yourself or anyone else. A double card repairs one of its two tools." },
    { group: "Cards", key: "map", name: "Map", text: "Look at one goal card. Only you see it." },
    { group: "Cards", key: "cave", name: "Cave-in", text: "Remove any tunnel card, except the start and the goals." },
    { group: "Also", key: "discard", name: "Discard", text: "Put one card away face down and draw." },
    { group: "Also", key: "ready", name: "Ready", text: "Tap it once you have seen your role." },
    { group: "Also", key: "done", name: "Done", text: "Tap it once you have looked at a goal." },
    { group: "Also", key: "next", name: "Next round", text: "The host moves on after the roles and the gold are shown." }
  ];

  /* ---------- words ---------- */
  const and = (list, last) => list.length > 1 ? list.slice(0, -1).join(", ") + ` ${last || "and"} ` + list[list.length - 1] : list[0] || "";
  const step = (V, a) => Object.assign(a, { step: V.step });
  function shape(c, flip) {
    const k = card(c, flip), ways = and(k.exits.split("").map(s => WAY[s]));
    return `${k.joined ? "tunnel" : "dead end"} open ${ways}`;
  }
  function place(x, y) {
    const parts = [x > 0 ? `${x} right` : x < 0 ? `${-x} left` : "", y < 0 ? `${-y} up` : y > 0 ? `${y} down` : ""].filter(Boolean);
    return parts.length ? `${and(parts)} of the start` : "on the start";
  }

  /* ---------- the mine ---------- */
  // how many more cards the tunnel needs to reach the targets (lower is nearer)
  function distance(V, cells, targets) {
    if (!targets.length) return 0;
    const at = new Map();
    for (const c of cells) at.set(c.x + "," + c.y, card(c.card, c.flip));
    V.goals.forEach(g => { if (g.shown) at.set(g.x + "," + g.y, card(g.card, g.flip)); });
    const under = new Set(V.goals.filter(g => !g.shown).map(g => g.x + "," + g.y));
    const best = new Map([["0,0", 0]]), layers = [[[0, 0]]];
    for (let d = 0; d < layers.length; d++) {
      const layer = layers[d] || [];
      for (let q = 0; q < layer.length; q++) {
        const [ux, uy] = layer[q], u = at.get(ux + "," + uy);
        if (under.has(ux + "," + uy)) continue;
        for (const [s, dx, dy, o] of SIDES) {
          if (u && !u.exits.includes(s)) continue;
          const x = ux + dx, y = uy + dy, k = x + "," + y;
          if (x < -3 || x > 11 || y < -6 || y > 6) continue;
          const c = at.get(k);
          if (c && (!c.joined || !c.exits.includes(o))) continue;
          const nd = c || under.has(k) ? d : d + 1;
          if (best.has(k) && best.get(k) <= nd) continue;
          best.set(k, nd);
          (layers[nd] = layers[nd] || []).push([x, y]);
        }
      }
    }
    const list = targets.map(g => { const v = best.get(g.x + "," + g.y); return v === undefined ? 30 : v; });
    return Math.min(...list) * 10 + list.reduce((a, b) => a + b, 0) / list.length;
  }

  // everything both sides start from: only the mine, the players and my cards
  function facts(V) {
    const me = V.me, self = V.players.find(p => p.id === me.id);
    const others = V.players.filter(p => !p.left && p.id !== me.id);
    const hand = me.hand.map((c, i) => Object.assign({ c, i }, card(c)));
    const lays = [];
    if (!self.broken.length) for (const h of hand) {
      if (h.type !== "path" && h.type !== "dead") continue;
      for (const flip of [false, true]) {
        if (flip && card(h.c, true).exits.split("").sort().join() === h.exits.split("").sort().join()) continue;
        for (const s of spots(V.cells, V.goals, h.c, flip)) lays.push({ h, flip, x: s.x, y: s.y });
      }
    }
    // who has laid tunnel that helps, and who dead ends
    const doubt = {};
    for (const c of V.cells) if (c.by) doubt[c.by] = (doubt[c.by] || 0) + (card(c.card).type === "dead" ? 3 : -0.5);
    return { V, me, self, others, hand, lays, doubt: p => doubt[p.id] || 0, of: type => hand.filter(h => h.type === type) };
  }

  /* ---------- the choices: { key, what, why, act }  "what" reads on after "If you're ...:" ---------- */
  const layMove = (f, l, why) => ({
    key: "lay", what: `lay your ${shape(l.h.c, l.flip)}, ${place(l.x, l.y)}`, why,
    act: step(f.V, { t: "lay", i: l.h.i, x: l.x, y: l.y, flip: l.flip })
  });
  const breakMove = (f, h, p, name, why) => ({ key: "break", what: `break ${name(p.id)}’s ${TOOL[h.tools[0]]}`, why, act: step(f.V, { t: "break", i: h.i, target: p.id }) });
  function repair(f, who, name, why) {
    for (const h of f.of("fix")) for (const p of who) {
      const tool = h.tools.find(t => p.broken.includes(t));
      if (tool) return { key: "fix", what: `repair ${p.id === f.me.id ? "your" : name(p.id) + "’s"} ${TOOL[tool]}`, why: why || "A broken tool stops all digging.", act: step(f.V, { t: "fix", i: h.i, target: p.id, tool }) };
    }
    return null;
  }
  function sabotage(f, list, name, why) {
    for (const p of list) for (const h of f.of("break")) if (!p.broken.includes(h.tools[0])) return breakMove(f, h, p, name, why);
    return null;
  }
  function discard(f, bad, goldKnown) {
    const worth = h => h.type === "dead" ? (bad ? 5 : 0) : h.type === "path" ? (bad ? 2 : 6) : h.type === "break" ? (bad ? 7 : 3) : h.type === "map" ? (goldKnown ? 0 : 4) : 4;
    const h = f.hand.slice().sort((a, b) => worth(a) - worth(b))[0];
    const what = h.type === "path" || h.type === "dead" ? `your ${shape(h.c)}` : `your ${{ break: "Break", fix: "Repair", map: "Map", cave: "Cave-in" }[h.type]} card`;
    return { key: "discard", what: `discard ${what}`, why: "Nothing in your hand helps right now, and this one you need least.", act: step(f.V, { t: "discard", i: h.i }) };
  }

  function digger(f, peeks, name) {
    const { V } = f;
    const gold = V.goals.findIndex((g, i) => peeks[i] === "gold");
    const targets = gold >= 0 ? [V.goals[gold]] : V.goals.filter((g, i) => !g.shown && peeks[i] !== "stone");
    const now = distance(V, V.cells, targets);
    let good = null;
    for (const l of f.lays) {
      if (l.h.type !== "path") continue;
      const after = distance(V, V.cells.concat({ x: l.x, y: l.y, card: l.h.c, flip: l.flip }), targets);
      // nearer first; then further right, nearer the middle row
      const score = (now - after) * 100 + l.x * 2 - Math.abs(l.y - (gold >= 0 ? V.goals[gold].y : 0));
      if (!good || score > good.score) good = { l, score, gain: now - after, after };
    }
    const laid = why => layMove(f, good.l, why);
    const mine = repair(f, [f.self], name);
    if (mine) return mine;
    if (good && good.gain >= 8) return laid(good.after < 1 ? "That reaches the goal." : "It brings the tunnel a step nearer the goals.");
    const unknown = [0, 1, 2].filter(i => !V.goals[i].shown && !peeks[i]);
    if (f.of("map").length && gold < 0 && unknown.length > 1)
      return { key: "map", what: `look at the ${GOAL[unknown[0]]} goal with your map`, why: "Knowing where the gold is saves cards.", act: step(V, { t: "map", i: f.of("map")[0].i, goal: unknown[0] }) };
    if (f.of("cave").length) {
      const rocks = V.cells.filter(c => (c.x || c.y)).map(c => ({ c, gain: now - distance(V, V.cells.filter(o => o !== c), targets) })).sort((a, b) => b.gain - a.gain)[0];
      if (rocks && rocks.gain >= 5) return { key: "cave", what: `collapse the card ${place(rocks.c.x, rocks.c.y)}`, why: "It stands in the way of the tunnel.", act: step(V, { t: "cave", i: f.of("cave")[0].i, x: rocks.c.x, y: rocks.c.y }) };
    }
    const suspects = f.others.filter(p => f.doubt(p) >= 1).sort((a, b) => f.doubt(b) - f.doubt(a));
    const stop = sabotage(f, suspects, name, "They have been laying dead ends.");
    if (stop) return stop;
    if (good && good.gain > 0) return laid("It opens a better way toward the goals.");
    const help = repair(f, f.others.filter(p => f.doubt(p) <= 0), name, "Another pair of hands digs again.");
    if (help) return help;
    if (good && good.gain >= -0.5 && f.hand.every(h => h.type === "path")) return laid("It widens the tunnel without spoiling the way.");
    return discard(f, false, gold >= 0);
  }

  function saboteur(f, peeks, name) {
    const { V } = f;
    const gold = V.goals.findIndex((g, i) => peeks[i] === "gold");
    const targets = gold >= 0 ? [V.goals[gold]] : V.goals.filter((g, i) => !g.shown && peeks[i] !== "stone");
    const now = distance(V, V.cells, targets);
    let hurt = null;
    for (const l of f.lays) {
      const lost = distance(V, V.cells.concat({ x: l.x, y: l.y, card: l.h.c, flip: l.flip }), targets) - now;
      const score = lost * 100 + (l.h.type === "dead" ? 1 : 0);
      if (!hurt || score > hurt.score) hurt = { l, score, lost };
    }
    const mine = repair(f, [f.self], name);
    if (mine) return mine;
    // whoever has helped the tunnel most
    const helpers = f.others.slice().sort((a, b) => f.doubt(a) - f.doubt(b));
    const late = now < 40;
    if (hurt && hurt.lost >= 8 && late) return layMove(f, hurt.l, "The tunnel is close, so this sets the diggers back.");
    const stop = sabotage(f, helpers, name, "A broken tool keeps them from digging.");
    if (stop) return stop;
    if (hurt && hurt.lost > 3) return layMove(f, hurt.l, "It makes the way to the goals longer.");
    if (f.of("cave").length) {
      const key = V.cells.filter(c => (c.x || c.y)).map(c => ({ c, lost: distance(V, V.cells.filter(o => o !== c), targets) - now })).sort((a, b) => b.lost - a.lost)[0];
      if (key && key.lost >= 8) return { key: "cave", what: `collapse the card ${place(key.c.x, key.c.y)}`, why: "The tunnel depends on that card.", act: step(V, { t: "cave", i: f.of("cave")[0].i, x: key.c.x, y: key.c.y }) };
    }
    return discard(f, true, gold >= 0);
  }

  /* ---------- the open lists ---------- */
  function lists(f, out) {
    const { V, self, others, of } = f;
    const item = (list, key, label, text) => list.push({ key, name: label, text });
    const tunnels = of("path").concat(of("dead"));
    if (f.lays.length) item(out.also, "lay", "Lay tunnel", "Tap a tunnel card, then a lit place in the mine.");
    else item(out.not, "lay", "Lay tunnel", self.broken.length ? `Your ${and(self.broken.map(t => TOOL[t]))} must be repaired first.` : !tunnels.length ? "You hold no tunnel card." : "None of your tunnel cards fits anywhere.");
    const can = {
      break: of("break").some(h => others.some(p => !p.broken.includes(h.tools[0]))),
      fix: of("fix").some(h => others.concat(self).some(p => h.tools.some(t => p.broken.includes(t)))),
      map: of("map").length > 0 && V.goals.some(g => !g.shown),
      cave: of("cave").length > 0 && V.cells.length > 1
    };
    const words = {
      break: ["Break a tool", "Stops another player from digging until it is repaired.", "a break card", "Those tools are all broken already."],
      fix: ["Repair a tool", "Yours or somebody else’s.", "a repair card", "No tool that your card repairs is broken."],
      map: ["Look at a goal", "Only you see what lies there.", "a map", "Every goal is face up."],
      cave: ["Cave-in", "Takes one tunnel card out of the mine.", "a cave-in", "There is no tunnel card to remove."]
    };
    for (const k of Object.keys(can)) {
      const [label, does, held, why] = words[k];
      if (can[k]) item(out.also, k, label, does);
      else item(out.not, k, label, of(k).length ? why : `You don’t hold ${held}.`);
    }
    item(out.also, "discard", "Discard a card", "Face down, and you draw a new one.");
  }

  const SIDE_NAME = { digger: "a digger", saboteur: "a saboteur" };
  function known(V) {
    const seen = GOAL.map((g, i) => V.goals[i].shown ? null : V.me.peeks[i] ? `${g}: ${V.me.peeks[i]}` : null).filter(Boolean);
    return `<p>You are <b>${SIDE_NAME[V.me.role]}</b>. Goals you have seen: ${seen.length ? seen.join(", ") : "none"}.</p>`;
  }

  /* ---------- now ---------- */
  function now(V, name = id => id) {
    if (!V) return null;
    const out = { say: "", mine: false, best: null, also: [], not: [] };
    if (V.over) { out.say = "The game is over."; return out; }
    const me = V.me, self = me && V.players.find(p => p.id === me.id);
    if (!me || self.left) { out.say = "You are watching."; return out; }
    out.mine = V.wait.who.includes(me.id);
    const playing = V.phase !== "roundEnd";
    if (V.phase === "role") {
      if (out.mine) {
        out.say = "Look at your role, then tap Ready.";
        out.best = { key: "ready", name: "See your role, then tap “Ready”", why: "Hold the picture to look, and keep the screen to yourself.", act: step(V, { t: "ready" }) };
      } else out.say = "Waiting for the others to look at their roles.";
    } else if (V.phase === "peek") {
      if (out.mine) {
        out.say = "You are looking at a goal.";
        out.best = { key: "done", name: "Look, then tap “Done”", why: "Hold the picture to look, and keep the screen to yourself.", act: step(V, { t: "done" }) };
      } else out.say = `${name(V.turn)} is looking at a goal.`;
    } else if (V.phase === "roundEnd") {
      out.say = `Round ${V.round} of 3 is over.`;
      if (out.mine) out.best = { key: "next", name: "“Next round”", why: "The host taps it when everyone has seen who was who.", act: step(V, { t: "next" }) };
    } else if (!out.mine) {
      out.say = `Waiting for ${name(V.turn)}. Meanwhile, watch who helps the tunnel and who spoils it.`;
    } else {
      out.say = "Your turn: play one card, or discard one.";
      const f = facts(V);
      // for both sides, as if I had seen no goal
      const dig = digger(f, {}, name), spoil = saboteur(f, {}, name);
      out.best = {
        key: "sides", name: "Choose for your side",
        why: `If you’re digging: ${dig.what}. If you’re a saboteur: ${spoil.what}.`,
        how: "Tap a card, then a place or a player. “Turn it” turns a tunnel card."
      };
      lists(f, out);
      const mine = (me.role === "saboteur" ? saboteur : digger)(f, me.peeks, name);
      out.secretAct = mine.act;
      out.secret = known(V) + `<p><b>Try this: ${mine.what}.</b> ${mine.why}</p>`;
    }
    if (playing && !out.secret) {
      const seen = V.phase === "peek" && me.looking !== null;
      out.secret = known(V) + `<p>${seen ? `At the ${GOAL[me.looking]} goal lies ${me.peeks[me.looking] === "gold" ? "the gold" : "a stone"}.`
        : me.role === "saboteur" ? "Stop the tunnel, and don’t get caught." : "Dig to the gold with the other diggers."}</p>`;
    }
    return out;
  }

  return { goal, turns, moves, now, TOOLS };
})();
if (typeof module !== "undefined") module.exports = SaboteurGuide;
