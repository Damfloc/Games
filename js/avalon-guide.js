/* Avalon's texts and advice, for the page and its Help dialog (js/shared/guide.js). Pure: no screens. It works from one
   player's view alone (AvalonRules.view).
     AvalonGuide = { NAMES, ABOUT, goal, turns, moves, know(view, name), now(view, name) }   name(id): escaped already
   The phone lies on a table: say, best, also and not are the same whatever my character is. What depends on it is only
   in `secret` (held down to read), and the real move in `secretAct` (never shown; the tests play it). */
const AvalonGuide = (() => {
  const NAMES = { merlin: "Merlin", percival: "Percival", servant: "Loyal knight", assassin: "The Assassin", morgana: "Morgana", mordred: "Mordred", oberon: "Oberon", minion: "Traitor" };
  const ABOUT = {
    merlin: "Good. Knows who is evil, but must not be found out.",
    percival: "Good. Sees Merlin and Morgana, but not which is which.",
    servant: "Good. Knows nothing, and has to work it out.",
    assassin: "Evil. Names Merlin at the end, if good wins three quests.",
    morgana: "Evil. Looks like Merlin to Percival.",
    mordred: "Evil. Merlin can’t see them.",
    oberon: "Evil, but doesn’t know the others, and they don’t know Oberon.",
    minion: "Evil. Knows the other evil players."
  };
  const and = l => l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0] || "";
  const goal = [
    "<b>Good</b> wants three quests to succeed. <b>Evil</b> wants three to fail. Only the evil players know who is who.",
    "One good player, Merlin, knows who is evil. If good wins three quests, the Assassin names Merlin. Get that right and evil wins after all."
  ];
  const turns = [
    "<b>Pick a team.</b> The leader, with the crown, picks as many players as the quest needs. Talk about it as much as you like.",
    "<b>Vote.</b> Everybody says yes or no, and then all votes are shown. A tie is a no.",
    "<b>Rejected?</b> The next player leads. Five rejected teams in a row and evil wins.",
    "<b>The quest.</b> Everybody on the team secretly plays Success or Fail. Good players can only play Success.",
    "<b>One Fail</b> and the quest fails. With 7 or more players, the fourth quest needs two."
  ];
  const moves = [
    { group: "Moves", key: "pick", name: "Pick a team", text: "The leader taps shields. Tap again to take somebody off." },
    { group: "Moves", key: "vote", name: "Yes or no", text: "More than half have to say yes, or the team doesn’t go." },
    { group: "Moves", key: "card", name: "Success or Fail", text: "Nobody sees who played what, only how many Fails there were." },
    { group: "Moves", key: "kill", name: "Name Merlin", text: "The Assassin’s one guess, after three quests succeeded." }
  ].concat(Object.keys(NAMES).map(k => ({ group: "Characters", key: k, name: NAMES[k], text: ABOUT[k] })));

  // What my character knows, in words
  function know(V, name) {
    const me = V.me, l = and(me.sees.map(s => name(s.id)));
    if (me.role === "merlin") return `Evil: ${l || "nobody you can see"}.${V.roles.mordred ? " Mordred is hidden from you." : ""} Don’t let evil notice what you know.`;
    if (me.role === "percival") return me.sees.length > 1 ? `Merlin is ${me.sees.map(s => name(s.id)).join(" or ")}. The other one is Morgana, who is evil. Protect Merlin.` : `Merlin is ${l}. Protect them.`;
    if (me.role === "servant") return "You know nothing about the others. Watch the teams and votes, and find out who is evil.";
    if (me.role === "oberon") return "You don’t know the other evil players, and they don’t know you. Make quests fail.";
    return `${l ? `With you: ${l}.` : "You can’t see any other evil player."}${V.roles.oberon ? " Oberon is hidden from you." : ""} Make quests fail and don’t get caught.${me.role === "assassin" ? " Watch for Merlin." : ""}`;
  }

  // How suspicious somebody looks: their share of the Fails on the quests they went on
  function doubts(V) {
    const d = {};
    V.players.forEach(p => { d[p.id] = 0; });
    V.quests.forEach(q => { if (q.ok !== null) q.team.forEach(id => { d[id] += q.fails / q.team.length - (q.fails ? 0 : .1); }); });
    if (!V.me) return d;
    V.me.sees.forEach(s => { if (s.as === "evil" && !V.me.evil) d[s.id] += 10; });
    d[V.me.id] = -1;
    return d;
  }
  const act = (V, a) => Object.assign(a, { step: V.step });

  function now(V, name) {
    if (V.over) return null;
    const me = V.me, mine = !!me && V.wait.who.includes(me.id), lead = V.leader === (me && me.id) ? "you" : name(V.leader);
    const out = { say: "", mine, best: null, also: [], not: [] };
    const size = V.size, d = doubts(V), here = V.players.filter(p => !p.left).map(p => p.id);
    const wait = V.wait.who.length ? ` Waiting for ${V.wait.who.length === 1 ? (mine ? "you" : name(V.wait.who[0])) : V.wait.who.length + " players"}.` : "";
    if (V.phase === "roles") {
      out.say = "Everybody looks at their own character." + wait;
      if (mine) { out.best = { key: "ready", name: "I know who I am", why: "Hold the box to read it first. You can look again at any time.", act: act(V, { t: "ready" }) }; out.secret = know(V, name); }
    } else if (V.phase === "team") {
      out.say = `Quest ${V.at + 1} needs ${size} players. ${lead === "you" ? "You are" : lead + " is"} the leader and picks them.`;
      if (mine) {
        out.best = { key: "pick", name: `Pick ${size} players`, why: "Ask around first. You may pick yourself." };
        const order = here.filter(id => id !== me.id).sort((a, b) => d[a] - d[b]);
        const mates = me.sees.filter(s => s.as === "evil").map(s => s.id);
        const team = [me.id].concat(me.evil ? order.filter(id => !mates.includes(id)).concat(order.filter(id => mates.includes(id))) : order).slice(0, size);
        const wrong = V.team.find(id => !team.includes(id)), miss = team.find(id => !V.team.includes(id));
        out.secretAct = act(V, wrong ? { t: "pick", id: wrong, on: false } : miss ? { t: "pick", id: miss, on: true } : { t: "propose" });
        const others = and(team.filter(id => id !== me.id).map(name));
        out.secret = me.evil ? `Take yourself and ${others}. One evil player is enough to make it fail, and it looks harmless.` : `Take yourself and ${others}. From what you know, they look the safest right now.`;
      }
    } else if (V.phase === "vote") {
      out.say = `Everybody votes on ${lead === "you" ? "your" : lead + "’s"} team.` + wait;
      if (V.rejected === 4) out.say += " If it is rejected, evil wins.";
      if (mine) {
        out.best = { key: "vote", name: "Vote yes or no", why: "Everyone sees the votes afterwards. A vote can give you away." };
        const mates = me.sees.filter(s => s.as === "evil").map(s => s.id).concat(me.id);
        const yes = me.evil ? V.rejected < 4 && V.team.some(id => mates.includes(id)) : V.rejected === 4 || !V.team.some(id => d[id] >= .3);
        out.secretAct = act(V, { t: "vote", yes });
        out.secret = me.evil ? (yes ? "Yes. There is an evil player on this team, so the quest can fail." : "No. You know of nobody evil on this team, or a rejected team helps you more.")
          : V.rejected === 4 ? "Yes, whoever is on it. One more rejected team and evil has won the game." : yes ? "Yes. Nothing you know speaks against anybody on this team so far." : "No. Somebody on this team looks evil, from what you know so far.";
      }
    } else if (V.phase === "quest") {
      out.say = `The team plays its cards in secret.` + wait;
      if (mine) {
        const q = V.quests[V.at];
        out.best = { key: "card", name: "Play a card", why: "Nobody sees which one is yours, only how many Fails there are." };
        const fail = me.evil && !(V.at === 0 && V.team.length === 2) && q.need === 1;
        out.secretAct = act(V, { t: "card", ok: !fail });
        out.secret = !me.evil ? "Success. It’s the only card a good player can play here." : fail ? "Fail. One of them is enough, and nobody can tell it was you." : q.need > 1 ? "Success. This one takes two Fails, so yours alone does nothing." : "Success. With only two on the team, a Fail points at you.";
      }
    } else if (V.phase === "assassin") {
      out.say = `Three quests succeeded. The Assassin, ${mine ? "you" : name(V.wait.who[0])}, may name Merlin.`;
      if (mine) out.best = { key: "kill", name: "Name Merlin", why: "Who kept saying no to teams with evil players on them? That may be Merlin." };
    } else out.say = V.phase === "voted" ? "The votes are open. Remember who said what." : "The quest is over. Remember who was on it.";
    return out;
  }
  return { NAMES, ABOUT, goal, turns, moves, know, now };
})();
if (typeof module !== "undefined") module.exports = AvalonGuide;
