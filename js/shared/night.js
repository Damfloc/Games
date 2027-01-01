/* ==========================================================================
   NIGHT: one evening, many games. The host picks the next game and every phone in the room goes along,
   with the same names and a count of who has won tonight.
   Load after ui.js, with css/night.css. Needs from the page (plain top-level names): client, clientId, currentRoom,
   gameState, roomRoster or roomPlayers, isHost() (or isRoomHost(), isCurrentUserHost()), #player-name-input, #room-code-input, and
     onMessageArrived(message)   starts with: if (Night.heard(message)) return;
     createRoom()                enterRoom(code, true), or a code made with: Night.code() || "ABC-..."
     Night.winners = () => ...   the ids that won once the game is over, else null (room.js games: not needed)
     Night.leaders = () => ...   instead, for games without an end: who is ahead when the room moves on
     class "night-go"            on every "Play another game" button; only the host sees them

   Each room has a second topic, damfloc/night/<ROOM>, with one message that stays there (retained):
   { room, by, at, tally: { name: wins }, go: { page, code }, names: { clientId: name } }. A phone that was locked
   while the others moved finds "go" there when it wakes up, and somebody who joins late finds the tally.
   ========================================================================== */
(function (global) {
  'use strict';

  // page, name, code letters, fewest and most players, time, lid, print, bottom of the box: as on index.html
  const GAMES = [
    ['wavelength', 'Wavelength', 'WAVE', 2, 0, '20 min', '#0c6470', '#fdf3dc', '#f0a23b'],
    ['bang', 'Bang', 'BANG', 1, 8, '30 min', '#dba862', '#43190a', '#7a3a1a'],
    ['mafia', 'Mafia', 'MAF', 4, 0, '30 min', '#8f1318', '#f4edcb', '#0f1215'],
    ['apples-to-apples', 'Apples to Apples', 'APL', 3, 10, '30 min', '#7dbb3c', '#14290a', '#c5281c'],
    ['exploding-kittens', 'Exploding Kittens', 'EXK', 2, 10, '15 min', '#f2a3ad', '#2e1018', '#b81d2c'],
    ['quiplash', 'Quiplash', 'QUI', 3, 16, '15 min', '#ff8f1f', '#151c47', '#151c47'],
    ['just-one', 'Just One', 'ONE', 3, 12, '20 min', '#2350c4', '#ffffff', '#ffcc2e'],
    ['coup', 'Coup', 'COU', 2, 6, '15 min', '#c9ccd3', '#2a0d16', '#7a1730'],
    ['avalon', 'Avalon', 'AVA', 5, 10, '30 min', '#ecdcb2', '#8f1c14', '#1d3576'],
    ['saboteur', 'Saboteur', 'SAB', 3, 10, '30 min', '#3e2616', '#f4e9cf', '#d6b480'],
    ['headbands', 'Headbands', 'HDB', 2, 0, '15 min', '#f8c62e', '#3a2204', '#e0552b'],
    ['the-mind', 'The Mind', 'MND', 2, 8, '20 min', '#b4a8ea', '#221850', '#43379a'],
    ['codenames', 'Codenames', 'SPY', 4, 0, '20 min', '#1c4a97', '#ffffff', '#b92a26'],
    ['Pictionary', 'Pictionary', 'PIC', 4, 12, '30 min', '#fcfcf8', '#1b2a52', '#2f7fd1'],
    ['uno', 'UNO', 'UNO', 2, 10, '20 min', '#18171c', '#ffffff', '#e8b71a'],
    ['clue', 'Clue', 'CLU', 3, 6, '45 min', '#a7b8c5', '#17212e', '#f0b429'],
    ['forbidden-island', 'Forbidden Island', 'ISL', 2, 4, '30 min', '#e6c98f', '#12343b', '#43b5aa'],
    ['imposter', 'Imposter', 'IMP', 3, 0, '15 min', '#f47a5b', '#2c1230', '#2c1738'],
    ['battleship', 'Battleships', 'SEA', 2, 6, '20 min', '#12315a', '#e9f1f8', '#7c93ab'],
    ['draw-telephone', 'Draw Telephone', 'TEL', 3, 10, '20 min', '#a5dfc2', '#143c30', '#f2f2ea'],
    ['catan', 'Catan', 'CTN', 3, 4, '1½ hours', '#1c4a6b', '#f6ecd6', '#e2bf7d'],
    ['ticket-to-ride', 'Ticket to Ride', 'TTR', 2, 5, '1 hour', '#b4482a', '#fff3d9', '#f2e3c0'],
    ['Fibbage', 'Fibbage', 'FIB', 3, 8, '20 min', '#3d2f8f', '#f4f1ff', '#c5e04c'],
    ['family-feud', 'Family Feud', 'FEU', 2, 16, '20 min', '#35c2c0', '#2c1233', '#ff9148'],
    ['Monopoly', 'Monopoly', 'MON', 2, 6, '30 min or more', '#1a5740', '#f8f0da', '#f3ead2']
  ].map(([page, name, letters, min, max, time, lid, print, base]) => ({ page, name, letters, min, max: max || Infinity, time, lid, print, base }));

  const FOLLOW_MS = 3 * 60 * 60 * 1000;   // an older "go" belongs to another evening
  const HANDOFF_MS = 2 * 60 * 1000;
  const HOST_GOES_MS = 900, OTHERS_GO_MS = 2600;   // the host is there first and opens the room

  let tally = {}, tallyRoom = '', counted = false;
  let heardClient = null, heardRoom = '', preset = '', madeHere = '', moving = false, picker = null;

  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const read = (k, d) => { try { return JSON.parse(sessionStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { if (v) sessionStorage.setItem(k, JSON.stringify(v)); else sessionStorage.removeItem(k); } catch (e) {} };

  // ---------- What the page knows ----------
  const alone = () => (typeof isSoloMode !== 'undefined' && isSoloMode) || (typeof isSoloPassAndPlay !== 'undefined' && isSoloPassAndPlay);
  const room = () => typeof currentRoom === 'undefined' || !currentRoom || alone() ? '' : currentRoom;
  const hosting = () => typeof isRoomHost === 'function' ? isRoomHost() : typeof isHost === 'function' ? isHost() : typeof isCurrentUserHost === 'function' && isCurrentUserHost();
  const made = () => madeHere === room() || (typeof madeRoom !== 'undefined' && !!madeRoom && madeRoom === room());
  const people = () => Object.values(typeof roomRoster !== 'undefined' ? roomRoster : typeof roomPlayers !== 'undefined' ? roomPlayers : {}).filter(p => p && p.id && !p.isBot);
  const here = () => { const p = decodeURIComponent(location.pathname.split('/').pop()).replace(/\.html$/, '').toLowerCase(); return GAMES.find(g => g.page.toLowerCase() === p); };
  function nameOf(id) {
    const p = people().find(x => x.id === id) || (gameState.players && gameState.players[id]);
    return p && p.name ? String(p.name) : '';
  }
  function winnersNow() {
    if (Night.winners) return Night.winners();
    if (typeof V === 'undefined') return null;
    if (gameState.status !== 'done') return null;
    return V ? V.winners || [] : undefined;   // undefined: it is over, but the result is still on its way
  }

  // ---------- The tally ----------
  function addWins(t, ids) {
    const next = Object.assign({}, t);
    [...new Set((ids || []).map(nameOf))].forEach(n => { if (n) next[n] = (next[n] || 0) + 1; });
    return next;
  }
  const keep = () => write('night_now', { room: tallyRoom, tally, counted });
  const standings = t => Object.entries(t).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  function clean(t) {
    const out = {};
    if (t && typeof t === 'object') Object.entries(t).slice(0, 60).forEach(([n, w]) => { if (w > 0 && w < 1000) out[String(n).slice(0, 16)] = Math.floor(w); });
    return out;
  }

  // ---------- The second topic ----------
  const topic = () => 'damfloc/night/' + room();
  const online = () => { try { return typeof client !== 'undefined' && !!client && client.isConnected(); } catch (e) { return false; } };
  function publish(more) {
    if (!online()) return false;
    try {
      const m = new Paho.MQTT.Message(JSON.stringify(Object.assign({ room: room(), by: clientId, at: Date.now(), tally }, more)));
      m.destinationName = topic();
      m.qos = 1;
      m.retained = true;
      client.send(m);
      return true;
    } catch (e) { return false; }
  }

  function heard(message) {
    if (!message || String(message.destinationName).indexOf('damfloc/night/') !== 0) return false;
    let d = null;
    try { d = JSON.parse(message.payloadString); } catch (e) {}
    if (!d || message.destinationName !== topic() || d.room !== room() || moving) return true;
    if (d.by === clientId && !message.retained) return true;   // our own words
    if (d.go) {
      // A new room that happens to have the code of an earlier one: that group's "go" is not for us
      if (made()) { if (message.retained) publish(); return true; }
      const g = GAMES.find(x => x.page === d.go.page), code = String(d.go.code || '');
      if (!g || !/^[A-Z]{2,5}-[A-Z0-9]{3,8}$/.test(code) || !(Math.abs(Date.now() - d.at) < FOLLOW_MS)) return true;
      tally = clean(d.tally);
      const mine = d.names && d.names[clientId];
      leaveFor(g, code, mine ? String(mine).slice(0, 16) : nameOf(clientId), false, message.retained ? HOST_GOES_MS : OTHERS_GO_MS);
      return true;
    }
    if (!hosting() || message.retained) { tally = clean(d.tally); keep(); paint(); }
    return true;
  }

  // ---------- Going to another game ----------
  function leaveFor(game, code, name, host, wait) {
    moving = true;
    write('night_go', { page: game.page, code, name, host, tally, at: Date.now() });
    if (picker && picker.open) picker.close();
    const d = document.createElement('dialog');
    d.id = 'night-move';
    d.style.cssText = `--lid:${game.lid};--print:${game.print};--base:${game.base}`;
    d.setAttribute('aria-labelledby', 'night-next');
    const top = standings(tally);
    d.innerHTML = `<div class="night-lid"><p>Next up</p><h2 id="night-next" tabindex="-1">${esc(game.name)}</h2></div>
      <p class="night-along">Everyone goes along. You don’t have to do anything.</p>` +
      (top.length ? `<h3>Wins tonight</h3><ol>${top.slice(0, 8).map(([n, w]) => `<li><span>${esc(n)}</span><b>${w}</b></li>`).join('')}</ol>` : '');
    d.addEventListener('cancel', e => e.preventDefault());
    d.addEventListener('keydown', e => e.stopPropagation());
    document.body.appendChild(d);
    d.showModal();
    d.querySelector('h2').focus();
    setTimeout(() => {
      // The old room is behind us: opening that game again later must not walk back into it
      try { Object.keys(sessionStorage).filter(k => /(_session|_host)$|^party_\w+_room$/.test(k)).forEach(k => sessionStorage.removeItem(k)); } catch (e) {}
      location.replace(`${game.page}.html?room=${encodeURIComponent(code)}`);
    }, wait);
  }

  function goTo(game) {
    if (moving || !hosting()) return 'Only the host can pick the next game.';
    if (!online()) return 'No connection right now. Try again in a moment.';
    tally = addWins(tally, Night.leaders && Night.leaders());
    // Two people called Ana: from now on Ana and Ana 2, so each keeps their own wins
    const names = {}, used = new Set();
    people().sort((a, b) => (b.id === clientId) - (a.id === clientId)).forEach(p => {
      const base = String(p.name || 'Player').slice(0, 16);
      let n = base;
      for (let i = 2; used.has(n.toLowerCase()); i++) n = `${base.slice(0, 13)} ${i}`;
      used.add(n.toLowerCase());
      names[p.id] = n;
    });
    const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let code = game.letters + '-';
    for (let i = 0; i < 5; i++) code += abc[Math.floor(Math.random() * abc.length)];
    const word = { go: { page: game.page, code }, names };
    if (!publish(word)) return 'That didn’t go through. Try again in a moment.';
    setTimeout(() => publish(word), 350);   // once more, for a phone that just missed it
    leaveFor(game, code, names[clientId] || nameOf(clientId), true, HOST_GOES_MS);
    return '';
  }

  function arrive() {
    const go = read('night_go', null), now = read('night_now', null), g = here();
    write('night_go', null);
    const asked = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
    if (now && now.room) { tallyRoom = now.room; tally = clean(now.tally); counted = !!now.counted; }   // after a reload
    if (!go || !g || go.page !== g.page || go.code !== asked || Date.now() - go.at > HANDOFF_MS) return;
    tallyRoom = go.code; tally = clean(go.tally); counted = false;
    keep();
    if (room() === go.code) return;
    const nameInput = document.getElementById('player-name-input'), codeInput = document.getElementById('room-code-input');
    if (nameInput) { nameInput.value = go.name; nameInput.dispatchEvent(new Event('input', { bubbles: true })); }
    if (codeInput) codeInput.value = go.code;
    if (go.host) {
      if (typeof enterRoom === 'function') enterRoom(go.code, true);
      else { preset = go.code; (typeof createRoom === 'function' ? createRoom : createOnlineRoom)(); preset = ''; }
    } else (typeof joinEnteredRoom === 'function' ? joinEnteredRoom : typeof joinRoomByInput === 'function' ? joinRoomByInput : joinOnlineRoom)();
  }

  // ---------- Picking the game ----------
  function fits(g, n) { return n >= g.min && n <= g.max; }
  const seats = g => g.max === Infinity ? `${g.min} or more` : `${g.min} to ${g.max}`;
  function openPicker() {
    if (!hosting() || !room() || moving) return;
    if (!picker) {
      picker = document.createElement('dialog');
      picker.id = 'night-pick';
      picker.setAttribute('aria-labelledby', 'night-title');
      picker.addEventListener('keydown', e => e.stopPropagation());
      picker.addEventListener('click', e => { if (e.target === picker) picker.close(); });
      document.body.appendChild(picker);
    }
    if (picker.open) return;
    const n = people().length, g0 = here(), all = GAMES.filter(g => g !== g0), ok = all.filter(g => fits(g, n)), no = all.filter(g => !fits(g, n));
    const row = (g, off) => `<label class="night-box" style="--lid:${g.lid};--print:${g.print};--base:${g.base}"><input type="radio" name="night" value="${g.page}" ${off ? 'disabled' : ''}><b>${esc(g.name)}</b><span>${seats(g)}, ${g.time}</span></label>`;
    picker.innerHTML = `<form method="dialog">
      <div class="night-top"><h2 id="night-title">Play another game</h2><button type="button" class="night-close">Close</button></div>
      <p>${n > 1 ? `All ${n} of you go along, and the game here ends.` : 'Anyone who joins later comes along too.'}</p>
      <div class="night-list" role="radiogroup" aria-label="Games">${ok.map(g => row(g)).join('')}
        ${no.length ? `<h3>Not with ${n === 1 ? 'just you' : n + ' players'}</h3>${no.map(g => row(g, true)).join('')}` : ''}</div>
      <div class="night-foot"><p role="status"></p><button type="submit" class="btn-primary" disabled>Pick a game</button>
      <a class="night-alone" href="index.html">Leave without the others</a></div></form>`;
    const go = picker.querySelector('[type=submit]'), list = picker.querySelector('.night-list'), say = picker.querySelector('[role=status]');
    let pick = null;
    list.addEventListener('change', e => { pick = GAMES.find(g => g.page === e.target.value); go.disabled = false; go.textContent = n > 1 ? `Take everyone to ${pick.name}` : `Go to ${pick.name}`; });
    picker.querySelector('.night-close').onclick = () => picker.close();
    picker.querySelector('form').addEventListener('submit', e => { e.preventDefault(); if (pick) say.textContent = goTo(pick); });
    picker.showModal();
    list.scrollTop = 0;
  }

  // The host's "All games" at the top asks about the others first
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('.night-go, a[href="index.html"]');
    if (!t || t.classList.contains('night-alone')) return;
    if (t.classList.contains('night-go') || (room() && hosting() && people().length > 1)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openPicker();
    }
  }, true);

  // ---------- The line under the room code ----------
  let line = null, painted = '';
  function paint() {
    const btn = document.querySelector('.invite-btn');
    if (!btn) return;
    if (!line) {
      line = document.createElement('div');
      line.className = 'night';
      btn.parentElement.after(line);
    }
    const top = standings(tally);
    const h = (top.length ? `<p><b>Wins tonight:</b> ${top.slice(0, 5).map(([n, w]) => `<span>${esc(n)}:&nbsp;${w}</span>`).join(', ')}${top.length > 5 ? ' and more' : ''}</p>` : '') +
      '<button type="button" class="btn-text night-go">Play another game</button>';
    if (h !== painted) { painted = h; line.innerHTML = h; }
  }

  function tick() {
    if (moving) return;
    const r = room(), host = !!r && hosting();
    document.body.classList.toggle('night-host', host);
    if (picker && picker.open && !host) picker.close();
    if (!r) return;
    if (tallyRoom !== r) { tallyRoom = r; tally = {}; counted = false; keep(); }
    // everybody notices the end of a game, so whoever hosts then can go on counting; only the host adds
    const w = winnersNow();
    if (w === null && counted) { counted = false; keep(); }
    else if (Array.isArray(w) && !counted) {
      counted = true;
      if (host) { tally = addWins(tally, w); publish(); }
      keep();
    }
    if (online() && (heardClient !== client || heardRoom !== r)) {
      try { client.subscribe(topic(), { qos: 1 }); heardClient = client; heardRoom = r; if (made()) publish(); } catch (e) {}
    }
    paint();
  }

  const Night = {
    winners: null, leaders: null, heard, open: openPicker, games: GAMES,
    code() { const c = preset; preset = ''; setTimeout(() => { madeHere = room(); }); return c; },
    // for tests and pictures
    stage(t, move) { tallyRoom = room(); tally = t || {}; painted = ''; tick(); paint(); if (move) { moving = false; const g = GAMES.find(x => x.page === move); const r = global.setTimeout; global.setTimeout = () => 0; leaveFor(g, 'X-000', 'x', false, 1); global.setTimeout = r; } }
  };
  global.Night = Night;

  function begin() { setTimeout(() => { arrive(); setInterval(tick, 500); tick(); }, 0); }
  if (document.readyState === 'complete') begin(); else global.addEventListener('load', begin);
})(window);
