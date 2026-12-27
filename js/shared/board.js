/* ==========================================================================
   BOARD.JS: a board you can move and zoom. Load css/board.css and this file, then call once per board:

     <div id="map"><div></div></div>          #map is the window you see: the PAGE gives it a width AND a height.
     const board = makeBoard(map, { width, height, min, max, label, onTap });

   Draw inside the single child (innerHTML as often as you like; keep the child itself, never set map.innerHTML).
   Draw in board units, 1px = 1 unit, from the child's top left corner: HTML with position:absolute, or an <svg>
   without viewBox (it fills the child and shows what is outside it, also at negative coordinates).

   width, height  size of the board in units
   min, max       zoom limits in screen px per unit (optional; "whole board" is always allowed; max: 4 x whole)
   label          name of the board for screen readers
   onTap(x, y, target)  a tap, in board units, with the element under it. Never after a drag or pinch, and a
                  double tap that zooms is not a tap, so a tap on bare board arrives 0.3 s later. Buttons,
                  links, [role=button] and [tabindex] elements arrive at once and also get their normal click:
                  handle them in onTap or in a click listener, not both.

   board.show(x, y, w, h, quick)  bring this rectangle into view (quick = no animation). Does nothing if the
                  person moved the board in the last 6 s or, once you use release(), since the last release().
   board.release()     call when a new turn begins: show() works again
   board.whole(quick)  show the whole board
   board.size(x, y, w, h)  the board now covers this rectangle (x, y may be negative). Nothing on screen moves:
                  call show() or whole() afterwards if something new should be seen.
   board.scale()       screen px per unit now

   The buttons sit in a strip at the bottom of the window; the board is fitted above them.
   ========================================================================== */
(function (global) {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const CONTROL = "a, button, input, select, textarea, label, summary, [role=button], [tabindex]";
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const now = () => performance.now();
  let keyAt = 0, pointerAt = 0; // to tell keyboard focus from the focus a click gives
  addEventListener("keydown", () => (keyAt = now()), true);
  addEventListener("pointerdown", () => (pointerAt = now()), true);
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

  function makeBoard(el, opts) {
    if (el.boardApi) return el.boardApi;
    const board = el.firstElementChild || el.appendChild(document.createElement("div"));
    const bar = el.appendChild(document.createElement("div"));
    bar.className = "board-bar";
    bar.innerHTML = `<button type="button" data-board="out" aria-label="Zoom out">${icon("M5 12h14")}</button>` +
      `<button type="button" data-board="in" aria-label="Zoom in">${icon("M5 12h14M12 5v14")}</button>` +
      `<button type="button" data-board="whole">Whole board</button>`;
    el.classList.add("board-window");
    board.classList.add("board-content");
    el.tabIndex = 0;
    el.setAttribute("role", "group");
    el.setAttribute("aria-label", opts.label || "Game board");

    let box = { x: 0, y: 0, w: opts.width, h: opts.height };
    let W = 0, H = 0, aw = 0, ah = 0;   // the window, and the part of it above the buttons
    let s = 1, tx = 0, ty = 0;          // screen = t + units * s
    let atWhole = true, mid = null;     // what to keep when the window changes size
    let hand = null, turns = false;     // when the person last moved it; release() is in use

    const fitAll = () => Math.min(aw / box.w, ah / box.h);
    const top = () => opts.max || fitAll() * 4;
    const wholeScale = () => Math.min(fitAll(), top());
    const floor = () => Math.min(opts.min || Infinity, wholeScale());
    const fits = () => box.w * s <= aw + 1 && box.h * s <= ah + 1;
    const live = () => new DOMMatrix(getComputedStyle(board).transform); // also halfway through a smooth move
    // Where the board's near edge may be: centred if it fits, otherwise no gap at either side
    const range = (len, room) => (len <= room ? [(room - len) / 2, (room - len) / 2] : [room - len, 0]);
    const settled = (t, start, size, room) => clamp(t + start * s, ...range(size * s, room)) - start * s;
    // A drag never jumps: from outside the range (after size()) it can only come back
    const dragged1 = (t, d, start, size, room) => {
      const at = t + start * s, [lo, hi] = range(size * s, room);
      return clamp(at + d, Math.min(lo, at), Math.max(hi, at)) - start * s;
    };
    const settle = () => { tx = settled(tx, box.x, box.w, aw); ty = settled(ty, box.y, box.h, ah); };
    const remember = () => {
      atWhole = Math.abs(s - wholeScale()) < 1e-6;
      mid = { x: (aw / 2 - tx) / s, y: (ah / 2 - ty) / s, s };
    };

    function state() {
      el.style.touchAction = fits() ? "pan-x pan-y" : "none"; // one finger scrolls the page only if it all fits
      el.classList.toggle("board-movable", !fits());
      bar.children[0].setAttribute("aria-disabled", s <= floor() + 1e-6);
      bar.children[1].setAttribute("aria-disabled", s >= top() - 1e-6);
    }
    function draw(smooth) {
      const d = devicePixelRatio || 1; // whole device pixels keep lines sharp
      board.style.transition = smooth && !calm.matches ? "transform .3s ease" : "none";
      board.style.transform = `translate(${Math.round(tx * d) / d}px, ${Math.round(ty * d) / d}px) scale(${s})`;
      state();
    }
    function freeze() { // a finger or wheel stops a smooth move where it is
      if (!board.getAnimations || !board.getAnimations().length) return;
      const m = live();
      s = m.a; tx = m.e; ty = m.f;
      draw(false);
    }
    function fitWhole(smooth) {
      s = wholeScale();
      tx = aw / 2 - (box.x + box.w / 2) * s;
      ty = ah / 2 - (box.y + box.h / 2) * s;
      atWhole = true;
      draw(smooth);
    }
    function measure() {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return false;
      if (w === W && h === H) return true;
      W = aw = w; H = h;
      ah = Math.max(h - bar.offsetHeight - 12, h / 2);
      if (atWhole) fitWhole(false);
      else { // same middle, same zoom
        s = Math.max(mid.s, floor());
        tx = aw / 2 - mid.x * s;
        ty = ah / 2 - mid.y * s;
        settle();
        draw(false);
      }
      return true;
    }

    // ---- moves made by the person ----
    function pan(dx, dy, smooth) {
      const nx = dragged1(tx, dx, box.x, box.w, aw), ny = dragged1(ty, dy, box.y, box.h, ah);
      if (nx === tx && ny === ty) return;
      tx = nx; ty = ny; hand = now();
      remember(); draw(smooth);
    }
    // Zoom by k; what is at px,py stays there (or goes to qx,qy)
    function zoom(k, px = aw / 2, py = ah / 2, smooth = true, qx = px, qy = py) {
      const to = clamp(s * k, Math.min(floor(), s), Math.max(top(), s));
      if (to === s && qx === px && qy === py) return;
      tx = qx - (px - tx) * (to / s);
      ty = qy - (py - ty) * (to / s);
      s = to; hand = now();
      settle(); remember(); draw(smooth);
    }
    const wholeByHand = () => { hand = now(); fitWhole(true); };
    // Show a rectangle: keep the zoom if it looks comfortable, and do not move if it is already in view
    function bring(x, y, w, h, closer, smooth) {
      let to = s;
      if (w > 0 || h > 0) {
        const fit = Math.min(aw / w, ah / h);
        to = Math.min(s, .85 * fit);
        if (closer) to = Math.max(to, .4 * fit);
        to = clamp(to, Math.min(floor(), s), Math.max(top(), s));
      }
      const m = Math.min(aw, ah) * .04;
      if (to === s && tx + x * s >= m && tx + (x + w) * s <= aw - m && ty + y * s >= m && ty + (y + h) * s <= ah - m) return false;
      s = to;
      tx = aw / 2 - (x + w / 2) * s;
      ty = ah / 2 - (y + h / 2) * s;
      settle(); remember(); draw(smooth);
      return true;
    }

    // ---- fingers and mouse ----
    const fingers = new Map();
    let dragging = false, swallow = false, waiting = null, second = null;
    const local = (cx, cy) => {
      const r = el.getBoundingClientRect();
      return [cx - r.left - el.clientLeft, cy - r.top - el.clientTop];
    };
    function tap(hit) {
      if (opts.onTap) opts.onTap(hit.x, hit.y, hit.target.isConnected ? hit.target : document.elementFromPoint(hit.cx, hit.cy));
    }
    function flush() { if (second) tap(second); second = null; } // the first tap was not half of a double tap
    function startDrag() {
      dragging = swallow = true;
      flush();
      for (const id of fingers.keys()) try { el.setPointerCapture(id); } catch (e) { /* already gone */ }
    }
    el.addEventListener("pointerdown", e => {
      if (bar.contains(e.target) || e.button !== 0 || !measure()) return;
      if (e.isPrimary) { fingers.clear(); dragging = swallow = false; second = null; }
      freeze();
      const x = e.clientX, y = e.clientY;
      fingers.set(e.pointerId, { x, y, x0: x, y0: y, slop: e.pointerType === "mouse" ? 4 : 9 });
      if (e.isPrimary && waiting && Math.hypot(x - waiting.cx, y - waiting.cy) < 40) {
        clearTimeout(waiting.timer);
        second = waiting; waiting = null;
      }
      if (fingers.size > 1) startDrag();
    });
    addEventListener("pointermove", e => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      if (e.pointerType === "mouse" && !e.buttons) return end(e, true); // the release got lost
      if (!dragging) {
        if (Math.hypot(e.clientX - f.x0, e.clientY - f.y0) < f.slop) return;
        startDrag();
      }
      const [a, b] = fingers.values();
      const pair = () => [local((a.x + b.x) / 2, (a.y + b.y) / 2), Math.hypot(a.x - b.x, a.y - b.y) || 1];
      const before = b && pair(), ox = f.x, oy = f.y;
      f.x = e.clientX; f.y = e.clientY;
      if (!b) return pan(f.x - ox, f.y - oy);
      const after = pair();
      zoom(after[1] / before[1], ...before[0], false, ...after[0]);
    });
    function end(e, cancelled) {
      if (!fingers.delete(e.pointerId) || fingers.size) return;
      if (dragging) { setTimeout(() => (swallow = false)); return; }
      if (cancelled) return flush();
      const under = document.elementFromPoint(e.clientX, e.clientY);
      if (!under || !el.contains(under)) return flush();
      const [px, py] = local(e.clientX, e.clientY), m = live();
      const hit = { x: (px - m.e) / m.a, y: (py - m.f) / m.d, target: under, cx: e.clientX, cy: e.clientY };
      const control = under.closest(CONTROL);
      if (control !== el && el.contains(control)) { flush(); return tap(hit); }
      if (second && s < top() - 1e-6) { second = null; return zoom(2, px, py); }
      flush(); // no closer to go: two quick taps are two taps
      waiting = hit;
      hit.timer = setTimeout(() => { if (waiting === hit) waiting = null; tap(hit); }, 280);
    }
    addEventListener("pointerup", e => end(e, false));
    addEventListener("pointercancel", e => end(e, true));
    el.addEventListener("click", e => { // a drag that ends on a button is not a click
      if (swallow && !bar.contains(e.target)) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    // Two fingers are ours even where one finger may scroll the page
    el.addEventListener("touchmove", e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
    el.addEventListener("gesturestart", e => e.preventDefault());
    el.addEventListener("dragstart", e => e.preventDefault());
    el.addEventListener("scroll", () => (el.scrollLeft = el.scrollTop = 0));

    // ---- wheel, keys, buttons, focus ----
    let wheeled = -1e9, navAt = 0;
    el.addEventListener("wheel", e => {
      if (!measure()) return;
      freeze();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1);
      // ctrlKey is a trackpad pinch: small steps
      const k = Math.exp(-(e.ctrlKey ? clamp(dy, -25, 25) * .01 : clamp(dy, -300, 300) * .002));
      const can = k > 1 ? s < top() - 1e-6 : s > floor() + 1e-6;
      // At the end of the zoom, with the whole board in view, the page scrolls again
      if (!can && fits() && !e.ctrlKey && now() - wheeled > 400) return;
      e.preventDefault();
      if (can) { wheeled = now(); zoom(k, ...local(e.clientX, e.clientY), false); }
    }, { passive: false });
    el.addEventListener("keydown", e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, textarea, select") || !measure()) return;
      const step = Math.min(aw, ah) * .2;
      const arrow = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
      if (arrow) { if (fits()) return; pan(...arrow, true); }
      else if (e.key === "+" || e.key === "=") zoom(1.4);
      else if (e.key === "-" || e.key === "_") zoom(1 / 1.4);
      else if (e.key === "0") wholeByHand();
      else return;
      navAt = now();
      e.preventDefault();
    });
    bar.addEventListener("click", e => {
      const b = e.target.closest("button");
      if (!b || !measure()) return;
      if (b.dataset.board === "whole") wholeByHand();
      else zoom(b.dataset.board === "in" ? 1.5 : 1 / 1.5);
    });
    el.addEventListener("focusin", e => {
      // Not for a click, nor for focus the game restores after the person moved the board with the keys
      if (e.target === board || !board.contains(e.target) || pointerAt > keyAt || (navAt && navAt >= keyAt) || !measure()) return;
      const r = e.target.getBoundingClientRect(), [px, py] = local(r.left, r.top), m = live();
      if (bring((px - m.e) / m.a, (py - m.f) / m.d, r.width / m.a, r.height / m.d, false, true)) hand = now();
    });

    const resize = () => { board.style.width = box.w + "px"; board.style.height = box.h + "px"; };
    resize();
    measure();
    if (global.ResizeObserver) new ResizeObserver(measure).observe(el);
    else addEventListener("resize", measure);

    return (el.boardApi = {
      show(x, y, w, h, quick) {
        if (!measure() || fingers.size || (hand !== null && (turns || now() - hand < 6000))) return;
        bring(x, y, w, h, true, !quick);
      },
      whole(quick) {
        atWhole = true;
        W = 0; // fit again, now or when the window gets a size
        if (measure()) fitWhole(!quick);
      },
      size(x, y, w, h) {
        if (x === box.x && y === box.y && w === box.w && h === box.h) return;
        box = { x, y, w, h };
        resize();
        if (!measure()) { if (atWhole) W = 0; return; }
        // Only if the board is now out of sight does the view move
        const seen = (t, start, len, room) => Math.min(room, t + (start + len) * s) - Math.max(0, t + start * s) >= Math.min(48, len * s);
        if (!seen(tx, x, w, aw) || !seen(ty, y, h, ah)) return fitWhole(false);
        remember(); // no longer "the whole board": a resize must not refit it
        state();
      },
      release() { turns = true; hand = null; },
      scale: () => s,
    });
  }
  global.makeBoard = makeBoard;
})(window);
