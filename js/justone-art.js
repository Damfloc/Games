/* The small drawings of Just One, as SVG text: the raccoon who runs the cafe and wipes the boards, the players' magnets,
   the string of lights that keeps the score, easels, cups and markers.
   The big scenes are files in img/just-one/: cafe.svg (the room), counter.svg (the bar under every page), bench.svg (the lobby table). */
const JustOneArt = (() => {
  const INK = "#14235c";
  const svg = (w, h, inside, cls) => `<svg viewBox="0 0 ${w} ${h}"${cls ? ` class="${cls}"` : ""} aria-hidden="true">${inside}</svg>`;
  const line = (d, c, w, more) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more || ""}/>`;
  const shape = (d, f, w) => `<path d="${d}" fill="${f}" stroke="${INK}" stroke-width="${w || 2.4}" stroke-linejoin="round"/>`;

  /* ---------- One magnet per seat: told apart by its picture as well as its color. The color is also their marker ---------- */
  const MARKS = [
    ["#c4322b", (c, d) => `<path d="M12 2.800l2.800 6 6.500.8-4.800 4.500 1.300 6.500L12 17.400l-5.800 3.200 1.300-6.500L2.700 9.600l6.500-.8z" fill="${c}" stroke="${c}" stroke-width="1.600" stroke-linejoin="round"/>`],
    ["#2350c4", (c, d) => `<path d="M18.500 17.500A9 9 0 1 1 11 2.800a7.400 7.400 0 0 0 7.500 14.700z" fill="${c}"/><circle cx="18" cy="6" r="1.700" fill="${c}"/>`],
    ["#12704a", (c, d) => `<path d="M4 20Q1 6 20.500 3.500 22 21 8 19z" fill="${c}"/><path d="M3 22Q8 13 15.500 8.500M9.500 14l.3-4.200M9 14.300l5.200.700" fill="none" stroke="${d}" stroke-width="1.600" stroke-linecap="round"/>`],
    ["#6f35a5", (c, d) => `<path d="M3 13.500C3 1.500 21 1.500 21 13.500q-1.500-1.800-3-1.800t-3 1.800q-1.500-1.800-3-1.800t-3 1.800q-1.500-1.800-3-1.800T3 13.500z" fill="${c}"/><path d="M12 12v7a2.300 2.300 0 0 1-4.600 0" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`],
    ["#a34a06", (c, d) => `<path d="M3.500 7h13v8q0 5-5 5h-3q-5 0-5-5z" fill="${c}"/><path d="M16.500 9h1.300a2.900 2.900 0 0 1 0 5.800h-1.500" fill="none" stroke="${c}" stroke-width="2.200"/><path d="M8 4.500q-1.200-1.200 0-2.500M12 4.500q-1.200-1.200 0-2.500" stroke="${c}" stroke-width="1.700" fill="none" stroke-linecap="round"/>`],
    ["#0b6a78", (c, d) => `<path d="M1.500 6.500q0-1.500 4.800 3Q10 5 14.500 5.500 20 6 22.500 12 20 18 14.500 18.500 10 19 6.300 14.500q-4.800 4.500-4.800 3Q3 12 1.500 6.500z" fill="${c}"/><circle cx="17" cy="10.500" r="1.500" fill="${d}"/><path d="M12.500 8.500q-2 3.500 0 7" fill="none" stroke="${d}" stroke-width="1.500" stroke-linecap="round"/>`],
    ["#b02670", (c, d) => `<path d="M12 21C-2 11.500 4 2.500 9 4.300q2 .7 3 2.700 1-2 3-2.700c5-1.800 11 7.200-3 16.700z" fill="${c}"/>`],
    ["#5f6308", (c, d) => `<path d="M13.500 1.500 4.500 13.500H11L9.500 22.500 19.500 9.500H13z" fill="${c}" stroke="${c}" stroke-width="1.200" stroke-linejoin="round"/>`],
    ["#14235c", (c, d) => `<path d="M8.500 12.500q1.500 5-.5 8.500h8q-2-3.500-.5-8.500z" fill="${c}"/><path d="M2 12.500C2 0 22 0 22 12.500q-10 3-20 0z" fill="${c}"/><circle cx="8" cy="8" r="1.700" fill="${d}"/><circle cx="14" cy="6" r="1.400" fill="${d}"/><circle cx="17" cy="10" r="1.400" fill="${d}"/>`],
    ["#8e1f3d", (c, d) => `<path d="M12 3Q6.500 4 6.300 11 6 15 3.500 17.500h17Q18 15 17.700 11 17.500 4 12 3z" fill="${c}"/><path d="M9.700 19.500a2.400 2.400 0 0 0 4.600 0z" fill="${c}"/><circle cx="12" cy="2.800" r="1.600" fill="${c}"/>`],
    ["#475489", (c, d) => `<path d="M7 19.500a5 5 0 0 1-.8-9.900A6.500 6.500 0 0 1 18.600 10a4.800 4.800 0 0 1-.6 9.500z" fill="${c}"/>`],
    ["#7a4a22", (c, d) => `<path d="M3 19.500 2 7l5.500 4L12 4l4.500 7L22 7l-1 12.500z" fill="${c}" stroke="${c}" stroke-width="1.400" stroke-linejoin="round"/><path d="M5 16.500h14" stroke="${d}" stroke-width="1.600" stroke-linecap="round"/>`]
  ];
  const ink = i => MARKS[i % 12][0];
  const mark = i => MARKS[i % 12][1](ink(i), "#fff");
  const magnet = i => svg(28, 28, `<circle cx="14" cy="15" r="12.500" fill="${INK}"/><circle cx="14" cy="13.500" r="12.500" fill="${ink(i)}" stroke="#fff" stroke-width="1.500"/><g transform="translate(6.300 5.800) scale(.64)">${MARKS[i % 12][1]("#fff", ink(i))}</g>`, "magnet");

  // A little board on its yellow stand, with this player's picture on it
  const STAND = (x, y, w) => `<path d="M${x} ${y}h${w}l2.500 8h-${w + 5}z" fill="#ffcc2e" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M${x + 2} ${y + 5.500}h${w - 4}" stroke="#b98a08" stroke-width="1.600" stroke-linecap="round"/>`;
  // wiped: somebody else had the same picture
  const seat = (i, wiped) => svg(48, 46, `<rect x="4" y="2" width="40" height="34" rx="4" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M8 31.500h12M8 6.500h6" stroke="#dbe4ff" stroke-width="2.400" stroke-linecap="round"/><g transform="translate(12.500 7)"${wiped ? ` opacity=".5"` : ""}>${mark(i)}</g>${wiped ? line("M9 24 18 9 23 27 33 9 39 25", "#e3eafd", 4) : ""}${STAND(6, 35.500, 36)}`, "seat");

  /* ---------- The raccoon ---------- */
  const FUR = "#a9b6e0", DARK = "#33427f", PALE = "#f2f5ff", LIP = "#e2563c";
  const EYES = {
    look: `<g class="eyes"><circle cx="43" cy="54" r="6" fill="#fff"/><circle cx="77" cy="54" r="6" fill="#fff"/><g fill="${INK}"><circle cx="44.500" cy="54.500" r="3.700"/><circle cx="78.500" cy="54.500" r="3.700"/></g><g fill="#fff"><circle cx="46" cy="53" r="1.300"/><circle cx="80" cy="53" r="1.300"/></g></g>`,
    up: `<g class="eyes"><circle cx="43" cy="54" r="6" fill="#fff"/><circle cx="77" cy="54" r="6" fill="#fff"/><g fill="${INK}"><circle cx="45" cy="51.500" r="3.500"/><circle cx="79" cy="51.500" r="3.500"/></g></g>`,
    down: `<g class="eyes"><circle cx="43" cy="54" r="6" fill="#fff"/><circle cx="77" cy="54" r="6" fill="#fff"/><g fill="${INK}"><circle cx="41.500" cy="56.500" r="3.500"/><circle cx="75.500" cy="56.500" r="3.500"/></g></g>`,
    happy: line("M36.500 56q6-8.500 12.500-1M71 55q6.500-7.500 12.500 1", "#fff", 3.4),
    sad: `<circle cx="43" cy="55" r="5.600" fill="#fff"/><circle cx="77" cy="55" r="5.600" fill="#fff"/><g fill="${INK}"><circle cx="43.500" cy="57" r="3.300"/><circle cx="76.500" cy="57" r="3.300"/></g>${line("M35.500 52.500 48 47.500M84.500 52.500 72 47.500", DARK, 4.500)}`
  };
  const MOUTHS = {
    smile: line("M60 66v3.500q-4.500 5-9 1M60 69.500q4.500 5 9 1", INK, 2),
    small: line("M60 66v3M56 71.500q4 2.500 8 0", INK, 2),
    open: `<path d="M50.500 68.500q9.500 3 19 0-1 10.500-9.500 10.500T50.500 68.500z" fill="${INK}"/><path d="M54.500 75.500q5.500-4 11 0-2 3.500-5.500 3.500t-5.500-3.500z" fill="${LIP}"/>`,
    oh: `<ellipse cx="60" cy="73" rx="3.600" ry="4.200" fill="${INK}"/>`,
    sad: line("M60 66v3M52.500 75q7.500-7 15 0", INK, 2.200)
  };
  const ears = low => { const t = low ? [` transform="rotate(-34 34 32)"`, ` transform="rotate(34 86 32)"`] : ["", ""];
    return `<g${t[0]}>${shape("M22 40Q16 16 25 10 40 10 48 24z", FUR)}<path d="M27 32Q24 18 28 15.500 36 16 41 24z" fill="${DARK}"/></g><g${t[1]}>${shape("M98 40Q104 16 95 10 80 10 72 24z", FUR)}<path d="M93 32Q96 18 92 15.500 84 16 79 24z" fill="${DARK}"/></g>`; };
  const head = (eyes, mouth, low) => `${ears(low)}${shape("M60 18Q83 18 94 36L107 57 98.500 59.500 102 68.500 90 70Q78 85 60 85T30 70L18 68.500 21.500 59.500 13 57 26 36Q37 18 60 18z", FUR)}<path d="M60 19.200Q53 32 57 48h6Q67 32 60 19.200z" fill="${DARK}"/><path d="M57 47Q48 33 34 40q-9 5-13.500 15.500L31 69q14 15 29 15t29-15l10.500-13.500Q95 45 86 40 72 33 63 47z" fill="${PALE}"/><path d="M57 50Q46 40 33 48 24 55 22 64q13 5 23 0 10-5 12-14zM63 50q11-10 24-2 9 7 11 16-13 5-23 0-10-5-12-14z" fill="${DARK}"/>${EYES[eyes] || ""}<path d="M52.500 60.500q7.500-4 15 0-1.500 6.500-7.500 6.500t-7.500-6.500z" fill="${INK}"/><path d="M56.500 61.200q2.500-1.200 4.500-.700" stroke="#8d9bd0" stroke-width="1.700" stroke-linecap="round" fill="none"/>${MOUTHS[mouth] || ""}`;
  const TAIL = `<g class="tail">${line("M84 124Q113 122 110 88", INK, 25)}${line("M84 124Q113 122 110 88", FUR, 20.500)}<path d="M84 124Q113 122 110 88" fill="none" stroke="${DARK}" stroke-width="20.500" stroke-dasharray="7 8" stroke-dashoffset="-6"/>${line("M110 88v.1", DARK, 20.500)}</g>`;
  const BODY = `${shape("M30 136Q26 92 44 80h32q18 12 14 56z", FUR)}${shape("M41 94h38l4 42H37z", "#ffcc2e", 2.200)}${line("M41 94Q42 86 46 80M79 94Q78 86 74 80", INK, 2.200)}<path d="M50 111h20v11q0 4-4 4H54q-4 0-4-4z" fill="#ffdf7a" stroke="${INK}" stroke-width="1.800"/><path d="M55 113V101M60.500 113v-9" stroke="${INK}" stroke-width="5.500" stroke-linecap="round"/><path d="M55 113V101" stroke="#fff" stroke-width="2.800" stroke-linecap="round"/><path d="M60.500 113v-9" stroke="#e2563c" stroke-width="2.800" stroke-linecap="round"/><path d="M50 113.500h20" stroke="${INK}" stroke-width="1.800"/>`;
  const TIE = `${shape("M59 87 46 81.500v12zM61 87l13-5.500v12z", LIP, 2.200)}<circle cx="60" cy="87.500" r="3.800" fill="${LIP}" stroke="${INK}" stroke-width="2.200"/>`;
  const arm = d => line(d, INK, 16) + line(d, FUR, 11.500);
  const paw = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-8 5Q-10-5-5-8 0-10.500 5-8 10-5 8 5 5 9 0 9T-8 5z" fill="${DARK}" stroke="${INK}" stroke-width="2.200"/><path d="M-3-8.500v5M3-8.500v5" stroke="#8d9bd0" stroke-width="1.500" stroke-linecap="round"/></g>`;
  const SPONGE = `<path d="M-13-8h26q2 0 2 2V6q0 2-2 2h-26q-2 0-2-2V-6q0-2 2-2z" fill="#ffcc2e" stroke="${INK}" stroke-width="2.200"/><path d="M-15 3h30v3q0 2-2 2h-26q-2 0-2-2z" fill="${LIP}" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round"/><g fill="#b98a08"><circle cx="-7" cy="-3.500" r="1.500"/><circle cx="1" cy="-2" r="1.200"/><circle cx="8" cy="-4" r="1.500"/></g>`;
  const marker = (c, cap) => `<rect x="-3.800" y="-22" width="7.600" height="30" rx="2" fill="#fff" stroke="${INK}" stroke-width="2"/><rect x="-3.800" y="-8" width="7.600" height="9" fill="${c}" stroke="${INK}" stroke-width="2"/><path d="M-3-22 0-29 3-22z" fill="${c}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
  const POSES = {
    // paws on the bar, looking your way
    look: () => TAIL + BODY + TIE + head("look", "smile") + arm("M37 98Q24 108 33 121") + arm("M83 98q13 10 4 23") + paw(35, 123) + paw(85, 123),
    // both paws over the eyes: no peeking. One of them does, now and then
    hide: () => TAIL + BODY + TIE + head("up", "small") + arm("M38 100Q14 88 38 62") + `<g class="peek">${arm("M82 100q24-12 0-38")}${paw(76, 55, -28)}</g>` + paw(44, 55, 28),
    // leaning over the top edge of something: PAWS go in front of it
    lean: () => BODY + TIE + head("look", "smile") + arm("M37 98Q24 108 33 121") + arm("M83 98q13 10 4 23"),
    // sponge in hand
    wipe: () => TAIL + BODY + TIE + head("down", "smile") + arm("M83 98q13 10 4 23") + paw(85, 123) + `<g class="rub">${arm("M37 98Q20 106 12 92")}<g transform="translate(9 79) rotate(-12)">${SPONGE}</g>${paw(12, 90)}</g>`,
    think: () => TAIL + BODY + TIE + head("up", "small") + arm("M37 98Q24 108 33 121") + paw(35, 123) + arm("M83 100Q98 104 78 86") + paw(76, 83, -30),
    cheer: () => `<g class="hop">${TAIL}${BODY}${TIE}${arm("M39 96Q16 90 12 62")}${arm("M81 96q23-6 27-34")}${head("happy", "open")}<g transform="translate(110 46) rotate(14)">${marker("#e2563c")}</g>${paw(12, 58, -10)}${paw(108, 58, 10)}</g>`,
    sad: () => TAIL + BODY + TIE + head("sad", "sad", true) + arm("M37 100Q14 98 29 78") + arm("M83 100q23-2 8-22") + paw(30, 76, 24) + paw(90, 76, -24),
    shrug: () => TAIL + BODY + TIE + arm("M39 97Q22 112 8 96") + arm("M81 97q17 15 31-1") + head("look", "small") + paw(8, 92, -38) + paw(112, 92, 38),
    // closing time
    sweep: () => TAIL + BODY + TIE + head("sad", "small", true) + `<g class="rub">${line("M117 52 104 140", INK, 7)}${line("M117 52 104 140", "#e9b44c", 3.400)}${shape("M106 46l24 4q6-22 2-38l-7 5-5-9-7 7-7-8Q105 24 106 46z", "#ffcc2e", 2.400)}${line("M113 42q-2-12 1-20M119 43V24M125 44q3-10 1-18", "#b98a08", 1.900)}${shape("M105 44l26 4.500-1.200 6.500-26-4.500z", LIP, 2)}${arm("M81 98q20 10 28-2")}${arm("M39 98q24 24 60 19")}${paw(110, 95, 80)}${paw(106, 115, 80)}</g>`
  };
  const PAWS = `<svg viewBox="-12 110 148 24" class="paws" aria-hidden="true">${paw(35, 122)}${paw(85, 122)}</svg>`;
  const raccoon = pose => `<svg viewBox="-12 2 148 132" class="coon ${pose}" aria-hidden="true">${POSES[pose]()}</svg>`;

  /* ---------- The lights keep the score: lit from the left for every word you got, dead from the right for every card you lost ---------- */
  const BULB = {
    lit: `<circle cx="10" cy="17" r="9.500" fill="#ffcc2e" opacity=".28"/><path d="M10 26q-6-4.500-6-9.500a6 6 0 0 1 12 0q0 5-6 9.500z" fill="#ffd95c" stroke="${INK}" stroke-width="1.300"/><path d="M7.500 15.500q.5-2 2-2.500" stroke="#fff" stroke-width="1.600" stroke-linecap="round" fill="none"/>`,
    now: `<path d="M10 26q-6-4.500-6-9.500a6 6 0 0 1 12 0q0 5-6 9.500z" fill="#fff" stroke="${INK}" stroke-width="1.300"/><path d="M7.800 17.500q1-2.500 2.200 0t2.200 0" stroke="#b98a08" stroke-width="1.400" stroke-linecap="round" fill="none"/>`,
    todo: `<path d="M10 26q-6-4.500-6-9.500a6 6 0 0 1 12 0q0 5-6 9.500z" fill="#5c7fe0" stroke="#c3d1fb" stroke-width="1.300"/>`,
    out: `<path d="M10 26q-6-4.500-6-9.500a6 6 0 0 1 12 0q0 5-6 9.500z" fill="#0f1c4d" stroke="#8d9bd0" stroke-width="1.300"/><path d="m7.600 14.600 4.800 4.800m0-4.800-4.800 4.800" stroke="#ff8f73" stroke-width="1.900" stroke-linecap="round"/>`
  };
  const bulb = k => svg(20, 27, `<rect x="7.500" y="4" width="5" height="6.500" rx="1" fill="${INK}"/>${BULB[k]}`, "bulb " + k);
  const lights = (total, won, lost, now) => {
    let cells = "";
    for (let i = 0; i < total; i++) {
      const t = ((i + .5) / total * 2) % 1, y = 3 + 9 * 4 * t * (1 - t);
      cells += `<i style="top:${y.toFixed(1)}px">${bulb(i < won ? "lit" : i >= total - lost ? "out" : i === won && now ? "now" : "todo")}</i>`;
    }
    return `<div class="lights" aria-hidden="true"><svg class="wire" viewBox="0 0 200 40" preserveAspectRatio="none"><path d="M-100 7Q-50 25 0 7 50 25 100 7 150 25 200 7 250 25 300 7" fill="none" stroke="#0f1c4d" stroke-width="2.500" vector-effect="non-scaling-stroke"/></svg>${cells}</div>`;
  };

  /* ---------- On the bar ---------- */
  const CUP = svg(46, 50, `<g class="steam">${line("M15 13q-4-4 0-8M24 13q-4-4 0-8", "#c3d1fb", 2.600)}</g><path d="M34 24h3a6 6 0 0 1 0 13h-5" fill="none" stroke="${INK}" stroke-width="7"/><path d="M34 24h3a6 6 0 0 1 0 13h-5" fill="none" stroke="#fff" stroke-width="2.800"/>${shape("M5 19h30v14q0 10-10 10H15Q5 43 5 33z", "#fff", 2.200)}<path d="M6 26h28v6H6z" fill="#e2563c"/><path d="M1 46h38" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M2 46h36" stroke="#ffdf7a" stroke-width="2.400" stroke-linecap="round"/>`, "cup");
  const SPILL = svg(74, 40, `<path d="M14 38Q0 35 8 31q2-5 12-3 6-5 14-2 6 1 8 6 4 6-6 6z" fill="#7a4a22"/><path d="M12 33q4-2.500 9-1.500" stroke="#b07a48" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M44 12V9a6 6 0 0 1 13 0v5" fill="none" stroke="${INK}" stroke-width="7"/><path d="M44 12V9a6 6 0 0 1 13 0v5" fill="none" stroke="#fff" stroke-width="2.800"/>${shape("M34 10q14 0 24 1 11 2 11 13t-11 13q-10 1-24 1-5-14 0-28z", "#fff", 2.200)}<path d="M42 11q6 0 6 .200v26.500q-3 .200-6 .200z" fill="#e2563c"/><ellipse cx="34" cy="24" rx="4.500" ry="14" fill="#c3d1fb" stroke="${INK}" stroke-width="2.200"/>`, "spill");
  const JAR = svg(52, 66, `<g transform="translate(16 30) rotate(-14)">${marker("#e2563c")}</g><g transform="translate(26 28)">${marker("#2350c4")}</g><g transform="translate(36 30) rotate(14)">${marker("#12704a")}</g>${shape("M8 30h36l-3 34H11z", "#ff8f73", 2.200)}<path d="M10 41h32l-1 9H11z" fill="#fff0d6"/>`, "jar");
  // what a board looks like from behind while nobody is writing on it
  const HINGE = svg(46, 44, `<path d="M14 10h18l2 35H12z" fill="#ffcc2e" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M13.500 34h19" stroke="#b98a08" stroke-width="2.400" stroke-linecap="round"/><rect x="11" y="4" width="24" height="9" rx="2" fill="#dbe4ff" stroke="${INK}" stroke-width="2"/><circle cx="16" cy="8.500" r="1.500" fill="${INK}"/><circle cx="30" cy="8.500" r="1.500" fill="${INK}"/>`, "hinge");
  const SHINE = svg(34, 26, line("M6 12 2 6M14 7 13 1M22 9l4-6", INK, 6) + line("M6 12 2 6M14 7 13 1M22 9l4-6", "#ffcc2e", 3), "shine");
  const TICK = svg(24, 24, line("m4 13 5.500 6L20 5.500", INK, 7) + line("m4 13 5.500 6L20 5.500", "#ffcc2e", 3.400), "tick");
  // the sleeve across a board: two clean sweeps through what was written
  const SWIPE = `<svg class="swipe" viewBox="0 0 100 60" preserveAspectRatio="none" aria-hidden="true"><path pathLength="100" d="M6 42 30 14 38 46 62 13 70 47 94 18"/></svg>`;

  return { INK, svg, line, shape, ink, mark, magnet, seat, raccoon, PAWS, POSES, marker, lights, bulb, BULB, CUP, JAR, HINGE, SHINE, SPILL, TICK, SWIPE, SPONGE, STAND };
})();
if (typeof module !== "undefined") module.exports = JustOneArt;
