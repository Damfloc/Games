/* Quiplash rules (3 to 16; up to 8 write, the others vote). No screens, network or clock. All luck
   comes from rnd(). Prompt lists: QUIPLASH from js/quiplash-data.js: prompts and last (family),
   adult and adultLast (grown-ups). opts.set: "family" | "adult" | "both" (half and half).
   G (plain JSON):
   step, phase: write | vote | reveal | scores | finalVote | finalReveal | over     round: 1, 2, 3
   (the last round's writing is phase "write" with round 3)
   players: [{ id, score, writer, gained, gone }] in seat order
   prompts: this round's [{ text, by: [ids], ans: [texts, same order as by] }]; "" = nothing sent.
     Rounds 1 and 2: two writers each, their order shuffled. Round 3: one entry; when the vote
     starts by/ans are cut to the answers sent and shuffled.
   at: prompt being shown   votes: { voter id: 0|1, or [answer numbers] in round 3 }
   result: { points, quip } per answer, or null before the reveal     same, skipped (prompts skipped this round)
   pairs: round 1 opponents   pool: round 3 writers   set   used: { name of a list: [indices already asked] }
   wait: { who, ms, kind }   log: last 12 public events { n, k, a, ... }   n   relaxed   over, winners
*/
const QuiplashRules = (() => {
  const MAX_WRITERS = 8, MAX_TEXT = 80;
  const SETS = {        // the lists each set asks from: [rounds 1 and 2, last round]
    family: [["prompts"], ["last"]],
    adult: [["adult"], ["adultLast"]],
    both: [["prompts", "adult"], ["last", "adultLast"]]
  };

  const find = (G, id) => G.players.find(p => p.id === id);
  const here = G => G.players.filter(p => !p.gone);
  const pick = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));
  const round10 = x => Math.round(x / 10) * 10;
  const picks = n => (n <= 4 ? 1 : n <= 6 ? 2 : 3);
  const writeMs = G => (G.round === 3 ? (G.relaxed ? 100000 : 60000) : (G.relaxed ? 150000 : 90000));
  const voteMs = G => (G.relaxed ? 35000 : 20000);

  function shuffle(list, rnd) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = pick(i + 1, rnd);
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

  // n prompts for this round; with two lists they take turns, and luck says which begins
  function draw(G, n, rnd) {
    const lists = SETS[G.set][G.round === 3 ? 1 : 0], first = pick(lists.length, rnd);
    return lists.flatMap((kind, i) =>
      drawFrom(G, kind, Math.floor((n + (i - first + lists.length) % lists.length) / lists.length), rnd));
  }
  // n prompts of one list not asked before in this room; a list that runs out starts again
  function drawFrom(G, kind, n, rnd) {
    const list = QUIPLASH[kind];
    const fresh = skip => shuffle(list.map((t, i) => i).filter(i => !skip.includes(i)), rnd);
    let took = fresh(G.used[kind]).slice(0, n);
    if (took.length < n) {
      const more = fresh(took).slice(0, n - took.length);
      took = took.concat(more);
      G.used[kind] = more;
    } else G.used[kind].push(...took);
    return took.map(i => list[i]);
  }

  const key = (a, b) => JSON.stringify([a, b].sort());

  // Who meets whom: a ring of writers, each prompt to two of them.
  function ringPairs(G, ids, rnd) {
    const n = ids.length;
    const pairs = (ring, gap) => ring.map((id, i) => [id, ring[(i + gap) % n]]);
    if (G.round === 1) {
      G.ring = shuffle(ids.slice(), rnd);
      const out = pairs(G.ring, 1);
      G.pairs = out.map(p => key(p[0], p[1]));
      return out;
    }
    if (n < 4) return pairs(shuffle(ids.slice(), rnd), 1);   // three always meet the same two
    // two seats on (for four writers that is exactly the two they have not met); if somebody
    // has left since round 1, other rings are tried until nobody meets the same opponent
    let ring = G.ring.filter(x => ids.includes(x)).concat(ids.filter(x => !G.ring.includes(x)));
    let out = pairs(ring, 2);
    for (let t = 0; t < 1000 && out.some(p => G.pairs.includes(key(p[0], p[1]))); t++) {
      ring = shuffle(ring.slice(), rnd);
      out = pairs(ring, 2);
    }
    return out;
  }

  function startRound(G, round, rnd) {
    G.round = round;
    // writers who left are out; with fewer than three, voters step in
    let writers = here(G).filter(p => p.writer);
    for (const p of here(G)) {
      if (writers.length >= 3) break;
      if (!p.writer) {
        p.writer = true;
        writers.push(p);
      }
    }
    const ids = writers.map(p => p.id);
    if (round < 3) {
      const matches = shuffle(ringPairs(G, ids, rnd), rnd);
      const texts = draw(G, matches.length, rnd);
      G.prompts = matches.map((by, i) => ({ text: texts[i], by: shuffle(by, rnd), ans: ["", ""] }));
    } else {
      G.pool = ids.length;
      G.prompts = [{ text: draw(G, 1, rnd)[0], by: ids, ans: ids.map(() => "") }];
    }
    G.at = 0;
    G.skipped = 0;
    clear(G);
    log(G, "round", { v: round });
    go(G, "write", ids.slice(), writeMs(G));
  }

  function clear(G) {
    G.votes = {};
    G.result = null;
    G.same = false;
    for (const p of G.players) p.gained = 0;
  }

  const mineOf = (G, id) => G.prompts.filter(m => m.by.includes(id));
  const sentAll = (G, id) => mineOf(G, id).every(m => m.ans[m.by.indexOf(id)] !== "");

  function closeWrite(G, rnd) {
    if (G.round < 3) {
      G.at = -1;
      return nextPrompt(G);
    }
    const m = G.prompts[0];
    const sent = shuffle(m.by.map((id, i) => [id, m.ans[i]]).filter(x => x[1] !== ""), rnd);
    m.by = sent.map(x => x[0]);
    m.ans = sent.map(x => x[1]);
    log(G, "prompt", { v: 1 });
    const who = here(G).filter(p => need(G, p.id) > 0).map(p => p.id);
    if (!who.length) return revealFinal(G);
    go(G, "finalVote", who, voteMs(G));
  }

  // how many votes id gets in the last round
  const need = (G, id) => {
    const by = G.prompts[0].by;
    return Math.min(picks(by.length), by.filter(x => x !== id).length);
  };

  const plain = s => s.toLowerCase().replace(/[\s\p{P}]/gu, "") || s;

  function nextPrompt(G) {
    clear(G);
    while (++G.at < G.prompts.length) {
      const m = G.prompts[G.at];
      const [x, y] = m.ans;
      if (x === "" && y === "") {
        G.skipped++;
        log(G, "empty", { v: G.at + 1 });
        continue;
      }
      log(G, "prompt", { v: G.at + 1 });
      if (x === "" || y === "") {
        log(G, "empty", { v: G.at + 1 });
        return reveal(G);
      }
      if (plain(x) === plain(y)) {
        G.same = true;
        log(G, "same", { v: G.at + 1 });
        return reveal(G);
      }
      const m2 = m.by;
      return go(G, "vote", here(G).map(p => p.id).filter(id => !m2.includes(id)), voteMs(G));
    }
    G.at = G.prompts.length - 1;
    go(G, "scores", [], 12000);
  }

  function award(G, id, points) {
    const p = find(G, id);
    p.gained = points;
    p.score += points;
  }

  function reveal(G) {
    const m = G.prompts[G.at], pot = G.round * 1000;
    const votes = [0, 1].map(i => Object.values(G.votes).filter(v => v === i).length);
    const total = votes[0] + votes[1];
    const quip = [false, false];
    let points = [0, 0];
    if (G.same) points = [pot / 2, pot / 2];
    else if (m.ans.includes("")) points = m.ans.map(t => (t === "" ? 0 : pot));
    else if (total) {
      points = votes.map((v, i) => {
        quip[i] = total >= 2 && v === total;
        return round10((pot * v / total) * (quip[i] ? 1.25 : 1));
      });
    }
    G.result = { points, quip };
    m.by.forEach((id, i) => award(G, id, points[i]));
    log(G, "reveal", { v: G.at + 1 });
    m.by.forEach((id, i) => quip[i] && log(G, "quip", { a: id }));
    go(G, "reveal", [], 9000);
  }

  function revealFinal(G) {
    const m = G.prompts[0];
    const cast = Object.values(G.votes);
    const votes = m.by.map((id, i) => cast.filter(v => v.includes(i)).length);
    const total = votes.reduce((s, v) => s + v, 0);
    const top = Math.max(0, ...votes);
    const alone = votes.filter(v => v === top).length === 1;
    const quip = votes.map(v => top > 0 && alone && v === top && cast.length >= 2);
    const points = votes.map((v, i) => (total ? round10((1500 * G.pool * v / total) * (quip[i] ? 1.25 : 1)) : 0));
    G.result = { points, quip };
    m.by.forEach((id, i) => award(G, id, points[i]));
    log(G, "reveal", { v: 1 });
    m.by.forEach((id, i) => quip[i] && log(G, "quip", { a: id }));
    go(G, "finalReveal", [], 9000);
  }

  function finish(G) {
    const left = here(G);
    const best = Math.max(0, ...left.map(p => p.score));
    G.winners = best ? left.filter(p => p.score === best).map(p => p.id) : [];      // nobody scored, nobody wins
    G.over = true;
    log(G, "win", { a: G.winners.slice() });
    go(G, "over", [], 0);
  }

  // the end of a reveal or of the scores
  function move(G, rnd) {
    if (G.phase === "reveal") nextPrompt(G);
    else if (G.phase === "scores") startRound(G, G.round + 1, rnd);
    else finish(G);
  }

  function count(G, rnd) {
    if (G.phase === "write") closeWrite(G, rnd);
    else if (G.phase === "vote") reveal(G);
    else revealFinal(G);
  }

  function start(ids, opts, rnd, last) {
    // who only voted last game writes first
    const voted = id => !!(last && last.players && last.players.some(p => p.id === id && !p.writer));
    const writers = ids.filter(voted).concat(ids.filter(id => !voted(id))).slice(0, MAX_WRITERS);
    const used = k => ((last && last.used && last.used[k]) || []).filter(i => i < (QUIPLASH[k] || []).length);
    const set = opts && Object.prototype.hasOwnProperty.call(SETS, opts.set) ? opts.set : "family";
    const G = {
      step: 0, phase: "write", round: 1,
      players: ids.map(id => ({ id, score: 0, writer: writers.includes(id), gained: 0, gone: false })),
      prompts: [], at: 0, votes: {}, result: null, same: false, skipped: 0,
      ring: [], pairs: [], pool: 0,
      set, used: { prompts: used("prompts"), last: used("last"), adult: used("adult"), adultLast: used("adultLast") },
      relaxed: !!(opts && opts.relaxed),
      wait: null, log: [], n: 0, over: false, winners: []
    };
    startRound(G, 1, rnd);
    return G;
  }

  // text from another phone: one line, no control or invisible characters, 80 characters
  function clean(t) {
    if (typeof t !== "string") return "";
    const s = t.slice(0, 2000)
      .replace(/[\s\u0085]+/g, " ")
      .replace(/(?![\u200C\u200D\u{E0020}-\u{E007F}])[\p{Cc}\p{Cf}\p{Cs}]/gu, "")
      .replace(/ {2,}/g, " ")
      .trim();
    const cut = Array.from(s).slice(0, MAX_TEXT).join("").trim();
    return /[^\s\p{Cf}\p{M}]/u.test(cut) ? cut : "";
  }

  function answer(G, p, a, rnd) {
    if (G.phase !== "write") return "It is not time to write.";
    const mine = mineOf(G, p.id);
    if (!mine.length) return "You are voting this game, not writing.";
    if (!Number.isInteger(a.i) || a.i < 0 || a.i >= mine.length) return "There is no such prompt.";
    const text = clean(a.text);
    if (!text) return "Write something first.";
    const m = mine[a.i];
    m.ans[m.by.indexOf(p.id)] = text;
    if (sentAll(G, p.id)) G.wait.who = G.wait.who.filter(x => x !== p.id);
    if (!G.wait.who.length) {
      log(G, "allin");
      closeWrite(G, rnd);
    }
    return "";
  }

  function vote(G, p, a, rnd) {
    const v = a.for, had = Object.prototype.hasOwnProperty.call(G.votes, p.id);
    let cast;
    if (G.phase === "vote") {
      if (G.prompts[G.at].by.includes(p.id)) return "One of these is yours.";
      if (v !== 0 && v !== 1) return "Pick one of the two answers.";
      cast = v;
    } else if (G.phase === "finalVote") {
      const by = G.prompts[0].by, n = need(G, p.id);
      if (!Array.isArray(v) || v.length !== n || new Set(v).size !== n ||
          !Array.from(v).every(i => Number.isInteger(i) && i >= 0 && i < by.length)) {
        return "Pick " + n + (n === 1 ? " answer." : " different answers.");
      }
      if (v.some(i => by[i] === p.id)) return "You cannot vote for your own answer.";
      cast = Array.from(v).sort((x, y) => x - y);
    } else return "There is nothing to vote on now.";
    // the same vote sent twice does nothing
    if (had) return JSON.stringify(G.votes[p.id]) === JSON.stringify(cast) ? "" : "You have already voted.";
    if (!G.wait.who.includes(p.id)) return "You cannot vote on this one.";
    G.votes[p.id] = cast;
    G.wait.who = G.wait.who.filter(x => x !== p.id);
    if (!G.wait.who.length) count(G, rnd);
    return "";
  }

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.gone) return "You are not in this game.";
    if (a.t === "answer") return answer(G, p, a, rnd);
    if (a.t === "vote") return vote(G, p, a, rnd);
    if (a.t === "next") {
      if (G.phase !== "reveal" && G.phase !== "scores" && G.phase !== "finalReveal") return "There is nothing to skip now.";
      move(G, rnd);
      return "";
    }
    return "That is not a move.";
  }

  function timeout(G, rnd) {
    if (G.over) return;
    if (G.phase === "write" || G.phase === "vote" || G.phase === "finalVote") {
      log(G, "time");
      count(G, rnd);
    } else move(G, rnd);
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.gone) return;
    p.gone = true;
    log(G, "left", { a: id });
    if (here(G).length < 3) return finish(G);
    if (!G.wait.who.includes(id)) return;
    G.wait.who = G.wait.who.filter(x => x !== id);
    if (!G.wait.who.length) count(G, rnd);
  }

  function view(G, id) {
    const p = find(G, id);
    const final = G.round === 3;
    const voting = G.phase === "vote" || G.phase === "finalVote";
    // after the game, the last answers stay up only if the game got as far as showing them
    const shown = G.phase === "reveal" || G.phase === "finalReveal" || (G.over && final && G.result !== null);
    const m = voting || shown ? G.prompts[final ? 0 : G.at] : null;
    const voters = i => G.players.map(q => q.id).filter(x =>
      Object.prototype.hasOwnProperty.call(G.votes, x) && (final ? G.votes[x].includes(i) : G.votes[x] === i));
    // while a vote runs, authors who cannot vote are listed as still to vote, or the list would name them
    let who = G.wait.who.slice();
    if (voting) who = here(G).map(q => q.id).filter(x => who.includes(x) || (m.by.includes(x) && !(x in G.votes)));
    const done = q => !q.gone && (G.phase === "write" ? mineOf(G, q.id).length > 0 && sentAll(G, q.id)
      : voting && Object.prototype.hasOwnProperty.call(G.votes, q.id));

    let me = null;
    if (p && !p.gone) {
      const mine = G.phase === "write" ? mineOf(G, id) : [];
      const at = m ? m.by.indexOf(id) : -1;
      const v = voting || shown ? G.votes[id] : undefined;
      me = {
        id,
        prompts: mine.map(x => ({ text: x.text })),
        sent: mine.map(x => x.ans[x.by.indexOf(id)]),
        mine: at < 0 ? null : at,
        voted: v === undefined ? null : Array.isArray(v) ? v.slice() : v
      };
    }
    return {
      step: G.step, phase: G.phase, round: G.round,
      players: G.players.map(q => ({ id: q.id, score: q.score, writer: q.writer, done: done(q), gained: q.gained, gone: q.gone })),
      nPrompts: G.prompts.length, at: G.at,
      prompt: m ? m.text : null,
      answers: m ? m.ans.map((text, i) => ({
        text,
        by: shown ? m.by[i] : null,
        votes: shown ? voters(i) : [],
        points: shown ? G.result.points[i] : null,
        quip: shown ? G.result.quip[i] : false
      })) : [],
      picks: final && m ? picks(m.by.length) : null,
      same: G.same, skipped: G.skipped,
      wait: { who, ms: G.wait.ms, kind: G.wait.kind },
      log: JSON.parse(JSON.stringify(G.log)),
      over: G.over, winners: G.winners.slice(),
      me
    };
  }

  return { start, act, view, timeout, leave };
})();
if (typeof module !== "undefined") module.exports = QuiplashRules;
