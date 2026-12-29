/* Avalon rules (5 to 10). No screens, network or clock. All luck comes from rnd().
   Good wants three quests to succeed, evil wants three to fail. The leader picks a team, everybody votes on it, the team
   goes and each member secretly plays Success or Fail. Five rejected teams in a row: evil wins. After three
   successes the Assassin names Merlin: right, and evil wins after all.
   opts: percival (with Morgana), mordred, oberon (true/false), talk: "short" | "long" | "none"
   G: step, phase: roles | team | vote | voted | quest | quested | assassin | over
      players: [{ id, role, left }]  in seat order    leader: id
      quests: [{ size, need (fails needed), ok: true | false | null, fails, team }]   at: 0..4   rejected: 0..4
      team: [ids]   votes: { id: true | false }   cards: { id: true = success | false }   ready: [ids]   killed: id | null
      why: quests | rejected | merlin | missed | left    side: good | evil | null    wait, log, n, over, winners
*/
const AvalonRules = (() => {
  const EVIL = { 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4 };
  const SIZES = { 5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4], 8: [3, 4, 4, 5, 5], 9: [3, 4, 4, 5, 5], 10: [3, 4, 4, 5, 5] };
  const BAD = ["assassin", "morgana", "mordred", "oberon", "minion"];
  const isEvil = p => BAD.includes(p.role);
  const TALK = { short: 120000, long: 240000, none: 600000 };

  const find = (G, id) => G.players.find(p => p.id === id);
  const here = G => G.players.filter(p => !p.left);
  const idsOf = list => list.map(p => p.id);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function shuffle(list, rnd) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rnd() * (i + 1)));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function log(G, k, more) {
    G.log.push(Object.assign({ n: ++G.n, k }, more));
    if (G.log.length > 12) G.log.shift();
  }
  function go(G, phase, who, ms) {
    G.step++;
    G.phase = phase;
    G.wait = { who, ms, kind: phase };
  }

  function rolesFor(n, o) {
    const evil = EVIL[n], bad = ["assassin"], good = ["merlin"];
    if (o.percival) { good.push("percival"); bad.push("morgana"); }
    if (o.mordred && bad.length < evil) bad.push("mordred");
    if (o.oberon && bad.length < evil) bad.push("oberon");
    while (bad.length < evil) bad.push("minion");
    while (good.length < n - evil) good.push("servant");
    return good.concat(bad);
  }

  const size = G => Math.min(G.quests[G.at].size, here(G).length);
  function nextLeader(G) {
    const s = G.players, i = s.findIndex(p => p.id === G.leader);
    for (let k = 1; k <= s.length; k++) if (!s[(i + k) % s.length].left) { G.leader = s[(i + k) % s.length].id; return; }
  }
  function toTeam(G) {
    G.team = [];
    G.votes = {};
    G.cards = {};
    if (find(G, G.leader).left) nextLeader(G);
    log(G, "leader", { a: G.leader, v: G.at + 1 });
    go(G, "team", [G.leader], TALK[G.talk]);
    if (G.talk === "none") G.wait.quiet = true;
  }
  function closeVote(G) {
    const yes = here(G).filter(p => G.votes[p.id] !== false).length, all = here(G).length;
    here(G).forEach(p => { if (!has(G.votes, p.id)) G.votes[p.id] = true; });   // no answer counts as yes
    G.passed = yes * 2 > all;
    log(G, G.passed ? "yes" : "no", { v: yes });
    go(G, "voted", [], 9000);
  }
  function closeQuest(G) {
    const q = G.quests[G.at];
    q.team = G.team.slice();
    q.fails = Object.values(G.cards).filter(c => c === false).length;
    q.ok = q.fails < q.need;
    G.cards = {};
    log(G, q.ok ? "success" : "fail", { v: q.fails });
    go(G, "quested", [], 12000);
  }
  function finish(G, side, why) {
    G.over = true;
    G.side = side;
    G.why = why;
    G.winners = side ? idsOf(here(G).filter(p => isEvil(p) === (side === "evil"))) : [];
    log(G, "win", { v: side || "" });
    go(G, "over", [], 0);
  }
  const killer = G => here(G).find(p => p.role === "assassin") || here(G).find(p => isEvil(p));

  function move(G) {   // on from a phase that only shows something
    if (G.phase === "voted") {
      if (G.passed) {
        G.rejected = 0;
        G.team = G.team.filter(id => !find(G, id).left);
        if (G.team.length) return go(G, "quest", G.team.slice(), 60000);
      } else if (++G.rejected >= 5) return finish(G, "evil", "rejected");
      nextLeader(G);
      return toTeam(G);
    }
    const won = G.quests.filter(q => q.ok === true).length, lost = G.quests.filter(q => q.ok === false).length;
    if (lost >= 3) return finish(G, "evil", "quests");
    if (won >= 3) {
      const k = killer(G);
      if (!k || !here(G).some(p => p.role === "merlin")) return finish(G, "good", "quests");
      log(G, "hunt", { a: k.id });
      go(G, "assassin", [k.id], G.talk === "short" ? 120000 : 240000);
      return;
    }
    G.at++;
    nextLeader(G);
    toTeam(G);
  }

  function start(ids, opts, rnd, last) {
    const n = Math.min(10, Math.max(5, ids.length)), o = opts || {};
    const roles = shuffle(rolesFor(n, { percival: o.percival !== false, mordred: !!o.mordred, oberon: !!o.oberon }), rnd);
    const was = last && last.players ? last.leader : null, w = ids.indexOf(was);
    const G = {
      step: 0, phase: "roles", players: ids.map((id, i) => ({ id, role: roles[i], left: false })),
      leader: ids[w >= 0 ? (w + 1) % ids.length : Math.min(ids.length - 1, Math.floor(rnd() * ids.length))],
      quests: SIZES[n].map((s, i) => ({ size: s, need: i === 3 && n >= 7 ? 2 : 1, ok: null, fails: 0, team: [] })),
      at: 0, rejected: 0, team: [], votes: {}, cards: {}, passed: false, ready: [], killed: null, why: null, side: null,
      talk: has(TALK, o.talk) ? o.talk : "long",
      wait: null, log: [], n: 0, over: false, winners: []
    };
    log(G, "deal");
    go(G, "roles", ids.slice(), 90000);
    return G;
  }

  function act(G, id, a) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.left) return "You are not in this game.";
    const done = () => { G.wait.who = G.wait.who.filter(x => x !== id); return !G.wait.who.length; };

    if (a.t === "ready") {
      if (G.phase !== "roles") return "The game has started already.";
      if (!G.ready.includes(id)) G.ready.push(id);
      if (done()) toTeam(G);
      return "";
    }
    if (a.t === "pick") {
      if (G.phase !== "team") return "There is no team to pick now.";
      if (id !== G.leader) return "Only the leader picks the team.";
      const q = find(G, a.id);
      if (!q || q.left || typeof a.on !== "boolean") return "Pick somebody who is playing.";
      const on = G.team.includes(a.id);
      if (on === a.on) return "";
      if (on) G.team = G.team.filter(x => x !== a.id);
      else if (G.team.length >= size(G)) return "The team is full. Take somebody off first.";
      else G.team.push(a.id);
      return "";
    }
    if (a.t === "propose") {
      if (G.phase !== "team") return "There is no team to pick now.";
      if (id !== G.leader) return "Only the leader picks the team.";
      if (G.team.length !== size(G)) return "This quest needs " + size(G) + " players.";
      propose(G);
      return "";
    }
    if (a.t === "vote") {
      if (G.phase !== "vote") return "There is nothing to vote on now.";
      if (typeof a.yes !== "boolean") return "Vote yes or no.";
      if (has(G.votes, id)) return G.votes[id] === a.yes ? "" : "You have already voted.";
      G.votes[id] = a.yes;
      if (done()) closeVote(G);
      return "";
    }
    if (a.t === "card") {
      if (G.phase !== "quest") return "There is no quest now.";
      if (!G.team.includes(id)) return "You are not on this quest.";
      if (typeof a.ok !== "boolean") return "Play Success or Fail.";
      if (has(G.cards, id)) return G.cards[id] === a.ok ? "" : "You have already played.";
      if (!a.ok && !isEvil(p)) return "You have to play the other card.";
      G.cards[id] = a.ok;
      if (done()) closeQuest(G);
      return "";
    }
    if (a.t === "kill") {
      if (G.phase !== "assassin") return "It is not time for that.";
      if (!G.wait.who.includes(id)) return "The Assassin decides.";
      const q = find(G, a.id);
      if (!q || q.left || isEvil(q)) return "Pick one of the others.";
      G.killed = q.id;
      finish(G, q.role === "merlin" ? "evil" : "good", q.role === "merlin" ? "merlin" : "missed");
      return "";
    }
    if (a.t === "next") {
      if (G.phase !== "voted" && G.phase !== "quested") return "There is nothing to skip now.";
      move(G);
      return "";
    }
    return "That is not a move.";
  }
  function propose(G) {
    log(G, "team", { a: G.leader });
    G.votes = {};
    go(G, "vote", idsOf(here(G)), 60000);
  }

  function timeout(G, rnd) {
    if (G.over) return;
    if (G.phase === "roles") return toTeam(G);
    if (G.phase === "team") {
      // the leader took too long: the team is filled up by luck
      log(G, "time");
      const rest = shuffle(idsOf(here(G)).filter(id => !G.team.includes(id)), rnd);
      while (G.team.length < size(G)) G.team.push(rest.pop());
      return propose(G);
    }
    if (G.phase === "vote") { log(G, "time"); return closeVote(G); }
    if (G.phase === "quest") {
      log(G, "time");
      G.team.forEach(id => { if (!has(G.cards, id)) G.cards[id] = true; });
      return closeQuest(G);
    }
    if (G.phase === "assassin") return finish(G, "good", "missed");
    move(G);
  }

  function leave(G, id) {
    const p = find(G, id);
    if (G.over || !p || p.left) return;
    p.left = true;
    log(G, "left", { a: id });
    const bad = here(G).filter(isEvil).length;
    if (here(G).length < 4) return finish(G, null, "left");
    if (!bad) return finish(G, "good", "left");
    if (here(G).length - bad < 2) return finish(G, "evil", "left");
    delete G.votes[id];
    if (G.phase === "team") {
      G.team = G.team.filter(x => x !== id);
      if (id === G.leader) { nextLeader(G); toTeam(G); }
      else G.team = G.team.slice(0, size(G));
      return;
    }
    if (G.phase === "assassin") {
      if (!here(G).some(q => q.role === "merlin")) return finish(G, "good", "missed");
      if (G.wait.who.includes(id)) go(G, "assassin", [killer(G).id], 120000);
      return;
    }
    if (G.phase === "quest") {
      if (G.team.includes(id) && !has(G.cards, id)) G.cards[id] = true;
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) closeQuest(G);
      return;
    }
    if (!G.wait.who.includes(id)) return;
    G.wait.who = G.wait.who.filter(x => x !== id);
    if (G.wait.who.length) return;
    if (G.phase === "roles") toTeam(G); else if (G.phase === "vote") closeVote(G);
  }

  // What this player knows about the others from the start
  function sees(G, p) {
    if (p.role === "merlin") return G.players.filter(q => isEvil(q) && q.role !== "mordred").map(q => ({ id: q.id, as: "evil" }));
    if (p.role === "percival") return G.players.filter(q => q.role === "merlin" || q.role === "morgana").map(q => ({ id: q.id, as: "merlin" }));
    if (isEvil(p) && p.role !== "oberon") return G.players.filter(q => q !== p && isEvil(q) && q.role !== "oberon").map(q => ({ id: q.id, as: "evil" }));
    return [];
  }

  function view(G, id) {
    const p = find(G, id), open = G.over, hunt = G.phase === "assassin";
    const count = {};
    ["merlin", "percival", "servant"].concat(BAD).forEach(r => { count[r] = 0; });   // a fixed order: seat order would tell
    G.players.forEach(q => { count[q.role]++; });
    const votesOpen = G.phase === "voted" || G.phase === "quest" || G.phase === "quested";
    return {
      step: G.step, phase: G.phase, leader: G.leader, at: G.at, rejected: G.rejected, talk: G.talk,
      players: G.players.map(q => ({
        id: q.id, left: q.left,
        role: open ? q.role : null,
        evil: open || hunt ? isEvil(q) : null,         // once the quests are won, evil talks openly
        done: G.phase === "vote" ? has(G.votes, q.id) : G.phase === "quest" ? has(G.cards, q.id) : G.phase === "roles" ? G.ready.includes(q.id) : false,
        vote: votesOpen && has(G.votes, q.id) ? G.votes[q.id] : null
      })),
      roles: count,                                    // which characters are in the game is no secret
      quests: G.quests.map(q => ({ size: q.size, need: q.need, ok: q.ok, fails: q.fails, team: q.team.slice() })),
      size: size(G), team: G.team.slice(), passed: votesOpen ? G.passed : null,
      killed: G.killed, why: G.why, side: G.side,
      wait: Object.assign({}, G.wait, { who: G.wait.who.slice() }),
      log: JSON.parse(JSON.stringify(G.log)), over: G.over, winners: G.winners.slice(),
      me: p && !p.left ? {
        id, role: p.role, evil: isEvil(p), sees: sees(G, p),
        vote: has(G.votes, id) ? G.votes[id] : null, card: has(G.cards, id) ? G.cards[id] : null
      } : null
    };
  }

  return { start, act, view, timeout, leave };
})();
if (typeof module !== "undefined") module.exports = AvalonRules;
