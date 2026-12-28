/* Monopoly's texts and advice for the Help dialog (js/shared/guide.js). Pure: it reads only S, one small object
   the page builds, and the board's names and prices (js/monopoly-data.js). What may be built, sold or mortgaged
   comes from the page's own functions.
     MonopolyGuide = { goal, turns, moves, now(S, name) }     name(id): how to write a player, already escaped
   now(S).best.act is an action as the page sends it ({ kind: "BID", amount } and so on). best has no act where
   the advice is to do nothing (not bidding).

   S, built in Monopoly.html (tests/monopoly/guide.test.js runs exactly the lines between the two markers).
   Everything in this game is public; only offers and questions meant for this player are passed.
   me clientId; status, phase, turn, round from gameState; rounds (0: classic); players [{id, cash, pos, jail,
   cards (held Lockup cards), out}]; props (gameState.props); supply (supply()); buy (space) ; auction; debt;
   busy (a move, card or auction is running); build [{i, cost, rent, next}] sell [{i, get}] mortgage [{i, get}]
   unmortgage [{i, cost}]; raise (liquidValue); offer (a trade offered to me, with err from validateTrade);
   sent (my offer is open); asked (I made one lately); mort (mortgaged property I must decide about)
   Page functions used (Monopoly.html lines): myGP 2371, ownedBy 1230, jcCount 1295, supply 1232, buildErr 1242,
   sellErr 1255, groupHasUps 1221, mortValue 1227, mortFee 1228, unmortCost 1229, computeRent 1282,
   liquidValue 1275, validateTrade 1744; the offer log line is written at 1938; freshState 838 holds the fields.
   PAGE:
   function guideState() {
     const st = gameState, me = myGP(), can = me && !me.out ? ownedBy(clientId) : [];
     const offer = st.trades.find(t => t.to === clientId), ask = st.mortAsk.find(m => m.to === clientId);
     return { me: clientId, status: st.status, phase: st.phase, turn: st.turn, round: st.round,
       rounds: st.settings.mode === "quick" ? st.settings.rounds : 0,
       players: st.order.map(id => st.players[id]).map(p => ({ id: p.id, cash: p.cash, pos: p.pos, jail: p.jail, cards: jcCount(p), out: !!p.out })),
       props: st.props, supply: supply(), buy: st.buy ? st.buy.space : null, auction: st.auction, debt: st.debt,
       busy: st.phase === "moving" || st.phase === "card" || st.phase === "auction",
       build: can.filter(i => !buildErr(i, clientId)).map(i => ({ i, cost: S[i].u, rent: computeRent(i, 7), next: S[i].r[st.props[i].up + 1] })),
       sell: can.filter(i => st.props[i].up > 0 && !sellErr(i, clientId)).map(i => ({ i, get: Math.floor(S[i].u / 2) })),
       mortgage: can.filter(i => !st.props[i].mort && !groupHasUps(i)).map(i => ({ i, get: mortValue(S[i]) })),
       unmortgage: can.filter(i => st.props[i].mort && me.cash >= unmortCost(S[i])).map(i => ({ i, cost: unmortCost(S[i]) })),
       raise: me && !me.out ? liquidValue(me) : 0,
       offer: offer ? { id: offer.id, from: offer.from, give: offer.give, take: offer.take, err: validateTrade(offer) } : null,
       sent: st.trades.some(t => t.from === clientId),
       asked: st.log.slice(-15).some(e => e.p === clientId && e.m.indexOf("offered a trade") === 0),
       mort: ask ? { id: ask.id, space: ask.space, cost: unmortCost(S[ask.space]), fee: mortFee(S[ask.space]) } : null };
   }
   PAGE END */
const MonopolyGuide = (() => {
  const T = typeof MONOPOLY !== "undefined" ? MONOPOLY : (require("./monopoly-data.js"), globalThis.MONOPOLY);
  const SP = T.SPACES, CF = T.CFG;

  /* ---------- the texts ---------- */
  const goal = [
    "<b>Quick game:</b> be the richest after the last round. Cash, property and buildings all count.",
    "<b>Classic game:</b> be the last one who is not bankrupt."
  ];
  const turns = [
    "<b>Roll the dice</b> and move. Passing Harbor Gate pays $200.",
    "<b>Free property?</b> Buy it, or it is auctioned to everyone.",
    "<b>Somebody’s property?</b> Pay the rent.",
    "<b>Build, mortgage or trade</b> if you like.",
    "<b>Doubles</b> give you another roll; three in a row send you to the Lockup. Then end your turn."
  ];
  const m = (group, key, name, text, cost) => Object.assign({ group, key, name, text }, cost && { cost });
  const moves = [
    m("Your turn", "roll", "Roll the dice", "Move that many spaces."),
    m("Your turn", "buy", "Buy", "Pay the price on the space and it is yours."),
    m("Your turn", "decline", "Auction it", "The bank sells it to the highest bidder. You may bid too."),
    m("Your turn", "end", "End my turn", "The next player rolls."),
    m("Auctions", "bid", "Bid", "Anyone may bid. Every bid adds time."),
    m("The Lockup", "bail", "Pay bail", "Leave now and roll as usual.", "$" + CF.jailFine),
    m("The Lockup", "card", "Use my card", "A Leave-the-Lockup card gets you out for free."),
    m("The Lockup", "doubles", "Roll for doubles", "Doubles get you out. After three misses you pay and move."),
    m("Your property", "build", "Build", "Own a whole district, then build evenly. Houses, then a hotel, raise the rent."),
    m("Your property", "sell", "Sell a building", "You get half of what it cost."),
    m("Your property", "mortgage", "Mortgage", "Take half the price. No rent while it is mortgaged."),
    m("Your property", "unmortgage", "Pay off mortgage", "The loan plus 10% interest."),
    m("Money and trades", "trade", "Trade", "Swap property, cash and cards with another player, at almost any time."),
    m("Money and trades", "accept", "Accept or refuse an offer", "An offer sent to you stands for a while."),
    m("Money and trades", "debt", "Owing money", "Sell buildings or mortgage until you can pay."),
    m("Money and trades", "bankrupt", "Go bankrupt", "Only when you can’t raise the money. You are out.")
  ];

  const $ = n => "$" + n;
  const top = (list, score) => list.reduce((b, x) => (b === null || score(x) > score(b) ? x : b), null);
  const lot = i => SP[i].n;
  const groupOf = i => SP[i].t === "prop" ? T.GROUP_IDX[SP[i].g] : null;

  function facts(S) {
    const self = S.players.find(p => p.id === S.me);
    const owner = i => S.props[i] && S.props[i].owner;
    const completes = (i, id) => !!groupOf(i) && groupOf(i).every(j => j === i || owner(j) === id);
    let houses = 0;
    for (const i in S.props) if (S.props[i].owner !== S.me) houses += S.props[i].up || 0;
    // cash to keep for rent: more when others have built
    const reserve = Math.min(350, 80 + houses * 30);
    return { S, self, owner, completes, reserve, houses };
  }
  // what a property is worth to a player
  function value(f, i, id) {
    const sp = SP[i], g = groupOf(i), mort = f.S.props[i] && f.S.props[i].mort;
    let v = sp.p;
    if (g) {
      const has = g.filter(j => j !== i && f.owner(j) === id).length;
      v *= f.completes(i, id) ? 2.5 : 1 + has * .3;
    } else if (sp.t === "transit") v *= 1 + .25 * T.TRANSIT_IDX.filter(j => j !== i && f.owner(j) === id).length;
    return mort ? v - sp.p * .55 : v;
  }

  const move = (key, name, why, how, act) => ({ key, name, why, how, act });

  function buildMove(f, spare) {
    const list = f.S.build.filter(b => f.self.cash - b.cost >= spare);
    const b = top(list, x => (x.next - x.rent) / x.cost);
    return b && move("build", `Build on ${lot(b.i)}`, `It costs ${$(b.cost)} and lifts the rent from ${$(b.rent)} to ${$(b.next)}.`, "Open your properties and tap “Build”.", { kind: "BUILD", space: b.i });
  }
  function unmortgageMove(f) {
    const u = f.S.unmortgage.find(x => f.self.cash - x.cost >= f.reserve + 200);
    return u && move("unmortgage", `Pay off ${lot(u.i)}`, `You have cash to spare, and it earns rent again. It costs ${$(u.cost)}.`, "Open your properties and tap “Pay off mortgage”.", { kind: "UNMORTGAGE", space: u.i });
  }
  // offer money for the one street that is missing
  function tradeMove(f, name) {
    const { S, self } = f;
    if (S.sent || S.asked) return null;
    for (const key in T.GROUP_IDX) {
      const g = T.GROUP_IDX[key], missing = g.filter(i => f.owner(i) !== S.me);
      if (missing.length !== 1 || !f.owner(missing[0]) || g.some(i => S.props[i] && S.props[i].up)) continue;
      const i = missing[0], to = f.owner(i), price = Math.round(SP[i].p * 1.6 / 10) * 10;
      if (self.cash - price < f.reserve || S.players.find(p => p.id === to).out) continue;
      return move("trade", `Offer ${$(price)} for ${lot(i)}`, `It is the last street you miss in that district. Then you can build, and ${name(to)} may like the money.`,
        "Tap the player, pick the property, type the cash, “Send offer”.", { kind: "TRADE_PROPOSE", to, give: { cash: price, props: [], cards: 0 }, take: { cash: 0, props: [i], cards: 0 } });
    }
    return null;
  }

  function offerMove(f, name) {
    const { S } = f, o = S.offer, from = name(o.from);
    const get = o.give.props.reduce((s, i) => s + value(f, i, S.me), o.give.cash + 50 * o.give.cards);
    const give = o.take.props.reduce((s, i) => s + value(f, i, S.me), o.take.cash + 50 * o.take.cards);
    const theirs = o.take.props.find(i => f.completes(i, o.from));
    const good = !o.err && !S.busy && get >= give * 1.1 && (theirs === undefined || get >= give * 2);
    return good ? move("accept", "Accept the offer", `What you get is worth about ${$(Math.round(get))} to you, more than what you give (${$(Math.round(give))}).`, "Tap “Accept”.", { kind: "TRADE_ACCEPT", id: o.id })
      : move("refuse", "Say no thanks", o.err ? "The offer can’t be done any more." : theirs !== undefined ? `${lot(theirs)} would complete a district for ${from}.` : S.busy ? "A move or auction is running, so it can’t be taken now." : "You would give away more than you get.", "Tap “No thanks”.", { kind: "TRADE_DECLINE", id: o.id });
  }

  function debtMove(f, name) {
    const { S, self } = f, d = S.debt, short = d.amt - self.cash;
    if (short <= 0) return move("debt", `Pay ${$(d.amt)}`, "You have enough now.", `Tap “Pay ${$(d.amt)}”.`, { kind: "PAY_DEBT" });
    if (S.raise < d.amt) return move("bankrupt", "Go bankrupt", `Even selling and mortgaging everything gives only ${$(S.raise)}.`, "Tap “Go bankrupt”.", { kind: "BANKRUPT" });
    // loose property first: it keeps the districts and their buildings
    const loose = S.mortgage.filter(x => !groupOf(x.i) || !groupOf(x.i).every(j => f.owner(j) === S.me));
    const single = top(loose, x => -x.get);
    const sale = top(S.sell, x => x.get), any = top(S.mortgage, x => -x.get);
    const m1 = single || (sale ? null : any);
    if (m1) return move("mortgage", `Mortgage ${lot(m1.i)}`, `It brings ${$(m1.get)} and you keep the property. You are ${$(short)} short.`, "Open your properties and tap “Mortgage”.", { kind: "MORTGAGE", space: m1.i });
    return move("sell", `Sell a building on ${lot(sale.i)}`, `It brings ${$(sale.get)}, and you are ${$(short)} short.`, "Open your properties and tap “Sell”.", { kind: "SELL_UP", space: sale.i });
  }

  function auctionMove(f) {
    const { S, self } = f, a = S.auction, i = a.space, sp = SP[i];
    const others = S.players.filter(p => !p.out && p.id !== S.me);
    const blocks = others.some(p => f.completes(i, p.id));
    const worth = f.completes(i, S.me) ? sp.p * 1.8 : blocks ? sp.p * 1.2 : sp.p * .95;
    const most = Math.floor(Math.min(worth * (S.props[i] && S.props[i].mort ? .5 : 1), self.cash - (f.completes(i, S.me) ? 20 : f.reserve)));
    const next = Math.max(a.high + 10, Math.floor(sp.p * .4));
    const bid = next <= most ? next : a.high + 1 <= most ? most : 0;
    if (!bid) return { key: "pass", name: "Don’t bid", why: most > 0 ? `More than ${$(most)} is too much for you here.` : "Keep your money for rent." };
    const why = f.completes(i, S.me) ? "It completes your district." : blocks ? "It stops somebody else from completing a district." : `The list price is ${$(sp.p)}, so this is still cheap.`;
    return move("bid", `Bid ${$(bid)}`, `${why} Stop at about ${$(most)}.`, "Type the amount or tap a “+” button.", { kind: "BID", amount: bid });
  }

  function turnMove(f, name) {
    const { S, self } = f;
    if (S.phase === "buy") {
      const sp = SP[S.buy], set = f.completes(sp.i, S.me);
      if (self.cash >= sp.p && (set || self.cash - sp.p >= Math.min(f.reserve, 150))) return move("buy", `Buy ${sp.n}`, set ? "It completes your district, so you can build there." : `It costs ${$(sp.p)} and earns rent from then on. You keep ${$(self.cash - sp.p)}.`, `Tap “Buy for ${$(sp.p)}”.`, { kind: "BUY" });
      return move("decline", "Auction it", self.cash < sp.p ? "You don’t have the price, but you may still bid less." : `Buying would leave you only ${$(self.cash - sp.p)}. You may get it cheaper by bidding.`, "Tap “Auction it”.", { kind: "DECLINE" });
    }
    const extra = buildMove(f, f.reserve) || unmortgageMove(f) || tradeMove(f, name);
    if (extra) return extra;
    if (S.phase === "post") return move("end", "End my turn", "Nothing else is worth doing now, so keep your cash for rent.", "Tap “End my turn”.", { kind: "END_TURN" });
    if (self.jail > 0) {
      // late in the game the Lockup is a safe place
      if (f.houses < 6 && self.cards) return move("card", "Use your card", "Get out and buy property while there is some to buy.", "Tap “Use my card”.", { kind: "JAIL_CARD" });
      if (f.houses < 6 && self.cash >= CF.jailFine + 150) return move("bail", `Pay ${$(CF.jailFine)}`, "Get out and buy property while there is some to buy.", `Tap “Pay ${$(CF.jailFine)}”.`, { kind: "JAIL_PAY" });
      return move("doubles", "Roll for doubles", f.houses >= 6 ? "Others have built a lot, so in here you pay them no rent." : "It is free, and doubles get you out.", "Tap “Roll for doubles”.", { kind: "ROLL" });
    }
    return move("roll", "Roll the dice", "Nothing to do first: move on.", "Tap “Roll the dice”.", { kind: "ROLL" });
  }

  /* ---------- the other moves ---------- */
  function lists(f, out, myTurn) {
    const { S, self } = f, used = out.best && out.best.key;
    const add = (ok, key, label, yes, no) => {
      if (key === used) return;
      if (ok) out.also.push({ key, name: label, text: yes });
      else out.not.push({ key, name: label, text: no });
    };
    if (myTurn && S.phase === "roll") {
      add(true, self.jail ? "doubles" : "roll", self.jail ? "Roll for doubles" : "Roll the dice", "Move on.");
      if (self.jail) {
        add(self.cash >= CF.jailFine, "bail", "Pay bail", `${$(CF.jailFine)}, then roll as usual.`, `You need ${$(CF.jailFine)}.`);
        add(self.cards > 0, "card", "Use my card", "Get out for free.", "You have no Leave-the-Lockup card.");
      }
    }
    if (myTurn && S.phase === "buy") {
      const sp = SP[S.buy];
      add(self.cash >= sp.p, "buy", `Buy ${sp.n}`, `For ${$(sp.p)}.`, `You need ${$(sp.p)}.`);
      add(true, "decline", "Auction it", "Everyone may bid, you too.");
    }
    if (myTurn && S.phase === "post") add(true, "end", "End my turn", "The next player rolls.");
    const raising = !(S.phase === "moving" || S.phase === "card");
    add(S.build.length > 0 && !S.busy, "build", "Build", "Houses and hotels raise the rent.", S.busy ? "Wait for the move or auction." : "You need a whole district, without mortgages, and the cash.");
    add(S.sell.length > 0 && raising, "sell", "Sell a building", "You get half its cost back.", "You have no building you can sell now.");
    add(S.mortgage.length > 0 && raising, "mortgage", "Mortgage", "Half the price in cash, no rent meanwhile.", "You have nothing you can mortgage now.");
    add(S.unmortgage.length > 0 && !S.busy, "unmortgage", "Pay off a mortgage", "It earns rent again.", "Nothing is mortgaged, or you can’t afford to pay it off yet.");
    add(!S.busy, "trade", "Trade", "Tap a player to make an offer.", "Wait for the move or auction.");
  }

  /* ---------- now ---------- */
  function now(S, name = id => id) {
    if (!S) return null;
    const out = { say: "", mine: false, best: null, also: [], not: [] };
    if (S.status !== "playing") { out.say = "The game is over."; return out; }
    const self = S.players.find(p => p.id === S.me);
    if (!self) { out.say = `You are watching. ${name(S.turn)} is on turn.`; return out; }
    if (self.out) { out.say = "You are bankrupt. Watch how it ends."; return out; }
    const f = facts(S), myTurn = S.turn === S.me, a = S.auction, d = S.debt;
    out.mine = true;
    if (S.mort) {
      const sp = SP[S.mort.space], pay = self.cash - S.mort.cost >= f.reserve;
      out.say = `${sp.n} is mortgaged: pay it off, or keep it that way.`;
      out.best = pay ? move("unmortgage", `Pay it off for ${$(S.mort.cost)}`, "You can spare the money, and it earns rent again.", "Tap “Pay it off”.", { kind: "MORT_CHOICE", id: S.mort.id, unmortgage: true })
        : move("keep", `Pay ${$(S.mort.fee)} interest`, "Keep your cash for now. You can pay it off later.", "Tap the interest button.", { kind: "MORT_CHOICE", id: S.mort.id, unmortgage: false });
    } else if (S.phase === "debt" && d && d.id === S.me) {
      out.say = `You owe ${$(d.amt)}${d.to ? " to " + name(d.to) : ""} and have ${$(self.cash)}.`;
      out.best = debtMove(f, name);
      lists(f, out, false);
    } else if (S.offer) {
      out.say = `${name(S.offer.from)} offers you a trade.`;
      out.best = offerMove(f, name);
      if (!S.offer.err && !S.busy && out.best.key !== "accept") out.also.push({ key: "accept", name: "Accept the offer", text: "Take the trade as it is." });
      if (out.best.key !== "refuse") out.also.push({ key: "refuse", name: "No thanks", text: "Turn the offer down." });
    } else if (S.phase === "auction" && a) {
      if (a.by === S.me) { out.mine = false; out.say = `Your bid of ${$(a.high)} on ${lot(a.space)} leads. Wait.`; return out; }
      out.say = `${lot(a.space)} is being auctioned. ${a.by ? `${name(a.by)} leads with ${$(a.high)}.` : "No bids yet."}`;
      out.best = auctionMove(f);
      if (out.best.key !== "bid") {
        if (self.cash > a.high) out.also.push({ key: "bid", name: "Bid", text: "You may still bid if you want it." });
        else out.not.push({ key: "bid", name: "Bid", text: "You don’t have more than the highest bid." });
      }
    } else if (myTurn && (S.phase === "roll" || S.phase === "buy" || S.phase === "post")) {
      out.say = S.phase === "buy" ? `You landed on ${lot(S.buy)}: buy it or auction it.` : S.phase === "post" ? "Build or trade if you like, then end your turn." : self.jail ? "You are in the Lockup." : "Your turn: roll the dice.";
      out.best = turnMove(f, name);
      lists(f, out, true);
    } else {
      out.mine = false;
      out.say = S.phase === "debt" && d ? `${name(d.id)} must raise ${$(d.amt)}. You can still trade or build.`
        : myTurn ? "Your piece is moving." : `${name(S.turn)}’s turn. Meanwhile you can still trade, build or mortgage.`;
    }
    return out;
  }

  return { goal, turns, moves, now };
})();
if (typeof module !== "undefined") module.exports = MonopolyGuide;
