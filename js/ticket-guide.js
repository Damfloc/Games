/* Ticket to Ride's texts and advice for the Help dialog (js/shared/guide.js). Pure: no screens. It works from one
   player's view alone (TicketRules.view) and the map, so it can't know more than that player does.
     TicketGuide = { goal, turns, moves, now(view, name) }     name(id): how to write a player, already escaped
   Every move in now() and in moves carries a key, for the page's pictures and the tests; it is never shown.

   The page keeps my tickets closed, so what is open never names one: that is only in `secret` (held down to read).
   Choosing tickets is the exception, as the page shows the offered ones then. */
const TicketGuide = (() => {
  const MAP = typeof TICKET_MAP !== "undefined" ? TICKET_MAP : require("./ticket-map.js");
  const COLORS = ["red", "blue", "green", "yellow", "black", "white", "orange", "pink"];
  const POINTS = [0, 1, 2, 4, 7, 10, 15];
  const CITY = {}, TICKET = {}, ROUTE = {}, TWIN = {};
  for (const c of MAP.cities) CITY[c.id] = c.name;
  for (const t of MAP.tickets) TICKET[t.id] = t;
  for (const r of MAP.routes) {
    ROUTE[r.id] = r;
    TWIN[r.id] = MAP.routes.find(q => q !== r && ((q.a === r.a && q.b === r.b) || (q.a === r.b && q.b === r.a)));
  }

  /* ---------- the texts ---------- */
  const goal = [
    "Score the most points. Routes you claim score at once, and the longest unbroken line of trains gets <b>10 points</b> more.",
    "Each secret ticket names two cities. Join them with your own trains and its points are yours; fail and they are taken away.",
    "When somebody has 2 trains or fewer, everyone has one last turn, that player too."
  ];
  const turns = [
    "<b>At the start</b> you keep at least two of your three tickets.",
    "On your turn you do <b>one</b> thing.",
    "<b>Take cards:</b> two, from the five open ones or unseen from the pile. An open locomotive counts as both.",
    "<b>Or claim one route:</b> one card for each space, all in the route’s color.",
    "<b>Or draw new tickets:</b> three come, keep at least one.",
    "Then the next player goes."
  ];
  const moves = [
    { key: "open", name: "Take an open card", text: "One of the five face-up cards. A new one takes its place. You take two cards in all." },
    { key: "blind", name: "Take from the pile", text: "A card nobody sees. It counts as one card, also when it turns out to be a locomotive." },
    { key: "loco", name: "Open locomotive", text: "Stands for any color. Taking it from the open cards is your whole turn, and you can’t take it as your second card." },
    { key: "claim", name: "Claim a route", text: "Pay one card for each space in the route’s color; a grey route takes any one color. Locomotives fill gaps. 1 to 6 spaces give 1, 2, 4, 7, 10 or 15 points." },
    { key: "double", name: "Two routes side by side", text: "Nobody may have both. With 2 or 3 players only one of the two can be used." },
    { key: "tickets", name: "New tickets", text: "Draw three and keep at least one. A kept ticket you don’t join costs you its points." },
    { key: "keep", name: "Keep tickets", text: "At the start keep at least two, later at least one. The others go under the pile." },
    { key: "longest", name: "Longest line", text: "10 points at the end for the longest path of your trains, using no train twice." }
  ];

  /* ---------- words ---------- */
  const sum = h => COLORS.reduce((s, k) => s + (h[k] || 0), h.loco || 0);
  const and = list => list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0] || "";
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const top = (list, score) => list.reduce((b, x) => (b === null || score(x) > score(b) ? x : b), null);
  const ends = x => `${CITY[x.a]} to ${CITY[x.b]}`;
  const tName = id => `your ticket ${ends(TICKET[id])}`;
  const cardName = c => c === "loco" ? "locomotive" : `${c} card`;
  const payWords = (r, color, wild) => and([color !== "loco" && r.n > wild ? `${r.n - wild} ${color}` : "", wild ? plural(wild, "locomotive") : ""].filter(x => x));

  /* ---------- the ways my tickets could go ---------- */
  // the cheapest way from one city to another that is still open: the routes not yet mine, or null
  function way(V, me, trains, a, b, planned) {
    const cost = r => {
      if (V.owner[r.id] === me.id || planned.has(r.id)) return .01;
      const t = TWIN[r.id];
      if (V.owner[r.id] !== undefined || V.closed.includes(r.id) || (t && V.owner[t.id] === me.id) || r.n > trains) return Infinity;
      const have = r.color === "grey" ? Math.max(...COLORS.map(c => me.hand[c])) : me.hand[r.color];
      return r.n + 2.2 - Math.min(r.n, have) * .15 - POINTS[r.n] * .2;     // long routes pay better
    };
    const dist = { [a]: 0 }, by = {}, done = new Set();
    for (;;) {
      let x = null;
      for (const c in dist) if (!done.has(c) && (x === null || dist[c] < dist[x])) x = c;
      if (x === null) return null;
      if (x === b) break;
      done.add(x);
      for (const r of MAP.routes) {
        if (r.a !== x && r.b !== x) continue;
        const y = r.a === x ? r.b : r.a, d = dist[x] + cost(r);
        if (d < (y in dist ? dist[y] : Infinity)) { dist[y] = d; by[y] = [r, x]; }
      }
    }
    const out = [];
    for (let c = b; c !== a; c = by[c][1]) if (V.owner[by[c][0].id] !== me.id) out.push(by[c][0]);
    return out;
  }
  // the routes to build for these tickets: { need: Map route id -> ticket id, spaces, got: tickets, lost: tickets }
  function plan(V, me, trains, ids) {
    const need = new Map(), got = [], lost = [], planned = new Set();
    let spaces = 0;
    for (const id of ids.slice().sort((x, y) => TICKET[y].pts - TICKET[x].pts || x - y)) {
      const t = TICKET[id], list = way(V, me, trains, t.a, t.b, planned);
      const more = list ? list.filter(r => !planned.has(r.id)).reduce((s, r) => s + r.n, 0) : Infinity;
      if (spaces + more > trains) { lost.push(id); continue; }
      spaces += more;
      got.push(id);
      for (const r of list) { planned.add(r.id); if (!need.has(r.id)) need.set(r.id, id); }
    }
    return { need, spaces, got, lost };
  }

  function facts(V) {
    const me = V.me, self = V.players.find(p => p.id === me.id);
    const trains = self.trains;
    const open = me.tickets.filter(t => !t.done).map(t => t.id);
    const p = plan(V, me, trains, open);
    // the other half of a needed double route does as well
    for (const [r, t] of Array.from(p.need)) {
      const q = TWIN[r];
      if (q && V.owner[q.id] === undefined && !V.closed.includes(q.id) && V.owner[r] === undefined && !p.need.has(q.id)) p.need.set(q.id, t);
    }
    // what each needed route still lacks, the closest to being paid first
    const short = [];
    for (const [id, ticket] of p.need) {
      const r = ROUTE[id];
      const color = r.color !== "grey" ? r.color : top(COLORS, c => me.hand[c]);
      const lack = Math.max(0, r.n - me.hand[color] - me.hand.loco);
      short.push({ r, ticket, color, lack });
    }
    short.sort((a, b) => a.lack - b.lack || b.r.n - a.r.n || a.r.id - b.r.id);
    return { V, me, trains, open, need: p.need, spaces: p.spaces, lost: p.lost, short };
  }

  /* ---------- the moves ---------- */
  const step = (V, a) => Object.assign(a, { step: V.step });
  // the cheapest way to pay, the color I hold most of
  const payFor = (f, r) => f.me.can.claim[r].slice().sort((x, y) => x[1] - y[1] || f.me.hand[y[0]] - f.me.hand[x[0]])[0];
  function claimMove(f, id, why, ticket) {
    const r = ROUTE[id], [color, wild] = payFor(f, id);
    return {
      ticket,
      key: "claim", name: `Claim ${ends(r)}`,
      why: `Pay ${payWords(r, color, wild)} for ${plural(POINTS[r.n], "point")}. ${why}`,
      how: `Tap ${CITY[r.a]} on the map, then “Claim” on the line to ${CITY[r.b]}${f.me.can.claim[id].length > 1 ? `, and pick ${payWords(r, color, wild)}` : ""}.`,
      act: step(f.V, { t: "claim", r: id, color, wild })
    };
  }
  function neededClaim(f) {
    const list = Array.from(f.need.keys()).filter(r => f.me.can.claim[r]);
    if (!list.length) return null;
    // a route with no second line can be blocked for good: take it first
    const r = top(list, id => (TWIN[id] ? 0 : 3) + ROUTE[id].n - payFor(f, id)[1] * .5);
    return claimMove(f, r, `It is on the way of one of your tickets${TWIN[r] ? "" : ", and there is no second line here"}.`, f.need.get(r));
  }
  function spareClaim(f) {
    const all = Object.keys(f.me.can.claim).map(Number);
    if (!all.length) return null;
    const cards = sum(f.me.hand);
    const late = f.V.last || f.trains <= 10 || f.V.players.some(p => !p.gone && p.id !== f.me.id && p.trains <= 5);
    if (f.short.length && !late && cards < 20) return null;
    const best = top(all, id => POINTS[ROUTE[id].n] * 10 - payFor(f, id)[1] - (f.need.has(id) ? 0 : 1));
    if (f.short.length && !late && ROUTE[best].n < 3 && cards < 28) return null;
    return claimMove(f, best, late ? "The game is nearly over, so take the points now."
      : f.short.length ? `You hold ${cards} cards, enough to spend some on points.`
      : "No ticket is waiting for a route, so these are free points.");
  }
  function ticketsMove(f) {
    if (!f.me.can.tickets || f.V.last || f.short.length || f.trains < 12) return null;
    if (f.V.players.some(p => !p.gone && p.trains <= 8)) return null;
    return {
      key: "tickets", name: "Draw new tickets",
      why: `${f.open.length ? "Your open tickets can’t be joined any more" : "All your tickets are done"}, and you still have ${f.trains} trains. New ones are more points to win.`,
      how: "Tap “New tickets”.",
      act: step(f.V, { t: "tickets" })
    };
  }
  const takeOpen = (f, i, why, ticket) => ({
    ticket, key: "open", name: `Take the open ${cardName(f.V.open[i])}`, why,
    how: `Tap the ${cardName(f.V.open[i])} below the map.`,
    act: step(f.V, { t: "open", i, card: f.V.open[i] })
  });
  const takeBlind = (f, why, ticket) => ({
    ticket, key: "blind", name: "Take a card from the pile", why, how: "Tap “pile”.",
    act: step(f.V, { t: "blind" })
  });
  function cardMove(f) {
    const { V, me } = f, can = me.can;
    const fit = n => n === 0 ? "none that fit yet" : n === 1 ? "1 that fits" : `${n} that fit`;
    const forRoute = s => `${ends(s.r)} takes ${s.r.n} ${s.r.color === "grey" ? "of one color" : s.r.color} and you have ${fit(Math.min(s.r.n, me.hand[s.color] + me.hand.loco))}.`;
    // long routes are worth the most, so their cards come first
    for (const s of f.short.slice().sort((a, b) => b.r.n - a.r.n)) {
      if (!s.lack) continue;
      const colors = s.r.color === "grey" ? COLORS.filter(c => me.hand[c] === me.hand[s.color]) : [s.color];
      const i = can.open.find(k => colors.includes(V.open[k]));
      if (i !== undefined) return takeOpen(f, i, `${forRoute(s)} It is on the way of one of your tickets.`, s.ticket);
    }
    const near = f.short.find(s => s.lack);
    const loco = can.open.find(k => V.open[k] === "loco");
    if (loco !== undefined && V.phase === "turn" && near && near.lack <= 3)
      return takeOpen(f, loco, `${ends(near.r)} lacks only ${plural(near.lack, "card")}, and a locomotive fits any color. It uses your whole turn.`);
    if (can.blind) return takeBlind(f, near ? `No open card helps with ${ends(near.r)}, on the way of one of your tickets.`
      : "No open card is needed right now, so try your luck with a hidden one.", near && near.ticket);
    if (!can.open.length) return null;
    const i = top(can.open, k => V.open[k] === "loco" ? 100 : me.hand[V.open[k]]);
    return takeOpen(f, i, "The pile is empty, so take what goes best with your cards.");
  }
  function turnMove(f) {
    if (f.V.phase === "second") return cardMove(f);
    return neededClaim(f) || spareClaim(f) || ticketsMove(f) || cardMove(f) ||
      (Object.keys(f.me.can.claim).length ? claimMove(f, +Object.keys(f.me.can.claim)[0], "There are no cards left to take.") : {
        key: "tickets", name: "Draw new tickets", why: "There are no cards to take and no route you can pay.", how: "Tap “New tickets”.",
        act: step(f.V, { t: "tickets" })
      });
  }

  /* ---------- choosing tickets ---------- */
  function keepMove(f) {
    const { V, me, trains } = f, offer = me.offer, have = plan(V, me, trains, f.open);
    let best = null;
    for (let mask = 1; mask < 1 << offer.length; mask++) {
      const list = offer.filter((t, i) => mask & 1 << i);
      if (list.length < me.min) continue;
      const joined = list.filter(t => isDone(V, me, t));
      const p = plan(V, me, trains, f.open.concat(list.filter(t => !joined.includes(t))));
      const extra = p.spaces - have.spaces;
      let score = 0;
      for (const t of list) {
        const pts = TICKET[t].pts;
        score += joined.includes(t) ? pts : p.lost.includes(t) ? -pts : pts * .7;
      }
      score -= extra * (V.phase === "pick" ? .35 : .55) + (p.spaces > 36 ? (p.spaces - 36) * 2 : 0);
      if (!best || score > best.score) best = { list, score, extra, joined };
    }
    const names = and(best.list.map(t => ends(TICKET[t])));
    const why = best.joined.length === best.list.length ? "Your trains already join these cities, so the points are sure."
      : best.list.length === 1 ? `It needs about ${plural(best.extra, "more train")} of your ${trains}, the least risk for its points.`
      : `Together they need about ${plural(best.extra, "train")} of your ${trains}. Ways that share routes save cards.`;
    return {
      key: "keep", name: `Keep ${names}`, why,
      how: `Tap ${best.list.length === 1 ? "that ticket" : "those tickets"}, then “Keep ${plural(best.list.length, "ticket")}”.`,
      act: step(V, { t: "keep", list: best.list })
    };
  }
  function isDone(V, me, id) {
    const up = {};
    const root = c => { while (up[c] !== undefined) c = up[c]; return c; };
    for (const r of MAP.routes) {
      if (V.owner[r.id] !== me.id) continue;
      const a = root(r.a), b = root(r.b);
      if (a !== b) up[a] = b;
    }
    return root(TICKET[id].a) === root(TICKET[id].b);
  }

  /* ---------- the other moves ---------- */
  function others(f) {
    const { V, me } = f, can = me.can, also = [], not = [], second = V.phase === "second";
    const acting = V.wait.who.includes(me.id) && (second || V.phase === "turn");
    if (!acting) return { also, not };
    const claims = Object.keys(can.claim).length;
    if (claims) also.push({ key: "claim", name: "Claim a route", text: `You can pay for ${plural(claims, "route")}. Tap a city to see them.` });
    else not.push({ key: "claim", name: "Claim a route", text: second ? "Take your second card first." : noClaim(f) });
    const plain = can.open.filter(k => V.open[k] !== "loco"), loco = can.open.find(k => V.open[k] === "loco");
    if (plain.length) also.push({ key: "open", name: "Take an open card", text: `Open now: ${and([...new Set(plain.map(k => V.open[k]))])}.` });
    else not.push({ key: "open", name: "Take an open card", text: "There is no open color card to take." });
    if (loco !== undefined) also.push({ key: "loco", name: "Take the open locomotive", text: "Fits any color, but it is your whole turn." });
    else not.push({ key: "loco", name: "Take the open locomotive", text: second && V.open.includes("loco") ? "Not as your second card." : "None is lying open." });
    if (can.blind) also.push({ key: "blind", name: "Take from the pile", text: "A hidden card." });
    else not.push({ key: "blind", name: "Take from the pile", text: "The pile is empty." });
    if (can.tickets) also.push({ key: "tickets", name: "New tickets", text: "Draw three and keep at least one. One you miss costs points." });
    else not.push({ key: "tickets", name: "New tickets", text: second ? "Take your second card first." : "No tickets are left." });
    return { also, not };
  }
  function noClaim(f) {
    const { me } = f, color = top(COLORS, c => me.hand[c]);
    if (f.trains < 6 && !MAP.routes.some(r => r.n <= f.trains && f.V.owner[r.id] === undefined)) return `No open route fits your ${plural(f.trains, "train")}.`;
    if (!sum(me.hand)) return "You have no cards.";
    return `Your cards don’t pay for any open route. Your best color is ${me.hand[color]} ${color}${me.hand.loco ? ` with ${plural(me.hand.loco, "locomotive")}` : ""}.`;
  }

  /* ---------- now ---------- */
  function now(V, name = id => id) {
    if (!V || V.over) return null;
    const who = and(V.wait.who.filter(id => !V.me || id !== V.me.id).map(name));
    const waiting = V.phase === "pick" ? `Waiting for ${who || "the others"} to choose tickets.`
      : V.phase === "keep" ? `${who} is choosing new tickets.`
      : V.phase === "second" ? `${who} is taking a second card.` : `It is ${who}’s turn.`;
    const none = { best: null, also: [], not: [] };
    if (!V.me) return Object.assign(none, { say: `You are watching. ${waiting}`, mine: false });
    const f = facts(V), me = V.me;
    if (!V.wait.who.includes(me.id)) {
      const s = f.short[0];
      const think = s ? (s.lack ? `Meanwhile: ${ends(s.r)} lacks ${plural(s.lack, "card")} for you.` : `Meanwhile: you can pay for ${ends(s.r)} on your turn.`)
        : "Meanwhile: your tickets need no more routes.";
      return Object.assign(none, { say: `${waiting} ${think}`, mine: false });
    }
    if (V.phase === "pick" || V.phase === "keep") {
      const also = me.offer.length > me.min ? [{ key: "other", name: "Keep other tickets", text: `Any ${me.min} or more of these will do.` }] : [];
      return { say: `Choose your tickets: keep at least ${me.min}.`, mine: true, best: keepMove(f), also, not: [] };
    }
    const best = turnMove(f), lists = others(f);
    // which ticket the suggestion is for: held down only
    const secret = best.ticket === undefined ? undefined : `<p>The suggestion is for ${tName(best.ticket)}.</p>`;
    delete best.ticket;
    return {
      ...(secret && { secret }),
      say: V.phase === "second" ? "Your turn: take your second card." : `Your turn: take cards, claim a route or draw tickets.${V.last ? " This is your last turn." : ""}`,
      mine: true, best,
      also: lists.also.filter(x => !best || x.key !== best.key),
      not: lists.not.filter(x => !best || x.key !== best.key)
    };
  }

  return { goal, turns, moves, now };
})();
if (typeof module !== "undefined") module.exports = TicketGuide;
