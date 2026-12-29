/* Where everybody sits around the table, seen from this phone: I am at the bottom, the player after me is on my left,
   and so on clockwise. seatSpots(n) gives the places of the n others as [x, y], 0..1 across and down the table.
   seatStyle(n, i) is the same as a style for css/seats.css. */
const SEAT_SPOTS = [[], [[.5, 0]], [[0, .13], [1, .13]], [[0, .46], [.5, 0], [1, .46]], [[0, .56], [.18, 0], [.82, 0], [1, .56]],
  [[0, .62], [0, .16], [.5, 0], [1, .16], [1, .62]], [[0, .7], [0, .34], [.2, 0], [.8, 0], [1, .34], [1, .7]],
  [[0, .74], [0, .4], [.02, .06], [.5, 0], [.98, .06], [1, .4], [1, .74]], [[0, .87], [0, .58], [0, .29], [.2, 0], [.8, 0], [1, .29], [1, .58], [1, .87]],
  [[0, .87], [0, .58], [0, .29], [.01, .01], [.5, 0], [.99, .01], [1, .29], [1, .58], [1, .87]]];
function seatSpots(n) {
  if (n < SEAT_SPOTS.length) return SEAT_SPOTS[n];
  // More than nine (somebody watching a full table): evenly around an oval
  return Array.from({ length: n }, (_, i) => { const a = Math.PI * (.5 + 2 * (i + 1) / (n + 1)); return [.5 + Math.cos(a) / 2, .42 + Math.sin(a) * .42]; });
}
function seatStyle(n, i) { const [x, y] = seatSpots(n)[i]; return `--x:${+x.toFixed(3)};--y:${+y.toFixed(3)}`; }
