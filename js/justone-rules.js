/* Just One rules (3 to 12, all together). No screens, network or clock. All luck comes from rnd().
   Words: JUSTONE from js/justone-data.js. opts.cards: 7 | 10 | 13, opts.relaxed: more time.
   One player guesses. The others each write a one-word clue (two each with only two writers). The same clue twice
   cancels both; the writers may cross out others that are too close. Then the guesser sees what is left.
   Right: a point. Pass or no clues left: the card is gone. Wrong: this card and the next are gone.
   G: step, phase: clue | check | guess | reveal | over    players: [{ id, left }]   guesser: id   word
      clues: [{ by, text, same, out }]   same: cancelled by itself, out: crossed out by hand     each: clues per writer
      ready: [ids] in check   guess: text | null   how: right | wrong | pass | none | counted
      total, left (cards still to play, this one included), score, goal   used: [word numbers]   past: [{ word, a: guesser, ok }] cards done
      wait, log, n, over, winners
*/
const JustOneRules = (() => {
  const find = (G, id) => G.players.find(p => p.id === id);
  const here = G => G.players.filter(p => !p.left);
  const writers = G => here(G).filter(p => p.id !== G.guesser).map(p => p.id);
  const goalOf = total => Math.ceil(total * .69);   // 5 of 7, 7 of 10, 9 of 13
  const ms = (G, a, b) => (G.relaxed ? b : a);

  function log(G, k, more) {
    G.log.push(Object.assign({ n: ++G.n, k }, more));
    if (G.log.length > 12) G.log.shift();
  }
  function go(G, phase, who, t) {
    G.step++;
    G.phase = phase;
    G.wait = { who, ms: t, kind: phase };
  }

  // One word: letters, numbers, - and '. No spaces, 20 characters
  function clean(t, max) {
    if (typeof t !== "string") return "";
    const s = t.slice(0, 500).replace(/[\s\u0085]+/g, " ").replace(/(?![\u200C\u200D])[\p{Cc}\p{Cf}\p{Cs}]/gu, "").trim();
    const cut = Array.from(s).slice(0, max).join("").trim();
    return /[\p{L}\p{N}]/u.test(cut) ? cut : "";
  }
  // "Kings!" and "king" are the same clue, "Café" and "cafe" too
  const plain = s => s.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "");
  function stem(s) {
    let t = plain(s);
    if (/(x|ch|sh|ss|z)es$/.test(t) && t.length > 4) t = t.slice(0, -2);
    else if (/ies$/.test(t) && t.length > 4) t = t.slice(0, -3) + "y";
    else if (/[^s]s$/.test(t) && t.length > 3) t = t.slice(0, -1);
    return t;
  }
  // One letter wrong, missing, too many, or two swapped
  function nearly(a, b) {
    if (a === b) return true;
    if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0;
    while (i < a.length && a[i] === b[i]) i++;
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
    return x.length <= 1 && y.length <= 1 || (x.length === 2 && y.length === 2 && x[0] === y[1] && x[1] === y[0]);
  }

  function newCard(G, rnd) {
    const seats = G.players, from = seats.findIndex(p => p.id === G.guesser);
    for (let i = 1; i <= seats.length; i++) {
      const p = seats[(from + i) % seats.length];
      if (!p.left) { G.guesser = p.id; break; }
    }
    let fresh = JUSTONE.map((w, i) => i).filter(i => !G.used.includes(i));
    if (!fresh.length) { G.used = []; fresh = JUSTONE.map((w, i) => i); }
    const k = fresh[Math.min(fresh.length - 1, Math.floor(rnd() * fresh.length))];
    G.used.push(k);
    G.word = JUSTONE[k];
    const w = writers(G);
    G.each = w.length < 3 ? 2 : 1;
    G.clues = []; G.ready = []; G.guess = null; G.how = null;
    log(G, "card", { a: G.guesser });
    go(G, "clue", w, ms(G, 60000, 120000) * (G.each === 2 ? 1.5 : 1));
  }

  function toCheck(G) {
    const times = {};
    G.clues.forEach(c => { const s = stem(c.text); times[s] = (times[s] || 0) + 1; });
    G.clues.forEach(c => { c.same = times[stem(c.text)] > 1; });
    // a fixed order that says nothing about who was fast
    G.clues.sort((a, b) => plain(a.text) < plain(b.text) ? -1 : 1);
    if (!G.clues.length || G.clues.every(c => c.same)) return finishCard(G, "none");
    go(G, "check", writers(G), ms(G, 30000, 60000));
  }
  const open = G => G.clues.filter(c => !c.same && !c.out);
  function toGuess(G) {
    if (!open(G).length) return finishCard(G, "none");
    go(G, "guess", [G.guesser], ms(G, 75000, 150000));
  }
  function finishCard(G, how) {
    G.how = how;
    if (how === "right") G.score++;
    log(G, how, { a: G.guesser });
    go(G, "reveal", [], 14000);
  }
  function next(G, rnd) {
    G.past.push({ word: G.word, a: G.guesser, ok: G.how === "right" || G.how === "counted" });
    if (G.how === "wrong") {
      // this card and the next; on the last card there is no next, so a point goes back
      if (G.left > 1) G.left -= 2; else { G.left--; G.score = Math.max(0, G.score - 1); }
    } else G.left--;
    if (G.left > 0) newCard(G, rnd); else finish(G);
  }
  function finish(G) {
    G.over = true;
    G.winners = G.score >= G.goal ? here(G).map(p => p.id) : [];
    log(G, G.winners.length ? "win" : "end");
    go(G, "over", [], 0);
  }

  function start(ids, opts, rnd, last) {
    const total = [7, 10, 13].includes(+(opts && opts.cards)) ? +opts.cards : 10;
    const G = {
      step: 0, phase: "clue", players: ids.map(id => ({ id, left: false })),
      guesser: ids[Math.min(ids.length - 1, Math.floor(rnd() * ids.length))], word: "", clues: [], each: 1, ready: [], guess: null, how: null,
      total, left: total, score: 0, goal: goalOf(total),
      used: ((last && last.used) || []).filter(i => i < JUSTONE.length), relaxed: !!(opts && opts.relaxed),
      past: [], wait: null, log: [], n: 0, over: false, winners: []
    };
    newCard(G, rnd);
    return G;
  }

  function act(G, id, a, rnd) {
    if (!a || typeof a !== "object" || typeof a.t !== "string") return "That is not a move.";
    if (G.over) return "The game is over.";
    if (a.step !== G.step) return "Too late, the game has moved on.";
    const p = find(G, id);
    if (!p || p.left) return "You are not in this game.";
    const guessing = id === G.guesser;

    if (a.t === "clue") {
      if (G.phase !== "clue") return "It is not time to write.";
      if (guessing) return "You are guessing this one.";
      const text = clean(a.text, 20);
      if (!text) return "Write a clue first.";
      if (/\s/.test(text)) return "One word only.";
      const s = stem(text), w = plain(G.word);
      if (s === stem(G.word) || (w.length > 3 && plain(text).includes(w)) || G.word.split(" ").some(x => x.length > 3 && stem(x) === s)) return "That is part of the word itself.";
      const mine = G.clues.filter(c => c.by === id);
      if (mine.some(c => stem(c.text) === s)) return mine.length === 1 && G.each === 1 ? "" : "You already wrote that.";
      if (mine.length >= G.each) return "Your clue is already in.";
      G.clues.push({ by: id, text, same: false, out: false });
      if (mine.length + 1 >= G.each) G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) toCheck(G);
      return "";
    }
    if (a.t === "cross") {
      if (G.phase !== "check") return "There is nothing to cross out now.";
      if (guessing) return "You can’t see the clues yet.";
      const c = Number.isInteger(a.i) ? G.clues[a.i] : null;
      if (!c || c.same) return "That one is out already.";
      if (typeof a.out !== "boolean") return "That is not a move.";
      if (c.out === a.out) return "";
      c.out = a.out;
      G.ready = [];   // something changed: everybody looks again
      G.wait.who = writers(G);
      return "";
    }
    if (a.t === "ready") {
      if (G.phase !== "check") return "There is nothing to agree on now.";
      if (guessing) return "The others check the clues.";
      if (!G.ready.includes(id)) G.ready.push(id);
      G.wait.who = G.wait.who.filter(x => x !== id);
      if (!G.wait.who.length) toGuess(G);
      return "";
    }
    if (a.t === "guess" || a.t === "pass") {
      if (G.phase !== "guess") return "It is not time to guess.";
      if (!guessing) return "Somebody else is guessing.";
      if (a.t === "pass") { finishCard(G, "pass"); return ""; }
      const text = clean(a.text, 30);
      if (!text) return "Type your guess first.";
      G.guess = text;
      finishCard(G, nearly(stem(text), stem(G.word)) ? "right" : "wrong");
      return "";
    }
    if (a.t === "counts") {
      if (G.phase !== "reveal" || G.how !== "wrong") return "There is nothing to change now.";
      if (guessing) return "The others decide that.";
      G.how = "counted";
      G.score++;
      log(G, "counted", { a: G.guesser, b: id });
      return "";
    }
    if (a.t === "next") {
      if (G.phase !== "reveal") return "There is nothing to skip now.";
      next(G, rnd);
      return "";
    }
    return "That is not a move.";
  }

  function timeout(G, rnd) {
    if (G.over) return;
    if (G.phase === "clue") { log(G, "time"); toCheck(G); }
    else if (G.phase === "check") toGuess(G);
    else if (G.phase === "guess") { log(G, "time"); finishCard(G, "pass"); }
    else next(G, rnd);
  }

  function leave(G, id, rnd) {
    const p = find(G, id);
    if (G.over || !p || p.left) return;
    p.left = true;
    log(G, "left", { a: id });
    if (here(G).length < 3) return finish(G);
    if (id === G.guesser && G.phase !== "reveal") return newCard(G, rnd);   // a new word, the card is not lost
    G.wait.who = G.wait.who.filter(x => x !== id);
    if (G.wait.who.length) return;
    if (G.phase === "clue") toCheck(G);
    else if (G.phase === "check") toGuess(G);
  }

  function view(G, id) {
    const p = find(G, id), shown = G.phase === "reveal" || G.over;
    let me = null;
    if (p && !p.left) {
      me = { id, guessing: id === G.guesser, word: null, clues: null, sent: [] };
      if (!me.guessing && !G.over) {
        me.word = G.word;
        me.sent = G.clues.filter(c => c.by === id).map(c => c.text);
        if (G.phase === "check" || G.phase === "guess") me.clues = G.clues.map(c => ({ by: c.by, text: c.text, same: c.same, out: c.out }));
      }
    }
    return {
      step: G.step, phase: G.phase,
      players: G.players.map(q => ({ id: q.id, left: q.left })),
      guesser: G.guesser, each: G.each,
      sent: G.phase === "clue" ? writers(G).filter(x => !G.wait.who.includes(x)) : [],
      ready: G.ready.slice(),
      open: G.phase === "guess" ? open(G).map(c => ({ by: c.by, text: c.text })) : [],
      wiped: G.phase === "guess" || shown ? G.clues.length - open(G).length : 0,
      word: shown ? G.word : null, guess: shown ? G.guess : null, how: shown ? G.how : null,
      all: shown ? G.clues.map(c => ({ by: c.by, text: c.text, off: c.same || c.out })) : [],
      past: G.past.map(x => Object.assign({}, x)), total: G.total, left: G.left, score: G.score, goal: G.goal,
      wait: { who: G.wait.who.slice(), ms: G.wait.ms, kind: G.wait.kind },
      log: JSON.parse(JSON.stringify(G.log)), over: G.over, winners: G.winners.slice(), me
    };
  }

  return { start, act, view, timeout, leave };
})();
if (typeof module !== "undefined") module.exports = JustOneRules;
