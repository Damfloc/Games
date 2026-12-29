/* The small drawings of The Mind, as SVG text: boats, lifebelts, the starfish, who swims by, and the number cards.
   The big scenes are files in img/the-mind/: harbour.svg (dry) and deep.svg (the same harbour under water), floor.svg, cove.svg. */
const MindArt = (() => {
  const svg = (w, h, inside, cls) => `<svg viewBox="0 0 ${w} ${h}"${cls ? ` class="${cls}"` : ""} aria-hidden="true">${inside}</svg>`;

  // Eight little boats, one per seat: told apart by the picture on the sail as well as by color
  const SAILS = [
    ["#fff0c4", "#c4473c", `<path d="M23 12.500h10.900l3.200 5H23zM23 23h17l.9 4.500H23z" fill="#6b4fb0"/>`],
    ["#6b4fb0", "#fff0c4", `<path d="M33.800 26.800a5.800 5.800 0 1 1-.4-9.600 4.900 4.900 0 0 0 .4 9.600z" fill="#ffd05c"/>`],
    ["#ffd05c", "#6b4fb0", `<circle cx="27" cy="13" r="2" fill="#a93a35"/><circle cx="33" cy="18" r="2" fill="#a93a35"/><circle cx="27" cy="21.500" r="2" fill="#a93a35"/><circle cx="35" cy="26" r="2" fill="#a93a35"/>`],
    ["#ffffff", "#ffd05c", `<path d="M23 21a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 4.800 1.800Q41 26 41 31H23z" fill="#5a78d1"/>`],
    ["#c4473c", "#ffffff", `<path d="m30 15 1.900 4 4.400.500-3.200 3 .8 4.300-3.900-2.100-3.900 2.100.8-4.300-3.200-3 4.400-.5z" fill="#fff0c4" stroke="#fff0c4" stroke-linejoin="round"/>`],
    ["#b4a8ea", "#fff0c4", `<path d="M25 22q5-5.500 10 0l3.500-3v6L35 22q-5 5.500-10 0z" fill="#221850"/><circle cx="28" cy="21.300" r="1" fill="#fff"/>`],
    ["#f0b3a6", "#6b4fb0", `<path d="M24.500 27a6.500 6.500 0 0 1 13 0z" fill="#a93a35"/><path d="M31 14.500v3M24.800 17l2 2.400M37.200 17l-2 2.400" stroke="#a93a35" stroke-width="1.800" stroke-linecap="round"/>`],
    ["#2f8f8a", "#ffd05c", `<path d="M23 10.500 31 31h-8zM33 12.200 41 31h-4.500L28.800 7.600z" fill="#fff0c4"/>`]
  ];
  const boat = i => {
    const [main, jib, mark] = SAILS[i % 8];
    return svg(48, 45, `<path d="M23 4Q42 15 41 31H23z" fill="${main}"/>${mark}<path d="M20 8v23H7Q15 22 20 8z" fill="${jib}"/><path d="M21.500 2.500V34" stroke="#221850" stroke-width="2.400" stroke-linecap="round"/><path d="M23 4Q42 15 41 31H23zM20 8v23H7Q15 22 20 8z" fill="none" stroke="#221850" stroke-width="1.500" stroke-linejoin="round"/><path d="M3.500 33.500h41L39 43H10.500z" fill="#221850" stroke="#221850" stroke-width="2" stroke-linejoin="round"/><path d="M6 36.300h36.500" stroke="#fff0c4" stroke-width="2.200"/>`, "boat");
  };

  // A life is a lifebelt
  const ring = `<circle cx="16" cy="16" r="10" fill="none" stroke="#221850" stroke-width="10.500"/><circle cx="16" cy="16" r="10" fill="none" stroke="#fffdf6" stroke-width="7.500"/><circle cx="16" cy="16" r="10" fill="none" stroke="#c4473c" stroke-width="7.500" stroke-dasharray="7.854 7.854" stroke-dashoffset="3.927"/>`;
  const BELT = svg(32, 32, ring, "belt");
  // A star is a starfish
  const STAR = svg(32, 32, `<path d="M16 5l3.200 7.200 7.900.8-5.900 5.300 1.700 7.700-6.900-4-6.900 4 1.700-7.700L4.900 13l7.900-.8z" fill="#ffd05c" stroke="#221850" stroke-width="7" stroke-linejoin="round"/><path d="M16 5l3.200 7.200 7.900.8-5.900 5.300 1.700 7.700-6.900-4-6.900 4 1.700-7.700L4.900 13l7.900-.8z" fill="#ffd05c" stroke="#ffd05c" stroke-width="3.600" stroke-linejoin="round"/><g fill="#a86a08"><circle cx="16" cy="16.500" r="1.400"/><circle cx="16" cy="9.500" r="1.200"/><circle cx="9.800" cy="14.500" r="1.200"/><circle cx="22.200" cy="14.500" r="1.200"/><circle cx="12.300" cy="21.800" r="1.200"/><circle cx="19.700" cy="21.800" r="1.200"/></g>`, "fishstar");

  // Who lives down there. Faces right
  const fish = (body, fin) => svg(44, 26, `<path d="M11 13Q3 3 2 5q-1 4 2 8-3 4-2 8 1 2 9-8z" fill="${fin}"/><path d="M20 5q4-5 11-4l-2 6zM20 21q3 5 9 4l-1-6z" fill="${fin}"/><path d="M8 13Q17 2 30 4q9 2 12 9-3 7-12 9Q17 24 8 13z" fill="${body}"/><path d="M27 4.500q-6 8.500 0 17M20.500 6q-5 7 0 14" fill="none" stroke="${fin}" stroke-width="2.600" stroke-linecap="round"/><circle cx="35" cy="11" r="2.900" fill="#fffdf6"/><circle cx="35.700" cy="11" r="1.500" fill="#221850"/>`);
  const FISH = [fish("#ffd05c", "#e0705c"), fish("#e0705c", "#fff0c4"), fish("#b4a8ea", "#fff0c4")];
  const JELLY = svg(34, 48, `<path d="M8 20q-4 7 0 12t-1 11M14 21q-3 8 0 13t-1 12M20 21q3 8 0 13t1 12M26 20q4 7 0 12t1 11" fill="none" stroke="#cfc6f5" stroke-width="2.200" stroke-linecap="round"/><path d="M2 21Q2 3 17 3t15 18a3.750 3.750 0 0 1-7.500 0 3.750 3.750 0 0 1-7.500 0 3.750 3.750 0 0 1-7.500 0A3.750 3.750 0 0 1 2 21z" fill="#e9b7d8"/><path d="M7 15Q8 8 14 7" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round"/><circle cx="12.500" cy="16" r="1.500" fill="#221850"/><circle cx="21.500" cy="16" r="1.500" fill="#221850"/>`);
  const WHALE = svg(128, 62, `<path d="M20 31Q12 30 9 20 1 19 1 8q10-1 14 7 5-7 14-5-1 9-8 12 2 6 9 7z" fill="#8f82dd"/><path d="M18 27Q34 34 50 20 66 8 90 11q30 4 35 26-6 17-33 19Q38 60 18 27z" fill="#8f82dd"/><path d="M124 40q-8 15-32 16-26 1-44-10 24 3 44-3 18-5 32-3z" fill="#ded7fa"/><path d="M58 49q8 2 17 1M66 53.500q9 1.500 18 0M80 47q9-1 18-4" fill="none" stroke="#a79be2" stroke-width="1.800" stroke-linecap="round"/><path d="M72 44q-3 13-16 15 0-11 6-16z" fill="#7566c9"/><path d="M124 39.500q-10 .5-18-3" fill="none" stroke="#43379a" stroke-width="2" stroke-linecap="round"/><circle cx="101" cy="30" r="2.600" fill="#221850"/><circle cx="102" cy="29.200" r=".9" fill="#fff"/><path d="M60 20q5-4 11-5M56 27q4-3 8-4" stroke="#b4a8ea" stroke-width="2" stroke-linecap="round" fill="none"/>`);
  const GULL = svg(30, 24, `<path d="M12 18v5M17 18v5M10 23h4M15 23h4" stroke="#e0a030" stroke-width="1.800" stroke-linecap="round"/><path d="M1 13q5-1 8-4 2-6 8-6 5 0 6 5 0 11-10 11Q5 19 1 13z" fill="#fffdf6"/><path d="M2 13q6 0 11-4 6 1 5 5-3 4-9 3.500Q4 17 2 13z" fill="#8f82dd"/><path d="M22.500 6 28 8.200l-5.500 1z" fill="#e0a030"/><circle cx="19.500" cy="6.700" r="1.200" fill="#221850"/>`);

  const HULL = svg(124, 34, `<path d="M4 6h116L107 30q-2 3-6 3H23q-4 0-6-3z" fill="#a5735f" stroke="#221850" stroke-width="2.600" stroke-linejoin="round"/><path d="M11 17.500h102M16.500 26h91" stroke="#7b5148" stroke-width="2"/><path d="M1.500 5.500h121" stroke="#221850" stroke-width="8" stroke-linecap="round"/><path d="M2 5h120" stroke="#fff0c4" stroke-width="4.400" stroke-linecap="round"/><g fill="none" stroke="#221850" stroke-width="1.400"><circle cx="30" cy="18" r="5.200" fill="#fff0c4"/><circle cx="94" cy="18" r="5.200" fill="#fff0c4"/></g><circle cx="30" cy="18" r="2" fill="#43379a"/><circle cx="94" cy="18" r="2" fill="#43379a"/>`, "hull");

  // A printed number card. The tide on it stands as high as its number. Never read out: whoever uses it gives the words
  const card = (v, cls) => `<span class="ncard${v > 99 ? " c100" : ""}${cls ? " " + cls : ""}" style="--n:${v}" data-n="${v}"><i></i><b>${v}</b></span>`;
  const back = cls => `<span class="ncard back${cls ? " " + cls : ""}"></span>`;

  return { boat, BELT, STAR, FISH, JELLY, WHALE, GULL, HULL, card, back };
})();
