/* Exploding Kittens' texts and advice for the Help dialog (js/shared/guide.js). Pure: no screens. It works from one
   player's view (KittensRules.view) and what that player has looked at, so it can't know more than they do.
     KittensGuide = { goal, turns, moves, now(view, name, memo), remember(view, memo) }
       name(id): how to write a player, already escaped
       memo: the top cards this player saw with See the future. The page keeps it for its own phone and calls
             memo = KittensGuide.remember(view, memo) on every new view (also with no dialog open); without it the
             advice just forgets the look.
   Every move in now() and in moves carries a key, for the page's pictures and the tests; it is never shown. */
const KittensGuide = (() => {
  const NAMES = { attack: "Attack", skip: "Skip", favor: "Favor", shuffle: "Shuffle", future: "See the future", nope: "Nope", defuse: "Defuse",
    kitten: "Kitten", cat1: "Teapot", cat2: "Cactus", cat3: "Bucket", cat4: "Balloon", cat5: "Sock" };
  const ALONE = ["attack", "skip", "favor", "shuffle", "future"];
  const isCat = c => c.startsWith("cat");

  /* ---------- the texts ---------- */
  const goal = [
    "Be the <b>last one in</b>. Draw a kitten without a Defuse and you are out.",
    "There is one kitten fewer than players, so the game ends when only one is left."
  ];
  const turns = [
    "<b>Play</b> as many cards as you like, or none.",
    "Each card can be stopped with a <b>Nope</b> by anyone, for a few seconds.",
    "<b>Draw one card.</b> That ends your turn.",
    "<b>Drew a kitten?</b> A Defuse saves you: put the kitten back anywhere in the pile. Without one you are out.",
    "Attacked? You take that many turns, one after the other."
  ];
  const moves = [
    { group: "Your turn", key: "draw", name: "Draw", text: "Take the top card. This ends your turn." },
    { group: "Cards", key: "attack", name: "Attack", text: "Don’t draw. The next player takes two turns. Attacks add up." },
    { group: "Cards", key: "skip", name: "Skip", text: "End one turn without drawing." },
    { group: "Cards", key: "favor", name: "Favor", text: "A player gives you a card of their choice." },
    { group: "Cards", key: "shuffle", name: "Shuffle", text: "Mix the draw pile." },
    { group: "Cards", key: "future", name: "See the future", text: "Look at the top three cards, only you." },
    { group: "Cards", key: "nope", name: "Nope", text: "Stops a card or set, at any time. A Nope on a Nope brings it back." },
    { group: "Cards", key: "defuse", name: "Defuse", text: "Saves you from a kitten, by itself. It can’t be stopped." },
    { group: "Cards", key: "cat", name: "Cats", text: "Teapot, Cactus, Bucket, Balloon and Sock do nothing alone. Use them in sets." },
    { group: "Sets", key: "pair", name: "Two the same", text: "Take a random card from a player." },
    { group: "Sets", key: "three", name: "Three the same", text: "Name a card; a player gives it if they have it." },
    { group: "Sets", key: "five", name: "Five different", text: "Take any card from the discard pile, never a kitten." },
    { group: "Answers", key: "ok", name: "Fine by me", text: "Let the played card happen." },
    { group: "Answers", key: "give", name: "Give it", text: "When asked a favor: you pick the card." },
    { group: "Answers", key: "done", name: "Done", text: "When you have seen the top cards." },
    { group: "Answers", key: "hide", name: "Hide the kitten", text: "After a Defuse: choose how deep it goes. Nobody else sees where." },
    { group: "Answers", key: "take", name: "Take it", text: "Your pick from the discard pile." }
  ];

  /* ---------- words ---------- */
  const and = list => list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0] || "";
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const top = (list, score) => list.reduce((b, x) => (b === null || score(x) > score(b) ? x : b), null);
  const odds = (k, p) => !k ? "none" : k >= p ? "certain" : p % k === 0 ? `1 in ${p / k}` : p / k < 3 ? `${k} in ${p}` : `about 1 in ${Math.round(p / k)}`;

  /* ---------- what was seen on top of the pile ---------- */
  function remember(V, memo) {
    if (!V || !V.me || V.over) return null;
    const last = V.log.length ? V.log[V.log.length - 1].n : 0;
    if (V.me.future) return { top: V.me.future.slice(), at: last };
    if (!memo || !memo.top.length || last < memo.at || (V.log.length && V.log[0].n > memo.at + 1)) return null;
    let cards = memo.top.slice();
    for (const e of V.log) {
      if (e.n <= memo.at) continue;
      if (e.k === "draw" || e.k === "kitten") cards.shift();
      else if (e.k === "defuse" || e.k === "left" || (e.k === "effect" && e.kind === "shuffle")) cards = [];
    }
    return cards.length ? { top: cards, at: last } : null;
  }

  function facts(V, name, memo) {
    const me = V.me, hand = me.hand, by = {};
    hand.forEach((c, i) => (by[c] = by[c] || []).push(i));
    const have = c => (by[c] || []).length;
    const foes = V.players.filter(p => !p.out && p.id !== me.id && p.n > 0);
    const seen = remember(V, memo);
    const next = seen ? seen.top[0] : null;                    // the card I would draw
    const danger = next === "kitten" ? 1 : next ? 0 : V.pile ? V.kittens / V.pile : 0;
    const order = V.players.map(p => p.id), alive = V.players.filter(p => !p.out).map(p => p.id);
    let i = order.indexOf(V.turn);
    do i = (i + 1) % order.length; while (!alive.includes(order[i]));
    return { V, me, hand, by, have, foes, seen, next, danger, name, after: order[i], foe: top(foes, p => p.n),
      odds: odds(V.kittens, V.pile) };
  }

  // how much I want to hold a card
  function worth(f, c, copies) {
    if (c === "defuse") return 100;
    if (c === "nope") return 50;
    if (c === "attack") return 42;
    if (c === "skip") return 36;
    if (c === "future") return 22;
    if (c === "shuffle") return 10;
    if (c === "favor") return 12;
    return copies > 1 ? 16 : 2;
  }

  const step = (f, a) => Object.assign(a, { step: f.V.step });

  /* ---------- my turn ---------- */
  const playOne = (f, c, why, target) => ({
    key: c, name: `Play ${NAMES[c]}${target ? ` on ${f.name(target)}` : ""}`, why,
    how: `Tap your ${NAMES[c]} card${target ? ", tap the player" : ""}, then “Play”.`,
    act: step(f, Object.assign({ t: "play", cards: [f.by[c][0]] }, target ? { target } : {}))
  });
  const drawMove = (f, why) => ({ key: "draw", name: "Draw a card", why, how: "Tap “Draw”.", act: step(f, { t: "draw" }) });
  function setMove(f, c, n, why, card) {
    return {
      key: n === 2 ? "pair" : "three",
      name: `Play ${n === 2 ? "two" : "three"} ${NAMES[c]} cards on ${f.name(f.foe.id)}`, why,
      how: `Lift ${n === 2 ? "both" : "all three"} cards, tap the player, then “Play”${card ? `, and ask for ${NAMES[card]}` : ""}.`,
      act: step(f, Object.assign({ t: "play", cards: f.by[c].slice(0, n), target: f.foe.id }, card ? { name: card } : {}))
    };
  }
  function turnMove(f) {
    const { V, have, foe, danger, next, me } = f;
    const risk = next === "kitten" ? "You saw a kitten on top." : `The chance of a kitten is ${f.odds}.`;
    const many = V.turns > 1;
    const scared = next === "kitten" || (!next && danger >= (have("defuse") ? .2 : .12));
    if (next && next !== "kitten" && !(many && have("attack"))) return drawMove(f, `You saw the top card: ${NAMES[next]}. It is safe to take.`);
    if (have("attack") && (scared || many))
      return playOne(f, "attack", `${risk} Attack means you don’t draw, and ${f.name(f.after)} takes ${many ? "your turns and two more" : "two turns"}.`);
    if (scared) {
      if (!next && have("future")) return playOne(f, "future", `${risk} Look first, then you know whether to draw.`);
      if (have("skip")) return playOne(f, "skip", `${risk} Skip ends this turn without drawing.`);
      if (have("shuffle") && next === "kitten") return playOne(f, "shuffle", `${risk} Shuffling moves it somewhere else.`);
    }
    if (foe) {
      // three of a kind fetches the card that matters; two or a Favor just gain one
      const set = Object.keys(f.by).filter(c => c !== "defuse" && c !== "nope");
      const three = set.find(c => have(c) >= 3 && (isCat(c) || c === "shuffle" || c === "favor"));
      if (three) return setMove(f, three, 3, `Ask for a Defuse: it saves your life. ${f.name(foe.id)} has the most cards, ${foe.n}.`, "defuse");
      const two = set.find(c => have(c) >= 2 && isCat(c));
      if (two) return setMove(f, two, 2, `Cats do nothing alone, but two take a card. ${f.name(foe.id)} has the most cards, ${foe.n}.`);
      if (have("favor")) return playOne(f, "favor", `It gains you a card for free. ${f.name(foe.id)} has the most cards, ${foe.n}.`, foe.id);
    }
    const kinds = Object.keys(f.by).filter(c => isCat(c) || c === "shuffle" || c === "favor");
    if (kinds.length >= 5 && !have("defuse") && V.discard.includes("defuse")) {
      const cards = kinds.slice(0, 5).map(c => f.by[c][0]);
      return { key: "five", name: "Play five different cards", why: "A Defuse lies in the discard pile, and you have none. Five different cards let you take it.",
        how: `Lift ${and(kinds.slice(0, 5).map(c => NAMES[c]))}, then “Play”.`, act: step(f, { t: "play", cards }) };
    }
    if (next === "kitten") return drawMove(f, have("defuse") ? "You saw a kitten on top and have no card to avoid it. Your Defuse will save you."
      : "You saw a kitten on top, and no card of yours can avoid it.");
    return drawMove(f, !V.kittens ? "No kitten is left in the pile."
      : `The chance of a kitten is ${f.odds}${have("defuse") ? ", and you hold a Defuse" : ""}. Keep your other cards for worse odds.`);
  }

  /* ---------- the other answers ---------- */
  function nopeAdvice(f) {
    const { V, me, have } = f, P = V.play;
    if (!have("nope")) return null;
    const stopped = P.nopes.length % 2 === 1;
    const last = P.nopes.length ? P.nopes[P.nopes.length - 1] : P.by;
    if (last === me.id) return null;
    const card = P.kind === "pair" ? "two the same" : P.kind === "three" ? "three the same" : P.kind === "five" ? "five cards" : NAMES[P.kind];
    let why = "";
    if (!stopped && P.target === me.id) why = `${f.name(P.by)} is after one of your cards. A Nope stops it.`;
    else if (!stopped && P.kind === "attack" && P.by !== me.id && f.after === me.id) why = `${f.name(P.by)}’s Attack would give you extra turns. A Nope stops it.`;
    else if (stopped && P.by === me.id && ["attack", "skip", "future", "three", "five"].includes(P.kind)) why = `Your ${card} was stopped. A second Nope brings it back.`;
    if (!why) return null;
    return { key: "nope", name: "Nope", why, how: "Tap “Nope”.", act: step(f, { t: "nope" }) };
  }
  function giveMove(f) {
    const { V, hand, have } = f;
    const i = top(hand.map((c, k) => k), k => -worth(f, hand[k], have(hand[k])));
    const c = hand[i];
    return {
      key: "give", name: `Give ${f.name(V.play.by)} your ${NAMES[c]}`,
      why: hand.length === 1 ? "It is your only card." : isCat(c) && have(c) === 1 ? `A single ${NAMES[c]} does nothing alone.` : "It is the card you will miss least.",
      how: `Tap your ${NAMES[c]} card, then “Give it”.`,
      act: step(f, { t: "give", i })
    };
  }
  function doneMove(f) {
    const { V, me, have } = f, cards = me.future, first = cards[0];
    const list = and(cards.map(c => NAMES[c]));
    const then = first !== "kitten" ? "The next card is safe to draw." : have("attack") ? "The next card is a kitten: play Attack after this." : have("skip") ? "The next card is a kitten: play Skip after this."
      : have("shuffle") ? "The next card is a kitten: shuffle after this." : have("defuse") ? "The next card is a kitten: your Defuse will save you." : "The next card is a kitten.";
    return { key: "done", name: "Done", why: `From the top: ${list}. ${then}`, how: "Tap “Done”.", act: step(f, { t: "done" }) };
  }
  function hideMove(f) {
    const { V } = f;
    const mine = V.turns > 1;           // my next turn is still to come
    const at = mine ? V.pile : 0;
    return {
      key: "hide", name: mine ? "Hide it at the bottom" : "Hide it on top",
      why: !V.pile ? "The pile is empty, so there is only one place." : mine ? "You still have a turn to take, so keep it far from you." : `${f.name(f.after)} draws next, so they meet it first.`,
      how: `Tap “${!V.pile || !mine ? "Top" : "Bottom"}”, then “Hide it there”.`,
      act: step(f, { t: "hide", at })
    };
  }
  function takeMove(f) {
    const { me, have } = f, list = me.choices;
    const i = top(list.map((c, k) => k), k => worth(f, list[k], have(list[k]) + 1));
    const c = list[i];
    return {
      key: "take", name: `Take the ${NAMES[c]}`,
      why: c === "defuse" ? "A Defuse saves you from a kitten." : c === "nope" ? "A Nope protects you at any time." : "It is the most useful card lying there.",
      how: `Tap the ${NAMES[c]} card, then “Take it”.`, act: step(f, { t: "take", i })
    };
  }

  /* ---------- the other moves ---------- */
  function turnLists(f) {
    const { have, foes } = f, also = [], not = [];
    also.push({ key: "draw", name: "Draw a card", text: `Ends your turn. The chance of a kitten is ${f.odds}.` });
    const does = { attack: "End your turns; the next player takes them and more.", skip: "End this turn without drawing.", shuffle: "Mix the pile.",
      future: "Look at the top three cards.", favor: "A player gives you a card." };
    for (const c of ALONE) {
      const name = `Play ${NAMES[c]}`;
      if (!have(c)) not.push({ key: c, name, text: `You have no ${NAMES[c]} card.` });
      else if (c === "favor" && !foes.length) not.push({ key: c, name, text: "Nobody else has cards." });
      else also.push({ key: c, name, text: does[c] });
    }
    const sets = n => Object.keys(f.by).filter(c => have(c) >= n);
    for (const [key, n, name, text] of [["pair", 2, "Two the same", "Take a random card from a player."], ["three", 3, "Three the same", "Name the card you want from a player."]]) {
      if (sets(n).length && foes.length) also.push({ key, name, text: `${text} You have ${and(sets(n).map(c => NAMES[c]))}.` });
      else not.push({ key, name, text: !foes.length ? "Nobody else has cards." : `You need ${n} cards with the same name.` });
    }
    const kinds = Object.keys(f.by).length;
    if (kinds >= 5) also.push({ key: "five", name: "Five different", text: "Take any card from the discard pile." });
    else not.push({ key: "five", name: "Five different", text: `You have ${plural(kinds, "different card")} of the 5 needed.` });
    not.push({ key: "nope", name: "Nope", text: "Only right after somebody plays a card." });
    return { also, not };
  }

  /* ---------- now ---------- */
  function now(V, name = id => id, memo = null) {
    if (!V || V.over) return null;
    const none = { best: null, also: [], not: [] };
    const self = V.me && V.players.find(p => p.id === V.me.id);
    const P = V.play;
    const who = and(V.wait.who.filter(id => !V.me || id !== V.me.id).map(name));
    const waiting = V.phase === "turn" ? `It is ${name(V.turn)}’s turn.`
      : V.phase === "nope" ? `${name(P.by)} played a card. Anyone may still play a Nope.`
      : V.phase === "favor" ? `${name(P.target)} is picking a card to give.`
      : V.phase === "future" ? `${name(V.turn)} is looking at the top cards.`
      : V.phase === "defuse" ? `${name(V.turn)} drew a kitten and is hiding it.`
      : `${name(V.turn)} is taking a card from the discard pile.`;
    if (!V.me || self.out) return Object.assign(none, { say: `${self ? "You are out." : "You are watching."} ${waiting}`, mine: false });
    const f = facts(V, name, memo), me = V.me, awaited = V.wait.who.includes(me.id);
    const out = (say, best, lists) => ({
      say, mine: !!best, best,
      also: lists.also.filter(x => !best || x.key !== best.key),
      not: lists.not.filter(x => !best || x.key !== best.key)
    });

    if (V.phase === "nope") {
      const n = f.have("nope"), stopped = P.nopes.length % 2 === 1;
      const also = [], not = [];
      const okItem = { key: "ok", name: "Fine by me", text: "Let it be as it is now." };
      const nopeItem = { key: "nope", name: "Nope", text: stopped ? "Brings the stopped card back." : "Stops this card." };
      if (n) also.push(nopeItem); else not.push({ key: "nope", name: "Nope", text: "You have no Nope card." });
      if (awaited) also.push(okItem);
      let best = nopeAdvice(f);
      if (!best && awaited) {
        best = { key: "ok", name: "Fine by me", why: !n ? "You have no Nope card, so there is nothing to stop it with."
          : P.by === me.id ? "Your card is going through." : "This one does not hurt you, so keep your Nope.",
          how: "Tap “Fine by me”.", act: step(f, { t: "ok" }) };
      }
      const say = stopped ? "A Nope stops the card right now." : P.by === me.id ? "Your card waits: someone may play a Nope."
        : `${name(P.by)} played a card${P.target === me.id ? " against you" : ""}. Stop it?`;
      return out(say, best, { also, not });
    }
    if (!awaited) {
      const think = V.kittens ? ` Meanwhile: the chance of a kitten is ${f.odds}${f.have("nope") ? " and you hold a Nope" : ""}.` : "";
      return Object.assign(none, { say: waiting + think, mine: false });
    }
    const empty = { also: [], not: [] };
    if (V.phase === "favor") {
      const also = me.hand.length > 1 ? [{ key: "other", name: "Give another card", text: "Any card of yours will do." }] : [];
      return out(`${name(P.by)} asks you a favor: give them one card.`, giveMove(f), { also, not: [] });
    }
    if (V.phase === "future") return out("These are the top cards.", doneMove(f), empty);
    if (V.phase === "defuse") return out("You drew a kitten and your Defuse saved you. Hide the kitten.", hideMove(f),
      { also: V.pile ? [{ key: "other", name: "Another place", text: "Any depth in the pile is allowed." }] : [], not: [] });
    if (V.phase === "pick") return out("Take one card from the discard pile.", takeMove(f),
      { also: me.choices.length > 1 ? [{ key: "other", name: "Another card", text: "Any card lying there." }] : [], not: [] });
    return out(`Your turn${V.turns > 1 ? ` (${V.turns} to take)` : ""}: play cards or draw.`, turnMove(f), turnLists(f));
  }

  return { goal, turns, moves, now, remember };
})();
if (typeof module !== "undefined") module.exports = KittensGuide;
