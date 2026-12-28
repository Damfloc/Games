/* BANG!'s texts and advice for the Help dialog (js/shared/guide.js). Pure: it reads only S, one small object
   the page builds.
     BangGuide = { goal, turns, moves, now(S, name) }     name(id): how to write a player, already escaped
   Roles are secret (the Sheriff's is open), and the phone lies on a table. So say, mine, best, also and not
   never depend on my role. Whom to hit does: it is only in `secret` (held down to read), and its move is in
   `secretAct` (never shown; the tests play it). best.act and secretAct are
     { kind: "PLAY", i, target? }  play hand card i      { kind: "GREEN", i, target? }  use in-play card i
     { kind: "SHOP", i }  { kind: "END" }  { kind: "SKILL", skill }  { kind: "PICK", i }  (character, store,
     draw or check card)  { kind: "DEFEND", with: "flip" | "green" | "missed" | "bang" | "hit" }
     { kind: "TAKE", from: "hand" | "inPlay", i? }  { kind: "DISCARD", i: [..] }  { kind: "DRAW", choice }

   S, built in bang.html (tests/bang/guide.test.js runs exactly the lines between the two markers). Of other
   people it holds only what the table shows. self.role is the one secret, and only `secret` reads it.
   me clientId; status, phase, turn from gameState; three (3 players: all roles open); busy (somebody else is
   answering); self {role, lp, maxLp, alive, gold}; players (others, round the table) {id, lp, maxLp, cards
   (how many), alive, sheriff, role (only if open), inPlay (names), dist, sus (gameState.publicSuspicion: built
   only from who attacked whom)}; hand, inPlay (mine) {i, name, type, sub, range, ready}; limit (cards I may
   keep); plays / green: what the page would accept now {i, name, targets (ids, or null)}; shop (affordable)
   {i, name, cost}; skills (ability buttons that are on); ask (a question for me): char, attack, duel, store,
   draw, check, theft or discard.
   Page state and functions used (bang.html lines): gameState 744, roomPlayers 770, clientId 740,
   activeDiscardPrompt 5670, activeTheftState 5790, currentCheckModalData 4649, playerHasAbility
   (js/bang-data.js), getLivingPlayersCircle 2623, calculateEffectiveDistance 2642, canPlayerShootTarget 2693,
   evaluateCheckCard 4546. The limits of playing a card are those of playCardFromHand 2702 and
   openTargetPicker 6213, which have no function to ask.
   PAGE:
   function guideState() {
     const g = gameState, me = roomPlayers[clientId];
     if (!me) return null;
     const has = k => playerHasAbility(me, k), event = g.activeHighNoonCard && g.activeHighNoonCard.effect;
     const three = Object.keys(roomPlayers).length === 3, living = g.status === "playing" ? getLivingPlayersCircle() : [];
     const card = (c, i) => ({ i, name: c.name, type: c.type, sub: c.sub || "", range: c.range || 0, ready: !!c.isReady });
     const others = (g.seatingOrder || []).filter(id => id !== clientId).map(id => roomPlayers[id]).filter(Boolean);
     const S = { me: clientId, status: g.status, phase: g.turnPhase, turn: g.activePlayerId, three, busy: false,
       self: { role: me.role, lp: me.currentLp, maxLp: me.maxLp, alive: !!me.isAlive, gold: me.gold || 0 },
       players: others.map(p => ({ id: p.id, lp: p.currentLp, maxLp: p.maxLp, cards: p.hand.length, alive: !!p.isAlive, sheriff: p.role === "sheriff",
         role: p.role === "sheriff" || !p.isAlive || three ? p.role : "", inPlay: p.inPlay.map(c => c.name),
         dist: g.status === "playing" && p.isAlive ? calculateEffectiveDistance(clientId, p.id) : 0, sus: (g.publicSuspicion || {})[p.id] || 0 })),
       hand: (me.hand || []).map(card), inPlay: (me.inPlay || []).map(card), limit: 99, plays: [], green: [], shop: [], skills: [], ask: null };
     if (g.status === "char_select") {
       if (!me.charKey) S.ask = { kind: "char", options: (me.characterChoices || []).map(k => ({ key: k, name: CHARACTERS[k].name, lp: CHARACTERS[k].lp })) };
       return S;
     }
     if (g.status !== "playing") return S;
     if (!has("SEAN_MALLORY")) S.limit = me.currentLp + (me.inPlay.some(c => c.name === "Belt") ? 2 : 0) + (me.extraHandLimit || 0);
     const pi = g.pendingInterrupt, duel = g.activeDuel, draw = g.pendingDrawChoice, check = currentCheckModalData;
     if (check && check.requiresChoice && !check.hasChosen) S.ask = { kind: "check", options: check.cards.map(c => ({ name: c.name, safe: evaluateCheckCard(check.actionType, c).isSafe })) };
     else if (activeDiscardPrompt) S.ask = { kind: "discard", count: activeDiscardPrompt.count };
     else if (activeTheftState) { const t = roomPlayers[activeTheftState.targetId];
       S.ask = { kind: "theft", target: t.id, take: activeTheftState.actionType === "steal", cards: t.hand.length, inPlay: t.inPlay.map(card) }; }
     else if (pi && pi.type !== "duel" && pi.defenderId === clientId) S.ask = { kind: "attack", from: pi.attackerId, type: pi.attackType, need: pi.missesRequired,
       flip: (has("JOURDONNAIS") && !pi.jourdonnaisTested) || (me.inPlay.some(c => c.sub === "barrel") && !pi.barrelTested),
       green: me.inPlay.filter(c => c.type === "green" && c.isReady && (pi.attackType === "Indians!" ? ["Pepperbox", "Buffalo Rifle", "Knife", "Derringer"] : ["Iron Plate", "Sombrero", "Ten Gallon Hat", "Dodge", "Bible"]).includes(c.name)).map(c => c.name),
       bangs: me.hand.filter(c => c.name === "BANG!" || (has("CALAMITY_JANET") && c.name === "Missed!")).length,
       misses: has("BIG_SPENCER") ? 0 : me.hand.filter(c => c.name === "Missed!" || (has("CALAMITY_JANET") && c.name === "BANG!") || has("ELENA_FUENTE")).length };
     else if (duel && duel.currentTurn === clientId) S.ask = { kind: "duel", from: duel.challengerId === clientId ? duel.targetId : duel.challengerId,
       bangs: me.hand.filter(c => c.name === "BANG!" || (me.charKey === "CALAMITY_JANET" && c.name === "Missed!")).length };
     else if (g.generalStoreCards && g.generalStoreCards.length && g.generalStoreQueue[0] === clientId) S.ask = { kind: "store", options: g.generalStoreCards.map(card) };
     else if (draw && draw.playerId === clientId) S.ask = { kind: "draw", type: draw.type, options: (draw.cards || []).map(card), top: draw.topDiscard ? card(draw.topDiscard, 0) : null };
     S.busy = !!(pi || duel || draw || g.attackChain || g.pendingCheckChoice || (g.generalStoreCards && g.generalStoreCards.length));
     if (S.ask || S.busy || g.activePlayerId !== clientId || g.turnPhase !== "play" || !(me.isAlive || me.isShadow)) return S;
     const alive = living.filter(p => p.id !== clientId), full = p => p.hand.length + p.inPlay.length > 0;
     const near = p => calculateEffectiveDistance(clientId, p.id) <= 1, gun = p => canPlayerShootTarget(clientId, p.id);
     const aim = (c, test) => alive.filter(p => test(p) && !(c.suit === "D" && (playerHasAbility(p, "APACHE_KID") || p.immuneToDiamonds))).map(p => p.id);
     const oneBang = !me.inPlay.some(c => c.unlimitedBang) && !has("WILLY_THE_KID") && !(event === "extra_bang" && g.turnBangCount < 2) && g.turnBangCount >= 1;
     const hurt = me.currentLp < me.maxLp;
     me.hand.forEach((c, i) => {
       const add = (targets = null) => { if (!targets || targets.length) S.plays.push({ i, name: c.name, targets }); };
       const two = me.hand.length >= 2;
       if (c.type === "blue" || c.type === "green") {
         if (c.sub === "jail") add(aim(c, p => p.role !== "sheriff" && !p.inPlay.some(x => x.sub === "jail")));
         else if (c.sub === "weapon" || !me.inPlay.some(x => x.name === c.name)) add();
       } else if (c.name === "BANG!" || (c.name === "Missed!" && has("CALAMITY_JANET"))) { if (!oneBang && event !== "no_bangs") add(aim(c, gun)); }
       else if (c.name === "Beer") { if (event !== "no_beer" && living.length > 2 && (hurt || me.isShadow)) add(); }
       else if (c.name === "Panic!") add(aim(c, p => near(p) && full(p)));
       else if (c.name === "Cat Balou") add(aim(c, full));
       else if (c.name === "Duel") add(aim(c, () => true));
       else if (c.name === "Punch") add(aim(c, near));
       else if (c.name === "Springfield") { if (two) add(aim(c, () => true)); }
       else if (c.name === "Rag Time") { if (two) add(aim(c, full)); }
       else if (c.name === "Tequila" || c.name === "Whiskey" || c.name === "Brawl") { if (two) add(); }
       else if (["Stagecoach", "Wells Fargo", "Gatling", "Indians!", "Saloon", "General Store"].includes(c.name)) add();
     });
     me.inPlay.forEach((c, i) => {
       if (c.type !== "green" || !c.isReady) return;
       const test = c.name === "Pepperbox" ? gun : c.name === "Knife" || c.name === "Derringer" ? near : c.name === "Buffalo Rifle" ? () => true : c.name === "Conestoga" ? full : null;
       if (test) { const t = aim(c, test); if (t.length) S.green.push({ i, name: c.name, targets: t }); }
       else if (["Canteen", "Pony Express", "Howitzer"].includes(c.name)) S.green.push({ i, name: c.name, targets: null });
     });
     (g.shopCards || []).forEach((c, i) => {
       const cost = c && (me.charKey === "PRETTY_LUZENA" && !me.usedShopDiscountThisTurn ? Math.max(0, c.cost - 1) : c.cost);
       if (c && (me.gold || 0) >= cost && !(c.type === "gold_black" && me.inPlay.some(x => x.name === c.name))) S.shop.push({ i, name: c.name, cost });
     });
     const skill = (k, on) => { if (has(k) && on) S.skills.push(k); };
     skill("SID_KETCHUM", me.hand.length >= 2 && hurt);
     skill("CHUCK_WENGAM", me.currentLp > 1);
     skill("JOSE_DELGADO", me.hand.some(c => c.type === "blue") && (me.usedJoseCount || 0) < 2);
     return S;
   }
   PAGE END */
const BangGuide = (() => {
  /* ---------- the texts ---------- */
  const goal = [
    "Everyone has a secret role; only the <b>Sheriff</b> is known. <b>Sheriff and deputies</b> win when the outlaws and renegades are gone. <b>Outlaws</b> win when the Sheriff falls.",
    "A <b>renegade</b> wins as the last one alive. With three players all roles are open and each hunts one other."
  ];
  const turns = [
    "Cards like <b>Dynamite</b> and <b>Jail</b> are checked first.",
    "<b>Draw 2 cards.</b>",
    "<b>Play as many cards as you like</b>, but only one BANG!.",
    "<b>Discard</b> until you hold no more cards than you have lives.",
    "<b>Shot at?</b> Answer with a Missed!, a barrel, or lose a life."
  ];
  const m = (group, key, name, text) => ({ group, key, name, text });
  const moves = [
    m("Your turn", "bang", "BANG!", "Shoot someone your gun reaches."),
    m("Your turn", "equip", "Put down blue and green cards", "They stay in front of you. Green ones work from your next turn."),
    m("Your turn", "draw", "Stagecoach, Wells Fargo, General Store", "Get more cards."),
    m("Your turn", "heal", "Beer and other drinks", "Get a life back. No Beer with two players left."),
    m("Your turn", "attack", "Other attack cards", "Duel, Gatling, Indians!, Panic!, Cat Balou, Jail and more."),
    m("Your turn", "green", "Use a green card", "Tap a ready card in front of you."),
    m("Your turn", "shop", "Buy from the shop", "Pay gold for equipment (Gold Rush)."),
    m("Your turn", "skill", "Your character’s power", "Some characters have a button of their own."),
    m("Your turn", "end", "End my turn", "Keep only as many cards as you have lives."),
    m("When asked", "missed", "Dodge", "A Missed!, a dodge card or a barrel stops a shot."),
    m("When asked", "duel", "Answer a duel", "Take turns discarding BANG! cards; the first without one loses a life."),
    m("When asked", "hit", "Take the hit", "Lose a life."),
    m("When asked", "pick", "Pick a card", "From the General Store, your character’s draw, or a flip.")
  ];

  const ROLE = { sheriff: "Sheriff", deputy: "Deputy", outlaw: "Outlaw", renegade: "Renegade" };
  const DRAWS = ["Stagecoach", "Wells Fargo", "Pony Express"];
  const top = (list, score) => list.reduce((b, x) => (b === null || score(x) > score(b) ? x : b), null);
  const some = list => list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0];

  // how much a card is worth holding
  function worth(c, self) {
    const hurt = self.lp < self.maxLp;
    if (c.sub === "weapon") return 3 + (c.range || 1);
    const v = { "Wells Fargo": 10, "Stagecoach": 9, "Beer": hurt ? 9 : 6, "Missed!": 8, "Barrel": 8, "Gatling": 8, "Mustang": 7, "Panic!": 6, "Indians!": 6, "Whiskey": hurt ? 8 : 4,
      "Tequila": hurt ? 6 : 3, "BANG!": 5, "Cat Balou": 5, "Duel": 4, "Jail": 4, "Dynamite": 1 }[c.name];
    return v === undefined ? (c.type === "green" || c.type === "blue" ? 5 : 4) : v;
  }
  const move = (key, name, why, how, act) => ({ key, name, why, how, act });

  /* ---------- questions ---------- */
  function answer(S, out, name) {
    const a = S.ask, self = S.self;
    if (a.kind === "char") {
      const o = top(a.options, x => x.lp);
      out.say = "Pick your character.";
      out.best = move("pick", `Take ${o.name}`, `${o.lp} lives, and more lives mean more cards kept.`, "Tap their poster.", { kind: "PICK", i: a.options.indexOf(o) });
      for (const x of a.options) if (x !== o) out.also.push({ key: "pick", name: x.name, text: `${x.lp} lives.` });
    } else if (a.kind === "attack") {
      const indians = a.type === "Indians!";
      out.say = `${name(a.from)} attacks you: ${a.type}`;
      const d = w => ({ kind: "DEFEND", with: w });
      if (!indians && a.flip) out.best = move("missed", "Flip for your barrel", "It costs no card, and a heart stops the shot.", "Tap the flip button.", d("flip"));
      else if (!indians && a.green.length) out.best = move("missed", `Use your ${a.green[0]}`, "It dodges and saves your hand cards.", "Tap it in the box.", d("green"));
      else if (!indians && a.misses >= a.need) out.best = move("missed", a.need > 1 ? `Play ${a.need} Missed!` : "Play Missed!", "Lives are worth more than the card.", "Tap the Missed! button.", d("missed"));
      else if (indians && a.bangs) out.best = move("missed", "Discard a BANG!", "It saves a life.", "Tap the BANG! button.", d("bang"));
      else if (indians && a.green.length) out.best = move("missed", `Discard your ${a.green[0]}`, "It counts as a BANG! and saves a life.", "Tap it in the box.", d("green"));
      else out.best = move("hit", "Take the hit", "You have nothing that stops this.", "Tap “Take the hit”.", d("hit"));
      if (out.best.key !== "hit") out.also.push({ key: "hit", name: "Take the hit", text: "Keep the card and lose a life." });
      else out.not.push({ key: "missed", name: "Dodge", text: indians ? "You have no BANG! to discard." : "You don’t have the cards to dodge it." });
    } else if (a.kind === "duel") {
      out.say = `You are in a duel with ${name(a.from)}.`;
      if (a.bangs) {
        out.best = move("duel", "Shoot back", "Running out first costs a life, so keep answering.", "Tap “Shoot back”.", { kind: "DEFEND", with: "bang" });
        out.also.push({ key: "hit", name: "Give up", text: "Lose a life and keep your BANG!." });
      } else out.best = move("hit", "Take the hit", "You have no BANG! left.", "Tap the button.", { kind: "DEFEND", with: "hit" });
    } else if (a.kind === "store" || (a.kind === "draw" && (a.type === "KIT_CARLSON" || a.type === "DUTCH_WILL"))) {
      const kit = a.type === "KIT_CARLSON";
      const o = top(a.options, x => (kit ? -1 : 1) * worth(x, self));
      const i = a.options.indexOf(o);
      out.say = kit ? "Choose the card you don’t want." : "Choose a card to keep.";
      out.best = move("pick", kit ? `Put back ${o.name}` : `Take ${o.name}`, kit ? "It is the least useful of the three." : "It is the most useful one for you now.", "Tap the card.", { kind: "PICK", i });
    } else if (a.kind === "draw") {
      const take = a.type === "PEDRO_RAMIREZ" && a.top && worth(a.top, self) >= 6;
      out.say = "Choose where to draw from.";
      out.best = take ? move("pick", `Take the ${a.top.name}`, "You know it is a good card.", "Tap that button.", { kind: "DRAW", choice: "discard" })
        : move("pick", "Draw from the deck", "Two new cards without upsetting anybody.", "Tap “Draw 2”.", { kind: "DRAW", choice: "deck" });
    } else if (a.kind === "check") {
      const i = Math.max(0, a.options.findIndex(x => x.safe));
      out.say = "Two cards were flipped: choose one.";
      out.best = move("pick", `Keep the ${a.options[i].name}`, a.options[i].safe ? "That flip goes your way." : "Neither helps, so it makes no difference.", "Tap it.", { kind: "PICK", i });
    } else if (a.kind === "theft") {
      const rank = c => c.sub === "jail" || c.sub === "dynamite" ? 0 : c.sub === "barrel" || c.name === "Volcanic" ? 9 : c.sub === "weapon" ? 3 + c.range : c.sub === "horse" ? 6 : 4;
      const best = top(a.inPlay, rank), front = best && (rank(best) >= 5 || (!a.cards && rank(best) > 0));
      out.say = `${a.take ? "Take a card from" : "Pick what to discard from"} ${name(a.target)}.`;
      out.best = front ? move("pick", `${a.take ? "Take" : "Discard"} their ${best.name}`, "It is what helps them most.", "Tap the card.", { kind: "TAKE", from: "inPlay", i: best.i })
        : a.cards ? move("pick", "A card from their hand", "Nothing in front of them matters as much.", "Tap the hand button.", { kind: "TAKE", from: "hand" })
          : move("pick", `${a.take ? "Take" : "Discard"} their ${best.name}`, "It is all they have.", "Tap the card.", { kind: "TAKE", from: "inPlay", i: best.i });
    } else {
      const list = S.hand.slice().sort((x, y) => worth(x, self) - worth(y, self)).slice(0, a.count);
      out.say = `Discard ${a.count === 1 ? "a card" : a.count + " cards"}.`;
      out.best = move("pick", `Discard ${some(list.map(c => c.name))}`, "These help you least right now.", "Tap them, then confirm.", { kind: "DISCARD", i: list.map(c => c.i) });
    }
  }

  /* ---------- my turn, the open part ---------- */
  const ATTACKS = ["BANG!", "Missed!", "Punch", "Springfield", "Duel", "Panic!", "Cat Balou", "Rag Time", "Jail", "Gatling", "Indians!", "Brawl", "Howitzer"];
  const attacks = S => S.plays.filter(p => ATTACKS.includes(p.name)).map(p => Object.assign({ kind: "PLAY" }, p))
    .concat(S.green.filter(g => g.targets || g.name === "Howitzer").map(g => Object.assign({ kind: "GREEN" }, g)));

  // everything that does not depend on whose side I am on, the best first
  function quiet(S) {
    const self = S.self, hurt = self.lp < self.maxLp, list = [];
    const play = p => ({ kind: "PLAY", i: p.i });
    const green = g => ({ kind: "GREEN", i: g.i });
    for (const g of S.green) {
      if (g.name === "Canteen" && hurt) list.push(move("green", "Use your Canteen", "It gives you a life back.", "Tap it in front of you.", green(g)));
      if (g.name === "Pony Express") list.push(move("green", "Use Pony Express", "Three new cards for free.", "Tap it in front of you.", green(g)));
    }
    for (const p of S.plays) if (DRAWS.includes(p.name)) list.push(move("draw", `Play ${p.name}`, "More cards means more choices.", "Tap the card, then “Play”.", play(p)));
    for (const p of S.plays) {
      if (hurt && (p.name === "Beer" || p.name === "Whiskey" || p.name === "Tequila" || p.name === "Saloon"))
        list.push(move("heal", `Play ${p.name}`, `You have ${self.lp} of ${self.maxLp} lives.`, "Tap the card, then “Play”.", play(p)));
    }
    const gun = S.inPlay.find(c => c.sub === "weapon");
    for (const p of S.plays) {
      const c = S.hand[p.i];
      if (!c || (c.type !== "blue" && c.type !== "green") || c.sub === "jail") continue;
      if (c.sub === "dynamite") continue;
      if (c.sub === "weapon") {
        const bangs = S.hand.filter(h => h.name === "BANG!").length;
        const better = !gun || (c.name === "Volcanic" ? bangs >= 2 && gun.name !== "Volcanic" : c.range > gun.range && !(gun.name === "Volcanic" && bangs >= 2));
        if (!better) continue;
      }
      list.push(move("equip", `Put down ${c.name}`, c.sub === "weapon" ? "A gun that shoots further or more often." : "It keeps helping you, and can’t be lost to the hand limit.", "Tap the card, then “Play”.", play(p)));
    }
    for (const p of S.plays) if (p.name === "General Store") list.push(move("draw", "Open the General Store", "You pick first.", "Tap the card, then “Play”.", play(p)));
    const item = top(S.shop, x => x.cost);
    if (item) list.push(move("shop", `Buy ${item.name}`, `You can afford it for ${item.cost} gold.`, "Tap “Buy” in the shop.", { kind: "SHOP", i: item.i }));
    const spare = S.hand.length - S.limit;
    if (S.skills.includes("SID_KETCHUM") && (spare >= 2 || self.lp === 1))
      list.push(move("skill", "Trade 2 cards for a life", spare >= 2 ? "You would have to discard them anyway." : "You are on your last life.", "Tap the button under your hand.", { kind: "SKILL", skill: "SID_KETCHUM" }));
    if (S.skills.includes("CHUCK_WENGAM") && self.lp === self.maxLp && self.lp > 3)
      list.push(move("skill", "Pay a life for 2 cards", "You have lives to spare.", "Tap the button under your hand.", { kind: "SKILL", skill: "CHUCK_WENGAM" }));
    return list;
  }

  /* ---------- whom to hit (secret) ---------- */
  function score(S, p) {
    const role = S.self.role;
    if (S.three) return p.role === { deputy: "outlaw", outlaw: "renegade", renegade: "deputy" }[role] ? 10 : 0;
    const left = S.players.filter(x => x.alive).length;
    if (role === "outlaw") return p.sheriff ? 10 : p.sus < 0 ? 2 - p.sus / 10 : p.sus > 0 ? -1 : 0.3;
    if (role === "renegade") return p.sheriff ? (left === 1 ? 10 : -1) : 1 + Math.abs(p.sus) / 10 + (p.maxLp - p.lp) / 20;
    return p.sheriff ? -1 : p.sus > 0 ? 2 + p.sus / 10 : p.sus < 0 ? -1 : 0.5;
  }
  function why(p, name) {
    if (p.sheriff) return `${name(p.id)} wears the star, and your side needs it down.`;
    if (p.sus > 0) return `${name(p.id)} has been going after the Sheriff’s side.`;
    if (p.sus < 0) return `${name(p.id)} has been standing up for the Sheriff.`;
    return `${name(p.id)} is in reach, and your side loses nothing by it.`;
  }
  // how much a group attack helps me: every other living player, weighed by score
  const group = S => S.players.filter(p => p.alive).reduce((s, p) => s + (score(S, p) > 0 ? 1 : -1.5), 0);
  function strike(S) {
    const bangs = S.hand.filter(h => h.name === "BANG!").length;
    let best = null;
    for (const a of attacks(S)) {
      if (!a.targets) {
        const v = group(S);
        if (v > 0 && (!best || v + 2 > best.v)) best = { a, v: v + 2, target: null };
        continue;
      }
      for (const id of a.targets) {
        const p = S.players.find(x => x.id === id);
        let v = score(S, p);
        if (v <= 0) continue;
        if (a.name === "Duel" && p.cards > bangs + 1) continue;
        if ((a.name === "Panic!" || a.name === "Cat Balou") && !p.cards && !p.inPlay.length) continue;
        v = v * 3 + (p.maxLp - p.lp) * 0.3 + ({ "BANG!": 1, "Missed!": 0.9, "Punch": 1.1, "Buffalo Rifle": 1.05, "Pepperbox": 1.05, "Knife": 1.1, "Derringer": 1.1 }[a.name] || 0.5);
        if (!best || v > best.v) best = { a, v, target: p };
      }
    }
    return best;
  }
  function secretly(S, out, name) {
    const hit = strike(S), side = `<p>Your side: ${ROLE[S.self.role] || "none"}.</p>`;
    if (!hit) {
      out.secretAct = { kind: "END" };
      out.secret = side + "<p><b>Try this: keep those cards.</b> Nobody you can reach with them is worth hitting now, so end your turn.</p>";
      return;
    }
    const { a, target } = hit;
    out.secretAct = Object.assign({ kind: a.kind, i: a.i }, target && { target: target.id });
    out.secret = side + (target ? `<p><b>Try this: ${a.name} on ${name(target.id)}.</b> ${why(target, name)}</p>`
      : `<p><b>Try this: ${a.name}.</b> It hurts more of the people against you than your friends.</p>`);
  }

  /* ---------- now ---------- */
  function now(S, name = id => id) {
    if (!S) return null;
    const out = { say: "", mine: false, best: null, also: [], not: [] };
    if (S.status === "over") { out.say = "The shootout is over."; return out; }
    if (S.status !== "playing" && !S.ask) { out.say = "Wait for the others to choose."; return out; }
    if (S.ask) { out.mine = true; answer(S, out, name); return out; }
    if (!S.self.alive && !S.self.maxLp) { out.say = "You are watching."; return out; }
    if (S.turn !== S.me || S.phase !== "play" || S.busy) {
      const who = S.players.find(p => p.id === S.turn);
      out.say = !S.self.alive ? "You are out. Watch how it ends." : S.turn === S.me ? (S.busy ? "Wait until the others have answered." : "Your turn is starting.") : who ? `${name(S.turn)}’s turn. Watch who shoots at whom.` : "Wait.";
      return out;
    }
    out.mine = true;
    out.say = "Your turn: play cards, then end it.";
    const list = quiet(S), hits = attacks(S);
    if (list.length) {
      out.best = list[0];
      for (const x of list.slice(1)) if (!out.also.some(y => y.name === x.name)) out.also.push({ key: x.key, name: x.name, text: x.why });
    }
    if (hits.length) {
      const names = [...new Set(hits.map(h => h.name === "Missed!" ? "Missed! as BANG!" : h.name))];
      if (out.best) out.also.push({ key: "attack", name: "Attack", text: `You can use ${some(names)}. Hold to look for whom.` });
      else out.best = { key: "attack", name: "Aim your cards, or keep them", why: `You can use ${some(names)}. Whom to hit depends on your side.`, how: "Press and hold “Hold to look”." };
      secretly(S, out, name);
    }
    if (!out.best) out.best = move("end", "End my turn", "Nothing else in your hand can be played usefully.", "Tap “End turn”.", { kind: "END" });
    else if (out.best.key !== "end") out.also.push({ key: "end", name: "End my turn", text: "Keep what you have." });
    if (!S.plays.some(p => p.name === "BANG!") && S.hand.some(c => c.name === "BANG!")) out.not.push({ key: "bang", name: "BANG!", text: "Nobody in reach, or you have had your one BANG!." });
    if (S.hand.some(c => c.name === "Missed!") && !S.plays.some(p => p.name === "Missed!")) out.not.push({ key: "missed", name: "Missed!", text: "Keep it for when somebody shoots at you." });
    if (S.hand.some(c => c.name === "Beer") && !S.plays.some(p => p.name === "Beer")) out.not.push({ key: "heal", name: "Beer", text: "Your lives are full, or Beer doesn’t work now." });
    return out;
  }

  return { goal, turns, moves, now };
})();
if (typeof module !== "undefined") module.exports = BangGuide;
