/* Coup's texts and advice for the Help dialog (js/shared/guide.js). Pure: no screens. It works from one
   player's view alone (CoupRules.view).
     CoupGuide = { goal, turns, moves, now(view, name) }     name(id): how to write a player, already escaped
   Every move in now() and in moves carries a key, for the page's pictures and the tests; it is never shown.

   The phone lies on a table. say, best, also and not are the same whatever my two characters are: what
   depends on them is only in `secret` (held down to read). There best names no move and the real one is in
   `secretAct` (never shown; the tests play it). Forced or public moves (a Coup with 7 coins) are shown openly. */
const CoupGuide = (() => {
  const CHARS = ["duke", "assassin", "captain", "ambassador", "contessa"];
  const NAME = { duke: "Duke", assassin: "Assassin", captain: "Captain", ambassador: "Ambassador", contessa: "Contessa" };
  const COST = { coup: 7, kill: 3 };
  const CLAIM = { tax: "duke", kill: "assassin", steal: "captain", swap: "ambassador" };
  const BLOCKS = { aid: ["duke"], kill: ["contessa"], steal: ["captain", "ambassador"] };
  const LABEL = { income: "Income", aid: "Aid", tax: "Tax", steal: "Steal", kill: "Kill a card", swap: "Swap cards", coup: "Coup" };
  const DOES = {
    income: "Take 1 coin. Nobody can stop it.",
    aid: "Take 2 coins. Anyone may block it as the Duke.",
    tax: "Say you have the Duke and take 3 coins. Anyone may challenge.",
    steal: "Say you have the Captain and take 2 coins from a player. They may block as Captain or Ambassador.",
    kill: "Pay 3 coins and say you have the Assassin: a player loses a card. They may block as Contessa.",
    swap: "Say you have the Ambassador, look at 2 cards from the deck and keep the ones you like.",
    coup: "Pay 7 coins: a player loses a card. Nothing stops it."
  };

  /* ---------- the texts ---------- */
  const goal = [
    "Be the <b>last one with a card</b>. You start with two secret characters and 2 coins.",
    "Lose both characters and you are out."
  ];
  const turns = [
    "<b>Pick one action.</b> With 10 or more coins it has to be a Coup.",
    "<b>You may claim any character</b>, whether you have it or not.",
    "<b>Challenge.</b> Anyone may doubt a claim. Whoever was wrong loses a card.",
    "<b>Block.</b> Some actions can be stopped by a character, and that claim can be challenged too.",
    "<b>Lose a card?</b> You pick which one to turn face up."
  ];
  const moves = Object.keys(LABEL).map(k => ({ group: "Actions", key: k, name: LABEL[k], ...(COST[k] && { cost: `${COST[k]} coins` }), text: DOES[k] })).concat([
    { group: "Answers", key: "allow", name: "Allow it", text: "Let the action or the block happen." },
    { group: "Answers", key: "challenge", name: "Challenge", text: "Say the claim is a lie. If it was true, you lose a card and they swap the shown one for a new one." },
    { group: "Answers", key: "block", name: "Block as …", text: "Stop aid, a kill or a steal by claiming the right character." },
    { group: "Answers", key: "lose", name: "Turn a card around", text: "Pick the character you give up. Everyone sees it." },
    { group: "Characters", key: "duke", name: "Duke", text: "Tax: 3 coins. Blocks aid." },
    { group: "Characters", key: "assassin", name: "Assassin", text: "Kill a card for 3 coins." },
    { group: "Characters", key: "captain", name: "Captain", text: "Steal 2 coins. Blocks stealing." },
    { group: "Characters", key: "ambassador", name: "Ambassador", text: "Swap cards with the deck. Blocks stealing." },
    { group: "Characters", key: "contessa", name: "Contessa", text: "Blocks the Assassin." }
  ]);

  /* ---------- words ---------- */
  const and = list => list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0] || "";
  const coins = n => `${n} ${n === 1 ? "coin" : "coins"}`;
  const step = (V, a) => Object.assign(a, { step: V.step });
  const top = (list, score) => list.reduce((b, x) => (b === null || score(x) > score(b) ? x : b), null);

  /* ---------- what I know ---------- */
  function facts(V) {
    const me = V.me, self = V.players.find(p => p.id === me.id);
    const foes = V.players.filter(p => !p.out && p.id !== me.id);
    const up = c => V.players.reduce((s, p) => s + p.up.filter(x => x === c).length, 0);
    const mine = c => me.cards.filter(x => x === c).length;
    return { V, me, self, foes, up, have: c => me.cards.includes(c), seen: c => up(c) + mine(c) };
  }
  const strongest = (foes, more) => top(foes, p => p.n * 100 + p.coins + (more ? more(p) : 0));

  /* ---------- the choices: { name, why, act } ---------- */
  const doIt = (f, what, target, why, name) => ({
    name: LABEL[what] + (target ? ` on ${name(target.id)}` : ""), why,
    act: step(f.V, target ? { t: "do", what, target: target.id } : { t: "do", what })
  });
  function turnChoice(f, name) {
    const { V, self, foes, have, seen } = f, c = self.coins;
    const foe = strongest(foes);
    if (c >= 7) return doIt(f, "coup", foe, `Nothing can stop a Coup, and ${name(foe.id)} is the strongest.`, name);
    if (have("assassin") && c >= 3) return doIt(f, "kill", foe, `You really have the Assassin, so a challenge costs them a card. Only a Contessa stops it.`, name);
    if (have("duke")) return doIt(f, "tax", null, "You really have the Duke, so these 3 coins are safe. Whoever challenges loses a card.", name);
    const rich = foes.filter(p => p.coins >= 2);
    if (have("captain") && rich.length) {
      const t = strongest(rich, p => p.coins * 10);
      return doIt(f, "steal", t, "You really have the Captain. It brings you 2 coins and takes them from a rival.", name);
    }
    // no money maker among my cards
    const dukeClaimed = V.log.some(e => e.k === "block" && e.as === "duke" || e.k === "do" && e.what === "tax" && e.a !== self.id);
    if (have("ambassador") && !have("assassin") && !have("duke") && !have("captain") && dukeClaimed && seen("ambassador") < 3)
      return doIt(f, "swap", null, "You really have the Ambassador. Look for a character that earns coins.", name);
    if (!dukeClaimed) return doIt(f, "aid", null, "2 coins without claiming anything, and nobody has acted as the Duke lately.", name);
    return doIt(f, "income", null, "1 safe coin. Somebody says they are the Duke, who could block aid.", name);
  }
  function answerChoice(f, name) {
    const { V, me, self, have, seen } = f, a = V.act, onBlock = V.phase === "reactBlock";
    const claim = onBlock ? V.block.as : V.phase === "react" ? a.as : null;
    const atMe = a.target === me.id;
    const allow = why => ({ name: "Allow it", why, act: step(V, { t: "allow" }) });
    const challenge = why => ({ name: "Challenge", why, act: step(V, { t: "challenge" }) });
    const block = (as, why) => ({ name: `Block as ${NAME[as]}`, why, act: step(V, { t: "block", as }) });
    if (claim && seen(claim) >= 3) return challenge(`All three ${NAME[claim]} cards are face up or in your hand. The claim has to be a lie.`);
    const mayBlock = !onBlock && (a.what === "aid" || atMe) ? BLOCKS[a.what] || [] : [];
    const real = mayBlock.find(have);
    if (real) return block(real, `You really have the ${NAME[real]}, so the block is safe. Whoever challenges it loses a card.`);
    if (atMe && a.what === "kill" && !onBlock) {
      if (self.n === 1) return claim && seen(claim) === 2 ? challenge("It is your last card, and two Assassins are already accounted for.")
        : block("contessa", "A bluff: you have no Contessa, but this is your last card. Unchallenged, it saves you.");
      return allow("You have no Contessa, and a wrong challenge would cost you both cards. Give up one.");
    }
    if (claim && seen(claim) === 2) {
      const worthIt = self.n === 2 && (onBlock ? a.by === me.id : atMe);
      if (worthIt) return challenge(`Two of the three ${NAME[claim]} cards are face up or in your hand. A lie is likely.`);
    }
    return allow(claim ? "You can’t tell that it is a lie, and a wrong challenge costs you a card." : a.what === "aid" ? "You have no Duke to block with, so let it go." : "You have no character that blocks this, so let it go.");
  }
  const worth = { duke: 5, assassin: 4, captain: 3.5, contessa: 3, ambassador: 1.5 };
  const value = cards => cards.reduce((s, c) => s + worth[c], 0) - (cards.length === 2 && cards[0] === cards[1] ? 2 : 0);
  function loseChoice(f) {
    const cards = f.me.cards;
    const i = value([cards[1]]) >= value([cards[0]]) ? 0 : 1;
    return { name: `Turn the ${NAME[cards[i]]} around`, why: cards[0] === cards[1] ? "Both are the same, so either will do." : `The ${NAME[cards[1 - i]]} is the more useful one to keep.`, act: step(f.V, { t: "lose", i }) };
  }
  function swapChoice(f) {
    const list = f.me.choice, need = f.self.n;
    let best = null;
    for (let i = 0; i < list.length; i++) {
      if (need === 1) { if (!best || value([list[i]]) > best.v) best = { v: value([list[i]]), cards: [i] }; continue; }
      for (let j = i + 1; j < list.length; j++) {
        const v = value([list[i], list[j]]);
        if (!best || v > best.v) best = { v, cards: [i, j] };
      }
    }
    return { name: `Keep the ${and(best.cards.map(i => NAME[list[i]]))}`, why: "That is the most useful you can hold from these. Two different characters give you more to do.", act: step(f.V, { t: "keep", cards: best.cards }) };
  }

  /* ---------- the open words ---------- */
  function claim(V, name) {
    const a = V.act, b = V.block, me = V.me && V.me.id;
    const A = a.by === me ? "You" : name(a.by), T = a.target ? (a.target === me ? "you" : name(a.target)) : "";
    if (b) return `${b.by === me ? "You block" : `${name(b.by)} says they are the ${NAME[b.as]} and blocks`} ${{ aid: "the aid", kill: "the kill", steal: "the steal" }[a.what]}.`;
    if (a.what === "aid") return `${A} asked for 2 coins of aid.`;
    const does = { tax: "take 3 coins", kill: `make ${T} lose a card`, steal: `steal from ${T}`, swap: "swap cards" }[a.what];
    return a.by === me ? `You claim the ${NAME[a.as]}.` : `${A} says they are the ${NAME[a.as]}, to ${does}.`;
  }
  const HOLD = "What is best depends on your characters, so it is under “Hold to look”.";

  function now(V, name = id => id) {
    if (!V) return null;
    const out = { say: "", mine: false, best: null, also: [], not: [] };
    if (V.over) { out.say = "The game is over."; return out; }
    const me = V.me;
    if (!me) { out.say = `You are watching. ${name(V.turn)} is on turn.`; return out; }
    const f = facts(V), self = f.self;
    out.mine = V.wait.who.includes(me.id);
    if (!out.mine) {
      const who = V.wait.who.length === 1 ? name(V.wait.who[0]) : `${V.wait.who.length} players`;
      out.say = self.out ? "You are out. Watch how it ends." : `Waiting for ${who}. Meanwhile, note which characters people say they have.`;
      return out;
    }
    const item = (key, label, text) => ({ key, name: label, text });
    let choice = null;
    if (V.phase === "turn") {
      const c = self.coins, must = c >= 10;
      out.say = `Your turn: pick one action. You have ${coins(c)}.`;
      if (c >= 7) {
        const foe = strongest(f.foes);
        out.best = { key: "coup", name: `Coup on ${name(foe.id)}`, why: `${must ? "With 10 or more coins you must." : "Nothing can block or challenge a Coup."} ${name(foe.id)} has the most cards and coins to lose.`, how: "Tap “Coup”, then the player.", act: step(V, { t: "do", what: "coup", target: foe.id }) };
      } else {
        choice = turnChoice(f, name);
        out.best = { key: "pick", name: "Pick your action", why: HOLD, how: "Tap an action, then a player if it asks." };
      }
      for (const what of Object.keys(LABEL)) {
        if (out.best.key === what) continue;
        if (must && what !== "coup") out.not.push(item(what, LABEL[what], "With 10 or more coins you must do a Coup."));
        else if (c < (COST[what] || 0)) out.not.push(item(what, LABEL[what], `You need ${COST[what]} coins, you have ${c}.`));
        else out.also.push(item(what, LABEL[what], DOES[what]));
      }
    } else if (V.phase === "lose") {
      out.say = "You lose a card: pick which one to turn around.";
      choice = loseChoice(f);
      out.best = { key: "lose", name: "Pick the card to give up", why: HOLD, how: "Tap a card, then “Turn it around”." };
    } else if (V.phase === "swap") {
      out.say = `Swap: keep ${self.n === 1 ? "one card" : "two cards"}.`;
      choice = swapChoice(f);
      out.best = { key: "keep", name: "Choose what to keep", why: HOLD, how: `Tap the cards, then “${self.n === 1 ? "Keep this one" : "Keep these"}”.` };
    } else {
      const a = V.act, onBlock = V.phase === "reactBlock", claimed = onBlock ? V.block.as : V.phase === "react" ? a.as : null;
      const blocks = !onBlock && (a.what === "aid" || a.target === me.id) ? BLOCKS[a.what] || [] : [];
      out.say = `${claim(V, name)} ${claimed ? "Do you believe it?" : "Block it?"}`;
      choice = answerChoice(f, name);
      const shown = claimed ? V.players.reduce((s, p) => s + p.up.filter(x => x === claimed).length, 0) : 0;
      out.best = {
        key: "answer", name: blocks.length ? "Allow, challenge or block" : "Allow or challenge",
        why: (claimed ? `${shown ? `${shown} of the 3 ${NAME[claimed]} cards ${shown === 1 ? "lies" : "lie"} face up. ` : ""}` : "") + HOLD, how: "Tap one of the buttons before the time runs out."
      };
      if (!claimed) out.best.name = "Allow or block";
      out.also.push(item("allow", "Allow it", "Let it happen. It costs you nothing but what the action takes."));
      if (claimed) out.also.push(item("challenge", "Challenge", `If they have no ${NAME[claimed]}, they lose a card. If they do, you lose one.`));
      else out.not.push(item("challenge", "Challenge", "Aid claims no character, so there is nothing to doubt."));
      for (const as of blocks) out.also.push(item("block-" + as, `Block as ${NAME[as]}`, `Say you have the ${NAME[as]}, true or not. It can be challenged.`));
      if (!blocks.length) out.not.push(item("block", "Block", onBlock ? "A block can’t be blocked." : "Only the player it is aimed at may block this, if it can be blocked at all."));
    }
    if (choice) {
      out.secretAct = choice.act;
      out.secret = `<p>Your characters: <b>${and((V.phase === "swap" ? me.choice : me.cards).map(c => NAME[c]))}</b>.</p><p><b>Try this: ${choice.name}.</b> ${choice.why}</p>`;
    }
    return out;
  }

  return { goal, turns, moves, now, CHARS };
})();
if (typeof module !== "undefined") module.exports = CoupGuide;
