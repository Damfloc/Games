/**
 * Shared UI Utilities for Party Games Platform
 * - Toast notifications
 * - Standardized room invite link copying with clipboard fallback & feedback
 * - Confetti celebrations
 * - Modal helpers
 */

(function(global) {
  'use strict';

  // 1. Toast Notification Helper
  function showToast(msg, duration = 2500) {
    if (!msg) return;
    let toast = document.getElementById('toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'toast';
      toast.className = 'toast-notification';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.innerText = msg;
    toast.classList.add('show');

    if (toast._timer) clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.classList.remove('show');
    }, duration);
  }

  // 2. Room Invite Link Copying
  function copyRoomLink(roomCode, gameName, clickEvent) {
    let code = roomCode;
    if (!code && typeof currentRoom !== 'undefined') code = currentRoom;
    if (!code && global.gameState && global.gameState.room) code = global.gameState.room;
    if (!code) {
      const params = new URLSearchParams(window.location.search);
      code = params.get('room') || '';
    }

    const url = window.location.origin + window.location.pathname + (code ? `?room=${encodeURIComponent(code)}` : '');

    // Check for button trigger to provide inline feedback
    const evt = clickEvent || (typeof window !== 'undefined' ? window.event : null);
    let btn = null;
    if (evt) {
      if (evt.currentTarget && evt.currentTarget.tagName === 'BUTTON') {
        btn = evt.currentTarget;
      } else if (evt.target) {
        btn = evt.target.closest('button');
      }
    }

    const origHtml = btn ? btn.innerHTML : null;

    function applySuccess() {
      if (btn && origHtml && !btn.dataset.copied) {
        btn.dataset.copied = 'true';
        btn.innerHTML = '<span>Link copied</span>';
        setTimeout(() => {
          btn.innerHTML = origHtml;
          delete btn.dataset.copied;
        }, 2200);
      }
      showToast('Invite link copied. Send it to your friends.');
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(applySuccess).catch(() => {
        execFallback(url, applySuccess);
      });
    } else {
      execFallback(url, applySuccess);
    }
  }

  function execFallback(url, onSuccess) {
    try {
      const input = document.createElement('input');
      input.style.position = 'fixed';
      input.style.opacity = '0';
      input.value = url;
      document.body.appendChild(input);
      input.select();
      const success = document.execCommand('copy');
      document.body.removeChild(input);
      if (success) {
        onSuccess();
        return;
      }
    } catch (e) {}
    prompt('Copy this room invite link:', url);
  }

  // 3. Confetti Celebration Effect
  // A page can set window.CONFETTI_COLORS to match its box
  function launchConfetti(durationMs = 3000) {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let canvas = document.getElementById('confetti-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'confetti-canvas';
      document.body.appendChild(canvas);
    }
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const pieces = [];
    const colors = global.CONFETTI_COLORS || ['#00f2fe', '#0a84ff', '#ffd60a', '#ff3b30', '#30d158', '#bf5af2', '#ff9f0a', '#f59e0b'];

    for (let i = 0; i < 90; i++) {
      pieces.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 50,
        w: 8 + Math.random() * 8,
        h: 6 + Math.random() * 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        vx: (Math.random() - 0.5) * 6,
        vy: 2.5 + Math.random() * 5,
        rot: Math.random() * 360,
        vRot: (Math.random() - 0.5) * 8
      });
    }

    const start = Date.now();
    let animId = null;

    function renderConfetti() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (Date.now() - start < durationMs) {
        animId = requestAnimationFrame(renderConfetti);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (animId) cancelAnimationFrame(animId);
      }
    }
    renderConfetti();
  }

  // 4. Modal Helpers
  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  }

  // 5. Keep the screen on while a game is open, so phones don't lock themselves mid-game
  let wakeLock = null, wakeAsking = false;
  function keepScreenOn() {
    if (wakeLock || wakeAsking || document.visibilityState !== 'visible') return;
    if (!('wakeLock' in navigator)) return;
    wakeAsking = true;
    navigator.wakeLock.request('screen').then(lock => {
      wakeLock = lock;
      lock.addEventListener('release', () => { wakeLock = null; });
    }).catch(() => {}).then(() => { wakeAsking = false; });   // refused (e.g. low battery): try again on the next tap
  }
  if (typeof document !== 'undefined' && !/(\/|index\.html)$/.test(global.location ? global.location.pathname : '/')) {
    ['pointerup', 'touchend', 'click'].forEach(ev => document.addEventListener(ev, keepScreenOn, { passive: true }));
    document.addEventListener('visibilitychange', keepScreenOn);
  }

  // 6. Notice that this device was asleep (locked phone, frozen tab). While asleep we heard nobody, so
  //    onWake must not conclude that everyone else left. Returns a check to run before trusting old timestamps.
  function watchSleep(onWake) {
    let last = Date.now();
    const check = () => {
      const now = Date.now(), gap = now - last;
      last = now;
      if (gap > 9000) onWake(gap);
    };
    setInterval(check, 2000);
    return check;
  }

  // 7. Phones often reload a page after being locked: walk straight back into the room we were in.
  //    Not after leaving through the hub link, and not when an invite link names another room.
  function rejoinRoom(roomKey, join) {
    const leftKey = roomKey + '_left', nameKey = roomKey.replace(/_room$/, '_name');
    let code = '', left = false, name = '';
    try {
      code = sessionStorage.getItem(roomKey) || '';
      name = sessionStorage.getItem(nameKey) || '';
      left = sessionStorage.getItem(leftKey) === '1';
      sessionStorage.removeItem(leftKey);
      if (left) sessionStorage.removeItem(roomKey);   // or a later refresh would walk back into it
    } catch (e) {}
    document.addEventListener('click', e => {
      if (e.target.closest && e.target.closest('a[href="index.html"]')) {
        try { sessionStorage.setItem(leftKey, '1'); } catch (err) {}
      }
    });
    const asked = (new URLSearchParams(global.location.search).get('room') || '').trim().toUpperCase();
    if (!code || !name || left || (asked && asked !== code)) return false;
    const nameInput = document.getElementById('player-name-input');
    const codeInput = document.getElementById('room-code-input');
    if (nameInput) nameInput.value = name;
    if (codeInput) codeInput.value = code;
    join();
    return true;
  }

  // The home page puts the games played last on top: a page open for a minute in sight counts as played
  (function () {
    if (!global.document || !global.location) return;
    let seen = 0;
    const timer = setInterval(() => {
      if (document.hidden || (seen += 5) < 60) return;
      clearInterval(timer);
      try {
        let page = decodeURIComponent(location.pathname.split('/').pop());
        if (page && !/\.html$/.test(page)) page += '.html';
        const played = JSON.parse(localStorage.getItem('game_night_played') || '{}') || {};
        played[page] = Date.now();
        localStorage.setItem('game_night_played', JSON.stringify(played));
      } catch (e) {}
    }, 5000);
  })();

  // Bind to global window
  global.watchSleep = watchSleep;
  global.rejoinRoom = rejoinRoom;
  global.showToast = showToast;
  global.copyRoomLink = copyRoomLink;
  global.copyInviteLink = copyRoomLink;
  global.launchConfetti = launchConfetti;
  global.triggerConfetti = launchConfetti;
  global.openModal = openModal;
  global.closeModal = closeModal;

})(typeof window !== 'undefined' ? window : this);
