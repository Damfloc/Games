/* Avalon's pictures, drawn in code: the eight characters, the back of a card, the scene on the first page and the two
   endings. Flat shapes with one dark line, lit from the left by a candle. Every character stands before the same wall in
   the same frame, so a glance across the table tells nothing about good or evil. */
const AvalonArt = (() => {
  const INK = "#22141f", SKIN = "#e8b48a", SHADE = "#c98e68", STEEL = "#aab4c2", STEEL_D = "#737f92", GOLD = "#f2b84b",
    PAPER = "#f3e6c4", BLUE = "#2e5c8a", RED = "#8e2b3c", GREEN = "#3f6b4a", PLUM = "#5b3767", NIGHT = "#2c2440", WHITE = "#f7f3ea";
  const svg = (box, body, cls) => `<svg class="${cls || ""}" viewBox="${box}" aria-hidden="true" focusable="false"><g stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
  const p = (d, fill, more) => `<path d="${d}" fill="${fill}" ${more || ""}/>`;
  const line = (d, color, w) => `<path d="${d}" fill="none" stroke="${color || INK}" stroke-width="${w || 2.2}"/>`;
  const dot = (x, y, r, fill, more) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more || ""}/>`;
  const bare = 'stroke="none"';

  const face = () => p("M34 50c0-14 7-21 16-21s16 7 16 21c0 15-8 25-16 25s-16-10-16-25z", SKIN) + p("M58 34c6 4 8 9 8 16 0 14-7 24-14 25 6-7 9-16 9-24 0-8-1-13-3-17z", SHADE, bare);
  const eyes = (y, look) => look === "narrow" ? line(`M40 ${y - 2}l7 3M60 ${y - 2}l-7 3`, INK, 2.6) : dot(43, y, 2.2, INK, bare) + dot(57, y, 2.2, INK, bare);
  const body = fill => p("M14 130c1-27 14-43 36-43s35 16 36 43z", fill);

  const WHO = {
    merlin: () => line("M82 26v104", "#8a5a2b", 5) + dot(82, 22, 7, "#8fd3e8") + body(BLUE) + face() + eyes(50) +
      p("M36 57c4 3 8 3 14-1 6 4 10 4 14 1 3 18-3 40-14 52-11-12-17-34-14-52z", WHITE) + line("M38 43q6-4 11-1M62 43q-6-4-11-1", WHITE, 4) +
      p("M22 41q28 9 56 0l-4-7H26z", BLUE) + p("M28 35 52 3q12 2 16 12l-9 0 13 20z", BLUE) +
      p("M46 17l2 5 5 1-4 3 1 5-4-3-5 2 2-5-3-4 5 1zM56 28l1 3 3 1-3 1-1 3-1-3-3-1 3-1z", GOLD, bare),
    percival: () => body(STEEL) + p("M30 98l20 8 20-8-4 32H34z", BLUE) + p("M50 109l7 7-7 12-7-12z", WHITE) + p("M31 52c-4-24 6-34 19-34s23 10 19 34l-3 16H34z", "#c4863f") + face() + eyes(51) +
      line("M44 64q6 4 12 0", INK) + p("M32 40c3-14 10-19 18-19s15 5 18 19c-12-5-24-5-36 0z", STEEL) + p("M50 21c-2-12 8-19 22-15-9 2-13 7-13 16z", RED),
    servant: () => body(STEEL_D) + p("M31 100l19 7 19-7-3 30H34z", GREEN) + p("M29 48c0-21 9-31 21-31s21 10 21 31v27q-21 10-42 0z", STEEL) +
      p("M55 19c10 5 16 14 16 29v27q-6 3-12 4z", STEEL_D, bare) + p("M34 46h32v8H54v18h-8V54H34z", INK) + line("M50 17v24M31 80q19 8 38 0", INK) + dot(36, 68, 1.6, INK, bare) + dot(64, 68, 1.6, INK, bare),
    assassin: () => body(NIGHT) + p("M22 92c-4-44 8-76 28-78 20 2 32 34 28 78q-28 14-56 0z", NIGHT) + face() + p("M33 46c2-13 9-18 17-18s15 5 17 18c-11-4-23-4-34 0z", INK) + eyes(50, "narrow") +
      p("M33 57q17 7 34 0c-1 12-8 21-17 21s-16-9-17-21z", "#4a3f63") + line("M37 66q13 5 26 0", INK, 1.6) +
      p("M70 128l3-32 6-10 6 10 2 32z", STEEL) + p("M66 96h26v7H66z", GOLD),
    morgana: () => body(PLUM) + p("M26 100c-8-30-6-78 24-80 30 2 32 50 24 80l-13-10H39z", INK) + face() + eyes(51) + line("M39 45q5-4 10-1M61 45q-5-4-10-1") +
      p("M44 65q6-3 12 0-6 6-12 0z", RED) + p("M33 40c8-4 13-9 16-15 4 7 10 12 18 15-2-13-9-20-17-20s-15 7-17 20z", INK) + line("M34 37q16-9 32 0", GOLD, 3) + p("M50 27l5 6-5 6-5-6z", "#8fd3e8") +
      p("M34 100l16 14 16-14", "none") + dot(76, 110, 15, "#b9e4f0") + line("M68 105q4-6 10-6", WHITE, 3) + p("M60 122q16 10 30-2l-3 10H64z", SKIN),
    mordred: () => body("#3b3d4c") + p("M10 108q6-20 26-21l-4 24zM90 108q-6-20-26-21l4 24z", STEEL_D) + p("M30 66c-5-30 3-44 20-44s25 14 20 44l-6 8H36z", "#2a1c1c") + face() + eyes(51, "narrow") +
      p("M37 62q13 9 26 0c0 12-6 24-13 30-7-6-13-18-13-30z", "#2a1c1c") + line("M44 67q6-3 12 0", SKIN, 2) +
      p("M31 34l1-22 9 11 9-18 9 18 9-11 1 22q-19-7-38 0z", "#565a6e") + dot(50, 25, 3, RED),
    oberon: () => body(GREEN) + p("M30 96l20 20 20-20-8-8H38z", "#2b4c35") + line("M36 32C24 28 20 18 22 6M27 22l-12-6M24 14l8-9M64 32c12-4 16-14 14-26M73 22l12-6M76 14l-8-9", "#8a5a2b", 4.5) +
      p("M30 60c-5-24 5-38 20-38s25 14 20 38l-6-4H36z", "#c9d0d6") + face() + p("M34 52l-11-8 12-2zM66 52l11-8-12-2z", SKIN) + dot(43, 50, 2.4, GREEN, bare) + dot(57, 50, 2.4, GREEN, bare) +
      line("M43 64q7 4 14-2", INK) + p("M35 38q15-10 30 0-8-1-15 5-7-6-15-5z", "#c9d0d6"),
    minion: () => body("#54434a") + p("M24 130l8-36 18 10 18-10 8 36z", RED) + p("M28 74c-3-38 7-54 22-54s25 16 22 54q-22 14-44 0z", "#565a6e") + p("M36 46q14-6 28 0l-2 26q-12 10-24 0z", INK) +
      p("M40 54l8 3-8 2zM60 54l-8 3 8 2z", GOLD, bare) + line("M50 20v24", INK) + p("M30 40 16 22l5 26zM70 40l14-18-5 26z", STEEL_D)
  };
  const wall = `<path d="M6 130V42C6 18 26 4 50 4s44 14 44 38v88z" fill="#e9d3a0"/>` + p("M50 4c24 0 44 14 44 38v88H74V46C74 26 64 12 50 4z", "#dcc084", bare);
  const portrait = role => svg("0 0 100 130", wall + (WHO[role] || WHO.servant)() + line("M6 130V42C6 18 26 4 50 4s44 14 44 38v88z"), "portrait");

  // The back of a character card: the table's five seats of the quests around one candle
  const back = () => svg("0 0 100 130", `<rect x="6" y="4" width="88" height="122" rx="8" fill="${PLUM}"/><rect x="13" y="11" width="74" height="108" rx="4" fill="none" stroke="${GOLD}" stroke-width="2"/>` +
    dot(50, 65, 28, "#9a6232") + dot(50, 65, 21, "none", `stroke="${GOLD}"`) + [0, 1, 2, 3, 4].map(i => dot((50 + 21 * Math.sin(i * 1.2566)).toFixed(1), (65 - 21 * Math.cos(i * 1.2566)).toFixed(1), 5, PAPER)).join("") +
    p("M50 56q7 9 0 16-7-7 0-16z", GOLD), "portrait");

  const candle = (x, y, h) => p(`M${x - 5} ${y}v-${h}h10v${h}z`, PAPER) + p(`M${x} ${y - h - 16}q9 10 0 15-9-5 0-15z`, GOLD) + p(`M${x} ${y - h - 9}q4 5 0 7-4-2 0-7z`, "#fff3c4", bare);
  const banner = (x, fill, sign) => line(`M${x - 25} 12h50`, GOLD, 4) + p(`M${x - 20} 12h40v72l-20-13-20 13z`, fill) + sign;
  // The hall: two banners, an arched window with the moon, the Round Table with its candle
  const hall = () => svg("0 0 320 170", p("M118 100V46c0-24 19-38 42-38s42 14 42 38v54z", NIGHT) + dot(176, 38, 11, PAPER) + dot(182, 34, 9, NIGHT, bare) +
    p("M118 100l18-30 12 14 16-26 18 24 20-12v30z", "#453759", bare) + line("M160 8v92M118 56h84") + line("M118 100V46c0-24 19-38 42-38s42 14 42 38v54z", "#8b7a80", 6) +
    banner(52, BLUE, p("M52 26l5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1z", GOLD)) + banner(268, RED, p("M254 50V32l8 8 6-13 6 13 8-8v18z", GOLD)) +
    p("M48 130q0 24 112 24t112-24v10q0 24-112 24T48 140z", "#6b4022") + `<ellipse cx="160" cy="130" rx="112" ry="24" fill="#a56b34"/>` +
    `<ellipse cx="160" cy="130" rx="82" ry="16" fill="none" stroke="#7a4a24"/>` + line("M160 106v48M80 117l160 26M240 117 80 143", "#7a4a24", 1.6) + candle(160, 130, 28) + candle(112, 134, 16) + candle(208, 134, 16), "hall");

  const sword = (x, turn) => `<g transform="rotate(${turn} ${x} 70)">` + p(`M${x - 5} 22l5-14 5 14v76h-10z`, STEEL) + p(`M${x - 18} 98h36v8h-36z`, GOLD) + p(`M${x - 4} 106h8v18h-8z`, "#8a5a2b") + dot(x, 128, 6, GOLD) + "</g>";
  const good = () => svg("0 0 200 150", sword(100, -42) + sword(100, 42) + p("M62 104V52l20 20 18-34 18 34 20-20v52z", GOLD) + p("M62 104h76v14H62z", "#d99a2b") +
    dot(100, 92, 6, BLUE) + dot(78, 95, 4, RED) + dot(122, 95, 4, RED) + dot(62, 52, 4, PAPER) + dot(100, 38, 5, PAPER) + dot(138, 52, 4, PAPER), "ending");
  const evil = () => svg("0 0 200 150", `<g transform="rotate(-14 70 100)">` + p("M38 118V66l20 20 18-34 8 30-12 10 14 26z", "#8d8f9e") + "</g>" + `<g transform="rotate(16 130 100)">` + p("M162 118V66l-20 20-18-34 2 30 10 12-20 24z", "#8d8f9e") + "</g>" +
    p("M94 40h12v60l-6 34-6-34z", STEEL) + p("M76 30h48v10H76z", GOLD) + p("M95 8h10v22H95z", "#8a5a2b") + dot(100, 8, 6, RED), "ending");

  return { portrait, back, hall, good, evil };
})();
