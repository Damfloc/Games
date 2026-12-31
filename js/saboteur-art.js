/* ==========================================================================
   SABOTEUR-ART.JS: the drawings of saboteur.html, in pen and watercolour. The painted pieces are in img/saboteur/;
   the tunnels are cut here out of two of them (rock and sand), so that every exit is exact and the ground runs on
   from card to card. The page holds the pieces in its hidden <svg id="pieces"> under the ids used below.

   One card is 60 x 84 (5:7), its middle is the point it is drawn at.
     SaboteurArt.tunnels(list)   the mine: [{ x, y, exits: "NESW" part, joined, lit: side -> bool, v }] in board units.
                                 v: any whole number, for a slightly different line
     SaboteurArt.piece(id, x, y) one of the pieces, its middle at x, y
     SaboteurArt.load()          fetch what is not on the page yet. The same for everybody, whatever their role is
   ========================================================================== */
window.SaboteurArt = (() => {
  "use strict";
  const CW = 60, CH = 84;
  // The two walls of an arm: from the edge of the card along one wall, across the middle, along the other wall back to the edge
  const ARM = {
    N: "-12,-42 -10.5,-35 -11.6,-26 -13,-16 -11,0 11,0 12.5,-15 11.4,-25 10.5,-34 12,-42", E: "30,-12 21,-10.5 12,-13 0,-11 0,11 12,12.5 21,10 30,12",
    S: "12,42 13,35 11.6,25 10.5,16 11,0 -11,0 -12.5,15 -11,25 -10,34 -12,42", W: "-30,12 -22,13 -12,10.5 0,11 0,-11 -12,-12.5 -21,-10 -30,-12"
  };
  // An arm of a dead end: it stops at the fallen rock
  const STUB = {
    N: "-12,-42 -11,-34 -12,-25 -7,-19 0,-20 6,-17 11,-23 11,-33 12,-42", E: "30,-12 26,-11 22,-7 23,-1 21,5 23,10 30,12",
    S: "12,42 11,34 12,25 7,19 0,20 -6,17 -11,23 -11,33 -12,42", W: "-30,12 -26,11 -22,7 -23,1 -21,-5 -23,-10 -30,-12"
  };
  const HUB = "-12,-7 -6,-13 7,-12 13,-6 12,7 6,13 -8,12 -13,6";
  const points = s => s.split(" ").map(p => p.split(",").map(Number));
  const inside = (list, x, y) => {
    let yes = false;
    for (let i = 0, j = list.length - 1; i < list.length; j = i++) {
      const [a, b] = list[i], [c, d] = list[j];
      if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) yes = !yes;
    }
    return yes;
  };
  // All the same way round, so that pieces lying over each other fill up and never cancel out
  const turned = list => list.reduce((s, [x, y], i) => { const [a, b] = list[(i + 1) % list.length]; return s + x * b - a * y; }, 0) < 0 ? list.slice().reverse() : list;

  // A pen never draws a straight line: small steps, a little off. The ends at the edge of the card stay where they are
  function shaky(list, rnd, closed) {
    const out = [], n = list.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const [a, b] = list[i], [c, d] = list[(i + 1) % n], len = Math.hypot(c - a, d - b), steps = Math.max(1, Math.round(len / 3.6));
      out.push([a, b]);
      for (let k = 1; k < steps; k++) {
        const off = (rnd() - .5) * 1.15, t = k / steps;
        out.push([a + (c - a) * t + off * (b - d) / len, b + (d - b) * t + off * (c - a) / len]);
      }
    }
    if (!closed) out.push(list[n - 1]);
    return out;
  }

  const made = new Map();
  function shape(exits, joined, v) {
    const key = exits + joined + v % 4;
    if (made.has(key)) return made.get(key);
    let seed = 7 + (v % 4) * 97 + [...key].reduce((s, c) => s * 31 + c.charCodeAt(0) & 0xffff, 5);
    const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
    const parts = [...exits].map(side => ({ side, line: shaky(points((joined ? ARM : STUB)[side]), rnd) }));
    if (joined) parts.push({ side: "", line: shaky(points(HUB), rnd, true), closed: true });
    // hatching: short strokes up and to the right from every wall
    for (const p of parts) {
      p.hatch = [];
      const others = parts.filter(q => q !== p).map(q => q.line);
      for (let i = 0; i < p.line.length - 1; i++) {
        const [a, b] = p.line[i], [c, d] = p.line[i + 1], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 1.9));
        for (let k = 0; k < n; k++) {
          const x = a + (c - a) * k / n, y = b + (d - b) * k / n, l = 2.4 + rnd() * 3.6;
          if (others.some(o => inside(o, x, y)) || Math.abs(x) > 28 || Math.abs(y) > 40 || (joined && Math.abs(x) < 10 && Math.abs(y) < 10)) continue;
          p.hatch.push([x, y, Math.min(29, x + l), Math.max(-41, y - l)]);
        }
      }
    }
    made.set(key, parts);
    return parts;
  }

  const f = n => Math.round(n * 10) / 10;
  const path = (list, x, y, close) => list.map(([a, b], i) => (i ? "L" : "M") + f(a + x) + " " + f(b + y)).join("") + (close ? "z" : "");
  const box = (x, y, inset, r) => { const w = CW - 2 * inset - 2 * r, h = CH - 2 * inset - 2 * r; return `M${f(x - w / 2)} ${f(y - CH / 2 + inset)}h${w}a${r} ${r} 0 0 1 ${r} ${r}v${h}a${r} ${r} 0 0 1-${r} ${r}h-${w}a${r} ${r} 0 0 1-${r}-${r}v-${h}a${r} ${r} 0 0 1 ${r}-${r}z`; };

  function tunnels(list) {
    const d = { ground: "", wash: "", dark: "", darkFloor: "", on: "", floor: "", hatch: "", edge: "" };
    for (const c of list) {
      d.ground += box(c.x, c.y, 0, 4.5);
      d.edge += box(c.x, c.y, .8, 4);
      const parts = shape(c.exits, c.joined, c.v || 0), lit = c.lit || (() => true), any = [...c.exits].some(s => lit(s));
      for (const p of parts) {
        const on = p.side ? lit(p.side) : any, line = path(p.line, c.x, c.y, p.closed), full = path(turned(p.line), c.x, c.y, true);
        if (on) { d.wash += line; d.on += line; d.floor += full; } else { d.dark += line; d.darkFloor += full; }
        d.hatch += p.hatch.map(([a, b, e, g]) => `M${f(a + c.x)} ${f(b + c.y)}L${f(e + c.x)} ${f(g + c.y)}`).join("");
      }
    }
    const one = (cls, v, fill) => v ? `<path class="${cls}" d="${v}"${fill ? ` fill="url(#${fill})"` : ""}/>` : "";
    return one("ground", d.ground, "rock") + one("wash", d.wash) + one("wash near", d.wash) + one("wall off", d.dark) + one("floor off", d.darkFloor, "dusk") + one("wall", d.on) + one("floor", d.floor, "sand") + one("hatch", d.hatch) + one("edge", d.edge);
  }

  const piece = (id, x, y) => `<use href="#i-${id}" x="${x}" y="${y}"/>`;

  const NAMES = ["digger", "saboteur", "entrance", "peek", "peek-gold", "peek-stone", "face-digger", "face-saboteur", "win-gold", "win-cave", "helmet", "nugget"];
  let kept = [];   // held on to, so that the browser keeps them ready
  function load() {
    if (kept.length || typeof Image === "undefined") return;
    const wide = typeof matchMedia === "function" && matchMedia("(orientation: landscape)").matches ? "wide" : "tall";
    kept = NAMES.concat("bg-hill-" + wide, "bg-gallery-" + wide).map(k => { const i = new Image(); i.src = `img/saboteur/${k}.webp`; if (i.decode) i.decode().catch(() => {}); return i; });
  }
  return { CW, CH, tunnels, piece, load };
})();
