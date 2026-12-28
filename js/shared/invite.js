/* ==========================================================================
   INVITE: the "Invite friends" window of every game with rooms.
   Shows a QR code to point a phone camera at, the room code, the phone's own share menu and "Copy link".
   Load after ui.js, with css/invite.css. Sets copyRoomLink(code, gameName), which the pages call.
   qrCode(text) gives rows of true (dark) and false, or null when the text is too long (over 106 letters).
   ========================================================================== */
(function (global) {
  'use strict';

  // ---------- QR code: bytes, error correction M, sizes 1 to 6 ----------
  const SIZES = [null, [10, [16]], [16, [28]], [26, [44]], [18, [32, 32]], [24, [43, 43]], [16, [27, 27, 27, 27]]];   // check bytes per block, data bytes of each block
  const EXP = [], LOG = [];
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
  const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;

  function checkBytes(data, n) {
    let gen = [1];
    for (let i = 0; i < n; i++) {
      const next = new Array(gen.length + 1).fill(0);
      gen.forEach((g, j) => { next[j] ^= g; next[j + 1] ^= mul(g, EXP[i]); });
      gen = next;
    }
    const rest = data.concat(new Array(n).fill(0));
    for (let i = 0; i < data.length; i++) {
      const f = rest[i];
      if (f) gen.forEach((g, j) => { rest[i + j] ^= mul(g, f); });
    }
    return rest.slice(data.length);
  }

  const MASKS = [
    (r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
    (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0,
    (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0
  ];

  // How hard a pattern is to read: the standard's four penalties
  function penalty(m) {
    const n = m.length;
    let p = 0, dark = 0;
    const cols = m.map((_, c) => m.map(row => row[c]));
    [m, cols].forEach(lines => lines.forEach(line => {
      let run = 1;
      for (let i = 1; i <= n; i++) {
        if (i < n && line[i] === line[i - 1]) { run++; continue; }
        if (run >= 5) p += run - 2;
        run = 1;
      }
      const s = line.map(x => x ? 1 : 0).join('');
      for (let i = 0; i + 11 <= n; i++) { const t = s.substr(i, 11); if (t === '10111010000' || t === '00001011101') p += 40; }
    }));
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (m[r][c]) dark++;
      if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) p += 3;
    }
    return p + Math.floor(Math.abs(dark / (n * n) - .5) * 20) * 10;
  }

  function qrCode(text) {
    const bytes = [...new TextEncoder().encode(text)];
    const total = v => SIZES[v][1].reduce((a, b) => a + b, 0);
    let v = 1;
    while (v < SIZES.length && bytes.length + 2 > total(v)) v++;
    if (v === SIZES.length) return null;

    // 4 bits "bytes follow", 8 bits length, the bytes, 4 bits end, filler
    let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map(b => b.toString(2).padStart(8, '0')).join('') + '0000';
    const data = bits.match(/.{8}/g).map(b => parseInt(b, 2));
    for (let i = 0; data.length < total(v); i++) data.push(i % 2 ? 0x11 : 0xec);

    const [ec, blocks] = SIZES[v];
    let at = 0;
    const parts = blocks.map(len => data.slice(at, at += len)), checks = parts.map(p => checkBytes(p, ec));
    const out = [];
    for (let i = 0; i < blocks[0]; i++) parts.forEach(p => out.push(p[i]));
    for (let i = 0; i < ec; i++) checks.forEach(c => out.push(c[i]));
    const stream = out.map(b => b.toString(2).padStart(8, '0')).join('');

    // The fixed marks: three corners, the small square, the dotted lines
    const n = 17 + 4 * v, base = Array.from({ length: n }, () => new Array(n).fill(null));
    const square = (r0, c0, size, dark) => {
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (base[r0 + r] && base[r0 + r][c0 + c] !== undefined) base[r0 + r][c0 + c] = dark(r, c);
    };
    const ring = (r, c, mid) => Math.max(Math.abs(r - mid), Math.abs(c - mid));
    [[-1, -1], [-1, n - 8], [n - 8, -1]].forEach(([r, c]) => square(r, c, 9, (y, x) => ring(y, x, 4) !== 2 && ring(y, x, 4) !== 4));
    if (v > 1) square(n - 9, n - 9, 5, (y, x) => ring(y, x, 2) !== 1);
    for (let i = 8; i < n - 8; i++) base[6][i] = base[i][6] = i % 2 === 0;

    // 15 bits that say which mask was used, written twice
    const format = (m, mask) => {
      let rest = mask << 10;   // M is 00
      for (let i = 14; i >= 10; i--) if (rest >> i & 1) rest ^= 0x537 << (i - 10);
      const f = (mask << 10 | rest) ^ 0x5412, bit = i => !!(f >> i & 1);
      for (let i = 0; i < 15; i++) {
        if (i < 6) m[i][8] = bit(i); else if (i < 8) m[i + 1][8] = bit(i); else m[n - 15 + i][8] = bit(i);
        if (i < 8) m[8][n - 1 - i] = bit(i); else if (i < 9) m[8][7] = bit(i); else m[8][14 - i] = bit(i);
      }
      m[n - 8][8] = true;
    };
    format(base, 0);   // keeps the place free

    const tries = MASKS.map((mask, k) => {
      const m = base.map(row => row.slice());
      let i = 0, up = true;
      for (let c = n - 1; c > 0; c -= 2) {
        if (c === 6) c--;
        for (let y = 0; y < n; y++) {
          const r = up ? n - 1 - y : y;
          for (const x of [c, c - 1]) if (base[r][x] === null) m[r][x] = (stream[i++] === '1') !== mask(r, x);
        }
        up = !up;
      }
      format(m, k);
      return m;
    });
    return tries.map(m => [penalty(m), m]).sort((a, b) => a[0] - b[0])[0][1];
  }

  // ---------- The window ----------
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const linkTo = code => location.href.split(/[?#]/)[0] + '?room=' + encodeURIComponent(code);
  let box = null, timer = 0;

  function make() {
    box = document.createElement('dialog');
    box.id = 'invite';
    box.setAttribute('aria-labelledby', 'invite-title');
    document.body.appendChild(box);
    box.addEventListener('click', e => { if (e.target === box) box.close(); });   // next to the panel
    box.addEventListener('close', () => clearInterval(timer));
    // Keys pressed in here are not moves in the game
    box.addEventListener('keydown', e => e.stopPropagation());
  }

  function copy(url) {
    const done = () => { box.querySelector('[role=status]').textContent = 'Link copied. Send it to your friends.'; };
    const byHand = () => {
      const field = box.querySelector('.invite-link');
      field.hidden = false;
      field.focus();
      field.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      if (ok) done(); else box.querySelector('[role=status]').textContent = 'Copy this link and send it to your friends.';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, byHand); else byHand();
  }

  function openInvite(code, game) {
    if (!code) return;
    if (!box) make();
    if (box.open) return;
    const url = linkTo(code), qr = qrCode(url), n = qr ? qr.length + 8 : 0;   // 4 empty dots all around
    const dots = qr ? qr.map((row, r) => row.map((d, c) => d ? `M${c + 4} ${r + 4}h1v1h-1z` : '').join('')).join('') : '';
    const share = typeof navigator.share === 'function';
    box.innerHTML = `<div class="invite-in">
      <div class="invite-top"><h2 id="invite-title">Invite friends</h2><button type="button" class="invite-close">Close</button></div>
      ${qr ? `<p>Point a phone’s camera here.</p>
      <svg class="invite-qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="QR code that opens this room" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path d="${dots}"/></svg>` : ''}
      <p>Or type this code on the home page.</p>
      <p class="invite-code" translate="no">${esc(code)}</p>
      <div class="invite-do">
        ${share ? '<button type="button" class="btn-primary invite-share">Share link</button>' : ''}
        <button type="button" class="${share ? 'btn-secondary' : 'btn-primary'} invite-copy">Copy link</button>
      </div>
      <input class="invite-link" type="text" readonly aria-label="Invite link" value="${esc(url)}" hidden>
      <p role="status"></p>
    </div>`;
    box.querySelector('.invite-close').onclick = () => box.close();
    box.querySelector('.invite-copy').onclick = () => copy(url);
    if (share) box.querySelector('.invite-share').onclick = () => {
      navigator.share({ title: game || document.title, text: `Join my game of ${game || document.title}. Room code: ${code}`, url })
        .catch(e => { if (e && e.name !== 'AbortError') copy(url); });   // closing the menu is not a fault
    };
    box.showModal();

    // Opened in the room before the game: goes away by itself when the game starts
    const waiting = document.querySelector('.invite-btn'), shown = () => !!waiting && waiting.getClientRects().length > 0;
    if (shown()) timer = setInterval(() => { if (!shown()) box.close(); }, 400);
  }

  global.qrCode = qrCode;
  global.copyRoomLink = function (code, game) {
    if (!code && typeof currentRoom !== 'undefined') code = currentRoom;
    const name = document.title.split(/ - | \| /)[0].trim();
    openInvite(code, typeof game === 'string' && game ? game : name);
  };
  global.copyInviteLink = () => global.copyRoomLink();
})(window);
