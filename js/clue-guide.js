/* Clue's texts and advice for the Help dialog (js/shared/guide.js). Pure: no screens. It works from one
   player's view alone (ClueRules.view).
     ClueGuide = { goal, turns, moves, now(view, name, card), solve(view) }
       name(id): how to write a player, already escaped     card(c): how to write a card ("r1" -> "Study")
   Every move in now() and in moves carries a key, for the page's pictures and the tests; it is never shown.

   The phone lies on a table. say, best, also and not never depend on my cards, on what I was shown or on what
   I could work out: all of that is in `secret` (held down to read). Where the right move depends on it, best
   names no move and the real one is in `secretAct` (never shown; the tests play it). */
const ClueGuide = (() => {
  const R = typeof ClueRules !== "undefined" ? ClueRules : require("./clue-rules.js");
  const { SUSPECTS, WEAPONS, ROOMS, board } = R;
  const KINDS = [SUSPECTS, WEAPONS, ROOMS], CARDS = SUSPECTS.concat(WEAPONS, ROOMS);
  const NAMES = {
    s1: "Madame Coral", s2: "Dr. Fern", s3: "Chef Saffron", s4: "Judge Slate", s5: "Baron Indigo", s6: "Nurse Ivory",
    w1: "candlestick", w2: "knife", w3: "lead pipe", w4: "revolver", w5: "rope", w6: "wrench",
    r1: "Study", r2: "Hall", r3: "Lounge", r4: "Library", r5: "Dining room", r6: "Billiard room", r7: "Conservatory", r8: "Ballroom", r9: "Kitchen"
  };

  /* ---------- the texts ---------- */
  const goal = [
    "Work out <b>who</b> did it, <b>with what</b> and <b>where</b>. Those three cards are in the envelope.",
    "Name all three in an accusation and you win. A wrong one puts you out of the running; if all but one are out, that one wins."
  ];
  const turns = [
    "<b>Move.</b> Roll the dice and tap a room: each says how many steps it is. Too far, and you stop on the way. In a corner room you may take the secret passage instead.",
    "<b>Suggest.</b> In a room you walk into, or were moved into, name a suspect and a weapon. The room is the one you are in.",
    "<b>Somebody answers.</b> The first player after you who holds one of the three shows you one card, in secret.",
    "<b>Cross it off.</b> A card somebody holds is not in the envelope. If somebody leaves, their cards are laid open.",
    "<b>Accuse</b> once you are sure, or end your turn."
  ];
  const moves = [
    { key: "roll", name: "Roll the dice", text: "Two dice. You walk that many squares, toward the room you tap. Too few: you stop on the way." },
    { key: "go", name: "Walk to a room", text: "Entering ends your walk. Doors can’t be blocked. You can’t go straight back into the room you just left." },
    { key: "passage", name: "Secret passage", text: "From a corner room straight to the opposite one, instead of rolling." },
    { key: "stay", name: "Stay and suggest", text: "Only if somebody’s suggestion moved you into this room since your last turn." },
    { key: "suggest", name: "Suggestion", text: "A suspect and a weapon, in your room. Naming your own cards is allowed and often clever." },
    { key: "show", name: "Show a card", text: "Asked and you hold one of the three? You must show one. You choose which." },
    { key: "accuse", name: "Accuse", text: "Once a game, on your turn. Right: you win. Wrong: you take no more turns but still show cards." },
    { key: "end", name: "End your turn", text: "The next player moves." }
  ];

  /* ---------- words ---------- */
  const and = (list, last) => list.length > 1 ? list.slice(0, -1).join(", ") + ` ${last || "and"} ` + list[list.length - 1] : list[0] || "";
  const step = (V, a) => Object.assign(a, { step: V.step });

  /* ---------- what follows from the view ---------- */
  // poss[card] = bits of who can hold it: one bit per player, the last one for the envelope
  function solve(V) {
    const players = V.players, n = players.length, ENV = 1 << n;
    const bit = id => 1 << players.findIndex(p => p.id === id);
    const start = {};
    for (const c of CARDS) start[c] = (ENV << 1) - 1;
    const put = (c, b) => { start[c] &= b; };
    const clauses = [];
    if (V.me) {
      for (const c of CARDS) if (V.me.hand.includes(c)) put(c, bit(V.me.id)); else start[c] &= ~bit(V.me.id);
      for (const s of V.me.seen) put(s.card, bit(s.from));
    }
    for (const o of V.open) for (const c of CARDS) if (o.cards.includes(c)) put(c, bit(o.id)); else start[c] &= ~bit(o.id);
    for (const h of V.history) {
      const named = [h.who, h.what, h.room];
      for (const id of h.cant) for (const c of named) start[c] &= ~bit(id);
      if (h.shown) clauses.push([bit(h.shown), named]);
    }
    const wrong = V.log.filter(e => e.k === "wrong").map(e => [e.who, e.what, e.room]);
    if (V.me && V.me.peek) V.me.peek.forEach(c => put(c, ENV));

    // narrows p down as far as it goes; false: it can't be like that
    function narrow(p) {
      let changed = true;
      const set = (c, v) => { if (p[c] !== v) { p[c] = v; changed = true; } };
      while (changed) {
        changed = false;
        for (let i = 0; i < n; i++) {
          const b = 1 << i, sure = CARDS.filter(c => p[c] === b), can = CARDS.filter(c => p[c] & b);
          if (sure.length > players[i].n || can.length < players[i].n) return false;
          if (sure.length === players[i].n) can.forEach(c => { if (p[c] !== b) set(c, p[c] & ~b); });
          else if (can.length === players[i].n) can.forEach(c => set(c, b));
        }
        for (const [b, named] of clauses) {
          const can = named.filter(c => p[c] & b);
          if (!can.length) return false;
          if (can.length === 1) set(can[0], b);
        }
        for (const kind of KINDS) {
          const can = kind.filter(c => p[c] & ENV), sure = kind.filter(c => p[c] === ENV);
          if (!can.length || sure.length > 1) return false;
          if (sure.length) can.forEach(c => { if (c !== sure[0]) set(c, p[c] & ~ENV); });
          else if (can.length === 1) set(can[0], ENV);
        }
        for (const t of wrong) {
          const open = t.filter(c => p[c] !== ENV);
          if (!open.length) return false;
          if (open.length === 1) set(open[0], p[open[0]] & ~ENV);
        }
        if (CARDS.some(c => !p[c])) return false;
      }
      return true;
    }
    const poss = Object.assign({}, start);
    narrow(poss);
    // one card at a time: suppose it is in the envelope; if that can't be, it isn't
    for (let again = true; again;) {
      again = false;
      for (const kind of KINDS) for (const c of kind) {
        if (!(poss[c] & ENV) || poss[c] === ENV) continue;
        const guess = Object.assign({}, poss, { [c]: ENV });
        if (!narrow(guess)) { poss[c] &= ~ENV; narrow(poss); again = true; }
      }
    }
    const env = KINDS.map(kind => kind.filter(c => poss[c] & ENV));
    return { env, poss, sure: env.every(l => l.length === 1) };
  }

  /* ---------- the choices ---------- */
  // is there something to learn in this room?
  const wanted = (V, k, r) => k.env[2].length > 1 ? k.env[2].includes(r) : V.me.hand.includes(r) || k.env[2][0] === r;
  const open = k => k.env[0].length > 1 || k.env[1].length > 1;

  function goChoice(V, k, card) {
    const reach = V.me.reach, sum = V.dice[0] + V.dice[1], rooms = Object.keys(reach).sort((a, b) => reach[a] - reach[b]);
    const near = rooms.filter(r => reach[r] <= sum), good = rooms.filter(r => wanted(V, k, r));
    let room = near.find(r => wanted(V, k, r)), why;
    if (room) why = k.env[2].length > 1 ? `The ${card(room)} may still be the room in the envelope, and you get there now.` : `You reach it now, and you know the room, so your question tests only the suspect and the weapon.`;
    else if (near.length && (open(k) || !good.length)) { room = near[0]; why = `You reach it now and can ask about a suspect and a weapon. No room you still need is close enough.`; }
    else { room = good[0] || rooms[0]; why = reach[room] <= sum ? `You reach it now.` : `It is the nearest room you still need, ${reach[room] - sum} steps more than you rolled.`; }
    return { key: "go", name: `${reach[room] <= sum ? "Walk to" : "Walk toward"} the ${card(room)}`, why, act: step(V, { t: "go", room }) };
  }
  function moveChoice(V, k, card) {
    const me = V.players.find(p => p.id === V.me.id), at = V.pawns[me.suspect];
    if (V.can.stay && wanted(V, k, at)) return { key: "stay", name: "Stay here and suggest", why: `The ${card(at)} is a room you still want to ask about, and you are in it.`, act: step(V, { t: "stay" }) };
    const to = V.can.passage && board.passages[at];
    if (to && wanted(V, k, to)) return { key: "passage", name: `Take the secret passage to the ${card(to)}`, why: `It gets you there for sure, and you still want to ask about that room.`, act: step(V, { t: "passage" }) };
    return { key: "roll", name: "Roll the dice", why: "It heads you for a room you still want to ask about.", act: step(V, { t: "roll" }) };
  }
  const accuseChoice = (V, k, card) => ({
    key: "accuse", name: `Accuse: ${k.env.map(l => card(l[0])).join(", ")}`,
    why: "Every other card is ruled out, so these three are in the envelope.",
    act: step(V, { t: "accuse", who: k.env[0][0], what: k.env[1][0], room: k.env[2][0] })
  });
  function suggestChoice(V, k, card) {
    const asked = c => V.history.filter(h => h.by === V.me.id && (h.who === c || h.what === c)).length;
    const one = i => {
      const list = k.env[i];
      if (list.length > 1) return list.slice().sort((a, b) => asked(a) - asked(b))[0];
      return KINDS[i].find(c => V.me.hand.includes(c)) || list[0];
    };
    const who = one(0), what = one(1);
    const why = k.env[0].length > 1 && k.env[1].length > 1 ? "Neither is ruled out yet, so the answer tells you something new."
      : open(k) ? "One of the two you already know about, so the answer tests the other one."
        : "You know the suspect and the weapon, so an answer can only be about the room.";
    return { key: "suggest", name: `Suggest ${card(who)} with the ${card(what)}`, why, act: step(V, { t: "suggest", who, what }) };
  }
  // which of my cards gives away least
  function showChoice(V, card, name) {
    const me = V.me, by = V.ask.by;
    // cards I certainly showed before: asked then, and I held only one of the three
    const before = V.history.filter(h => h.shown === me.id).map(h => ({ by: h.by, held: [h.who, h.what, h.room].filter(c => me.hand.includes(c)) })).filter(h => h.held.length === 1);
    const rank = c => (before.some(h => h.by === by && h.held[0] === c) ? 100 : 0) + (before.some(h => h.held[0] === c) ? 10 : 0) +
      (c[0] === "r" ? 0 : 1) + me.hand.filter(x => x[0] === c[0]).length / 10;
    const c = me.match.slice().sort((a, b) => rank(b) - rank(a))[0];
    const why = me.match.length === 1 ? "It is the only one of the three you hold."
      : rank(c) >= 100 ? `${name(by)} has seen it from you already, so this tells them nothing new.`
        : rank(c) >= 10 ? "Somebody has seen it already, so you give away as little as possible."
          : c[0] === "r" ? "Any of them will do." : "Rooms are the hardest to find out, so keep yours back.";
    return { key: "show", name: `Show ${c[0] === "s" ? "" : "the "}${card(c)}`, why, act: step(V, { t: "show", card: c }) };
  }

  const notes = (k, card) => "<p><b>Still possible</b></p>" +
    ["Who", "With what", "Where"].map((t, i) => `<p>${t}: ${k.env[i].map(card).join(", ")}</p>`).join("");
  const hidden = (k, card, c) => (c ? `<p><b>Try this: ${c.name}.</b> ${c.why}</p>` : "") + notes(k, card);

  /* ---------- now ---------- */
  const veiled = (key, name, why, how) => ({ key, name, why, how });
  const WHY = "What is best depends on your cards, so it is under “Hold to look”.";

  function now(V, name = id => id, card = c => NAMES[c]) {
    if (!V) return null;
    const out = { say: "", mine: false, best: null, also: [], not: [] };
    if (V.over) { out.say = "The game is over."; return out; }
    const me = V.me, turn = name(V.turn);
    const mine = !!me && V.wait.who.includes(me.id);
    out.mine = mine;
    if (!me) { out.say = `You are watching. ${turn} is on turn.`; return out; }
    const k = solve(V), self = V.players.find(p => p.id === me.id);
    const asked = V.ask && `${card(V.ask.who)}, ${card(V.ask.what)}, ${card(V.ask.room)}`;
    const item = (key, label, text) => ({ key, name: label, text });
    const no = (key, label, text) => out.not.push(item(key, label, text));

    if (!mine) {
      out.say = V.phase === "show" ? `${name(V.ask.at)} is choosing a card to show. Meanwhile: who couldn’t show tells you something.`
        : `Waiting for ${turn}. Meanwhile, listen: every suggestion tells you something.`;
      if (self.out) out.say = `You accused, so you only show cards now. ${turn} is on turn.`;
      out.secret = notes(k, card);
      return out;
    }
    let choice = null;
    if (V.phase === "move" && !V.dice) {
      const other = V.can.passage || V.can.stay;
      out.say = "Your turn: move.";
      choice = moveChoice(V, k, card);
      if (other) {
        out.best = veiled("move", "Pick how to move", WHY, "Tap “Roll”, or one of the other buttons.");
        out.also.push(item("roll", "Roll the dice", "Then tap a room to walk there."));
        if (V.can.passage) out.also.push(item("passage", "Secret passage", `To the ${card(board.passages[V.pawns[self.suspect]])}, without rolling.`));
        if (V.can.stay) out.also.push(item("stay", "Stay here and suggest", "A suggestion brought you here, so you may ask in this room."));
      } else out.best = { key: "roll", name: "Roll the dice", why: "Every move starts with the dice unless you have another way into a room.", how: "Tap “Roll the dice”.", act: step(V, { t: "roll" }) };
      if (!V.can.passage) no("passage", "Secret passage", "You are not in a corner room.");
      if (!V.can.stay) no("stay", "Stay and suggest", "Only after a suggestion moved you into the room you are in.");
      no("suggest", "Suggestion", "Get into a room first.");
      no("accuse", "Accuse", "Move first.");
    } else if (V.phase === "move") {
      const sum = V.dice[0] + V.dice[1], near = ROOMS.filter(r => r in me.reach && me.reach[r] <= sum);
      out.say = `You rolled ${sum}. Tap a room to walk there.`;
      choice = goChoice(V, k, card);
      out.best = veiled("go", "Pick a room", (near.length ? `You can reach the ${and(near.map(card), "or")}.` : "No room is in reach, so you walk toward one.") + ` ${WHY}`, "Tap the room, then “Walk”.");
      no("roll", "Roll the dice", "You have rolled already.");
      no("passage", "Secret passage", "Only instead of rolling.");
      no("stay", "Stay and suggest", "Only instead of rolling.");
      no("suggest", "Suggestion", "Get into a room first.");
      no("accuse", "Accuse", "Walk first.");
    } else if (V.phase === "suggest") {
      out.say = `You are in the ${card(V.pawns[self.suspect])}: make a suggestion.`;
      choice = k.sure ? accuseChoice(V, k, card) : suggestChoice(V, k, card);
      out.best = veiled("choose", "Make your suggestion", WHY, "Tap “Make your suggestion”, pick who and with what, then “Suggest”.");
      out.also.push(item("accuse", "Accuse", "Only if you are sure of all three: you get one try."));
      out.also.push(item("end", "No suggestion", "Tap “No suggestion”, then “End my turn”."));
      no("roll", "Roll the dice", "You have moved already.");
    } else if (V.phase === "show") {
      out.say = `${name(V.ask.by)} asks: ${asked}. Show one of these.`;
      choice = showChoice(V, card, name);
      out.best = veiled("show", "Show one card", "Only the one who asked sees it. Which one to pick is under “Hold to look”.", "Tap the card, then “Show this card”.");
    } else if (V.phase === "seen") {
      out.say = `${name(V.ask.shown)} is showing you a card.`;
      out.best = { key: "ok", name: "Look, then tap “Got it”", why: "Only you can see which card it is. Tilt the phone away from your neighbors.", act: step(V, { t: "ok" }) };
      out.secret = `<p>You were shown: <b>${card(me.just)}</b>. It is not in the envelope.</p>` + notes(k, card);
    } else {
      out.say = "Accuse, or end your turn.";
      choice = k.sure ? accuseChoice(V, k, card) : { key: "end", name: "End your turn", why: "More than one answer is still possible, and a wrong accusation puts you out.", act: step(V, { t: "end" }) };
      out.best = veiled("decide", "Accuse or end your turn", "Accuse only when you are sure of all three: a wrong one puts you out. Whether you are is under “Hold to look”.", "Tap “Accuse” or “End my turn”.");
      out.also.push(item("accuse", "Accuse", "Right, you win. Wrong, you only show cards from then on."));
      out.also.push(item("end", "End my turn", "The next player moves."));
      no("roll", "Roll the dice", "You have moved already.");
      no("suggest", "Suggestion", "One a turn, and only in a room you just came into.");
    }
    if (choice) {
      out.secretAct = choice.act;
      out.secret = hidden(k, card, choice);
    }
    return out;
  }

  return { goal, turns, moves, now, solve };
})();
if (typeof module !== "undefined") module.exports = ClueGuide;
