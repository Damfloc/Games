/* The pictures of Imposter, in the style of an old travel poster: a grand hotel in the mountains with one guest at each window.
   The guests are drawings in img/imposter/guests (1 to 16, and the same sixteen in other clothes with a "b"); everything round them
   is in img/imposter too. This file only puts them together.
   Guests are handed out by seat, never by role: see charOf() in imposter.html. A lit window means "this one": whoever is speaking,
   the person you point at yourself, and the imposter only once the votes are counted. */
const ImpArt = (() => {
  // What is behind each guest, so nobody disappears into their own hat
  const TINTS = ["#e9a15f", "#d95f4b", "#4f8a86", "#8fa7b0", "#c78a9a", "#7d6a9c", "#d98a5c", "#5e8f86",
                 "#7d6a9c", "#5b8a9c", "#c98a94", "#e0a860", "#cf7560", "#6f7fa6", "#4f8a86", "#b5607a"];
  const tint = i => TINTS[(i % 16 + (i % 32 > 15 ? 5 : 0)) % 16];
  const src = i => `img/imposter/guests/${i % 16 + 1}${i % 32 > 15 ? "b" : ""}.svg`;
  const face = i => `<img src="${src(i)}" alt="" width="700" height="870" draggable="false">`;
  const win = (i, cls = "", style = "") => `<span class="win ${cls}"${style ? ` style="${style}"` : ""}><span class="pane" style="background-color:${tint(i)}">${face(i)}</span></span>`;
  const EMPTY = `<span class="win shut"></span>`;
  // Somebody in a list: the same window, small
  const coin = i => i === null ? `<span class="coin"></span>` : `<span class="coin" style="background-color:${tint(i)}">${face(i)}</span>`;

  /* ---------- The big pictures. people: [{ i, up, away, imp }] with i the guest, up whoever is speaking, imp only once the vote is counted.
     A set is 360 by 270; everything in it is placed in hundredths, so it grows with the screen ---------- */
  const at = (x, y, w) => `left:${(x / 3.6).toFixed(2)}%;top:${(y / 2.7).toFixed(2)}%;width:${(w / 3.6).toFixed(2)}%`;
  // As large as they fit in a box, in rows
  function rows(n, x, y, w, h, most = 96) {
    let best = null;
    for (let c = 1; c <= n; c++) {
      const r = Math.ceil(n / c), s = Math.min(most, (w - (c - 1) * 5) / c, (h - (r - 1) * 5) / r / 1.402);
      if (!best || s > best.s + .01) best = { c, r, s };
    }
    const { c, r, s } = best, gx = Math.min(16, (w - c * s) / (c + 1)), gy = Math.min(14, (h - r * s * 1.402) / (r + 1));
    return Array.from({ length: n }, (_, k) => {
      const row = Math.floor(k / c), inRow = row === r - 1 ? n - row * c : c;
      return [x + w / 2 + (k % c - (inRow - 1) / 2) * (s + gx) - s / 2, y + h / 2 + (row - (r - 1) / 2) * (s * 1.402 + gy) - s * .701, s];
    });
  }
  const put = (p, [x, y, s], cls = "") => win(p.i, `spot ${cls}`, at(x, y, s));
  const beams = cls => `<svg class="beams ${cls}" viewBox="0 0 360 270" aria-hidden="true"><path class="beam" d="M22 300-40-60H80L38 300z"/><path class="beam two" d="M338 300 280-60H400L322 300z"/></svg>`;

  // Talking: whoever has the floor stands at the big window, with the one before and the one after next to them
  function talk(people) {
    const n = people.length, k = Math.max(0, people.findIndex(p => p.up)), side = d => n > 2 || (n > 1 && d > 0) ? people[(k + d + n) % n] : null;
    const small = p => p ? win(p.i, p.away ? "is-away" : "") : EMPTY;
    return small(side(-1)) + win(people[k].i, "lit") + small(side(1));
  }
  // The light is out, and in the dark all shapes are the same color
  const count = people => `<span class="roof dark"></span><span class="wall dark"></span>` + people.map((p, k, all) => put(p, (count.at = k ? count.at : rows(all.length, 12, 62, 336, 200))[k], "dark")).join("") + beams("search");
  // Caught: every light in the street on one window
  function caught(people) {
    const bad = people.find(p => p.imp) || people[0], rest = people.filter(p => p !== bad), half = Math.ceil(rest.length / 2);
    const left = rows(half, 8, 62, 108, 200, 66), right = rows(Math.max(1, rest.length - half), 244, 62, 108, 200, 66);
    return `<span class="roof"></span><span class="wall"></span>${beams("found")}` + rest.map((p, k) => put(p, k < half ? left[k] : right[k - half])).join("") +
      put(bad, [119, 64, 122], "lit") + `<svg class="mask" style="${at(149, 227, 62)}" viewBox="0 0 56 36" aria-hidden="true"><path d="M4 8Q0 2 1 0M52 8q4-6 3-8" fill="none" stroke="#8e2738" stroke-width="2.400"/><path d="M3 8q12-6 25 0 13-6 25 0 1 20-14 21-7 0-11-8-4 8-11 8Q2 28 3 8z" fill="#fbe9cc"/><path d="M28 8q13-6 25 0 1 20-14 21-7 0-11-8z" fill="#d3a98a"/><path d="M9 14q8-5 14 3-8 5-14-3zM47 14q-8-5-14 3 8 5 14-3z" fill="#2a1030"/><path d="M28 5l3 5-3 5-3-5z" fill="#c23b3f"/></svg>`;
  }
  // Got away: on the night train, with the hotel getting smaller
  const away = people => `<span class="ride"><span class="seat">${face((people.find(p => p.imp) || people[0]).i)}</span><img class="train" src="img/imposter/carriage.svg" alt="" onload="this.parentNode.classList.add('in')"></span>`;
  // The opening: four guests, and one you only see against the light
  const hero = () => [[1], [8], [0, "lit unknown"], [12], [4]].map(([i, cls]) => win(i, cls)).join("");

  const KEYHOLE = `<svg viewBox="0 0 80 100" aria-hidden="true"><path d="M40 2 56 9q18 2 18 18-6 20 0 40 1 17-18 21L40 99 24 88Q5 84 6 67q6-20 0-40Q6 11 24 9z" fill="#5a3410"/><path d="M40 0 56 7q18 2 18 18-6 20 0 40 1 17-18 21L40 97 24 86Q5 82 6 65q6-20 0-40Q6 9 24 7z" fill="#e0a544"/><path d="M40 0 24 7Q6 9 6 25q6 20 0 40-1 17 18 21l5 3Q14 60 20 34 24 12 40 0z" fill="#ffe9a8"/><path d="M40 11 53 17q12 1 12 12-5 16 0 32 0 11-12 14L40 85 27 75Q15 72 15 61q5-16 0-32 0-11 12-12z" fill="none" stroke="#a3702a" stroke-width="1.800"/><circle cx="40" cy="38" r="12.500" fill="#2a1030"/><path d="M34 45h12l5 25H29z" fill="#2a1030"/><path d="M40 25.500a12.500 12.500 0 0 1 6 23.500l4.500 21H40z" fill="#14061a"/><circle cx="40" cy="6" r="2" fill="#a3702a"/><circle cx="40" cy="91" r="2" fill="#a3702a"/></svg>`;
  const CHECK = `<svg class="check" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10.500 4 4L16 6" fill="none" stroke="currentColor" stroke-width="3"/></svg>`;

  return { win, coin, talk, count, caught, away, hero, src, EMPTY, KEYHOLE, CHECK };
})();
