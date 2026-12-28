/* ==========================================================================
   ROOM.JS: the room layer of a party game. A page = this file + a rules file + the page's own drawing.
   Load after ui.js, audio.js, network.js, the Paho library and js/<game>-rules.js, with css/box.css + css/room.css.

   RULES FILE (no screens, clocks or network). const <Game>Rules = { start, act, view, timeout, leave }
   G is the full state (plain JSON). rnd() gives 0..1; never Math.random or Date.
     start(ids, opts, rnd, last) -> G   last: the G of the previous game in this room, or null
     act(G, id, a, rnd) -> "" done, or a short sentence saying why not (G unchanged). a = { t, step, ... }
     timeout(G, rnd)                    time ran out: make the safe move for everyone awaited; must move on
     leave(G, id, rnd)                  this player is gone for good; with fewer than 2 left set over
     view(G, id) -> { ...public, me }   me: only this player's secrets. view(G, null): me null, same public
   Every view has: step (goes up when what is awaited changes; act refuses another step), wait {who, ms, kind}
   (ms 0 = no clock; quiet: true = "no limit": ms is only the longest anyone is waited for, away or not, and the
   clock stays hidden until the last 20 s), log (last 12 events {n, k, a, b}, n counting up from 1, public facts only), over, winners.
   If the view's players is a list of {id, out, left}, whoever has out or left set doesn't count as present:
   the game pauses when fewer than two of the others are here. A rules call that throws changes nothing.

   PAGE: after its own script, call once:
     startRoom({ key, title, prefix, min, max, rules, opts, draw, changed, icon })
       key      "coup": topic damfloc/coup/<ROOM> and storage names.  prefix "COU-"
       opts     settings shown in the lobby, in order. value = the default (else the first choice / off):
                [{ name, label, note, value, choices: [[value, text], ...] }, { name, label, note, value, toggle: true }]
       draw()   redraw the game and results screens from V. Called after every change: start with
                "if (!V) return;". While V is set, V.me is there for everyone seated. V is always one whole
                view: if their own part is late, the last one stays for a moment, even as status turns "done".
       changed(events)   new log events, after draw(): sounds and small animations
       icon(id, i)       optional: a small picture (HTML/SVG) for this player's line in the lobby
   Read:  V, gameState (status "lobby"|"play"|"done", opts, seats, wins {id: n}, paused), roomRoster, clientId,
          isHost(), isAway(id), pname(id) (escape it!), escapeHTML(s), secondsLeft() (null: no clock),
          seated(), sending() (a move is on its way: disable the buttons),
          tooSoon() (the step, or a choice reported with freshTap(), changed under the finger a moment ago: a move
          must ignore this tap, or a double tap also answers the next question)
   Call:  freshTap() after a tap that puts other buttons in the same place
          send({ t, ... })  adds step, repeats until answered, shows the reason if refused
          setOption(name, value), requestStart() (also "Play again"), returnToLobby(), leaveRoom(),
          confirmLeave(), shareLink(event), toggleMute()
          setHTML(el, html) redraw only if changed; keeps focus (give buttons a unique data-k) and the
          scroll position of boxes with data-scroll="name"
   room.js also: switches the screens, fills the lobby, the results buttons, any [data-clock] element
   (seconds left, class "urgent" under 6) and [data-clock-bar] (width shrinks), and the watching/paused note.
   IDs the page must have (see templates/page.html): landing-screen, lobby-screen, game-screen, results-screen,
   player-name-input, room-code-input, entry-form, join-btn, create-btn, or-text, hud-status-dot,
   hud-room-code-text, sound-btn, lobby-room-code-display, lobby-count-title, lobby-roster, lobby-settings,
   lobby-actions, room-note, results-actions.
   Do not declare these names again in the page; everything else in here is private.

   With more people than max, those who have watched longest sit down first and those who have played most
   games in a row get up.
   WHO HAS WHAT: the host phone holds G. Up to two other phones ("standby") get a full copy after every change
   (one message for both, a moment later; skipped if the next change comes first), and the first of them that is here carries on if the host goes. Everyone else only ever gets the public view
   and, in a message of their own, their me. All messages travel on the room's one topic.
   Tests only: roomPeek(), roomStage({...}) (put the page straight into a state, without a network).
   ========================================================================== */
let client = null;
let currentRoom = null;
let joined = false;
let hostId = null;
let hasSynced = false;
let clientId = "";
let roomRoster = {};          // { [clientId]: { id, name } }
let gameState = { status: "lobby", opts: {}, seats: [], players: {}, wins: {}, paused: false };
let V = null;                 // my view of the game: public part + me. null in the lobby

(() => {
  "use strict";

  const HEARTBEAT_MS = 5000;
  const STALE_MS = 17000;        // presence timeout: a silent player is dropped from the roster
  const DROPPED_MS = 8000;       // same, once their connection is known to have dropped
  const LOBBY_KEEP_MS = 5 * 60 * 1000;   // in the lobby a locked phone keeps its place this long
  const LOBBY_HOST_MS = 30000;   // ... but a silent host hands over sooner, so the others can start
  const KEEP_SEAT_MS = 120000;   // someone who is gone keeps their seat this long
  const AWAY_MS = 6000;          // everyone who is awaited is away: the clock is this short
  const TAP_MS = 400;            // a tap this soon after the buttons changed was meant for the old ones
  const MORE_MS = 30000;         // wait.more went up (a deal, something built): at least this much time again
  const QUIET_MS = 20000;        // wait.quiet: the clock shows only this long before the end
  const RESUME_MS = 8000;        // least time left after a new host takes over, or after a pause
  const STANDBY_STEP_MS = 3000;  // the second standby waits this long for the first
  const LOST_MS = 12000;         // nobody who has the game shows up for this long: it is lost
  const BACKUP_WAIT_MS = 150;    // the standbys' copy waits this long for a further change
  const LOST_TEXT = "The game was lost when its phones left. Start a new one.";

  let GAME = null;

  /* ==========================================================================
     1. HELPERS
     ========================================================================== */
  function escapeHTML(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
  function makeRandomId(prefix) {
    return prefix + Math.random().toString(36).substring(2, 9) + Date.now().toString(36).substring(4);
  }
  const clone = x => JSON.parse(JSON.stringify(x));
  const $ = id => document.getElementById(id);
  function sGet(k) { try { return sessionStorage.getItem(GAME.key + "_" + k); } catch (e) { return null; } }
  function sSet(k, v) { try { sessionStorage.setItem(GAME.key + "_" + k, v); } catch (e) {} }
  function sDel(k) { try { sessionStorage.removeItem(GAME.key + "_" + k); } catch (e) {} }

  /* ==========================================================================
     2. IDENTITY, ROOM & GAME STATE
     ========================================================================== */
  let isConnected = false;
  let isConnecting = false;
  let connectionGen = 0;
  let reconnectTimer = null;
  let subscribedTopic = null;
  let connectingRoom = null;
  let playerName = "";
  const lastSeen = {};
  let syncWaitTimer = null;
  let syncTries = 0;
  let syncWaitMs = 4000;       // how long to listen for an existing host before taking over
  let lastSyncAsk = 0;
  let clockOff = 0;            // host clock minus our clock
  function loc(ts) { return ts ? ts - clockOff : 0; }   // host timestamp -> this device's clock
  function isHost() { return hostId === clientId; }

  function defaultOpts() {
    const o = {};
    ((GAME && GAME.opts) || []).forEach(x => { o[x.name] = "value" in x ? x.value : x.toggle ? false : x.choices[0][0]; });
    return o;
  }
  function freshState() {
    return {
      room: "", gameId: null,
      status: "lobby",       // 'lobby' | 'play' | 'done'
      opts: defaultOpts(),
      seats: [],             // ids in this game who have not left, in seat order
      lastSeats: [],         // in the lobby: who played last
      players: {},           // { id: { id, name } } everybody dealt into this game
      wins: {},              // { id: games won in this room }
      turns: {},             // { id: games played in a row, or below 0: games watched in a row }
      order: [],             // ids in the order they came into the room
      standby: [],           // the phones that hold a copy of the game
      paused: false,         // true while fewer than two seated players are here
      step: null,            // the step the clock was set for
      ends: 0,               // host clock: when time runs out (0: no clock)
      hostNow: 0,
      gver: 0,               // goes up with every change to the game
      mv: {},                // { id: version of their "me" }, so a phone notices when it missed one
      ack: {},               // { id: number of their last accepted move }
      notice: "", lost: null, // a game that was lost with its phones
      ended: null             // a game the host closed on purpose
    };
  }

  // Host only, never in a STATE
  let G = null;                // the full game
  let lastG = null;            // the previous one, for start()
  let meSent = {};             // id -> their me, as last sent
  let meCount = 0, epoch = "";
  let backupSent = {};         // standby id -> gver they were sent
  let backupTimer = null, backupFor = 0, backupSince = 0;   // the copy that is waiting to go
  const quitters = {};         // id -> true: they pressed "Leave room"
  let goneAt = {};             // id -> since when a seated player is missing
  let base = 0;                // the deadline of this step, before anyone was away
  let awayAt = 0;              // since when everyone awaited is away
  let pausedLeft = 0;          // time that was left when the game paused

  // This phone only
  let backup = null;           // as a standby: { state, G }
  let stored = null;           // the game this tab hosted before a reload
  let pub = null;              // the host's public view
  let mine = null;             // { gameId, v, me }
  let pending = null;          // { action, n, at, tries } sent to the host, no answer yet
  let lastN = 0;               // number of my last move
  let badAt = 0, askedAt = 0;  // since when I am missing something the host says I should have
  let orphanAt = 0;            // since when the game has had no host
  let vGame = null;            // the game whose events I am following
  let seenN = 0;               // last event shown
  let witnessed = false;       // we saw the room before this game started, so all its events are new
  let news = [];               // events not yet handed to changed()
  let lastScreen = "";
  let staged = false;

  /* ==========================================================================
     3. NETWORKING (MQTT room, presence, host authority)
     ========================================================================== */
  function roomTopic(room) { return `damfloc/${GAME.key}/${room || currentRoom}`; }

  function teardownClient() {
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    const old = client;
    client = null;
    isConnected = false;
    isConnecting = false;
    if (!old) return;
    old.onConnectionLost = function() {};
    old.onMessageArrived = function() {};
    try {
      if (old.isConnected()) {
        if (subscribedTopic) { try { old.unsubscribe(subscribedTopic); } catch (e) {} }
        old.disconnect();
      }
    } catch (e) {}
    subscribedTopic = null;
  }

  function scheduleReconnect(delay) {
    if (reconnectTimer) clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (currentRoom && joined && !isConnected && !isConnecting) connectToRoom(currentRoom);
    }, delay);
  }

  function setStatusDot(ok) {
    const d = $("hud-status-dot");
    if (d) d.className = "network-status-dot" + (ok ? "" : " disconnected");
  }

  function connectToRoom(roomCode) {
    initAudio();
    const newRoom = roomCode.toUpperCase().trim();
    if (isConnecting && connectingRoom === newRoom) return;
    if (client && isConnected && client.isConnected() && subscribedTopic === roomTopic(newRoom)) return;

    if (liveRoom === newRoom) lostTouch();   // reconnecting
    teardownClient();
    currentRoom = newRoom;
    gameState.room = currentRoom;
    setStatusDot(false);

    try {
      if (typeof Paho !== "undefined" && Paho.MQTT) {
        const gen = ++connectionGen;
        isConnecting = true;
        connectingRoom = currentRoom;
        // Unique MQTT connection id per attempt so a stale session never kicks us off
        const c = new Paho.MQTT.Client("broker.hivemq.com", 8884, "/mqtt", clientId + "_" + Math.random().toString(36).substring(2, 8));
        client = c;
        c.onConnectionLost = (resp) => { if (gen === connectionGen) onConnectionLost(resp); };
        c.onMessageArrived = (msg) => { if (gen === connectionGen) onMessageArrived(msg); };

        const will = new Paho.MQTT.Message(JSON.stringify({
          type: "PLAYER_LEAVE", room: currentRoom, senderId: clientId, playerId: clientId, away: true,
          msgId: `${clientId}_will_${Date.now()}`
        }));
        will.destinationName = roomTopic();
        will.qos = 0;

        c.connect({
          useSSL: true,
          timeout: 15,
          keepAliveInterval: 30,
          cleanSession: true,
          willMessage: will,
          onSuccess: () => {
            if (gen !== connectionGen) return;
            isConnecting = false;
            onConnectSuccess();
          },
          onFailure: (err) => {
            if (gen !== connectionGen) return;
            isConnecting = false;
            onConnectFailure(err);
          }
        });
      } else {
        console.warn("Paho MQTT library not ready yet.");
        scheduleReconnect(1500);
      }
    } catch (e) {
      isConnecting = false;
      console.warn("MQTT connection error:", e);
    }
  }

  function myRosterEntry() {
    if (!roomRoster[clientId]) {
      roomRoster[clientId] = { id: clientId, name: playerName };
    }
    roomRoster[clientId].name = playerName;
    return roomRoster[clientId];
  }

  function onConnectSuccess() {
    isConnected = true;
    setStatusDot(true);
    subscribedTopic = roomTopic();
    client.subscribe(subscribedTopic, { qos: 1 });
    liveRoom = currentRoom;

    const me = myRosterEntry();
    lastSeen[clientId] = Date.now();

    publishMessage({ type: "PLAYER_JOIN", player: me });
    publishMessage({ type: "REQUEST_SYNC" });

    // If no host answers for a while and nobody else is around, we are alone in the room: become host.
    if (!hasSynced && wasHost) {
      waitForOtherHost();
    } else if (!hasSynced && !isHost()) {
      if (syncWaitTimer) clearTimeout(syncWaitTimer);
      syncWaitTimer = setTimeout(syncTimeout, syncWaitMs);
    } else if (isHost()) {
      broadcastState();
    }
    renderAll();
  }

  function syncTimeout() {
    syncWaitTimer = null;
    if (hasSynced || !joined) return;
    const now = Date.now();
    const others = Object.keys(roomRoster).filter(id => id !== clientId && now - (lastSeen[id] || 0) < STALE_MS);
    if (madeThisRoom()) {
      // We made this room and nobody hosts it: it is ours, also when friends came in while we were listening
      becomeHost();
      return;
    }
    // We hosted this game before a reload, and nobody has taken it over: it goes on from here
    if (stored && !(hostId && hostId !== clientId && roomRoster[hostId])) { adopt(stored); return; }
    if (others.length && syncTries < 4) {
      // Other players are present (e.g. the host is reloading or about to answer): keep asking, never self-elect
      syncTries++;
      publishMessage({ type: "REQUEST_SYNC" });
      syncWaitTimer = setTimeout(syncTimeout, 3000);
      return;
    }
    if (others.length) { hostId = null; hasSynced = true; electHostIfNeeded(); renderAll(); }   // nobody hosts: deterministic election
    else becomeHost();
  }

  function onConnectFailure() {
    isConnected = false;
    setStatusDot(false);
    scheduleReconnect(2000);
  }

  function onConnectionLost() {
    isConnected = false;
    subscribedTopic = null;
    setStatusDot(false);
    scheduleReconnect(1200);
  }

  function checkAndRestoreConnection() {
    checkSlept();
    if (!currentRoom || !joined || isConnecting || staged) return;
    if (!isConnected || !client || (typeof client.isConnected === "function" && !client.isConnected())) {
      connectToRoom(currentRoom);
    } else {
      publishMessage({ type: "PLAYER_JOIN", player: myRosterEntry() });
      publishMessage({ type: "REQUEST_SYNC" });
    }
  }

  function heartbeat() {
    checkSlept();
    if (!currentRoom || !isConnected || !joined) return;
    lastSeen[clientId] = Date.now();
    publishMessage({ type: "HEARTBEAT", player: myRosterEntry(), hostId: isHost() ? clientId : undefined });
    pruneStalePlayers();
  }

  /* ---- Locked phones ----
     A phone that locks goes silent and loses its connection. In the lobby it keeps its place (shown as
     away); in a game it counts as gone until it is back. The phone itself, on waking, must not believe
     that everybody else left, nor that it is still host. */
  const dropped = {};          // id -> true: their connection broke and we have not heard from them since
  let liveRoom = null;         // the room we have been connected to at least once
  let wasHost = false;         // we hosted before losing touch
  let quietKey = "";
  let madeRoom = null;         // the room this device created: in the lobby its host place is kept for it
  function madeThisRoom() { return !!currentRoom && madeRoom === currentRoom; }

  function silence(id) { return id === clientId ? 0 : Date.now() - (lastSeen[id] || 0); }
  function isQuiet(id) { return silence(id) > (dropped[id] ? DROPPED_MS : STALE_MS); }
  function isAway(id) { return id !== clientId && (!roomRoster[id] || isQuiet(id)); }
  function hostMissing() {
    if (!hostId || !roomRoster[hostId]) return true;
    return gameState.status === "lobby" && silence(hostId) > LOBBY_HOST_MS;
  }

  // We were asleep or offline: give everyone a fresh start, and check whether somebody took over hosting
  function lostTouch() {
    const now = Date.now();
    Object.keys(roomRoster).forEach(id => { lastSeen[id] = now; delete dropped[id]; });
    quietKey = "?";
    orphanAt = 0;
    if (!isHost() || !currentRoom || !joined) return;
    wasHost = true;
    hostId = null;
    hasSynced = false;
    waitForOtherHost();
    publishMessage({ type: "REQUEST_SYNC" });
  }
  let checkSlept = () => {};

  function waitForOtherHost() {
    if (syncWaitTimer) clearTimeout(syncWaitTimer);
    syncWaitTimer = setTimeout(takeHostBack, 3000);
  }
  function takeHostBack() {
    syncWaitTimer = null;
    if (hasSynced || !wasHost || !joined) return;
    if (!isConnected) return;   // reconnecting starts the wait again
    // Somebody else says they host: ask them for the game, and look again in case they go before they answer
    if (hostId && hostId !== clientId && roomRoster[hostId]) {
      publishMessage({ type: "REQUEST_SYNC" });
      waitForOtherHost();
      return;
    }
    becomeHost();
  }

  function removePlayer(id) {
    if (!id || id === clientId || !roomRoster[id]) return false;
    delete roomRoster[id];
    delete lastSeen[id];
    return true;
  }

  function pruneStalePlayers() {
    const now = Date.now();
    let changed = false;
    const status = gameState.status;
    Object.keys(roomRoster).forEach(id => {
      if (id === clientId) return;
      if (!lastSeen[id]) lastSeen[id] = now;
      // In the lobby a locked phone keeps its place; on the results too, unless it is the host's
      const keep = status === "lobby" || (status === "done" && id !== hostId);
      if (keep ? silence(id) > LOBBY_KEEP_MS : isQuiet(id)) changed = removePlayer(id) || changed;
    });
    const key = Object.keys(roomRoster).filter(isQuiet).join();
    if (key !== quietKey) { quietKey = key; changed = true; }   // refresh the "away" tags
    if (changed || (hasSynced && hostMissing())) onRosterChanged();
  }

  function electHostIfNeeded() {
    if (!hasSynced || !hostMissing()) return;
    if (gameState.status !== "lobby") {
      // Only a phone that holds the game can carry it on
      if (!orphanAt) orphanAt = Date.now();
      tryTakeOver();
      return;
    }
    const ids = Object.keys(roomRoster).filter(id => !isQuiet(id)).sort();
    hostId = ids[0] || clientId;
    if (isHost()) becomeHost();
  }

  const usable = b => !!b && (b.state.gameId === gameState.gameId || b.state.gver > gameState.gver);

  function tryTakeOver() {
    if (!orphanAt) return;
    if (!joined || isHost() || !hostMissing() || gameState.status === "lobby") { orphanAt = 0; return; }
    if (!isConnected) return;
    const now = Date.now(), waited = now - orphanAt;
    const here = id => id === clientId || (!!roomRoster[id] && !isQuiet(id));
    if (usable(backup)) {
      // The first standby that is here goes at once, the next one a little later
      let rank = gameState.standby.filter(id => id !== hostId && here(id)).indexOf(clientId);
      if (rank < 0) rank = 2;
      if (waited >= rank * STANDBY_STEP_MS) becomeHost();
      return;
    }
    if (waited >= LOST_MS) {
      const first = Object.keys(roomRoster).filter(here).sort()[0];
      if (first === clientId || waited >= LOST_MS + 6000) becomeHost();   // nobody has it: back to the lobby
    }
    if (orphanAt && now - askedAt > 2000) { askedAt = now; publishMessage({ type: "REQUEST_SYNC" }); }
  }

  // This phone runs the room from now on. In a game it needs G: its own, or the copy it was given
  function becomeHost() {
    hostId = clientId; hasSynced = true; wasHost = false; orphanAt = 0;
    if (syncWaitTimer) { clearTimeout(syncWaitTimer); syncWaitTimer = null; }
    let ends = gameState.ends ? loc(gameState.ends) : 0;
    const stepBefore = gameState.step;
    clockOff = 0; goneAt = {}; awayAt = 0; meSent = {}; backupSent = {}; epoch = makeRandomId("");
    if (gameState.status !== "lobby" && !G) {
      if (usable(backup)) {
        G = clone(backup.G);
        Object.assign(gameState, clone(backup.state));
        gameState.room = currentRoom;
      } else loseGame();
    }
    backup = null; stored = null; pub = null; mine = null;
    gameState.paused = false;
    base = 0;
    if (G && gameState.status === "play") {
      const p = GAME.rules.view(G, null), w = p.wait, now = Date.now();
      if (gameState.step !== stepBefore) ends = 0;
      gameState.step = p.step;
      moreSeen = w.more || 0;
      if (w.ms > 0) base = Math.max(ends || now + w.ms, now + RESUME_MS);
    }
    gameState.ends = base;
    commit();
    // A move of mine that the old host never answered: the host is me now
    if (pending) {
      const p = pending;
      pending = null;
      hostAction(clientId, p.action, p.n);
      renderAll();
    }
  }

  // A copy of the game from before a reload, or from before the others gave it up for lost
  function adopt(copy) {
    const gver = gameState.gver;
    Object.assign(gameState, clone(copy.state));
    gameState.gver = Math.max(gver, copy.state.gver);
    gameState.room = currentRoom;
    gameState.ends = 0; gameState.step = null;
    clockOff = 0;
    backup = copy;
    hostId = null;
    becomeHost();
  }

  function loseGame() {
    const st = gameState, gone = st.gameId;
    G = null; backup = null;
    Object.assign(st, { status: "lobby", lastSeats: st.seats, seats: [], paused: false, ends: 0, step: null, mv: {}, ack: {}, gameId: null, standby: [], lost: gone, notice: LOST_TEXT });
    st.gver++;
  }

  function onRosterChanged() {
    electHostIfNeeded();
    if (isHost()) broadcastState();
    renderAll();
  }

  const seenMessageIds = new Set();

  /* Missed-update safety net: the host numbers every STATE and repeats the latest number in its
     heartbeat, so a phone that missed one notices within seconds and asks for a fresh copy. */
  let sentRev = 0;
  const hostRev = { id: null, rev: 0 };
  function noteHostRev(data) {
    if (typeof data.rev === "number") { hostRev.id = data.senderId; hostRev.rev = data.rev; }
  }
  function checkHostRev(data) {
    if (isHost() || !data.rev || data.senderId !== hostId) return;
    if (hostRev.id !== data.senderId || hostRev.rev !== data.rev) publishMessage({ type: "REQUEST_SYNC" });
  }

  let roomKnown = null;   // the room we already have real state for
  function publishMessage(payload) {
    if (hasSynced) roomKnown = currentRoom;
    if (payload.type === "REQUEST_SYNC" && roomKnown !== currentRoom) payload.fresh = true;
    if (payload.type === "STATE") { payload.rev = ++sentRev; payload.maker = madeThisRoom(); }
    else if (payload.type === "HEARTBEAT" && isHost()) payload.rev = sentRev;
    if (!client || !isConnected) return;
    let message = null;
    try {
      payload.senderId = clientId;
      payload.room = currentRoom;
      payload.msgId = `${clientId}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      message = new Paho.MQTT.Message(JSON.stringify(payload));
      message.destinationName = roomTopic();
      message.qos = 1;
      client.send(message);
    } catch (e) { sendFailed(message, e); }
  }

  /* Usually full storage: the library keeps a copy of each unanswered message there, but none of a qos 0
     message, so that one goes again at once. Then start a fresh connection (not over and over). */
  let resetAt = 0;
  function sendFailed(message, error) {
    console.warn("send: " + error);
    try { if (message) { message.qos = 0; client.send(message); } } catch (e) {}
    if (Date.now() - resetAt < 30000) return;
    resetAt = Date.now();
    setTimeout(() => { teardownClient(); scheduleReconnect(500); }, 0);
  }

  function onMessageArrived(message) {
    if (typeof Night !== "undefined" && Night.heard(message)) return;
    checkSlept();
    try {
      handleNetworkMessage(JSON.parse(message.payloadString));
    } catch (e) { console.error("message: " + (e && e.stack || e)); }
  }

  // Changes within STATE_MIN_MS are coalesced
  const STATE_MIN_MS = 150;
  let stateTimer = null, lastStateAt = 0;
  function broadcastState(full) {
    if (!isHost()) return;
    const wait = STATE_MIN_MS - (Date.now() - lastStateAt);
    if (full || wait <= 0) { sendStateNow(); return; }
    if (!stateTimer) stateTimer = setTimeout(() => { stateTimer = null; sendStateNow(); }, wait);
  }

  // The order people came in, and the two phones that have been here longest: they hold a copy of the game
  function pickStandby() {
    const st = gameState;
    st.order = st.order.filter(id => !quitters[id]);
    Object.keys(roomRoster).forEach(id => { if (!quitters[id] && !st.order.includes(id)) st.order.push(id); });
    st.standby = st.status === "lobby" ? [] : st.order.filter(id => id !== clientId && roomRoster[id] && !isQuiet(id)).slice(0, 2);
  }

  const backupState = () => {
    const st = gameState;
    return { gameId: st.gameId, gver: st.gver, status: st.status, opts: st.opts, seats: st.seats, lastSeats: st.lastSeats,
      players: st.players, wins: st.wins, turns: st.turns, order: st.order, ack: st.ack, step: st.step, notice: "", lost: null, ended: null };
  };
  function sendMine(id) {
    publishMessage({ type: "MINE", to: id, gameId: gameState.gameId, v: gameState.mv[id], me: GAME.rules.view(G, id).me });
  }

  // One copy for both standbys, a moment later: if another change comes first, only that one is sent
  function queueBackup() {
    const now = Date.now();
    if (backupTimer) {
      if (backupFor === gameState.gver || now - backupSince > 1000) return;
      clearTimeout(backupTimer);
    } else backupSince = now;
    backupFor = gameState.gver;
    backupTimer = setTimeout(sendBackup, BACKUP_WAIT_MS);
  }
  // Also called when this page closes, to send a copy that is still waiting
  function sendBackup() {
    if (!backupTimer) return;
    clearTimeout(backupTimer);
    backupTimer = null;
    const st = gameState;
    if (!isHost() || !G || st.status === "lobby") return;
    const to = st.standby.filter(id => backupSent[id] !== st.gver);
    if (!to.length) return;
    to.forEach(id => { backupSent[id] = st.gver; });
    publishMessage({ type: "BACKUP", to, state: backupState(), G });
  }

  // Host: first each player's own things, then the public state for all; the standbys' copy follows
  function sendStateNow() {
    if (stateTimer) { clearTimeout(stateTimer); stateTimer = null; }
    if (!isHost()) return;
    lastStateAt = Date.now();
    const st = gameState;
    pickStandby();
    let view = null;
    if (G && st.status !== "lobby") {
      view = GAME.rules.view(G, null);
      view.me = null;
      st.seats.forEach(id => {
        const me = JSON.stringify(GAME.rules.view(G, id).me ?? null);
        if (meSent[id] === me) return;
        meSent[id] = me;
        st.mv[id] = `${epoch}.${++meCount}`;
        if (id !== clientId) sendMine(id);
      });
      Object.keys(backupSent).forEach(id => { if (!st.standby.includes(id)) delete backupSent[id]; });
      if (st.standby.some(id => backupSent[id] !== st.gver)) queueBackup();
    }
    st.hostNow = lastStateAt;
    clockOff = 0;
    publishMessage({ type: "STATE", hostId: clientId, roster: roomRoster, state: st, view });
  }

  function saveHost() {
    if (isHost() && G && gameState.status !== "lobby") sSet("host", JSON.stringify({ room: currentRoom, state: backupState(), G }));
    else sDel("host");
  }

  // Host-side: push local changes to everyone and refresh our own UI
  function commit() {
    pickStandby();
    saveHost();
    broadcastState();
    onState();
    renderAll();
  }

  /* ==========================================================================
     4. HOST AUTHORITY: STARTS, CHECKS EVERY MOVE, KEEPS THE CLOCK
     ========================================================================== */
  // Who plays next, in seat order: those who played stay in their seats, newcomers sit down after them.
  // Too many for the seats: who has watched longest comes first, who has played most in a row gets up.
  function lineUp() {
    const st = gameState;
    const ids = ((st.status === "lobby" ? st.lastSeats : st.seats) || []).filter(id => roomRoster[id] && !quitters[id]);
    [hostId, ...(st.order || []), ...Object.keys(roomRoster)].forEach(id => { if (id && roomRoster[id] && !ids.includes(id)) ids.push(id); });
    const turns = id => (st.turns && st.turns[id]) || 0;
    const play = ids.slice().sort((a, b) => turns(a) - turns(b)).slice(0, GAME.max);
    return ids.filter(id => play.includes(id)).concat(ids.filter(id => !play.includes(id)));
  }

  function startGame() {
    const st = gameState;
    if (!isHost() || !hasSynced || st.status === "play") return;
    const ids = lineUp().slice(0, GAME.max);
    if (ids.length < GAME.min) { showToast(`You need at least ${GAME.min} players.`); return; }
    const last = G || lastG;
    let next;
    try { next = clone(GAME.rules.start(ids.slice(), clone(st.opts), Math.random, last ? clone(last) : null)); }
    catch (e) { console.error("start: " + (e.stack || e)); showToast("The game could not start."); return; }
    G = next; lastG = null;
    Object.keys(roomRoster).forEach(id => {
      const t = st.turns[id] || 0;
      st.turns[id] = ids.includes(id) ? Math.max(t, 0) + 1 : Math.min(t, 0) - 1;
    });
    Object.assign(st, { gameId: makeRandomId("g_"), status: "play", seats: ids, paused: false, step: null, ends: 0, mv: {}, ack: {}, notice: "", lost: null, ended: null, players: {} });
    ids.forEach(id => { st.players[id] = { id, name: roomRoster[id].name }; });
    meSent = {}; backupSent = {}; goneAt = {}; base = 0; awayAt = 0; epoch = makeRandomId("");
    gameChanged();
  }

  let moreSeen = 0;
  // After the start, a move, a timeout or somebody leaving: clock, winners, everyone informed
  function gameChanged() {
    const st = gameState;
    st.gver++;
    const p = GAME.rules.view(G, null);
    if (p.step !== st.step) {
      st.step = p.step;
      awayAt = 0;
      const ms = (p.wait && p.wait.ms) || 0;
      base = ms > 0 ? Date.now() + ms : 0;
      pausedLeft = ms;
      st.ends = st.paused ? 0 : base;
      moreSeen = (p.wait && p.wait.more) || 0;
    } else if (p.wait && p.wait.more && p.wait.more !== moreSeen) {
      // the same step goes on, but they did something: time is put back on the clock
      moreSeen = p.wait.more;
      if (base && !st.paused && !awayAt) st.ends = base = Math.max(base, Date.now() + MORE_MS);
    }
    if (p.over && st.status === "play") {
      st.status = "done";
      st.paused = false; st.ends = base = 0;
      (p.winners || []).forEach(id => { st.wins[id] = (st.wins[id] || 0) + 1; });
    } else if (!p.over && st.status === "play" && st.seats.length < 2) {
      st.notice = "Everyone else left.";
      returnToLobby();
      return;
    }
    commit();
  }

  function returnToLobby() {
    const st = gameState;
    if (!isHost() || st.status === "lobby") return;
    lastG = G || lastG;
    G = null; backup = null;
    Object.assign(st, { status: "lobby", lastSeats: st.seats, seats: [], paused: false, ends: 0, step: null, mv: {}, ack: {}, ended: st.gameId, gameId: null, lost: null });
    st.gver++;
    commit();
  }

  function setOption(name, value) {
    const st = gameState, opt = (GAME.opts || []).find(o => o.name === name);
    if (!isHost() || st.status !== "lobby" || !opt) return;
    if (opt.toggle ? typeof value !== "boolean" : !opt.choices.some(c => c[0] === value)) return;
    st.opts[name] = value;
    st.notice = "";
    commit();
  }
  function requestStart() { if (isHost()) startGame(); }

  function refuse(id, n, why) {
    if (id === clientId) showToast(why);
    else publishMessage({ type: "NO", to: id, n, why });
  }

  // The rules work on a copy, kept only if they finish: a throw halfway must not leave G half changed
  function onCopy(what, fn) {
    const next = clone(G);
    try {
      const why = fn(next);
      if (!why) G = next;
      return why;
    } catch (e) { console.error(what + ": " + (e.stack || e)); return "That didn’t work."; }
  }

  function hostAction(id, a, n) {
    const st = gameState;
    if (!isHost() || !a || typeof a !== "object") return;
    if (n && st.ack[id] === n) { broadcastState(true); return; }   // done already: they missed the answer
    if (st.status !== "play" || !G) return refuse(id, n, "That game is over.");
    if (!st.seats.includes(id)) return refuse(id, n, "You’re watching this game.");
    if (st.paused) return refuse(id, n, "The game is waiting for players to come back.");
    const why = onCopy("act", g => GAME.rules.act(g, id, clone(a), Math.random));
    if (why) return refuse(id, n, why);
    st.ack[id] = n;
    gameChanged();
  }

  function hostTick() {
    if (!isHost() || !hasSynced || !joined || !isConnected || !G || gameState.status !== "play") return;
    const st = gameState;
    const now = Date.now();

    // Who is gone for good
    for (const id of st.seats.slice()) {
      if (!isAway(id) && !quitters[id]) { delete goneAt[id]; continue; }
      if (!goneAt[id]) goneAt[id] = now;
      if (!quitters[id] && now - goneAt[id] <= KEEP_SEAT_MS) continue;
      onCopy("leave", g => { GAME.rules.leave(g, id, Math.random); });
      st.seats = st.seats.filter(x => x !== id);
      delete goneAt[id]; delete st.mv[id]; delete meSent[id];
      gameChanged();
      if (st.status !== "play") return;
    }

    const view = GAME.rules.view(G, null), wait = view.wait || { who: [], ms: 0 };
    // With only one player here the game waits (a locked phone must not cost anyone the game). Those who are
    // knocked out don't count, unless hardly anyone else is left in it
    const out = (Array.isArray(view.players) ? view.players : []).filter(p => p && (p.out || p.left)).map(p => p.id);
    let playing = st.seats.filter(id => !out.includes(id));
    if (playing.length < 2) playing = st.seats;
    if (playing.filter(id => !isAway(id)).length < 2) {
      if (!st.paused) {
        st.paused = true;
        pausedLeft = st.ends ? st.ends - now : 0;
        st.ends = 0;
        commit();
      }
      return;
    }
    if (st.paused) {
      st.paused = false;
      awayAt = 0;
      st.ends = base = wait.ms > 0 ? now + Math.max(pausedLeft, RESUME_MS) : 0;
      commit();
    }

    // Everyone who is awaited is away: don't make the others sit through the clock
    if (!wait.quiet && wait.who.length && wait.who.every(isAway)) {
      if (!awayAt) awayAt = now;
      const ends = base ? Math.min(base, awayAt + AWAY_MS) : awayAt + AWAY_MS;
      if (st.ends !== ends) { st.ends = ends; commit(); }
    } else if (awayAt) {
      awayAt = 0;
      if (base) base = Math.max(base, now + RESUME_MS);
      st.ends = base;
      commit();
    }

    if (st.ends && now >= st.ends) {
      const step = st.step;
      if (!onCopy("timeout", g => { GAME.rules.timeout(g, Math.random); })) gameChanged();
      // The rules threw, or did not move on: try again in a while rather than at every tick
      if (st.status === "play" && st.step === step) {
        st.ends = base = wait.ms > 0 ? now + Math.max(wait.ms, AWAY_MS) : 0;
        awayAt = 0;
        commit();
      }
    }
  }

  /* ==========================================================================
     5. CLIENT: APPLY HOST STATE & MESSAGES
     ========================================================================== */
  function seated() { return gameState.seats.includes(clientId); }
  function pname(id) {
    const p = gameState.players[id], r = roomRoster[id];
    return p ? p.name : r ? r.name : "Player";
  }
  function sending() { return !!pending; }
  function secondsLeft() {
    const st = gameState;
    if (st.status !== "play" || st.paused || !st.ends) return null;
    const left = Math.max(0, loc(st.ends) - Date.now());
    if (V && V.wait && V.wait.quiet && left > QUIET_MS) return null;
    return Math.ceil(left / 1000);
  }
  let freshAt = 0, freshStep = "";   // when the buttons last changed, and the step that was drawn then
  // Enter held down presses a button once: "Roll" may have become "End my turn" under the finger
  document.addEventListener("keydown", e => { if (e.repeat && e.key === "Enter" && e.target.closest && e.target.closest("button")) e.preventDefault(); }, true);
  function freshTap() { freshAt = Date.now(); }
  function tooSoon() { const ms = Date.now() - freshAt; return ms >= 0 && ms < TAP_MS; }

  function applyHostState(data) {
    hostId = data.hostId;
    hasSynced = true;
    wasHost = false;
    orphanAt = 0;
    G = null; stored = null;     // somebody else keeps the game now
    sDel("host");
    if (syncWaitTimer) { clearTimeout(syncWaitTimer); syncWaitTimer = null; }

    if (data.roster && typeof data.roster === "object") {
      const me = myRosterEntry();
      const next = {};
      const now = Date.now();
      // Keep the host's order so every device lists (and marks "Watching") the same way
      Object.keys(data.roster).forEach(id => {
        const p = data.roster[id];
        if (!p) return;
        if (id === clientId) { next[id] = me; return; }
        next[id] = { id, name: String(p.name || "Player").substring(0, 16) };
        if (!lastSeen[id]) lastSeen[id] = now;
      });
      next[clientId] = me;
      roomRoster = next;
      if (!data.roster[clientId]) publishMessage({ type: "PLAYER_JOIN", player: me });
    }

    if (data.state && typeof data.state === "object") {
      gameState = Object.assign(freshState(), data.state);
      gameState.room = currentRoom;
      clockOff = (gameState.hostNow || Date.now()) - Date.now();
    }
    if (!gameState.standby.includes(clientId)) backup = null;   // not (or no longer) a standby: forget the game
    pub = data.view || null;
    onState();
    renderAll();
  }

  // Bring V up to date, drop a move that has been answered, and collect what happened
  function onState() {
    const st = gameState;
    const inGame = st.status !== "lobby";
    if (!inGame) { V = null; witnessed = true; }
    else if (isHost()) V = G ? clone(GAME.rules.view(G, seated() ? clientId : null)) : null;
    else if (pub) {
      if (!seated()) V = Object.assign({}, pub, { me: null });
      // Only parts that belong together; until my own arrives, the last whole view stays
      else if (mine && mine.gameId === st.gameId && mine.v === st.mv[clientId]) V = Object.assign({}, pub, { me: mine.me });
      else if (vGame !== st.gameId) V = null;     // my own things are still on their way
    }
    if (pending && (st.status !== "play" || st.ack[clientId] === pending.n || (V && V.step !== pending.action.step))) pending = null;
    if (!V) return;
    const log = V.log || [], top = log.length ? log[log.length - 1].n : 0;
    if (vGame !== st.gameId) { vGame = st.gameId; seenN = witnessed ? -1 : top; }
    news = news.concat(log.filter(e => e.n > seenN));
    seenN = top;
    if (st.status === "done") witnessed = true;
  }

  function handleNetworkMessage(data) {
    if (!data || typeof data !== "object") return;
    if (data.room !== currentRoom) return;

    if (data.msgId) {
      if (seenMessageIds.has(data.msgId)) return;
      seenMessageIds.add(data.msgId);
      if (seenMessageIds.size > 300) {
        seenMessageIds.delete(seenMessageIds.values().next().value);
      }
    }

    if (data.senderId === clientId) return; // ignore self-echo
    if (data.senderId && data.type !== "PLAYER_LEAVE") {
      if (isQuiet(data.senderId)) quietKey = "?";   // they are back: redraw their "away" tag at the next heartbeat
      lastSeen[data.senderId] = Date.now();
      delete dropped[data.senderId];
      delete quitters[data.senderId];   // whoever speaks again has not left after all
    }

    const upsertPeer = (p) => {
      if (!p || !p.id || p.id === clientId || p.id !== data.senderId) return false;
      const existing = roomRoster[p.id];
      const name = String(p.name || "Player").substring(0, 16);
      if (existing) {
        const changed = existing.name !== name;
        existing.name = name;
        return changed;
      }
      roomRoster[p.id] = { id: p.id, name };
      return true;
    };

    if (data.type === "REQUEST_SYNC") {
      // Our host reloaded and lost everything: someone who still has the room takes over
      if (data.fresh && data.senderId === hostId && hasSynced && removePlayer(hostId)) onRosterChanged();
      if (isHost()) {
        delete backupSent[data.senderId];
        if (G && gameState.status !== "lobby" && gameState.seats.includes(data.senderId) && gameState.mv[data.senderId]) delete meSent[data.senderId];   // sent anew with the state below, under a new number: the two always belong together
        broadcastState(true);
      }
    } else if (data.type === "STATE") {
      const theirs = data.state;
      if (data.senderId !== data.hostId || !theirs) return;
      noteHostRev(data);
      // A lobby that knows less than we do: they gave our game up for lost, or someone came in while no host
      // answered and made an empty room. The game is still here, so it goes on.
      if (theirs.status === "lobby" && !isHost()) {
        const copy = G ? { state: backupState(), G } : backup || stored;
        const id = copy && copy.state.gameId;
        if (copy && (theirs.lost === id || (theirs.ended !== id && theirs.gver < copy.state.gver))) { G = null; adopt(copy); return; }
      }
      if (gameState.status === "lobby" && theirs.status === "lobby") {
        // In the lobby the room's creator always hosts; whoever stood in while their phone was asleep gives way
        if (madeThisRoom() && !hasSynced && wasHost) {
          Object.keys(data.roster || {}).forEach(id => {
            if (id === clientId || !data.roster[id]) return;
            roomRoster[id] = data.roster[id];
            if (!lastSeen[id]) lastSeen[id] = Date.now();
          });
          gameState = Object.assign(freshState(), theirs);   // what the stand-in changed stays
          gameState.room = currentRoom;
          if (syncWaitTimer) clearTimeout(syncWaitTimer);
          hostId = null;
          takeHostBack();
          return;
        }
        // Two rooms were created with the same code: lowest id keeps hosting, or both would answer each other forever
        const outranked = data.maker && data.hostId < clientId;
        if (isHost() && madeThisRoom() && !outranked) { broadcastState(); return; }
        if (isHost() && data.maker) { madeRoom = null; applyHostState(data); return; }
      }
      if (isHost() && data.hostId !== clientId) {
        // Two hosts (e.g. after a split): a running game beats a lobby, then the newer game, then the lowest id
        const a = gameState.status !== "lobby", b = theirs.status !== "lobby";
        const give = a !== b ? b : a && theirs.gver !== gameState.gver ? theirs.gver > gameState.gver : data.hostId < clientId;
        if (give) applyHostState(data);
        else broadcastState();
        return;
      }
      applyHostState(data);
    } else if (data.type === "PLAYER_JOIN") {
      const changed = upsertPeer(data.player);
      if (isHost()) broadcastState();
      if (changed) renderAll();
    } else if (data.type === "HEARTBEAT") {
      checkHostRev(data);
      if (!roomRoster[data.senderId]) {
        upsertPeer(data.player);
        onRosterChanged();
      }
      if (data.hostId !== data.senderId) return;
      if (!hasSynced) {
        // A host is alive (e.g. we just reloaded): adopt its state instead of starting our own
        if (!hostId) hostId = data.hostId;
        if (Date.now() - lastSyncAsk > 1500) { lastSyncAsk = Date.now(); publishMessage({ type: "REQUEST_SYNC" }); }
      } else if (isHost()) {
        if (Date.now() - lastSyncAsk > 1500) { lastSyncAsk = Date.now(); broadcastState(true); }   // two hosts: compare notes
      } else if (hostId !== data.hostId && hostMissing()) {
        hostId = data.hostId; orphanAt = 0;
        publishMessage({ type: "REQUEST_SYNC" });
      }
    } else if (data.type === "PLAYER_LEAVE") {
      if (data.playerId !== data.senderId) return;
      // A dropped connection (locked phone) is not goodbye; this may even be about a connection they already replaced
      if (data.quit) quitters[data.playerId] = true;
      if (data.away) dropped[data.playerId] = true;
      else if (removePlayer(data.playerId)) onRosterChanged();
    } else if (data.type === "ACTION") {
      if (!isHost() || data.to !== clientId) return;
      if (!roomRoster[data.senderId]) {
        // Pruned by a heartbeat gap but still part of this game: bring them back instead of dropping the action
        const p = gameState.players[data.senderId];
        if (!p) return;
        roomRoster[data.senderId] = { id: data.senderId, name: p.name };
      }
      hostAction(data.senderId, data.action, data.n);
    } else if (data.type === "MINE") {
      if (data.to !== clientId || isHost()) return;
      mine = { gameId: data.gameId, v: data.v, me: data.me };
      if (data.gameId === gameState.gameId && data.v === gameState.mv[clientId]) { onState(); renderAll(); }
    } else if (data.type === "BACKUP") {
      if (!Array.isArray(data.to) || !data.to.includes(clientId) || isHost() || !data.G || !data.state) return;
      if (data.senderId === hostId || !backup || data.state.gver >= backup.state.gver) backup = { state: data.state, G: data.G };
    } else if (data.type === "NO") {
      if (data.to !== clientId || !pending || data.n !== pending.n) return;
      pending = null;
      showToast(String(data.why));
      renderAll();
    }
  }

  function publishAction() {
    publishMessage({ type: "ACTION", to: hostId, action: pending.action, n: pending.n });
  }
  function send(a) {
    if (!joined || gameState.status !== "play" || !V || !a) return;
    const action = Object.assign({}, a, { step: V.step });
    const n = lastN = Math.max(Date.now(), lastN + 1);
    if (isHost()) { hostAction(clientId, action, n); return; }
    pending = { action, n, at: Date.now(), tries: 0 };
    publishAction();
    renderAll();
  }

  /* ---------- Ticking: the clock, late messages, a missing host ---------- */
  function tick() {
    if (!joined || staged) { if (joined) fillClock(); return; }
    checkSlept();
    fillClock();
    const now = Date.now();
    hostTick();
    // The host answers a move with a new state or a "no"; send it again if neither comes
    if (pending && now - pending.at > 1500) {
      if (++pending.tries > 20) { pending = null; showToast("That didn’t get through. Try again."); renderAll(); }
      else { pending.at = now; publishAction(); }
    }
    // Something I should hold is missing or old: a message got lost, ask again
    const st = gameState;
    const need = !isHost() && hasSynced && st.status !== "lobby" &&
      ((seated() && (!mine || mine.gameId !== st.gameId || mine.v !== st.mv[clientId])) ||
       (st.standby.includes(clientId) && (!backup || backup.state.gameId !== st.gameId || backup.state.gver !== st.gver)));
    if (!need) badAt = 0;
    else {
      if (!badAt) badAt = now;
      if (now - badAt > 900 && now - askedAt > 2000) { askedAt = now; publishMessage({ type: "REQUEST_SYNC" }); }
    }
    tryTakeOver();
  }

  /* ==========================================================================
     6. RENDERING
     ========================================================================== */
  function switchScreen(id) {
    const t = $(id);
    if (!t || lastScreen === id) return;   // already showing: never re-trigger scroll
    lastScreen = id;
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    t.classList.add("active");
    window.scrollTo({ top: 0 });
  }

  // Stable: only touch the DOM when the markup actually changed (keeps scroll and animations steady), and keep the keyboard's place
  let refocus = null;   // { el, k }: the button with the keyboard's place, until it can take it back
  function setHTML(el, html) {
    if (!el || el._h === html) return;
    el._h = html;
    const f = document.activeElement;
    if (f && f.dataset && f.dataset.k && el.contains(f)) refocus = { el, k: f.dataset.k };
    else if (f && f !== document.body) refocus = null;   // the focus has gone somewhere else
    const own = [el.scrollLeft, el.scrollTop], inner = [];
    el.querySelectorAll("[data-scroll]").forEach(n => inner.push([n.dataset.scroll, n.scrollLeft, n.scrollTop]));
    el.innerHTML = html;
    el.scrollLeft = own[0]; el.scrollTop = own[1];
    inner.forEach(([name, x, y]) => { const n = el.querySelector(`[data-scroll="${name}"]`); if (n) { n.scrollLeft = x; n.scrollTop = y; } });
    if (!refocus || refocus.el !== el) return;
    // a button that is off (a move on its way) or not there for now gets the focus when it is back
    const again = el.querySelector(`[data-k="${refocus.k.replace(/["\\]/g, "\\$&")}"]`);
    if (again && !again.disabled) { refocus = null; again.focus({ preventScroll: true }); }
  }

  function renderAll() {
    if (!GAME) return;
    const st = gameState;
    const screen = !joined ? "landing-screen" : st.status === "lobby" || !V ? "lobby-screen" : st.status === "done" && V.over ? "results-screen" : "game-screen";
    switchScreen(screen);
    if (screen === "lobby-screen") renderLobby();
    if (screen === "results-screen") renderResultsActions();
    renderNote();
    const step = V ? st.gameId + ":" + V.step : "";
    if (step !== freshStep) { freshStep = step; freshTap(); }
    try { if (GAME.draw) GAME.draw(); } catch (e) { console.error("draw: " + (e.stack || e)); }
    if (news.length) {
      const fresh = news; news = [];
      try { if (GAME.changed) GAME.changed(fresh); } catch (e) { console.error("changed: " + (e.stack || e)); }
    }
    fillClock();
  }

  const call = (fn, ...args) => escapeHTML(`${fn}(${args.map(a => JSON.stringify(a)).join(",")})`);

  function settingRow(o, cur, host) {
    const name = escapeHTML(o.name), note = o.note ? `<p class="hint" id="opt-${name}-note">${escapeHTML(o.note)}</p>` : "";
    if (o.toggle) {
      return `<button type="button" class="switch" role="switch" data-k="opt-${name}" aria-checked="${!!cur}" ${host ? `onclick="${call("setOption", o.name, !cur)}"` : "disabled"}><b>${escapeHTML(o.label)}</b>${o.note ? `<span>${escapeHTML(o.note)}</span>` : ""}<i></i></button>`;
    }
    return `<div class="setting"><p class="input-label" id="opt-${name}">${escapeHTML(o.label)}</p><div class="pill-group" role="group" aria-labelledby="opt-${name}">` +
      o.choices.map(([v, text]) => `<button type="button" class="pill-option${v === cur ? " selected" : ""}" data-k="opt-${name}-${escapeHTML(v)}" aria-pressed="${v === cur}" ${host ? `onclick="${call("setOption", o.name, v)}"` : "disabled"}>${escapeHTML(text)}</button>`).join("") +
      `</div>${note}</div>`;
  }

  function renderLobby() {
    const st = gameState;
    const host = isHost();
    const ids = lineUp();
    const code = $("lobby-room-code-display");
    if (code && code.textContent !== currentRoom) code.textContent = currentRoom;
    const count = $("lobby-count-title");
    if (count) count.textContent = ids.length > GAME.max ? `${GAME.max} play, ${ids.length - GAME.max} watching` : `${ids.length} of ${GAME.max} players`;
    setHTML($("lobby-roster"), ids.map((id, i) => {
      const away = isQuiet(id), wins = st.wins[id];
      const note = [id === clientId ? "You" : "", id === hostId ? "Host" : "", i >= GAME.max ? "Watching" : "", away ? "Away" : "",
        wins ? `${wins} ${wins === 1 ? "win" : "wins"}` : ""].filter(Boolean).join(", ");
      return `<li class="${away ? "is-away" : ""}">${GAME.icon ? GAME.icon(id, i) : ""}<div><b>${escapeHTML(roomRoster[id].name)}</b><span>${note || "Ready"}</span></div></li>`;
    }).join(""));

    const opts = GAME.opts || [];
    const settings = $("lobby-settings");
    if (settings) settings.hidden = !opts.length;
    setHTML(settings, !opts.length ? "" :
      `<div class="row"><h2>Settings</h2><span>${host ? "" : "The host picks these"}</span></div>` + opts.map(o => settingRow(o, st.opts[o.name], host)).join(""));

    const missing = GAME.min - ids.length;
    const notice = st.notice ? `<p class="note">${escapeHTML(st.notice)}</p>` : "";
    setHTML($("lobby-actions"),
      !hasSynced ? `<p class="hint">Looking for the room…</p>`
      : st.status !== "lobby" ? `<p class="hint">Getting the game from the host…</p>`
      : host ? notice + `<button type="button" class="btn-primary" data-k="start" onclick="requestStart()" ${missing > 0 ? "disabled" : ""}>Start game</button>` +
        `<p class="hint">${missing > 0 ? `You need ${missing} more ${missing > 1 ? "players" : "player"} to start.` : "Start when everyone is in."}</p>`
      : notice + `<p class="hint">Waiting for the host to start…</p>`);
  }

  function renderResultsActions() {
    const missing = GAME.min - Math.min(Object.keys(roomRoster).length, GAME.max);
    setHTML($("results-actions"), isHost()
      ? `<button type="button" class="btn-primary" data-k="again" onclick="requestStart()" ${missing > 0 ? "disabled" : ""}>Play again</button>` +
        (missing > 0 ? `<p class="hint">You need ${missing} more ${missing > 1 ? "players" : "player"} to play again.</p>` : "") +
        `<button type="button" class="btn-secondary" data-k="back" onclick="returnToLobby()">Back to the lobby</button><button type="button" class="btn-secondary night-go" data-k="night">Play another game</button>`
      : `<p class="hint">Waiting for the host to start another game…</p>`);
  }

  function renderNote() {
    const el = $("room-note");
    if (!el) return;
    const st = gameState, on = joined && st.status === "play" && !!V;
    const text = !on ? "" : st.paused ? "Paused. Waiting for players to come back."
      : seated() ? "" : lineUp().slice(0, GAME.max).includes(clientId) ? "You’re watching. You get a seat in the next game."
      : "You’re watching. Your seat comes in a later game.";
    el.hidden = !text;
    if (el.textContent !== text) el.textContent = text;
  }

  function fillClock() {
    const left = secondsLeft();
    document.querySelectorAll("[data-clock]").forEach(el => {
      const t = left === null ? "" : String(left);
      if (el.textContent !== t) el.textContent = t;
      el.classList.toggle("urgent", left !== null && left <= 5);
    });
    const span = V && V.wait && V.wait.ms;
    document.querySelectorAll("[data-clock-bar]").forEach(el => {
      el.style.width = left === null ? "0%" : Math.max(0, Math.min(100, (loc(gameState.ends) - Date.now()) / (span || AWAY_MS) * 100)) + "%";
    });
  }

  function toggleMute() {
    const muted = toggleAudioMuted();
    const btn = $("sound-btn");
    if (!btn) return;
    btn.classList.toggle("muted", muted);
    btn.setAttribute("aria-pressed", String(!muted));
  }

  /* ==========================================================================
     7. ENTERING / LEAVING ROOMS
     ========================================================================== */
  function readName() {
    const input = $("player-name-input");
    let v = input ? input.value.trim().substring(0, 16) : "";
    if (!v) {
      v = "Player " + Math.floor(100 + Math.random() * 900);
      if (input) input.value = v;
    }
    return v;
  }

  function enterRoom(code, creator) {
    initAudio();
    playerName = readName();
    try { localStorage.setItem(GAME.key + "_player_name", playerName); } catch (e) {}
    resetForRoom(code);
    joined = true;
    if (creator) madeRoom = code;
    sSet("session", JSON.stringify({ room: code, name: playerName }));
    syncWaitMs = creator ? 1500 : 4000;   // a creator listens briefly for an existing host (code clash) before hosting
    myRosterEntry();
    const hud = $("hud-room-code-text");
    if (hud) hud.textContent = code;
    renderAll();
    connectToRoom(code);
  }

  function resetForRoom(code) {
    wasHost = false; liveRoom = null;
    teardownClient();
    currentRoom = code;
    roomRoster = {};
    hostId = null;
    hasSynced = false;
    syncTries = 0;
    if (syncWaitTimer) { clearTimeout(syncWaitTimer); syncWaitTimer = null; }
    resetGame();
    gameState.room = code;
  }

  function resetGame() {
    if (stateTimer) { clearTimeout(stateTimer); stateTimer = null; }
    if (backupTimer) { clearTimeout(backupTimer); backupTimer = null; }
    gameState = freshState();
    V = null; G = null; lastG = null; backup = null; stored = null; pub = null; mine = null; pending = null;
    clockOff = 0; orphanAt = 0; badAt = 0; vGame = null; seenN = 0; witnessed = false; news = [];
    Object.keys(quitters).forEach(id => delete quitters[id]);
  }

  function createRoom() { enterRoom(GAME.prefix + generateRoomCode(5), true); }

  function joinEnteredRoom() {
    const input = $("room-code-input");
    const code = input ? input.value.trim().toUpperCase() : "";
    if (!code) {
      showToast("Type a room code first.");
      if (input) input.focus();
      return;
    }
    enterRoom(code, false);
  }

  function leaveRoom() {
    if (isConnected) {
      if (isHost() && stateTimer) sendStateNow();
      sendBackup();
      publishMessage({ type: "PLAYER_LEAVE", playerId: clientId, quit: true });
    }
    joined = false; staged = false;
    wasHost = false; liveRoom = null;
    teardownClient();
    currentRoom = null;
    roomRoster = {};
    hostId = null;
    hasSynced = false;
    if (syncWaitTimer) { clearTimeout(syncWaitTimer); syncWaitTimer = null; }
    resetGame();
    sDel("session"); sDel("host");
    const hud = $("hud-room-code-text");
    if (hud) hud.textContent = "No room yet";
    setStatusDot(false);
    renderAll();
  }

  function confirmLeave() {
    if (gameState.status !== "play" || !seated() || confirm("Leave this game? The others play on without you.")) leaveRoom();
  }

  function shareLink(evt) {
    if (currentRoom) copyRoomLink(currentRoom, GAME.title, evt);
  }

  // Came by an invite link: joining comes first
  function showInvited(code) {
    const codeInput = $("room-code-input"), nameInput = $("player-name-input");
    if (codeInput) codeInput.value = code;
    const subtitle = document.querySelector("#landing-screen .subtitle");
    if (subtitle) subtitle.innerHTML = `You’re invited to room <b translate="no">${escapeHTML(code)}</b>. ` + escapeHTML(subtitle.textContent);
    const form = $("entry-form");
    if (form) form.classList.add("invited");
    const join = $("join-btn"), create = $("create-btn"), or = $("or-text");
    if (join) join.className = "btn-primary";
    if (create) create.className = "btn-secondary create";
    if (or) or.textContent = "or start your own";
    if (nameInput) setTimeout(() => nameInput.focus(), 250);
  }

  function onReady() {
    const nameInput = $("player-name-input");
    const codeInput = $("room-code-input");
    if (nameInput) nameInput.value = "";
    [nameInput, codeInput].forEach(inp => {
      if (inp) {
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            if (codeInput && codeInput.value.trim()) joinEnteredRoom();
            else createRoom();
          }
        });
      }
    });

    // Auto-rejoin after a reload in the same tab
    let saved = null, kept = null;
    try { saved = JSON.parse(sGet("session") || "null"); } catch (e) {}
    try { kept = JSON.parse(sGet("host") || "null"); } catch (e) {}
    const roomParam = new URLSearchParams(window.location.search).get("room");
    if (saved && saved.room && saved.name && (!roomParam || roomParam.trim().toUpperCase() === saved.room)) {
      if (nameInput) nameInput.value = saved.name;
      enterRoom(saved.room, false);
      if (kept && kept.room === saved.room) stored = kept;   // we were the host: in case nobody else is left
      return;
    }

    if (nameInput && playerName) nameInput.value = playerName;
    if (roomParam) showInvited(roomParam.trim().toUpperCase());
    renderAll();
  }

  function startRoom(game) {
    GAME = game;
    // Per-tab identity (sessionStorage survives reloads of this tab but is not shared between tabs)
    clientId = sGet("tab_client_id");
    if (!clientId) {
      clientId = makeRandomId("client_");
      sSet("tab_client_id", clientId);
    }
    try { playerName = localStorage.getItem(GAME.key + "_player_name") || ""; } catch (e) {}
    gameState = freshState();

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") checkAndRestoreConnection();
    });
    window.addEventListener("focus", checkAndRestoreConnection);
    window.addEventListener("pageshow", checkAndRestoreConnection);
    document.addEventListener("focusin", () => { refocus = null; });
    window.addEventListener("pagehide", (e) => {
      // A reload keeps the room in sessionStorage, so we rejoin as the same player.
      if (!isConnected || !joined) return;
      if (isHost() && stateTimer) sendStateNow();
      sendBackup();
      publishMessage({ type: "PLAYER_LEAVE", playerId: clientId, away: !!(e && e.persisted) });
    });
    setInterval(heartbeat, HEARTBEAT_MS);
    checkSlept = watchSleep(lostTouch);
    setInterval(tick, 250);

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", onReady);
    else onReady();
  }

  /* ==========================================================================
     8. FOR TESTS
     ========================================================================== */
  function roomPeek() {
    return { G, backup, lastG, pending, mine, game: GAME, connected: isConnected };
  }
  // Put this page into a state without a network. G (from rules.start) puts players p0.. in a game.
  function roomStage({ names, players = 3, me = 0, host = 0, away = [], opts, G: g, seats, wins, paused, notice, seconds, synced = true, invited } = {}) {
    if (invited) { showInvited(invited); return; }
    const NM = names || ["Diego", "Wwwwwwwwwwwwwwww", "Kim", "Alexandra", "Sam", "Priya", "Theo", "Constantinople", "Bo", "Marguerite", "Ana", "Mmmmmmmmmmmmmmmm"];
    staged = true; joined = true; hasSynced = synced;
    clientId = "p" + me; hostId = "p" + host;
    currentRoom = GAME.prefix + "WWWWW";
    roomRoster = {};
    const ids = [];
    for (let i = 0; i < players; i++) {
      const id = "p" + i;
      ids.push(id);
      roomRoster[id] = { id, name: NM[i % NM.length] };
      lastSeen[id] = away.includes(id) ? 0 : Date.now() + 1e7;
    }
    playerName = roomRoster[clientId] ? roomRoster[clientId].name : "Late";
    if (!roomRoster[clientId]) roomRoster[clientId] = { id: clientId, name: playerName };
    resetGame();
    const st = gameState;
    st.room = currentRoom; st.order = ids.slice(); st.wins = wins || {}; st.notice = notice || "";
    Object.assign(st.opts, opts || {});
    if (g) {
      const p = GAME.rules.view(g, null);
      st.gameId = "g_stage"; st.seats = seats || ids.slice(0, GAME.max); st.step = p.step; st.paused = !!paused;
      st.status = p.over ? "done" : "play";
      st.seats.forEach(id => { st.players[id] = { id, name: roomRoster[id].name }; });
      const ms = seconds !== undefined ? seconds * 1000 : p.wait.ms;
      st.ends = !p.over && !st.paused && ms ? Date.now() + ms : 0;
      st.hostNow = Date.now();
      st.mv = {};
      st.seats.forEach(id => { st.mv[id] = "0"; });
      if (isHost()) G = clone(g);
      else {
        pub = clone(Object.assign(p, { me: null }));
        if (seated()) mine = { gameId: st.gameId, v: "0", me: clone(GAME.rules.view(g, clientId).me) };
      }
    }
    const hud = $("hud-room-code-text");
    if (hud) hud.textContent = currentRoom;
    setStatusDot(true);
    onState();
    renderAll();
  }

  Object.assign(window, {
    startRoom, createRoom, enterRoom, joinEnteredRoom, leaveRoom, confirmLeave, shareLink, toggleMute,
    isHost, isAway, pname, escapeHTML, secondsLeft, seated, sending, tooSoon, freshTap, send, setOption, requestStart, returnToLobby,
    setHTML, roomPeek, roomStage
  });
})();
