/* The small drawings of The Mind, as SVG text: the players' boats, the icons, and the number cards.
   Everything big is a file in img/the-mind/, cut out of small carved models into flat tones, like a printed travel poster:
   land.svg (the coast, dry), deep.svg (the same coast under water), storm.svg (the same in bad weather), ship, whale, belt, foot. */
const MindArt = (() => {
  const svg = (w, h, inside, cls) => `<svg viewBox="0 0 ${w} ${h}"${cls ? ` class="${cls}"` : ""} aria-hidden="true">${inside}</svg>`;
  const p = (d, fill) => `<path d="${d}" fill="${fill}"/>`;

  // Eight boats, one per seat. Each has its own rig, so they are told apart by shape as well as by color. Light falls from the left
  const mast = d => `<path d="${d}" stroke="#C99A6B" stroke-width="1.600" stroke-linecap="round" fill="none"/>`;
  const RIGS = [
    // sloop
    [mast("M22 4V33") + p("M23.500 4Q39 15 40 30H23.500z", "#FFF3E0") + p("M30 9.500Q39 18 40 30H34Q34 18 30 9.500z", "#D9BFD6") + p("M20.500 8V30H7Q15 21 20.500 8z", "#E07C74") + p("M20.500 8V30H15Q19 20 20.500 8z", "#B4506A"), "#C96A60", "#7A2F44"],
    // square sail with a moon on it
    [mast("M24 2V33") + p("M9 6H39V28Q24 23 9 28z", "#C9A6D8") + p("M29 6H39V28Q34 25.500 29 25z", "#9F82C6") + `<circle cx="22" cy="15" r="5.200" fill="#FFF3E0"/>`, "#8E74C2", "#5C48A4"],
    // lateen
    [mast("M20 9V33") + p("M5 28.500 38 2.500Q41 17 34 30 20 24.500 5 28.500z", "#FFD27A") + p("M38 2.500Q41 17 34 30 30 28 26.500 27.200 35 16 38 2.500z", "#D98B3A") + mast("M3.500 29.500 39 1.800"), "#B9805A", "#7A4A3C"],
    // junk, with battens
    [mast("M25 2V33") + p("M13 29 10 8Q26 1 39 9 41 20 36 29z", "#D65F62") + p("M30 4.600Q35 6 39 9 41 20 36 29H29Q33 17 30 4.600z", "#A33C55") + `<path d="M10.500 12.500 39.800 13.500M11.300 18 40 18.500M12 23.500 38.800 23.800" stroke="#FFE0C2" stroke-width="1.300"/>`, "#EBC188", "#B9805A"],
    // two masts
    [mast("M16 5V33M31 3V33") + p("M17 7 27.500 12V30H17z", "#8FC4BE") + p("M23 9.900 27.500 12V30H23z", "#5B959A") + p("M32 5 43 10.500V30H32z", "#8FC4BE") + p("M38.500 8.300 43 10.500V30H38.500z", "#5B959A") + p("M14.500 9V30H4.500Q11 21 14.500 9z", "#FFF3E0"), "#FFF3E0", "#D9BFD6"],
    // steamer
    [p("M26 8Q21 7 20 3.500 15 5 11 2 6 4 2 2.500 6 9 13 8.500 18 11 26 10.500z", "#C9B8E4") + p("M23 11H31V24H23z", "#E07C74") + p("M28 11H31V24H28z", "#B4506A") + p("M23 14H31V17H23z", "#FFF3E0") + p("M13 22H39V32H13z", "#FFF3E0") + p("M31 22H39V32H31z", "#D9BFD6") + p("M16 25H20V28.500H16zM22 25H26V28.500H22z", "#4A3896"), "#8E74C2", "#5C48A4"],
    // gaff rig with stripes
    [mast("M19 2V33") + p("M20.500 11 33 3 41 30H20.500z", "#F3B7B4") + p("M20.500 17 35.500 10.500 37 15.500 20.500 21.500zM20.500 26 39.600 22.500 41 28 20.500 30z", "#B4506A") + p("M17.500 8V30H6Q14 20 17.500 8z", "#FFF3E0"), "#93414F", "#5A2440"],
    // a full round sail in gores
    [mast("M24 3V33") + p("M12 29Q5 13 24 4 43 13 36 29 24 24 12 29z", "#8FA8E0") + p("M24 4Q16 13 18.500 27 21.500 26 24 26.300 26.500 26 29.500 27 32 13 24 4z", "#FFF3E0") + p("M24 4Q43 13 36 29 33 27.600 29.500 27 32 13 24 4z", "#6480C4"), "#FFD27A", "#D98B3A"]
  ];
  const boat = i => { const [rig, lit, dark] = RIGS[i % 8]; return svg(48, 44, rig + p("M4 33H44L39 42H10z", lit) + p("M27 33H44L39 42H24z", dark) + p("M2.500 31.300H45.500V34H2.500z", "#FFE9BE"), "boat"); };

  // A life is a lifebelt, a star is a cut brass star
  const BELT = svg(24, 24, `<circle cx="12" cy="12" r="8.21" fill="none" stroke="#FFF6E6" stroke-width="5.184"/><path d="M19.56 4.44A10.8 10.8 0 0 1 4.44 19.56L5.3 18.7A9.5 9.5 0 0 0 18.7 5.3Z" fill="#E5C9C4"/><path d="M21.4 17.32L17.32 21.4L14.32 17.12L17.12 14.32Z" fill="#C04A5E"/><path d="M6.68 21.4L2.6 17.32L6.88 14.32L9.68 17.12Z" fill="#C04A5E"/><path d="M2.6 6.68L6.68 2.6L9.68 6.88L6.88 9.68Z" fill="#C04A5E"/><path d="M17.32 2.6L21.4 6.68L17.12 9.68L14.32 6.88Z" fill="#C04A5E"/>`, "belt");
  const STAR = svg(24, 24, `<path d="M12 12.8L12 1.2L14.86 8.86Z" fill="#FFD27A"/><path d="M12 12.8L14.86 8.86L23.03 9.22Z" fill="#D98B3A"/><path d="M12 12.8L23.03 9.22L16.63 14.31Z" fill="#FFD27A"/><path d="M12 12.8L16.63 14.31L18.82 22.18Z" fill="#D98B3A"/><path d="M12 12.8L18.82 22.18L12 17.67Z" fill="#FFD27A"/><path d="M12 12.8L12 17.67L5.18 22.18Z" fill="#D98B3A"/><path d="M12 12.8L5.18 22.18L7.37 14.31Z" fill="#FFD27A"/><path d="M12 12.8L7.37 14.31L0.97 9.22Z" fill="#D98B3A"/><path d="M12 12.8L0.97 9.22L9.14 8.86Z" fill="#FFD27A"/><path d="M12 12.8L9.14 8.86L12 1.2Z" fill="#D98B3A"/><path d="M12 1.2L14.86 8.86L23.03 9.22L16.63 14.31L18.82 22.18L12 17.67L5.18 22.18L7.37 14.31L0.97 9.22L9.14 8.86Z" fill="none" stroke="#8E4A2A" stroke-width="0.8"/>`, "star");

  // The moon and slow clouds, on the same 1600 x 300 sheet as the coast
  const cloud = (x, y, w) => `M${x} ${y}h${w}q-6-7-18-6-6-8-20-5-10-8-24 0-14-4-20 4-12 0-18 7z`;
  const SKY = `<svg class="sky" viewBox="0 0 1600 300" aria-hidden="true"><circle cx="699" cy="58" r="42" fill="#FFF6E0"/><path d="M731 30A42 42 0 0 1 673 91 47 47 0 0 0 731 30z" fill="#F8E2C8"/><g fill="#FFF1E6"><path d="${cloud(812, 22, 100)}${cloud(300, 40, 120)}${cloud(1240, 30, 110)}"/><path d="${cloud(648, 104, 96)}${cloud(864, 60, 120)}${cloud(470, 84, 100)}${cloud(1120, 78, 120)}${cloud(1390, 70, 100)}${cloud(120, 82, 110)}"/></g></svg>`;
  // A few slim fish, far off
  const SCHOOL = svg(96, 40, `<path d="${[[2, 18], [18, 9], [22, 24], [38, 15], [40, 31], [56, 7], [58, 22], [74, 14], [72, 30]].map(([x, y]) => `M${x} ${y}q7-4.500 15-.6l4-2.600-1 3.400 1 3.200-4-2.400Q${x + 8} ${y + 4} ${x} ${y}z`).join("")}" fill="#8474C8"/>`);

  // A printed number card, with a strip of sea along the foot. Never read out: whoever uses it gives the words
  const card = (v, cls) => `<span class="ncard${v > 99 ? " c100" : ""}${cls ? " " + cls : ""}" style="--n:${v}" data-n="${v}"><i></i><b>${v}</b></span>`;
  const back = cls => `<span class="ncard back${cls ? " " + cls : ""}"></span>`;

  return { boat, BELT, STAR, SKY, SCHOOL, card, back };
})();
