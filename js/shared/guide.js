/* ==========================================================================
   GUIDE.JS: the "Help" button in the top bar and its dialog, for the bigger games. Load with css/guide.css
   (after css/box.css). It knows nothing about any one game.

   Guide.setup(cfg), once, after the page's markup:
     name     the game's name, in the dialog's title
     goal     [html]: how you win and how it ends, one paragraph each
     turns    [html]: how a turn goes, 3 to 7 numbered steps
     moves    [{ group?, icon?: html, name, cost?: html, text: html }]. More than 12: group headings
     now()    null (no game), or
              { say: html, mine: bool, best: { name, icon?, why, how?, act? } | null,
                also: [{ name, icon?, text }], not: [{ name, icon?, text }], secret?: html }
              say: what the game is waiting for. best: the one suggested move; act is the real action and is
              never shown (tests and closed() use it). also / not: the other moves, possible and not.
              secret is shown only while "Hold to look" is held down.
     mine?()       may the button be filled: is it openly my move? Give it when now() is too heavy to ask once a
                   second on a phone, or says mine for something only my cards tell (filling the button would give it
                   away). While the dialog is closed only this is asked then. Without it now().mine is used.
     closed?(n)    the dialog was closed; n = the last now() seen under "What now?" (null: not looked at)
     clock?()      seconds left, or null; only for pages without js/shared/room.js (which fills [data-clock])
   All texts are HTML: escape names before they get here.

   Guide.refresh()   call after every draw (does nothing while the dialog is closed)
   Guide.html(part)  "goal" | "turns" | "moves": the same texts, for the page's own "How to play"
   Guide.open() / Guide.close()

   While the dialog is closed, mine() (else now()) is asked once a second: after 20 s without a tap on my move the button
   is filled and named "Need help?".
   ========================================================================== */
const Guide = (() => {
  "use strict";
  const IDLE_MS = 20000;
  const TABS = [["now", "What now?"], ["goal", "Goal"], ["turns", "Turns"], ["moves", "Moves"]];
  let cfg = null, button = null, overlay = null, tabsBox = null, body = null, newsBox = null;
  let isOpen = false, tab = "goal", seen = null, holding = false, opener = null, inert = [], heldAt = 0;
  let wasMine = false, lastSay = "", since = 0, tapped = Date.now();

  function read() {
    try { return (cfg.now && cfg.now()) || null; }
    catch (e) { console.error("help: " + (e.stack || e)); return null; }
  }
  function myMove() {
    if (!cfg.mine) { const n = read(); return !!(n && n.mine); }
    try { return !!cfg.mine(); }
    catch (e) { console.error("help: " + (e.stack || e)); return false; }
  }

  /* ---------- the texts ---------- */
  const icon = html => `<span class="guide-ico" aria-hidden="true">${html || ""}</span>`;
  const items = (list, cls) => `<ul class="guide-list ${cls || ""}">${list.map(m =>
    `<li>${icon(m.icon)}<div><b>${m.name}</b>${m.cost ? `<p class="guide-cost">Costs ${m.cost}</p>` : ""}<p>${m.text}</p></div></li>`).join("")}</ul>`;
  function html(part) {
    if (part === "goal") return cfg.goal.map(p => `<p>${p}</p>`).join("");
    if (part === "turns") return `<ol class="guide-turns">${cfg.turns.map(s => `<li>${s}</li>`).join("")}</ol>`;
    if (cfg.moves.length <= 12) return items(cfg.moves);
    const groups = [];
    for (const m of cfg.moves) {
      let g = groups.find(x => x.name === (m.group || ""));
      if (!g) groups.push(g = { name: m.group || "", list: [] });
      g.list.push(m);
    }
    return groups.map(g => (g.name ? `<h3>${g.name}</h3>` : "") + items(g.list)).join("");
  }
  function nowHTML(n) {
    const b = n.best;
    return `<p class="guide-say">${n.say}</p>` +
      (b ? `<h3>${n.mine ? "Try this" : "Meanwhile"}</h3><div class="guide-best">${icon(b.icon)}<div><b>${b.name}</b><p>${b.why}</p>${b.how ? `<p class="guide-how">${b.how}</p>` : ""}</div></div>` : "") +
      (n.secret ? `<button type="button" class="btn-secondary guide-hold" data-guide="hold" data-k="guide-hold">Hold to look</button><div class="guide-secret" hidden>${n.secret}</div>` : "") +
      (n.also && n.also.length ? `<h3>You can also</h3>${items(n.also)}` : "") +
      (n.not && n.not.length ? `<h3>Not now</h3>${items(n.not, "guide-not")}` : "");
  }

  /* ---------- drawing ---------- */
  // only when it changed; keeps the place in the list and the keyboard's button
  function put(el, text) {
    if (el._guide === text) return;
    const f = document.activeElement, k = f && f.dataset && el.contains(f) ? f.dataset.k : null, top = el.scrollTop;
    el._guide = text;
    el.innerHTML = text;
    el.scrollTop = top;
    const again = k && el.querySelector(`[data-k="${k}"]`);
    if (again) again.focus({ preventScroll: true });
  }
  function news(text) { if (newsBox.textContent !== text) newsBox.textContent = text; }
  function render() {
    const n = read(), mine = !!(n && n.mine);
    if (!n && tab === "now") tab = "goal";
    if (!mine) news("");
    else if (!wasMine) news(tab === "now" ? "It’s your move now." : "It’s your move now. See “What now?”.");
    else if (n.say !== lastSay && tab === "now") news("This has just changed.");
    if (mine && !wasMine) since = Date.now();
    wasMine = mine;
    lastSay = n ? n.say : "";
    if (n && tab === "now") seen = n;
    put(tabsBox, TABS.filter(t => n || t[0] !== "now").map(([id, name]) =>
      `<button type="button" role="tab" id="guide-tab-${id}" data-gtab="${id}" data-k="guide-tab-${id}" aria-controls="guide-body" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}">${name}</button>`).join(""));
    body.setAttribute("aria-labelledby", "guide-tab-" + tab);
    put(body, tab === "now" ? nowHTML(n) : html(tab));
    secret();   // not part of the text above, so holding never redraws
    if (cfg.clock) {
      const s = cfg.clock();
      overlay.querySelector("[data-clock]").textContent = s === null || s === undefined ? "" : String(s);
    }
  }
  function show(id) {
    if (tab === id) return;
    tab = id;
    news("");
    render();
    body.scrollTop = 0;
  }

  /* ---------- open and close ---------- */
  function nudge(on) {
    button.classList.toggle("nudge", on);
    button.setAttribute("aria-label", on ? "Need help?" : "Help");
  }
  function open() {
    if (isOpen) return;
    opener = document.activeElement;
    const n = read();
    isOpen = true;
    tab = n ? "now" : "goal";
    seen = null;
    holding = false;
    wasMine = !!(n && n.mine);
    lastSay = n ? n.say : "";
    nudge(false);
    news("");
    overlay.classList.add("active");
    document.body.classList.add("guide-open");
    // everything behind is out of reach: the focus stays inside
    inert = Array.from(document.body.children).filter(el => el !== overlay && !el.inert);
    inert.forEach(el => { el.inert = true; });
    render();
    body.scrollTop = 0;
    const first = tabsBox.querySelector('[aria-selected="true"]');
    if (first) first.focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    holding = false;
    overlay.classList.remove("active");
    document.body.classList.remove("guide-open");
    inert.forEach(el => { el.inert = false; });
    inert = [];
    tapped = Date.now();
    const back = opener && opener !== document.body && opener.isConnected ? opener : button;
    back.focus({ preventScroll: true });
    if (document.activeElement !== back) button.focus({ preventScroll: true });   // it was in a window that has closed meanwhile
    if (cfg.closed) cfg.closed(seen);
  }
  function secret() {
    const box = body.querySelector(".guide-secret");
    if (box) box.hidden = !holding;
    return box;
  }
  // a finger on the button can't scroll: what it asks for comes into view, and letting go puts the list back
  function hold(on) {
    if (on === holding) return;
    holding = on;
    if (on) heldAt = body.scrollTop;
    const box = secret();
    if (!on) body.scrollTop = heldAt;
    else if (box) body.scrollTop += Math.max(0, box.getBoundingClientRect().bottom + 8 - body.getBoundingClientRect().bottom);
  }

  function setup(config) {
    cfg = config;
    button = document.createElement("button");
    button.type = "button";
    button.id = "guide-help";
    button.className = "nav-btn nav-help";
    button.textContent = "Help";
    button.setAttribute("aria-label", "Help");
    button.setAttribute("aria-haspopup", "dialog");
    const nav = document.querySelector(".nav-controls") || document.querySelector(".top-navbar") || document.body;
    nav.insertBefore(button, nav.querySelector('a[href="index.html"]'));
    overlay = document.createElement("div");
    overlay.className = "modal-overlay guide-overlay";
    overlay.innerHTML = `<div class="modal-card panel guide-card" role="dialog" aria-modal="true" aria-labelledby="guide-title">` +
      `<div class="guide-head"><h2 id="guide-title" class="wordmark">${cfg.name} help</h2><span data-clock role="timer"></span><button type="button" class="btn-text" data-guide="close">Close</button></div>` +
      `<div class="guide-tabs" role="tablist"></div><p class="guide-news" role="status"></p><div id="guide-body" class="guide-body" role="tabpanel" tabindex="0"></div></div>`;
    document.body.appendChild(overlay);
    tabsBox = overlay.querySelector(".guide-tabs");
    newsBox = overlay.querySelector(".guide-news");
    body = overlay.querySelector(".guide-body");

    button.addEventListener("click", open);
    overlay.addEventListener("click", e => {
      if (e.target === overlay || e.target.closest('[data-guide="close"]')) return close();
      const t = e.target.closest("[data-gtab]");
      if (t) show(t.dataset.gtab);
    });
    overlay.addEventListener("pointerdown", e => { if (e.target.closest('[data-guide="hold"]')) hold(true); });
    overlay.addEventListener("contextmenu", e => { if (e.target.closest('[data-guide="hold"]')) e.preventDefault(); });
    for (const way of ["pointerup", "pointercancel", "keyup", "blur"]) window.addEventListener(way, () => { if (holding) hold(false); });
    const touched = () => { tapped = Date.now(); if (!isOpen && button) nudge(false); };
    document.addEventListener("pointerdown", touched, true);
    document.addEventListener("keydown", e => {
      touched();
      if (!isOpen) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return close(); }
      const at = e.target && e.target.closest ? e.target : null;
      if (at && at.closest('[data-guide="hold"]') && (e.key === " " || e.key === "Enter")) { e.preventDefault(); return hold(true); }
      if (at && at.closest("[data-gtab]") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        const list = Array.from(tabsBox.querySelectorAll("[data-gtab]")).map(t => t.dataset.gtab);
        show(list[(list.indexOf(tab) + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length]);
        tabsBox.querySelector('[aria-selected="true"]').focus();
        e.preventDefault();
      }
    }, true);
    setInterval(() => {
      if (isOpen) return render();
      const mine = myMove();
      if (mine && !wasMine) since = Date.now();
      wasMine = mine;
      nudge(mine && Date.now() - Math.max(since, tapped) >= IDLE_MS);
    }, 1000);
  }

  return { setup, html, open, close, refresh: () => { if (isOpen) render(); } };
})();
