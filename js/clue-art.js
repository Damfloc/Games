/* The pictures of Clue: a country house at dusk, and somebody in it did it. The suspects, weapons and rooms are painted, in lamplight and firelight.
   The large drawings are files in img/clue: s1 to s6 the suspects, w1 to w6 the weapons, r1 to r9 the rooms (their cards), back (the back
   of a card), plan.webp (the house from above, without walls), manor and storm (the house on its hill), foot. This file holds the small
   ones: the pawns and the weapons on the board, the marks of the suspects, the envelope, the dice. A pawn has one color, set by .pc-s1 to .pc-s6. */
const CLUE_MARKS = {
  s1: `<circle cx="12" cy="12" r="9"/>`, s2: `<path d="M12 1.500C21 7 21 17 12 22.500 3 17 3 7 12 1.500Z"/><path d="M12 8v10" fill="none"/>`, s3: `<path d="M12 2.500 22.500 21h-21Z"/>`, s4: `<path d="M3.500 3.500h17v17h-17Z"/>`,
  s5: `<path d="m12 1.500 3.200 6.900 7.500.900-5.500 5.200 1.400 7.400L12 18.300l-6.600 3.600 1.400-7.400L1.300 9.300l7.500-.900Z"/>`, s6: `<path d="M8 2h8v6h6v8h-6v6H8v-6H2V8h6Z"/>`
};
const PIECE = { w: 30, h: 53 };
const CLUE_LETTER = `<path d="M-31-20h62v41h-62z" fill="#1B2733"/><path d="M-31 21L-6 1h12l25 20z" fill="#2B3B49"/><path d="M-31-20L0 7l31-27z" fill="#33454F"/><path d="M-31-20L0 7l-5-12-20-15z" fill="#4C606C"/><path d="M-31-20L0 7l31-27" fill="none" stroke="#7E929C" stroke-width="1"/><circle cx="0.8" cy="5.2" r="8" fill="#0E1820" opacity=".6"/><path d="M0-4q3-1 5 1 4 1 3 4 1 3-1 5-2 4-6 3-4 2-7-1-3-2-2-6 0-4 4-5 2-2 4-1z" fill="#A83238"/><path d="M0-4q-2-1-4 1-4 1-4 5-1 3 1 5 0-6 7-11z" fill="#D9605A"/><circle cx="0.3" cy="2.8" r="2" fill="#4C1218"/><path d="M-.8 3.500h2.200l.9 4h-4z" fill="#4C1218"/>`;

document.getElementById("art").innerHTML = (() => {
  // painted pieces, with their pale line around: p1 to p6 the suspects, t1 to t6 the weapons. PIECE is the box of a pawn in board units
  const pawn = s => `<image href="img/clue/p${s[1]}.webp" width="${PIECE.w}" height="${PIECE.h}"/>` + `<g class="seal" transform="translate(9.96 41.56) scale(0.42)">${CLUE_MARKS[s]}</g>`;
  const weapon = w => `<image href="img/clue/t${w[1]}.webp" width="60" height="60"/>`;
  return ClueRules.SUSPECTS.map(s => `<g id="m-${s}" class="mk">${CLUE_MARKS[s]}</g><g id="p-${s}">${pawn(s)}</g>`).join("") +
    ClueRules.WEAPONS.map(w => `<g id="w-${w}">${weapon(w)}</g>`).join("") + `<g id="letter">${CLUE_LETTER}</g>`;
})();

// (an <svg>, not an <img>: the tests take any <img> on the game screen for a player's name that became markup)
const picture = c => `<svg class="pic" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice"><image href="img/clue/${c}.webp" width="100%" height="100%"/></svg>`;
// A pawn in its color with its mark, for text lines
const piece = s => `<svg class="piece pc-${s}" viewBox="0 0 ${PIECE.w} ${PIECE.h}" aria-hidden="true"><use href="#p-${s}"/></svg>`;
// The face in a small frame of its color, with the mark that is on the pawn. mine: the frame that means "you"
const badge = s => `<svg class="badge pc-${s}" viewBox="0 0 24 24" aria-hidden="true"><use href="#m-${s}"/></svg>`;
const coin = (s, mine) => `<span class="coin ${s} pc-${s}${mine ? " you" : ""}" aria-hidden="true"><span>${picture(s)}</span>${badge(s)}</span>`;
const youPiece = s => coin(s, true);
// Small one-ink picture for lists of names
const inkIcon = c => c[0] === "s" ? `<svg class="mono" viewBox="0 0 24 24" aria-hidden="true"><use href="#m-${c}"/></svg>`
  : `<svg class="mono" viewBox="0 0 24 24" aria-hidden="true"><path d="${c[0] === "w" ? "M4 20 17 7M13 4l7 7M6 14l4 4" : "M4 21V4h16v17M9 21V11h6v10M2 21h20"}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// The picture on a card. small: closer to the face or the thing, for a frame of any shape
const art = (c, small) => `<span class="art art-${c[0]} ${c}${small ? " small" : ""}" aria-hidden="true">${picture(c)}${c[0] === "s" ? badge(c) : ""}</span>`;
