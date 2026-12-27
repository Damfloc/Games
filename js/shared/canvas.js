/**
 * Shared drawing canvas + toolbar (Pictionary, Draw Telephone)
 *
 * Strokes are stored resolution-independent so a drawing looks the same on any screen:
 *   stroke = { c: colourIndex (-1 = eraser), w: sizeIndex, p: [x0, y0, x1, y1, ...] }
 * with every coordinate an integer 0..1000 (a normalised 0-1 position times 1000).
 * Pen width is a fraction of the canvas width, so it scales with the canvas too.
 *
 * Wire format (compact): strokes serialise to [[c, w, [pts...]], ...].
 * Live ops (used for streaming a drawing as it happens):
 *   {t:'b', c, w, p:[x,y,..]}  begin a stroke      {t:'a', p:[x,y,..]}  append points
 *   {t:'u'}                    undo last stroke    {t:'x'}              clear
 *
 * API:
 *   const dc = DrawCanvas.create(container, {
 *     aspect: 0.75,            // height / width
 *     editable: false,         // can this user draw?
 *     toolbar: true,           // build colours / sizes / eraser / undo / clear under the canvas
 *     onOps: (ops) => {},      // local ops, batched every batchMs (default 50). Omit for no streaming.
 *     batchMs: 50
 *   });
 *   dc.wrap                    the canvas wrapper element (position:relative, for overlays)
 *   dc.setEditable(bool)       enable drawing + show/hide the toolbar
 *   dc.applyOp(op)             apply a remote op
 *   dc.getStrokes() / dc.setStrokes(list)      raw stroke objects
 *   dc.serialize() / dc.load(wireArray)        compact wire format
 *   dc.undo() / dc.clear()     local undo / clear (emits ops)
 *   dc.flush() / dc.isActive()  send queued ops now / is a stroke in progress or unsent
 *   (onOps may return false to say "not sent": the ops are kept and retried)
 *   dc.isEmpty()
 *   dc.replay({ms, onDone})    animate the current strokes being drawn; returns a cancel function
 *   dc.destroy()
 *   DrawCanvas.sanitize(wireArray) -> strokes     validate untrusted data
 *   DrawCanvas.createView(container, wireArray, {aspect}) -> read-only instance showing a drawing
 */
(function(global) {
  'use strict';

  const PALETTE = ['#111111', '#8e8e93', '#ff3b30', '#ff9500', '#ffd60a', '#30d158',
                   '#00c7be', '#0a84ff', '#5e5ce6', '#bf5af2', '#ff6fa8', '#8b5a2b'];
  const SIZES = [0.005, 0.011, 0.02, 0.038];   // fraction of canvas width
  const ERASER_MULT = 2.2;
  const MAX_PTS_PER_STROKE = 4000;             // floats of coordinates (x and y count separately)
  const MAX_STROKES = 600;
  const BG = '#ffffff';

  function injectStyles() {
    if (document.getElementById('dc-styles')) return;
    const st = document.createElement('style');
    st.id = 'dc-styles';
    st.textContent = `
      .dc-root { width: 100%; }
      .dc-wrap { position: relative; width: 100%; background: #fff; border-radius: 12px; overflow: hidden; touch-action: none;
        box-shadow: 0 0 0 1px rgba(255,255,255,0.12); }
      .dc-canvas { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; touch-action: none; }
      .dc-wrap.dc-edit .dc-canvas { cursor: crosshair; }
      .dc-tools { display: none; flex-direction: column; gap: 6px; margin-top: 8px; width: 100%; }
      .dc-root.dc-edit .dc-tools { display: flex; }
      .dc-colors { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
      .dc-sw { height: 28px; border-radius: 8px; border: 2px solid rgba(255,255,255,0.18); cursor: pointer; padding: 0; }
      .dc-sw.on { border-color: #fff; box-shadow: 0 0 0 2px #0a84ff; }
      .dc-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .dc-sizes { display: flex; gap: 4px; }
      .dc-btn { width: 40px; height: 40px; flex: 0 0 auto; border-radius: 10px; border: 1px solid rgba(255,255,255,0.14);
        background: rgba(255,255,255,0.08); color: #fff; font-size: 1.15rem; cursor: pointer; display: flex; align-items: center; justify-content: center; padding: 0; }
      .dc-btn:hover { background: rgba(255,255,255,0.16); }
      .dc-btn.on { background: rgba(10,132,255,0.3); border-color: #0a84ff; }
      .dc-size { width: 34px; }
      .dc-size i { display: block; border-radius: 50%; background: #fff; }
      .dc-spacer { flex: 1 1 auto; }
    `;
    document.head.appendChild(st);
  }

  function clampInt(v, lo, hi) {
    v = Math.round(Number(v));
    if (!isFinite(v)) return lo;
    return v < lo ? lo : v > hi ? hi : v;
  }

  function cleanPts(p) {
    const out = [];
    if (!Array.isArray(p)) return out;
    const n = Math.min(p.length - (p.length % 2), MAX_PTS_PER_STROKE);
    for (let i = 0; i < n; i++) out.push(clampInt(p[i], 0, 1000));
    return out;
  }

  function cleanStroke(s) {
    let c, w, p;
    if (Array.isArray(s)) { c = s[0]; w = s[1]; p = s[2]; }
    else if (s && typeof s === "object") { c = s.c; w = s.w; p = s.p; }
    else return null;
    const pts = cleanPts(p);
    if (pts.length < 2) return null;
    return { c: clampInt(c, -1, PALETTE.length - 1), w: clampInt(w, 0, SIZES.length - 1), p: pts };
  }

  function sanitize(list) {
    const out = [];
    if (!Array.isArray(list)) return out;
    for (let i = 0; i < list.length && out.length < MAX_STROKES; i++) {
      const s = cleanStroke(list[i]);
      if (s) out.push(s);
    }
    return out;
  }

  function create(container, opts) {
    opts = opts || {};
    injectStyles();
    const aspect = opts.aspect || 0.75;
    const batchMs = opts.batchMs || 50;
    const onOps = typeof opts.onOps === "function" ? opts.onOps : null;

    const root = document.createElement("div");
    root.className = "dc-root";
    const wrap = document.createElement("div");
    wrap.className = "dc-wrap";
    wrap.style.paddingBottom = (aspect * 100) + "%";
    const cv = document.createElement("canvas");
    cv.className = "dc-canvas";
    wrap.appendChild(cv);
    root.appendChild(wrap);
    container.appendChild(root);
    const ctx = cv.getContext("2d");

    let strokes = [];
    let editable = false;
    let color = 0, size = 1, eraser = false;
    let drawing = false;
    let activePointer = null;
    let lastX = -1, lastY = -1;
    let queue = [];
    let flushTimer = null;
    let replayCancel = null;
    let destroyed = false;
    let replayDraw = null;   // while a replay runs: repaints only the strokes replayed so far
    let sized = false;       // has the canvas ever been measured? (until then nothing is painted)
    let dirty = false;       // strokes changed while we could not paint: repaint on next resize
    let retryTimer = null;

    // ----- rendering -----
    function strokeColor(s) { return s.c < 0 ? BG : PALETTE[s.c]; }
    function strokeWidth(s) {
      const w = SIZES[s.w] * cv.width * (s.c < 0 ? ERASER_MULT : 1);
      return Math.max(w, 1.5);
    }

    // Draw points [fromPt .. end] of a stroke (fromPt is a point index; segment starts at fromPt-1 when possible)
    function paint(s, fromPt) {
      const n = s.p.length / 2;
      if (!n) return;
      if (!cv.width || !sized) { dirty = true; return; }
      const sx = cv.width / 1000, sy = cv.height / 1000;
      const col = strokeColor(s), lw = strokeWidth(s);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = lw;
      if (n === 1) {
        ctx.beginPath(); ctx.arc(s.p[0] * sx, s.p[1] * sy, lw / 2, 0, Math.PI * 2); ctx.fill();
        return;
      }
      const st = Math.max(1, fromPt);
      ctx.beginPath();
      ctx.moveTo(s.p[(st - 1) * 2] * sx, s.p[(st - 1) * 2 + 1] * sy);
      for (let i = st; i < n; i++) ctx.lineTo(s.p[i * 2] * sx, s.p[i * 2 + 1] * sy);
      ctx.stroke();
    }

    function redraw(list) {
      if (!cv.width || !sized) { dirty = true; return; }
      if (!list && replayDraw) { replayDraw(); return; }
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, cv.width, cv.height);
      (list || strokes).forEach(s => paint(s, 1));
    }

    function resize() {
      if (destroyed) return;
      const r = wrap.getBoundingClientRect();
      if (!r.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width * dpr));
      const h = Math.max(1, Math.round(r.width * aspect * dpr));
      const first = !sized;
      sized = true;
      if (cv.width === w && cv.height === h) { if (dirty || first) { dirty = false; redraw(); } return; }
      cv.width = w; cv.height = h;
      dirty = false;
      redraw();
    }
    let ro = null;
    if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(resize); ro.observe(wrap); }
    window.addEventListener("resize", resize);
    requestAnimationFrame(resize);

    // ----- ops -----
    function applyOp(op) {
      if (!op || typeof op !== "object") return;
      if (op.t === "b") {
        const s = cleanStroke({ c: op.c, w: op.w, p: op.p && op.p.length ? op.p : [0, 0] });
        if (!s) return;
        let dropped = false;
        while (strokes.length >= MAX_STROKES) { strokes.shift(); dropped = true; }
        strokes.push(s);
        if (dropped) redraw(); else paint(s, 1);
      } else if (op.t === "a") {
        const s = strokes[strokes.length - 1];
        if (!s) return;
        const add = cleanPts(op.p);
        if (!add.length || s.p.length + add.length > MAX_PTS_PER_STROKE) return;
        const from = s.p.length / 2;
        for (let i = 0; i < add.length; i++) s.p.push(add[i]);
        paint(s, from);
      } else if (op.t === "u") {
        strokes.pop();
        redraw();
      } else if (op.t === "x") {
        strokes = [];
        redraw();
      }
    }

    function flush() {
      if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
      if (!queue.length || !onOps) { queue = []; return; }
      const merged = [];
      queue.forEach(op => {
        const last = merged[merged.length - 1];
        // merge consecutive point appends, but never beyond the per-stroke point cap
        if (op.t === "a" && last && (last.t === "a" || last.t === "b") && last.p.length + op.p.length <= MAX_PTS_PER_STROKE) last.p = last.p.concat(op.p);
        else merged.push({ t: op.t, c: op.c, w: op.w, p: op.p ? op.p.slice() : undefined });
      });
      const keep = queue;
      queue = [];
      merged.forEach(o => { if (o.c === undefined) { delete o.c; delete o.w; } if (o.p === undefined) delete o.p; });
      let ok = true;
      try { ok = onOps(merged) !== false; } catch (e) { ok = false; }
      if (!ok && !destroyed) {
        // sending failed: keep the ops (in order, ahead of anything queued meanwhile) and retry shortly
        queue = keep.concat(queue);
        if (queue.length > 5000) queue = queue.slice(queue.length - 5000);
        if (!retryTimer) retryTimer = setTimeout(() => { retryTimer = null; flush(); }, 500);
      }
    }

    function localOp(op, immediate) {
      applyOp(op);
      if (!onOps) return;
      queue.push(op);
      if (immediate) flush();
      else if (!flushTimer) flushTimer = setTimeout(flush, batchMs);
    }

    // ----- pointer input -----
    function pos(e) {
      const r = cv.getBoundingClientRect();
      const x = clampInt(((e.clientX - r.left) / r.width) * 1000, 0, 1000);
      const y = clampInt(((e.clientY - r.top) / r.height) * 1000, 0, 1000);
      return [x, y];
    }

    function onDown(e) {
      if (!editable || drawing) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      activePointer = e.pointerId;
      drawing = true;
      const [x, y] = pos(e);
      lastX = x; lastY = y;
      localOp({ t: "b", c: eraser ? -1 : color, w: size, p: [x, y] }, false);
    }

    function onMove(e) {
      if (!drawing || e.pointerId !== activePointer) return;
      e.preventDefault();
      const evs = (typeof e.getCoalescedEvents === "function" && e.getCoalescedEvents()) || [];
      const list = evs.length ? evs : [e];
      const add = [];
      list.forEach(ev => {
        const [x, y] = pos(ev);
        const dx = x - lastX, dy = y - lastY;
        if (dx * dx + dy * dy < 2) return;
        add.push(x, y);
        lastX = x; lastY = y;
      });
      if (add.length) appendLocal(add);
    }

    // Append points to the active stroke; when it hits the point cap, end it and
    // continue seamlessly in a new stroke (same colour/width) from the last point.
    function appendLocal(add) {
      let guard = 0;
      while (add.length && guard++ < 1000) {
        const s = strokes[strokes.length - 1];
        if (!s) return;
        let room = MAX_PTS_PER_STROKE - s.p.length;
        room -= room % 2;
        if (room <= 0) {
          localOp({ t: "b", c: s.c, w: s.w, p: [s.p[s.p.length - 2], s.p[s.p.length - 1]] }, false);
          continue;
        }
        const take = add.length <= room ? add : add.slice(0, room);
        add = add.length <= room ? [] : add.slice(room);
        localOp({ t: "a", p: take }, false);
      }
    }

    function endStroke() {
      if (!drawing) return;
      drawing = false;
      activePointer = null;
      flush();
    }

    function onUp(e) {
      if (!drawing || (e && e.pointerId !== activePointer)) return;
      drawing = false;
      activePointer = null;
      flush();
    }

    cv.addEventListener("pointerdown", onDown);
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerup", onUp);
    cv.addEventListener("pointercancel", onUp);
    cv.addEventListener("lostpointercapture", onUp);
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("touchstart", e => { if (editable) e.preventDefault(); }, { passive: false });

    // ----- toolbar -----
    const api = {};
    let tools = null;
    function buildToolbar() {
      tools = document.createElement("div");
      tools.className = "dc-tools";
      const colors = document.createElement("div");
      colors.className = "dc-colors";
      PALETTE.forEach((hex, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "dc-sw"; b.style.background = hex;
        b.setAttribute("aria-label", ["Black", "Gray", "Red", "Orange", "Yellow", "Green", "Teal", "Blue", "Indigo", "Purple", "Pink", "Brown"][i] || "Color " + (i + 1));
        b.addEventListener("click", () => { color = i; eraser = false; refreshTools(); });
        colors.appendChild(b);
      });
      const row = document.createElement("div");
      row.className = "dc-row";
      const sizes = document.createElement("div");
      sizes.className = "dc-sizes";
      SIZES.forEach((f, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "dc-btn dc-size";
        b.setAttribute("aria-label", "Brush size " + (i + 1));
        const dot = document.createElement("i");
        const d = 4 + i * 4;
        dot.style.width = d + "px"; dot.style.height = d + "px";
        b.appendChild(dot);
        b.addEventListener("click", () => { size = i; refreshTools(); });
        sizes.appendChild(b);
      });
      const er = document.createElement("button");
      er.type = "button"; er.className = "dc-btn dc-eraser"; er.textContent = "🧽";
      er.setAttribute("aria-label", "Eraser"); er.title = "Eraser";
      er.addEventListener("click", () => { eraser = !eraser; refreshTools(); });
      const un = document.createElement("button");
      un.type = "button"; un.className = "dc-btn"; un.textContent = "↩️";
      un.setAttribute("aria-label", "Undo"); un.title = "Undo";
      un.addEventListener("click", () => api.undo());
      const cl = document.createElement("button");
      cl.type = "button"; cl.className = "dc-btn"; cl.textContent = "🗑️";
      cl.setAttribute("aria-label", "Clear"); cl.title = "Clear";
      cl.addEventListener("click", () => api.clear());
      row.appendChild(sizes);
      const sp = document.createElement("div"); sp.className = "dc-spacer";
      row.appendChild(sp);
      row.appendChild(er); row.appendChild(un); row.appendChild(cl);
      tools.appendChild(colors);
      tools.appendChild(row);
      root.appendChild(tools);
      refreshTools();
    }

    function refreshTools() {
      if (!tools) return;
      tools.querySelectorAll(".dc-sw").forEach((b, i) => b.classList.toggle("on", !eraser && i === color));
      tools.querySelectorAll(".dc-size").forEach((b, i) => b.classList.toggle("on", i === size));
      const er = tools.querySelector(".dc-eraser");
      if (er) er.classList.toggle("on", eraser);
    }

    if (opts.toolbar) buildToolbar();

    // ----- public API -----
    api.wrap = wrap;
    api.root = root;
    api.setEditable = function(v) {
      editable = !!v;
      root.classList.toggle("dc-edit", editable);
      wrap.classList.toggle("dc-edit", editable);
      if (!editable) { drawing = false; activePointer = null; flush(); }
    };
    api.isEditable = () => editable;
    api.flush = flush;
    api.isActive = () => drawing || queue.length > 0;
    api.applyOp = applyOp;
    api.getStrokes = () => strokes;
    api.setStrokes = function(list) {
      if (replayCancel) replayCancel();
      strokes = sanitize(list);
      redraw();
    };
    api.serialize = () => strokes.map(s => [s.c, s.w, s.p]);
    api.load = api.setStrokes;
    api.undo = function() { endStroke(); if (strokes.length) localOp({ t: "u" }, true); };
    api.clear = function() { endStroke(); if (strokes.length) localOp({ t: "x" }, true); };
    api.isEmpty = () => strokes.length === 0;
    api.redraw = () => { resize(); redraw(); };
    api.replay = function(o) {
      o = o || {};
      if (replayCancel) replayCancel();
      const list = strokes.map(s => ({ c: s.c, w: s.w, p: s.p.slice() }));
      let total = 0;
      list.forEach(s => { total += s.p.length / 2; });
      const ms = o.ms || 3000;
      const t0 = performance.now();
      let raf = 0, stopped = false;
      const keep = strokes;
      let shown = 0;
      function drawFrame() {
        let budget = shown;
        ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
        for (let i = 0; i < list.length && budget > 0; i++) {
          const n = list[i].p.length / 2;
          const take = Math.min(n, budget);
          budget -= take;
          paint({ c: list[i].c, w: list[i].w, p: list[i].p.slice(0, take * 2) }, 1);
        }
      }
      replayDraw = drawFrame;
      drawFrame();
      function frame(now) {
        if (stopped || destroyed) return;
        const frac = Math.min(1, (now - t0) / ms);
        shown = Math.floor(total * frac);
        drawFrame();
        if (frac < 1) raf = requestAnimationFrame(frame);
        else { replayCancel = null; replayDraw = null; redraw(keep); if (o.onDone) o.onDone(); }
      }
      raf = requestAnimationFrame(frame);
      replayCancel = function() { stopped = true; cancelAnimationFrame(raf); replayCancel = null; replayDraw = null; redraw(); };
      return replayCancel;
    };
    api.destroy = function() {
      destroyed = true;
      if (replayCancel) replayCancel();
      if (flushTimer) clearTimeout(flushTimer);
      if (retryTimer) clearTimeout(retryTimer);
      if (ro) ro.disconnect();
      window.removeEventListener("resize", resize);
      if (root.parentNode) root.parentNode.removeChild(root);
    };

    api.setEditable(!!opts.editable);
    return api;
  }

  function createView(container, wireStrokes, opts) {
    const dc = create(container, { aspect: (opts && opts.aspect) || 0.75, editable: false, toolbar: false });
    dc.setStrokes(wireStrokes || []);
    return dc;
  }

  global.DrawCanvas = {
    create, createView, sanitize,
    PALETTE, SIZES,
    MAX_STROKES, MAX_PTS_PER_STROKE
  };
})(typeof window !== "undefined" ? window : this);
