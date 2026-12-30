/* The drawings of Imposter, as SVG text: sixteen party guests, the room they sit in, and how the evening ends.
   One idea runs through everything: a pair of eyes. In the dark all eyes look the same; only the imposter's turn yellow,
   and only once the vote is counted (or on the person you point at yourself).
   Guests are handed out by seat, never by role: see charOf() in imposter.html. */
const ImpArt = (() => {
  const INK = "#2c1230", NIGHT = "#2c1738", CREAM = "#fff0e2", YELLOW = "#ffd84d", RED = "#c62a68", TEAL = "#0c6470", BLUE = "#1c4a97";
  const o = `stroke="${INK}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"`;   // the ink line round everything
  const l = (d, c, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dots = (list, r, c) => list.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join("");

  /* A guest, in a box of 80 by 112: head round (40,50), shoulders down to the bottom edge.
     [skin, clothes, what is on the clothes, what is on the head, what is on the face (instead of the plain mouth)] */
  const smile = l("M35 60q5 4 10 0", INK);
  const GUESTS = [
    // Detective
    ["#f8c79c", "#a8713c",
      l("M18 84h44M14 96h52M24 74v38M40 80v32M56 74v38", "#8c5a2c", 1.800) + `<path d="M26 68 40 84 54 68l5 6-14 18-5-5-5 5-14-18z" fill="#c99556" ${o}/>`,
      `<path d="M18 41q0-23 22-23t22 23q-22-8-44 0z" fill="#c99556" ${o}/>` + l("M28 21q-3 7-3 15M40 18v18M52 21q3 7 3 15M21 30q19-6 38 0", "#8c5a2c", 1.800) +
      `<path d="M13 43q27-13 54 0-2 4-6 4-21-8-42 0-4 0-6-4z" fill="#a8713c" ${o}/><path d="M40 18q-8-7-10-2t10 2q8-7 10-2t-10 2z" fill="${RED}" ${o}/>`,
      l("M36 61q4 2 9-1", INK)],
    // Chef
    [CREAM, "#ffffff",
      `<path d="M26 68q14 9 28 0l2 6q-16 9-32 0z" fill="${RED}" ${o}/><path d="m38 76-5 11 7-2 7 2-5-11z" fill="${RED}" ${o}/>` + dots([[31, 94], [49, 94], [31, 105], [49, 105]], 2.400, INK),
      `<path d="M24 40V29q-9-1-9-10t10-9q3-8 15-8t15 8q10 0 10 9t-9 10v11q-16-6-32 0z" fill="#ffffff" ${o}/>` + l("M32 20v8M40 17v10M48 20v8", "#d9cfe0", 2) + l("M24 34q16-6 32 0", "#d9cfe0", 2),
      `<path d="M40 58c-3-4-9-3-11 0q-2 2-4 0 1 6 7 6 6 0 8-3 2 3 8 3 6 0 7-6-2 2-4 0c-2-3-8-4-11 0z" fill="#5b3240"/>`],
    // Granny
    ["#f6bfc6", "#7d63b8",
      l("M31 76l4 36M49 76l-4 36", "#5f4797", 2) + dots([[40, 90], [40, 101]], 2.400, YELLOW) + dots([[27, 71], [31, 75], [36, 77.500], [41, 78], [46, 77], [50, 74.500], [53.500, 71]], 2.700, CREAM),
      `<circle cx="40" cy="19" r="9" fill="#d8d2e6" ${o}/>` + l("M36 17q5-3 8 2M35 22q4 2 8 0", "#a79dbf", 1.800) + `<path d="M17 53q-4-28 23-28t23 28q-5-14-23-16-18 2-23 16z" fill="#d8d2e6" ${o}/>` + l("M27 33q4-3 9-4M53 33q-4-3-9-4", "#a79dbf", 1.800),
      `<g fill="none" ${o}><circle cx="31" cy="50" r="7"/><circle cx="49" cy="50" r="7"/><path d="M38 49q2-1.500 4 0"/></g>` + l("M36 63q4 3 8 0", INK)],
    // Captain
    ["#f8c79c", BLUE,
      `<path d="M40 80 26 68l-5 6 13 20 6-6 6 6 13-20-5-6z" fill="#2f66bd" ${o}/>` + dots([[32, 102], [48, 102]], 2.700, YELLOW),
      `<path d="M16 32q0-15 24-15t24 15l-5 8H21z" fill="#ffffff" ${o}/><path d="M21 36q19-6 38 0v6q-19-6-38 0z" fill="${BLUE}" ${o}/><path d="M19 43q21-8 42 0 1 3-3 5-18-6-36 0-4-2-3-5z" fill="${INK}" ${o}/><circle cx="40" cy="31" r="4.500" fill="${YELLOW}" ${o}/>`,
      `<path d="M18 53q1 26 22 26t22-26q-4 6-9 5-5-4-13-4t-13 4q-5 1-9-5z" fill="#e6e1f0" ${o}/>` + l("M35 63q5 3 10 0", INK) + l("M29 68l2 4M40 70v4M51 68l-2 4", "#a79dbf", 1.800)],
    // Birthday guest
    ["#a9d6c5", "#ffb84a",
      dots([[28, 80], [52, 82], [40, 90], [24, 98], [56, 100]], 2.600, RED) + dots([[40, 78], [32, 90], [49, 92], [36, 103], [47, 105]], 2.600, TEAL),
      `<path d="M23 35 40 1l17 34q-17-7-34 0z" fill="${RED}" ${o}/>` + l("M34 13l9-3.500M29.500 22l19-6M26 30l28-7", YELLOW, 3.200) + `<path d="M23 35 40 1l17 34q-17-7-34 0z" fill="none" ${o}/><circle cx="40" cy="3" r="5" fill="${CREAM}" ${o}/>`,
      `<path d="M33 58q7 3 14 0-1 8-7 8t-7-8z" fill="${INK}"/><path d="M36.500 63.500q3.500-2 7 0-1.500 2.500-3.500 2.500t-3.500-2.500z" fill="#f47a5b"/>`],
    // Magician
    [CREAM, TEAL,
      `<path d="M28 69h24l-5 43H33z" fill="#ffffff" ${o}/><path d="M28 69 33 112H20zM52 69l-5 43h13z" fill="#0a5059"/>` + dots([[40, 91], [40, 102]], 2, INK) + `<path d="m40 78-10-6v12zM40 78l10-6v12z" fill="${RED}" ${o}/><circle cx="40" cy="78" r="3" fill="${RED}" ${o}/>`,
      `<path d="M25 5q15-4 30 0l-2 33q-13-4-26 0z" fill="#46305c" ${o}/><path d="M26 25q14-4 28 0l-1 10q-13-4-26 0z" fill="${RED}"/><path d="M12 38q28-9 56 0-2 5-28 4-26 1-28-4z" fill="#46305c" ${o}/>` + l("M31 10v9", "#7d63a0", 2.600),
      `<circle cx="49" cy="50" r="7.500" fill="none" stroke="${INK}" stroke-width="2.200"/>` + l("M55 55q4 8 1 14", INK, 1.600) + l("M40 60q-4-4-9 1M40 60q4-4 9 1", INK, 2.600)],
    // Kid with the bobble hat
    ["#f8c79c", "#e4573d",
      `<path d="M16 83q24 7 48 0l3 8q-27 7-54 0zM11 99q29 7 58 0l1 8q-30 7-60 0z" fill="${CREAM}"/>`,
      `<path d="M19 40q0-24 21-24t21 24z" fill="${TEAL}" ${o}/>` + l("M31 21q-3 7-3 13M40 18v16M49 21q3 7 3 13", "#3b8d95", 2) + `<path d="M17 36q23-8 46 0v7q-23-8-46 0z" fill="#3b8d95" ${o}/>` + l("M25 35v5M33 33v5M40 32v5M47 33v5M55 35v5", TEAL, 1.800) + `<circle cx="40" cy="13" r="7" fill="${YELLOW}" ${o}/>`,
      dots([[25, 57], [28.500, 59.500], [55, 57], [51.500, 59.500]], 1.200, "#c97a4c") + smile + `<path d="M37 61.500h6v4h-6z" fill="#fff" stroke="${INK}" stroke-width="1.400"/>`],
    // Gardener
    ["#cfe09a", "#3f7f4c",
      `<path d="M23 70h7v18h20V70h7l4 6v36H19V76z" fill="${BLUE}"/><path d="M28 88h24v14q-12 5-24 0z" fill="#2f66bd" ${o}/>` + dots([[27, 85], [53, 85]], 2.600, YELLOW),
      `<path d="M22 38q-1-20 18-20t18 20z" fill="#f0cc74" ${o}/><path d="M22 31q18-5 36 0v6H22z" fill="${RED}"/><path d="M6 40q34-14 68 0-6 8-34 5-28 3-34-5z" fill="#f0cc74" ${o}/>` + l("M15 40q8-2 14-2.500M52 37.500q8 .5 14 2.500", "#c79b3d", 1.800) + `<g transform="translate(55 28)">${dots([[0, -5], [4.800, -1.500], [3, 4], [-3, 4], [-4.800, -1.500]], 3.300, "#ffffff")}<circle r="2.800" fill="${YELLOW}"/></g>`,
      smile + dots([[25, 58], [55, 58]], 3, "#f0a58c")],
    // Viking
    ["#f8c79c", "#8a5a3a",
      `<path d="M17 80q3-11 11-13 12 8 24 0 8 2 11 13-4 5-7 1-4 6-8 1-4 6-8 0-4 6-8 0-4 5-8-1-3 4-7-1z" fill="#e8d3b5" ${o}/><path d="M12 99h56v7H12z" fill="${INK}"/><path d="M35 97h10v11H35z" fill="${YELLOW}" ${o}/>`,
      `<path d="M21 34Q8 34 6 13q8 11 19 10zM59 34q13 0 15-21-8 11-19 10z" fill="${CREAM}" ${o}/><path d="M18 42q-1-24 22-24t22 24q-22-8-44 0z" fill="#aeb8c8" ${o}/><path d="M37 18h6v19h-6z" fill="#7f8ba1" ${o}/><path d="M17 38q23-8 46 0v6q-23-8-46 0z" fill="#7f8ba1" ${o}/>` + dots([[25, 40], [55, 40]], 1.500, INK),
      `<path d="M20 58q-7 10-3 25l6-1q-3-12 1-20zM60 58q7 10 3 25l-6-1q3-12-1-20z" fill="#e8853b" ${o}/><path d="M29 58q11-6 22 0-1 15-11 17-10-2-11-17z" fill="#e8853b" ${o}/>` + l("M35 62q5 3 10 0", INK)],
    // Cowboy
    ["#e9d08f", "#5d86c4",
      l("M40 86v26", "#436aa5", 2) + dots([[40, 97], [40, 107]], 2, CREAM) + `<path d="M23 71q17 9 34 0-4 14-17 20-13-6-17-20z" fill="${RED}" ${o}/>` + dots([[33, 78], [40, 81], [47, 78], [40, 87]], 1.500, CREAM),
      `<path d="M23 37 26 14q1-6 7-4 7 4 14 0 6-2 7 4l3 23q-17-5-34 0z" fill="#9a5f36" ${o}/><path d="M24 29q16-5 32 0l1 7q-17-4-34 0z" fill="${INK}"/><path d="M4 31q6 7 36 5 30 2 36-5 0 14-36 13Q4 45 4 31z" fill="#9a5f36" ${o}/>` + l("M38 12v8", "#7a4524", 2.400) + `<path d="m40 29 1.500 2.500 2.800.4-2 2 .5 2.700-2.800-1.300-2.800 1.300.5-2.700-2-2 2.800-.4z" fill="${YELLOW}"/>`,
      l("M35 61q5 2 11-1", INK) + l("M45 60l11 3", "#5e9a4a", 2.200)],
    // Pilot
    ["#f6bfc6", "#7a4a2c",
      `<path d="M45 78l10 25q-5 3-10 2l-7-26z" fill="#ffffff" ${o}/>` + l("M44 95l8-2.500M45 100l8-2.500", RED, 2.200) + `<path d="M22 69q18 11 36 0l3 9q-21 11-42 0z" fill="#ffffff" ${o}/>`,
      `<path d="M17 66q-4-46 23-46t23 46l-8-3q3-24-15-24T25 63z" fill="#a8683c" ${o}/>` + l("M40 20v8", "#7a4a2c", 2) + `<path d="M17 35q23-7 46 0" fill="none" stroke="${INK}" stroke-width="5"/><g fill="#a9d6ee" ${o}><rect x="22" y="26" width="17" height="13" rx="6"/><rect x="41" y="26" width="17" height="13" rx="6"/></g>` + l("M27 34l4-4M46 34l4-4", "#ffffff", 2.200),
      smile],
    // Queen
    [CREAM, "#8d3aa0",
      `<path d="M34 80h12v32H34z" fill="${YELLOW}"/>` + dots([[40, 88], [40, 98], [40, 108]], 2.400, RED) + `<path d="M15 76q2-9 9-8 3-5 8-1 4-4 8 0 4-4 8 0 5-4 8 1 7-1 9 8-3 5-8 3-3 5-8 2-4 4-9 1-5 3-9-1-5 3-8-2-5 2-8-3z" fill="#ffffff" ${o}/>`,
      `<path d="M18 55q-5-28 22-28t22 28q-3-15-22-18-19 3-22 18z" fill="#8a4a2e" ${o}/><path d="M21 33 17 10l12 9L40 5l11 14 12-9-4 23q-19-6-38 0z" fill="${YELLOW}" ${o}/><path d="M21 33q19-6 38 0" fill="none" ${o}/>` + dots([[17, 10], [40, 5], [63, 10]], 3, CREAM) + `<circle cx="40" cy="23" r="3.500" fill="${RED}"/>` + dots([[28, 26], [52, 26]], 2.200, TEAL),
      `<path d="M35.500 60q2.500-2 4.500 0 2-2 4.500 0-2 4-4.500 4t-4.500-4z" fill="${RED}"/>` + dots([[52, 60]], 1.300, INK)],
    // Painter
    ["#b9c8f0", CREAM,
      l("M28 74l-3 38M52 74l3 38", "#dcc6bd", 2) + `<path d="M31 88q5-3 7 1t-2 6q-6 0-5-7z" fill="${TEAL}"/><path d="M46 98q6-2 7 3t-5 5-2-8z" fill="${RED}"/><circle cx="48" cy="86" r="3.200" fill="#ffb84a"/><path d="M26 69q14 8 28 0l1 6q-15 8-30 0z" fill="${INK}"/>`,
      `<path d="M14 36q-2-14 18-17 20-4 31 7 7 9-3 11-24-5-46-1z" fill="${RED}" ${o}/>` + l("M40 18q1-5 5-7", INK, 3.400) + l("M22 28q4-4 10-5", "#ee7aa4", 2.600) + l("M61 47 72 33", INK, 6) + l("M61 47 72 33", "#e0a35a", 2.800) + `<path d="M69 34q0-7 7-10 1 8-4 13z" fill="${TEAL}" ${o}/>`,
      l("M40 58q-4-1-8 2M40 58q4-1 8 2", INK, 2.200) + l("M37.500 63.500h5", INK) + `<path d="M37 68h6l-3 5z" fill="${INK}"/>`],
    // Punk
    ["#f0a7bd", "#4a6fae",
      `<path d="M25 69 40 88 55 69l8 8-9 19-14-6-14 6-9-19z" fill="#3a5a94" ${o}/><path d="M36 92h8v20h-8z" fill="#ffffff"/>` + dots([[23, 80], [27, 86], [57, 80], [53, 86]], 1.700, YELLOW),
      `<path d="M27 38 22 22l8 4-1-14 8 8 3-19 5 18 8-9v14l8-4-6 18q-14-8-28 0z" fill="#9fd04c" ${o}/>` + l("M35 33l-2-9M42 32V20M49 33l2-8", "#5e8f22", 2),
      smile + dots([[18.500, 57], [19, 62]], 2, YELLOW) + l("M27 41l8 2M53 41l-8 2", INK, 2.400)],
    // Bunny suit
    ["#fff0e2", "#a99ade",
      `<path d="M27 112q-2-30 13-30t13 30z" fill="#ded7f7"/>` + dots([[40, 82]], 3, YELLOW),
      `<path d="M24 32Q12 2 22 1t15 27zM56 32Q68 2 58 1T43 28z" fill="#a99ade" ${o}/><path d="M26 25Q19 7 23 7t9 18zM54 25q7-18 3-18t-9 18z" fill="#f6b6c4"/><path fill-rule="evenodd" d="M40 24a26 26 0 0 1 18 45q-18 9-36 0a26 26 0 0 1 18-45zm0 11q-17 0-17 16t17 16 17-16-17-16z" fill="#a99ade" ${o}/>`,
      `<path d="M37.500 56h5L40 58.500z" fill="${RED}"/>` + l("M40 58.500v1.500q-2 2.500-4.500 1M40 60q2 2.500 4.500 1", INK, 1.800) + dots([[29, 58], [51, 58]], 2.600, "#f6b6c4")],
    // Astronaut
    ["#a9d6c5", "#f3eef8",
      `<path d="M27 86h26v15H27z" fill="#cfc4dd" ${o}/>` + dots([[33, 93]], 2.600, RED) + dots([[40, 93]], 2.600, YELLOW) + dots([[47, 93]], 2.600, TEAL) + `<path d="M21 70q19 11 38 0l2 7q-21 11-42 0z" fill="#f08a3c" ${o}/>`,
      l("M58 28l6-13", INK, 2.600) + `<circle cx="64.500" cy="13" r="4" fill="${RED}" ${o}/><path fill-rule="evenodd" d="M40 21a28 28 0 0 1 20 48q-20 9-40 0a28 28 0 0 1 20-48zm0 9q-20 0-20 20 0 18 20 18t20-18q0-20-20-20z" fill="#f3eef8" ${o}/><path d="M9 45h6v13H9q-3-6 0-13zM71 45h-6v13h6q3-6 0-13z" fill="#f08a3c" ${o}/>` + l("M26 41q3-5 8-6", "#ffffff", 3),
      smile]
  ];
  const SECOND = ["#b9c8f0", "#cfe09a", "#a9d6c5", "#e9d08f", "#f6bfc6", "#a9d6c5", "#b9c8f0", "#f8c79c", "#cfe09a", "#f6bfc6", "#e9d08f", "#a9d6c5", "#f8c79c", "#cfe09a", "#f8c79c", "#f6bfc6"];   // seat 17 and up: the same guests in another color

  const BODY = "M10 124V104c0-21 8-30 15.500-37a22 22 0 1 1 29 0C62 74 70 83 70 104v20z";
  const CLOTH = "M25.500 67q14.500 9 29 0C62 74 70 83 70 104v20H10v-20c0-21 8-30 15.500-37z";
  const SHADE = "M51 31a22 22 0 0 1 3.500 36C62 74 70 83 70 104v20H60v-20c0-19-6-27-13-33.500C57 62 58 42 51 31z";
  // Every pair of eyes there is: open, asleep, and the imposter's
  const EYES = `<g class="eyes"><g class="calm"><ellipse cx="31" cy="50" rx="3" ry="3.600"/><ellipse cx="49" cy="50" rx="3" ry="3.600"/></g></g>` +
    `<path class="shut" d="M27 50.500q4 4 8 0M45 50.500q4 4 8 0"/>` +
    `<path class="sly" d="M23 44.500 37 50.500 26 54.500zM57 44.500 43 50.500 54 54.500z"/>`;
  const look = (i, sus) => {
    const g = GUESTS[i % 16], skin = i % 32 > 15 ? SECOND[i % 16] : g[0];
    return `<path class="skin" d="${BODY}" fill="${skin}"/><path class="cloth" d="${CLOTH}" fill="${g[1]}"/><g class="wear">${g[2]}</g><path class="shade" d="${SHADE}"/><path class="line" d="${BODY}"/><g class="face">${g[4]}</g><path class="grin" d="M31 59q9 8 18 0-2 9-9 9t-9-9z"/>${EYES}<g class="hat">${g[3]}</g>`;
  };
  // A whole guest, or only the head for lists. Hats, not only colors, tell them apart
  const guest = (i, cls = "") => `<svg class="fig ${cls}" viewBox="0 0 80 112" aria-hidden="true">${look(i)}</svg>`;
  const head = i => `<svg class="fig head" viewBox="4 -2 72 80" aria-hidden="true">${look(i)}</svg>`;

  /* ---------- Scenes: 360 by 240, on top of room.svg or night.svg at the same scale ----------
     people: [{ i, up, away, imp }] with i the guest, up whoever is talking, imp only once the vote is counted */
  const put = (x, base, s, inside, cls = "") => `<g transform="translate(${(x - 40 * s).toFixed(1)} ${(base - 112 * s).toFixed(1)}) scale(${s.toFixed(3)})"><g class="sitter ${cls}">${inside}</g></g>`;
  const state = p => [p.up ? "is-up" : "", p.away ? "is-away" : "", p.imp ? "is-sus" : ""].filter(Boolean).join(" ");
  const mitt = (x, y, s, i, imp) => `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(9 * s).toFixed(1)}" ry="${(6.5 * s).toFixed(1)}" fill="${imp ? "#46305c" : skinOf(i)}" ${o}/>`;
  const skinOf = i => i % 32 > 15 ? SECOND[i % 16] : GUESTS[i % 16][0];
  const cardBack = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a}) skewX(-14)"><rect x="-8" y="-5.500" width="16" height="11" rx="1.500" fill="${CREAM}" stroke="${INK}" stroke-width="1.400"/><path d="M-5.500-3.300h11v6.600h-11z" fill="#3d2450"/><path d="M-3.300 0q3.300-3.300 6.600 0-3.300 3.300-6.600 0z" fill="${YELLOW}"/></g>`;
  const cup = (x, y, c) => `<ellipse cx="${x}" cy="${y + 6}" rx="10" ry="3" fill="${CREAM}" ${o}/><path d="M${x + 6} ${y - 1}q6-1 5 3t-6 2" fill="none" ${o}/><path d="M${x - 7} ${y - 4}h14q0 10-7 10t-7-10z" fill="${c}" ${o}/><ellipse cx="${x}" cy="${y - 4}" rx="7" ry="2.200" fill="#8a4a2e" ${o}/>`;
  const steam = (x, y) => `<path class="steam" d="M${x} ${y}q-3-4 0-7t0-7" fill="none" stroke="${CREAM}" stroke-width="1.800" stroke-linecap="round"/>`;
  const TABLE = { cx: 180, cy: 197, rx: 174, ry: 29 };
  const edge = x => TABLE.cy - TABLE.ry * Math.sqrt(Math.max(0, 1 - ((x - TABLE.cx) / TABLE.rx) ** 2));   // where the far side of the table is
  const cloth = `<path d="M6 197v60h348v-60z" fill="#0a5059"/><path d="M6 200${Array.from({ length: 12 }, (_, k) => `q14.500 ${k % 2 ? 21 : 21} 29 0`).join("")}" transform="translate(0 14)" fill="none" stroke="${CREAM}" stroke-width="2.400" opacity=".5"/>` +
    `<ellipse cx="180" cy="197" rx="174" ry="29" fill="#14808a" ${o}/><ellipse cx="180" cy="197" rx="162" ry="24" fill="none" stroke="#57aab0" stroke-width="1.600" stroke-dasharray="7 5"/>`;
  const tea = steam(152, 173) + steam(212, 177) +
    `<path d="M132 184q-7-9-13-9l1-4q9 0 15 6zM160 176q11-3 10 6t-11 8" fill="none" ${o} stroke-width="3.400"/><path d="M131 183q0-13 15-13t15 13q0 12-7 14h-16q-7-2-7-14z" fill="${RED}" ${o}/><path d="M136 173q10-6 20 0z" fill="#ee7aa4" ${o}/><circle cx="146" cy="168" r="2.700" fill="${YELLOW}" ${o}/>` + l("M137 188q9 4 18 0", "#ee7aa4", 1.800) +
    `<ellipse cx="236" cy="199" rx="25" ry="6" fill="${CREAM}" ${o}/><path d="M216 185q0-6 20-6t20 6v11q-8 4-20 4t-20-4z" fill="#8a4a2e" ${o}/><path d="M216 185q0-6 20-6t20 6q0 6-4 5t-4 3-4 1-4-3-4 4-5-4-4 2-4-4-3 1-4-5z" fill="#f6b6c4" ${o}/>` + dots([[227, 184], [236, 182.500], [245, 184]], 2.400, RED) + `<path d="M236 179v-10" ${o}/><path class="flame" d="M236 162q4 5 0 8-4-3 0-8z" fill="${YELLOW}" stroke="${INK}" stroke-width="1.200"/>` +
    cup(204, 192, "#a9d6c5") + cup(102, 192, "#ffb84a") + cup(286, 193, "#b9b3ea") +
    `<path d="M172 203h26l-3 11q-10 4-20 0z" fill="#ee7355" ${o}/><path d="M170 204q-1-6 5-6 1-5 6-3 4-4 8 0 6-1 6 3 5 0 4 6z" fill="#ffe9b0" ${o}/>`;

  // Rows round the table: the ones in the middle sit furthest away
  function seatPlan(n) {
    const count = n <= 7 ? 1 : n <= 26 ? 2 : 3, rows = Array.from({ length: count }, (_, r) => Math.floor((n + r) / count));
    const big = rows[count - 1], s = Math.min(count > 1 ? .7 : .92, 330 / (big * 71 + 6)), step = big > 1 ? Math.min(330 - 72 * s, (big - 1) * 86) / (big - 1) : 0, out = [];
    rows.forEach((row, r) => {
      const back = count - 1 - r, shift = count > 1 && row === big && rows[0] === big ? (r % 2 ? step / 4 : -step / 4) : 0;   // nobody right behind somebody else
      for (let k = 0; k < row; k++) {
        const x = 180 + (k - (row - 1) / 2) * step + shift;
        out.push({ x, s, base: edge(x) + 26 * s - back * 54 * s, front: !back });
      }
    });
    return out;
  }
  function table(people, { dark, top = 0, high = 240 } = {}) {
    const spots = seatPlan(people.length), talker = people.findIndex(p => p.up);
    const tx = talker < 0 ? null : spots[talker].x;
    let who = "", hands = "", cards = "", eyes = "";
    people.forEach((p, k) => {
      const { x, s, base, front } = spots[k], dx = tx === null || k === talker ? 0 : Math.max(-1, Math.min(1, (tx - x) / 60)) * 3.400;
      // the back row stands: a longer coat, down behind the table
      const coat = front ? "" : `<path class="cloth" d="M10 119v75h60v-75z" fill="${GUESTS[p.i % 16][1]}"/><path class="shade" d="M60 124h10v70H60z"/><path class="line" d="M10 118v76M70 118v76"/>`;
      who += put(x, base, s, look(p.i) + coat, state(p)).replace('class="eyes"', `class="eyes" style="transform:translateX(${dx.toFixed(1)}px)"`);
      if (front) {
        hands += mitt(x - 15 * s, edge(x) + 5, s, p.i, p.imp) + mitt(x + 15 * s, edge(x) + 5, s, p.i, p.imp);
        if (people.length < 7 && Math.abs(x - 180) > 60) cards += cardBack(x + (x < 180 ? 8 : -8), edge(x) + 19, x < 180 ? 10 : -10);
      }
      eyes += put(x, base, s, `<g class="glint" style="animation-delay:${-((k * 7) % 11) / 3}s"><ellipse cx="31" cy="50" rx="6.500" ry="7.500"/><ellipse cx="49" cy="50" rx="6.500" ry="7.500"/><g fill="${NIGHT}"><circle cx="32" cy="50" r="3"/><circle cx="50" cy="50" r="3"/></g></g>`);
    });
    let bubble = "";
    if (talker >= 0) {
      const { x, s, base, front } = spots[talker], side = x > 235 ? -1 : 1, z = Math.min(1, .28 + s * .72);
      const low = front && people.length > 7;   // somebody is standing right behind: then the bubble hangs over the table
      bubble = `<g transform="translate(${(x + side * (low ? 4 : 24 * s)).toFixed(1)} ${(low ? edge(x) + 14 + 7 * z : Math.max(62 + 27 * z, base - 96 * s - 10)).toFixed(1)}) scale(${(side * z).toFixed(2)} ${(low ? -z : z).toFixed(2)})"><g class="bubble"><path d="M4-27h40q6 0 6 6v13q0 6-6 6H16L3 7l3-9q-7 0-7-6v-13q0-6 5-6z" fill="${CREAM}" ${o}/>${dots([[14, -14.5], [25, -14.5], [36, -14.5]], 3.200, INK)}</g></g>`;
    }
    return `<svg class="stage" viewBox="0 ${top} 360 ${high}" aria-hidden="true">${who}${cloth}${tea}${cards}${hands}${bubble}` +
      (dark ? `<path d="M-400-60h1200v400H-400z" fill="#1d0f27" opacity=".95"/>${eyes}` : "") + `</svg>`;
  }

  // Somebody standing free of the table: the hem closes the body
  const standing = (x, base, s, p, cls, extra = "") => `<g transform="translate(${(x - 40 * s).toFixed(1)} ${(base - 112 * s).toFixed(1)}) scale(${s.toFixed(3)})"><g class="${cls}">${extra}<svg x="-20" y="-24" width="120" height="136" viewBox="-20 -24 120 136"><g class="sitter ${state(p)}">${look(p.i)}</g></svg><path d="M10 111h60" ${o}/></g></g>`;
  const mask = (x, y, a, i) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 14v34" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M0 14v34" stroke="#e0a35a" stroke-width="2.600" stroke-linecap="round"/><g transform="scale(.8) translate(-40 -50)"><circle cx="40" cy="50" r="22" fill="${skinOf(i)}" ${o}/><g class="face">${GUESTS[i % 16][4]}</g><ellipse cx="31" cy="50" rx="4.500" ry="5" fill="${NIGHT}"/><ellipse cx="49" cy="50" rx="4.500" ry="5" fill="${NIGHT}"/></g></g>`;
  const paw = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="7" fill="#46305c" stroke="#160a1c" stroke-width="2.200"/>`;

  // An arm in the air, sleeve and all
  const arm = (x, base, s, side, i) => { const d = `M${(x + side * 21 * s).toFixed(1)} ${(base - 30 * s).toFixed(1)}Q${(x + side * 38 * s).toFixed(1)} ${(base - 42 * s).toFixed(1)} ${(x + side * 35 * s).toFixed(1)} ${(base - 70 * s).toFixed(1)}`, c = GUESTS[i % 16][1]; return l(d, INK, 13 * s + 4) + l(d, c, 13 * s) + mitt(x + side * 35 * s, base - 76 * s, s * 1.050, i); };
  const darkArm = d => l(d, "#160a1c", 19) + l(d, "#3d2450", 14.500);
  // Caught: the lamp swings round, the mask is off, everybody else cheers
  function caught(people) {
    const bad = people.find(p => p.imp) || people[0], rest = people.filter(p => p !== bad).slice(0, 16), half = Math.ceil(rest.length / 2);
    let crowd = "";
    [rest.slice(0, half), rest.slice(half)].forEach((side, sd) => {
      const rows = side.length > 3 ? [side.slice(0, Math.floor(side.length / 2)), side.slice(Math.floor(side.length / 2))] : [side];
      rows.forEach((row, r) => {
        const back = rows.length - 1 - r, s = row.length > 3 || side.length > 6 ? .56 : row.length > 2 || back || rows.length > 1 ? .64 : .78, step = Math.min(56 * s / .64, 92 / Math.max(1, row.length - 1));
        row.map((p, k) => [p, k]).reverse().forEach(([p, k]) => {
          const x = 30 + k * step + back * 12, X = sd ? 360 - x : x, base = 240 - back * 40;
          crowd += `<g class="cheer" style="animation-delay:${-((k * 5 + sd * 3 + r * 2) % 7) / 5}s">${put(X, base, s, look(p.i), state(Object.assign({}, p, { away: false, up: false }))).replace('class="eyes"', `class="eyes" style="transform:translateX(${sd ? -3.4 : 3.4}px)"`)}${arm(X, base, s, -1, p.i)}${arm(X, base, s, 1, p.i)}</g>`;
        });
      });
    });
    return `<svg class="stage" viewBox="0 0 360 240" aria-hidden="true"><path d="M-400-60h1200v400H-400z" fill="#1d0f27" opacity=".55"/><path d="M156-4h48l58 236q-82 26-164 0z" fill="#ffe9b0"/><path d="M168-4h24l34 236q-46 14-92 0z" fill="#fff6dc"/><ellipse cx="180" cy="226" rx="84" ry="15" fill="#f0cc74"/><ellipse cx="180" cy="226" rx="70" ry="10" fill="#fff0c4"/>${crowd}` +
      darkArm("M152 176Q128 172 126 152") + paw(126, 146) + `<g class="maskhand">${mask(240, 112, 14, bad.i)}${darkArm("M206 178Q230 176 231 156")}${paw(231, 151)}</g>` + standing(180, 226, 1.12, bad, "caughtone") +
      `</svg>`;
  }

  // Got away: over the roofs with the secret card, and everybody at the windows
  function away(people) {
    const bad = people.find(p => p.imp) || people[0], rest = people.filter(p => p !== bad).slice(0, 20), rows = rest.length > 9 ? 2 : 1, per = Math.ceil(rest.length / rows);
    const w = rows > 1 ? Math.min(42, 344 / per) : 43, s = Math.min(.42, w / 100), wh = rows > 1 ? 24 : 38, y0 = rows > 1 ? 187 : 193;
    let win = "";
    const pane = (x, y, inside, cls) => { const ww = w - 9; return `<svg x="${(x - ww / 2).toFixed(1)}" y="${y}" width="${ww.toFixed(1)}" height="${wh}" viewBox="${(-ww / 2).toFixed(1)} 0 ${ww.toFixed(1)} ${wh}"><path d="M-30 0h60v60h-60z" fill="${inside ? "#ffd98a" : "#5a1d40"}"/>${inside || `<path d="M0 0v60M-30 ${wh / 2}h60" stroke="#87304f" stroke-width="2.200"/>`}</svg><rect x="${(x - ww / 2).toFixed(1)}" y="${y}" width="${ww.toFixed(1)}" height="${wh}" fill="none" ${o}/><path d="M${(x - ww / 2 - 1.5).toFixed(1)} ${y + wh}h${(ww + 3).toFixed(1)}" stroke="#d98a7a" stroke-width="3"/>`; };
    rest.forEach((p, k) => {
      const r = Math.floor(k / per), inRow = r === rows - 1 ? rest.length - r * per : per;
      win += pane(180 + (k % per - (inRow - 1) / 2) * w, y0 + r * (wh + 3), put(0, wh + 40 * s, s, look(p.i), "gazer").replace('class="eyes"', 'class="eyes" style="transform:translate(0,-3.500px)"'));
    });
    // nobody in: the rest of the house is dark
    for (let r = 0; r < rows; r++) { const inRow = r === rows - 1 ? rest.length - r * per : per; for (let k = Math.ceil(inRow / 2 + .01); k < 9; k++) for (const sd of [-1, 1]) { const x = 180 + sd * (k + (inRow % 2 ? 0 : -.5)) * w; if (Math.abs(x - 180) > (inRow / 2) * w) win += pane(x, y0 + r * (wh + 3), ""); } }
    const tiles = Array.from({ length: 34 }, (_, k) => `q6 6 12 0`).join("");
    const sack = `<g><path d="M-6 66Q-34 62-36 88q0 24 28 24 26 0 24-26-2-16-14-20z" fill="#e9d6b8" ${o}/><path d="M-8 66q-6-8-3-13 8 4 14 0 3 5-1 13z" fill="#e9d6b8" ${o}/><path d="M-7 65h11" stroke="${RED}" stroke-width="4" stroke-linecap="round"/><path d="M-26 88q1-9 8-12M-20 103q8 4 16 1" fill="none" stroke="#b79a78" stroke-width="2" stroke-linecap="round"/><g transform="translate(-14 50) rotate(-18)"><rect x="-9" y="-13" width="18" height="25" rx="2" fill="${CREAM}" ${o}/><path d="M-6-10H6V9H-6z" fill="#3d2450"/><path d="M-4.500-.5q4.500-4.500 9 0-4.500 4.500-9 0z" fill="${YELLOW}"/></g><path d="M-6 66Q-34 62-36 88q0 10 6 16 10-32 34-38z" fill="#e9d6b8"/><path d="M-6 66Q-34 62-36 88q0 10 6 16" fill="none" ${o}/><path d="M-7 65h11" stroke="${RED}" stroke-width="4" stroke-linecap="round"/></g>`;
    const legs = `<g class="legs" fill="none" stroke="#160a1c" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M30 108l-9 14-14 0"/><path d="M50 108l12 9-1 13h9"/></g>`;
    return `<svg class="stage" viewBox="0 0 360 240" aria-hidden="true"><path d="M-300 184V260H700V184z" fill="#a83a55"/><path d="M-300 184h1000" stroke="${INK}" stroke-width="2.200"/><path d="M-300 184l14-24h972l14 24z" fill="#5a1d40" ${o}/><path d="M-20 172${tiles}" fill="none" stroke="#7a2749" stroke-width="2"/><path d="M-26 166${tiles}" fill="none" stroke="#7a2749" stroke-width="2" transform="translate(-30 13)"/><path d="M44 164v-34h22v34M300 164v-28h20v28" fill="#7a2749" ${o}/><path d="M40 130h30M296 136h28" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M40 130h30M296 136h28" stroke="#d98a7a" stroke-width="3" stroke-linecap="round"/>${win}` +
      `<g class="getaway"><g transform="rotate(7 184 110)">${standing(184, 142, .84, bad, "", sack + legs)}${mask(228, 78, 24, bad.i)}${paw(222, 109)}</g><path d="M108 74H84M112 96H78M106 118H88" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".55"/></g></svg>`;
  }

  // The opening: seven guests, and one of them is not like the others
  const hero = () => table([7, 1, 3, 6, 11, 14, 0].map((i, k) => ({ i, imp: k === 3, up: false })), { top: 62, high: 158 });

  // An empty chair at the table: there is room for more
  const CHAIR = `<svg class="fig chair" viewBox="0 0 80 112" aria-hidden="true"><path d="M16 120V46q0-22 24-22t24 22v74z" fill="#8a4a2e" ${o}/><path d="M23 120V48q0-16 17-16t17 16v72z" fill="#c4566a" ${o}/>${dots([[40, 50], [32, 64], [48, 64], [40, 78]], 2.200, "#8f2b45")}<circle cx="40" cy="21" r="6" fill="${YELLOW}" ${o}/></svg>`;

  // The hands that hold your card: your own guest's, whatever is on it
  const HAND = i => `<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M-6 46V14Q-6 4 6 3t24 1q9 1 9 6t-8 6H22q12 0 12 6t-10 6H20q9 1 9 6t-9 5H8" fill="${skinOf(i)}" ${o}/></svg>`;

  // Behind each guest in a photo or a coin
  const TINTS = ["#7fc0b5", "#f2b35e", "#e58a9b", "#93a8de", "#c4b0ea", "#e8a07a", "#9cc37a", "#c4b0ea", "#8cc0dc", "#e58a9b", "#a9cf9f", "#7fc0b5", "#f2b35e", "#c4b0ea", "#f2b35e", "#93a8de"];
  const tint = i => TINTS[i % 16];
  const KEYHOLE = `<svg viewBox="0 0 96 72" aria-hidden="true"><path d="M3 36Q48-22 93 36 48 94 3 36z" fill="${CREAM}" ${o}/><circle cx="48" cy="36" r="23" fill="${RED}" ${o}/><circle cx="48" cy="36" r="15.500" fill="${NIGHT}"/><path d="M48 27a5.500 5.500 0 0 1 3 10l2.500 9h-11l2.500-9a5.500 5.500 0 0 1 3-10z" fill="${YELLOW}"/><circle cx="39" cy="25" r="4" fill="#ffffff"/><path d="M12 20 6 13M27 9l-4-8M48 5v-7M69 9l4-8M84 20l6-7" stroke="${CREAM}" stroke-width="3.200" stroke-linecap="round"/></svg>`;
  const CHECK = `<svg class="check" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10.500 4 4L16 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  return { guest, head, table, hero, caught, away, tint, CHAIR, HAND, KEYHOLE, CHECK };
})();
