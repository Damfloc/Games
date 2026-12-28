/* Family Feud rules (2 to 16, one phone each; or one player: Fast money). No screens, network or clock.
   All luck comes from rnd(). Questions: FEUD_DATA from js/feud-data.js, or FeudRules.use(list).

   const FeudRules = { start, act, view, timeout, leave, match, use, remember }
     start(ids, opts, rnd, last)   opts.length "normal" (4 rounds) | "short" (2); opts.solo true: Fast money
                                   alone, ids = [yourId]
     match(question, text) -> index of the answer the text counts for, or -1
     use(list)        another question list
     remember(used)   question numbers already asked (V.used of earlier games), for a start without `last`

   PLAY ALONE (no room): G = FeudRules.start(["me"], { solo: true }, Math.random, lastG), then act / view(G, "me")
   as below; the page keeps its own clock: when V.step changes start V.wait.ms, then call timeout(G, Math.random).
   Phases: fast1 (45 s), tell, over. The score is V.fast.total.

   ACTIONS (all with step):
     { t: "switch" }           families: change family (never leaves one empty, never more than 8 in one)
     { t: "start" }            families: the rules accept it from any player; SHOW THE BUTTON TO THE HOST ONLY
     { t: "buzz", ms }         buzz / window: ms since the question appeared on this phone (whole, 0..15000).
                               Do NOT hold this back with tooSoon(): the step changes under the second player's
                               finger. A buzz with the step before the window is accepted.
     { t: "answer", text }     answer, play, steal (the final answer): 1..40 characters
     { t: "choose", play }     choose: true = play, false = pass
     { t: "suggest", text }    steal: anyone in the stealing family; again = replaces theirs
     { t: "fast", i, text }    fast1 / fast2: answer question i (me.fast.ask is the one to show); text "" = Skip.
                               A first Skip brings the question back at the end, a second one leaves it blank.
                               Send before the clock reaches 0: what is only typed is lost.
     { t: "next" }             roundOver, tell: don't wait

   STEPS (V.phase = V.wait.kind): families 60 s | buzz 15 s | window 0.7 s (somebody buzzed; the other may still
   beat them) | answer 15 s (face-off) | choose 15 s | play 25 s | steal 40 s | roundOver 9 s | fast1 45 s
   (also alone) | fast2 50 s | tell 2.5 s for each line | over

   VIEW: step, phase, wait, log, over, winners, solo,
     round, rounds, mult (1|2|3), tie (true in the extra face-off)
     players [{ id, team 0|1, left }]      teams [{ head (whose family it is), ids (in line order), score }]
     question (text or null)
     board null, or one entry per answer: null (hidden) or { text, pts, found } (found false: turned over
       at the end of the round)
     pot (already multiplied), strikes, control (family or null), won (family that took the pot, or null)
     face [id, id] | null     up: who must answer or choose now (answer, choose, play, steal)
     buzzed: the first to buzz, in the window the best so far
     said [{ id, text, at (answer number or -1), k: "face"|"play"|"steal", again?, low? }]   this round's answers,
       newest last. again: that answer was up already; low: tie-break, on the board but not number one
     fast null, or { team, who [first, second?], goal (200, 120 alone in the family, 0 solo), done [answers
       given by each], q [5 texts] (from fast2 on, else null), rows [[{ text, pts } | null x5] per player]
       (filled while telling; the second's typed answers, without pts, already in fast2), told, total,
       prize (null until over), top [[text, pts] x5] (only when over) }
     used: question numbers asked, only when over (null before)
     me null, or { id, team, suggestions [{ id, text }] (stealing family only),
       fast: { q [5 texts], ask, first [{ text } | null x5] (not for the second player) } | null }
       me.fast is there in fast1 and fast2 for everyone BUT the second player (their screen: "look away").
       ask = the question for me to answer now, or null.
   LOG kinds: round(a), buzz(a id), say(a id, b text), flap(a answer, b pts), strike(a family, b count),
     control(a family), coin(a family), pass(a family), steal(a family), pot(a family, b points), rest, tie,
     fast(a family), tell, prize(a true|false), time, left(a id), win(a ids)
*/
const FeudRules = (() => {
  const MAX_TEXT = 40, BUZZ_MS = 15000, WINDOW_MS = 700, MAX_PAIRS = 3, MAX_FAMILY = 8, GOAL = 200, GOAL_ALONE = 120;
  const MS = { families: 60000, buzz: BUZZ_MS, window: WINDOW_MS, answer: 15000, choose: 15000, play: 25000,
    steal: 40000, roundOver: 9000, fast1: 45000, fast2: 50000, soloFast: 45000, tell: 2500, over: 0 };

  let own = null, seen = [];
  const data = () => own || (typeof FEUD_DATA !== "undefined" ? FEUD_DATA : []);
  const use = list => { own = list; };
  const remember = used => { seen = Array.isArray(used) ? used.filter(Number.isInteger) : []; };

  const pick = (n, rnd) => Math.min(n - 1, Math.floor(rnd() * n));
  const copy = x => JSON.parse(JSON.stringify(x));

  /* ---------- Is an answer right? ---------- */
  const words = s => {
    const w = String(s).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/['’`]/g, "")
      .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    while (w.length > 1 && /^(a|an|the|my|your|their)$/.test(w[0])) w.shift();
    return w;
  };
  // Not real English: it only has to treat both sides alike
  function stem(w) {
    if (w.length >= 3 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) w = w.slice(0, -1);
    const cut = w.endsWith("ing") ? 3 : w.endsWith("ed") ? 2 : 0;
    if (cut && w.length - cut >= 3 && /[aeiouy]/.test(w.slice(0, -cut))) {
      w = w.slice(0, -cut);
      if (/([bdgmnprt])\1$/.test(w) && w.length > 3) w = w.slice(0, -1);
    }
    if (w.length > 3 && w.endsWith("ie")) w = w.slice(0, -2) + "y";
    if (w.length > 3 && w.endsWith("e")) w = w.slice(0, -1);
    return w;
  }
  const form = s => {
    const w = words(s), t = w.map(stem);
    return { w, t, raw: w.slice().sort().join(" "), key: t.slice().sort().join(" "), line: t.join(" "), plain: w.join(" ") };
  };
  // typing mistakes between two texts: wrong, missing, extra or swapped letters
  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    let two = null, one = Array.from({ length: b.length + 1 }, (x, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1);
      }
      two = one;
      one = row;
    }
    return one[b.length];
  }
  const holds = (big, small) => {
    const left = big.slice();
    return small.every(x => {
      const i = left.indexOf(x);
      if (i < 0) return false;
      left.splice(i, 1);
      return true;
    });
  };
  // two neighboring letters the wrong way round
  function swapped(a, b) {
    if (a.length !== b.length) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2) && i + 1 < a.length;
  }
  // every word the question data uses: somebody who typed only such words spelled them right
  let dictOf = null, dict = null;
  function wordList() {
    const list = data();
    if (dictOf !== list) {
      dictOf = list;
      dict = new Set();
      for (const q of list) for (const s of [q.q, ...q.a.flatMap(a => [a[0], ...String(a[2] || "").split(",")])]) {
        for (const w of words(s)) dict.add(stem(w));
      }
      for (const w of String(list.words || "").split(/\s+/)) dict.add(w);
    }
    return dict;
  }
  // how well the typed form fits one wording: [kind, how much], or null. real: what was typed is correctly spelled
  function fit(typed, name, real) {
    const x = form(name);
    if (!x.w.length) return null;
    if (typed.raw === x.raw) return [4, 0];
    if (typed.key === x.key) return [3, 0];
    if (holds(typed.t, x.t) || holds(typed.w, x.w)) return [2, x.t.join("").length];
    // "cat" and "hat" are different words, and so are "horse" and "house": neither is a typing mistake
    if (real || x.w.join("").length < 4) return null;
    const n = x.t.join("").length, pairs = [[typed.line, x.line], [typed.key, x.key], [typed.plain, x.plain]];
    // a short word allows only two letters swapped ("hosue")
    if (n < 5) return pairs.some(p => swapped(p[0], p[1])) ? [1, -1] : null;
    const d = Math.min(...pairs.map(p => distance(p[0], p[1])));
    return d <= (n >= 9 ? 2 : 1) ? [1, -d] : null;
  }
  function match(q, text) {
    const typed = form(text);
    if (!typed.w.length) return -1;
    let at = -1, best = [0, 0];
    const known = wordList(), real = typed.t.every(w => known.has(w));
    q.a.forEach((ans, i) => {
      for (const name of [ans[0], ...String(ans[2] || "").split(",")]) {
        const f = fit(typed, name, real);
        // the more exact one; on a tie the higher answer, which comes first
        if (f && (f[0] > best[0] || f[0] === best[0] && f[1] > best[1])) { best = f; at = i; }
      }
    });
    return at;
  }

  // text from another phone: one line, no control or invisible characters
  function clean(t) {
    if (typeof t !== "string" || t.length > 400) return null;
    return t.replace(/[\s\u0085]+/g, " ")
      .replace(/(?![\u200C\u200D\u{E0020}-\u{E007F}])[\p{Cc}\p{Cf}\p{Cs}]/gu, "")
      .replace(/ {2,}/g, " ").trim();
  }
  function checkText(t) {
    const s = clean(t);
    if (s === null || Array.from(s).length > MAX_TEXT) return { why: "That is too long: 40 letters at most." };
    if (!/[\p{L}\p{N}]/u.test(s)) return { why: "Write something first." };
    return { s };
  }

  /* ---------- State ---------- */
  const find = (G, id) => G.players.find(p => p.id === id);
  const here = G => G.players.filter(p => !p.left);
  const family = (G, t) => here(G).filter(p => p.team === t).map(p => p.id);
  const teamOf = (G, id) => find(G, id).team;
  // the next in line of family t after this player, in seat order (the same one when alone)
  function nextAfter(G, t, id) {
    const at = G.players.findIndex(p => p.id === id), n = G.players.length;
    for (let i = 1; i <= n; i++) {
      const p = G.players[(at + i) % n];
      if (!p.left && p.team === t) return p.id;
    }
    return null;
  }

  function log(G, k, a, b) {
    const e = { n: ++G.n, k };
    if (a !== undefined) e.a = a;
    if (b !== undefined) e.b = b;
    G.log.push(e);
    if (G.log.length > 12) G.log.shift();
  }
  function go(G, phase, who, ms) {
    G.step++;
    G.phase = phase;
    G.wait = { who, ms: ms === undefined ? MS[phase] : ms, kind: phase };
  }

  function drawQuestion(G, rnd, taken) {
    const list = data();
    const open = skip => list.map((q, i) => i).filter(i => !skip.includes(i) && !taken.includes(i));
    let free = open(G.used);
    if (!free.length) {                       // all asked: start again, but not what this game has had
      G.used = G.mine.slice();
      free = open(G.used);
      if (!free.length) { G.used = []; G.mine = []; free = open([]); }
      if (!free.length) free = list.map((q, i) => i);
    }
    const i = free[pick(free.length, rnd)];
    G.used.push(i);
    G.mine.push(i);
    return i;
  }

  /* ---------- A round ---------- */
  function startRound(G, rnd) {
    G.q = drawQuestion(G, rnd, []);
    G.turned = data()[G.q].a.map(() => 0);    // 0 hidden, 1 found, 2 turned over at the end
    G.pot = 0;
    G.strikes = 0;
    G.control = null;
    G.won = null;
    G.said = [];
    G.sugg = [];
    G.up = null;
    log(G, G.tie ? "tie" : "round", G.tie ? undefined : G.round);
    G.lead = (G.round - 1) % 2;               // which family's player is "first in line" this round
    G.pairs = 0;
    nextPair(G);
    buzzer(G);
  }
  function nextPair(G) {
    G.face = [0, 1].map(t => (G.last[t] = nextAfter(G, t, G.last[t])));
    G.pairs++;
    G.tried = [false, false];
    G.best = null;
  }
  function buzzer(G) {
    G.buzz = null;
    G.up = null;
    go(G, "buzz", [G.face[G.lead], G.face[1 - G.lead]]);
  }
  function askFace(G, id) {
    G.up = id;
    go(G, "answer", [id]);
  }

  function flap(G, at) {
    G.turned[at] = 1;
    const pts = data()[G.q].a[at][1];
    G.pot += pts;
    log(G, "flap", at, pts);
  }
  // records a typed answer; returns the answer it turns over, or -1. again: it is up already; low: it is on the
  // board, but in the tie-break only number one counts
  function say(G, id, text, k) {
    let at = text === "" ? -1 : match(data()[G.q], text);
    const why = at < 0 ? null : G.turned[at] ? "again" : G.tie && at !== 0 ? "low" : null;
    if (why) at = -1;
    if (text !== "") {
      G.said.push(Object.assign({ id, text, at, k }, why && { [why]: true }));
      if (G.said.length > 8) G.said.shift();
      log(G, "say", id, text);
    }
    return at;
  }

  function faceDone(G, team) {
    G.control = team;
    log(G, "control", team);
    G.up = G.face[team];
    go(G, "choose", [G.up]);
  }
  function faceAnswer(G, id, text, rnd) {
    const t = teamOf(G, id);
    const at = say(G, id, text, "face");
    if (at >= 0) flap(G, at);
    G.tried[t] = true;
    if (G.tie && at === 0) return tieDone(G, [t]);
    if (G.best) return faceDone(G, at >= 0 && at < G.best.at ? t : G.best.team);
    const other = !G.tried[1 - t];
    if (at >= 0) {
      if (at === 0 || G.pairs > 1 || !other) return faceDone(G, t);
      G.best = { at, team: t };
      return askFace(G, G.face[1 - t]);
    }
    if (other) return askFace(G, G.face[1 - t]);
    if (G.pairs < MAX_PAIRS) {
      nextPair(G);
      return askFace(G, G.face[G.lead]);
    }
    if (G.tie) return tieDone(G, [0, 1]);
    const coin = pick(2, rnd);
    log(G, "coin", coin);
    faceDone(G, coin);
  }

  function choose(G, play) {
    if (!play) {
      G.control = 1 - G.control;
      log(G, "pass", G.control);
    }
    G.up = nextAfter(G, G.control, G.face[G.control]);
    go(G, "play", [G.up]);
  }
  function strike(G) {
    G.strikes++;
    log(G, "strike", G.control, G.strikes);
  }
  function playAnswer(G, text) {
    const at = say(G, G.up, text, "play");
    if (at >= 0) {
      flap(G, at);
      if (G.turned.every(x => x)) return award(G, G.control);
    } else strike(G);
    if (G.strikes >= 3) {
      const t = 1 - G.control;
      G.up = nextAfter(G, t, G.face[t]);
      G.sugg = [];
      log(G, "steal", t);
      return go(G, "steal", [G.up]);
    }
    G.up = nextAfter(G, G.control, G.up);
    go(G, "play", [G.up]);
  }
  function stealAnswer(G, text) {
    const t = teamOf(G, G.up);
    const at = say(G, G.up, text, "steal");
    if (at >= 0) {
      flap(G, at);
      award(G, t);
    } else {
      log(G, "strike", t, 1);
      award(G, G.control);
    }
  }

  // rounds 1 and 2 single, then double and triple; the short game is single, double
  const factor = G => (G.tie || !G.round ? 1 : G.rounds === 2 ? G.round : [1, 1, 2, 3][G.round - 1]);

  function rest(G) {
    G.turned = G.turned.map(x => x || 2);
    log(G, "rest");
  }
  function endRound(G) {
    rest(G);
    G.up = null;
    G.sugg = [];
    go(G, "roundOver", []);
  }
  function award(G, t) {
    G.won = t;
    G.scores[t] += G.pot * factor(G);
    log(G, "pot", t, G.pot * factor(G));
    endRound(G);
  }
  function tieDone(G, champs) {
    G.champs = champs;
    G.won = champs.length === 1 ? champs[0] : null;
    endRound(G);
  }

  function afterRound(G, rnd) {
    if (G.champs) return startFast(G, rnd);
    if (G.round < G.rounds) {
      G.round++;
      return startRound(G, rnd);
    }
    if (G.scores[0] === G.scores[1]) {
      G.tie = true;
      G.round++;
      return startRound(G, rnd);
    }
    G.champs = [G.scores[0] > G.scores[1] ? 0 : 1];
    startFast(G, rnd);
  }

  /* ---------- Fast money ---------- */
  function startFast(G, rnd) {
    const t = G.champs[0];
    let who;
    if (G.solo) who = [G.players[0].id];
    else {
      const first = nextAfter(G, t, G.face[t]), second = nextAfter(G, t, first);
      who = first === second ? [first] : [first, second];
    }
    const q = [];
    for (let i = 0; i < 5; i++) q.push(drawQuestion(G, rnd, q));
    G.fm = { team: t, who, q, rows: [Array(5).fill(null), Array(5).fill(null)], queue: [], skipped: [], told: 0, total: 0, prize: null };
    G.q = null;
    G.turned = [];
    G.said = [];
    G.face = null;
    G.up = null;
    log(G, "fast", t);
    fastTurn(G, 0);
  }
  function fastTurn(G, k) {
    G.fm.queue = [0, 1, 2, 3, 4];
    G.fm.skipped = [];
    go(G, "fast" + (k + 1), [G.fm.who[k]], G.solo ? MS.soloFast : undefined);
  }
  const goal = G => (G.solo ? 0 : G.fm.who.length === 2 ? GOAL : GOAL_ALONE);
  function fastEnd(G, rnd) {
    const k = G.phase === "fast1" ? 0 : 1;
    for (const i of G.fm.queue) G.fm.rows[k][i] = { text: "", at: -1 };
    G.fm.queue = [];
    if (k === 0 && G.fm.who.length === 2) return fastTurn(G, 1);
    go(G, "tell", []);
  }
  const worth = (G, k, i) => {
    const row = G.fm.rows[k][i];
    return row && row.at >= 0 ? data()[G.fm.q[i]].a[row.at][1] : 0;
  };
  const lines = G => (G.fm.rows[1].some(x => x) ? 10 : 5);
  function tell(G) {
    const f = G.fm;
    if (f.told < lines(G)) {
      const k = f.told < 5 ? 0 : 1, pts = worth(G, k, f.told % 5);
      f.told++;
      f.total += pts;
      log(G, "tell");
      return go(G, "tell", []);
    }
    if (!G.solo) {
      f.prize = f.total >= goal(G);
      log(G, "prize", f.prize);
    }
    finish(G);
  }

  function fastAnswer(G, p, a, rnd) {
    if (G.phase !== "fast1" && G.phase !== "fast2") return "It is not time for Fast money.";
    const k = G.phase === "fast1" ? 0 : 1, f = G.fm;
    if (f.who[k] !== p.id) return "It is not your turn.";
    if (!Number.isInteger(a.i) || a.i < 0 || a.i > 4) return "There is no such question.";
    if (!f.queue.includes(a.i)) return "That one is answered.";
    if (typeof a.text !== "string") return "Write something first.";
    if (a.text.trim() === "") {
      f.queue.splice(f.queue.indexOf(a.i), 1);
      if (f.skipped.includes(a.i)) f.rows[k][a.i] = { text: "", at: -1 };
      else {
        f.skipped.push(a.i);
        f.queue.push(a.i);
      }
    } else {
      const c = checkText(a.text);
      if (c.why) return c.why;
      const at = match(data()[f.q[a.i]], c.s);
      if (k === 1) {
        const before = f.rows[0][a.i];
        if (before && before.text && (at >= 0 && before.at === at || form(before.text).key === form(c.s).key)) {
          return "Already said, try another.";
        }
      }
      f.rows[k][a.i] = { text: c.s, at };
      f.queue.splice(f.queue.indexOf(a.i), 1);
    }
    if (!f.queue.length) fastEnd(G, rnd);
    return "";
  }

  /* ---------- Start, end ---------- */
  function begin(G, rnd) {
    G.heads = [0, 1].map(t => family(G, t)[0]);
    G.round = 1;
    startRound(G, rnd);
  }
  function finish(G) {
    G.winners = here(G).filter(p => (G.champs || []).includes(p.team)).map(p => p.id);
    G.over = true;
    G.up = null;
    log(G, "win", G.winners.slice());
    go(G, "over", []);
  }

  function start(ids, opts, rnd, last) {
    const solo = !!(opts && opts.solo);
    const n = data().length;
    const used = ((last && last.used) || seen).filter(i => Number.isInteger(i) && i >= 0 && i < n);
    const G = {
      step: 0, phase: "families", round: 0, rounds: opts && opts.length === "short" ? 2 : 4, tie: false, solo,
      players: ids.map((id, i) => ({ id, team: solo ? 0 : i % 2, left: false })),
      heads: [ids[0], solo ? null : ids[1]], scores: [0, 0], last: [null, null],
      used: used.filter((x, i) => used.indexOf(x) === i), mine: [],
      q: null, turned: [], pot: 0, strikes: 0, control: null, won: null, face: null, up: null, buzz: null,
      lead: 0, pairs: 0, tried: [false, false], best: null, said: [], sugg: [], champs: null, fm: null,
      wait: null, log: [], n: 0, over: false, winners: []
    };
    if (solo) {
      G.champs = [0];
      startFast(G, rnd);
    } else go(G, "families", ids.slice());
    return G;
  }

  /* ---------- Moves ---------- */
  function buzz(G, p, a, rnd) {
    if (G.phase !== "buzz" && G.phase !== "window") return "There is nothing to buzz for.";
    if (!G.face.includes(p.id)) return "It is not your face-off.";
    if (!Number.isInteger(a.ms) || a.ms < 0) return "That is not a buzz.";
    if (a.ms > BUZZ_MS) return "Too late.";
    if (G.phase === "buzz") {
      G.buzz = { id: p.id, ms: a.ms };
      log(G, "buzz", p.id);
      go(G, "window", [G.face[1 - p.team]]);
      return "";
    }
    if (G.buzz.id === p.id) return "";        // the same player twice
    if (a.ms < G.buzz.ms) {                   // at the same time: the one who arrived first keeps it
      G.buzz = { id: p.id, ms: a.ms };
      log(G, "buzz", p.id);
    }
    askFace(G, G.buzz.id);
    return "";
  }

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    // a buzz sent just before this phone heard of the other one still counts
    if (a.step !== G.step && !(a.t === "buzz" && G.phase === "window" && a.step === G.step - 1)) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.left) return "You are not in this game.";
    if (a.t === "switch") {
      if (G.phase !== "families") return "The families are set.";
      if (family(G, p.team).length < 2) return "A family can’t be empty.";
      if (family(G, 1 - p.team).length >= MAX_FAMILY) return "That family is full.";
      p.team = 1 - p.team;
      return "";
    }
    if (a.t === "start") {
      if (G.phase !== "families") return "The game has started.";
      begin(G, rnd);
      return "";
    }
    if (a.t === "buzz") return buzz(G, p, a, rnd);
    if (a.t === "fast") return fastAnswer(G, p, a, rnd);
    if (a.t === "answer") {
      if (G.phase !== "answer" && G.phase !== "play" && G.phase !== "steal") return "It is not time to answer.";
      if (G.up !== id) return "It is not your turn.";
      const c = checkText(a.text);
      if (c.why) return c.why;
      if (G.phase === "answer") faceAnswer(G, id, c.s, rnd);
      else if (G.phase === "play") playAnswer(G, c.s);
      else stealAnswer(G, c.s);
      return "";
    }
    if (a.t === "choose") {
      if (G.phase !== "choose") return "There is nothing to choose.";
      if (G.up !== id) return "It is not your choice.";
      if (typeof a.play !== "boolean") return "Play or pass?";
      choose(G, a.play);
      return "";
    }
    if (a.t === "suggest") {
      if (G.phase !== "steal") return "There is nothing to suggest now.";
      if (p.team !== teamOf(G, G.up)) return "Your family is not stealing.";
      const c = checkText(a.text);
      if (c.why) return c.why;
      const had = G.sugg.find(s => s.id === id);
      if (had) had.text = c.s;
      else G.sugg.push({ id, text: c.s });
      return "";
    }
    if (a.t === "next") {
      if (G.phase === "roundOver") afterRound(G, rnd);
      else if (G.phase === "tell") tell(G);
      else return "There is nothing to skip now.";
      return "";
    }
    return "That is not a move.";
  }

  function timeout(G, rnd) {
    if (G.over) return;
    const phase = G.phase;
    if (phase === "families") begin(G, rnd);
    else if (phase === "buzz") {
      log(G, "time");
      askFace(G, G.face[G.lead]);             // both are asked, the first in line first
    } else if (phase === "window") askFace(G, G.buzz.id);
    else if (phase === "answer") {
      log(G, "time");
      faceAnswer(G, G.up, "", rnd);
    } else if (phase === "choose") choose(G, true);
    else if (phase === "play") {
      log(G, "time");
      playAnswer(G, "");
    } else if (phase === "steal") {
      log(G, "time");
      const s = G.sugg.find(x => x.id === G.up) || G.sugg[0];
      stealAnswer(G, s ? s.text : "");
    } else if (phase === "roundOver") afterRound(G, rnd);
    else if (phase === "fast1" || phase === "fast2") {
      log(G, "time");
      fastEnd(G, rnd);
    } else if (phase === "tell") tell(G);
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.left) return;
    p.left = true;
    log(G, "left", id);
    const t = p.team;
    if (G.solo || here(G).length < 2) {
      // a family with nobody left can't have won; if that was the winners, whoever is still here has
      const some = x => family(G, x).length > 0;
      G.champs = (G.champs || (G.solo ? [] : [0, 1])).filter(some);
      if (!G.solo && !G.champs.length) G.champs = [0, 1].filter(some);
      return finish(G);
    }
    G.wait.who = G.wait.who.filter(x => x !== id);

    if (G.phase === "families") {
      if (!family(G, t).length) {
        const moved = family(G, 1 - t).pop();
        find(G, moved).team = t;
      }
      return;
    }
    if (!family(G, t).length) {
      // a family with nobody left loses; once the winners are known, only they matter
      const ends = !G.champs || (G.fm ? G.fm.team === t : G.champs[0] === t);
      G.champs = (G.champs || []).filter(x => x !== t);
      if (!G.champs.length) G.champs = [1 - t];
      if (ends) finish(G);
      return;
    }

    if (G.fm) return fastLeft(G, id, rnd);
    const facing = !!G.face && G.face[t] === id;
    if (facing) {
      G.face[t] = nextAfter(G, t, id);
      if (G.last[t] === id) G.last[t] = G.face[t];
    }
    if (G.phase === "buzz") {
      if (!G.wait.who.includes(G.face[t])) buzzer(G);
    } else if (G.phase === "window") {
      if (G.buzz.id === id) buzzer(G);
      else if (facing) askFace(G, G.buzz.id);
    } else if (G.up === id) {
      if (G.phase === "answer") askFace(G, G.face[t]);
      else if (G.phase === "choose") {
        G.up = G.face[t];
        go(G, "choose", [G.up]);
      } else {
        G.up = nextAfter(G, t, id);
        if (G.phase === "steal") G.sugg = G.sugg.filter(s => s.id !== id);
        go(G, G.phase, [G.up]);
      }
    } else if (G.phase === "steal") G.sugg = G.sugg.filter(s => s.id !== id);
  }

  function fastLeft(G, id, rnd) {
    const f = G.fm, k = f.who.indexOf(id);
    if (k < 0 || G.phase === "tell" || G.phase === "fast2" && k === 0) return;
    const spare = family(G, f.team).find(x => !f.who.includes(x));
    if (G.phase === "fast1") {
      if (spare) f.who[k] = spare;
      else f.who.splice(k, 1);                // only one left to play: once, for 120
      if (k === 0) go(G, "fast1", [f.who[0]]);   // the next one takes over where they were
    } else if (spare) {
      f.who[1] = spare;
      go(G, "fast2", [spare]);
    } else {
      f.who.pop();
      f.rows[1] = Array(5).fill(null);
      go(G, "tell", []);
    }
  }

  /* ---------- What one phone may see ---------- */
  function view(G, id) {
    const p = find(G, id);
    const q = G.q === null ? null : data()[G.q];
    const f = G.fm;
    let fast = null;
    if (f) {
      // the second player must not see the first one's answers before they are read out
      const open = G.phase !== "fast1";
      const rows = f.who.map((x, k) => f.rows[k].map((row, i) => {
        if (k * 5 + i < f.told) return { text: row.text, pts: worth(G, k, i) };
        return k === 1 && G.phase === "fast2" && row ? { text: row.text, pts: null } : null;
      }));
      fast = {
        team: f.team, who: f.who.slice(), goal: goal(G),
        done: f.who.map((x, k) => f.rows[k].filter(r => r).length),
        q: open ? f.q.map(i => data()[i].q) : null,
        rows, told: f.told, total: f.total, prize: f.prize,
        top: G.over && f.told >= lines(G) ? f.q.map(i => data()[i].a[0].slice(0, 2)) : null
      };
    }
    let me = null;
    if (p && !p.left) {
      let mineFast = null;
      if (f && (G.phase === "fast1" || G.phase === "fast2") && !(f.who[1] === id && G.phase === "fast1")) {
        const turn = f.who[G.phase === "fast1" ? 0 : 1] === id;
        mineFast = { q: f.q.map(i => data()[i].q), ask: turn ? f.queue[0] : null };
        // the second player never gets the first one's answers
        if (f.who[1] !== id) mineFast.first = f.rows[0].map(r => r && { text: r.text });
      }
      me = {
        id, team: p.team,
        suggestions: G.phase === "steal" && p.team === teamOf(G, G.up) ? copy(G.sugg) : [],
        fast: mineFast
      };
    }
    return {
      step: G.step, phase: G.phase, solo: G.solo,
      round: G.round, rounds: G.rounds, mult: factor(G), tie: G.tie,
      players: G.players.map(x => ({ id: x.id, team: x.team, left: x.left })),
      teams: [0, 1].map(t => {
        const ids = family(G, t);
        return { head: G.phase === "families" ? ids[0] : G.heads[t], ids, score: G.scores[t] };
      }),
      question: q ? q.q : null,
      board: q ? q.a.map((x, i) => (G.turned[i] ? { text: x[0], pts: x[1], found: G.turned[i] === 1 } : null)) : null,
      pot: G.pot * factor(G), strikes: G.strikes, control: G.control, won: G.won,
      face: G.face ? G.face.slice() : null, up: G.up,
      buzzed: G.buzz ? G.buzz.id : null,
      said: copy(G.said),
      fast,
      used: G.over ? G.used.slice() : null,
      wait: { who: G.wait.who.slice(), ms: G.wait.ms, kind: G.wait.kind },
      log: copy(G.log),
      over: G.over, winners: G.winners.slice(),
      me
    };
  }

  return { start, act, view, timeout, leave, match, use, remember };
})();
if (typeof module !== "undefined") module.exports = FeudRules;
