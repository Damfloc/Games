/* Property Tycoon: board, districts, rules constants and event cards.
   Everything here (city, names, prices, cards) is original to this site. */
(function (global) {
  "use strict";

  var CFG = {
    startCash: 800,
    salary: 120,        // collected when passing or landing on Harbor Gate
    jailFine: 50,
    jailMax: 3,         // roll attempts in the Lockup before the fine is forced
    tax: 100,
    maxUpgrades: 3,
    maxPlayers: 6,
    size: 28
  };

  var GROUPS = {
    dock: { n: "Dockside",    c: "#1fb5a8" },
    old:  { n: "Old Quarter", c: "#c4623a" },
    mkt:  { n: "Market Row",  c: "#e0a526" },
    art:  { n: "Arts Mile",   c: "#d6479a" },
    tech: { n: "Tech Park",   c: "#5b6cf2" },
    sky:  { n: "Skyline",     c: "#59b946" }
  };

  // Rent ladder for a district property: base, 1, 2, 3 upgrades. Owning the whole district doubles the base.
  function prop(i, n, g, p) {
    var b = 2 * Math.round(p / 12);
    return { i: i, t: "prop", n: n, g: g, p: p, r: [b, b * 3, b * 7, b * 12], u: Math.round(p / 20) * 10 };
  }
  function transit(i, n, icon) { return { i: i, t: "transit", n: n, p: 140, r: [25, 50, 100], icon: icon }; }
  function util(i, n, icon) { return { i: i, t: "util", n: n, p: 120, r: [4, 10], icon: icon }; }

  // 28 spaces, clockwise from the top-left corner.
  var SPACES = [
    { i: 0, t: "start", n: "Harbor Gate", icon: "🏁" },
    prop(1, "Net Lane", "dock", 60),
    { i: 2, t: "event", n: "Town Crier", icon: "📯" },
    prop(3, "Anchor Wharf", "dock", 70),
    { i: 4, t: "tax", n: "City Levy", icon: "🧾", p: 100 },
    transit(5, "Harbor Ferry", "⛴️"),
    prop(6, "Lantern Alley", "old", 100),
    { i: 7, t: "rest", n: "Rooftop Garden", icon: "🌿" },
    prop(8, "Clocktower Sq.", "old", 110),
    util(9, "Wind Farm", "🌬️"),
    prop(10, "Cobble Hill", "old", 120),
    prop(11, "Spice Market", "mkt", 140),
    { i: 12, t: "event", n: "Town Crier", icon: "📯" },
    prop(13, "Saffron Street", "mkt", 150),
    { i: 14, t: "golock", n: "Inspector's Office", icon: "🕵️" },
    prop(15, "Bazaar Gate", "mkt", 160),
    transit(16, "Funicular", "🚠"),
    prop(17, "Gallery Row", "art", 180),
    util(18, "Desal Works", "💧"),
    prop(19, "Mural Lane", "art", 190),
    prop(20, "Opera Steps", "art", 210),
    { i: 21, t: "jail", n: "The Lockup", icon: "🔒" },
    prop(22, "Circuit Yard", "tech", 230),
    transit(23, "Skytram", "🚝"),
    prop(24, "Data Hub", "tech", 240),
    prop(25, "Foundry Park", "tech", 260),
    prop(26, "Skyline Terrace", "sky", 300),
    prop(27, "Crown Tower", "sky", 340)
  ];

  // Event cards drawn on "Town Crier" spaces.
  // t: gain | pay | moveTo | moveBy | jail | jailcard | collectEach | repair | nearTransit
  var CARDS = [
    { id: "c1",  t: "gain", amt: 80,  text: "A street fair rents your corner for the weekend. Collect $80." },
    { id: "c2",  t: "gain", amt: 50,  text: "Your rooftop beehives win a ribbon. Collect $50." },
    { id: "c3",  t: "gain", amt: 100, text: "The harbor board refunds an old surcharge. Collect $100." },
    { id: "c4",  t: "gain", amt: 60,  text: "A lost wallet you handed in earns a reward. Collect $60." },
    { id: "c5",  t: "pay",  amt: 60,  text: "Streetlight repair bill lands on your desk. Pay $60." },
    { id: "c6",  t: "pay",  amt: 40,  text: "A pigeon chewed through the tram timetable and you printed new ones. Pay $40." },
    { id: "c7",  t: "pay",  amt: 75,  text: "You host a block party and the caterer sends the invoice. Pay $75." },
    { id: "c8",  t: "moveTo", to: 0,  text: "Take the express tram back to Harbor Gate. Collect your salary on arrival." },
    { id: "c9",  t: "moveTo", to: 27, text: "A developer invites you to tour Crown Tower. Go there; buy it if it is for sale." },
    { id: "c10", t: "moveTo", to: 3,  text: "Sail over to Anchor Wharf. If you pass Harbor Gate on the way, collect your salary." },
    { id: "c11", t: "moveTo", to: 17, text: "A gallery opening needs you. Go to Gallery Row." },
    { id: "c12", t: "moveBy", n: -3,  text: "A sudden detour sends you back 3 spaces." },
    { id: "c13", t: "moveBy", n: 4,   text: "A friendly cyclist gives you a lift. Move forward 4 spaces." },
    { id: "c14", t: "jail",   text: "The inspector wants a word. Go straight to the Lockup." },
    { id: "c15", t: "jailcard", text: "A night guard owes you a favour. Keep this card to leave the Lockup for free." },
    { id: "c16", t: "collectEach", amt: 20, text: "It is your birthday in the neighbourhood. Collect $20 from every player." },
    { id: "c17", t: "repair", per: 25, text: "Storm season. Pay $25 for every upgrade you own." },
    { id: "c18", t: "nearTransit", text: "Hop on the nearest transit line. If someone owns it, pay them double rent; otherwise you may buy it." }
  ];

  var TRANSIT_IDX = [], UTIL_IDX = [], GROUP_IDX = {};
  SPACES.forEach(function (s) {
    if (s.t === "transit") TRANSIT_IDX.push(s.i);
    if (s.t === "util") UTIL_IDX.push(s.i);
    if (s.t === "prop") { (GROUP_IDX[s.g] = GROUP_IDX[s.g] || []).push(s.i); }
  });

  // Grid coordinates (col,row) on the 8x8 ring for space i, clockwise from top-left.
  function coords(i) {
    if (i <= 7) return { c: i, r: 0 };
    if (i <= 14) return { c: 7, r: i - 7 };
    if (i <= 21) return { c: 7 - (i - 14), r: 7 };
    return { c: 0, r: 7 - (i - 21) };
  }

  global.TYCOON = {
    CFG: CFG, GROUPS: GROUPS, SPACES: SPACES, CARDS: CARDS,
    TRANSIT_IDX: TRANSIT_IDX, UTIL_IDX: UTIL_IDX, GROUP_IDX: GROUP_IDX,
    coords: coords
  };
})(typeof window !== "undefined" ? window : globalThis);
