/* Monopoly: board, districts, rules constants and event cards.
   Everything here (city, names, prices, cards) is original to this site. */
(function (global) {
  "use strict";

  var CFG = {
    startCash: 1500,
    salary: 200,        // collected when passing or landing on Harbor Gate
    jailFine: 50,
    jailMax: 3,         // roll attempts in the Lockup before the fine is forced
    taxCity: 200,       // City Levy
    taxLuxury: 100,     // Luxury Levy
    maxHouses: 4,       // houses per property; the 5th level is a hotel
    hotelLevel: 5,
    bankHouses: 32,     // total houses in the bank supply
    bankHotels: 12,     // total hotels in the bank supply
    mortgageFee: 0.10,  // interest on unmortgaging or on keeping a transferred mortgage
    maxPlayers: 6,
    size: 40
  };

  var GROUPS = {
    dock: { n: "Dockside",    c: "#1fb5a8" },
    old:  { n: "Old Quarter", c: "#c4623a" },
    mkt:  { n: "Market Row",  c: "#e0a526" },
    art:  { n: "Arts Mile",   c: "#d6479a" },
    park: { n: "Parkside",    c: "#7c5cd6" },
    uni:  { n: "University",  c: "#2f8fd8" },
    tech: { n: "Tech Park",   c: "#5b6cf2" },
    sky:  { n: "Skyline",     c: "#59b946" }
  };

  // Rent ladder [base, 1 house, 2, 3, 4, hotel]. Base rent follows the list price; the building
  // levels interpolate between classic-proportioned anchor points [price, rent] so cheap
  // properties pay relatively more and expensive ones relatively less.
  var LADDER = [
    null,
    [[60, 10], [100, 30], [140, 50], [200, 80], [300, 130], [350, 175], [400, 200]],     // 1 house
    [[60, 30], [100, 90], [140, 150], [200, 200], [300, 300], [350, 500], [400, 1000]],   // 2 houses
    [[60, 90], [100, 270], [140, 450], [200, 600], [300, 900], [350, 1100], [400, 1400]], // 3 houses
    [[60, 160], [100, 400], [140, 625], [200, 800], [300, 1000], [350, 1300], [400, 1700]], // 4 houses
    [[60, 250], [100, 550], [140, 750], [200, 1000], [300, 1275], [350, 1500], [400, 2000]] // hotel
  ];
  function interp(tbl, p) {
    if (p <= tbl[0][0]) return tbl[0][1];
    for (var k = 1; k < tbl.length; k++) {
      if (p <= tbl[k][0]) {
        var a = tbl[k - 1], b = tbl[k];
        return a[1] + (b[1] - a[1]) * (p - a[0]) / (b[0] - a[0]);
      }
    }
    return tbl[tbl.length - 1][1];
  }
  function baseRent(p) {
    if (p >= 350) return Math.round(p * 0.3 - 70);
    return Math.max(2, Math.round(p / 10) - 4);
  }
  function rentLadder(p) {
    var r = [baseRent(p)];
    for (var lv = 1; lv <= 5; lv++) {
      var v = interp(LADDER[lv], p);
      v = v >= 100 ? Math.round(v / 5) * 5 : Math.round(v);
      if (v <= r[lv - 1]) v = r[lv - 1] + 1;
      r.push(v);
    }
    return r;
  }
  // House price by side of the board: 50 / 100 / 150 / 200
  function houseCost(i) { return 50 * (Math.floor((i - 1) / 10) + 1); }
  function prop(i, n, g, p) {
    return { i: i, t: "prop", n: n, g: g, p: p, r: rentLadder(p), u: houseCost(i) };
  }
  function transit(i, n, icon) { return { i: i, t: "transit", n: n, p: 200, r: [25, 50, 100, 200], icon: icon }; }
  function util(i, n, icon) { return { i: i, t: "util", n: n, p: 150, r: [4, 10], icon: icon }; }

  // Two separate 16-card decks, each with its own event spaces.
  var DECKS = {
    A: { n: "Town Crier",  icon: "📯" },
    B: { n: "Lucky Break", icon: "🍀" }
  };
  function ev(i, deck) { return { i: i, t: "event", n: DECKS[deck].n, icon: DECKS[deck].icon, deck: deck }; }

  // 40 spaces, clockwise from the top-left corner (11x11 ring).
  var SPACES = [
    { i: 0, t: "start", n: "Harbor Gate", icon: "🏁" },
    prop(1, "Net Lane", "dock", 60),
    ev(2, "A"),
    prop(3, "Anchor Wharf", "dock", 70),
    { i: 4, t: "tax", n: "City Levy", icon: "🧾", p: CFG.taxCity },
    transit(5, "Harbor Ferry", "⛴️"),
    prop(6, "Lantern Alley", "old", 100),
    ev(7, "B"),
    prop(8, "Clocktower Sq.", "old", 110),
    prop(9, "Cobble Hill", "old", 120),
    { i: 10, t: "jail", n: "The Lockup", icon: "🔒" },
    prop(11, "Spice Market", "mkt", 140),
    util(12, "Wind Farm", "🌬️"),
    prop(13, "Saffron Street", "mkt", 150),
    prop(14, "Bazaar Gate", "mkt", 160),
    transit(15, "Funicular", "🚠"),
    prop(16, "Willow Walk", "park", 180),
    ev(17, "A"),
    prop(18, "Fountain Green", "park", 190),
    prop(19, "Bandstand Row", "park", 200),
    { i: 20, t: "rest", n: "Rooftop Garden", icon: "🌿" },
    prop(21, "Gallery Row", "art", 220),
    ev(22, "B"),
    prop(23, "Mural Lane", "art", 230),
    prop(24, "Opera Steps", "art", 240),
    transit(25, "Skytram", "🚝"),
    prop(26, "Library Court", "uni", 260),
    prop(27, "Observatory Rd.", "uni", 270),
    util(28, "Desal Works", "💧"),
    prop(29, "Scholars Quad", "uni", 280),
    { i: 30, t: "golock", n: "Inspector's Office", icon: "🕵️" },
    prop(31, "Circuit Yard", "tech", 300),
    prop(32, "Data Hub", "tech", 310),
    ev(33, "A"),
    prop(34, "Foundry Park", "tech", 320),
    transit(35, "Night Owl Bus", "🚌"),
    ev(36, "B"),
    prop(37, "Skyline Terrace", "sky", 350),
    { i: 38, t: "tax", n: "Luxury Levy", icon: "💎", p: CFG.taxLuxury },
    prop(39, "Crown Tower", "sky", 400)
  ];

  // Cards (16 per deck). t: gain | pay | moveTo | moveBy | jail | jailcard | collectEach | payEach | repair | nearTransit | nearUtil
  // moveTo / nearX collect the salary when they pass or land on Harbor Gate.
  var CARDS = [
    // ---- Deck A: Town Crier ----
    { id: "a1",  deck: "A", t: "moveTo", to: 0,  text: "The harbor bell rings for you. Advance to Harbor Gate and collect $200." },
    { id: "a2",  deck: "A", t: "moveTo", to: 24, text: "A theatre troupe saves you a seat. Advance to Opera Steps. If you pass Harbor Gate, collect $200." },
    { id: "a3",  deck: "A", t: "moveTo", to: 11, text: "Your cousin runs a spice stall. Advance to Spice Market. If you pass Harbor Gate, collect $200." },
    { id: "a4",  deck: "A", t: "moveTo", to: 5,  text: "The ferry whistle blows for you. Advance to Harbor Ferry. If you pass Harbor Gate, collect $200." },
    { id: "a5",  deck: "A", t: "nearTransit", text: "Hop on the closest transit line. If someone owns it, pay them double rent; if nobody does, you may buy it." },
    { id: "a6",  deck: "A", t: "nearTransit", text: "The next tram is yours to catch. Advance to the nearest transit line and pay its owner double rent, or buy it if it is free." },
    { id: "a7",  deck: "A", t: "nearUtil", text: "A pipe bursts nearby. Advance to the nearest utility. If it is owned, roll the dice and pay the owner ten times the roll; if not, you may buy it." },
    { id: "a8",  deck: "A", t: "gain", amt: 50,  text: "A pigeon-racing bet pays off. Collect $50." },
    { id: "a9",  deck: "A", t: "gain", amt: 150, text: "Your rooftop beehives win a ribbon at the fair. Collect $150." },
    { id: "a10", deck: "A", t: "jailcard", text: "A night guard owes you a favour. Keep this card to leave the Lockup for free, or sell it to another player." },
    { id: "a11", deck: "A", t: "moveBy", n: -3, text: "A sudden detour sends you back three spaces." },
    { id: "a12", deck: "A", t: "jail", text: "The Inspector wants a word. Go directly to the Lockup. Do not pass Harbor Gate, do not collect $200." },
    { id: "a13", deck: "A", t: "repair", per: 25, hotel: 100, text: "Storm season. Pay $25 for each house and $100 for each hotel you own." },
    { id: "a14", deck: "A", t: "pay", amt: 15, text: "A pigeon chewed up your tram timetable. Pay $15 for reprints." },
    { id: "a15", deck: "A", t: "payEach", amt: 50, text: "You host a street banquet. Pay each other player $50." },
    { id: "a16", deck: "A", t: "gain", amt: 100, text: "The harbor board refunds an old surcharge. Collect $100." },
    // ---- Deck B: Lucky Break ----
    { id: "b1",  deck: "B", t: "gain", amt: 200, text: "A forgotten savings jar turns up behind the stove. Collect $200." },
    { id: "b2",  deck: "B", t: "gain", amt: 100, text: "You sell a painting at the weekend market. Collect $100." },
    { id: "b3",  deck: "B", t: "gain", amt: 45,  text: "A lost wallet you handed in earns a reward. Collect $45." },
    { id: "b4",  deck: "B", t: "gain", amt: 20,  text: "Your lemonade stand does well. Collect $20." },
    { id: "b5",  deck: "B", t: "gain", amt: 75,  text: "A neighbour pays you for mending their boat. Collect $75." },
    { id: "b6",  deck: "B", t: "collectEach", amt: 10, text: "It is your birthday in the neighbourhood. Collect $10 from every player." },
    { id: "b7",  deck: "B", t: "collectEach", amt: 50, text: "You sell a share in the ferry. Every other player pays you $50." },
    { id: "b8",  deck: "B", t: "jailcard", text: "A friendly warden slips you a pass. Keep this card to leave the Lockup for free, or sell it to another player." },
    { id: "b9",  deck: "B", t: "repair", per: 40, hotel: 115, text: "The city inspects your buildings. Pay $40 for each house and $115 for each hotel you own." },
    { id: "b10", deck: "B", t: "pay", amt: 50,  text: "Pay a $50 fine for setting off fireworks after curfew." },
    { id: "b11", deck: "B", t: "pay", amt: 100, text: "A leaking roof needs patching. Pay $100." },
    { id: "b12", deck: "B", t: "pay", amt: 150, text: "New lamp posts line your street and you share the bill. Pay $150." },
    { id: "b13", deck: "B", t: "moveTo", to: 39, text: "A developer invites you to Crown Tower. Advance there. If you pass Harbor Gate, collect $200." },
    { id: "b14", deck: "B", t: "jail", text: "Caught crossing the rooftops after curfew. Go directly to the Lockup. Do not pass Harbor Gate, do not collect $200." },
    { id: "b15", deck: "B", t: "moveTo", to: 16, text: "Take a stroll through Willow Walk. Advance there. If you pass Harbor Gate, collect $200." },
    { id: "b16", deck: "B", t: "nearUtil", text: "The lights flicker. Advance to the nearest utility. If it is owned, roll the dice and pay the owner ten times the roll; if not, you may buy it." }
  ];

  var TRANSIT_IDX = [], UTIL_IDX = [], GROUP_IDX = {};
  SPACES.forEach(function (s) {
    if (s.t === "transit") TRANSIT_IDX.push(s.i);
    if (s.t === "util") UTIL_IDX.push(s.i);
    if (s.t === "prop") { (GROUP_IDX[s.g] = GROUP_IDX[s.g] || []).push(s.i); }
  });

  // Grid coordinates (col,row) on the 11x11 ring for space i, clockwise from top-left.
  var GRID = 11, SIDE = GRID - 1, JAIL = 10;
  function coords(i) {
    if (i <= SIDE) return { c: i, r: 0 };
    if (i <= 2 * SIDE) return { c: SIDE, r: i - SIDE };
    if (i <= 3 * SIDE) return { c: SIDE - (i - 2 * SIDE), r: SIDE };
    return { c: 0, r: SIDE - (i - 3 * SIDE) };
  }

  global.MONOPOLY = {
    CFG: CFG, GROUPS: GROUPS, SPACES: SPACES, CARDS: CARDS, DECKS: DECKS,
    TRANSIT_IDX: TRANSIT_IDX, UTIL_IDX: UTIL_IDX, GROUP_IDX: GROUP_IDX,
    coords: coords, GRID: GRID, SIDE: SIDE, JAIL: JAIL
  };
})(typeof window !== "undefined" ? window : globalThis);
