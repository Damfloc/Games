/* UNO's texts and advice for the Help dialog (js/shared/guide.js). Pure: it reads only S, one small object
   the page builds from what this player already sees. No rules are written here: what fits, what a card asks
   for and who can be caught come from the page's own functions.
     UnoGuide = { goal, turns, moves, now(S, name) }     name(id): how to write a player, already escaped
   now(S).best.act is an action as the page sends it ({ kind: "PLAY", card, color, target } and so on).

   S, built in uno.html (tests/uno/guide.test.js runs exactly the lines between the two markers):
   me       clientId                      paused, status, phase, turn, seats, counts, color, pend, need, canCh,
   w4by, prevColor                        all from gameState (public)
   next, prev   Uno.next(gameState, me) and the same the other way round
   top      { c, v, name } of Uno.top(gameState)           (cardName)
   mercy, stacks, playDrawn, handMoves    Uno.pack(gameState): mercy, stackDraws, playDrawn, handMoves
   drawOn   Uno.rule(gameState, "keepDraw") or the pack's playDrawn
   seated, ready   seated(), handOk()     hand: myHand.cards, each { id, c, v, name, fits: fits(id),
                                          asks: asksFor(id), after: Uno.leaves(cards, id) }
   drawn    myHand.drawn                  nothing: nothingDrawn()
   call     canCallUno() && !calling      caught: catchable()
   Lines in uno.html: freshState 516, setMyHand 1190, cardName 1507, seated 1643, handOk 1645, fits 1646,
   asksFor 1647, nothingDrawn 1649, canCallUno 1653, catchable 1658.
   PAGE:
   function guideState() {
     const st = gameState, p = Uno.pack(st), ready = handOk(), cards = ready ? myHand.cards : [];
     const top = Uno.top(st), t = top === undefined ? null : Uno.card(top);
     return { me: clientId, paused: !!st.paused, status: st.status, phase: st.phase, turn: st.turn, seats: st.seats, counts: st.counts,
       color: st.color, pend: st.pend, need: st.need, canCh: st.canCh, w4by: st.w4by, prevColor: st.prevColor,
       next: seated() ? Uno.next(st, clientId) : null,
       prev: seated() ? Uno.next(Object.assign({}, st, { dir: -st.dir }), clientId) : null,
       top: t && { c: t.c, v: t.v, name: cardName(top) },
       mercy: p.mercy || 0, stacks: !!p.stackDraws, playDrawn: !!p.playDrawn, handMoves: !!p.handMoves,
       drawOn: !!(p.playDrawn || Uno.rule(st, "keepDraw")),
       seated: seated(), ready, drawn: myHand.drawn, nothing: st.phase === "drew" && nothingDrawn(),
       hand: cards.map(id => Object.assign(Uno.card(id), { name: cardName(id), fits: fits(id), asks: asksFor(id), after: Uno.leaves(cards, id) })),
       call: !!canCallUno() && !calling, caught: catchable() };
   }
   PAGE END */
const UnoGuide = (() => {
  const COLOR = ["red", "yellow", "green", "blue"], WILD = 4;
  const DRAWS = { d2: 2, d4: 4, w4: 4, rd4: 4, d6: 6, d10: 10 };

  /* ---------- the texts ---------- */
  const goal = [
    "Be the first to <b>get rid of your cards</b>. That wins the round.",
    "Playing to a score? The winner gets points for what the others still hold, and the first to the goal wins."
  ];
  const turns = [
    "<b>Play one card</b> with the same color, number or symbol as the top card. A wild card always fits.",
    "<b>Nothing fits, or you’d rather not?</b> Draw. A card you draw and that fits may be played at once.",
    "<b>Down to one card?</b> Tap “UNO!” just before or right after. Caught without it, you draw two.",
    "<b>The first player with no cards</b> wins the round."
  ];
  const m = (group, key, name, text) => ({ group, key, name, text });
  const moves = [
    m("Your turn", "play", "Play a card", "Same color, number or symbol as the top card. Tap it, then “Play”."),
    m("Your turn", "draw", "Draw", "Take a card. With some rules you draw until one fits."),
    m("Your turn", "keep", "Keep it", "After drawing a card that fits, you may keep it and end your turn."),
    m("Your turn", "color", "Pick a color", "With a wild card, or when the round opens with one."),
    m("Any time", "uno", "UNO!", "Call it when you go down to one card."),
    m("Any time", "catch", "Catch!", "Somebody has one card and didn’t call: tap it and they draw two."),
    m("Cards", "number", "Number", "Just play it. Numbers count their value in the score."),
    m("Cards", "skip", "Skip", "The next player misses a turn."),
    m("Cards", "rev", "Reverse", "Play goes the other way. With two players it works like Skip."),
    m("Cards", "d2", "Draw Two", "The next player draws 2 and misses a turn, or adds to the pile where stacking is on."),
    m("Cards", "wild", "Wild", "Fits on anything. You pick the color."),
    m("Cards", "w4", "Wild Draw Four", "Pick a color; the next player draws 4. Only allowed if you have no card of the color in play."),
    m("Cards", "challenge", "Challenge", "Doubt a Wild Draw Four. If they had the color they draw the cards; if not, you draw two more."),
    m("No Mercy", "d4", "Draw Four", "A colored +4. It stacks."),
    m("No Mercy", "d6", "Wild Draw Six", "Pick a color; +6, and it stacks."),
    m("No Mercy", "d10", "Wild Draw Ten", "Pick a color; +10, and it stacks."),
    m("No Mercy", "rd4", "Wild Reverse Draw Four", "Play turns round, then the next player is hit with +4."),
    m("No Mercy", "stack", "Stacking", "Answer a draw card with one of the same value or higher, or take the whole pile."),
    m("No Mercy", "skipall", "Skip Everyone", "You go again."),
    m("No Mercy", "discard", "Discard All", "Every card of that color in your hand goes with it."),
    m("No Mercy", "seven", "7: swap hands", "Swap your whole hand with a player you choose."),
    m("No Mercy", "zero", "0: pass hands", "Everyone passes their hand on, the way play goes."),
    m("No Mercy", "roulette", "Color Roulette", "The next player picks a color and takes cards until it comes."),
    m("No Mercy", "mercy", "25 cards", "With 25 cards or more you are out of the round.")
  ];

  const cards = n => n === 1 ? "1 card" : n + " cards";
  const top = (list, score) => list.reduce((b, x) => (b === null || score(x) > score(b) ? x : b), null);
  const Cap = t => t.charAt(0).toUpperCase() + t.slice(1);

  // the color I hold most of (without the card I'm about to play)
  function bestColor(S, without) {
    const n = [0, 0, 0, 0];
    for (const c of S.hand) if (c.c !== WILD && c.id !== without) n[c.c]++;
    return n.indexOf(Math.max(...n));
  }
  const smallest = S => top(S.seats.filter(id => id !== S.me), id => -S.counts[id]);

  function playAct(S, c) {
    const a = { kind: "PLAY", card: c.id };
    if (c.asks === "color") a.color = bestColor(S, c.id);
    if (c.asks === "player") a.target = smallest(S);
    return a;
  }
  // how good is it to play c now
  function score(S, c) {
    if (c.after === 0) return 1000;
    const next = S.counts[S.next], press = next <= 3, draw = DRAWS[c.v] || 0;
    let v = 0;
    const same = S.hand.filter(x => x.c === c.c && x.id !== c.id).length;
    if (c.c !== WILD) v += 3 + same;
    if (/^\d$/.test(c.v)) v += Number(c.v) / 20 + 1;
    else v += 2;
    if (draw) v += press ? 8 : 0.5;
    if (c.v === "skip" || c.v === "skipall" || (c.v === "rev" && S.seats.length === 2)) v += press ? 6 : 1;
    if (c.c === WILD) v -= press && draw ? 0 : 3;
    if (c.v === "discard") v += 3 * (S.hand.length - 1 - c.after);
    if (S.handMoves && c.v === "7") v += S.hand.length - 1 > S.counts[smallest(S)] ? 7 : -9;
    if (S.handMoves && c.v === "0") v += S.hand.length - 1 > S.counts[S.prev] ? 6 : -7;
    if (c.v === "roulette") v += press ? 7 : 1;
    return v;
  }
  function why(S, c, name) {
    const next = name(S.next), n = S.counts[S.next], draw = DRAWS[c.v] || 0;
    if (c.after === 0) return "It is your last card: you win the round.";
    if (S.handMoves && c.v === "7") return `You swap hands with ${name(smallest(S))}, who holds only ${cards(S.counts[smallest(S)])}.`;
    if (S.handMoves && c.v === "0") return "Everyone passes their hand on, the way play goes.";
    if (c.v === "discard" && S.hand.length - 1 > c.after) return `All your ${COLOR[c.c]} cards go at once: ${cards(S.hand.length - c.after)} fewer.`;
    if (draw && n <= 3) return `${next} has only ${cards(n)}. This makes them draw ${draw} more.`;
    if ((c.v === "skip" || c.v === "skipall") && n <= 3) return `${next} has only ${cards(n)}, so don’t let them play.`;
    if (c.c === WILD) return `Nothing else fits as well. Pick ${COLOR[bestColor(S, c.id)]}, the color you hold most of.`;
    const same = S.hand.filter(x => x.c === c.c && x.id !== c.id).length;
    return same ? `It fits, and you have ${cards(same)} more in ${COLOR[c.c]} to follow up with.` : "It fits, and it keeps your wild cards for later.";
  }

  /* ---------- now ---------- */
  function now(S, name = id => id) {
    if (!S) return null;
    const out = { say: "", mine: false, best: null, also: [], not: [] };
    if (S.status !== "play") { out.say = "The round is over."; return out; }
    if (!S.seated) { out.say = `You are watching. ${name(S.turn)} is on turn.`; return out; }
    if (S.paused) { out.say = "The game is paused until the others are back."; return out; }
    const myTurn = S.turn === S.me;
    const item = (key, label, text) => ({ key, name: label, text });
    const catchIt = S.caught && { key: "catch", name: `Catch ${name(S.caught)}!`, why: "They have one card left and didn’t call UNO. They draw two.", how: "Tap “Catch!”.", act: { kind: "CATCH", target: S.caught } };
    const callIt = S.call && { key: "uno", name: "Call “UNO!”", why: myTurn && S.hand.length > 1 ? "You are about to go down to one card. Call it now and nobody can catch you." : "You are down to one card. Call it before somebody catches you.", how: "Tap “UNO!”.", act: { kind: "UNO" } };
    out.mine = myTurn || !!catchIt || !!callIt;

    const list = [];                // every move possible now, the best first
    if (callIt) list.push(callIt);
    const turnMoves = [];
    if (myTurn && S.ready) {
      if (S.phase === "color" || S.phase === "roulette") {
        const c = bestColor(S);
        turnMoves.push({ key: "color", name: `Pick ${COLOR[c]}`, why: S.phase === "roulette" ? `You turn cards until ${COLOR[c]} comes and keep them. You have the most of it, so you can use them.` : "It is the color you hold most of.", how: `Tap “${Cap(COLOR[c])}”.`, act: { kind: "COLOR", color: c } });
      } else {
        const fit = S.hand.filter(c => c.fits).sort((a, b) => score(S, b) - score(S, a));
        for (const c of fit) turnMoves.push({ key: "card-" + c.id, name: `Play ${c.name}`, why: why(S, c, name), how: c.asks === "color" ? "Tap the card, then pick the color." : c.asks === "player" ? "Tap the card, “Play”, then the player." : "Tap the card, then “Play”.", act: playAct(S, c) });
        if (S.phase === "drew") {
          if (!S.playDrawn) turnMoves.push({ key: "keep", name: "Keep it", why: "You may hold on to the card you drew and end your turn.", how: "Tap “Keep it”.", act: { kind: "KEEP" } });
          // a wild card is worth saving while I still have plenty of others
          if (!S.playDrawn) { const k = turnMoves.findIndex(x => x.key === "keep"), drawn = fit[0]; if (drawn && drawn.c === WILD && S.hand.length > 3 && S.counts[S.next] > 3) { turnMoves[k].why = "A wild card fits on anything, so save it for when you are stuck."; turnMoves.unshift(turnMoves.splice(k, 1)[0]); } }
          else if (S.nothing) turnMoves.push({ key: "keep", name: "Pass", why: "You have nothing you can play after all.", how: "Tap “Pass”.", act: { kind: "KEEP" } });
        } else {
          const drawIt = {
            key: "draw", name: S.pend ? `Draw ${S.pend}` : "Draw",
            why: S.pend ? (fit.length ? `You take ${cards(S.pend)} and miss your turn.` : `You have nothing that can go on top, so you take ${cards(S.pend)}.`) : fit.length ? "You may draw even though a card fits." : S.drawOn ? "Nothing fits, so draw until a card does." : "Nothing fits, so draw a card.",
            how: `Tap “Draw${S.pend ? " " + S.pend : ""}”${fit.length && !S.pend ? ", twice if it asks" : ""}.`, act: { kind: "DRAW" }
          };
          turnMoves.push(drawIt);
          if (S.phase === "challenge" && S.canCh) {
            const likely = S.counts[S.w4by] >= 6;
            const ch = { key: "challenge", name: "Challenge", why: likely ? `${name(S.w4by)} holds ${cards(S.counts[S.w4by])}, so they probably still had ${COLOR[S.prevColor] || "the color"}. If you are wrong you draw ${S.pend + 2}.` : `If ${name(S.w4by)} still had ${COLOR[S.prevColor] || "the color"}, they draw instead. If not, you draw ${S.pend + 2}.`, how: "Tap “Challenge”.", act: { kind: "CHALLENGE" } };
            if (likely) turnMoves.splice(turnMoves.indexOf(drawIt), 0, ch); else turnMoves.push(ch);
          }
        }
        // drawing can be the better choice than a card that hurts me
        if (S.phase === "turn" && fit.length && score(S, fit[0]) < -2 && !(S.mercy && S.hand.length >= S.mercy - 8)) {
          const d = turnMoves.find(x => x.key === "draw");
          turnMoves.splice(turnMoves.indexOf(d), 1);
          d.why = "What fits would leave you with more cards. Drawing is better.";
          turnMoves.unshift(d);
        }
      }
    }
    list.push(...turnMoves);
    if (catchIt) list.unshift(catchIt);

    if (!out.mine) {
      out.say = S.phase === "roulette" ? `${name(S.turn)} is picking a color.` : `${name(S.turn)}’s turn. Meanwhile, look for the card you would play on ${S.color === null ? "their color" : COLOR[S.color]}.`;
      return out;
    }
    if (!myTurn) out.say = callIt ? "You have one card: call it!" : `${name(S.caught)} forgot to call UNO.`;
    else if (!S.ready) out.say = "Your turn. Your cards are on the way.";
    else if (S.phase === "color") out.say = "You start: pick the color.";
    else if (S.phase === "roulette") out.say = "Color Roulette: pick a color.";
    else if (S.phase === "stack") out.say = `You are hit with +${S.pend}. ${S.stacks ? `Add a +${S.need} or higher, or draw.` : "Add a Draw Two, or draw."}`;
    else if (S.phase === "challenge") out.say = `${name(S.w4by || S.turn)} played a Wild Draw Four at you.`;
    else if (S.phase === "drew") out.say = "You drew a card.";
    else out.say = `Your turn: match ${S.color === null ? "the top card" : COLOR[S.color]}${S.top.c === WILD ? "" : ` or the ${S.top.v.length > 1 ? "symbol" : S.top.v}`}.`;

    out.best = list[0] || null;
    out.also = list.slice(1).map(x => item(x.key, x.name, x.why));
    if (myTurn && S.ready) {
      const no = (key, label, text) => { if (!list.some(x => x.key === key)) out.not.push(item(key, label, text)); };
      const other = S.hand.filter(c => !c.fits);
      if (S.phase !== "color" && S.phase !== "roulette" && other.length) out.not.push(item("other", other.length === 1 ? other[0].name : `${other.length} other cards`, S.phase === "drew" ? "Only the card you just drew can be played." : S.phase === "stack" ? "Only a draw card that is high enough can go on top." : "They don’t match the color, number or symbol."));
      no("draw", "Draw", S.phase === "drew" ? "You have drawn already." : "Pick the color first.");
      if (S.phase === "drew") no("keep", "Keep it", "A card you draw that fits has to be played here.");
      else no("keep", "Keep it", "Only after you have drawn a card that fits.");
      no("challenge", "Challenge", S.stacks ? "There are no challenges with these cards." : "Only against a Wild Draw Four.");
    }
    return out;
  }

  return { goal, turns, moves, now };
})();
if (typeof module !== "undefined") module.exports = UnoGuide;
