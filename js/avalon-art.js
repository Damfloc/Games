/* Avalon's pictures. Every card has the same frame, whoever is on it, and looks the same everywhere: the look is in
   css/avalon.css (.card), the paintings are in img/avalon/. A card is decoration for a screen reader: say its name next to it. */
const AvalonArt = (() => {
  const NAMES = { merlin: "Merlin", percival: "Percival", servant: "Loyal knight", assassin: "Assassin", morgana: "Morgana", mordred: "Mordred", oberon: "Oberon", minion: "Traitor", success: "Success", fail: "Fail" };
  const file = k => `img/avalon/${k}.webp`;
  // decoding="sync": the picture and its frame appear together, never one after the other
  const img = k => `<img src="${file(k)}" width="480" height="624" decoding="sync" draggable="false" alt="">`;
  const card = k => `<span class="card${NAMES[k].length < 10 ? " short" : ""}" aria-hidden="true">${img(k)}<b>${NAMES[k]}</b></span>`;
  const back = () => `<span class="card back" aria-hidden="true">${img("back")}</span>`;
  const ending = side => `<img class="ending" src="${file("win-" + side)}" width="1080" height="668" alt="">`;

  // Every phone fetches all of them at once, so a secret card opens without a gap and what is fetched says nothing
  let kept = [];
  const load = () => { if (!kept.length) kept = Object.keys(NAMES).concat("back", "win-good", "win-evil").map(k => { const i = new Image(); i.src = file(k); if (i.decode) i.decode().catch(() => {}); return i; }); };
  if (document.readyState === "complete") load(); else addEventListener("load", load);

  return { card, back, ending };
})();
