/* Mafia's pictures. Everybody is a window: a black outline behind lit glass while they are in the game, the blinds down
   once they are out. A role card is the same window seen from close by, with the blinds up; the back of a card is the
   blinds down. The look is in css/mafia.css, the drawings are in img/mafia/. All of it is decoration for a screen
   reader: say the name next to it. */
const MafiaArt = (() => {
  const CARDS = { GODFATHER: "godfather", MAFIOSO: "mafioso", CONSIGLIERE: "consigliere", DETECTIVE: "detective", DOCTOR: "doctor", VIGILANTE: "vigilante",
    BODYGUARD: "bodyguard", MAYOR: "mayor", TOWNIE: "citizen", JESTER: "jester", SERIAL_KILLER: "killer" };
  const PEOPLE = ["bob", "bun", "curls", "short", "pony", "long", "bald", "quiff", "braids", "messy", "scarf", "side"];
  const file = k => `img/mafia/${k}.webp`;
  // decoding="sync": the picture is there the moment the blinds go up
  const img = (k, cls) => `<img class="${cls}" src="${file(k)}" width="480" height="624" decoding="sync" draggable="false" alt="">`;

  // Only once a role is public or on its owner's own card
  const card = role => img(CARDS[role] || CARDS.TOWNIE, "card");
  /* The same person has the same outline on every phone, and as long as there are enough of them no two people share one:
     it is worked out from the ids in the room, those who play before those who watch. It says nothing about anyone's role */
  function person(id, room) {
    const used = PEOPLE.map(() => 0), byId = (a, b) => (a.id < b.id ? -1 : 1);
    const all = [...room.filter(p => p.role).sort(byId), ...room.filter(p => !p.role).sort(byId)];
    for (const p of all) {
      let n = 0;
      for (const c of String(p.id)) n = (n * 31 + c.charCodeAt(0)) >>> 0;
      n %= PEOPLE.length;
      const least = Math.min(...used);
      while (used[n] > least) n = (n + 1) % PEOPLE.length;
      if (p.id === id) return img("who-" + PEOPLE[n], "who");
      used[n]++;
    }
    return img("who-" + PEOPLE[0], "who");
  }

  /* One window. inside: card(), person() or "" for nobody there. note: a word along the bottom of the glass,
     tag: a word over the top corner. blind: "shut" (plain) or "back" (with the hat: the back of a role card) */
  const win = (inside, { note = "", tag = "", blind = "shut" } = {}) => `<span class="win" aria-hidden="true">${inside}<span class="blind ${blind}"></span></span>` +
    (note ? `<span class="note">${note}</span>` : "") + (tag ? `<span class="tag">${tag}</span>` : "");

  // Every phone fetches all of them at once, so a secret card opens without a gap and what is fetched says nothing
  let kept = [];
  const load = () => {
    if (kept.length) return;
    kept = Object.values(CARDS).concat("back", "shut", "lit", PEOPLE.map(k => "who-" + k)).map(k => { const i = new Image(); i.src = file(k); if (i.decode) i.decode().catch(() => {}); return i; });
    // both skies, in the shape this screen uses, so night and day change without a flash
    const shape = matchMedia("(orientation: landscape)").matches ? "wide" : "tall";
    ["night", "day"].forEach(k => { const i = new Image(); i.src = file(`bg-${k}-${shape}`); kept.push(i); });
  };
  if (document.readyState === "complete") load(); else addEventListener("load", load);

  return { card, person, win };
})();
