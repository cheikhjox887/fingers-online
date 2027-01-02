
// ---- one notification family for the whole site -------------------------------------
// same skeleton everywhere: icon tile, title, one line of text, at most one action.
// kinds: ok | err | info | upd.  upd is sticky and only leaves when it is acted on.
var NOTIFY = (function () {
  var ICON = {
    ok: '<path d="M5 12.6 9.6 17 19 7.4"/>',
    err: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.8v4.8M12 16.1h.01"/>',
    info: '<circle cx="12" cy="12" r="8.2"/><path d="M12 11v5.4M12 7.9h.01"/>'
  };
  // the update notice carries a circular refresh arrow, drawn for the 19px it gets inside
  // the 30px tile: a 3.1 unit ring with a solid arrow head, so it still reads as an arrow
  // at that size instead of blurring into a doughnut
  var MARK = '<svg class="mark" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1"/><path d="M20.1 3.6 20.1 8.4 15.3 8.4" stroke-width="2.4"/></svg>';
  function box() {
    var b = document.getElementById('ntStack');
    if (!b) { b = document.createElement('div'); b.id = 'ntStack'; b.setAttribute('aria-live', 'polite'); document.body.appendChild(b); }
    return b;
  }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function show(o) {
    o = o || {};
    var kind = o.kind || 'info';
    var b = box();
    // the update notice is the only sticky one, and there is only ever one of it
    if (kind === 'upd') {
      var had = b.querySelector('.nt.upd'); if (had) return had;
    }
    // two deep at most: the oldest leaves to make room
    var live = b.querySelectorAll('.nt');
    if (live.length >= 2) { for (var i = 0; i < live.length - 1; i++) b.removeChild(live[i]); }
    var el = document.createElement('div');
    el.className = 'nt ' + kind + ((typeof LANG !== 'undefined' && LANG === 'ar') ? ' ar' : '');
    var icon = kind === 'upd' ? MARK : '<svg viewBox="0 0 24 24">' + (ICON[kind] || ICON.info) + '</svg>';
    el.innerHTML = '<span class="ic">' + icon + '</span><span class="bd"><span class="ti">' + esc(o.title || '') + '</span>' +
      (o.text ? '<span class="tx">' + esc(o.text) + '</span>' : '') + '</span>' +
      (o.action && o.action.label ? '<button class="ac" type="button">' + esc(o.action.label) + '</button>' : '');
    b.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('in'); });
    function close() { el.classList.remove('in'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220); }
    el.addEventListener('click', function (ev) {
      if (ev.target.closest && ev.target.closest('.ac')) { try { o.action.onClick && o.action.onClick(); } catch (e) {} close(); return; }
      close();
    });
    if (kind !== 'upd' && !o.sticky) setTimeout(close, o.ms || 4000);
    return el;
  }
  function clearAll() { var b = document.getElementById('ntStack'); if (b) b.innerHTML = ''; }
  return { clear: clearAll, show: show, ok: function (t, x, a) { return show({ kind: 'ok', title: t, text: x, action: a }); },
    err: function (t, x, a) { return show({ kind: 'err', title: t, text: x, action: a }); },
    info: function (t, x, a) { return show({ kind: 'info', title: t, text: x, action: a }); },
    update: function (t, x, label, fn) { return show({ kind: 'upd', title: t, text: x, action: { label: label, onClick: fn } }); } };
})();
window.NOTIFY = NOTIFY;
var S = { code: '', playerId: '', name: '', avatar: '', photo: null, es: null, state: null, pin: '' };
var AVS = ['🦊','🐱','🐶','🐼','🐸','🐵','🦁','🦄','🐙','🦖','🤖','👻','👽','🦉','🐻','🐧','🐨','🐯'];
// the faces a player can wear are the site's own drawn characters, the same sprites the
// seats use. Emoji needed a font the phone might not have; a face must never be a box.
var AVS_SPRITES = ['w1','w3','wp','wf','wr','m1','m3','mc','mb','mo'];
var $ = function (id) { return document.getElementById(id); };

function pickAvatars() {
  var box = $('avatars');
  AVS.forEach(function (a, i) {
    var b = document.createElement('button');
    b.className = 'av'; b.type = 'button'; b.textContent = a;
    b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    b.onclick = function () {
      S.avatar = a;
      [].forEach.call(box.children, function (c) { c.setAttribute('aria-pressed', 'false'); });
      b.setAttribute('aria-pressed', 'true');
    };
    box.appendChild(b);
  });
  S.avatar = AVS[0];
}

function mixHex(a, b, t) {
  var pa = [parseInt(a.slice(1,3),16), parseInt(a.slice(3,5),16), parseInt(a.slice(5,7),16)];
  var pb = [parseInt(b.slice(1,3),16), parseInt(b.slice(3,5),16), parseInt(b.slice(5,7),16)];
  var out = '#';
  for (var i = 0; i < 3; i++) {
    var v = Math.round(pa[i] + (pb[i] - pa[i]) * t);
    out += ('0' + v.toString(16)).slice(-2);
  }
  return out;
}
function ringColor(have) {
  var n = Math.min(Number(have) || 0, 8) / 8;
  return mixHex('#7c4dff', '#f59e0b', n);
}
// the default avatar: one player, drawn in the same line-art as the site mark.
// flat shapes, no outline, so the head and shoulders still read at seat size.
var DEF_AV_SVG = '<svg viewBox="0 0 1024 1024" style="width:100%;height:100%;display:block" aria-hidden="true">' +
  '<circle cx="512" cy="404" r="184" fill="#F7F1E3"/>' +
  '<path d="M150 1024c0-206 162-368 362-368s362 162 362 368z" fill="#F7F1E3"/>' +
  '<path d="M512 656c-62 0-118 18-164 50 42 44 98 72 164 72s122-28 164-72c-46-32-102-50-164-50z" fill="#2F5C48"/></svg>';
function defAvatar(ring) {
  return '<div style="width:100%;height:100%;aspect-ratio:1/1;border-radius:50%;box-shadow:0 0 0 2px ' + ring + ';overflow:hidden;background:#12251c">' + DEF_AV_SVG + '</div>';
}
// pre-rendered 3D characters (Mixamo rigs rendered to sprites): a few KB each instead of a model
var AV_CHARS = ['w1','w3','wp','wf','wr','m1','m3','mc','mb','mo'];
var AV_ANGLES = ['front', 'left', 'right'];
// a seat held by a bot wears the bot's own name and face, never the face of the player who left
function nameBotSeats(st) {
  if (!st) return;
  var done = [];
  function fix(list) {
    if (!list || !list.length) return;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (!p || !p.bot || done.indexOf(p) > -1) continue;
      done.push(p);
      if (p.botName) p.name = (LANG === 'ar' && p.botNameAr) ? p.botNameAr : p.botName;
      p.photo = null;
      if (p.botFace) p.face = p.botFace;
    }
  }
  fix(st.players);
  ['cc', 'ludo', 'sl', 'c4', 'xo'].forEach(function (k) {
    var g = st[k];
    if (!g) return;
    fix(g.counts); fix(g.seats); fix(g.players); fix(g.tokens);
  });
}

function avChar(p) {
  // a bot asks for its own face
  if (p && p.face && AV_CHARS.indexOf(String(p.face)) > -1) return { char: String(p.face), angle: '' };
  // a player who chose a face wears it: the account page stores the sprite key
  if (p && p.avatar && AV_CHARS.indexOf(String(p.avatar)) > -1) return { char: String(p.avatar), angle: '' };
  var st = (typeof S !== 'undefined' && S.state) ? S.state : null;
  var list = st && st.players ? st.players : null;
  var seat = -1;
  if (list && p && p.id) { for (var i = 0; i < list.length; i++) if (list[i].id === p.id) seat = i; }
  if (seat < 0) {
    var key = String((p && (p.id || p.name)) || 'player');
    var h = 0;
    for (var j = 0; j < key.length; j++) h = (h * 31 + key.charCodeAt(j)) & 0xffff;
    seat = h;
  }
  return { char: AV_CHARS[seat % AV_CHARS.length], angle: '' };
}
function avatarImg(p) {
  // only a bought seat colour puts a colour on a seat; a player who has not bought one has none
  var bought = (p && p.colour && /^#/.test(String(p.colour))) ? String(p.colour) : '';
  var ring = bought || 'transparent';
  if (p && p.photo) {
    var warm = 'filter:saturate(' + (1 + Math.min(Number(p.have) || 0, 8) * 0.03).toFixed(2) + ');';
    return '<div style="width:100%;height:100%;aspect-ratio:1/1;border-radius:50%;box-shadow:' + (bought ? '0 0 0 2px ' + ring : 'none') + ';overflow:hidden"><img src="' + p.photo + '" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;' + warm + '"></div>';
  }
  // no photo: one of the 3D characters, sitting on the seat's colour
  var pick = avChar(p);
  return '<div class="av3d" style="width:100%;height:100%;border-radius:50%;overflow:hidden;background:radial-gradient(60% 60% at 50% 34%,' + (bought ? bought + '33' : 'transparent') + ',transparent 70%),#171129;box-shadow:0 0 0 2px ' + ring + '">' +
    '<img src="/av/p_' + pick.char + '_' + avPoseFor(p) + '.webp" alt="" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;object-position:50% 12%;display:block">' +
    '</div>';
}
// four pre-rendered poses per character, from the low-poly CC0 pack: idle, laugh, wave, lose
var AV_POSE = {};      // playerId -> pose
var AV_POSE_T = {};    // playerId -> when it falls back to idle
var AV_SCORE = {};     // playerId -> last score seen, so a score bump plays the laugh
function avSetPose(pid, pose, ms) {
  if (!pid) return;
  AV_POSE[pid] = pose;
  AV_POSE_T[pid] = Date.now() + (ms || 2600);
}
window.avPose = avSetPose;
function avPoseFor(p) {
  var pid = p && p.id;
  var st = (typeof S !== 'undefined' && S.state) ? S.state : null;
  if (pid) {
    var now = Date.now();
    if (AV_POSE[pid] && AV_POSE_T[pid] && now < AV_POSE_T[pid]) return AV_POSE[pid];
    if (AV_POSE[pid]) { delete AV_POSE[pid]; delete AV_POSE_T[pid]; }
    var sc = Number(p.score) || 0;
    if (AV_SCORE[pid] !== undefined && sc > AV_SCORE[pid]) { avSetPose(pid, 'laugh', 2600); return 'laugh'; }
    AV_SCORE[pid] = sc;
    if (st && st.winner) {
      if (st.winner === pid) return 'laugh';
      if (p.id && p.id !== st.winner) return 'lose';
    }
  }
  return 'idle';
}
var AV_COLOURS = ['#FF4D5E', '#FFB020', '#2DD4BF', '#9B6BFF'];
function avColour(p) {
  if (p && p.colour && /^#/.test(String(p.colour))) return String(p.colour);
  if (p && p.colour && typeof SEAT_C !== 'undefined' && SEAT_C[p.colour]) return SEAT_C[p.colour];
  // seat order first, so two players in a room never share a colour; the ring on the player
  // pill uses the same index, and a hash only covers people who are not in this room
  var st = (typeof S !== 'undefined' && S.state) ? S.state : null;
  var list = st && st.players ? st.players : null;
  if (list && p && p.id) {
    for (var k = 0; k < list.length; k++) if (list[k].id === p.id) return AV_COLOURS[k % AV_COLOURS.length];
  }
  var key = String((p && (p.id || p.name)) || 'player');
  var h = 0;
  for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return AV_COLOURS[h % AV_COLOURS.length];
}
function avInitial(p) {
  var n = String((p && p.name) || '').trim();
  if (!n) return '?';
  var ch = Array.from(n)[0] || '?';
  return ch.toUpperCase();
}

function stylise(src, size) {
  size = size || 160;
  return new Promise(function (resolve) {
    var img = new Image();
    img.onload = function () {
      var c = document.createElement('canvas');
      c.width = size; c.height = size;
      var x = c.getContext('2d');
      var side = Math.min(img.width, img.height);
      // gentle, flattering: a touch of contrast, a touch of warmth, nothing that reads as a filter
      x.filter = 'contrast(1.05) saturate(1.04) brightness(1.04)';
      x.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      x.filter = 'none';
      x.globalCompositeOperation = 'overlay';
      x.fillStyle = 'rgba(255, 198, 152, 0.12)';
      x.fillRect(0, 0, size, size);
      x.globalCompositeOperation = 'destination-in';
      x.fillStyle = '#000';
      x.beginPath();
      x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      x.fill();
      x.globalCompositeOperation = 'source-over';
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = function () { resolve(null); };
    img.src = src;
  });
}

function showSelfie() {
  var box = $('selfiePreview');
  if (!box) return;
  box.style.borderRadius = '50%';
  box.innerHTML = S.photo
    ? '<img src="' + S.photo + '" alt="" style="width:100%;height:100%;object-fit:cover">'
    : defAvatar('#7c4dff');
  $('selfieClear').classList.toggle('hidden', !S.photo);
  $('selfieNote').textContent = S.photo ? 'Looking good. It shows on your tile, in the chat and in the results.' : 'It shows on your tile, in the chat and in the results. Skip it and you keep the default player.';
}
function post(url, body) {
  return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, body: j }; }); });
}

var lastSnap = 0;
function saveSnap() {
  if (!S.code) return;
  var snapCode = S.code;
  fetch('/api/full?code=' + encodeURIComponent(snapCode)).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j || !snapCode || S.code !== snapCode) return;
    try { localStorage.setItem('fingers-snap-' + snapCode, JSON.stringify(j)); } catch (e) {}
    harvestCards(j.custom);
  }).catch(function () {});
}

// a room that was closed while this phone was in a pocket must not leave anyone sitting in it
var ROOM_GONE_BUSY = false;
var ROOM_GONE_TRIES = 0;
// the room can go missing for a moment: a free server waking up, a phone that slept,
// a reconnect racing the cleanup. That is not a reason to throw someone out of a film.
function roomLostNote(on, text) {
  var el = $('roomLost');
  if (!el) return;
  el.classList.toggle('hidden', !on);
  if (text) $('roomLostTxt').textContent = text;
}
function roomGoneCheck() {
  if (!S.code || ROOM_GONE_BUSY) return;
  ROOM_GONE_BUSY = true;
  var code = S.code;
  fetch('/api/full?code=' + encodeURIComponent(code), { cache: 'no-store' }).then(function (r) {
    ROOM_GONE_BUSY = false;
    if (r.status !== 404 || S.code !== code) { ROOM_GONE_TRIES = 0; roomLostNote(false); return; }
    var snap = null;
    try { snap = JSON.parse(localStorage.getItem('fingers-snap-' + code) || 'null'); } catch (e) {}
    var retry = function () {
      ROOM_GONE_TRIES += 1;
      if (ROOM_GONE_TRIES > 5) { roomLostNote(true, ccT('This room is gone. Tap Home to start another.', 'الغرفة راحت. اضغط الرئيسية تا تبلّش غير وحدة.')); return; }
      roomLostNote(true, ccT('Reconnecting to the room…', 'عم نرجع نتصل بالغرفة…'));
      setTimeout(roomGoneCheck, 2500 * ROOM_GONE_TRIES);
    };
    if (!snap) { retry(); return; }
    post('/api/restore', { code: code, playerId: S.playerId, snapshot: snap }).then(function (res) {
      if (res && res.ok && S.code === code) { ROOM_GONE_TRIES = 0; roomLostNote(false); connect(); return; }
      retry();
    }).catch(retry);
  }).catch(function () { ROOM_GONE_BUSY = false; });
}
document.addEventListener('visibilitychange', function () {
  if (document.hidden) return;
  roomGoneCheck();
  // a phone that slept can miss frames: a chat line posted while the screen was off never
  // reached it, and only a reload brought the room back. If the stream has been quiet, take
  // the room from the top again on the same socket, so the missed line is there on its own.
  if (S.code && S.playerId && Date.now() - (S.lastFrame || 0) > 25000) connect();
});
function connect() {
  // a notice belongs to the screen that raised it: going into a room clears the stack
  try { if (window.NOTIFY && NOTIFY.clear) NOTIFY.clear(); } catch (e) {}
  if (S.es) S.es.close();
  var start = function () {
    var es = new EventSource('/api/events?code=' + encodeURIComponent(S.code) + '&playerId=' + encodeURIComponent(S.playerId));
    S.es = es;
    S.lastFrame = Date.now();
    es.onerror = function () { roomGoneCheck(); };
    es.onmessage = function (ev) {
      S.lastFrame = Date.now();
      try {
        var msg = JSON.parse(ev.data);
        if (msg.closed) {
          if (S.roomGame === 'watch') { wrToLobby(); return; }
          roomLostNote(true, ccT('The room was closed. Tap Home when you are ready.', 'الغرفة انسكرت. اضغط الرئيسية وقت ما بدك.')); return;
        }
        if (msg.kicked) { dropRoom(S.code); leaveToHome(); alert('The host removed you from this room.'); return; }
        if (msg.rtc) { handleRtc(msg.rtc); return; }
        render(msg);
      } catch (e) {}
    };
  };
  fetch('/api/full?code=' + encodeURIComponent(S.code)).then(function (r) {
    if (r.ok) { start(); return; }
    var snap = null;
    try { snap = JSON.parse(localStorage.getItem('fingers-snap-' + S.code) || 'null'); } catch (e) {}
    if (!snap) { start(); return; }
    post('/api/restore', { code: S.code, playerId: S.playerId, snapshot: snap }).then(function () { start(); });
  }).catch(function () { start(); });
}

var LAST_REACT_N = 0;

// our own reaction stickers: one drawing each, 24 grid, 2px stroke, a single accent fill, so they look the same on every phone
var STICKERS = {
  'clap': '<path d="M6.2 12.6l3-3a1.7 1.7 0 0 1 2.4 2.4l-2.5 2.5" fill="#ffd166" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/><path d="M11.6 11.4l2.6-2.6a1.7 1.7 0 0 1 2.4 2.4l-3.2 3.2a3.4 3.4 0 0 1-4.8 0" fill="#ffd166" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/><path d="M5.6 19.4h12.8" stroke="#f6f4ff" stroke-width="2" stroke-linecap="round"/>',
  'laugh': '<circle cx="12" cy="12" r="9" fill="#ffd166" stroke="#f6f4ff" stroke-width="2"/><circle cx="9" cy="10" r="1.4" fill="#2a1c02"/><circle cx="15" cy="10" r="1.4" fill="#2a1c02"/><path d="M8 13.8a4.4 4.4 0 0 0 8 0z" fill="#2a1c02" stroke="#2a1c02" stroke-width="1.2"/>',
  'fire': '<path d="M12 3.2c2.9 3.2 4.9 5.6 4.9 8.6a4.9 4.9 0 1 1-9.8 0c0-1.9.9-3.4 2.4-4.8.3 1.3.9 2.2 1.9 2.8.2-2.4.6-4.4 2.6-6.6z" fill="#ff8a5c" stroke="#f6f4ff" stroke-width="2" stroke-linejoin="round"/>',
  'crown': '<path d="M5.2 16.2 4 8.6l4.6 3.2L12 5.8l3.4 6 4.6-3.2-1.2 7.6z" fill="#ffd166" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/><path d="M4.6 19.2h14.8" stroke="#f6f4ff" stroke-width="2" stroke-linecap="round"/>',
  'cedar': '<path d="M12 3.6 7.8 10.4h8.4z" fill="#3f8a52" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 8.2 6.8 16.4h10.4z" fill="#3f8a52" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 16.4v4" stroke="#f6f4ff" stroke-width="2" stroke-linecap="round"/>',
  'tea': '<path d="M5.4 9.4h9.2v4.8a4.6 4.6 0 0 1-9.2 0z" fill="#9fd0ff" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/><path d="M14.6 10.8h1.8a2.2 2.2 0 0 1 0 4.4h-1.8" fill="none" stroke="#f6f4ff" stroke-width="1.9"/><path d="M4.4 20.4h12.4" stroke="#f6f4ff" stroke-width="2" stroke-linecap="round"/>',
  'table': '<rect x="3.4" y="7.2" width="17.2" height="4.8" rx="1.6" fill="#3f8a52" stroke="#f6f4ff" stroke-width="1.9"/><path d="M6.2 12v8M17.8 12v8M9.6 12v4.6M14.4 12v4.6" stroke="#f6f4ff" stroke-width="1.9" stroke-linecap="round"/>',
  'badge': '<path d="M12 3.4l6.6 2.7v5.2c0 4.1-2.7 7.1-6.6 8.8-3.9-1.7-6.6-4.7-6.6-8.8V6.1L12 3.4z" fill="#ffd166" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/><path d="M9 12.2l2.1 2.1 3.9-4" fill="none" stroke="#2a1c02" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  'booster': '<path d="M13.2 3 6.6 13.2h4.4L10 21l7-10.6h-4.2z" fill="#9fe0c0" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/>',
  'هههههه': '<circle cx="12" cy="12" r="9" fill="none" stroke="#f6f4ff" stroke-width="2"/><path d="M7.4 9.6c.9-1.2 2.1-1.2 3 0M13.6 9.6c.9-1.2 2.1-1.2 3 0" fill="none" stroke="#f6f4ff" stroke-width="2" stroke-linecap="round"/><path d="M7.8 13.4h8.4c-.3 2.6-2 4.2-4.2 4.2s-3.9-1.6-4.2-4.2z" fill="#ffd166" stroke="#f6f4ff" stroke-width="2" stroke-linejoin="round"/>',
  'ولو!': '<circle cx="12" cy="12" r="9" fill="none" stroke="#f6f4ff" stroke-width="2"/><circle cx="9" cy="10" r="1.6" fill="#b9a6ff"/><circle cx="15" cy="10" r="1.6" fill="#b9a6ff"/><ellipse cx="12" cy="15.6" rx="2.6" ry="3.1" fill="#b9a6ff" stroke="#f6f4ff" stroke-width="1.6"/>',
  'نار': '<path d="M12 3.2c2.9 3.2 4.9 5.6 4.9 8.6a4.9 4.9 0 1 1-9.8 0c0-1.9.9-3.4 2.4-4.8.3 1.3.9 2.2 1.9 2.8.2-2.4.6-4.4 2.6-6.6z" fill="#ff8a5c" stroke="#f6f4ff" stroke-width="2" stroke-linejoin="round"/><path d="M12 12.6c1.3 1.4 2 2.5 2 3.6a2 2 0 1 1-4 0c0-1.1.7-2.2 2-3.6z" fill="#ffe0c9"/>',
  'خلص': '<circle cx="12" cy="12" r="9" fill="none" stroke="#f6f4ff" stroke-width="2"/><path d="M7.6 12.4l3 3.1 5.8-6.2" fill="none" stroke="#7ef0b0" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  'برافو': '<path d="M3.4 13.6l3.6-2.6c.6-.4 1.4-.3 1.9.2l1.3 1.5-5 3.9c-.7.5-1.7.4-2.2-.3l-.4-.6c-.4-.7-.3-1.6.3-2.1z" fill="#ffd166" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/><path d="M20.6 13.6l-3.6-2.6c-.6-.4-1.4-.3-1.9.2l-1.3 1.5 5 3.9c.7.5 1.7.4 2.2-.3l.4-.6c.4-.7.3-1.6-.3-2.1z" fill="#ffd166" stroke="#f6f4ff" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 4.6v2.4M8.4 5.6l.9 2M15.6 5.6l-.9 2" stroke="#ffd166" stroke-width="1.8" stroke-linecap="round"/>',
  'غشّاش': '<circle cx="12" cy="12" r="9" fill="none" stroke="#f6f4ff" stroke-width="2"/><path d="M7 9.4l4 1.4M17 9.4l-4 1.4" stroke="#f6f4ff" stroke-width="2" stroke-linecap="round"/><path d="M8.4 15.6c2.4-1.6 4.8-1.6 7.2 0" fill="none" stroke="#fda4af" stroke-width="2.2" stroke-linecap="round"/>',
  'يا حرام': '<circle cx="12" cy="12" r="9" fill="none" stroke="#f6f4ff" stroke-width="2"/><path d="M7.6 9.4c1-1 2.1-1 3 0M13.4 9.4c1-1 2.1-1 3 0" fill="none" stroke="#f6f4ff" stroke-width="2" stroke-linecap="round"/><path d="M8.6 16.4c2.2-1.8 4.6-1.8 6.8 0" fill="none" stroke="#f6f4ff" stroke-width="2" stroke-linecap="round"/><path d="M15.4 11.6c.9 1.2.9 2.4 0 3.2-.9-.8-.9-2 0-3.2z" fill="#8ecbff"/>',
  'يلا': '<circle cx="12" cy="12" r="8.4" fill="none" stroke="#f6f4ff" stroke-width="2"/><path d="M12 7.6v4.8l3.2 2" fill="none" stroke="#ffd166" stroke-width="2.2" stroke-linecap="round"/><path d="M2.6 8.6l2.6.9M21.4 8.6l-2.6.9" stroke="#ffd166" stroke-width="2" stroke-linecap="round"/>'
};
function stickerSvg(key, size) {
  var art = STICKERS[key];
  if (!art) return '';
  return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true" style="display:block">' + art + '</svg>';
}
function fillReactBar() {
  var bar = document.getElementById('reactBar');
  if (!bar) return;
  Array.prototype.forEach.call(bar.querySelectorAll('.reactbtn'), function (b) {
    if (b.getAttribute('data-filled')) return;
    var k = b.getAttribute('data-react');
    b.innerHTML = stickerSvg(k, 26);
    b.setAttribute('data-filled', '1');
    b.style.cssText = 'flex:0 0 auto;width:38px;height:38px;padding:0;border-radius:12px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)';
  });
}
var LAST_REACT = {};
function floatSticker(key, left, top, size) {
  var art = stickerSvg(key, size || 40);
  if (!art) return;
  var d = document.createElement('div');
  d.className = 'react-float';
  d.innerHTML = art;
  d.style.left = left + 'px';
  d.style.top = top + 'px';
  d.style.display = 'flex';
  d.style.alignItems = 'center';
  d.style.justifyContent = 'center';
  d.style.filter = 'drop-shadow(0 6px 14px rgba(0,0,0,.5))';
  document.body.appendChild(d);
  setTimeout(function () { d.style.transform = 'translateY(-52px)'; d.style.opacity = '0'; }, 40);
  setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1700);
}
// the winner's own reaction flies over the board when a game ends
function winnerReact(winnerPid) {
  var r = winnerPid && LAST_REACT[winnerPid];
  if (!r || Date.now() - r.at > 45000) return;
  var box = document.querySelector('#ccStage') || document.querySelector('#ludoBoard') || document.querySelector('#bbBoard') || document.getElementById('players');
  var rect = box ? box.getBoundingClientRect() : { left: 60, top: 200, width: 240, height: 120 };
  floatSticker(r.key, rect.left + rect.width / 2 - 24, rect.top + rect.height * 0.28, 48);
  reactSound(r.key);
}
function showReact(r, local) {
  if (!r || !r.n || r.n === LAST_REACT_N) return;
  LAST_REACT_N = r.n;
  if (!local && r.pid === S.playerId) return;
  reactSound(r.react);
  var el = document.querySelector('#players .p[data-pid="' + r.pid + '"]') || document.getElementById('players');
  var rect = el ? el.getBoundingClientRect() : { left: 40, top: 120, width: 120, height: 40 };
  var d = document.createElement('div');
  d.className = 'react-float';
  var REACT_EN = { 'يلا': 'Hurry', 'ولو!': 'No way!', 'يا حرام': 'Poor you', 'هههههه': 'Hahaha', 'غشّاش': 'Sus', 'برافو': 'Bravo', 'نار': 'On fire', 'خلص': 'Done' };
  if (r.pid) LAST_REACT[r.pid] = { key: r.react, at: Date.now() };
  var art = stickerSvg(r.react, 44);
  if (art) { d.innerHTML = art; d.style.display = 'flex'; d.style.alignItems = 'center'; d.style.justifyContent = 'center'; d.style.filter = 'drop-shadow(0 6px 14px rgba(0,0,0,.5))'; }
  else d.textContent = (typeof LANG !== 'undefined' && LANG === 'ar') ? r.react : (REACT_EN[r.react] || r.react);
  d.style.left = (rect.left + rect.width / 2 - 30) + 'px';
  d.style.top = (rect.top + 8) + 'px';
  document.body.appendChild(d);
  setTimeout(function () { d.style.transform = 'translateY(-52px)'; d.style.opacity = '0'; }, 40);
  setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1600);
}
// the watch room reads: header, people, video, transport, then the chat as the body of the
// screen, with the queue and the add-video sheet behind one control so they never push it down

// ---- the activity panel: Playlist / Search / Settings, Discord's three tabs ----
var ACT_TAB = 'playlist';
var RULES_DISMISSED = false;
var WATCH_T0 = 0;
var ACT_BUILD = '';
function fmtDur(sec) {
  var t = Math.max(0, Math.round(Number(sec) || 0));
  var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = t % 60;
  return (h ? h + ':' + (m < 10 ? '0' : '') + m : m) + ':' + (x < 10 ? '0' : '') + x;
}
function actTab(name) {
  ACT_TAB = name;
  ['playlist', 'search', 'settings'].forEach(function (t) {
    var p = $('act' + t.charAt(0).toUpperCase() + t.slice(1));
    if (p) p.classList.toggle('hidden', t !== name);
    var b = document.querySelector('.act-tab[data-tab="' + t + '"]');
    if (b) b.classList.toggle('on', t === name);
  });
}
function actEnsure() {
  var sheet = $('watchSheet');
  if (!sheet) return null;
  var wrap = $('actWrap');
  if (wrap) return wrap;
  wrap = document.createElement('div');
  wrap.id = 'actWrap';
  wrap.innerHTML = '<div id="actTabs">' +
      '<button type="button" class="act-tab on" data-tab="playlist">Playlist</button>' +
      '<button type="button" class="act-tab" data-tab="search">Search</button>' +
      '<button type="button" class="act-tab" data-tab="settings">Settings</button></div>' +
    '<div id="actPlaylist" class="act-panel">' +
      '<div class="pl-head"><div><div class="pl-title">Shared Playlist</div><div class="pl-sub" id="plCount">Video 0/0</div></div>' +
      '<button type="button" id="plLock" class="pl-lock" aria-label="Who can edit the playlist and video state"></button></div>' +
      '<div id="plRows"></div></div>' +
    '<div id="actSearch" class="act-panel hidden"></div>' +
    '<div id="actSettings" class="act-panel hidden"></div>';
  sheet.appendChild(wrap);
  Array.prototype.forEach.call(wrap.querySelectorAll('.act-tab'), function (b) {
    b.onclick = function () { actTab(b.getAttribute('data-tab')); };
  });
  if ($('watchAddCard')) $('actSearch').appendChild($('watchAddCard'));
  if ($('watchLocalCard')) $('actSearch').appendChild($('watchLocalCard'));
  if ($('watchQueueCard')) $('watchQueueCard').classList.add('hidden');
  $('actSettings').innerHTML =
    '<div class="set-card" id="setShareRow"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10.5" width="16" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 7.4-2"/></svg><span>Allow everyone to edit the playlist and video state</span><span class="sw" id="setShareSw"><i></i></span></div>' +
    '<div class="set-banner hidden" id="setBanner"><span>You are sharing</span><span class="chev">\u203a</span></div>' +
    '<div class="set-label">Select new host:</div><div class="set-row set-host" id="setHostRow"></div>' +
    '<div class="set-row" id="setTime"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg><span>Playback Time Remaining</span><span class="val">3 hours</span></div>' +
    '<button type="button" class="set-row" id="setInvite"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.5" cy="8.5" r="3.5"/><path d="M3.5 20a6 6 0 0 1 12 0"/><path d="M17 8v6"/><path d="M14 11h6"/></svg><span>Invite Friends</span><span class="chev">\u203a</span></button>' +
    '<button type="button" class="set-row" id="setClear"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 12.5h9L17.5 7"/></svg><span>Clear Search History</span></button>' +
    '<button type="button" class="set-row" id="setHelp"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.4a2.4 2.4 0 0 1 4.7.6c0 1.6-2.4 1.9-2.4 3.3"/><circle cx="12" cy="16.6" r=".8" fill="currentColor" stroke="none"/></svg><span>Visit Help Center</span><span class="chev">\u203a</span></button>' +
    '<div class="set-row" id="setBuild"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v12H4z"/><path d="M8 4v3"/><path d="M16 4v3"/></svg><span>Build Version</span><span class="val" id="setBuildVal">-</span></div>' +
    '<div class="set-legal"><a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube Terms of Service</a><a href="https://policies.google.com/privacy" target="_blank" rel="noopener">YouTube Privacy Policy</a><span>Open Font License</span></div>';
  if ($('setShareRow')) $('setShareRow').onclick = function () { var b = $('watchModeBtn'); if (b) b.click(); };
  if ($('setInvite')) $('setInvite').onclick = function () { copyInvite(); };
  if ($('setClear')) $('setClear').onclick = function () { var r = $('watchResults'); if (r) r.innerHTML = ''; var q = $('watchSearch'); if (q) q.value = ''; callNote('Search history cleared.'); };
  if ($('setHelp')) $('setHelp').onclick = function () { window.open('https://support.google.com/youtube/answer/7166273', '_blank', 'noopener'); };
  if ($('plLock')) $('plLock').onclick = function () { var b = $('watchModeBtn'); if (b) b.click(); };
  if (!ACT_BUILD) {
    try {
      fetch('/api/version').then(function (r) { return r.json(); }).then(function (j) {
        ACT_BUILD = (j && j.build) || '';
        if ($('setBuildVal')) $('setBuildVal').textContent = ACT_BUILD || '-';
      }).catch(function () {});
    } catch (e) {}
  }
  return wrap;
}
function actSync(st) {
  var w = (st && st.watch) || {};
  var everyone = String(w.mode || 'host') === 'everyone';
  var hostId = st && st.host;
  var players = (st && st.players) || [];
  var host = players.filter(function (p) { return p.id === hostId; })[0] || players[0] || null;
  var iAmHost = !!(host && host.id === S.playerId);
  if ($('setShareSw')) $('setShareSw').classList.toggle('on', everyone);
  if ($('setBanner')) $('setBanner').classList.toggle('hidden', !everyone);
  if ($('plLock')) {
    $('plLock').classList.toggle('open', everyone);
    $('plLock').innerHTML = everyone
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.6-1.6"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
  }
  if ($('setHostRow')) {
    var row = $('setHostRow');
    row.innerHTML = '';
    var av = document.createElement('div');
    av.className = 'set-av';
    av.innerHTML = avatarImg(host || { name: 'You' });
    var nm = document.createElement('span');
    nm.textContent = host ? (host.id === S.playerId ? 'You' : host.name) : 'You';
    row.appendChild(av); row.appendChild(nm);
    if (host && host.id === S.playerId) {
      var pill = document.createElement('span');
      pill.className = 'host-pill';
      pill.textContent = 'HOST';
      row.appendChild(pill);
      // the host can hand the room to anyone else, which Discord's Select new host does
      var others = players.filter(function (p) { return p.id !== S.playerId; });
      if (others.length) {
        var pick = document.createElement('button');
        pick.type = 'button';
        pick.className = 'host-pick';
        pick.textContent = 'Select new host';
        pick.onclick = function () {
          var next = others[0];
          post('/api/watch/host', { code: S.code, playerId: S.playerId, to: next.id }).then(function (r) {
            if (!r.ok) callNote(r.body.error || 'Could not hand over hosting.');
          });
        };
        row.appendChild(pick);
      }
    } else if (host) {
      var pill2 = document.createElement('span');
      pill2.className = 'host-pill';
      pill2.textContent = 'HOST';
      row.appendChild(pill2);
    }
  }
  // the playlist, Discord's rows
  var box = $('plRows');
  if (box) {
    var items = [];
    if (w.video) items.push({ video: w.video, title: w.title || 'Now playing', by: w.by || '', channel: w.channel || '', dur: w.dur || 0, current: true });
    (w.queue || []).forEach(function (q) { items.push({ video: q.video, id: q.id, title: q.title || q.video, by: q.by || '', channel: q.channel || '', dur: q.dur || 0, current: false }); });
    var sig = items.map(function (i) { return (i.id || 'cur') + (i.title || '') + (i.channel || '') + (i.dur || ''); }).join('|') + ':' + (w.playing ? 'p' : 'x') + ':' + items.length;
    if (box.getAttribute('data-sig') !== sig) {
      box.setAttribute('data-sig', sig);
      box.innerHTML = '';
      if (!items.length) {
        var e = document.createElement('div');
        e.className = 'pl-empty';
        e.textContent = 'Nothing in the playlist yet. Add a video from Search.';
        box.appendChild(e);
      }
      items.forEach(function (it, i) {
        var row = document.createElement('div');
        row.className = 'pl-row';
        var th = document.createElement('div');
        th.className = 'pl-thumb';
        th.innerHTML = '<img alt="" loading="lazy" src="https://i.ytimg.com/vi/' + String(it.video || '') + '/mqdefault.jpg">' +
          (it.current ? '<span class="pl-state">' + (w.playing ? 'Playing' : 'Paused') + '</span>' : '');
        var body = document.createElement('div');
        body.className = 'pl-body';
        var t = document.createElement('div');
        t.className = 'pl-name';
        t.textContent = it.title;
        var sub = document.createElement('div');
        sub.className = 'pl-sub2';
        var adder = players.filter(function (p) { return p.name === it.by || p.id === it.by; })[0];
        var byName = adder ? (adder.name || '') : (it.by || '');
        var meta = [];
        if (it.channel) meta.push(it.channel);
        if (it.dur) meta.push(fmtDur(it.dur));
        sub.innerHTML = (meta.length ? '<span class="pl-meta">' + meta.join(' · ') + '</span>' : '') +
          '<span class="pl-av"></span><span>' + (byName ? 'Added by ' + byName : 'YouTube') + '</span>';
        var av2 = sub.querySelector('.pl-av');
        if (av2) av2.innerHTML = avatarImg(adder || { name: it.by || '?' });
        body.appendChild(t); body.appendChild(sub);
        var kebab = document.createElement('button');
        kebab.type = 'button';
        kebab.className = 'pl-kebab';
        kebab.setAttribute('aria-label', 'More');
        kebab.textContent = '\u22ee';
        kebab.onclick = function (ev) {
          ev.stopPropagation();
          var menu = row.querySelector('.pl-menu');
          if (menu) { menu.remove(); return; }
          var m = document.createElement('div');
          m.className = 'pl-menu';
          var del = document.createElement('button');
          del.type = 'button'; del.textContent = 'Delete';
          del.onclick = function (ev2) {
            ev2.stopPropagation();
            if (it.current) post('/api/watch/queue', { code: S.code, playerId: S.playerId, action: 'next' });
            else post('/api/watch/queue', { code: S.code, playerId: S.playerId, action: 'remove', id: it.id });
          };
          var nx = document.createElement('button');
          nx.type = 'button'; nx.textContent = 'Play next';
          if (it.current) nx.disabled = true;
          nx.onclick = function (ev2) {
            ev2.stopPropagation();
            var idx = (w.queue || []).map(function (q) { return q.id; }).indexOf(it.id);
            if (idx > -1) post('/api/watch/queue', { code: S.code, playerId: S.playerId, action: 'play', index: idx });
          };
          m.appendChild(del); m.appendChild(nx);
          row.appendChild(m);
        };
        row.appendChild(th); row.appendChild(body); row.appendChild(kebab);
        box.appendChild(row);
      });
    }
  }
  if (!WATCH_T0) WATCH_T0 = Date.now();
  if ($('setTime')) {
    var left = w.capAt ? Math.max(0, Math.round((w.capAt - Date.now()) / 60000)) : Math.max(0, 180 - Math.floor((Date.now() - WATCH_T0) / 60000));
    var val = $('setTime').querySelector('.val');
    if (val) val.textContent = left >= 60 ? (Math.floor(left / 60) + ' hour' + (Math.floor(left / 60) === 1 ? '' : 's') + (left % 60 ? ' ' + (left % 60) + ' min' : '')) : (left + ' min');
  }
  if ($('plCount')) {
    var n = (w.video ? 1 : 0) + ((w.queue || []).length);
    var cur = w.video ? 1 : 0;
    $('plCount').textContent = 'Video ' + (cur || 0) + '/' + n;
  }
}


// ---- the rules gate ----
function rulesSync(st) {
  var gate = $('rulesGate');
  if (!gate) return;
  var need = !!(st && st.rules && st.rules.length && st.rulesAgreed === false);
  var wasGated = document.body.classList.contains('rulespending');
  document.body.classList.toggle('rulespending', need);
  if (!need) {
    gate.classList.add('hidden');
    // the gate disabled the composer: once the rules are agreed the composer comes back, even
    // when the agreement was made on another screen or another tab and only the state told us
    if (wasGated) {
      if ($('chatInput')) { $('chatInput').disabled = false; $('chatInput').placeholder = 'Message this room'; }
      if ($('chatSend')) { $('chatSend').textContent = 'Send'; $('chatSend').classList.remove('complete'); }
    }
    return;
  }
  if (!RULES_DISMISSED) gate.classList.remove('hidden');
  var list = $('rulesList');
  var sig = st.rules.join('|');
  if (list && list.getAttribute('data-sig') !== sig) {
    list.setAttribute('data-sig', sig);
    list.innerHTML = '';
    st.rules.forEach(function (t, i) {
      var row = document.createElement('div');
      row.className = 'rg-row';
      var n = document.createElement('div');
      n.className = 'rg-n';
      n.textContent = (i + 1) + '.';
      var b = document.createElement('div');
      b.textContent = t;
      row.appendChild(n); row.appendChild(b);
      list.appendChild(row);
    });
    rulesReset();
  }
  if ($('chatInput')) {
    $('chatInput').placeholder = "You must complete a few more steps before you can talk.";
    $('chatInput').disabled = true;
  }
  if ($('chatSend')) {
    $('chatSend').textContent = 'Complete';
    $('chatSend').classList.add('complete');
  }
}
var RULES_ARM = null;
function rulesAtEnd() {
  var l = $('rulesList');
  if (!l) return false;
  return l.scrollHeight - l.scrollTop - l.clientHeight <= 6;
}
function rulesReset() {
  if (RULES_ARM) { clearTimeout(RULES_ARM); RULES_ARM = null; }
  var b = $('rulesAgree');
  if (b) b.disabled = true;
}
// the button only unlocks after a real gesture at the end of the list plus a short dwell,
// so a wide screen where every rule already fits still asks for a read
function rulesArm() {
  var b = $('rulesAgree');
  if (!b || !b.disabled || RULES_ARM) return;
  if (!rulesAtEnd()) return;
  RULES_ARM = setTimeout(function () {
    RULES_ARM = null;
    var x = $('rulesAgree');
    if (x) x.disabled = false;
  }, 500);
}
function rulesScrollCheck() {
  if (!rulesAtEnd()) rulesReset();
}
function rulesOpen() {
  var gate = $('rulesGate');
  if (!gate) return;
  gate.classList.remove('hidden');
  rulesReset();
}
function rulesAgree() {
  post('/api/rules/agree', { code: S.code, playerId: S.playerId }).then(function (r) {
    if (!r.ok) return;
    var gate = $('rulesGate');
    if (gate) gate.classList.add('hidden');
    document.body.classList.remove('rulespending');
    if ($('chatInput')) { $('chatInput').disabled = false; $('chatInput').placeholder = 'Message this room'; }
    if ($('chatSend')) { $('chatSend').textContent = 'Send'; $('chatSend').classList.remove('complete'); }
  });
}

function watchRoomOrder(st) {
  var rv = $('roomView');
  var wv = $('watchView');
  var cc = $('chatCard');
  if (!rv || !wv || !cc) return;
  if (st && st.game === 'watch') {
    if (!cc.__chatHome) cc.__chatHome = { p: cc.parentNode, n: cc.nextSibling };
    // the chat is a column of the screen itself, not a card inside the video stack
    if (cc.parentNode !== rv) rv.appendChild(cc);
    var sheet = $('watchSheet');
    if (!sheet) { sheet = document.createElement('div'); sheet.id = 'watchSheet'; rv.appendChild(sheet); }
    if (sheet.parentNode !== rv) rv.appendChild(sheet);
    var sTools = $('watchSheetTools');
    if (!sTools) { sTools = document.createElement('div'); sTools.id = 'watchSheetTools'; sheet.insertBefore(sTools, sheet.firstChild); }
    // once the activity panel exists the cards belong inside its tabs, not loose in the sheet
    if (!document.getElementById('actWrap')) {
      ['watchQueueCard', 'watchAddCard', 'watchLocalCard'].forEach(function (id) {
        var el = $(id);
        if (el && el.parentNode !== sheet) sheet.appendChild(el);
      });
    }
    var cb = $('callBar');
    if (cb && cb.parentNode !== sheet) sheet.appendChild(cb);
    if (!document.getElementById('callRows') && cb) {
      var rows = document.createElement('div');
      rows.id = 'callRows';
      rows.innerHTML = 
        '<button class="cr" id="crDeafen" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v5H5.5A1.5 1.5 0 0 1 4 17.5z"/><path d="M20 14h-3v5h1.5a1.5 1.5 0 0 0 1.5-1.5z"/><path d="M3 3l18 18"/></svg><span>Deafen</span></button>' +
        '<button class="cr" id="crInvite" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.5" cy="8.5" r="3.5"/><path d="M3.5 20a6 6 0 0 1 12 0"/><path d="M17 8v6"/><path d="M14 11h6"/></svg><span>Invite</span><span class="cr-arrow">\u203a</span></button>';
      if (cb.nextSibling) sheet.insertBefore(rows, cb.nextSibling); else sheet.appendChild(rows);
      if ($('crDeafen')) $('crDeafen').onclick = function () { toggleDeafen(); };
      if ($('crInvite')) $('crInvite').onclick = function () { copyInvite(); };
    }
    ['watchBig', 'watchFull', 'watchCams', 'watchModeBtn', 'watchSound', 'watchRejoin'].forEach(function (id) {
      var el = $(id);
      if (el && el.parentNode !== sTools) sTools.appendChild(el);
    });
    if ($('watchQueueBtn')) $('watchQueueBtn').classList.add('hidden');
    actEnsure();
    actSync(st);
    rulesSync(st);
    document.body.classList.toggle('incall', !!(typeof CALL !== 'undefined' && CALL.on));
    if ($('wrTitle')) $('wrTitle').textContent = '# ' + (st.name || 'Watch Together');
    var on = (st.players || []).length;
    if ($('wrOnline')) $('wrOnline').textContent = on + ccT(' Online', ' أونلاين');
    if ($('wrCode')) $('wrCode').textContent = st.code || S.code || '';
    if ($('wrLockBtn')) {
      // the host is the one who switches it, the same rule the games room follows
      var wrHost = !!(st.host && st.host === S.playerId);
      $('wrLockBtn').classList.toggle('hidden', !wrHost);
      $('wrLockBtn').textContent = st.locked ? 'Unlock room' : 'Lock room';
      if ($('wrCloseBtn')) $('wrCloseBtn').classList.toggle('hidden', !wrHost);
    }
    // Discord's person tile: flat generated colour, the person's avatar centred, a name pill under it
    (st.players || []).forEach(function (p) {
      var t = document.getElementById('tile-' + p.id);
      if (!t) return;
      t.style.setProperty('--wr-bg', wrPick(WR_TILE, p.id));
      var av = t.querySelector('.wr-tile-av');
      if (!av) {
        av = document.createElement('div');
        av.className = 'wr-tile-av';
        av.innerHTML = avatarImg(p);
        t.appendChild(av);
      }
      var v = t.querySelector('video');
      var camOn = !!(v && getComputedStyle(v).visibility !== 'hidden' && v.style.display !== 'none');
      av.style.display = camOn ? 'none' : 'flex';
      t.classList.toggle('wr-cam', camOn);
      var ci = t.querySelector('.wr-tile-cam');
      if (!ci) {
        ci = document.createElement('div');
        ci.className = 'wr-tile-cam';
        ci.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 8.5h9.5A1.5 1.5 0 0 1 15 10v4a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 14v-4A1.5 1.5 0 0 1 4 8.5z"/><path d="M15 11.2 20 8.6v6.8l-5-2.6"/><path d="M3 3l18 18"/></svg>';
        t.appendChild(ci);
      }
      ci.style.display = camOn ? 'none' : 'flex';
      if (!t.querySelector('.wr-tile-exp')) {
        var ex = document.createElement('div');
        ex.className = 'wr-tile-exp';
        ex.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 4H4v5"/><path d="M15 20h5v-5"/><path d="M4 4l6 6"/><path d="M20 20l-6-6"/></svg>';
        ex.onclick = function (ev) { ev.stopPropagation(); var w2 = document.getElementById('tile-' + p.id); if (w2) w2.click(); };
        t.appendChild(ex);
      }
      var nm = t.querySelector('.wr-tile-name');
      if (!nm) { nm = document.createElement('span'); nm.className = 'wr-tile-name'; t.appendChild(nm); }
      nm.textContent = p.name || 'Player';
    });
  } else {
    if (cc.__chatHome && cc.parentNode !== cc.__chatHome.p) cc.__chatHome.p.insertBefore(cc, cc.__chatHome.n || null);
    document.body.classList.remove('watchsheet');
    ['watchQueueCard', 'watchAddCard', 'watchLocalCard'].forEach(function (id) {
      var el = $(id);
      if (el && el.parentNode && el.parentNode.id === 'watchSheet') wv.appendChild(el);
    });
    var cb2 = $('callBar');
    if (cb2 && cb2.parentNode && cb2.parentNode.id === 'watchSheet') rv.appendChild(cb2);
    ['watchBig', 'watchFull', 'watchCams', 'watchModeBtn', 'watchSound', 'watchRejoin'].forEach(function (id) {
      var el = $(id);
      if (el && el.parentNode && el.parentNode.id === 'watchSheetTools') $('watchTools').appendChild(el);
    });
  }
}
function render(st) {
  // the hash decides which page this is. A watch route can only ever mount the watch view,
  // whatever is in storage, in memory, or arriving on the socket.
  if ((location.hash || '').indexOf('#watch') === 0 && st && st.game && st.game !== 'watch') {
    try { if (S.es) S.es.close(); } catch (e) {}
    S.code = ''; S.playerId = ''; S.roomGame = '';
    try { localStorage.removeItem('fingers'); } catch (e) {}
    var rvw = $('roomView'); if (rvw) rvw.classList.add('hidden');
    var jvw = $('joinView'); if (jvw) jvw.classList.add('hidden');
    var lbw = $('watchLobby'); if (lbw) lbw.classList.remove('hidden');
    document.body.classList.remove('watchroom');
    document.body.classList.add('watchlobby');
    try { history.replaceState(null, '', '/#watch'); } catch (e) {}
    return;
  }
  if (!st.game && S.roomGame) st.game = S.roomGame;
  S.state = st;
  try { nameBotSeats(st); } catch (e) {}
  try { if (window.WHORENDER) window.WHORENDER(); } catch (e) {}
  try { customReviewSync(st); } catch (e) {}
  try { if (window.SP) { window.SP.step(94); window.SP.leave(); } } catch (e) {}
  // the turn clock is the server's: keep the offset from this phone's clock so a phone that is
  // a few seconds fast or slow still shows the real time left
  if (st && typeof st.now === 'number' && st.now > 0) S.skew = st.now - Date.now();
  try { if (typeof CALL !== 'undefined' && CALL.on) syncCallState(st); } catch (e) {}
  if (Date.now() - lastSnap > 4000) { lastSnap = Date.now(); saveSnap(); }
  $('joinView').classList.add('hidden');
  if ($('homeBar')) $('homeBar').classList.add('hidden');
  if ($('sndBtn')) $('sndBtn').classList.toggle('hidden', st.game === 'escape');
  $('roomView').classList.remove('hidden');
  document.title = gameLabel(st.game) + ' · Qasr El Laab';
  $('roomCode').textContent = String(st.code);
  $('roomCode').title = st.code;
  var todNow = st.game === 'tod';
  var escNow = st.game === 'escape';
  var xoNow = st.game === 'xo';
  var ihjNow = st.game === 'ihj';
  var hangNow = st.game === 'hang';
  var oddNow = st.game === 'odd';
  var ccNow = st.game === 'cc';
  var ludoNow = st.game === 'ludo';
  var slNow = st.game === 'sl';
  var c4Now = st.game === 'c4';
  var propNow = st.game === 'prop';
  var bbNow = st.game === 'bb';
  // once someone is in Watch together they stay in Watch together: a state that arrives
  // with another game underneath must not swap the screen out from under the film
  if (st.game === 'watch') S.watchSticky = true;
  document.body.classList.toggle('watchroom', st.game === 'watch');
  // desktop lays out the question games in two columns; the class says which game this is
  var rvg = $('roomView');
  if (rvg) { rvg.classList.toggle('g-nhie', st.game === 'nhie'); rvg.classList.toggle('g-tod', st.game === 'tod'); }
  if (typeof roomChatPaint === 'function') roomChatPaint();
  if (typeof callPaint === 'function') callPaint();
  if (typeof sndApply === 'function') sndApply();
  if (typeof chatExtrasPaint === 'function') chatExtrasPaint();
  // inside a room the watch lobby is gone: it is the room, not the door
  if (S.code) {
    var lbx = $('watchLobby');
    if (lbx) lbx.classList.add('hidden');
    document.body.classList.remove('watchlobby');
  }
  watchRoomOrder(st);
  if (st.game === 'watch') {
    var rv0 = $('resultView');
    if (rv0) rv0.classList.add('hidden');
    var gp0 = $('gamePick');
    if (gp0) gp0.classList.add('hidden');
  }
  var watchNow = st.game === 'watch' || (S.watchSticky && !!S.code);
  var boardGame = xoNow || hangNow || oddNow || ccNow || ludoNow || slNow || c4Now || propNow || bbNow || watchNow;
  $('eyebrow').textContent = todNow ? (st.current ? (st.current.kind === 'dare' ? 'Dare' : 'Truth') : '') : ihjNow ? ccT('Insan Hayawan Jamad', 'إنسان حيوان جماد') : 'Never have I ever';
  $('count').style.visibility = todNow ? 'hidden' : 'visible';
  $('tier').textContent = todNow
    ? (st.current ? (st.current.kind === 'dare' ? 'DARE' : 'TRUTH') : 'TRUTH OR DARE')
    : (st.by ? ('ADDED BY ' + String(st.by).toUpperCase()) : (st.tier || '').toUpperCase());
  renderMix(st.decks || []);
  var catDeck = (st.decks || []).filter(function (d) { return String(d).indexOf('cat:') === 0; })[0];
  if ($('mixLabel')) $('mixLabel').textContent = catDeck ? (deckName(String(catDeck).slice(4)) + ' deck') : 'Mix';
  if (st.done) {
    var fkey = 'final:' + (st.answeredCards || 0) + ':' + (st.skippedCards || 0);
    if (S.ackKey !== fkey) { buildFinal(st); S.ackKey = fkey; }
    if (!S.resClosed) $('resultView').classList.remove('hidden');
  } else if (st.deckChanged && st.prevTier) {
    var dkey = 'deck:' + st.prevTier + ':' + st.index;
    if (S.ackKey !== dkey) { buildDeckResult(st, st.prevTier); S.ackKey = dkey; }
    if (!S.resClosed) $('resultView').classList.remove('hidden');
  } else {
    $('resultView').classList.add('hidden');
    S.resClosed = false;
  }
  // a watch room has no "waiting to start": the stage is there from the first second
  var started = (st.game === 'watch') ? true : (st.started !== false);
  var nh0 = st.nhie || {};
  $('waitCard').classList.toggle('hidden', started);
  $('qcard').classList.toggle('hidden', !started || escNow || boardGame || ihjNow);
  var needGuess = started && st.game !== 'tod' && !escNow && !boardGame && !ihjNow && (nh0.guess === null || nh0.guess === undefined) && !(st.nhie || {}).all;
  // the answer buttons are never held back behind the guess: a card asks for an answer, and the
  // guess sits under them as the optional extra it is
  $('voteRow').classList.toggle('hidden', !started || st.game === 'tod' || escNow || boardGame || ihjNow);
  var nh = st.nhie || {};
  var showGuess = started && st.game !== 'tod' && !escNow && !boardGame && !ihjNow && !nh.all;
  $('guessRow').classList.toggle('hidden', !showGuess);
  if (showGuess) {
    var gn = (st.players || []).filter(function (p) { return p.connected; }).length;
    var gb = $('guessBtns');
    if (gb.getAttribute('data-n') !== String(gn) || gb.getAttribute('data-sel') !== String(nh.guess)) {
      gb.setAttribute('data-n', String(gn));
      gb.setAttribute('data-sel', String(nh.guess));
      gb.innerHTML = '';
      for (var gi = 0; gi <= gn; gi++) {
        (function (k) {
          var b = document.createElement('button');
          b.type = 'button';
          b.textContent = String(k);
          b.className = 'btn ' + (nh.guess === k ? 'primary' : 'ghost');
          b.style.cssText = 'padding:9px 0;font-size:14px;font-weight:800;' + (nh.guess === k ? '' : 'background:rgba(255,255,255,.06)');
          b.onclick = function () { post('/api/guess', { code: S.code, playerId: S.playerId, n: k }); };
          gb.appendChild(b);
        })(gi);
      }
    }
    $('guessNote').textContent = (nh.guess === null || nh.guess === undefined)
      ? 'Pick a number before you answer. Exact guess is a point.'
      : ('You said ' + nh.guess + '. ' + nh.guessed + ' of ' + nh.onCount + ' guessed.');
  }
  var dr = st.dare;
  var iDared = !!(st.current && st.current.byId && st.current.byId === S.playerId);
  var showDare = started && st.game === 'tod' && !!dr && !dr.verdict;
  var dareBtns = document.querySelector('#dareRow > div:nth-child(3)');
  if (dareBtns) dareBtns.style.display = iDared ? 'none' : 'flex';
  $('dareRow').classList.toggle('hidden', !showDare);
  if (showDare) {
    var leftMs = Math.max(0, (dr.endsAt || 0) - Date.now());
    $('dareHead').textContent = leftMs > 0 ? ('Ring: ' + Math.ceil(leftMs / 1000) + 's') : 'Time is up. Vote.';
    $('dareBar').style.width = Math.max(0, Math.min(100, (leftMs / 30000) * 100)) + '%';
    $('dareNote').textContent = iDared ? ('Your dare. ' + dr.votesIn + ' of ' + dr.needed + ' have voted.') : (dr.myVote ? ('You voted ' + (dr.myVote === 'done' ? 'done' : 'chickened') + '. ' + dr.votesIn + ' of ' + dr.needed + ' voted.') : ('Done ' + dr.done + ' · chickened ' + dr.chickened + '. A tie counts as done.'));
  }
  $('nextRow').classList.toggle('hidden', !started || escNow || boardGame || ihjNow);
  $('escView').classList.toggle('hidden', !(started && escNow));
  $('xoView').classList.toggle('hidden', !(started && xoNow));
  $('ihjView').classList.toggle('hidden', !(started && ihjNow));
  if (started && ihjNow && st.ihj) renderIhj(st);
  $('hangView').classList.toggle('hidden', !(started && hangNow));
  $('oddView').classList.toggle('hidden', !(started && oddNow));
  var ccLive = !!(started && ccNow);
  $('ccView').classList.toggle('hidden', !ccLive);
  document.body.classList.toggle('cc-lock', ccLive);
  ccHeaderCompact(ccLive);
  ccCallAbove(!!started);
  if (!ccLive) { var dr = $('ccDrawer'); if (dr && !dr.classList.contains('hidden')) ccDrawerOpen(false); }
  $('ludoView').classList.toggle('hidden', !(started && ludoNow));
  $('slView').classList.toggle('hidden', !(started && slNow));
  $('c4View').classList.toggle('hidden', !(started && c4Now));
  $('bbView').classList.toggle('hidden', !(started && bbNow));
  $('watchView').classList.toggle('hidden', !(started && watchNow));
  $('roomView').classList.toggle('watchmode', !!(started && watchNow));
  if ($('resetBtn')) $('resetBtn').classList.toggle('hidden', !(started && watchNow));
  $('propView').classList.toggle('hidden', !(started && propNow));
  var pubRoom = !!st.public;
  $('cqCard').classList.toggle('hidden', escNow || boardGame || ihjNow);
  var cqIn = $('cqInput'), cqBt = $('cqBtn'), cqN = $('cqNote');
  if (cqIn) cqIn.disabled = false;
  if (cqBt) cqBt.disabled = false;
  if (cqN) cqN.textContent = ccT("Your card comes up on the next draw. Your name stays on it.", "\u0643\u0631\u062a\u0643 \u0628\u062a\u062c\u064a \u0639\u0644\u0649 \u0627\u0644\u0633\u062d\u0628\u0629 \u0627\u0644\u062c\u0627\u064a\u0629. \u0627\u0633\u0645\u0643 \u0628\u064a\u0636\u0644 \u0639\u0644\u064a\u0647\u0627.");
  $('roomFoot').classList.toggle('hidden', escNow || boardGame);
  $('roomFoot').textContent = (escNow || ihjNow) ? '' : 'Every answer shows on every phone. The card moves on when everyone has answered.';
  $('closeBtn').classList.remove('hidden');
  var iAmHost = !!(st.host && st.host === S.playerId);
  $('lockBtn').classList.remove('hidden');
  $('chgBtn').classList.remove('hidden');
  if ($('watchBtn')) $('watchBtn').classList.remove('hidden');
  $('lockBtn').textContent = st.locked ? 'Unlock room' : 'Lock room';
  $('closeBtn').textContent = 'Close room for everyone';
  $('roomLocked').classList.toggle('hidden', !st.locked);
  var isTod = st.game === 'tod';
  var gameName = gameLabel(st.game);
  var catName = st.categoryLabel || 'Popular';
  if (typeof LANG !== 'undefined' && LANG === 'ar') { gameName = langLookup(gameName) || gameName; catName = langLookup(catName) || catName; }
  var gameLine = gameName;
  $('roomGame').textContent = gameLine;
  fitRoomGame();
  $('roomMature').classList.toggle('hidden', !st.mature);
  if (st.public && !ageOk() && !S.ageAsked) { S.ageAsked = true; CALL_AGE = false; ageGate(null); }
  $('roomDeckRow').classList.toggle('hidden', !((st.game === 'tod' || st.game === 'nhie') && st.host === S.playerId));
  if ((st.game === 'tod' || st.game === 'nhie') && st.host === S.playerId) {
    $('roomStd').setAttribute('aria-pressed', st.mature ? 'false' : 'true');
    $('room18').setAttribute('aria-pressed', st.mature ? 'true' : 'false');
  }
  $('mixWrap').classList.toggle('hidden', isTod || escNow || boardGame || ihjNow);
  var nhieCat = st.game === 'nhie';
  $('roomCatRow').classList.toggle('hidden', !nhieCat);
  if (nhieCat) {
    var catNow = st.category || 'popular';
    [].forEach.call(document.querySelectorAll('#roomCatRow .rcat'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-rcat') === catNow ? 'true' : 'false');
    });
    if ($('roomCatNote')) $('roomCatNote').textContent = (CATS[catNow] || CATS.popular).note;
    try {
      var rl = myRooms(), r0 = rl.filter(function (r) { return r.code === S.code; })[0];
      if (r0 && (r0.category || '') !== (st.categoryLabel || '')) { r0.category = st.categoryLabel || ''; saveMyRooms(rl); }
    } catch (e) {}
  }
  $('cqTitle').textContent = isTod ? 'Add your own card' : 'Add your own question';
  var cqPh = isTod ? (CQ_KIND === 'dare' ? 'Dare: …' : 'Truth: …') : 'Never have I ever…';
  if (typeof LANG !== 'undefined' && LANG === 'ar') cqPh = langLookup(cqPh) || cqPh;
  $('cqInput').placeholder = cqPh;
  $('cqKind').classList.toggle('hidden', !isTod);
  $('cqNote').textContent = isTod
    ? 'It is the next card drawn from that pile. Your name stays on it.'
    : 'Your card comes up on the next draw. Your name stays on it.';
  $('pickRow').classList.toggle('hidden', !(isTod && started));
  $('pickNote').classList.toggle('hidden', !(isTod && started));
  if (isTod && started) {
    var myTurn = st.turn === S.playerId;
    var open = !!st.current;
    $('truthBtn').disabled = !myTurn || open;
    $('dareBtn').disabled = !myTurn || open;
    var turnName = (st.players.filter(function (p) { return p.id === st.turn; })[0] || {}).name || 'someone';
    $('pickNote').textContent = open
      ? (st.current.by || 'Someone') + ' picked ' + (st.current.kind === 'dare' ? 'a dare' : 'a truth') + '.'
      : '';
    $('pickNote').classList.toggle('hidden', !open);
  }
  if (isTod) {
    $('nextBtn').textContent = 'Next turn';
    $('skipBtn').textContent = 'Skip turn';
  } else {
    $('nextBtn').textContent = 'Next card';
    $('skipBtn').textContent = 'Skip';
  }
  if (!started) {
    $('waitNote').textContent = watchNow
      ? 'The screen opens as soon as a second player is in.'
      : escNow
      ? ccT('The clock starts as soon as a second player is in. This one is for two players.', 'الوقت بيبلّش أول ما يدخل لاعب تاني. هي للاعبين تنين.')
      : boardGame
        ? 'The board opens as soon as a second player is in.'
        : 'The first card opens as soon as a second player is in.';
    var link = location.origin + '/?room=' + st.code;
    S.inviteLink = link;
    $('waitTitle').textContent = st.name || 'Room is open';
    if ($('waitCode')) $('waitCode').textContent = st.code || '----';
    $('waitLink').textContent = link;
    $('waitPin').classList.toggle('hidden', !st.hasPin);
    $('waitPinVal').textContent = S.pin || 'the PIN you set';
  }
  $('count').textContent = '\u202a' + Math.min(st.index + 1, st.total) + ' / ' + st.total + '\u202c';
  $('qcard').dataset.tier = st.tier || 'party';
  var todWho = (st.players.filter(function (p) { return p.id === st.turn; })[0] || {}).name || 'the others';
  $('qtext').textContent = isTod
    ? (st.current ? st.current.text : (started ? (st.turn === S.playerId ? 'Your turn: pick one.' : 'Waiting for ' + todWho + ' to pick…') : 'Waiting for players…'))
    : (st.done ? 'That is the whole deck.' : st.question);
  var qKey = st.done ? 'done' : (isTod ? 't:' + (st.current ? st.current.text : '') : 'q:' + (st.index || 0) + ':' + String(st.question || '').length);
  if (S.lastQKey !== qKey) { S.lastQKey = qKey; turnCard(); }

  var me = st.players.filter(function (p) { return p.id === S.playerId; })[0];
  var answered = me && me.answer;
  $('yesBtn').disabled = !!answered || st.done;
  $('noBtn').disabled = !!answered || st.done;

  function tileStatus(st, p, o) {
    if (!p.connected) return 'away';
    var g = st.game;
    if (g === 'prop' && st.prop && st.prop.seats) {
      var s = st.prop.seats.filter(function (x) { return x.pid === p.id; })[0];
      if (s) {
        var net = s.net === undefined ? s.cash : s.net;
        var cashWord = (typeof LANG !== 'undefined' && LANG === 'ar') ? '\u0643\u0627\u0634' : 'cash';
        return s.cash + ' ' + cashWord + (net !== s.cash ? ' \u00b7 ' + net : '') + (s.jail > 0 ? ' \u00b7 dark' : '') + (s.out ? ' \u00b7 out' : '');
      }
    }
    if (g === 'cc' && st.cc && st.cc.counts) {
      var c = st.cc.counts.filter(function (x) { return x.id === p.id; })[0];
      if (c) return c.n + (c.n === 1 ? ' card' : ' cards');
    }
    if (g === 'ludo' && st.ludo && st.ludo.tokens) {
      var home = st.ludo.tokens.filter(function (t) { return t.pid === p.id && t.home; }).length;
      return home + '/4 home';
    }
    if (g === 'sl' && st.sl && st.sl.players) {
      var sp = st.sl.players.filter(function (x) { return x.pid === p.id; })[0];
      if (sp) return 'square ' + sp.pos;
    }
    if (g === 'xo') {
      var x = st.xo || {};
      return (x.myWins || 0) + ' \u2013 ' + (x.oppWins || 0) + ' rounds';
    }
    if (g === 'hang') {
      // the tries belong to the play panel, one line for each player
      return '';
    }
    if (g === 'odd') {
      var oo = st.odd || {};
      if (oo.needMore) return 'waiting';
      var mine2 = (oo.players || []).filter(function (x) { return x.id === p.id; })[0] || {};
      if (oo.turnId && oo.turnId === p.id) return 'your turn';
      if (oo.turnId) return 'waiting';
      return mine2.hasClued ? 'ready' : 'waiting';
    }
    if (g === 'c4') {
      var c4s = st.c4 || {};
      var mine = c4s.winner === p.id ? 'won' : (c4s.winner ? 'lost' : 'playing');
      return mine + ' \u00b7 ' + ((c4s.turnPid !== p.id) ? 'waiting' : (p.id === S.playerId ? 'your move' : 'their move'));
    }
    if (o.todNow) return (p.truths || 0) + (p.truths === 1 ? ' truth · ' : ' truths · ') + (p.dares || 0) + (p.dares === 1 ? ' dare' : ' dares');
    if (o.escNow) return st.players[0] && st.players[0].id === p.id ? "keeper's side" : "visitor's side";
    return p.answer === 'have' ? 'I have' : p.answer === 'not' ? 'I have not' : (o.started ? '' : 'ready');
  }
  var turnNow = (st.game === 'prop' || st.game === 'ludo' || st.game === 'sl' || st.game === 'c4' || st.game === 'cc' || st.game === 'xo') && st.turnPid;
  var box = $('players');
  box.innerHTML = '';
  var SEAT_COL = ['#FF4D5E', '#FFB020', '#2DD4BF', '#9B6BFF'];
  var CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:12px;height:12px;fill:#ffd166"><path d="M3 8.5l3.6 2.2L9.8 5l2.2 4 2.2-4 3.2 5.7L21 8.5l-1.6 9.2H4.6L3 8.5z"/></svg>';
  var MAXP = { nhie: 12, tod: 12, xo: 2, hang: 2, odd: 10, cc: 6, ludo: 4, sl: 4, c4: 2, prop: 4, esc: 2 };
  var seen = S.seenPlayers || (S.seenPlayers = {});
  st.players.forEach(function (p) {
    // a media room shows people, not turn rings: a plain avatar, a name and a mic state
    if (st.game === 'watch') {
      var wd = document.createElement('div');
      wd.className = 'wperson' + (p.connected ? '' : ' off') + (p.id === S.playerId ? ' me' : '');
      var wav = document.createElement('div');
      wav.className = 'wperson-av';
      try { wav.innerHTML = avatarImg(p); } catch (e) {}
      var wnm = document.createElement('div');
      wnm.className = 'wperson-nm';
      wnm.textContent = (p.name || 'Player') + (p.id === S.playerId ? ccT(' (you)', ' (انت)') : '');
      var wmic = document.createElement('div');
      wmic.className = 'wperson-mic';
      var muted = false;
      if (p.id === S.playerId) {
        try { muted = !!(typeof CALL !== 'undefined' && CALL.on && CALL.micOn === false); } catch (e) { muted = false; }
      }
      wmic.innerHTML = muted
        ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fda4af" stroke-width="2" stroke-linecap="round"><path d="M4 4l16 16"/><path d="M9 5.5a3 3 0 0 1 6 0v5"/><path d="M6 11a6 6 0 0 0 9 5"/><path d="M12 17v3"/></svg>'
        : '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#86efac" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0"/><path d="M12 17v3"/></svg>';
      wmic.setAttribute('aria-label', muted ? 'Microphone off' : 'Microphone on');
      if (st.host === p.id) {
        var wc = document.createElement('div');
        wc.className = 'wperson-host';
        wc.innerHTML = CROWN;
        wd.appendChild(wc);
      }
      wd.appendChild(wav); wd.appendChild(wnm); wd.appendChild(wmic);
      box.appendChild(wd);
      return;
    }
    var d = document.createElement('div');
    var isNew = !seen[p.id];
    seen[p.id] = true;
    d.className = 'p' + (p.answer === 'have' ? ' have' : p.answer === 'not' ? ' not' : '') + (p.connected ? '' : ' off') + (isNew ? ' pop-in' : '');
    d.setAttribute('data-pid', p.id);
    d.innerHTML = '<div class="av2" style="border-radius:50%"></div><div class="nm"></div><div class="an"></div>' +
      (st.host === p.id ? '<div class="crown" title="Host">' + CROWN + '</div>' : '') +

      (p.connected ? '<div class="ready-dot"></div>' : '');
    d.querySelector('.av2').innerHTML = avatarImg(p);
    // a seat colour you bought sits on the seat; a font colour on the name
    var seatCol = p.seatColour || SEAT_COL[st.players.indexOf(p) % SEAT_COL.length];
    d.querySelector('.av2').style.boxShadow = '0 0 0 2px ' + seatCol;
    if (p.nameColour) { var nmEl = d.querySelector('.nm'); if (nmEl) nmEl.style.color = p.nameColour; }
    d.style.boxShadow = 'inset ' + (LANG === 'ar' ? '-3px' : '3px') + ' 0 0 ' + seatCol;
    d.querySelector('.nm').textContent = p.name + (p.id === S.playerId ? ' (you)' : '');
    if (st.host === p.id) {
      var ht = document.createElement('span');
      ht.className = 'host-tag';
      ht.textContent = ccT('Host', 'المضيف');
      var anEl = d.querySelector('.an');
      if (anEl && anEl.parentNode) anEl.parentNode.insertBefore(ht, anEl);
      else d.appendChild(ht);
    }
    if (p.id !== S.playerId) {
      var acts = document.createElement('div');
      acts.style.cssText = 'position:absolute;top:2px;inset-inline-end:2px;display:flex;gap:2px';
      if (st.host === S.playerId) {
        var kb = document.createElement('button');
        kb.type = 'button'; kb.textContent = '\u00d7';
        kb.setAttribute('aria-label', ccT('Remove ', 'طلّع ') + p.name);
        kb.style.cssText = 'width:16px;height:16px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(20,16,34,.9);color:#ffd166;font-size:11px;line-height:1;padding:0';
        kb.onclick = function (ev) {
          ev.stopPropagation();
          if (!confirm('Remove ' + p.name + ' from this room?')) return;
          post('/api/kick', { code: S.code, playerId: S.playerId, target: p.id });
        };
        acts.appendChild(kb);
      }
      var rb = document.createElement('button');
      rb.type = 'button'; rb.textContent = '\u2691';
      rb.setAttribute('aria-label', ccT('Report ', 'بلّغ عن ') + p.name);
      rb.style.cssText = 'width:16px;height:16px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(20,16,34,.9);color:#ff8fa3;font-size:10px;line-height:1;padding:0';
      rb.onclick = function (ev) {
        ev.stopPropagation();
        if (!confirm('Report ' + p.name + '? This goes to us with the room and the time.')) return;
        post('/api/report', { code: S.code, playerId: S.playerId, target: p.id, reason: 'reported from the player tile' }).then(function () { alert('Reported. Thank you.'); });
      };
      acts.appendChild(rb);
      d.appendChild(acts);
      d.style.position = 'relative';
    }
    d.querySelector('.an').textContent = tileStatus(st, p, { todNow: todNow, escNow: escNow, started: started });
    box.appendChild(d);
  });
  var legend = $('playersLegend');
  if (legend) {
    var showLegend = st.players.length > 1;
    legend.classList.toggle('hidden', !showLegend);
    if (showLegend) {
      var bits = [CROWN + ' ' + ccT('Host', 'المضيف')];
      if (st.host === S.playerId) bits.push('\u00d7 ' + ccT('remove a player', 'شيل لاعب'));
      bits.push('\u2691 ' + ccT('report a player', 'بلّغ عن لاعب'));
      legend.innerHTML = bits.join(' <span style="opacity:.45">·</span> ');
    }
  }
  if (!started) {
    var cap = MAXP[st.game] || 12;
    var seats = Math.min(Math.max(cap - st.players.length, 0), 2);
    for (var sI = 0; sI < seats; sI++) {
      var e = document.createElement('div');
      e.className = 'p empty';
      e.innerHTML = '<div class="av2" style="border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:20px;color:#6b6386">+</div><div class="nm">Open seat</div><div class="an">waiting</div>';
      box.appendChild(e);
    }
  }

  if (CALL.on) {
    (st.players || []).forEach(function (p) {
      if (p.id === S.playerId || !p.inCall || CALL.peers[p.id]) return;
      if (S.playerId < p.id) { connectPeer(p.id, true); return; }
      setTimeout(function () {
        var still = (S.state && S.state.players || []).filter(function (x) { return x.id === p.id && x.inCall; }).length;
        if (CALL.on && still && !CALL.peers[p.id]) connectPeer(p.id, true);
      }, 2600);
    });
    Object.keys(CALL.peers).forEach(function (pid) {
      var p = (st.players || []).filter(function (x) { return x.id === pid; })[0];
      if (!p || !p.inCall) {
        try { CALL.peers[pid].close(); } catch (e) {}
        delete CALL.peers[pid];
        var t = document.getElementById('tile-' + pid);
        if (t) t.remove();
      }
    });
    var others = (st.players || []).filter(function (p) { return p.inCall && p.id !== S.playerId; }).length;
    callStatus(others ? (others === 1 ? '1 other on the call' : others + ' others on the call') : 'You are on the call. Others can join from their phone.');
  }

  renderChat(st.chat || []);

  var waiting = st.players.filter(function (p) { return p.connected && !p.answer; }).length;
  if (st.nhie && st.nhie.result && st.game !== 'tod') {
    var rr = st.nhie.result;
    $('turnNote').textContent = rr.have + ' said I have' + (rr.hits && rr.hits.length ? ' · guessed it: ' + rr.hits.join(', ') : ' · nobody guessed it');
  } else $('turnNote').textContent = st.game === 'tod' ? (st.dare && st.dare.verdict ? (st.dare.byName + (st.dare.verdict === 'done' ? ' did it · +2' : ' chickened · -1')) : '') : (st.done ? '' : (answered ? 'Waiting for ' + waiting + ' more…' : 'Your answer?'));
  if (st.game === 'tod') {
    var vv = st.dare && st.dare.verdict;
    var vk = vv ? (st.dare.byId || '') + ':' + vv : '';
    if (vk && vk !== TOD_VERDICT_KEY) { TOD_VERDICT_KEY = vk; Sfx.verdict(vv === 'done'); }
    if (!vk) TOD_VERDICT_KEY = '';
  }
  renderNhieBoard(st, started);
  fillReactBar();
  if (st.react) showReact(st.react);
  if (escNow) renderEscape(st, started);
  if (xoNow && started) renderXo(st);
  if (oddNow && started) renderOdd(st);
  if (ccNow && started) renderCc(st);
  if (ludoNow && started) renderLudo(st);
  if (slNow && started) renderSl(st);
  if (c4Now && started) renderC4(st);
  if (propNow && started) renderProp(st);
  if (bbNow && started) renderBb(st);
  if (watchNow && started) renderWatch(st);
  if (hangNow && started) renderHang(st);
}

var DECKNAME = { warmup: 'Warm-up', party: 'Party', spicy: 'Spicy', deep: 'Deep', yours: 'Your questions', popular: 'Popular', normal: 'Normal', couple: 'For Couple', teens: 'Teens' };
function deckName(t) { return DECKNAME[t] || 'Deck'; }

function tally(st) {
  var players = (st.players || []).map(function (p) {
    return { name: p.name, avatar: p.avatar, have: p.have || 0, not: p.not || 0, id: p.id };
  });
  var sorted = players.slice().sort(function (a, b) {
    return (b.have - a.have) || (b.not - a.not);
  });
  var top = sorted[0] || null;
  var tie = sorted.length > 1 && top && sorted[1] && sorted[1].have === top.have;
  return { players: players, sorted: sorted, winner: tie ? null : top, tie: tie };
}

function statsFor(st, tier) {
  var d = (st.stats || {})[tier] || { answered: 0, skipped: 0, players: {} };
  var rows = (st.players || []).map(function (p) {
    var r = (d.players || {})[p.id] || { have: 0, not: 0 };
    return { id: p.id, name: p.name, avatar: p.avatar, have: r.have || 0, not: r.not || 0 };
  });
  rows.sort(function (a, b) { return (b.have - a.have) || (b.not - a.not); });
  var top = rows[0] || null;
  var tie = rows.length > 1 && top && rows[1] && rows[1].have === top.have;
  return { answered: d.answered || 0, skipped: d.skipped || 0, rows: rows, winner: tie ? null : top, tie: tie };
}

function statsBlock(answered, skipped) {
  return '<div style="display:flex;gap:10px;text-align:center">' +
    '<div style="flex:1"><div style="font-size:28px;font-weight:800">' + answered + '</div><div style="font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:800;white-space:nowrap">Answered</div></div>' +
    '<div style="flex:1"><div style="font-size:28px;font-weight:800">' + skipped + '</div><div style="font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:800;white-space:nowrap">Skipped</div></div>' +
    '<div style="flex:1"><div style="font-size:28px;font-weight:800">' + (answered + skipped) + '</div><div style="font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:800;white-space:nowrap">Played</div></div>' +
    '</div>';
}

function playerRows(rows, highlightId) {
  return rows.map(function (p) {
    return '<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid rgba(255,255,255,.07)' + (p.id === highlightId ? ';background:rgba(124,77,255,.10)' : '') + '">' +
      '<div style="width:26px;height:26px;border-radius:9px;overflow:hidden;flex:0 0 auto">' + avatarImg(p) + '</div>' +
      '<div style="flex:1;font-weight:700">' + p.name + '</div>' +
      '<div style="font-size:13px;color:#c9bfff;font-weight:700">I have ' + p.have + '</div>' +
      '<div style="font-size:13px;color:#8f88ab;font-weight:700;margin-left:10px">not ' + p.not + '</div>' +
      '</div>';
  }).join('');
}

function showResults(st) {
  S.resClosed = false;
  $('resultView').classList.remove('hidden');
  $('resultView').scrollTop = 0;
}

function buildDeckResult(st, tier) {
  var d = statsFor(st, tier);
  var nextTier = (st.plan || []).map(function (x) { return x.tier; });
  var idx = nextTier.indexOf(tier);
  var following = idx > -1 && idx + 1 < nextTier.length ? deckName(nextTier[idx + 1]) : null;
  $('resTitle').textContent = deckName(tier) + ' is done';
  $('resSub').textContent = 'Room ' + st.code + ' · this deck only';
  var win = d.tie ? 'Tie on this deck.' : (d.winner ? d.winner.name + ' leads · most confessions' : '');
  bumpScoreOnce('deck:' + (st.code || '') + ':' + tier, d.winner ? d.winner.name : '');
  $('resCards').innerHTML = endHeadHtml({
      facePid: d.winner ? d.winner.id : null,
      kicker: 'Deck done',
      name: d.tie ? 'Level pegging' : (d.winner ? d.winner.name + ' leads' : 'Nobody answered'),
      sub: deckName(tier) + ' · ' + (d.answered + d.skipped) + ' cards played'
    }) +
    '<div style="margin-top:14px">' + statsBlock(d.answered, d.skipped) + '</div>' +
    '<div style="margin-top:10px">' + playerRows(d.rows, d.winner ? d.winner.id : null) + '</div>' +
    scoreRowsHtml(d.winner ? d.winner.name : '');
  $('resNext').classList.remove('hidden');
  $('resNext').textContent = following ? 'Next: ' + following : 'Next deck';
  $('againBtn').classList.remove('hidden');
  $('againBtn').textContent = 'Rematch';
  drawResultCard({ title: deckName(tier) + ' is done', sub: 'Room ' + st.code + ' · this deck only', answered: d.answered, skipped: d.skipped, rows: d.rows, winner: d.winner, tie: d.tie, breakdown: null });
}

// the running scoreboard: who is leading on confessions, so the room can see the game moving
function renderNhieBoard(st, started) {
  var el = $('nhieBoard');
  if (!el) return;
  var todOn = st.game === 'tod';
  var on = (st.game === 'nhie' || todOn) && started && !st.done && (st.players || []).length >= 2;
  el.classList.toggle('hidden', !on);
  if (!on) { el.innerHTML = ''; return; }
  var rows = (st.players || []).filter(function (p) { return p.connected !== false; })
    .map(function (p) { return { name: p.name, score: (todOn ? (p.td || 0) : (p.score || 0)), have: p.have || 0, me: p.id === S.playerId }; })
    .sort(function (a, b) { return b.score - a.score || b.have - a.have; });
  var isHost = st.host === S.playerId;
  el.innerHTML = rows.map(function (p, i) {
    var lead = i === 0 && p.score > 0;
    return '<span style="display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:999px;font-size:11.5px;font-weight:800;' +
      'background:' + (lead ? 'rgba(255,209,102,.16)' : 'rgba(255,255,255,.055)') + ';' +
      'border:1px solid ' + (lead ? 'rgba(255,209,102,.5)' : 'rgba(255,255,255,.1)') + ';' +
      'color:' + (lead ? '#ffd166' : '#cfc7ea') + ';' + (p.me ? 'box-shadow:0 0 0 2px rgba(124,77,255,.25)' : '') + '">' +
      escText(p.name) + ' <b style="font-variant-numeric:tabular-nums">' + p.score + '</b></span>';
  }).join('') + (isHost && !todOn ? '<button id="nhieEnd" type="button" style="margin-left:4px;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:800;background:transparent;border:1px dashed rgba(255,255,255,.24);color:#9a93b8">End game</button>' : '');
  var endBtn = $('nhieEnd');
  if (endBtn) endBtn.onclick = function () { post('/api/nhie/end', { code: S.code, playerId: S.playerId }); };
}

function buildFinal(st) {
  var t = tally(st);
  var plan = st.plan || [];
  $('resTitle').textContent = 'Final results';
  $('resSub').textContent = 'Room ' + st.code + ' · ' + plan.length + ' deck' + (plan.length === 1 ? '' : 's') + ' · Points mode';
  var win = t.tie ? 'It is a tie.' : (t.winner ? t.winner.name + ' wins · most confessions' : '');
  var breakdown = plan.map(function (x) {
    var d = statsFor(st, x.tier);
    var leader = d.winner ? d.winner.name + ' · ' + d.winner.have : 'tie';
    return '<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-top:1px solid rgba(255,255,255,.07);font-size:13px">' +
      '<div style="flex:1;font-weight:800">' + deckName(x.tier) + '</div>' +
      '<div style="color:#9a93b8">' + d.answered + ' answered</div>' +
      '<div style="color:#9a93b8;margin-left:8px">' + d.skipped + ' skipped</div>' +
      '<div style="color:#c9bfff;font-weight:700;margin-left:8px">' + leader + '</div>' +
      '</div>';
  }).join('');
  bumpScoreOnce('final:' + (st.code || ''), t.winner ? t.winner.name : '');
  $('resCards').innerHTML = endHeadHtml({
      facePid: t.winner ? t.winner.id : null,
      kicker: 'Final results',
      name: t.tie ? 'It is a tie' : (t.winner ? t.winner.name + ' wins' : 'Nobody answered'),
      sub: 'Most confessions across ' + plan.length + ' deck' + (plan.length === 1 ? '' : 's')
    }) +
    '<div style="margin-top:14px">' + statsBlock(st.answeredCards || 0, st.skippedCards || 0) + '</div>' +
    '<div style="margin-top:10px;font-size:15px;font-weight:800">' + win + '</div>' +
    '<div style="margin-top:6px">' + playerRows(t.sorted, t.winner ? t.winner.id : null) + '</div>' +
    '<div style="margin-top:14px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:800">Deck by deck</div>' +
    breakdown;
  $('resNext').classList.add('hidden');
  $('againBtn').classList.remove('hidden');
  $('againBtn').textContent = 'Rematch';
  drawResultCard({
    title: 'Final results', sub: 'Room ' + st.code + ' · Points mode',
    answered: st.answeredCards || 0, skipped: st.skippedCards || 0,
    rows: t.sorted, winner: t.winner, tie: t.tie,
    breakdown: plan.map(function (x) { var d = statsFor(st, x.tier); return { name: deckName(x.tier), answered: d.answered, skipped: d.skipped, leader: d.winner ? d.winner.name + ' ' + d.winner.have : 'tie' }; })
  });
}

var LAST_RES_CARD = null;
function drawResultCard(o) {
  LAST_RES_CARD = o;
  var c = $('resCanvas');
  var x = c.getContext('2d');
  var W = c.width, H = c.height;
  var rtl = LANG === 'ar';
  var STR = rtl
    ? { answered: 'جاوبو', skipped: 'تخطّو', played: 'لعبو', have: 'عملها ', not: 'ما عملها ',
        deckByDeck: 'باكيت ورا باكيت',
        perDeck: function (b) { return b.answered + ' جاوب \u00b7 ' + b.skipped + ' تخطّى \u00b7 ' + (b.leader === 'tie' ? 'تعادل' : b.leader); } }
    : { answered: 'ANSWERED', skipped: 'SKIPPED', played: 'PLAYED', have: 'HAVE ', not: 'NOT ',
        deckByDeck: 'DECK BY DECK',
        perDeck: function (b) { return b.answered + ' answered \u00b7 ' + b.skipped + ' skipped \u00b7 ' + b.leader; } };
  // the same picture in the page's language: Arabic runs right to left, English left to right
  function tr(v) { v = String(v == null ? '' : v); if (!rtl) return v; return langLookup(langKey(v)) || v; }
  function tx(v, px, py) { x.textAlign = rtl ? 'right' : 'left'; x.fillText(tr(v), rtl ? (W - px) : px, py); }
  function rect(px, py, w, h) { x.fillRect(rtl ? (W - px - w) : px, py, w, h); }
  x.direction = rtl ? 'rtl' : 'ltr';
  x.textAlign = 'left';
  var g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#12102a'); g.addColorStop(1, '#08070f');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = '#7c4dff'; x.fillRect(0, 0, W, 10);
  x.textBaseline = 'top';
  x.fillStyle = '#9a93b8'; x.font = 'bold 30px -apple-system,system-ui,sans-serif';
  x.fillText('FINGERS', 70, 80);
  x.fillStyle = '#f6f4ff'; x.font = 'bold 72px -apple-system,system-ui,sans-serif';
  tx(o.title, 70, 130);
  x.fillStyle = '#9a93b8'; x.font = '32px -apple-system,system-ui,sans-serif';
  tx(o.sub, 70, 225);

  var stats = [[o.answered, STR.answered], [o.skipped, STR.skipped], [o.answered + o.skipped, STR.played]];
  stats.forEach(function (s, i) {
    var bx = 70 + i * 320;
    x.fillStyle = 'rgba(255,255,255,.05)';
    rect(bx, 300, 290, 160);
    x.fillStyle = '#f6f4ff'; x.font = 'bold 70px -apple-system,system-ui,sans-serif';
    tx(String(s[0]), bx + 26, 322);
    x.fillStyle = '#9a93b8'; x.font = 'bold 22px -apple-system,system-ui,sans-serif';
    tx(s[1], bx + 28, 408);
  });

  var y = 510;
  o.rows.slice(0, 6).forEach(function (p) {
    x.fillStyle = 'rgba(255,255,255,.05)'; rect(70, y, 940, 100);
    x.fillStyle = '#f6f4ff'; x.font = '40px -apple-system,system-ui,sans-serif';
    tx(p.avatar || '\ud83d\ude42', 100, y + 26);
    x.font = 'bold 40px -apple-system,system-ui,sans-serif';
    tx(p.name, 168, y + 30);
    x.fillStyle = '#c9bfff'; x.font = 'bold 34px -apple-system,system-ui,sans-serif';
    tx(STR.have + p.have, 660, y + 34);
    x.fillStyle = '#8f88ab';
    tx(STR.not + p.not, 870, y + 34);
    y += 118;
  });

  if (o.breakdown && o.breakdown.length) {
    y += 12;
    x.fillStyle = '#9a93b8'; x.font = 'bold 24px -apple-system,system-ui,sans-serif';
    tx(STR.deckByDeck, 70, y);
    y += 40;
    o.breakdown.forEach(function (b) {
      x.fillStyle = '#f6f4ff'; x.font = 'bold 30px -apple-system,system-ui,sans-serif';
      tx(b.name, 70, y);
      x.fillStyle = '#9a93b8'; x.font = '26px -apple-system,system-ui,sans-serif';
      tx(STR.perDeck(b), 300, y + 2);
      y += 44;
    });
  }

  x.fillStyle = '#b39dff'; x.font = 'bold 42px -apple-system,system-ui,sans-serif';
  var winText = o.tie ? (rtl ? '\u062a\u0639\u0627\u062f\u0644.' : 'It is a tie.')
    : (o.winner ? (o.winner.name + (rtl ? ' \u0641\u0627\u0632' : ' wins')) : '');
  tx(winText, 70, Math.min(y + 24, H - 120));
  x.fillStyle = '#6f6890'; x.font = '24px -apple-system,system-ui,sans-serif';
  x.textAlign = rtl ? 'right' : 'left';
  x.fillText('fingroon.onrender.com', rtl ? W - 70 : 70, H - 60);
  x.textAlign = 'left';
}

function shareResult() {
  var c = $('resCanvas');
  c.toBlob(function (blob) {
    if (!blob) return;
    var file = new File([blob], 'fingroon-' + (S.code || 'room') + '.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Qasr El Laab results' }).catch(function () {});
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }, 'image/png');
}

$('shareBtn').onclick = shareResult;
$('resNext').onclick = function () { S.resClosed = true; $('resultView').classList.add('hidden'); };
$('againBtn').onclick = function () { S.resClosed = false; S.ackKey = null; post('/api/restart', { code: S.code, playerId: S.playerId }); };
$('resClose').onclick = function () { S.resClosed = true; $('resultView').classList.add('hidden'); };

var DECKLIST = [['warmup', 'Warm-up'], ['party', 'Party'], ['spicy', 'Spicy'], ['deep', 'Deep']];
var mixBuilt = false;
function renderMix(active) {
  var row = $('mixRow');
  if (!mixBuilt) {
    row.innerHTML = '';
    DECKLIST.forEach(function (d) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn ghost'; b.dataset.deck = d[0];
      b.textContent = d[1];
      b.style.cssText = 'padding:8px 12px;font-size:12px';
      b.onclick = function () { toggleDeck(d[0]); };
      row.appendChild(b);
    });
    mixBuilt = true;
  }
  [].forEach.call(row.children, function (b) {
    var on = active.indexOf(b.dataset.deck) > -1;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.style.opacity = '1';
    b.style.background = on ? 'linear-gradient(135deg,#7c4dff,#a855f7)' : 'rgba(255,255,255,.05)';
    b.style.color = on ? '#fff' : '#cfc7e6';
    b.style.fontWeight = on ? '800' : '600';
    b.style.borderColor = on ? 'transparent' : 'rgba(255,255,255,.18)';
  });
}
function toggleDeck(deck) {
  if (!S.state) return;
  var cur = (S.state.decks || []).slice();
  var i = cur.indexOf(deck);
  if (i > -1) { if (cur.length === 1) return; cur.splice(i, 1); } else { cur.push(deck); }
  post('/api/decks', { code: S.code, playerId: S.playerId, decks: cur });
}
var CR_ID = null;
// in a public room the host sees a player's first card here and lets it in or not
function customReviewSync(st) {
  var box = $('customReview');
  if (!box) return;
  var list = (st && st.pendingCustom) || [];
  var host = !!(st && st.host && st.host === S.playerId);
  var item = host && list.length ? list[0] : null;
  box.classList.toggle('hidden', !item);
  if (!item) { CR_ID = null; return; }
  CR_ID = item.id;
  if ($('crText')) $('crText').textContent = item.text;
  if ($('crBy')) $('crBy').textContent = ccT('From ' + (item.by || 'a player') + (list.length > 1 ? ' \u00b7 ' + list.length + ' waiting' : ''), '\u0645\u0646 ' + (item.by || '\u0644\u0627\u0639\u0628') + (list.length > 1 ? ' \u00b7 ' + list.length + ' \u0628\u0627\u0644\u0627\u0646\u062a\u0638\u0627\u0631' : ''));
}
function customReview(id, ok) {
  if (!id || !S.code) return;
  post('/api/custom/review', { code: S.code, playerId: S.playerId, id: id, ok: !!ok }).then(function (r) {
    if (!r.ok) { var e = $('cqErr'); if (e) e.textContent = (r.body && r.body.error) || ''; }
  });
}
if ($('crYes')) $('crYes').onclick = function () { customReview(CR_ID, true); };
if ($('crNo')) $('crNo').onclick = function () { customReview(CR_ID, false); };
function addCustom() {
  var v = $('cqInput').value.trim();
  if (!v || !S.code) return;
  $('cqErr').textContent = '';
  post('/api/custom', { code: S.code, playerId: S.playerId, text: v, kind: (S.state && S.state.game === 'tod') ? CQ_KIND : undefined }).then(function (r) {
    if (!r.ok) { $('cqErr').textContent = r.body.error || 'Could not add it.'; return; }
    $('cqInput').value = '';
    if (r.body && r.body.pending) {
      $('cqNote').textContent = ccT('Sent to the host. It goes in when they approve it.', '\u0631\u0627\u062d\u062a \u0644\u0644\u0645\u0636\u064a\u0641. \u0628\u062a\u0646\u0632\u0644 \u0644\u0645\u0627 \u064a\u0648\u0627\u0641\u0642 \u0639\u0644\u064a\u0647\u0627.');
      setTimeout(function () { $('cqNote').textContent = ccT('In a public room the host approves a player\u2019s first card.', '\u0628\u0627\u0644\u063a\u0631\u0641\u0629 \u0627\u0644\u0639\u0627\u0645\u0629\u060c \u0627\u0644\u0645\u0636\u064a\u0641 \u0628\u064a\u0648\u0627\u0641\u0642 \u0639\u0644\u0649 \u0623\u0648\u0644 \u0643\u0631\u062a \u0644\u0644\u0627\u0639\u0628.'); }, 5000);
      return;
    }
    $('cqNote').textContent = 'Added. It comes up on the next card.';
    setTimeout(function () { $('cqNote').textContent = 'Your card comes up on the next draw. Your name stays on it.'; }, 4000);
  });
}
$('cqBtn').onclick = addCustom;
$('cqInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') addCustom(); });

var chatSeen = 0;
function wrTime(ts) {
  try {
    var d = new Date(ts || Date.now()); var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? 'AM' : 'PM'; h = h % 12; if (!h) h = 12;
    return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  } catch (e) { return ''; }
}
function wrDay(ts) {
  try { return new Date(ts || Date.now()).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }); } catch (e) { return ''; }
}
var WR_COL = ['#f472b6', '#f59e0b', '#34d399', '#a78bfa', '#38bdf8', '#fb7185'];
var WR_TILE = ['#b1bafc', '#c6a7f5', '#f7b8d4', '#a9e2c4', '#f9d3a3', '#a8d8f0'];
function wrPick(arr, key) { var h = 0, k = String(key || ''); for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) % 9973; return arr[h % arr.length]; }
function wrColour(pid) {
  var h = 0, k = String(pid || '');
  for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) % 9973;
  return WR_COL[h % WR_COL.length];
}
function renderChat(list) {
  var box = $('chatList');
  if (!box) return;
  var discord = document.body.classList.contains('watchroom');
  var nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.innerHTML = '';
  if (!list.length) {
    var e = document.createElement('div');
    if (discord) { e.className = 'wr-empty'; e.textContent = ccT('No messages yet. This chat is just for the room.', 'ما في رسائل بعد. هالشات للغرفة بس.'); }
    else { e.style.cssText = 'font-size:12px;color:var(--muted)'; e.textContent = 'No messages yet. This is just for the room.'; }
    box.appendChild(e);
  }
  var lastPid = null, lastDay = '';
  list.forEach(function (m) {
    var who = (S.state && S.state.players || []).filter(function (p) { return p.id === m.pid || p.name === m.name; })[0];
    if (discord) {
      var day = wrDay(m.ts);
      if (day !== lastDay) {
        var dv = document.createElement('div');
        dv.className = 'wr-day';
        var l1 = document.createElement('span'), lab = document.createElement('i'), l2 = document.createElement('span');
        lab.textContent = day;
        dv.appendChild(l1); dv.appendChild(lab); dv.appendChild(l2);
        box.appendChild(dv);
        lastDay = day; lastPid = null;
      }
      var grouped = !!(m.pid && m.pid === lastPid);
      var row = document.createElement('div');
      row.className = 'wr-msg';
      var av = document.createElement('div');
      av.className = 'wr-av' + (grouped ? ' wr-av-ghost' : '');
      av.innerHTML = avatarImg(who || { name: m.name });
      var body = document.createElement('div');
      body.className = 'wr-body';
      if (!grouped) {
        var nm = document.createElement('div');
        nm.className = 'wr-nm';
        var b = document.createElement('b');
        b.textContent = m.name || 'Player';
        b.style.color = wrColour(m.pid || m.name);
        b.style.fontWeight = '600';
        var t = document.createElement('i');
        t.textContent = wrTime(m.ts);
        nm.appendChild(b); nm.appendChild(t);
        body.appendChild(nm);
      }
      var tx = document.createElement('div');
      tx.className = 'wr-tx';
      tx.textContent = m.text;
      body.appendChild(tx);
      row.appendChild(av); row.appendChild(body);
      box.appendChild(row);
      lastPid = m.pid || m.name;
      return;
    }
    var row2 = document.createElement('div');
    row2.style.cssText = 'display:flex;gap:8px;align-items:flex-start;font-size:14px;line-height:1.35';
    var av2 = document.createElement('div');
    av2.innerHTML = '<div style="width:22px;height:22px;border-radius:7px;overflow:hidden">' + avatarImg(who || { name: m.name }) + '</div>';
    av2.style.cssText = 'flex:0 0 auto';
    var body2 = document.createElement('div');
    var nm2 = document.createElement('span');
    nm2.textContent = (m.name || 'Player') + '  ';
    nm2.style.cssText = 'font-weight:800;color:' + (m.name === S.name ? '#b39dff' : '#fff');
    var tx2 = document.createElement('span');
    tx2.textContent = m.text;
    tx2.style.color = '#ddd8ee';
    body2.appendChild(nm2); body2.appendChild(tx2);
    row2.appendChild(av2); row2.appendChild(body2);
    box.appendChild(row2);
  });
  if (list.length > chatSeen && !nearBottom && chatSeen) {
    var u = $('chatUnread');
    if (u) { u.textContent = (list.length - chatSeen) + ' new'; u.classList.remove('hidden'); }
  }
  chatSeen = list.length;
  box.scrollTop = box.scrollHeight;
}
function sendChat() {
  var v = $('chatInput').value.trim();
  if (!v || !S.code) return;
  emojiRecentFrom(v);
  $('chatInput').value = '';
  document.body.classList.remove('chattyping');
  post('/api/chat', { code: S.code, playerId: S.playerId, text: v });
}
$('chatSend').onclick = function () {
  if (document.body.classList.contains('rulespending')) { rulesOpen(); return; }
  sendChat();
};
// one control in the header opens the queue, the add-video and the call controls as a sheet
if ($('wrSheetOpen')) $('wrSheetOpen').onclick = function () {
  document.body.classList.toggle('watchsheet');
  if ($('chatUnread')) $('chatUnread').classList.add('hidden');
};
if ($('wrScrim')) $('wrScrim').onclick = function () { document.body.classList.remove('watchsheet'); };
if ($('chatPlus')) $('chatPlus').onclick = function () { document.body.classList.add('watchsheet'); };
function chatExtrasPaint() {
  var inWatch = document.body.classList.contains('watchroom');
  ['chatPlus'].forEach(function (id) {
    var b = $(id);
    if (b) b.classList.toggle('hidden', !inWatch);
  });
}
chatExtrasPaint();
var EMOJI_CATS = [
  {id:'faces', name:'Faces & moods', icon:'😀', list:'😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😗 😚 😙 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶 😏 😒 🙄 😬 😮 😯 😲 😴 😷 🤒 🤕 🤢 🤮 🤧 🥵 🥶 🥴 😵 🤯 🤠 🥳 🥸 😎 🤓 🧐 😕 😟 🙁 ☹ 😪 🤤 🥱 😤 😡 😠 🤬 😈 👿 💀 ☠ 💩 🤡 👹 👺 👻 👽 👾 🤖 😺 😸 😹 😻 😼 😽 🙀 😿 😾 🙈 🙉 🙊 🧑 🧒 🧓 🧔 🧕 🧖 🧗 🧘 🧙 🧚 🧛 🧜 🧝 🧞 🧟 🧠'},
  {id:'hands', name:'Hands & gestures', icon:'👋', list:'👋 🤚 🖐 ✋ 🖖 👌 🤌 🤏 ✌ 🤞 🤟 🤘 🤙 👈 👉 👆 🖕 👇 ☝ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 ✍ 💅 🤳 💪 🦾 🦿 👀 👁 👅 👄 👃 🦷 🦴 🦵 🦶 👂 🦻 🦸 🦹 🦰 🦱 🦲 🦳 🦺 🦽 🦯'},
  {id:'hearts', name:'Hearts & symbols', icon:'❤️', list:'❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ☮ ✝ ☪ 🕉 ☸ ✡ 🔯 🕎 ☯ ☦ 🛐 ⛎ ♈ ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ ⭐ 🌟 ✨ ⚡ 💥 🔥 💯 💢 💤 💨 💫 💬 🗯 💭 💦 💧 🕐 🕑 🕒 🕓 🕔 🕕 🕖 🕗 🕘 🕙 🕚 🕛'},
  {id:'party', name:'Party & celebration', icon:'🎉', list:'🎉 🎊 🎈 🎇 🎆 🧨 🎰 🎱 🎲 🎳 🎯 🎪 🎭 🎨 🎶 🎵 🎸 🎹 🎺 🎻 🎼 🥁 🎷 🎤 🎧 📢 📣 🔔 🃏 🀄 🎴 🎮 🏆 🏅 🥇 🥈 🥉 🏵 🎀 🎁 🎂 🎄 🎃 🧧 🧦 🎖 🎗 🎫 🎟 🏸'},
  {id:'food', name:'Food & drink', icon:'🍏', list:'🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🍆 🥑 🥦 🥬 🥒 🌶 🌽 🫒 🥜 🌰 🍞 🥐 🥖 🫓 🥨 🥯 🥞 🧀 🍖 🍗 🥩 🥓 🍔 🍟 🍕 🥪 🌭 🥫 🍝 🍠 🧆 🍜 🍲 🍛 🍣 🍤 🍱 🍘 🍙 🍚 🍢 🍧 🍨 🍦 🥧 🍰 🧁 🍮 🍭 🍬 🍫 🍿 🧊 ☕ 🍵 🍶 🍺 🍻 🍷 🍸 🍹 🍾 🥂 🥃 🥤 🧋 🧃 🍼 🥛 🧂 🧉'},
  {id:'animals', name:'Animals & nature', icon:'🐶', list:'🐶 🐕 🐩 🐺 🐱 🐈 🐟 🐬 🐳 🐋 🐙 🦑 🦐 🦀 🦞 🦪 🐌 🐛 🐜 🐝 🪰 🪱 🐞 🦟 🪲 🪳 🕷 🕸 🦂 🐢 🐍 🦎 🦕 🦖 🦗 🦙 🦘 🦧 🦔 🦇 🐻 🐨 🐼 🦥 🦦 🦨 🦩 🦡 🦢 🦉 🐦 🐤 🐥 🐣 🦤 🕊 🦅 🦆 🐸 🐊 🐯 🦁 🐫 🦬 🐘 🦣 🐮 🐂 🐃 🐄 🐗 🐖 🐷 🐽 🐭 🐹 🐰 🐇 🐿 🦫 🦭 🐚 🐎 🐴 🦄 🦓 🦍 🐪 🦊 🦝 🐾 🌱 🌲 🌳 🌴 🌵 🌾 🌿 🍀 🍁 🍂 🍃 🍄 🌷 🌸 🌹 🌺 🌻 🌼 💐 💮 🥀'},
  {id:'sport', name:'Sport & games', icon:'⚽', list:'⚽ 🏀 🏈 ⚾ 🥎 🎾 🏐 🏉 🥏 🏓 🏒 🏑 🥍 🏏 🥊 🥋 🧩 🎣 🤿 🛹 🛼 ⛸ 🎿 🏂 🏃 🏄 🏊 🤽 🚣 🚴 🚵 🤸 🤼 🤹 🏋 🏌 🏇 🎽 🕹'},
  {id:'symbols', name:'Symbols & signs', icon:'✅', list:'✅ ❌ ❎ ✔️ ✖️ ➕ ➖ ➗ ✳️ ✴️ ❇️ ‼️ ⁉️ ❓ ❔ ❕ ❗ 〰️ ➰ ➿ 🔃 🔄 🔁 🔀 ▶️ ⏸️ ⏹️ ⏺️ ⏭️ ⏮️ ⏩ ⏪ ⏫ ⏬ ⏯️ 🆗 🆕 🆒 🆓 🆔 🆖 🆘 🆙 🆚 🈁 🔤 🔡 🔠 ™️ ©️ ®️ ⚠️ ☢️ ☣️ ⛔ 🚫 ♻️ ⚜️ 🔱 📛 🔰 ⭕ ☑️ 🔘 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤 🔺 🔻 🔸 🔹 🔶 🔷 🔳 🔲 ▪️ ▫️ ◾ ◽ ◼️ ◻️ 🟥 🟧 🟨 🟩 🟦 🟪 ⬛ ⬜ 🟫 💠 🔆 🔅 🔱'},
  {id:'weather', name:'Weather & sky', icon:'☀️', list:'☀️ 🌤️ ⛅ 🌥️ ☁️ 🌦️ 🌧️ ⛈️ 🌩️ 🌨️ ❄️ ☃️ ⛄ 🌬️ 💨 🌪️ 🌫️ 🌈 ☂️ ☔ 💧 💦 🌊 🌙 🌛 🌜 🌚 🌝 🌞 🌟 ⭐ 🌠 ☄️ 🌌 🌍 🌎 🌏 🪐 🌑 🌒 🌓 🌔 🌕 🌖 🌗 🌘 🔥 💥 ⚡ 🌡️ 🧭 🕯️ 🔭 🔬'},
  {id:'clothes', name:'Clothes & things', icon:'👕', list:'👕 👖 👔 👗 👘 👙 🩱 🩲 🩳 👚 👛 👜 👝 🎒 👞 👟 🥾 🥿 👠 👡 🩰 👢 👑 👒 🎩 🎓 🧢 ⛑️ 💄 💍 💎 📿 👓 🕶️ 🥽 🥼 🦺 🧥 🧦 🧤 🧣 🧶 🧵 🪡 🪢 🪞 🪥 🧴 🧷 🧹 🧺 🧻 🧼 🪒'},
  {id:'flags', name:'Flags', icon:'🏁', list:'🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈 🏴‍☠️ 🇱🇧 🇸🇦 🇦🇪 🇪🇬 🇯🇴 🇰🇼 🇶🇦 🇧🇭 🇴🇲 🇮🇶 🇸🇾 🇵🇸 🇲🇦 🇩🇿 🇹🇳 🇱🇾 🇸🇩 🇾🇪 🇫🇷 🇬🇧 🇺🇸 🇨🇦 🇩🇪 🇮🇹 🇪🇸 🇵🇹 🇳🇱 🇧🇪 🇨🇭 🇸🇪 🇳🇴 🇩🇰 🇫🇮 🇮🇪 🇬🇷 🇹🇷 🇷🇺 🇺🇦 🇵🇱 🇨🇿 🇦🇹 🇭🇺 🇷🇴 🇧🇬 🇭🇷 🇷🇸 🇦🇺 🇳🇿 🇯🇵 🇨🇳 🇰🇷 🇮🇳 🇵🇰 🇮🇩 🇲🇾 🇸🇬 🇹🇭 🇻🇳 🇵🇭 🇧🇷 🇦🇷 🇲🇽 🇨🇱 🇨🇴 🇵🇪 🇿🇦 🇳🇬 🇰🇪 🇪🇹 🇬🇭'},
  {id:'travel', name:'Travel & objects', icon:'🚗', list:'🚗 🚕 🚙 🚌 🚎 🏎 🚓 🚑 🚒 🚐 🚚 🚛 🚜 🚲 🛴 🛵 🏍 🏁 🚨 🚥 🚦 🚧 🛑 🚩 ⛵ 🛶 🚤 🛳 ⛴ 🛥 🛷 🛸 ✈ 🛫 🛬 🚁 🚂 🚃 🚄 🚅 🚆 🚇 🚈 🚉 🚊 🚝 🚞 🚟 🚠 🚡 🚢 🛩 🛰 🚀 🗺 🗿 🗽 🏔 🏕 🏖 🏗 🏘 🏙 🏚 🏛 🏜 🏝 🏞 🏟 🏠 🏡 🏢 🏣 🏤 🏥 🏦 🏨 🏩 🏪 🏫 🏬 🏭 🏯 🏰 💒 🗻 🗼 🗾 ⛪ ⛩ 🛤 🛣 💻 📱 📲 💽 💾 💿 📀 📷 📸 📹 🎥 📽 📺 📻 🔈 🔉 🔊 📯 💡 🔦 🔌 🔋 🔍 🔒 🔓 🔑 🗝 🔨 🛠 🗜 📜 📄 📃 📅 📆 🗓 📇 📈 📉 📊 📋 📌 📍 📏 📐 ✂ ✉ 🗂 🗃 🗄 📚 📖 🔖 🔗 📑 📁 📂 🗁 🗒 🗑 📦 📧 📨 📩 📪 📫 📬 📭 📮 🗳 🕰 ⌛ ⏳ ⏰ ⌚ 📞 ☎ 📟 📠 📡'},
];

var EMOJI_RECENT_KEY = 'fg-emoji-recent';
// every emoji in the text he sends lands in Recent, whether it came from the picker or the keyboard
function emojiRecentFrom(txt) {
  try {
    var m = String(txt || '').match(/\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*/gu);
    if (!m) return;
    m.forEach(function (e) { emojiRecentAdd(e); });
  } catch (err) {}
}
function emojiRecentGet() {
  try {
    var a = JSON.parse(localStorage.getItem(EMOJI_RECENT_KEY) || '[]');
    return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x; }).slice(0, 24) : [];
  } catch (e) { return []; }
}
function emojiRecentAdd(e) {
  if (!e) return;
  var a = emojiRecentGet().filter(function (x) { return x !== e; });
  a.unshift(e);
  try { localStorage.setItem(EMOJI_RECENT_KEY, JSON.stringify(a.slice(0, 24))); } catch (err) {}
}
function emojiCatsNow() {
  var rec = emojiRecentGet();
  return [{ id: 'recent', name: ccT('Recent', '\u0627\u0644\u0623\u062e\u064a\u0631\u0629'), icon: '\u{1F553}',
    list: rec.join(' '), empty: !rec.length }].concat(EMOJI_CATS);
}
var EMOJI_NOW = [];
function emojiInsert(e) {
  emojiRecentAdd(e);
  var i = $('chatInput');
  if (!i) return;
  var st = i.selectionStart == null ? i.value.length : i.selectionStart;
  var en = i.selectionEnd == null ? i.value.length : i.selectionEnd;
  i.value = i.value.slice(0, st) + e + i.value.slice(en);
  var caret = st + e.length;
  try { i.setSelectionRange(caret, caret); } catch (err) {}
  i.dispatchEvent(new Event('input', { bubbles: true }));
  i.focus();
}
function emojiCatSync() {
  var strip = $('emojiCats'), grid = $('emojiGrid');
  if (!strip || !grid) return;
  if (!grid.clientHeight) return;          // not laid out yet: no active category to claim
  var y = grid.scrollTop + 12, act = 0, lastTop = -1;
  for (var ci = 0; ci < EMOJI_NOW.length; ci++) {
    var c = grid.children[EMOJI_NOW[ci].__start];
    // a short category shares its first row with the next one: the strip keeps the first
    if (c && c.offsetTop <= y && c.offsetTop > lastTop) { act = ci; lastTop = c.offsetTop; }
  }
  for (var k = 0; k < strip.children.length; k++) {
    strip.children[k].setAttribute('aria-pressed', k === act ? 'true' : 'false');
  }
}
function emojiJump(ci) {
  var grid = $('emojiGrid'), cat = EMOJI_NOW[ci];
  if (!grid || !cat) return;
  var c = grid.children[cat.__start];
  if (!c) return;
  grid.scrollTop = Math.max(0, c.offsetTop - 8);
  emojiCatSync();
}
function chatEmojiBuild(force) {
  var pop = $('chatEmojiPop');
  if (!pop) return;
  var recNow = emojiRecentGet().join(' ');
  if (pop.__built && !force && pop.__rec === recNow) return;
  pop.__built = true;
  pop.__rec = recNow;
  pop.textContent = '';
  var strip = document.createElement('div'); strip.id = 'emojiCats';
  var grid = document.createElement('div'); grid.id = 'emojiGrid';
  pop.appendChild(strip); pop.appendChild(grid);
  EMOJI_NOW = emojiCatsNow();
  EMOJI_NOW.forEach(function (cat, ci) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = cat.icon;
    b.title = cat.name; b.setAttribute('aria-label', cat.name);
    b.addEventListener('click', function (ev) { if (ev) { ev.preventDefault(); ev.stopPropagation(); } emojiJump(ci); });
    strip.appendChild(b);
    cat.__start = grid.children.length;
    if (cat.empty) {
      var hint = document.createElement('div');
      hint.className = 'emoji-hint';
      hint.textContent = ccT('Emojis you send show up here', '\u0627\u0644\u0625\u064a\u0645\u0648\u062c\u064a \u064a\u0644\u064a \u0628\u062a\u0628\u0639\u062a\u0647\u0627 \u0628\u062a\u0637\u0644\u0639 \u0647\u0648\u0646');
      grid.appendChild(hint);
      return;
    }
    cat.list.split(' ').forEach(function (e) {
      if (!e) return;
      var c = document.createElement('button');
      c.type = 'button'; c.textContent = e;
      c.addEventListener('click', function (ev) { if (ev) ev.preventDefault(); emojiInsert(e); });
      grid.appendChild(c);
    });
  });
  grid.addEventListener('scroll', emojiCatSync);
  emojiCatSync();
}
function emojiPlace() {
  var pop = $('chatEmojiPop'), comp = $('chatComposer');
  if (!pop || !comp) return false;
  // the panel lives outside the chat card: the card clips its own children, which is what
  // sliced the first row under the ROOM header on a short screen
  var box = comp.closest('#ccDrawer, #roomChatSheet, #watchSheet');
  if (!box) box = comp.closest('#roomChatBody, #ccDrawerBody') || comp.parentNode;
  if (pop.parentNode !== box) { if (!pop.__home) pop.__home = pop.parentNode; box.appendChild(pop); }
  var card = $('chatCard') || comp.parentNode;
  var br = box.getBoundingClientRect(), cr = card.getBoundingClientRect(), cb = comp.getBoundingClientRect();
  // the panel may never go above the chat's own top edge, so it cannot land under the header
  var top0 = Math.max(br.top, cr.top, 0);
  var bot0 = Math.min(br.bottom, innerHeight);
  pop.style.setProperty('padding-bottom', '0px', 'important');
  var strip = $('emojiCats'), grid = $('emojiGrid');
  if (strip) strip.style.removeProperty('display');
  var stripH = strip ? Math.round(strip.getBoundingClientRect().height) : 0;
  var cs = getComputedStyle(grid || pop);
  var cell = (grid && grid.children[0] ? grid.children[0].getBoundingClientRect().height : 0) || 46;
  var gap = parseFloat(cs.rowGap) || 6, padTop = parseFloat(cs.paddingTop) || 8;
  var ROW = cell + gap, EDGE = 8, CAP = Math.max(padTop + cell + 4, 300 - stripH), TAIL = Math.max(1, Math.min(4, gap - 2));
  var ONE = stripH + padTop + cell + TAIL, TWO = stripH + padTop + 2 * cell + gap + TAIL;

  function rows(h) {                       // the tallest panel that ends on a whole row
    var n = Math.floor((Math.min(h, CAP) - padTop - TAIL + gap) / ROW);
    if (n < 1) n = 1;
    return padTop + n * cell + (n - 1) * gap + TAIL;
  }
  var above = cb.top - EDGE - top0;
  var below = bot0 - cb.bottom - EDGE;
  var useAbove = above >= TWO || above >= below;
  var room = useAbove ? above : below;
  // a strip that eats the only row is worse than no strip: keep it only when two rows still fit
  if (stripH && (room - stripH) < (padTop + 2 * cell + gap + TAIL)) {
    strip.style.setProperty('display', 'none', 'important');
    stripH = 0;
    ONE = padTop + cell + TAIL; TWO = padTop + 2 * cell + gap + TAIL;
  }
  if (room < ONE) return false;            // not even one whole row: the caller moves to the sheet
  var h = stripH + rows(room - stripH);
  var top = useAbove ? cb.top - EDGE - h : cb.bottom + EDGE;
  if (top < top0) top = top0;
  if (top + h > bot0) top = bot0 - h;
  if (top < top0) return false;
  pop.style.setProperty('position', 'absolute', 'important');
  pop.style.setProperty('left', Math.round(cb.left - br.left) + 'px', 'important');
  pop.style.setProperty('right', 'auto', 'important');
  pop.style.setProperty('width', Math.round(cb.width) + 'px', 'important');
  pop.style.setProperty('height', h + 'px', 'important');
  pop.style.setProperty('max-height', h + 'px', 'important');
  pop.style.setProperty('top', Math.round(top - br.top) + 'px', 'important');
  pop.style.setProperty('bottom', 'auto', 'important');
  if (grid) grid.scrollTop = 0;
  emojiCatSync();
  return true;
}
function chatEmojiToggle(force) {
  var pop = $('chatEmojiPop'), btn = $('chatEmoji');
  if (!pop) return;
  chatEmojiBuild();
  var open = (typeof force === 'boolean') ? force : pop.classList.contains('hidden');
  pop.classList.toggle('hidden', !open);
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (open) {
    if (emojiPlace()) return;
    // too short in this drawer: the room chat sheet has the room instead
    var comp = $('chatComposer');
    var inDrawer = comp && comp.closest && comp.closest('#ccDrawer');
    var chatBtn = $('roomChatBtn');
    if (inDrawer && chatBtn && !EMOJI_FALLBACK) {
      EMOJI_FALLBACK = true;
      chatBtn.click();
      setTimeout(function () { EMOJI_FALLBACK = false; chatEmojiToggle(true); }, 420);
      return;
    }
    if (!emojiPlace()) pop.classList.add('hidden');
  } else {
    ['position', 'left', 'right', 'top', 'bottom', 'width', 'height', 'max-height', 'padding-bottom'].forEach(function (k) { pop.style.removeProperty(k); });
    if (pop.__home && pop.parentNode !== pop.__home) { try { pop.__home.appendChild(pop); } catch (e) {} }
  }
}
if ($('chatEmoji')) $('chatEmoji').onclick = function (ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  chatEmojiToggle();
};
document.addEventListener('click', function (ev) {
  var pop = $('chatEmojiPop');
  if (!pop || pop.classList.contains('hidden')) return;
  var t = ev.target;
  if (pop.contains(t) || (t && t.closest && t.closest('#chatEmoji'))) return;
  chatEmojiToggle(false);
});
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape') chatEmojiToggle(false);
});
if ($('chatMic')) $('chatMic').onclick = function () { try { if (typeof startCall === 'function' && !CALL.on) startCall(); } catch (e) {} };
if ($('watchBigPill')) $('watchBigPill').onclick = function () { var b = $('watchFull'); if (b) b.click(); };
if ($('rulesAgree')) $('rulesAgree').onclick = function () { if (!$('rulesAgree').disabled) rulesAgree(); };
if ($('watchDoorCard')) {
  var wdGo = function (ev) { if (ev) ev.preventDefault(); var b = $('watchDoor'); if (b) b.click(); };
  $('watchDoorCard').addEventListener('click', wdGo);
  $('watchDoorCard').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') { ev.preventDefault(); wdGo(); }
  });
}
var WR_MENU_T = 0;
function wrMenuTap(ev) {
  if (ev) { if (ev.preventDefault) ev.preventDefault(); if (ev.stopPropagation) ev.stopPropagation(); }
  var now = Date.now();
  if (now - WR_MENU_T < 320) return;   // the pointerup and the click are one tap
  WR_MENU_T = now;
  var m = $('wrMenu'); if (m) m.classList.toggle('hidden');
}
function wrMenuClose() { var m = $('wrMenu'); if (m) m.classList.add('hidden'); }
if ($('wrMore')) {
  $('wrMore').onclick = wrMenuTap;
  // a phone tap can land as a pointerup with no click behind it; open on either
  $('wrMore').addEventListener('pointerup', function (ev) {
    setTimeout(function () { wrMenuTap(ev); }, 40);
  });
  $('wrMore').addEventListener('touchend', function (ev) {
    setTimeout(function () { wrMenuTap(ev); }, 40);
  }, { passive: true });
}
// the menu's own items answer a tap even when the click never arrives
document.addEventListener('pointerup', function (ev) {
  var b = ev.target && ev.target.closest ? ev.target.closest('#wrMenu .btn') : null;
  if (!b) return;
  setTimeout(function () { if (b && b.onclick) b.click(); }, 0);
});
document.addEventListener('click', function (ev) {
  var m = $('wrMenu');
  if (!m || m.classList.contains('hidden')) return;
  if (Date.now() - WR_MENU_T < 450) return;   // just opened on this same tap
  if (m.contains(ev.target) || (ev.target.closest && ev.target.closest('#wrMore'))) return;
  m.classList.add('hidden');
});
function wrToast(msg) {
  var t = $('wrToast');
  if (!t) return;
  t.textContent = msg;
  t.classList.remove('hidden');
  requestAnimationFrame(function () { t.classList.add('on'); });
  clearTimeout(wrToast.t);
  wrToast.t = setTimeout(function () { t.classList.remove('on'); setTimeout(function () { t.classList.add('hidden'); }, 250); }, 2200);
}
function wrShareLink() { return location.origin + '/#watch/' + S.code; }
function wrShareText() { return 'Qasr El Laab Watch Together: ' + wrShareLink() + '  (room ' + S.code + ')'; }
if ($('wrShareBtn')) $('wrShareBtn').onclick = function () {
  var m = $('wrMenu'); if (m) m.classList.add('hidden');
  var link = wrShareLink(), text = wrShareText();
  if (navigator.share) { navigator.share({ title: 'Qasr El Laab', text: text, url: link }).catch(function () {}); return; }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(function () { wrToast('Link and room code copied'); }, function () { wrToast(link); });
    return;
  }
  wrToast(link);
};
if ($('wrLockBtn')) $('wrLockBtn').onclick = function () {
  var m = $('wrMenu'); if (m) m.classList.add('hidden');
  lockSheetOpen();
};
// the room menu's close and leave use the same endpoints the games rooms use, and the
// watch lobby route does the tearing down the moment the hash goes back to #watch
function wrToLobby() {
  // same teardown the #watch route does, run directly so it never depends on routing timing
  try { watchTeardown(); } catch (e) {}
  try { if (S.es) S.es.close(); } catch (e) {}
  S.code = ''; S.playerId = ''; S.roomGame = '';
  try { localStorage.removeItem('fingers'); } catch (e) {}
  var rv = $('roomView'); if (rv) rv.classList.add('hidden');
  var lb = $('watchLobby'); if (lb) lb.classList.remove('hidden');
  document.body.classList.remove('watchroom'); document.body.classList.add('watchlobby');
  try { if (location.hash !== '#watch') location.hash = '#watch'; } catch (e) {}
}
if ($('wrCloseBtn')) $('wrCloseBtn').onclick = function () {
  var m = $('wrMenu'); if (m) m.classList.add('hidden');
  if (!confirm(ccT('Close this room for everyone?', '\u062a\u0633\u0643\u0651\u0631 \u0627\u0644\u063a\u0631\u0641\u0629 \u0639\u0644\u0649 \u0627\u0644\u0643\u0644\u061f'))) return;
  post('/api/close', { code: S.code, playerId: S.playerId }).then(function () { dropRoom(S.code); wrToLobby(); }).catch(function () {});
};
if ($('wrLeaveBtn')) $('wrLeaveBtn').onclick = function () {
  var m = $('wrMenu'); if (m) m.classList.add('hidden');
  if (!confirm(ccT('Leave this room? It stays open for everyone else.', '\u062a\u0637\u0644\u0639 \u0645\u0646 \u0627\u0644\u063a\u0631\u0641\u0629\u061f \u0628\u062a\u0636\u0644 \u0645\u0641\u062a\u0648\u062d\u0629 \u0644\u0644\u0628\u0627\u0642\u064a\u0646.'))) return;
  post('/api/room/leave', { code: S.code, playerId: S.playerId }).then(function () { dropRoom(S.code); wrToLobby(); }).catch(function () { wrToLobby(); });
};
if ($('rulesList')) $('rulesList').addEventListener('scroll', function () { rulesScrollCheck(); rulesArm(); });
if ($('rulesGate')) {
  ['wheel', 'touchmove', 'keydown'].forEach(function (ev) {
    $('rulesGate').addEventListener(ev, function () { rulesArm(); }, { passive: true });
  });
}
if ($('rulesBack')) $('rulesBack').onclick = function () { RULES_DISMISSED = true; var g = $('rulesGate'); if (g) g.classList.add('hidden'); };
if ($('wrBack')) $('wrBack').onclick = function () {
  if (document.body.classList.contains('watchsheet')) { document.body.classList.remove('watchsheet'); return; }
  var h = $('homeBtn'); if (h) h.click();
};
$('chatInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') sendChat(); });
$('chatInput').addEventListener('input', function () { document.body.classList.toggle('chattyping', !!this.value.trim()); });
$('chatInput').addEventListener('focus', function () { $('chatUnread').classList.add('hidden'); });

function remember() {
  try { localStorage.setItem('fingers', JSON.stringify({ code: S.code, playerId: S.playerId, avatar: S.avatar })); } catch (e) {}
}

// no name yet: say so where it can be seen, and take them to the field. The old
// message went into a box on a page that is not on screen, so nothing appeared to happen.
function askNameFirst() {
  try {
    if (window.NOTIFY && NOTIFY.info) {
      NOTIFY.info(
        (typeof ccT === 'function') ? ccT('Your name first', '\u0627\u0633\u0645\u0643 \u0623\u0648\u0644') : 'Your name first',
        (typeof ccT === 'function') ? ccT('Everyone in the room sees your name. Type one, then press Create.', '\u0643\u0644 \u0627\u0644\u063a\u0631\u0641\u0629 \u0628\u062a\u0634\u0648\u0641 \u0627\u0633\u0645\u0643. \u0627\u0643\u062a\u0628 \u0627\u0633\u0645\u060c \u0648\u0628\u0639\u062f\u064a\u0646 \u0627\u0636\u063a\u0637 \u0623\u0646\u0634\u0626.') : 'Everyone in the room sees your name. Type one, then press Create.'
      );
    }
  } catch (e) {}
  try { if (window.dhOpenMe) window.dhOpenMe(); } catch (e) {}
  setTimeout(function () {
    var f = document.getElementById('name');
    if (f) { try { f.focus(); f.scrollIntoView({ block: 'center' }); } catch (e) {} }
  }, 260);
}
$('createBtn').onclick = function () {
  var n = $('name').value.trim();
  if (!n) { try { $('err').textContent = 'Type a name first.'; } catch (e) {} askNameFirst(); return; }
  if (!storedDob()) { needAge(function () { $('createBtn').click(); }); return; }
  $('err').textContent = '';
  var roomName = $('roomName').value.trim();
  // a watch room started from its own lobby is listed on that lobby, so it is public by default
  var isPublic = (GAME === 'watch') ? true : CREATE_PUBLIC;
  post('/api/create', { dob: storedDob(), device: deviceId(), name: n, avatar: S.avatar, photo: S.photo, lang: LANG, pin: (typeof CREATE_PIN === 'string' ? CREATE_PIN : ''), roomName: roomName, public: isPublic, game: GAME,
    stake: (typeof window.dhRoomStake === 'number' ? window.dhRoomStake : (typeof window.dhStake === 'function' ? window.dhStake() : 5)), chapter: GAME === 'escape' ? CHAPTER : '', mature: GAME === 'tod' ? MATURE : false, category: GAME === 'tod' ? 'popular' : CATEGORY, custom: savedFor(GAME) }).then(function (r) {
    if (!r.ok) {
      if (r.body && r.body.needAge) { needAge(function () { $('createBtn').click(); }); return; }
      $('err').textContent = r.body.error || 'Could not create the room.'; return;
    }
    S.code = r.body.code; S.playerId = r.body.playerId; S.name = n; S.pin = '';
    S.roomGame = r.body.game || GAME;
    S.roomGame = (r.body && r.body.game) || S.roomGame;
    history.replaceState(null, '', (String(S.roomGame || '') === 'watch') ? ('/#watch/' + S.code) : ('?room=' + S.code));
    remember();
    rememberRoom(S.code, roomName || (n + "'s room"), 'host', GAME, GAME === 'tod' ? MATURE : false, GAME === 'watch' ? 'Watch together' : GAME === 'tod' ? 'Truth or Dare' : GAME === 'escape' ? ('Escape \u00b7 ' + ((CHAPTER_META.filter(function (c) { return c.id === CHAPTER; })[0] || {}).title || 'Escape')) : CATS[CATEGORY].label);
    connect();
  });
};

function startWatchRoom() {
  var err = $('pickWatchErr');
  if (err) err.textContent = '';
  setGame('watch');
  if (!$('name').value.trim()) {
    if (err) err.textContent = ccT('Type a name first.', 'اكتب اسمك اول.');
    $('name').focus();
    return;
  }
  $('createBtn').click();
}
// Watch Together is its own door and its own screen: the games never lead into it and it never
// leads into a game. Its lobby lists watch rooms only.
function watchTeardown() {
  try { if (CALL.on) endCall(); } catch (e) {}
  try { if (W.p && W.p.destroy) W.p.destroy(); } catch (e) {}
  W.p = null; W.ready = false; W.video = ''; W.seenRev = 0;
}
function watchRoute() {
  var h = location.hash || '';
  var on = h.indexOf('#watch') === 0;
  // a watch link must not be swallowed by a game room this phone was still in
  if (on && S.code && S.roomGame !== 'watch') {
    // the phone was still sitting in a game room: drop it and boot again straight into the
    // watch lobby, so no game socket or state can follow us in
    try { if (S.es) S.es.close(); } catch (e) {}
    try { localStorage.removeItem('fingers'); } catch (e) {}
    S.code = ''; S.playerId = ''; S.roomGame = '';
    if (!window.__watchRebooted) { window.__watchRebooted = 1; location.replace('/' + h); return; }
  }
  // #watch/CODE is the shareable link for a watch room
  var deep = (h.indexOf('#watch/') === 0) ? h.slice(7).toUpperCase() : '';
  var lb = $('watchLobby');
  if (lb) lb.classList.toggle('hidden', !(on && !S.code));
  // the lobby's own buttons are the only ones: the home screen's fixed bar would repeat them
  document.body.classList.toggle('watchlobby', !!(on && !S.code));
  var jv = $('joinView');
  if (jv && !S.code) jv.classList.toggle('hidden', on);
  if (on && !S.code) {
    if (deep && $('watchCode')) $('watchCode').value = deep;
    watchRoomsLoad();
  } else if (S.code && S.roomGame === 'watch' && !on) {
    // leaving a watch room by any route tears the call and the player down and puts the
    // person back on the watch lobby, never in a room with no picture
    watchTeardown();
    try { if (S.es) S.es.close(); } catch (e) {}
    S.code = ''; S.playerId = '';
    try { localStorage.removeItem('fingers'); } catch (e) {}
    var rv2 = $('roomView'); if (rv2) rv2.classList.add('hidden');
    var lb2 = $('watchLobby'); if (lb2) lb2.classList.remove('hidden');
    document.body.classList.remove('watchroom');
    document.body.classList.add('watchlobby');
  }
}
function watchRoomsLoad() {
  var box = $('watchRooms');
  if (!box) return;
  fetch('/api/watch/list', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
    var rooms = (j && j.rooms) || [];
    box.innerHTML = '';
    if ($('watchRoomsEmpty')) $('watchRoomsEmpty').classList.toggle('hidden', rooms.length > 0);
    rooms.forEach(function (r) {
      var row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:10px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)';
      var nm = document.createElement('div');
      nm.style.cssText = 'flex:1;min-width:0;font-size:13px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
      nm.textContent = (r.name || 'Watch room') + ' · ' + r.players + (r.players === 1 ? ' person' : ' people');
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn primary'; b.textContent = 'Join';
      b.style.cssText = 'padding:8px 14px;font-size:13px';
      b.onclick = function () { $('watchCode').value = r.code; $('watchJoin').click(); };
      row.appendChild(nm); row.appendChild(b);
      box.appendChild(row);
    });
  }).catch(function () {});
}
$('watchDoor').onclick = function () { location.hash = '#watch'; };
$('watchLobbyBack').onclick = function () { location.hash = ''; };
$('watchStart').onclick = function () {
  var nm = ($('watchName').value || '').trim();
  if (!nm) { $('watchLobbyErr').textContent = ccT('Type a name first.', 'اكتب اسمك اول.'); $('watchName').focus(); return; }
  $('watchLobbyErr').textContent = '';
  $('name').value = nm;
  setGame('watch');
  $('createBtn').click();
};
$('watchJoin').onclick = function () {
  var nm = ($('watchName').value || '').trim();
  var raw = ($('watchCode').value || '').trim();
  var cd = raw.toUpperCase();
  // a pasted invite link joins exactly like the bare code
  var mm = raw.match(/[?&]room=([A-Za-z0-9]+)/) || raw.match(/#watch\/([A-Za-z0-9]+)/);
  if (mm) cd = mm[1].toUpperCase();
  if (!nm) { $('watchLobbyErr').textContent = ccT('Type a name first.', 'اكتب اسمك اول.'); $('watchName').focus(); return; }
  if (cd.length < 4) { $('watchLobbyErr').textContent = ccT('Type the room code.', 'اكتب كود الغرفة.'); return; }
  $('watchLobbyErr').textContent = '';
  $('name').value = nm; $('code').value = cd;
  $('joinBtn').click();
};
window.addEventListener('hashchange', function () { watchRoute(); });
setTimeout(watchRoute, 0);
$('joinBtn').onclick = function () {
  var n = $('name').value.trim();
  var raw = $('code').value.trim();
  var c = raw.toUpperCase();
  var m = raw.match(/[?&]room=([A-Za-z0-9]+)/);
  if (m) c = m[1].toUpperCase();
  if (!n) { $('err').textContent = 'Type a name first.'; return; }
  if (c.length < 4) { $('err').textContent = 'Paste the invite link or the room id.'; return; }
  if (!storedDob()) { needAge(function () { $('joinBtn').click(); }); return; }
  $('err').textContent = '';
  post('/api/join', { dob: storedDob(), device: deviceId(), code: c, name: n, avatar: S.avatar, photo: S.photo, lang: LANG, pin: $('joinPin').value.trim() }).then(function (r) {
    if (!r.ok) {
      if (r.body && r.body.needAge) { needAge(function () { $('joinBtn').click(); }); return; }
      if (r.body && r.body.needsPin) {
        $('joinPinWrap').classList.remove('hidden');
        $('joinPinNote').textContent = r.body.error === 'wrong pin' ? 'Wrong PIN for that room. Try again.' : 'This room needs its PIN.';
        $('err').textContent = '';
        $('joinPin').focus();
        return;
      }
      $('err').textContent = r.body.error || 'Could not join.';
      return;
    }
    S.code = r.body.code; S.playerId = r.body.playerId; S.name = n;
    $('joinPinWrap').classList.add('hidden');
    $('joinPin').value = '';
    S.roomGame = (r.body && r.body.game) || S.roomGame;
    history.replaceState(null, '', (String(S.roomGame || '') === 'watch' || (location.hash || '').indexOf('#watch') === 0) ? ('/#watch/' + S.code) : ('?room=' + S.code));
    remember();
    rememberRoom(S.code, r.body.roomName || ('Room ' + String(S.code).slice(0, 6)), 'joined', r.body.game || 'nhie', !!r.body.mature, r.body.categoryLabel || '');
    connect();
  });
};

function answer(a) {
  if (!S.code) return;
  post('/api/answer', { code: S.code, playerId: S.playerId, answer: a }).then(function () {
    if (navigator.vibrate) navigator.vibrate(8);
  });
}
$('yesBtn').onclick = function () { answer('have'); };
$('noBtn').onclick = function () { answer('not'); };
$('nextBtn').onclick = function () {
  if (S.state && S.state.done) { S.resClosed = false; $('resultView').classList.remove('hidden'); return; }
  post('/api/next', { code: S.code, playerId: S.playerId });
};
$('skipBtn').onclick = function () { post('/api/skip', { code: S.code, playerId: S.playerId }); };
$('truthBtn').onclick = function () { post('/api/pick', { code: S.code, playerId: S.playerId, kind: 'truth' }); };
$('dareBtn').onclick = function () { post('/api/pick', { code: S.code, playerId: S.playerId, kind: 'dare' }); };
function usePhotoFile(f) {
  if (!f) return;
  var reader = new FileReader();
  reader.onload = function () {
    stylise(reader.result, 160).then(function (out) {
      if (!out) return;
      S.photo = out;
      try { localStorage.setItem('fingers-photo', out); } catch (err) {}
      showSelfie();
    });
  };
  reader.readAsDataURL(f);
}
$('selfieBtn').onclick = function () { $('selfieInput').click(); };
$('galleryBtn').onclick = function () { $('galleryInput').click(); };
$('selfieInput').addEventListener('change', function (e) { usePhotoFile(e.target.files && e.target.files[0]); });
$('galleryInput').addEventListener('change', function (e) { usePhotoFile(e.target.files && e.target.files[0]); });
$('selfieClear').onclick = function () {
  S.photo = null;
  try { localStorage.removeItem('fingers-photo'); } catch (e) {}
  showSelfie();
};

$('copyBtn').onclick = function () {
  var link = location.origin + '/?room=' + S.code;
  var text = 'Qasr El Laab: ' + link + '  (room ' + S.code + ')';
  if (navigator.share) { navigator.share({ title: 'Qasr El Laab', text: text, url: link }).catch(function () {}); return; }
  if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
    navigator.share({ title: 'Qasr El Laab', text: 'Join my room', url: text }).catch(function () {});
    return;
  }
  if (navigator.clipboard) { navigator.clipboard.writeText(text).then(function () { $('copyBtn').classList.add('on'); setTimeout(function () { $('copyBtn').classList.remove('on'); }, 1600); }); }
};

var CALL = { on: false, local: null, peers: {}, muted: false, camOff: false };
function callIcon(kind) {
  var base = 'width:15px;height:15px;flex:0 0 auto';
  if (kind === 'expand' || kind === 'shrink') {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" style="' + base + ';fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round">' +
      (kind === 'expand' ? '<path d="M4 9V4h5"/><path d="M20 15v5h-5"/><path d="M4 4l6 6"/><path d="M20 20l-6-6"/>'
                         : '<path d="M9 4v5H4"/><path d="M15 20v-5h5"/><path d="M14 10l6-6"/><path d="M10 14l-6 6"/>') + '</svg>';
  }
  if (kind === 'mic' || kind === 'mic-off') {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" style="' + base + ';fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round">' +
      '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/>' +
      (kind === 'mic-off' ? '<path d="M4 4l16 16"/>' : '') + '</svg>';
  }
  return '<svg viewBox="0 0 24 24" aria-hidden="true" style="' + base + ';fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round">' +
    '<rect x="3" y="7" width="12" height="10" rx="2.5"/><path d="M15 11.5l5.5-3.2v7.4L15 12.5"/>' +
    (kind === 'cam-off' ? '<path d="M3.5 4.5l17 15"/>' : '') + '</svg>';
}
function callLabels() {
  if (typeof callPaint === 'function') callPaint();
  if (typeof watchFloatTick === 'function') setTimeout(watchFloatTick, 0);
  var m = $('micBtn'), c = $('camBtn');
  if (m) m.innerHTML = callIcon(CALL.muted ? 'mic-off' : 'mic') + '<span>' + (CALL.muted ? 'Mic off' : 'Mic on') + '</span>';
  if (c) c.innerHTML = callIcon(CALL.camOff ? 'cam-off' : 'cam') + '<span>' + (CALL.camOff ? 'Camera off' : 'Camera on') + '</span>';
  var f = $('fsBtn');
  if (f) {
    var zoomed = !!document.querySelector('.zoomed-tile');
    f.innerHTML = callIcon(zoomed ? 'shrink' : 'expand') + '<span>' + (zoomed ? 'Shrink' : 'Full screen') + '</span>';
    f.setAttribute('aria-pressed', zoomed ? 'true' : 'false');
  }
}
function callStatus(t) { var el = $('callStatus'); if (el) el.textContent = t; }
function callNote(t) {
  var n = $('callNote');
  if (!n) return;
  n.textContent = t || '';
  n.classList.toggle('hidden', !t);
}

function rtcConfig() {
  return { iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'turn:global.relay.metered.ca:80', username: '84bccc0a8466ee8dfccf7ba2', credential: '1nx/zcwAzlb9Yswb' },
    { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: '84bccc0a8466ee8dfccf7ba2', credential: '1nx/zcwAzlb9Yswb' },
    { urls: 'turn:global.relay.metered.ca:443', username: '84bccc0a8466ee8dfccf7ba2', credential: '1nx/zcwAzlb9Yswb' },
    { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: '84bccc0a8466ee8dfccf7ba2', credential: '1nx/zcwAzlb9Yswb' }
  ] };
}

function makeVideo(isLocal) {
  var v = document.createElement('video');
  // iOS Safari only renders a live stream inline when all of these are set before the stream arrives
  v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
  v.setAttribute('autoplay', ''); v.setAttribute('muted', ''); v.setAttribute('disablepictureinpicture', '');
  v.playsInline = true; v.webkitPlaysInline = true; v.autoplay = true; v.controls = false;
  v.muted = !!isLocal;
  v.style.cssText = 'width:100%;height:100%;object-fit:cover;background:#000';
  return v;
}
// start playback, and if the platform refuses to start it with sound, start it silent and offer a tap
function playVideo(video, isLocal, wrap) {
  var start = function () {
    if (!video.srcObject) return;
    var p = video.play();
    if (!p || !p.catch) return;
    p.catch(function () {
      video.muted = true;
      var q = video.play();
      if (q && q.catch) q.catch(function () {});
      if (!isLocal) soundChip(wrap, video);
    });
  };
  if (video.readyState >= 1) start();
  else {
    video.addEventListener('loadedmetadata', start, { once: true });
    setTimeout(start, 900);
  }
}
function soundChip(wrap, video) {
  if (!wrap || wrap.querySelector('.sndchip')) return;
  var b = document.createElement('button');
  b.type = 'button'; b.className = 'sndchip';
  b.textContent = 'Tap for sound';
  b.setAttribute('aria-label', 'Turn the sound on');
  b.style.cssText = 'position:absolute;inset-inline-start:3px;bottom:16px;z-index:2;font-size:9px;font-weight:800;padding:2px 5px;border-radius:6px;border:1px solid rgba(255,255,255,.3);background:rgba(20,16,34,.92);color:#ffd166';
  b.onclick = function (ev) {
    ev.stopPropagation();
    video.muted = false;
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
    b.remove();
  };
  wrap.appendChild(b);
}
function addTile(pid, label, stream, isLocal) {
  var id = 'tile-' + pid;
  var wrap = document.getElementById(id);
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = id;
    wrap.style.cssText = 'position:relative;flex:0 0 auto;width:64px;height:48px;border-radius:10px;overflow:hidden;background:#0b0714;border:1px solid rgba(255,255,255,.12)';
    var v = makeVideo(isLocal);
    var lab = document.createElement('div');
    lab.textContent = label;
    lab.style.cssText = 'position:absolute;left:4px;bottom:3px;font-size:10px;font-weight:800;background:rgba(0,0,0,.5);padding:1px 5px;border-radius:6px';
    wrap.appendChild(v); wrap.appendChild(lab);
    wrap.onclick = function (ev) {
      callTileShow(pid);
      // in the room's own row a tap is only ever "show me the controls for this tile";
      // the big and full-screen behaviour stays exactly as it was in the floating strip
      if ($('callStrip') && !$('callStrip').classList.contains('floatcall')) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        return;
      }
      if (CALL_DRAG_MOVED) { if (ev && ev.stopPropagation) ev.stopPropagation(); return; }
      if ($('callStrip') && $('callStrip').classList.contains('floatcall')) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        // one tap features this video, a second tap puts it back; your own tile also
        // brings the controls out
        if (pid === S.playerId) callTileShow(pid);
        featureTile(pid);
        return;
      }
      toggleZoom(pid);
    };
    $('callStrip').appendChild(wrap);
  }
  var video = wrap.querySelector('video');
  if (stream && video.srcObject !== stream) {
    video.srcObject = stream;
    var vt = stream.getVideoTracks()[0];
    if (vt) {
      vt.onunmute = function () { try { video.play(); } catch (e) {} };
      vt.onended = function () { try { video.play(); } catch (e) {} };
    }
    playVideo(video, isLocal, wrap);
  } else if (stream && video.paused) playVideo(video, isLocal, wrap);
  return wrap;
}
// if a remote camera goes quiet while its track is still live, nudge it back
setInterval(function () {
  // the call icon always shows what the call is actually doing, whichever path ended it
  if (typeof callPaint === 'function') callPaint();
  if (typeof CALL === 'undefined' || !CALL.on) return;
  Object.keys(CALL.peers || {}).forEach(function (pid) {
    var w = document.getElementById('tile-' + pid);
    if (!w) return;
    var v = w.querySelector('video');
    if (!v || !v.srcObject) return;
    var live = false;
    try { live = v.srcObject.getVideoTracks().some(function (t) { return t.readyState === 'live'; }); } catch (e) {}
    if (!live) return;
    if (v.paused || v.readyState < 2) { try { v.play(); } catch (e) {} }
  });
}, 2500);

var TILE_CSS = 'position:relative;flex:0 0 auto;width:64px;height:48px;border-radius:10px;overflow:hidden;background:#0b0714;border:1px solid rgba(255,255,255,.12)';
var CC_FEATURED = null;
// like Discord: one thing gets the big view - a partner's video, your own video, or the movie -
// and everything else stays small in the strip, one tap away from being featured instead
function featureTile(pid) {
  var z = document.querySelector('.zoomed-tile');
  if (z) {
    var zid = String(z.id || '').replace('tile-', '');
    unzoom(z);
    if (!pid || zid === String(pid)) { CC_FEATURED = null; callLabels(); return; }
  }
  if (!pid) { CC_FEATURED = null; callLabels(); return; }
  if (typeof WATCH_ZOOM !== 'undefined' && WATCH_ZOOM && typeof watchZoom === 'function') watchZoom(false);
  CC_FEATURED = String(pid);
  toggleZoom(pid);
  callLabels();
}
function toggleZoom(pid) {
  var wrap = document.getElementById('tile-' + pid);
  if (!wrap) return;
  var was = wrap.classList.contains('zoomed-tile');
  var zoomed = document.querySelectorAll('.zoomed-tile');
  [].forEach.call(zoomed, function (w) { unzoom(w); });
  if (was) return;
  wrap.classList.add('zoomed-tile');
  wrap.style.cssText = 'position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));height:60vh;z-index:70;border-radius:18px;overflow:hidden;background:#000;border:1px solid rgba(255,255,255,.22);box-shadow:0 24px 70px rgba(0,0,0,.65)';
  document.body.appendChild(wrap);
  $('zoomBack').classList.remove('hidden');
  if (typeof callLabels === 'function') callLabels();
}
function unzoom(wrap) {
  wrap.classList.remove('zoomed-tile');
  wrap.style.cssText = TILE_CSS;
  $('callStrip').appendChild(wrap);
  if (!document.querySelectorAll('.zoomed-tile').length) $('zoomBack').classList.add('hidden');
  if (typeof callLabels === 'function') callLabels();
}
function watchIsPlaying() {
  // the call floats over the movie whenever a movie is on the stage, playing or paused
  var w = (S.state && S.state.watch) || {};
  var v = $('watchLocalVideo');
  var localOn = !!(v && v.style.display !== 'none');
  return !!(w.video || w.direct || w.local || localOn);
}
function callFloat(on) {
  var strip = $('callStrip'), bar = $('callBar');
  if (!strip || !bar) return;
  // in a watch room the call controls belong in the sheet behind the header control,
  // and the people tiles stay in the column: nothing floats over the video
  if (document.body.classList.contains('watchroom')) {
    var ws = $('watchSheet');
    if (ws && bar.parentNode !== ws) ws.appendChild(bar);
    // small: the people sit in the column under the video. big and full: the video covers
    // the column, so the call becomes the same draggable 132 square a game room uses.
    strip.classList.remove('floatcall');
    var wz0 = document.body.classList.contains('watchzoom');
    document.body.classList.toggle('callview', !!(wz0 && typeof CALL !== 'undefined' && CALL.on));
    if (wz0 && typeof CALL !== 'undefined' && CALL.on) setTimeout(function () { if (window.callSquareClean) window.callSquareClean(); if (!document.body.classList.contains('callfull') && window.callSquarePlace) window.callSquarePlace(); }, 60);
    var rv0 = $('roomView');
    if (rv0) rv0.classList.remove('callbig');
    return;
  }
  if (on) {
    if (bar.parentNode !== strip) strip.appendChild(bar);
    strip.classList.add('floatcall');
    callCornerSet(callCornerGet());
  } else {
    if (bar.parentNode === strip && strip.parentNode) strip.parentNode.insertBefore(bar, strip.nextSibling);
    strip.classList.remove('floatcall');
    var rv = $('roomView');
    if (rv) rv.classList.remove('callbig');
  }
}
function toggleCallBig() {
  var rv = $('roomView');
  if (!rv || !rv.classList.contains('watchplaying')) return;
  rv.classList.toggle('callbig');
}

// ---- the movie goes full screen on a tap, with the call still on top ----
var WATCH_ZOOM = false;
var WATCH_CHROME_T = 0;
function watchChromeShow() {
  document.body.classList.remove('chrome-hidden');
  clearTimeout(WATCH_CHROME_T);
  if (WATCH_ZOOM) WATCH_CHROME_T = setTimeout(function () { if (WATCH_ZOOM) document.body.classList.add('chrome-hidden'); }, 3000);
}
function watchChromeHide() {
  clearTimeout(WATCH_CHROME_T);
  document.body.classList.add('chrome-hidden');
}
function watchChromeToggle() {
  if (document.body.classList.contains('chrome-hidden')) watchChromeShow();
  else watchChromeHide();
}
function watchZoom(on) {
  var stage = $('watchStage');
  if (!stage) return;
  if (!on) document.body.classList.remove('watchfull');
  if (on) { var zt = document.querySelector('.zoomed-tile'); if (zt) { unzoom(zt); CC_FEATURED = null; } }
  WATCH_ZOOM = !!on;
  document.body.classList.toggle('watchzoom', WATCH_ZOOM);
  // lift the camera panel out of the room layout while the movie is full screen,
  // so nothing in the room's own stacking order can paint over it
  // anything outside the full-screen element is not painted at all, so the control row
  // and the strip both move inside the stage while it is full screen
  var toolsEl = $('watchTools');
  if (toolsEl) {
    if (WATCH_ZOOM && toolsEl.parentNode !== stage) {
      toolsEl.__home = toolsEl.parentNode;
      toolsEl.__next = toolsEl.nextSibling;
      stage.appendChild(toolsEl);
    } else if (!WATCH_ZOOM && toolsEl.__home) {
      toolsEl.__home.insertBefore(toolsEl, toolsEl.__next || null);
      toolsEl.__home = null;
    }
  }
  var strip = $('callStrip');
  if (strip && strip.parentNode !== document.body) document.body.appendChild(strip);
  if (WATCH_ZOOM) watchChromeShow(); else { clearTimeout(WATCH_CHROME_T); document.body.classList.remove('chrome-hidden'); }
  try {
    // the movie is enlarged with CSS, inside the page, not with the browser's fullscreen
    // element: nothing outside a native fullscreen element can paint, and the call has to
    if (!WATCH_ZOOM && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  } catch (e) {}
  if (typeof watchFloatTick === 'function') setTimeout(watchFloatTick, 0);
}
document.addEventListener('fullscreenchange', function () {
  // the browser can drop full screen on its own (a rotation, a call, a system gesture);
  // put the chrome and the strip back where they belong instead of leaving them inside the stage
  if (!document.fullscreenElement && WATCH_ZOOM) watchZoom(false);
});
document.addEventListener('click', function (ev) {
  var t = ev.target;
  if (!t || !t.closest) return;
  if (t.closest('#watchZoomClose')) { watchZoom(false); return; }
  if (t.closest('#watchSound')) { watchChromeShow(); return; }
  if (t.closest('#watchTools')) { watchChromeShow(); return; }
  if (t.closest('#watchCCMenu')) { watchChromeShow(); return; }
  var stage = t.closest('#watchStage');
  if (!stage) return;
  // one tap on the movie shows the transport and the call controls, another hides them.
  // the size never changes from a tap: full screen has its own button
  if (t.closest('iframe') || t.closest('#watchTap') || stage) { watchChromeToggle(); return; }
});

// ---- the call panel can be dragged to any corner, and stays there ----
var CALL_CORNER_KEY = 'fingers-callcorner';
var CALL_CORNERS = ['call-tl', 'call-tr', 'call-bl', 'call-br'];
var CALL_DRAG_MOVED = false;
function callCornerGet() {
  try { var v = localStorage.getItem(CALL_CORNER_KEY); if (v && CALL_CORNERS.indexOf(v) > -1) return v; } catch (e) {}
  return 'call-tr';
}
function callCornerSet(c) {
  var strip = $('callStrip');
  if (!strip) return;
  CALL_CORNERS.forEach(function (k) { strip.classList.toggle(k, k === c); });
  try { localStorage.setItem(CALL_CORNER_KEY, c); } catch (e) {}
}
// the call strip is dragged and dropped anywhere on the screen, not parked in a corner
var CALL_POS_KEY = 'fingers-call-pos';
function callPosGet() {
  try { var v = JSON.parse(localStorage.getItem(CALL_POS_KEY) || 'null'); return (v && typeof v.left === 'number' && typeof v.top === 'number') ? v : null; } catch (e) { return null; }
}
function callPosSet(l, t) {
  try { localStorage.setItem(CALL_POS_KEY, JSON.stringify({ left: Math.round(l), top: Math.round(t) })); } catch (e) {}
}
function callPosApply() {
  var st = $('callStrip');
  if (!st || !st.classList.contains('floatcall')) return;
  // in Big and Full the call is a docked row under the movie, not a floating panel:
  // a saved corner position must never pull it back over the picture
  if (document.body.classList.contains('watchzoom') && !document.body.classList.contains('callview')) {
    ['left', 'top', 'right', 'bottom'].forEach(function (k) { st.style.removeProperty(k); });
    return;
  }
  var p = callPosGet();
  if (p) { st.style.setProperty('left', p.left + 'px', 'important'); st.style.setProperty('top', p.top + 'px', 'important'); }
  var r = st.getBoundingClientRect();
  var maxL = Math.max(8, window.innerWidth - r.width - 8);
  var maxT = Math.max(8, window.innerHeight - r.height - 8);
  var l = Math.min(Math.max(8, r.left), maxL), t = Math.min(Math.max(8, r.top), maxT);
  CALL_CORNERS.forEach(function (k) { st.classList.remove(k); });
  st.style.setProperty('left', l + 'px', 'important');
  st.style.setProperty('top', t + 'px', 'important');
  st.style.setProperty('right', 'auto', 'important');
  st.style.setProperty('bottom', 'auto', 'important');
  return { left: l, top: t };
}
// a tap on empty space puts the call back to thumbnails
document.addEventListener('click', function (ev) {
  if (!CALL.on) return;
  if (document.body.classList.contains('watchroom')) return;   // the movie takes the tap
  var t = ev.target;
  if (t && t.closest && (t.closest('#callStrip') || t.closest('#callBar'))) return;
  callTileHide();
});
(function callDragInit() {
  var strip = $('callStrip');
  if (!strip) return;
  callCornerSet(callCornerGet());
  setTimeout(callPosApply, 0);
  setTimeout(callPosApply, 600);
  window.addEventListener('resize', function () { if (callPosGet()) callPosApply(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { if (callPosGet()) callPosApply(); if (window.watchFullBox) window.watchFullBox(); if (window.watchRotSync) window.watchRotSync(); if (window.callSquarePlace) window.callSquarePlace(); }, 250); });
  window.addEventListener('resize', function () { if (window.watchFullBox && document.body.classList.contains('watchfull')) window.watchFullBox(); });
  var down = null, moved = false;
  strip.addEventListener('pointerdown', function (ev) {
    if (!strip.classList.contains('floatcall')) return;
    if (ev.target && ev.target.closest && ev.target.closest('#callBar')) return;
    down = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
    moved = false;
  });
  strip.addEventListener('pointermove', function (ev) {
    if (!down || ev.pointerId !== down.id) return;
    var dx = ev.clientX - down.x, dy = ev.clientY - down.y;
    if (!moved && Math.abs(dx) + Math.abs(dy) < 8) return;
    if (!moved) { try { strip.setPointerCapture(down.id); } catch (e) {} }
    moved = true;
    strip.classList.add('dragging');
    strip.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  });
  function finish(ev) {
    if (!down) return;
    var wasMoved = moved;
    try { if (ev && ev.pointerId !== undefined) strip.releasePointerCapture(ev.pointerId); } catch (e) {}
    down = null; moved = false;
    strip.classList.remove('dragging');
    // read where the finger actually left it, before the drag offset is cleared
    var dropped = strip.getBoundingClientRect();
    strip.style.transform = '';
    if (!wasMoved) return;
    callPosSet(dropped.left, dropped.top);
    callPosApply();                   // keep the exact spot it was dropped, clamped to the screen
    CALL_DRAG_MOVED = true;
    setTimeout(function () { CALL_DRAG_MOVED = false; }, 350);
  }
  strip.addEventListener('pointerup', finish);
  strip.addEventListener('pointercancel', finish);
})();
// Full on a portrait phone turns the stage ninety degrees so a 16:9 picture fills the
// screen. The size row and the transport row must not turn with it: they go back out of
// the stage while it is turned, and back in when the phone is held sideways again.
// Full is the window: the stage takes the whole screen and the player is sized to it, in
// inline styles so no other rule can shrink it back. A portrait phone turns the stage
// ninety degrees so a 16:9 picture fills the screen; landscape uses the stage as it is.
function watchFullBox() {
  var st = $('watchStage'), yt = $('ytPlayer');
  if (!st) return;
  var on = document.body.classList.contains('watchroom') && document.body.classList.contains('watchzoom') &&
    document.body.classList.contains('watchfull');
  var keys = ['width', 'height', 'left', 'top', 'right', 'bottom', 'transform', 'position', 'margin', 'inset'];
  var ykeys = ['width', 'height', 'left', 'top', 'right', 'bottom', 'transform', 'position', 'margin', 'inset', 'aspect-ratio'];
  if (!on) {
    keys.forEach(function (k) { st.style.removeProperty(k); });
    if (yt) ykeys.forEach(function (k) { yt.style.removeProperty(k); });
    return;
  }
  var W = window.innerWidth, H = window.innerHeight, portrait = H > W;
  st.style.setProperty('position', 'fixed', 'important');
  st.style.setProperty('margin', '0', 'important');
  if (portrait) {
    st.style.setProperty('left', '50%', 'important');
    st.style.setProperty('top', '50%', 'important');
    st.style.setProperty('right', 'auto', 'important');
    st.style.setProperty('bottom', 'auto', 'important');
    st.style.setProperty('width', H + 'px', 'important');
    st.style.setProperty('height', W + 'px', 'important');
    st.style.setProperty('transform', 'translate(-50%,-50%) rotate(90deg)', 'important');
  } else {
    st.style.setProperty('left', '0', 'important');
    st.style.setProperty('top', '0', 'important');
    st.style.setProperty('right', '0', 'important');
    st.style.setProperty('bottom', '0', 'important');
    st.style.setProperty('width', W + 'px', 'important');
    st.style.setProperty('height', H + 'px', 'important');
    st.style.setProperty('transform', 'none', 'important');
  }
  if (yt) {
    yt.style.setProperty('position', 'absolute', 'important');
    yt.style.setProperty('left', '0', 'important');
    yt.style.setProperty('top', '0', 'important');
    yt.style.setProperty('right', 'auto', 'important');
    yt.style.setProperty('bottom', 'auto', 'important');
    yt.style.setProperty('margin', '0', 'important');
    yt.style.setProperty('aspect-ratio', 'auto', 'important');
    if (portrait) {
      // in stage coordinates the stage is H wide and W tall: a 16:9 picture fills the height
      var ph = W, pw = Math.round(W * 16 / 9);
      yt.style.setProperty('width', pw + 'px', 'important');
      yt.style.setProperty('height', ph + 'px', 'important');
      yt.style.setProperty('left', Math.round((H - pw) / 2) + 'px', 'important');
      yt.style.setProperty('top', '0', 'important');
      yt.style.setProperty('transform', 'none', 'important');
    } else {
      yt.style.setProperty('width', '100%', 'important');
      yt.style.setProperty('height', '100%', 'important');
      yt.style.setProperty('transform', 'none', 'important');
    }
  }
  if (typeof watchFitPlayer === 'function') { setTimeout(watchFitPlayer, 60); setTimeout(watchFitPlayer, 420); }
}
window.watchFullBox = watchFullBox;
function watchRotSync() {
  var tools = $('watchTools'), stage = $('watchStage');
  if (!tools || !stage) return;
  var rot = document.body.classList.contains('watchroom') && document.body.classList.contains('watchzoom') &&
    document.body.classList.contains('watchfull') && window.innerHeight > window.innerWidth;
  if (rot) {
    if (!tools.__rotHome) { tools.__rotHome = tools.parentNode; tools.__rotNext = tools.nextSibling; }
    if (tools.parentNode === stage) {
      var home = (tools.__rotHome && tools.__rotHome.id !== 'watchStage') ? tools.__rotHome : document.body;
      home.insertBefore(tools, (tools.__rotNext && tools.__rotNext.parentNode === home) ? tools.__rotNext : null);
    }
  } else if (tools.__rotHome) {
    if (document.body.classList.contains('watchzoom') && tools.parentNode !== stage) stage.appendChild(tools);
    tools.__rotHome = null; tools.__rotNext = null;
  }
}
window.watchRotSync = watchRotSync;
function watchToolsSync(on) {
  var tools = $('watchTools'), big = $('watchBig'), snd = $('watchSound');
  if (typeof wrSizePaint === 'function') wrSizePaint();
  if (typeof wrViewPaint === 'function') wrViewPaint();
  if (!tools) return;
  var rv = $('roomView');
  var playing = (typeof on === 'boolean') ? on : !!(rv && rv.classList.contains('watchplaying'));
  var lvEl2 = $('watchLocalVideo');
  var localOn = !!(lvEl2 && lvEl2.style.display !== 'none');
  var tap = $('watchTap');
  // the tap layer also sits over the YouTube embed: its own play/pause overlay would
  // otherwise pause one phone and leave the room behind
  var w0 = watchNow(S.state);
  var ytOn = !!(w0 && ((w0.video && !w0.local && W.p) || (w0.direct && !w0.local)));
  if (tap) tap.classList.toggle('on', !!(localOn || ytOn));
  var back = $('watchBack'), fwd = $('watchFwd');
  var wms = watchNow(S.state);
  var mediaOn = !!(playing || localOn || wms.video || wms.direct);
  var muteB = $('watchMute');
  if (muteB) {
    muteB.classList.toggle('hidden', !mediaOn);
    var isM = watchMutedNow();
    muteB.textContent = isM ? ccT('Unmute', '\u0634\u063a\u0651\u0644 \u0627\u0644\u0635\u0648\u062a') : ccT('Mute', '\u0633\u0643\u0648\u062a');
    muteB.setAttribute('aria-pressed', isM ? 'true' : 'false');
  }
  if (typeof watchPlayBigSync === 'function') watchPlayBigSync();
  if (typeof wrPlatformPaint === 'function') wrPlatformPaint();
  var nowCC = Date.now();
  if (!watchToolsSync.__cc || nowCC - watchToolsSync.__cc > 1500) { watchToolsSync.__cc = nowCC; watchCCSync(); }
  if (big) big.classList.add('hidden');   // the size cycler is the only size control now
  var mb = $('watchModeBtn');
  if (mb) {
    var stw = watchNow(S.state);
    var isHost = !!(S.state && S.state.host === S.playerId);
    mb.classList.toggle('hidden', !isHost || !(stw.video || stw.direct));
    var lockOn = (String(stw.mode || 'host') === 'everyone');
    mb.innerHTML = (lockOn
      ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 7-2.6"/></svg>'
      : '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>')
      + ' ' + (lockOn ? ccT('Everyone', 'الكل') : ccT('Host only', 'المضيف'));
    mb.setAttribute('aria-label', lockOn ? 'Anyone can control playback' : 'Only the host controls playback');
  }
  if (window.watchFullBox) window.watchFullBox();
  watchRotSync();
  // in Big and Full the call becomes the same draggable square the game rooms use
  var inWatchZoom = !!(document.body.classList.contains('watchroom') && document.body.classList.contains('watchzoom'));
  var callOnNow = !!(typeof CALL !== 'undefined' && CALL.on);
  document.body.classList.toggle('callview', !!(inWatchZoom && callOnNow));
  if (inWatchZoom && callOnNow) { if (window.callSquareClean) window.callSquareClean(); if (!document.body.classList.contains('callfull') && window.callSquarePlace) window.callSquarePlace(); }
  var qb = $('watchQueueBtn');
  if (qb) qb.classList.toggle('hidden', !WATCH_ZOOM);
  var cams = $('watchCams');
  if (cams) {
    var isFull = document.body.classList.contains('watchfull');
    cams.classList.toggle('hidden', !isFull);
    cams.textContent = document.body.classList.contains('cam-hidden') ? 'Show cams' : 'Hide cams';
  }
  var rj = $('watchRejoin');
  if (rj) rj.classList.toggle('hidden', !W.localPaused);
  var full = $('watchFull');
  if (full) {
    full.classList.toggle('hidden', !mediaOn);
    var sz = (typeof watchSizeGet === 'function') ? watchSizeGet() : 'small';
    // one control, and it says what the next tap does
    full.textContent = sz === 'full' ? '\u2715' : '\u26F6';
    full.setAttribute('aria-label', sz === 'full' ? 'Leave full screen' : 'Fill the screen');
  }
  if (back) back.classList.toggle('hidden', !mediaOn);
  if (fwd) fwd.classList.toggle('hidden', !mediaOn);
  var pl2 = $('watchPlay');
  // who may drive the movie: the host, or anyone once the host lets everyone control.
  // the controls follow the room's mode every tick, so flipping the toggle back and forth
  // shows and hides them without a reload
  var stwM = watchNow(S.state);
  var canControl = !!(S.state && S.state.host === S.playerId) || stwM.mode === 'everyone';
  if (pl2) {
    pl2.classList.toggle('hidden', !mediaOn || !canControl);
    pl2.textContent = watchPlayingNow() ? ccT('Pause', 'وقّف') : ccT('Play', 'شغّل');
  }
  if (back) back.classList.toggle('hidden', !mediaOn || !canControl);
  if (fwd) fwd.classList.toggle('hidden', !mediaOn || !canControl);
  var any = [big, back, fwd, snd].some(function (b) { return b && !b.classList.contains('hidden'); });
  tools.classList.toggle('on', !!any);
  ytFsHook();
}
function ytFsHook() {
  if (W.fsHooked) return;
  var f = document.querySelector('#ytPlayer iframe');
  if (!f) return;
  W.fsHooked = true;
  try {
    f.setAttribute('allowfullscreen', '');
    f.setAttribute('allow', 'autoplay; encrypted-media; fullscreen; picture-in-picture');
  } catch (e) {}
}
// the player's own expand button: give it a real big view that keeps the call on screen
document.addEventListener('fullscreenchange', function () {
  var el = document.fullscreenElement;
  if (el && el.tagName === 'IFRAME' && el.closest && el.closest('#ytPlayer')) {
    try { document.exitFullscreen(); } catch (e) {}
    watchZoom(true);
  }
});
function watchFloatTick() {
  var rv = $('roomView');
  if (!rv) return;
  // the strip lives on <body> while it floats; in Small it is a docked row inside the room,
  // under the transport, so it can never sit on the player list
  var stripEl = $('callStrip');
  // keep the call inside the room in every size: in fullscreen anything outside the element is
  // not painted at all, so a strip parked on <body> would vanish with the cameras in it
  if (stripEl && rv.classList.contains('watchmode')) {
    var host = $('watchView');
    if (host && stripEl.parentNode !== host) host.appendChild(stripEl);
  }
  var hb = $('hangBtn');
  if (hb) hb.textContent = ($('callStrip') && $('callStrip').classList.contains('floatcall')) ? ccT('End', 'اطلع') : ccT('Leave call', 'اطلع من المكالمة');
  var on = !!(rv.classList.contains('watchmode') && watchIsPlaying() && (typeof CALL !== 'undefined') && CALL.on);
  rv.classList.toggle('watchplaying', on);
  // Watch Together gets the same floating call as the game rooms: the strip stays on <body>,
  // above the stage, and can be dragged, enlarged and shrunk there too
  callFloat(true);
  watchToolsSync(on);
  var rb = $('resetBtn');
  if (rb) rb.classList.toggle('hidden', !rv.classList.contains('watchmode'));
}
$('zoomBack').onclick = function () {
  var z = document.querySelector('.zoomed-tile');
  if (z) unzoom(z);
};

function nameOf(pid) {
  var p = (S.state && S.state.players || []).filter(function (x) { return x.id === pid; })[0];
  return p ? p.name : 'Player';
}

function connectPeer(pid, initiator) {
  if (CALL.peers[pid]) return CALL.peers[pid];
  if (!CALL.local) return null;
  var pc = new RTCPeerConnection(rtcConfig());
  CALL.peers[pid] = pc;
  CALL.vsend = CALL.vsend || {};
  CALL.local.getAudioTracks().forEach(function (t) { pc.addTrack(t, CALL.local); });
  var vTrack = camTrack() || blankVideoTrack();
  if (vTrack) {
    var vSender = pc.addTrack(vTrack, CALL.local);
    CALL.vsend[pid] = vSender;
  }
  pc.onicecandidate = function (e) {
    if (e.candidate) post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'ice', to: pid, data: e.candidate });
  };
  pc.ontrack = function (e) {
    addTile(pid, nameOf(pid), e.streams[0], false);
    callStatus('Connected');
  };
  pc.onconnectionstatechange = function () {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
      try { pc.close(); } catch (e) {}
      delete CALL.peers[pid];
      var t = document.getElementById('tile-' + pid);
      if (t) t.remove();
      callStatus('Connection dropped. Reconnecting…');
    }
  };
  if (initiator) {
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () {
      post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'offer', to: pid, data: pc.localDescription });
    }).catch(function () {});
  }
  return pc;
}

function blankVideoTrack() {
  if (CALL.blank) return CALL.blank;
  try {
    var cv = document.createElement('canvas'); cv.width = 2; cv.height = 2;
    var cx = cv.getContext('2d'); cx.fillStyle = '#000'; cx.fillRect(0, 0, 2, 2);
    var st = cv.captureStream ? cv.captureStream(5) : null;
    if (st && st.getVideoTracks().length) { CALL.blank = st.getVideoTracks()[0]; return CALL.blank; }
  } catch (e) {}
  return null;
}
function camTrack() {
  if (!CALL.local) return null;
  var t = CALL.local.getVideoTracks();
  return t && t.length ? t[0] : null;
}
// every tile says whether that phone's camera is really on, including a player who joins a live call
function markTileCam(pid, on, label) {
  var wrap = document.getElementById('tile-' + pid);
  if (!wrap) return;
  var v = wrap.querySelector('video');
  var ph = wrap.querySelector('.cam-off');
  if (!ph) {
    ph = document.createElement('div');
    ph.className = 'cam-off';
    ph.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:9.5px;font-weight:800;color:#9a93b8;background:#140f1e;text-align:center;padding:2px;line-height:1.15';
    wrap.appendChild(ph);
  }
  ph.textContent = '';
  String(label || 'Camera off').split('\n').forEach(function (t) {
    var d = document.createElement('div');
    d.textContent = t;
    ph.appendChild(d);
  });
  ph.style.display = on ? 'none' : 'flex';
  if (v) v.style.visibility = on ? 'visible' : 'hidden';
}
var CALL_DEAF = false;
function toggleDeafen() {
  CALL_DEAF = !CALL_DEAF;
  Array.prototype.forEach.call(document.querySelectorAll('#callStrip video'), function (v) { v.muted = CALL_DEAF; });
  if ($('crDeafen')) {
    $('crDeafen').classList.toggle('on', CALL_DEAF);
    var sp = $('crDeafen').querySelector('span');
    if (sp) sp.textContent = CALL_DEAF ? 'Undeafen' : 'Deafen';
  }
  callNote(CALL_DEAF ? 'Deafened: you cannot hear anyone.' : 'You can hear everyone again.');
}
function copyInvite() {
  var link = location.origin + '/#watch/' + S.code;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(function () { callNote('Invite link copied.'); }, function () { callNote(link); });
    else callNote(link);
  } catch (e) { callNote(link); }
}
function setCam(on) {
  if (!CALL.local) return;
  CALL.camOff = !on;
  callLabels();
  if (on) {
    var have = camTrack();
    if (have) { have.enabled = true; markTileCam(S.playerId, true); post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'cam', on: true }); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }).then(function (vs) {
      var t = vs.getVideoTracks()[0];
      if (!CALL.local) { try { t.stop(); } catch (e) {} return; }
      CALL.local.addTrack(t);
      CALL.cam = t;
      Object.keys(CALL.vsend || {}).forEach(function (k) { try { CALL.vsend[k].replaceTrack(t); } catch (e) {} });
      markTileCam(S.playerId, true);
      post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'cam', on: true });
    }).catch(function () {
      CALL.camOff = true; callLabels();
      callNote('Camera is blocked. Allow it for this site, then tap Camera again.');
    });
    return;
  }
  var t2 = camTrack();
  if (t2) {
    var blank = blankVideoTrack();
    Object.keys(CALL.vsend || {}).forEach(function (k) { try { CALL.vsend[k].replaceTrack(blank); } catch (e) {} });
    try { t2.stop(); } catch (e) {}
    try { CALL.local.removeTrack(t2); } catch (e) {}
    CALL.cam = null;
  }
  markTileCam(S.playerId, false, 'Camera off');
  post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'cam', on: false });
}
// read the room's real camera state: connect to whoever is on the call, and show each tile as it really is
function syncCallState(st) {
  if (!CALL.on || !st || !st.players) return;
  st.players.forEach(function (p) {
    if (p.id === S.playerId) return;
    if (!p.inCall) {
      var old = document.getElementById('tile-' + p.id);
      if (old) old.remove();
      return;
    }
    if (!CALL.peers[p.id] && CALL.local) connectPeer(p.id, S.playerId < p.id);
    addTile(p.id, p.name, null, false);
    markTileCam(p.id, !!p.cam, (p.name || 'Player') + '\nCamera off');
  });
}
function handleRtc(m) {
  if (m.scope === 'local') { lvReceive(m); return; }
  if (!CALL.on) return;
  var pc = CALL.peers[m.from] || connectPeer(m.from, false);
  if (!pc) return;
  if (m.kind === 'offer') {
    pc.setRemoteDescription(m.data).then(function () { return pc.createAnswer(); }).then(function (a) {
      return pc.setLocalDescription(a);
    }).then(function () {
      post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'answer', to: m.from, data: pc.localDescription });
    }).catch(function () {});
  } else if (m.kind === 'end') {
    endCall();
  } else if (m.kind === 'answer') {
    pc.setRemoteDescription(m.data).catch(function () {});
  } else if (m.kind === 'ice') {
    pc.addIceCandidate(m.data).catch(function () {});
  }
}

function startCall() {
  setTimeout(watchFloatTick, 400);
  if (CALL.on) return;
  if (S.state && S.state.public && !ageOk()) { CALL_AGE = true; ageGate(startCall); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    callStatus('This browser cannot do calls. Try Safari or Chrome.');
    return;
  }
  $('callStrip').classList.remove('hidden');
  $('callBar').classList.remove('hidden');
  document.body.classList.add('call-light');
  callStatus('Asking for camera and mic…');
  navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then(function (stream) {
    CALL.local = stream;
    CALL.on = true;
    CALL.muted = false;
    CALL.camOff = true;            // the camera never opens on its own
    callPaint();
    callLabels();
    if (!document.body.classList.contains('watchroom')) {
      document.body.classList.add('callview');
      callCtlShow();
      if (window.callSquarePlace) setTimeout(window.callSquarePlace, 120);
    }
    addTile(S.playerId, 'You', stream, true);
    markTileCam(S.playerId, false, 'Camera off');
    callNote('');
    callStatus('You are on the call. Others can join from their phone.');
    post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'join' }).then(function (r) {
      if (r && !r.ok) {
        endCall();
        if (storedDob()) { callNote('Calls are 18+ only.'); return; }
        callNote('Enter your date of birth to use the call.');
        CALL_AGE = true;
        ageGate(startCall);
        return;
      }
      callNote('');
    });
    (S.state && S.state.players || []).forEach(function (p) {
      if (p.id !== S.playerId && p.inCall && S.playerId < p.id) connectPeer(p.id, true);
    });
  }).catch(function (e) {
    var msg = (e && e.name === 'NotAllowedError') ? ccT('Camera and mic are blocked. Allow them for this site, then tap Call again.', '\u0627\u0644\u0643\u0627\u0645\u064a\u0631\u0627 \u0648\u0627\u0644\u0645\u0627\u064a\u0643 \u0645\u0633\u062f\u0651\u062f\u064a\u0646. \u0627\u0633\u0645\u062d \u0641\u064a\u0647\u0646 \u0644\u0647\u0627\u0644\u0645\u0648\u0642\u0639 \u0648\u0628\u0639\u062f\u064a\u0646 \u0627\u0636\u063a\u0637 \u0645\u0643\u0627\u0644\u0645\u0629.') : ccT('Could not start the camera. Try again.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0641\u062a\u062d \u0627\u0644\u0643\u0627\u0645\u064a\u0631\u0627. \u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a.');
    callStatus(msg);
  });

}

var CALL_TILE_T = 0, CALL_TILE_SEL = '';
function callTileShow(pid) {
  CALL_TILE_SEL = pid || '';
  document.body.classList.remove('call-light');
  var strip = $('callStrip');
  if (strip) Array.prototype.forEach.call(strip.children, function (t) {
    if (t.id && t.id.indexOf('tile-') === 0) t.classList.toggle('tile-sel', t.id === 'tile-' + CALL_TILE_SEL);
  });
  clearTimeout(CALL_TILE_T);
  CALL_TILE_T = setTimeout(callTileHide, 3000);
}
function callTileHide() {
  clearTimeout(CALL_TILE_T);
  if (!CALL.on) return;
  CALL_TILE_SEL = '';
  document.body.classList.add('call-light');
  var strip = $('callStrip');
  if (strip) Array.prototype.forEach.call(strip.children, function (t) { if (t.classList) t.classList.remove('tile-sel'); });
}
function endCall() {
  setTimeout(watchFloatTick, 300);
  Object.keys(CALL.peers).forEach(function (k) { try { CALL.peers[k].close(); } catch (e) {} });
  CALL.peers = {};
  CALL.vsend = {};
  if (CALL.local) CALL.local.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
  CALL.local = null;
  CALL.on = false;
  document.body.classList.remove('callview');
  document.body.classList.remove('callfull');
  document.body.classList.remove('callctl-hidden');
  clearTimeout(CALL_CTL_T);
  callPaint();
  var cst = $('callStrip'), cbr = $('callBar');
  if (cst) { cst.innerHTML = ''; cst.classList.add('hidden'); }
  if (cbr) cbr.classList.add('hidden');
  clearTimeout(CALL_TILE_T);
  document.body.classList.remove('call-light');
  callStatus('');
  post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'leave' });
}

$('callBtn').onclick = callToggle;
$('hangBtn').onclick = endCall;
$('micBtn').onclick = function () {
  if (!CALL.local) return;
  CALL.muted = !CALL.muted;
  CALL.local.getAudioTracks().forEach(function (t) { t.enabled = !CALL.muted; });
  callLabels();
};
$('camBtn').onclick = function () { if (!CALL.local) return; setCam(CALL.camOff); };
$('fsBtn').onclick = function () {
  var z = document.querySelector('.zoomed-tile');
  if (z) { unzoom(z); callLabels(); return; }
  var tiles = document.querySelectorAll('#callStrip div[id^="tile-"]');
  var pick = null;
  for (var i = 0; i < tiles.length; i++) {
    if (tiles[i].id !== 'tile-' + S.playerId) { pick = tiles[i]; break; }
  }
  if (!pick && tiles.length) pick = tiles[0];
  if (!pick) return;
  toggleZoom(pick.id.slice(5));
  callLabels();
};


// ---- watch together ---------------------------------------------------
// One video for the whole room. The server keeps the truth (which video,
// playing or not, and the second it was at); every phone runs its own player
// and pulls itself back to that second, so a phone that buffers catches up
// instead of drifting away.
var W = { p: null, ready: false, video: '', seq: -1, applying: false, applyAt: 0, lastLocal: 0, appliedSeq: -1, med: [], lead: 300, seekLead: 700, lastPost: 0,
  at: 0, playing: false, recvAt: 0, lastCur: 0, lastTick: 0, drift: 0, blocked: 0, sig: '', };

function watchVideoId(str) {
  var s = String(str || '').trim();
  if (!s) return '';
  var m = /^[A-Za-z0-9_-]{11}$/.exec(s);
  if (m) return m[0];
  m = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/|\/v\/)([A-Za-z0-9_-]{11})/.exec(s);
  return m ? m[1] : '';
}
function watchNow(st) { return (st && st.watch) || {}; }
function watchTarget() {
  if (!W.playing) return W.at || 0;
  return (W.at || 0) + Math.max(0, (Date.now() - (W.recvAt || Date.now())) / 1000);
}
function watchErr(msg) {
  var e = $('watchErr');
  if (!e) return;
  e.textContent = msg || '';
  e.classList.toggle('hidden', !msg);
}
function ytLoad() {
  if (window.YT && window.YT.Player) { watchMake(); return; }
  if (document.getElementById('ytApi')) return;
  var sc = document.createElement('script');
  sc.id = 'ytApi';
  sc.src = 'https://www.youtube.com/iframe_api';
  document.head.appendChild(sc);
}
window.onYouTubeIframeAPIReady = function () { watchMake(); };
window.addEventListener('resize', function () { setTimeout(watchFitPlayer, 80); });
window.addEventListener('orientationchange', function () { setTimeout(watchFitPlayer, 400); });
function watchMake() {
  if (W.p || !window.YT || !window.YT.Player || !$('ytPlayer')) return;
  var fitBox = $('ytPlayer') ? $('ytPlayer').getBoundingClientRect() : null;
  var fitW = (fitBox && fitBox.width > 1) ? Math.round(fitBox.width) : 390;
  var fitH = (fitBox && fitBox.height > 1) ? Math.round(fitBox.height) : 219;
  W.p = new YT.Player('ytPlayer', {
    width: fitW, height: fitH,
    playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 0, disablekb: 1, iv_load_policy: 3, origin: location.origin },
    events: {
      onReady: function () { W.ready = true; watchFitPlayer(); watchObservePlayer(); watchApply(true); },
      onStateChange: watchOnState,
      onError: function () { watchErr(ccT('That video will not play here. Try another link.', '\u0647\u0627\u0644\u0641\u064a\u062f\u064a\u0648 \u0645\u0627 \u0628\u064a\u0634\u062a\u063a\u0644 \u0647\u0648\u0646. \u062c\u0631\u0651\u0628 \u0644\u064a\u0646\u0643 \u062a\u0627\u0646\u064a.')); }
    }
  });
}
// ---- Watch Together sync -------------------------------------------------
// One clock per phone against the server, one authority for the timeline (the host),
// and corrections that never jump the picture unless they have to.
var WATCH_CORRECT = true;
var WC = { off: 0, ok: false, samples: [], joined: 0 };
function wcNow() { return performance.now() + WC.off; }
function wcPing() {
  if (!S.code) return;
  var t0 = performance.now();
  fetch('/api/watch/ping', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
    var t1 = performance.now();
    if (!j || !j.ts) return;
    var rtt = t1 - t0;
    WC.samples.push({ rtt: rtt, off: Number(j.ts) - (t0 + t1) / 2 });
    while (WC.samples.length > 12) WC.samples.shift();
    var best = WC.samples[0];
    for (var i = 1; i < WC.samples.length; i++) if (WC.samples[i].rtt < best.rtt) best = WC.samples[i];
    WC.off = best.off; WC.ok = true;
  }).catch(function () {});
}
function wcJoin() {
  WC.joined = Date.now();
  for (var i = 0; i < 8; i++) setTimeout(wcPing, i * 150);
}
setInterval(wcPing, 5000);
document.addEventListener('visibilitychange', function () { if (!document.hidden) { wcJoin(); if (typeof watchApply === 'function') watchApply(true); } });

function watchIsHost() { return !!(S.state && S.state.host && S.state.host === S.playerId); }
function watchCur() { try { return W.p ? (W.p.getCurrentTime() || 0) : 0; } catch (e) { return 0; } }
function watchTarget() {
  var w = watchNow(S.state);
  var mt = Number(w.mediaTime);
  if (!isFinite(mt)) mt = Number(w.at) || 0;
  if (!w.playing) return mt;
  var stamp = Number(w.atMs) || 0;
  if (!stamp) return mt;                        // no stamp means no elapsed time to add
  var now = WC.ok ? wcNow() : Date.now();
  return mt + Math.max(0, Math.min(60, (now - stamp) / 1000));
}
// the host tells the room where its player is, and when
// one command endpoint, carrying the revision it was based on so a double tap cannot apply twice
function watchCmd(type, pos) {
  if (!S.code || !S.playerId) return;
  var w = watchNow(S.state);
  if (!w.video && !w.direct && type !== 'add') return;
  if (type === 'play' || type === 'pause') {
    // the room follows the tap, not this phone's player: a player that buffers and then sits
    // paused would otherwise never tell the room anything
    var cur = 0;
    if (w.direct) cur = dvPos();
    else { try { cur = W.p ? (W.p.getCurrentTime() || 0) : 0; } catch (e) { cur = 0; } }
    if (type === 'pause' && Number(w.mediaTime) > cur) cur = Number(w.mediaTime) || cur;
    post('/api/watch/sync', { code: S.code, playerId: S.playerId, mediaTime: cur, playing: type === 'play', reason: type });
    return;
  }
  var body = { code: S.code, playerId: S.playerId, type: type, pos: pos, baseRev: Number(w.rev) || 0 };
  post('/api/watch/cmd', body).then(function (r) {
    // the revision moved under the tap (a mode change, another phone, a beat): send it once more
    // on the new revision instead of dropping the tap on the floor
    if (r && r.body && r.body.ok === false && r.body.stale && !body.retried) {
      post('/api/watch/cmd', { code: body.code, playerId: body.playerId, type: body.type, pos: body.pos, baseRev: Number(r.body.rev) || 0, retried: true });
    }
  }).catch(function () {});
}
function watchPost(reason, t) {
  if (reason === 'play' || reason === 'pause') { watchCmd(reason); return; }
  if (reason === 'seek') { watchCmd('seek', t); return; }
  if (reason === 'beat') {
    // the host's own second, not a clock running away from it: a host that buffers for two
    // seconds used to leave the room two seconds ahead with no way back
    var wb = watchNow(S.state);
    if (!S.code || !S.playerId || (!W.p && !(wb && wb.direct))) return;
    var cur = 0;
    if (wb && wb.direct) cur = dvPos();
    else { try { cur = W.p.getCurrentTime() || 0; } catch (e) { cur = 0; } }
    W.lastPost = Date.now();
    post('/api/watch/sync', { code: S.code, playerId: S.playerId, mediaTime: cur, playing: true, reason: 'beat' });
  }
}
// put this phone's player on the room's timeline, at the room's state
// the server owns the timeline: one snapshot, applied on its revision
function watchPosServer(w) {
  var anchor = Number(w.anchorPos) || Number(w.mediaTime) || 0;
  if (String(w.state || '') === 'PLAYING') {
    var now = WC.ok ? wcNow() : Date.now();
    anchor += Math.max(0, (now - (Number(w.anchorAt) || now)) / 1000);
  }
  return Math.max(0, anchor);
}
function watchApply(force) {
  if (!W.ready || !W.p) return;
  var w = watchNow(S.state);
  if (!w.video) return;
  var rev = Number(w.rev) || 0;
  if (W.video !== w.video) {
    W.video = w.video;
    W.seenRev = rev;
    W.med = [];
    var at = watchPosServer(w);
    // cue the room's position so the title and the thumbnail show, and the picture is there
    // before anyone presses play
    wApply(function () { W.p.cueVideoById({ videoId: w.video, startSeconds: at }); });
    return;
  }
  if (!force && rev && rev === W.seenRev) return;
  if (!rev) return;                              // no revision: nothing to apply
  W.seenRev = rev;
  W.med = [];
  W.settleUntil = Date.now() + 4000;             // start-up buffering is not drift
  W.rateOn = 0; W.outSince = 0;
  clearTimeout(W.startT); W.startT = 0;
  var st = String(w.state || '');
  var target = watchPosServer(w);
  if (st === 'PAUSED' || st === 'ENDED' || st === 'EMPTY') {
    // a pause stops the picture where it is. It never seeks, never reloads, never restarts.
    wApply(function () { W.p.pauseVideo(); });
    if (!watchIsHost() && Math.abs(watchCur() - target) > 1.5) wApply(function () { W.p.seekTo(target, true); });
    return;
  }
  // the host's own picture is what the room is following: it is never seeked and never restarted
  if (watchIsHost()) {
    wApply(function () { W.p.playVideo(); });
    watchSoundFallback();
    return;
  }
  // a follower lines up once, then plays at the room's start instant, without a pause-and-reload
  var now = WC.ok ? wcNow() : Date.now();
  var wait = Math.max(0, (Number(w.startAt) || 0) - now);
  if (wait > 250) {
    wApply(function () { W.p.pauseVideo(); });
    wApply(function () { W.p.seekTo(target, true); });
    W.startT = setTimeout(function () {
      W.startT = 0;
      wApply(function () {
        var cur2 = watchPosServer(watchNow(S.state));
        W.p.seekTo(cur2, true);
        W.p.playVideo();
      });
    }, wait);
  } else {
    wApply(function () { W.p.seekTo(target + wait / 1000, true); W.p.playVideo(); });
    W.startT = 0;
    watchSoundFallback();
  }
}
// a phone that refuses to start the sound starts the picture muted instead, and says so
function watchSoundFallback() {
  clearTimeout(W.soundT);
  W.soundT = setTimeout(function () {
    var st = -1;
    try { st = W.p.getPlayerState(); } catch (e) { return; }
    if (st === 1 || st === 3) return;
    try { W.p.mute(); W.p.playVideo(); } catch (e) { return; }
    var b = $('watchSound');
    if (b) { b.textContent = ccT('Tap for sound', 'دوس للصوت'); b.classList.remove('hidden'); }
  }, 1300);
}
function watchLeadGet() {
  try {
    var v = JSON.parse(localStorage.getItem('fingers-watch-lead') || 'null');
    if (v && typeof v.lead === 'number') { W.lead = v.lead; W.seekLead = v.seek; }
  } catch (e) {}
}
function watchLeadSet() {
  try { localStorage.setItem('fingers-watch-lead', JSON.stringify({ lead: Math.round(W.lead), seek: Math.round(W.seekLead) })); } catch (e) {}
}
function watchRate(r) { try { if (W.p && W.p.getPlaybackRate && W.p.getPlaybackRate() !== r) W.p.setPlaybackRate(r); } catch (e) {} }
// a finger on this phone's own player: the host publishes it for the room
// only a finger on our own controls publishes a play or a pause. The player's own state
// changes are ours, not commands, so they are never sent back to the room.
function watchOnState(e) {
  if (!W.ready || !W.p) return;
  if (W.applying && Date.now() < W.applying) return;
  if (e.data === 0) watchEnded();
}
function wApply(fn) { W.applying = Date.now() + 500; try { fn(); } catch (e) {} }
function watchEnded() {
  var w = watchNow(S.state);
  if (w.queue && w.queue.length) post('/api/watch/queue', { code: S.code, playerId: S.playerId, action: 'next' });
  else watchPost('pause', 0);
}
function watchClock(t) {
  var m = Math.floor(t / 60), sec = Math.floor(t % 60);
  return m + ':' + (sec < 10 ? '0' : '') + sec;
}
// our own poster over the embed until the video is really playing: YouTube's unstarted overlay
// brings its title bar, its red play button and a Watch on YouTube link out of the room
function watchPosterSync() {
  var el = $('watchPoster');
  if (!el) return;
  var w = watchNow(S.state);
  if (!w.video || w.local) { el.classList.add('hidden'); return; }
  var st = -1;
  try { st = W.p ? W.p.getPlayerState() : -1; } catch (e) { st = -1; }
  var unstarted = (st === -1 || st === 5 || st === 0);
  el.classList.toggle('hidden', !unstarted);
  if (unstarted) {
    var img = $('watchPosterImg');
    if (img) img.src = 'https://i.ytimg.com/vi/' + w.video + '/hqdefault.jpg';
    var tt = $('watchPosterTitle');
    if (tt) tt.textContent = w.title || ccT('Ready to play', 'جاهز للتشغيل');
    var pb = $('watchPosterPlay');
    if (pb) pb.classList.toggle('hidden', !!(st === 0 && w.playing));
  }
}
function watchTransportSync() {
  var row = $('watchScrub'), lab = $('watchTime');
  if (!row || !lab) return;
  var cur = 0, dur = 0;
  if (watchSource() === 'direct') {
    // a direct file has its own clock and its own length
    var dvt = $('directVideo');
    cur = dvPos();
    dur = dvt ? (dvt.duration || 0) : 0;
  } else {
    try { cur = W.p.getCurrentTime() || 0; dur = W.p.getDuration() || 0; } catch (e) { return; }
  }
  if (!W.scrubbing && dur > 0) row.value = String(Math.round(Math.min(1, cur / dur) * 1000));
  lab.textContent = watchClock(cur) + ' / ' + watchClock(dur);
}
// every 200ms: is this phone on the room's second, and if not, the smallest correction that fixes it
function watchTick() {
  if (!W.ready || !W.p || !S.state || S.state.game !== 'watch') return;
  var w = watchNow(S.state);
  if (!w.video) return;
  var state = -1;
  try { state = W.p.getPlayerState(); } catch (e) { return; }
  if (state === 0) return;                       // ended
  // rule 10: if this phone stopped on its own, only this phone is paused, and it says so
  if (w.playing && state !== 1 && !W.startT && !(W.applying && Date.now() < W.applying)) {
    W.localPauseSince = W.localPauseSince || Date.now();
    if (Date.now() - W.localPauseSince > 2000) W.localPaused = true;
  } else if (state === 1) { W.localPauseSince = 0; W.localPaused = false; }
  if (W.startT) return;                          // a scheduled start is pending
  var curNow = watchCur();
  var nowMs = Date.now();
  // is this player still moving at all?
  if (curNow !== W.lastCurV) { W.lastCurV = curNow; W.frozenSince = 0; }
  else if (!W.frozenSince) W.frozenSince = nowMs;
  var frozen = W.frozenSince && nowMs - W.frozenSince > 1200;
  // a room that is not playing is not stalling: never let a pause judge itself a stall
  if (!w.playing) {
    W.bufSince = 0; W.lastStall = 0;
    if (state === 1) { try { W.p.pauseVideo(); } catch (e) {} }
    return;
  }
  if (state === 3 || frozen) return;             // buffering: wait for it, never fight it
  watchTransportSync();
  var err = curNow - watchTarget();               // positive means this phone is ahead
  W.lastErr = err;
  if (!WATCH_CORRECT) return;
  // ---- corrections: this phone only, never a command, never while settling or hidden ----
  if (document.hidden) return;
  if (watchIsHost()) return;                      // the server's timeline is the truth; followers follow it
  if (nowMs < (W.settleUntil || 0)) return;
  var DEAD = 0.5, EXIT = 0.2, SEEK_TH = 2.0, COOLDOWN = 8000, SEEK_AHEAD = 0.8;
  W.med = W.med || []; W.med.push(err);
  while (W.med.length > 5) W.med.shift();
  if (W.med.length >= 3) {
    var ms = W.med.slice().sort(function (a, b) { return a - b; });
    err = ms[Math.floor(ms.length / 2)];
  }
  var ad = Math.abs(err);
  if (ad < DEAD) {
    if (W.rateOn) { watchRate(1); W.rateOn = 0; }
    W.outSince = 0;
    return;
  }
  if (ad >= SEEK_TH) {
    if (!W.outSince) W.outSince = nowMs;
    if (nowMs - W.outSince >= 3000 && nowMs - (W.lastSeek || 0) >= COOLDOWN && (W.seekTimes || []).filter(function (t) { return nowMs - t < 60000; }).length < 3) {
      W.seekTimes = (W.seekTimes || []).concat([nowMs]).filter(function (t) { return nowMs - t < 60000; });
      W.lastSeek = nowMs; W.outSince = 0; W.med = [];
      W.settleUntil = nowMs + 4000;
      watchRate(1); W.rateOn = 0;
      var aim = watchTarget() + SEEK_AHEAD;
      wApply(function () { W.p.seekTo(aim, true); });
    }
    return;
  }
  W.outSince = 0;
  // between the deadband and the seek threshold: nudge the rate, only if the player offers it
  if (W.rateOn && ad < EXIT) { watchRate(1); W.rateOn = 0; return; }
  var want = err < 0 ? 1.25 : 0.75;
  var rates = null;
  try { rates = W.p.getAvailablePlaybackRates ? W.p.getAvailablePlaybackRates() : null; } catch (e) { rates = null; }
  if (rates && rates.indexOf(want) === -1) { want = 1; }
  if (want !== 1) { watchRate(want); W.rateOn = 1; }
  else if (W.rateOn) { watchRate(1); W.rateOn = 0; }
  // learn the leads from the error that is left after the last correction
  if (W.afterStart || W.afterSeek) {
    if (Math.abs(err) < 0.7) {
      if (W.afterStart) { W.lead = Math.max(0, Math.min(800, (W.lead || 300) + err * 500)); W.afterStart = false; }
      if (W.afterSeek) { W.seekLead = Math.max(0, Math.min(3000, (W.seekLead || 700) + err * 500)); W.afterSeek = false; }
      watchLeadSet();
    } else if (W.afterSeek) { W.afterSeek = false; }
  }
  W.med = W.med || [];
  W.med.push(err);
  while (W.med.length > 5) W.med.shift();
  if (W.med.length < 3) return;
  var s = W.med.slice().sort(function (a, b) { return a - b; });
  var e = s[Math.floor(s.length / 2)];
  var now = Date.now();
  if (Math.abs(e) < 0.15) { if (!W.burstT) watchRate(1); return; }
  if (Math.abs(e) > 0.7) {
    if (now - (W.lastSeek || 0) < 4000) return;
    W.lastSeek = now; W.med = []; W.burstT = 0; W.afterSeek = true;
    wApply(function () { W.p.seekTo(watchTarget() + (W.seekLead || 700) / 1000, true); });
    watchRate(1);
    return;
  }
  if (e < 0) {
    // behind: a short 1.25x burst, because YouTube has no 1.05x
    watchRate(1.25);
    clearTimeout(W.burstT);
    W.burstT = setTimeout(function () { W.burstT = 0; watchRate(1); }, Math.max(150, Math.abs(e) / 0.25 * 1000));
  }
  // being ahead is left to the seek threshold above: stopping the picture is what the room
  // heard as a pause, so nothing here pauses on its own
}
// the host keeps the room's timeline fresh while it plays, and checks itself
setInterval(function () {
  if (!S.state || S.state.game !== 'watch') return;
  var w = watchNow(S.state);
  if (!w.video && !w.direct) return;
  if (!watchIsHost()) return;
  if (!W.ready || (!W.p && !w.direct)) return;
  if (W.playing && !W.startT && Date.now() - (W.lastPost || 0) > 2000) watchPost('beat');
}, 2000);
setTimeout(wcJoin, 500);
setTimeout(watchLeadGet, 300);

function renderWatch(st) {
  var w = watchNow(st);
  if (!W.p && (typeof YT === 'undefined' || !YT.Player)) ytLoad();
  W.at = Number(w.at) || 0;
  W.playing = !!w.playing;
  W.recvAt = Date.now();
  // a beat only moves the reference; only a real action (video, play/pause, a start instant) applies
  var sig = [w.video, (w.direct && w.direct.url) || '', w.playing ? 1 : 0, w.startAt || 0, (w.reason === 'beat' ? '' : w.seq)].join('|');
  if (W.sig !== sig) { W.sig = sig; watchApply(false); }
  $('watchEmpty').classList.toggle('hidden', !!(w.video || w.local || w.direct));
  var en = document.querySelector('#watchEmpty .watch-empty-note');
  if (en && !w.video && !w.direct) {
    var here = (st.players || []).filter(function (x) { return x.connected; }).length;
    en.textContent = here > 1
      ? ccT("Everyone's here. Pick a video and both phones start on the same second.", 'الكل موجود. اختار فيديو والتلفونين بيبلشوا بنفس الثانية.')
      : ccT('Paste a video link. A YouTube link plays in the embed; an mp4, webm or m3u8 plays in our own player. Play, pause and seek stay together, and a phone that buffers catches up instead of drifting.', 'حط لينك فيديو. لينك يوتيوب بيشتغل بالإمبيد، والـmp4 أو webm أو m3u8 بيشتغل بمشغّلنا. التشغيل والوقف والتنقيل بيضلوا مع بعض، والتلفون يلي بيعمل بفر يلحق ما بيضل ورا.');
  }
  var lvv = $('watchLocalVideo');
  if (lvv) lvv.style.display = w.local ? 'block' : 'none';
  var dvel = $('directVideo');
  if (dvel) dvel.style.display = w.direct ? 'block' : 'none';
  if (dvel && w.direct) dvSrc(w);
  var ytp = $('ytPlayer');
  if (ytp) ytp.style.display = (w.local || w.direct) ? 'none' : '';
  renderWatchSearch(w);
  $('watchNowTitle').textContent = w.title || (w.direct ? 'Video' : (w.video ? 'YouTube video' : ccT('Nothing playing yet', 'ما في شي شغّال بعد')));
  $('watchNowBy').textContent = ((w.video || w.direct) && w.byName) ? (ccT('by ', 'من ') + w.byName) : '';
  var off = 0;
  // a direct file has no embed behind it: its own second is the only honest measure of whether
  // this phone is on the room's timeline
  try {
    if (w.direct) off = Math.abs(dvPos() - watchTarget());
    else off = (W.p && W.ready) ? Math.abs((W.p.getCurrentTime() || 0) - watchTarget()) : 0;
  } catch (e) { off = 0; }
  var hasMedia = !!(w.video || w.direct);
  var good = !hasMedia || !w.playing || off < 1.5;
  $('watchDot').classList.toggle('warn', !good);
  var roomIsHost = (String(w.mode || 'host') !== 'everyone');
  var whoName = '';
  if (w.host) {
    var hp = (S.state.players || []).filter(function (x) { return x.id === w.host; })[0];
    whoName = (hp && hp.name) || '';
  }
  $('watchSyncText').textContent = w.reason === 'cap'
    ? ccT('The 3-hour limit is up', 'خلصت الـ3 ساعات')
    : !hasMedia
    ? ccT('Nothing playing', 'ما في شي شغّال')
    : (w.playing
      ? (good ? ccT('Playing', 'عم يشتغل') : ccT('Catching up…', 'عم يلحق…'))
      : ccT('Paused', 'موقّف'));
  var who = $('watchWho');
  if (who) {
    who.textContent = !hasMedia ? ''
      : (roomIsHost
        ? (whoName ? ccT(whoName + ' controls playback', whoName + ' بيتحكم بالتشغيل') : ccT('Host controls playback', 'المضيف بيتحكم بالتشغيل'))
        : ccT('Anyone can control', 'الكل بيقدر يتحكم'));
  }
  var q = w.queue || [];
  var box = $('watchQueue');
  var qsig = q.map(function (x) { return x.id; }).join(',');
  if (box.getAttribute('data-sig') !== qsig) {
    box.setAttribute('data-sig', qsig);
    box.innerHTML = '';
    q.forEach(function (item, i) {
      var row = document.createElement('div');
      row.className = 'wq-item';
      var thumb = document.createElement('img');
      thumb.className = 'wq-thumb';
      thumb.loading = 'lazy';
      thumb.alt = '';
      thumb.src = 'https://i.ytimg.com/vi/' + (item.video || item.id || '') + '/default.jpg';
      row.appendChild(thumb);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'wq-play';
      b.textContent = (i + 1) + '. ' + (item.title || item.video);
      b.title = ccT('Play this now', 'شغّلها هلق');
      b.onclick = function () { post('/api/watch/queue', { code: S.code, playerId: S.playerId, action: 'play', index: i }); };
      var x = document.createElement('button');
      x.type = 'button'; x.className = 'wq-x'; x.textContent = '\u00d7';
      x.setAttribute('aria-label', 'Remove');
      x.onclick = function () { post('/api/watch/queue', { code: S.code, playerId: S.playerId, action: 'remove', id: item.id }); };
      row.appendChild(b); row.appendChild(x);
      box.appendChild(row);
    });
  }
  $('watchQueueEmpty').classList.toggle('hidden', q.length > 0);
  renderWatchLocal(st, w);
  watchFloatTick();
}
function watchAdd() {
  var v = ($('watchUrl') && $('watchUrl').value || '').trim();
  var id = watchVideoId(v);
  if (!id) {
    // the same field takes a direct file link: mp4 or webm, or an HLS playlist
    if (!/^https?:\/\//i.test(v)) { watchErr(ccT('That is not a link.', 'هيدا مو لينك.')); return; }
    watchErr('');
    $('watchAddBtn').disabled = true;
    post('/api/watch/set', { code: S.code, playerId: S.playerId, video: v }).then(function (r) {
      $('watchAddBtn').disabled = false;
      if (!r.ok) { watchErr((r.body && r.body.error) || ccT('Could not add that link.', 'ما قدرنا نزيد اللينك.')); return; }
      if ($('watchUrl')) $('watchUrl').value = '';
    }).catch(function () { $('watchAddBtn').disabled = false; });
    return;
  }
  watchErr('');
  $('watchAddBtn').disabled = true;
  fetch('/api/watch/meta?v=' + encodeURIComponent(id)).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
    var title = (m && m.title) || '';
    var w = watchNow(S.state);
    var action = (w.video ? 'add' : 'set');
    var pend = WATCH_PENDING || {};
    WATCH_PENDING = null;
    var body = { code: S.code, playerId: S.playerId, video: id, title: title, channel: (m && m.channel) || pend.channel || '', dur: (m && m.dur) || pend.dur || 0 };
    if (action === 'add') body.action = 'add';
    return post(action === 'set' ? '/api/watch/set' : '/api/watch/queue', body).then(function (r) {
      $('watchAddBtn').disabled = false;
      if (!r.ok) { watchErr((r.body && r.body.error) || ccT('Could not add that link.', 'ما قدرنا نزيد اللينك.')); return; }
      if ($('watchUrl')) $('watchUrl').value = '';
    });
  }).catch(function () { $('watchAddBtn').disabled = false; });
}

$('watchAddBtn').onclick = watchAdd;

// ---- a video from your own phone, streamed to the room ----------------
// The file never leaves the phone that picked it: the video element is captured
// and its tracks ride a peer connection to the other phone. Play, pause and seek
// are room events, so either phone can drive it, the same way the YouTube video
// works on both screens.
var LV = { stream: null, remote: null, peers: {}, mine: false, applied: 0, applying: 0, dur: 0, timer: 0 };
function lvEl() { return $('watchLocalVideo'); }
function lvLoc() { try { var w = (S.state && S.state.watch) || {}; return w.local || null; } catch (e) { return null; } }
function lvNote(t) { var e = $('watchLocalState'); if (e) e.textContent = t || ''; }
function lvPos(loc) {
  if (!loc) return 0;
  var t = Number(loc.at) || 0;
  if (loc.playing) t += Math.max(0, (Date.now() - (Number(loc.atMs) || Date.now())) / 1000);
  var d = Number(loc.dur) || 0;
  if (d > 0 && t > d) t = d;
  return t;
}
function lvCapture(v) {
  if (v.captureStream) { try { return v.captureStream(); } catch (e) {} }
  if (v.mozCaptureStream) { try { return v.mozCaptureStream(); } catch (e) {} }
  // some phone browsers refuse captureStream on a local file: draw the frames
  // into a canvas and capture that instead
  var cv = document.createElement('canvas');
  cv.width = v.videoWidth || 640; cv.height = v.videoHeight || 360;
  var ctx = cv.getContext('2d');
  var stopped = false;
  (function draw() {
    if (stopped) return;
    if (v.videoWidth && (cv.width !== v.videoWidth || cv.height !== v.videoHeight)) { cv.width = v.videoWidth; cv.height = v.videoHeight; }
    try { ctx.drawImage(v, 0, 0, cv.width, cv.height); } catch (e) {}
    requestAnimationFrame(draw);
  })();
  var st = cv.captureStream ? cv.captureStream(30) : null;
  if (st) st.__stopDraw = function () { stopped = true; };
  return st;
}
function lvAudioContext() {
  if (LV.ac) return LV.ac;
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    LV.ac = new AC();
    if (LV.ac.state === 'suspended') LV.ac.resume().catch(function () {});
  } catch (e) { LV.ac = null; }
  return LV.ac;
}
function lvAudio(stream, v) {
  if (!stream) return stream;
  if (stream.getAudioTracks && stream.getAudioTracks().length) { LV.hasAudio = true; return stream; }
  try {
    var ctx = LV.ac || lvAudioContext();
    if (!ctx) return stream;
    if (ctx.state === 'suspended') ctx.resume().catch(function () {});
    var src = ctx.createMediaElementSource(v);
    var dest = ctx.createMediaStreamDestination();
    src.connect(dest);
    src.connect(ctx.destination);
    dest.stream.getAudioTracks().forEach(function (t) { stream.addTrack(t); });
    LV.hasAudio = stream.getAudioTracks().length > 0;
  } catch (e) { LV.hasAudio = false; }
  return stream;
}
function lvConnect(pid, initiator) {
  if (!LV.stream || !pid) return null;
  if (LV.peers[pid]) return LV.peers[pid];
  var pc = new RTCPeerConnection(rtcConfig());
  LV.peers[pid] = pc;
  LV.stream.getTracks().forEach(function (t) { pc.addTrack(t, LV.stream); });
  pc.onicecandidate = function (e) {
    if (e.candidate) post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'ice', to: pid, data: e.candidate, scope: 'local' });
  };
  pc.onconnectionstatechange = function () {
    if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
      try { pc.close(); } catch (e) {}
      delete LV.peers[pid];
    }
  };
  if (initiator) {
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () {
      post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'offer', to: pid, data: pc.localDescription, scope: 'local' });
    }).catch(function () {});
  }
  return pc;
}
function lvDropRemote() {
  if (LV.remote) { try { LV.remote.close(); } catch (e) {} }
  LV.remote = null;
  LV.remoteStream = null;
  var v = lvEl();
  if (v && !LV.mine) { try { v.srcObject = null; } catch (e) {} }
}
function lvReceive(m) {
  if (m.kind === 'end') { lvDropRemote(); return; }
  if (m.kind === 'need') {
    // the other side is waiting for the picture: start sending it again
    if (LV.stream && m.from) { try { LV.peers[m.from] && LV.peers[m.from].close(); } catch (e) {} delete LV.peers[m.from]; lvConnect(m.from, true); }
    return;
  }
  if (m.kind !== 'offer') {
    var minePc = LV.peers[m.from];
    if (!minePc) return;
    if (m.kind === 'answer') minePc.setRemoteDescription(m.data).catch(function () {});
    else if (m.kind === 'ice') minePc.addIceCandidate(m.data).catch(function () {});
    return;
  }
  var pc = LV.remote;
  if (!pc) {
    pc = new RTCPeerConnection(rtcConfig());
    LV.remote = pc;
    pc.onicecandidate = function (e) {
      if (e.candidate) post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'ice', to: m.from, data: e.candidate, scope: 'local' });
    };
    pc.ontrack = function (e) {
      if (!LV.remoteStream) LV.remoteStream = new MediaStream();
      try { LV.remoteStream.addTrack(e.track); } catch (err) {}
      var stream = LV.remoteStream;
      var v = lvEl();
      if (!v) { autoCorner(); return; }
      LV.mine = false;
      v.src = '';
      if (v.srcObject !== stream) v.srcObject = stream;
      v.muted = false;
      LV.inAudio = !!(stream.getAudioTracks && stream.getAudioTracks().length);
      if ($('watchLocalStage')) $('watchLocalStage').classList.remove('hidden');
      if ($('watchLocalWait')) $('watchLocalWait').classList.remove('on');
      var p = v.play();
      if (p && p.catch) p.catch(function () {
        lvNeedTap(true);
        v.muted = true;
        var q = v.play(); if (q && q.catch) q.catch(function () {});
        renderWatchLocal(S, { local: lvLoc() });
      });
    };
    pc.onconnectionstatechange = function () { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') lvDropRemote(); };
  }
  if (m.kind === 'offer') {
    pc.setRemoteDescription(m.data).then(function () { return pc.createAnswer(); }).then(function (a) {
      return pc.setLocalDescription(a);
    }).then(function () {
      post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'answer', to: m.from, data: pc.localDescription, scope: 'local' });
    }).catch(function () {});
  } else if (m.kind === 'answer') {
    pc.setRemoteDescription(m.data).catch(function () {});
  } else if (m.kind === 'ice') {
    pc.addIceCandidate(m.data).catch(function () {});
  }
}
function lvApply(loc) {
  var v = lvEl();
  if (!v || !LV.mine) return;
  var t = Number(loc.at) || 0;
  LV.applying = Date.now();
  try {
    if (Math.abs((v.currentTime || 0) - t) > 0.7) v.currentTime = t;
    if (loc.playing) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    else v.pause();
  } catch (e) {}
}
function lvCmd(c) {
  var v = lvEl();
  if (!v) return;
  post('/api/watch/local', { code: S.code, playerId: S.playerId, action: 'cmd', cmd: c, t: v.currentTime || 0, dur: v.duration || 0 });
}
function lvBind() {
  var v = lvEl();
  if (!v || v.__lvBound) return;
  v.__lvBound = true;
  function own() { return LV.mine && (Date.now() - LV.applying) > 900; }
  v.addEventListener('play', function () { if (own()) lvCmd('play'); });
  v.addEventListener('pause', function () { if (own()) lvCmd('pause'); });
  v.addEventListener('seeked', function () { if (own()) lvCmd('seek'); });
}
function lvFanout(st) {
  if (!LV.stream) return;
  var players = (st && st.players && st.players.length) ? st.players : (((S.state || {}).players) || S.players || []);
  players.forEach(function (p) { if (p.id !== S.playerId && p.connected) lvConnect(p.id, true); });
}
function lvNeedTap(on) {
  LV.needsTap = !!on;
  if ($('watchLocalSoundBtn')) $('watchLocalSoundBtn').classList.toggle('hidden', !LV.needsTap);
}
$('watchLocalSoundBtn').onclick = function () {
  var v = lvEl();
  if (!v) return;
  v.muted = false;
  var p = v.play(); if (p && p.catch) p.catch(function () {});
  if (LV.ac && LV.ac.state === 'suspended') LV.ac.resume().catch(function () {});
  lvNeedTap(false);
  renderWatchLocal(S, { local: lvLoc() });
};
// the pick button is a label for the file input, so the phone opens its picker on the first tap
$('watchLocalFile').onchange = function () {
  var f = this.files && this.files[0];
  var v = lvEl();
  if (!f || !v) return;
  LV.mine = true;
  LV.applied = 0;
  Object.keys(LV.peers).forEach(function (k) { try { LV.peers[k].close(); } catch (e) {} });
  LV.peers = {};
  lvDropRemote();
  if (v.__url) { try { URL.revokeObjectURL(v.__url); } catch (e) {} }
  var url = URL.createObjectURL(f);
  v.__url = url;
  try { v.srcObject = null; } catch (e) {}
  v.src = url;
  v.muted = false;
  v.load();
  lvNeedTap(false);
  if ($('watchLocalWait')) $('watchLocalWait').classList.remove('on');
  try { if (W.p && W.p.pauseVideo) W.p.pauseVideo(); } catch (e) {}
  lvAudioContext();
  lvBind();
  // play from the file on this phone straight away, before anything is sent anywhere
  function startMuted() {
    v.muted = true;
    var q = v.play(); if (q && q.catch) q.catch(function () {});
    lvNeedTap(true);
    if ($('watchSound')) $('watchSound').classList.remove('hidden');
    if (typeof watchToolsSync === 'function') watchToolsSync();
  }
  var go = v.play();
  if (go && go.catch) go.catch(startMuted);
  setTimeout(function () { if (v.paused && !v.ended) startMuted(); }, 700);
  lvNote(ccT('Playing on this phone. Sending it to the room…', 'عم يشتغل على هالتلفون. عم ينبعت للغرفة…'));
  // tell the room now, so the other phone can connect while this one is already playing
  post('/api/watch/local', { code: S.code, playerId: S.playerId, action: 'pick', name: f.name, dur: 0, sound: true }).catch(function () { lvNote(ccT('It plays here, but the room did not take it.', 'عم يشتغل هون، بس الغرفة ما قبلته.')); });
  var sent = false;
  function sendIt() {
    if (sent) return;
    sent = true;
    if (!LV.stream) {
      LV.stream = lvAudio(lvCapture(v), v);
      if (!LV.stream) { lvNote(ccT('This browser would not let the video be sent to the other phone.', 'هالمتصفح ما بيسمح يتبعت الفيديو للتلفون التاني.')); return; }
      LV.applied = (S.state && S.state.watch && S.state.watch.local) ? (S.state.watch.local.seq || 0) : LV.applied;
      lvFanout();
      lvCmd('play');
    }
    lvNote(ccT('Playing on this phone. The other phone gets it live from here.', 'عم يشتغل على هالتلفون. التلفون التاني عم يوصله مباشرة من هون.'));
  }
  if (!v.paused && v.currentTime > 0.05 && v.videoWidth) sendIt();
  else {
    v.addEventListener('playing', sendIt, { once: true });
    setTimeout(sendIt, 1600);
  }
  v.addEventListener('loadedmetadata', function () {
    LV.dur = v.duration || 0;
    if (LV.mine && !v.paused) post('/api/watch/local', { code: S.code, playerId: S.playerId, action: 'state', t: v.currentTime || 0, dur: LV.dur });
    if (typeof watchToolsSync === 'function') watchToolsSync();
  }, { once: true });
};
function renderWatchLocal(st, w) {
  var card = $('watchLocalCard');
  if (!card) return;
  if ($('watchLocalEyebrow')) $('watchLocalEyebrow').textContent = ccT('From your phone', 'من تلفونك');
  if ($('watchLocalPick')) $('watchLocalPick').textContent = ccT('Pick a video from this phone', 'اختار فيديو من هالتلفون');
  var loc = (w || {}).local || null;
  if (!loc) {
    if (!LV.mine) {
      $('watchLocalName').textContent = ccT('No video from a phone yet.', 'ما في فيديو من تلفون بعد.');
      $('watchLocalState').textContent = '';
      if ($('watchLocalStage')) $('watchLocalStage').classList.add('hidden');

    }
    return;
  }
  var mine = loc.pid === S.playerId;
  LV.mine = mine;
  LV.dur = Number(loc.dur) || LV.dur;
  $('watchLocalName').textContent = mine
    ? (loc.name || 'Video') + ccT(' (from your phone)', ' (من تلفونك)')
    : (loc.name || 'Video') + ccT(' (from ', ' (من ') + (loc.byName || 'them') + ')';

  var snd = $('watchLocalSound');
  var wait = $('watchLocalWait');
  if (!mine && loc && !LV.remote && loc.pid) {
    // nobody has offered the stream yet: ask the phone that holds the video
    if (!LV.askedAt || Date.now() - LV.askedAt > 5000) {
      LV.askedAt = Date.now();
      post('/api/rtc', { code: S.code, playerId: S.playerId, kind: 'need', to: loc.pid, data: null, scope: 'local' });
    }
  }
  if (wait) {
    var needWait = !mine && !LV.remote;
    wait.classList.toggle('on', needWait);
    wait.textContent = needWait ? (ccT('Connecting to ', 'عم يتوصل بـ ') + (loc.byName || ccT('their', 'تلفونهم')) + ccT(' video. It plays from their phone, so it starts as soon as they play it.', ' فيديو. الفيديو عم ينبعت من تلفونهم، فبيبلّش أول ما يبلّشوا.')) : '';
  }
  if ($('watchNowTitle')) $('watchNowTitle').textContent = loc.name || 'Video';
  if ($('watchNowBy')) $('watchNowBy').textContent = loc.byName ? ccT('from ', 'من ') + loc.byName : '';
  if ($('watchSyncText')) $('watchSyncText').textContent = loc.playing ? ccT('Playing on both phones', 'عم يشتغل على التلفونين') : ccT('Paused on both phones', 'موقّف على التلفونين');
  if ($('watchDot')) $('watchDot').classList.toggle('warn', false);
  if (snd) {
    var sndOn = mine ? (LV.hasAudio !== false) : (!!LV.inAudio && !LV.needsTap);
    snd.textContent = sndOn ? ccT('sound: on', 'الصوت: شغّال') : ccT('sound: off', 'الصوت: مطفّي');
    snd.style.color = sndOn ? '#7ef0b0' : '#fda4af';
  }

  var dur = Number(loc.dur) || 0;
  var t = lvPos(loc);

  {
    $('watchLocalState').textContent = (loc.byName ? loc.byName + ': ' : '') + (loc.playing ? ccT('playing', 'عم يشتغل') : ccT('paused', 'موقّف'));
  }
  if (mine) {
    if ($('watchLocalStage')) $('watchLocalStage').classList.remove('hidden');
    if (loc.seq > LV.applied && loc.cmd) { LV.applied = loc.seq; if (loc.by !== S.playerId) lvApply(loc); }
    if (LV.stream) lvFanout(st);
  } else if (LV.remote && $('watchLocalStage')) {
    $('watchLocalStage').classList.remove('hidden');
  }
  if (!LV.timer) {
    LV.timer = setInterval(function () {
      var l = lvLoc();
      if (!l) return;
      if (LV.mine && lvEl() && !lvEl().paused) {
        post('/api/watch/local', { code: S.code, playerId: S.playerId, action: 'state', t: lvEl().currentTime || 0, dur: lvEl().duration || 0 });
      } else if (!LV.mine) {
        var d = Number(l.dur) || 0;

      }
    }, 3000);
  }
}
// ---- YouTube search, shared with the room -----------------------------
// The server fetches YouTube's own results page and hands back ids and titles;
// the room keeps them, so both phones look at the same list.
function watchSearchErr(msg) { var e = $('watchSearchErr'); if (e) e.textContent = msg || ''; }
$('watchSearchBtn').onclick = function () {
  var q = ($('watchSearch').value || '').trim();
  if (!q) return;
  watchSearchErr('');
  $('watchSearchBtn').disabled = true;
  post('/api/watch/search', { code: S.code, playerId: S.playerId, q: q }).then(function (r) {
    $('watchSearchBtn').disabled = false;
    if (!r.ok || (r.body && r.body.ok === false)) {
      watchSearchErr(ccT('YouTube did not answer the search. Try again in a moment.', '\u064a\u0648\u062a\u064a\u0648\u0628 \u0645\u0627 \u062c\u0627\u0648\u0628 \u0639\u0644\u0649 \u0627\u0644\u0628\u062d\u062b. \u062c\u0631\u0651\u0628 \u0628\u0639\u062f \u0634\u0648\u064a.'));
    }
  }).catch(function () {
    $('watchSearchBtn').disabled = false;
    watchSearchErr(ccT('YouTube did not answer the search. Try again in a moment.', '\u064a\u0648\u062a\u064a\u0648\u0628 \u0645\u0627 \u062c\u0627\u0648\u0628 \u0639\u0644\u0649 \u0627\u0644\u0628\u062d\u062b. \u062c\u0631\u0651\u0628 \u0628\u0639\u062f \u0634\u0648\u064a.'));
  });
};
$('watchSearch').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); $('watchSearchBtn').click(); } });
var WATCH_PENDING = null;
function lenToSec(t) {
  var parts = String(t || '').split(':').map(function (x) { return parseInt(x, 10) || 0; });
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}
function renderWatchSearch(w) {
  var box = $('watchResults');
  if (!box) return;
  var s = w.search;
  var sig = (s && s.items && s.items.length) ? (s.q + '|' + s.items.map(function (x) { return x.video; }).join(',')) : '';
  if (box.getAttribute('data-sig') === sig) return;
  box.setAttribute('data-sig', sig);
  box.innerHTML = '';
  if (!s || !s.items || !s.items.length) return;
  s.items.forEach(function (it) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ghost';
    b.style.cssText = 'display:block;width:100%;text-align:start;padding:9px 10px;font-size:13px;line-height:1.3';
    b.textContent = it.title + (it.length ? '  ·  ' + it.length : '') + (it.channel ? '\n' + it.channel : '');
    b.style.whiteSpace = 'pre-line';
    b.onclick = function () {
      if ($('watchUrl')) $('watchUrl').value = it.video;
      WATCH_PENDING = { channel: it.channel || '', dur: lenToSec(it.length) };
      watchAdd();
      if ($('watchSearch')) $('watchSearch').value = '';
    };
    box.appendChild(b);
  });
}
$('watchUrl').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); watchAdd(); } });
// a tap on the phone video plays or pauses it, the way the YouTube one does
$('watchTap').onclick = function () {
  var lvv = $('watchLocalVideo');
  if (!lvv || lvv.style.display === 'none') return;   // a YouTube movie: the transport drives it
  if (lvv.paused) { var p = lvv.play(); if (p && p.catch) p.catch(function () {}); }
  else lvv.pause();
};
$('watchBig').onclick = function () { watchZoom(!WATCH_ZOOM); };
function watchSizeGet() {
  if (!WATCH_ZOOM) return 'small';
  return document.body.classList.contains('watchfull') ? 'full' : 'big';
}
// the embed keeps the pixel size it was built with, so a size change has to be handed to it
function watchFitPlayer() {
  try {
    var box = $('ytPlayer');
    if (!box || !W.p || !W.p.setSize) return;
    var r = box.getBoundingClientRect();
    if (r.width > 1 && r.height > 1) W.p.setSize(Math.round(r.width), Math.round(r.height));
  } catch (e) {}
}
// the embed keeps the pixel size it was built with: whenever the box changes, hand it the new one
function watchObservePlayer() {
  var el = $('ytPlayer');
  if (!el || !window.ResizeObserver || el.__ro) return;
  try {
    el.__ro = new ResizeObserver(function () {
      clearTimeout(el.__rot);
      el.__rot = setTimeout(watchFitPlayer, 140);
    });
    el.__ro.observe(el);
  } catch (e) {}
}
function watchFs(on) {
  try {
    if (on) {
      var el = $('watchView');
      if (el && el.requestFullscreen && !document.fullscreenElement) { var p = el.requestFullscreen(); if (p && p.catch) p.catch(function () {}); }
    } else if (document.fullscreenElement) {
      var q = document.exitFullscreen(); if (q && q.catch) q.catch(function () {});
    }
  } catch (e) {}
}
document.addEventListener('fullscreenchange', function () {
  // leaving fullscreen by any route (the phone's own gesture, the back button) lands in Big
  if (!document.fullscreenElement && document.body.classList.contains('watchfull')) {
    document.body.classList.remove('watchfull');
    watchToolsSync();
  }
});
function watchSizeSet(size) {
  var strip = $('callStrip');
  var clearPos = function () {
    if (!strip) return;
    strip.style.removeProperty('left'); strip.style.removeProperty('top');
    strip.style.removeProperty('right'); strip.style.removeProperty('bottom');
  };
  if (size === 'small') { document.body.classList.remove('watchfull'); watchFs(false); if (WATCH_ZOOM) watchZoom(false); clearPos(); if (typeof callPosApply === 'function') callPosApply(); }
  else if (size === 'big') { document.body.classList.remove('watchfull'); watchFs(false); if (!WATCH_ZOOM) watchZoom(true); clearPos(); if (typeof callPosApply === 'function') callPosApply(); }
  else { if (!WATCH_ZOOM) watchZoom(true); document.body.classList.add('watchfull'); clearPos(); watchFs(true); }
  if (document.body.classList.contains('watchroom')) {
    var st0 = $('callStrip');
    if (st0) st0.classList.toggle('floatcall', size !== 'small');
  }
  watchToolsSync();
  if (typeof wrSizePaint === 'function') wrSizePaint();
  // the call square changes size with the size row: place it again on the new size, and a spot
  // he dragged it to is restored, not thrown away
  if (document.body.classList.contains('callview') && window.callSquarePlace) setTimeout(window.callSquarePlace, 80);
  setTimeout(watchFitPlayer, 60);
  setTimeout(watchFitPlayer, 360);
  setTimeout(watchFitPlayer, 900);
}
// the size row: three explicit choices, kept in step with whatever size the room is in
var CHAT_HOME = null;
function roomChatPaint() {
  var btn = $('roomChatBtn'), sheet = $('roomChatSheet'), card = $('chatCard'), body = $('roomChatBody');
  if (!btn || !sheet || !card || !body) return;
  if (!CHAT_HOME) CHAT_HOME = { parent: card.parentNode, next: card.nextSibling };
  var rv = $('roomView');
  var inRoom = !!(rv && !rv.classList.contains('hidden'));
  var watch = document.body.classList.contains('watchroom');
  var lobby = document.body.classList.contains('watchlobby');
  var game = inRoom && !watch && !lobby;
  document.body.classList.toggle('gameroom', game);
  // Last Card carries its own room-chat control in its header, so the floating bubble would be
  // a second way in on that screen: everywhere else it is the only one and stays
  var ccView = $('ccView');
  var ccOn = !!(ccView && !ccView.classList.contains('hidden'));
  var ownChat = String((S.state || {}).game || '') === 'cc' && ccOn;
  document.body.classList.toggle('hasownchat', ownChat);
  // the watch room places the chat itself: watchRoomOrder puts the card in the room column.
  // Pulling it into the sheet and back on every body class change made the message bar bounce
  // between two parents, and moving a focused element drops it, so typing died on the first
  // letter and the bar went up and down under the thumb.
  if (watch) {
    if (rv && card.parentNode !== rv) rv.appendChild(card);
    roomChatOpen(false);
    return;
  }
  // the bubble is the way in whenever the game's own control is not on screen, so the chat
  // card belongs in the sheet in exactly those states
  if (!ownChat && card && card.parentNode !== body) body.appendChild(card);
  if (!game) {
    // every other screen keeps the chat card exactly where it was built
    if (CHAT_HOME.parent && card.parentNode !== CHAT_HOME.parent) CHAT_HOME.parent.insertBefore(card, CHAT_HOME.next || null);
    roomChatOpen(false);
    return;
  }
  if (card.parentNode !== body) body.appendChild(card);
}
function roomChatOpen(on) {
  var sheet = $('roomChatSheet'), scrim = $('roomChatScrim'), btn = $('roomChatBtn');
  if (!sheet || !scrim || !btn) return;
  var want = (typeof on === 'boolean') ? on : sheet.classList.contains('hidden');
  // asking for the state the sheet is already in must not run the close path: that blurs the
  // composer, and the first keystroke sets a body class that repaints the room, so the sheet
  // closed itself mid word and the input lost every letter after the first
  if (want === !sheet.classList.contains('hidden')) return;
  sheet.classList.toggle('hidden', !want);
  scrim.classList.toggle('hidden', !want);
  btn.setAttribute('aria-expanded', want ? 'true' : 'false');
  if (want) {
    var bd = $('roomChatBadge'); if (bd) bd.classList.add('hidden');
    var ph = $('chatInput'); if (ph) ph.setAttribute('placeholder', 'Message');
    setTimeout(function () { var i = $('chatInput'); if (i && !i.disabled) i.focus(); }, 220);
    var list = $('chatList'); if (list) list.scrollTop = list.scrollHeight;
  } else {
    var i2 = $('chatInput');
    if (i2) { i2.setAttribute('placeholder', 'Message this room'); if (document.activeElement === i2) i2.blur(); }
  }
}
(function sndCallWire() {
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#wrSndBtn, #wrCallBtn') : null;
    if (!t) return;
    if (t.id === 'wrSndBtn') sndToggle(); else callToggle();
  });
  var strip = $('callStrip');
  if (strip) new MutationObserver(function () { sndApply(); }).observe(strip, { childList: true });
  new MutationObserver(function () { sndApply(); }).observe(document.body, { childList: true, subtree: true });
  var firstPaint = function () {
    try { if (typeof SND !== 'undefined' && SND && localStorage.getItem('fingers-mute') === '1') SND.on = false; } catch (e) {}
    sndPaint(); sndApply(); callPaint();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', firstPaint);
  else firstPaint();
})();
(function roomChatWire() {
  // the button and the sheet are parsed after this script, so the wiring is delegated
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#roomChatBtn, #roomChatClose, #roomChatScrim') : null;
    if (!t) return;
    if (t.id === 'roomChatBtn') { roomChatOpen(); }
    else { roomChatOpen(false); }
  });
  document.addEventListener('keydown', function (e) {
    var sheet = $('roomChatSheet');
    if (e.key === 'Escape' && sheet && !sheet.classList.contains('hidden')) roomChatOpen(false);
  });
  var unread = $('chatUnread'), badge = $('roomChatBadge');
  if (unread && badge) {
    var sync = function () {
      var sheet = $('roomChatSheet');
      var n = unread.classList.contains('hidden') ? 0 : (parseInt(unread.textContent, 10) || 0);
      badge.textContent = String(n);
      badge.classList.toggle('hidden', !n || (sheet && !sheet.classList.contains('hidden')));
    };
    new MutationObserver(sync).observe(unread, { attributes: true, childList: true, characterData: true, subtree: true });
    sync();
  }
  var rv = $('roomView');
  if (rv) new MutationObserver(function () { roomChatPaint(); }).observe(rv, { attributes: true, attributeFilter: ['class'] });
  var cv = $('ccView');
  if (cv) new MutationObserver(function () { roomChatPaint(); }).observe(cv, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(function () { roomChatPaint(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
})();
function wrViewPaint() {
  var zoom = document.body.classList.contains('watchzoom');
  var room = document.body.classList.contains('watchroom');
  var ctl = $('wrViewCtl'), tools = $('watchTools'), view = $('watchView'), strip = $('callStrip');
  if (!room || !ctl) return;
  // Big and Full: the video covers the room, so the size row rides with the transport
  // (same tap-to-show chrome) and the people float over the picture instead of vanishing.
  if (zoom && tools && ctl.parentNode !== tools) tools.appendChild(ctl);
  if (!zoom && view && tools && tools.parentNode === view && ctl.parentNode !== view) view.insertBefore(ctl, tools.nextSibling);
  var keys = ['position','left','right','top','bottom','margin','z-index','background','border-radius','padding','pointer-events','opacity','width'];
  if (zoom) {
    // the video covers the room and the chrome auto-hides, so the size row keeps its own
    // seat over the picture: always visible, always tappable, out of the X's way
    ctl.style.setProperty('position','fixed','important');
    ctl.style.setProperty('left','10px','important');
    ctl.style.setProperty('right','62px','important');
    ctl.style.setProperty('top','calc(10px + env(safe-area-inset-top,0px))','important');
    ctl.style.setProperty('bottom','auto','important');
    ctl.style.setProperty('margin','0','important');
    ctl.style.setProperty('width','auto','important');
    ctl.style.setProperty('z-index','245','important');
    ctl.style.setProperty('opacity','1','important');
    ctl.style.setProperty('pointer-events','auto','important');
    ctl.style.setProperty('flex','0 0 auto','important');
  } else {
    keys.forEach(function (k) { ctl.style.removeProperty(k); });
    ctl.style.removeProperty('flex');
  }
  // the watch room's call square keeps its own seat and its own saved spot: the docked-row
  // rules below must never take its inline position away
  if (document.body.classList.contains('watchroom') && document.body.classList.contains('callview')) return;
  if (!strip) return;
  var on = zoom && strip.classList.contains('floatcall') && !document.body.classList.contains('callview');
  var tiles = [].slice.call(strip.querySelectorAll(':scope > div[id^="tile-"]'));
  if (on) {
    strip.style.setProperty('position','fixed','important');
    strip.style.setProperty('left','10px','important');
    strip.style.setProperty('right','auto','important');
    strip.style.setProperty('top','auto','important');
    strip.style.setProperty('bottom','calc(70px + env(safe-area-inset-bottom,0px))','important');
    strip.style.setProperty('display','flex','important');
    strip.style.setProperty('flex-direction','row','important');
    strip.style.setProperty('align-items','center','important');
    strip.style.setProperty('gap','6px','important');
    strip.style.setProperty('padding','4px','important');
    strip.style.setProperty('height','auto','important');
    strip.style.setProperty('width','auto','important');
    strip.style.setProperty('max-width','calc(100% - 20px)','important');
    strip.style.setProperty('background','rgba(12,9,20,.72)','important');
    strip.style.setProperty('border','1px solid rgba(255,255,255,.14)','important');
    strip.style.setProperty('border-radius','14px','important');
    strip.style.setProperty('z-index','240','important');
    // the call stays visible while the rest of the chrome auto-hides
    strip.style.setProperty('opacity','1','important');
    strip.style.setProperty('pointer-events','auto','important');
    tiles.forEach(function (t) {
      t.style.setProperty('width','58px','important');
      t.style.setProperty('height','66px','important');
      t.style.setProperty('flex','0 0 auto','important');
      t.style.setProperty('border-radius','12px','important');
    });
  } else {
    ['position','left','right','top','bottom','display','flex-direction','align-items','gap','padding','height','width','max-width','background','border','border-radius','z-index','opacity','pointer-events'].forEach(function (k) { strip.style.removeProperty(k); });
    tiles.forEach(function (t) { ['width','height','flex','border-radius'].forEach(function (k) { t.style.removeProperty(k); }); });
  }
}
function wrSizePaint() {
  var seg = $('wrSizeSeg');
  if (!seg) return;
  var now = watchSizeGet();
  [].forEach.call(seg.querySelectorAll('button'), function (b) {
    b.setAttribute('aria-pressed', b.getAttribute('data-size') === now ? 'true' : 'false');
  });
}
if ($('wrSizeSeg')) {
  $('wrSizeSeg').addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('button[data-size]') : null;
    if (!b) return;
    watchSizeSet(b.getAttribute('data-size'));
    wrSizePaint();
  });
}
// what this device can really do: a button that cannot work is not shown at all
var CAN_ROTATE = (function () {
  try {
    if (!screen.orientation || typeof screen.orientation.lock !== 'function') return false;
    if (!(navigator.maxTouchPoints > 0)) return false;                  // a laptop screen does not turn
    if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return false;     // Safari has no lock
    if (navigator.userAgent.indexOf('Macintosh') >= 0 && navigator.maxTouchPoints > 1) return false;
    return true;
  } catch (e) { return false; }
})();
var CAN_PIP = (function () {
  try {
    if (document.pictureInPictureEnabled) return true;
    var v = document.createElement('video');
    return typeof v.webkitSetPresentationMode === 'function';
  } catch (e) { return false; }
})();
function wrPlatformPaint() {
  var rot = $('wrRotate'), pip = $('wrPip');
  if (rot) rot.classList.toggle('hidden', !CAN_ROTATE);
  // a YouTube movie is a cross-origin frame: its picture in picture belongs to the player,
  // so the button only exists for the phone's own video
  var localPip = !!(CAN_PIP && watchSource() === 'local');
  if (pip) pip.classList.toggle('hidden', !localPip);
}
// rotate: the orientation API where the browser has it, an honest answer where it does not
if ($('wrRotate')) $('wrRotate').onclick = function () {
  var so = screen.orientation;
  if (!so || !so.lock) { wrToast('This browser cannot rotate the screen. Turn the phone instead.'); return; }
  var go = function () {
    try {
      var p = so.lock('landscape');
      if (p && p.catch) p.catch(function () { wrToast('This browser would not rotate. Turn the phone instead.'); });
    } catch (e) { wrToast('This browser would not rotate. Turn the phone instead.'); }
  };
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    var q = document.documentElement.requestFullscreen();
    if (q && q.then) q.then(go, function () { wrToast('This browser would not rotate. Turn the phone instead.'); });
    else go();
  } else go();
};
// picture in picture: only where the player really allows it, never faked
if ($('wrPip')) $('wrPip').onclick = function () {
  var src = watchSource();
  // a YouTube embed is a cross-origin iframe: its picture in picture is the player's own
  // control, and nothing on this page can ask for it. Say so instead of pretending.
  if (src === 'yt') { wrToast('Picture in picture is not available here. Use the player\u2019s own full screen.'); return; }
  var v = $('watchLocalVideo') || document.querySelector('#watchStage video');
  if (v && v.requestPictureInPicture && document.pictureInPictureEnabled) {
    var p = v.requestPictureInPicture();
    if (p && p.catch) p.catch(function () { wrToast('Picture in picture was refused for this video.'); });
    return;
  }
  if (v && typeof v.webkitSetPresentationMode === 'function') {
    try { v.webkitSetPresentationMode('picture-in-picture'); return; } catch (e) {}
  }
  wrToast('Picture in picture is not available on this phone.');
};
$('watchFull').onclick = function () {
  var now = watchSizeGet();
  watchSizeSet(now === 'small' ? 'big' : now === 'big' ? 'full' : 'small');
};
// one player surface for both sources: the phone video and the YouTube embed
// answer the same row of controls, the same tap and the same rotation
// ---- a direct file link: our own video element, driven by the room's clock ----
// mp4 and webm play in the element itself; an m3u8 playlist goes through hls.js, which is served
// from this app, not from a CDN at runtime. Either way the room's timeline is the clock.
var DV = { url: '', kind: '', hls: null, loading: false, queue: [], note: '' };
function dvEl() { return $('directVideo'); }
function dvOn() { var w = (S.state && S.state.watch) || {}; return !!(w.direct && w.direct.url); }
function dvPos() { var v = dvEl(); var t = 0; try { t = Number(v && v.currentTime) || 0; } catch (e) { t = 0; } return isFinite(t) && t > 0 ? t : 0; }
function dvLoadHls(cb) {
  if (window.Hls) return cb();
  if (DV.loading) { DV.queue.push(cb); return; }
  DV.loading = true; DV.queue = [cb];
  var s = document.createElement('script');
  s.src = '/hls.min.js?v=__BUILD__';
  s.onload = function () { DV.loading = false; var q = DV.queue || []; DV.queue = []; q.forEach(function (f) { try { f(); } catch (e) {} }); };
  s.onerror = function () { DV.loading = false; DV.queue = []; DV.note = ccT('The playlist player did not load.', 'مشغّل البلاي ليست ما تحمّل.'); };
  document.head.appendChild(s);
}
function dvSrc(w) {
  var v = dvEl();
  if (!v) return;
  var d = (w || {}).direct || {};
  var url = String(d.url || '');
  if (!url) return;
  var kind = String(d.kind || 'file');
  if (DV.url === url && DV.kind === kind && (v.src || DV.hls)) return;
  DV.url = url; DV.kind = kind; DV.note = '';
  if (DV.hls) { try { DV.hls.destroy(); } catch (e) {} DV.hls = null; }
  var native = '';
  try { native = v.canPlayType('application/vnd.apple.mpegurl') || v.canPlayType('application/x-mpegurl') || ''; } catch (e) { native = ''; }
  if (kind === 'hls' && !native) {
    dvLoadHls(function () {
      if (DV.url !== url) return;
      var v2 = dvEl();
      if (!v2) return;
      if (!window.Hls || !window.Hls.isSupported()) { v2.src = url; return; }
      var h = new window.Hls({ maxBufferLength: 24, liveSyncDurationCount: 3 });
      DV.hls = h;
      h.on(window.Hls.Events.ERROR, function (ev, data) {
        if (data && data.fatal) {
          try { h.destroy(); } catch (e) {}
          DV.hls = null;
          DV.note = ccT('That playlist would not play.', 'هالبلاي ليست ما اشتغلت.');
        }
      });
      h.loadSource(url);
      h.attachMedia(v2);
    });
    return;
  }
  v.src = url;
  try { v.load(); } catch (e) {}
}
// the element follows the room, not the other way round: the room's second is the target
function dvTick() {
  if (!S.state || S.state.game !== 'watch') return;
  var w = watchNow(S.state);
  var v = dvEl();
  if (!v) return;
  if (!w.direct) { if (DV.url) { DV.url = ''; DV.kind = ''; if (DV.hls) { try { DV.hls.destroy(); } catch (e) {} DV.hls = null; } try { v.removeAttribute('src'); v.load(); } catch (e) {} } return; }
  dvSrc(w);
  // the length of the file is the room's length too: the scrubber and the clock need it
  if (v.duration > 0 && Math.abs((Number(w.dur) || 0) - v.duration) > 0.5 && DV.durFor !== DV.url) {
    DV.durFor = DV.url;
    post('/api/watch/sync', { code: S.code, playerId: S.playerId, reason: 'dur', dur: v.duration });
  }
  var target = watchPosServer(w);
  var playing = String(w.state || '') === 'PLAYING';
  var cur = dvPos();
  // a pause lands both phones on the same frame, not on whatever second each one stopped at
  var tol = playing ? 0.45 : 0.3;
  if (Math.abs(cur - target) > tol) { try { v.currentTime = target; } catch (e) {} }
  // both phones say they are ready, so the room picks one start instant instead of waiting out
  // its fallback: the picture moves on the same beat
  if (playing && !w.startAt && v.readyState >= 3 && DV.readyFor !== (w.seq || 0)) {
    DV.readyFor = w.seq || 0;
    post('/api/watch/ready', { code: S.code, playerId: S.playerId });
  }
  if (playing && v.paused) {
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () {
      // a phone that has not tapped anything yet cannot start with sound: start muted, and the
      // room's own Mute control is what turns it back on
      if (!v.muted) { v.muted = true; var p2 = v.play(); if (p2 && p2.catch) p2.catch(function () {}); }
    });
  } else if (!playing && !v.paused) { try { v.pause(); } catch (e) {} }
  // the transport's clock and scrubber follow this element, since there is no embed to ask
  watchTransportSync();
}
setInterval(dvTick, 400);
function watchSource() {
  var v = $('watchLocalVideo');
  if (v && v.style.display !== 'none' && (v.srcObject || v.src)) return 'local';
  var w = (S.state && S.state.watch) || {};
  var dv = $('directVideo');
  if (w.direct && w.direct.url && dv && dv.style.display !== 'none') return 'direct';
  if (w.video && W.p) return 'yt';
  return '';
}
// a tap shows its result on this phone immediately and the room catches up behind it:
// the override holds the button's own state until the room confirms it or 3s pass
function watchOptSet(playing) { W.opt = { playing: !!playing, at: Date.now() }; }
function watchOptNow() {
  if (!W.opt) return null;
  var w = watchNow(S.state);
  var rs = String(w.state || '');
  var roomPlaying = (rs === 'PLAYING' || rs === 'SCHEDULED');
  if (Date.now() - W.opt.at > 3000 || roomPlaying === W.opt.playing) { W.opt = null; return null; }
  return W.opt.playing;
}
function watchPlayingNow() {
  var src = watchSource();
  if (src === 'local') { var v = $('watchLocalVideo'); return !!(v && !v.paused); }
  // the room owns play and pause: the label and the tap must both follow the room, not this
  // phone's player, or a phone that is buffering reads "Play" while the room is playing and the
  // tap sends the opposite command. A phone whose own player never came up still follows the
  // room, so its button tells the truth and its tap pauses as well as plays.
  var w = watchNow(S.state);
  if (src === 'yt' || w.video || w.direct) {
    var opt = watchOptNow();
    if (opt !== null) return opt;
    var s = String(w.state || '');
    if (s === 'PLAYING' || s === 'SCHEDULED') return true;
    if (s === 'PAUSED' || s === 'ENDED' || s === 'EMPTY') return false;
    return !!w.playing;
  }
  return false;
}
function watchSeekTo(t) {
  var src = watchSource();
  if (src === 'direct') {
    var dv = dvEl();
    if (dv) { try { dv.currentTime = Math.max(0, Number(t) || 0); } catch (e) {} }
    watchCmd('seek', Math.max(0, Number(t) || 0));
    return;
  }
  if (src === 'local') {
    var v = $('watchLocalVideo');
    if (!v) return;
    if (LV.mine) { try { v.currentTime = t; } catch (e) {} lvCmd('seek'); }
    else { var loc = lvLoc() || {}; post('/api/watch/local', { code: S.code, playerId: S.playerId, action: 'cmd', cmd: 'seek', t: t, dur: Number(loc.dur) || 0 }); }
    return;
  }
  if (src === 'yt') {
    try { W.p.seekTo(t, true); } catch (e) {}
    watchCmd('seek', t);
  }
}
function watchNudge(by) {
  var src = watchSource();
  if (src === 'direct') {
    var dvv = dvEl();
    var dd = dvv ? (dvv.duration || 0) : 0;
    var tt = dvPos() + by;
    if (dd) tt = Math.min(tt, dd - 0.3);
    watchSeekTo(Math.max(0, tt));
    return;
  }
  if (src === 'local') {
    var v = $('watchLocalVideo');
    if (!v) return;
    var loc = lvLoc() || {};
    var dur = LV.mine ? (v.duration || 0) : (Number(loc.dur) || 0);
    var cur = LV.mine ? (v.currentTime || 0) : lvPos(loc);
    watchSeekTo(Math.max(0, Math.min(cur + by, dur ? dur - 0.3 : 1e9)));
    return;
  }
  if (src === 'yt') {
    var t = 0;
    try { t = W.p.getCurrentTime() || 0; } catch (e) {}
    watchSeekTo(Math.max(0, t + by));
  }
}
function watchTogglePlay() {
  var src = watchSource();
  if (src === 'direct') {
    // the tap commands the room; the element moves at once so the picture answers the tap
    var dvt = dvEl();
    var was = watchPlayingNow();
    var at = dvPos();
    if (dvt) { try { if (was) dvt.pause(); else { var dp = dvt.play(); if (dp && dp.catch) dp.catch(function () {}); } } catch (e) {} }
    watchOptSet(!was);
    watchToolsSync();
    post('/api/watch/sync', { code: S.code, playerId: S.playerId, mediaTime: at, playing: !was, reason: was ? 'pause' : 'play' });
    return;
  }
  if (src === 'local') {
    var v = $('watchLocalVideo');
    if (!v) return;
    if (v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    else v.pause();
    return;
  }
  // the tap commands the room even when this phone's own player is not up yet: a phone whose
  // YouTube player had not loaded swallowed the tap completely, so Play did nothing for the
  // host and the room never started. The picture follows once the player is ready.
  var w = watchNow(S.state);
  if (!w.video && !w.direct) return;
  var wasPlaying = watchPlayingNow();
  // the picture moves first, the label moves with it, the command goes after
  if (W.p) { try { if (wasPlaying) W.p.pauseVideo(); else W.p.playVideo(); } catch (e) {} }
  watchOptSet(!wasPlaying);
  watchToolsSync();
  watchCmd(wasPlaying ? 'pause' : 'play');
  setTimeout(function () { watchToolsSync(); }, 250);
}
$('watchModeBtn').onclick = function () {
  var w = watchNow(S.state);
  var want = (w.mode === 'everyone') ? 'host' : 'everyone';
  post('/api/watch/mode', { code: S.code, playerId: S.playerId, mode: want });
};
$('watchQueueBtn').onclick = function () {
  var open = document.body.classList.toggle('watchsheet');
  var b = $('watchQueueBtn');
  if (b) b.textContent = open ? 'Close' : 'Queue';
};
$('watchCams').onclick = function () {
  var on = document.body.classList.toggle('cam-hidden');
  var b = $('watchCams');
  if (b) b.textContent = on ? 'Show cams' : 'Hide cams';
};
// the play that sits in the middle of the movie: it commands the room, exactly like the
// transport button, so both phones pause and play together
if ($('watchPlayBig')) $('watchPlayBig').onclick = function (ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  var w = watchNow(S.state);
  var can = !!(S.state && S.state.host === S.playerId) || (w.mode === 'everyone');
  if (!can) return;
  watchTogglePlay();
  watchChromeShow();
};
function watchPlayBigSync() {
  var b = $('watchPlayBig');
  if (!b) return;
  var w = watchNow(S.state);
  var mediaOn = !!(w.video || w.direct || (W.p && W.ready));
  var can = !!(S.state && S.state.host === S.playerId) || (w.mode === 'everyone');
  var playing = watchPlayingNow();
  var poster = $('watchPoster');
  var posterUp = !!(poster && !poster.classList.contains('hidden'));
  var show = !!(mediaOn && can && !playing && !W.localPaused && !posterUp);
  b.classList.toggle('hidden', !show);
  b.textContent = '\u25B6';
}
$('watchPlay').onclick = watchTogglePlay;
$('watchPosterPlay').onclick = function (ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  var el = $('watchPoster');
  if (el) el.classList.add('hidden');
  watchTogglePlay();
};
(function () {
  var row = $('watchScrub');
  if (!row) return;
  row.addEventListener('pointerdown', function () { W.scrubbing = true; });
  row.addEventListener('pointerup', function () { W.scrubbing = false; });
  row.addEventListener('input', function () {
    var dur = 0;
    if (watchSource() === 'direct') { var dv1 = $('directVideo'); dur = dv1 ? (dv1.duration || 0) : 0; }
    else { try { dur = W.p.getDuration() || 0; } catch (e) { dur = 0; } }
    if (!dur) return;
    var t = (Number(row.value) / 1000) * dur;
    var lab = $('watchTime');
    if (lab) lab.textContent = watchClock(t) + ' / ' + watchClock(dur);
    W.scrubTo = t;
  });
  row.addEventListener('change', function () {
    var dur = 0;
    if (watchSource() === 'direct') { var dv2 = $('directVideo'); dur = dv2 ? (dv2.duration || 0) : 0; }
    else { try { dur = W.p.getDuration() || 0; } catch (e) { dur = 0; } }
    W.scrubbing = false;
    if (!dur || W.scrubTo == null) return;
    var t = Math.max(0, Math.min(dur - 0.5, W.scrubTo));
    W.scrubTo = null;
    W.seekUntil = Date.now() + 1200;
    watchSeekTo(t);
  });
})();
$('watchRejoin').onclick = function () {
  W.localPaused = false; W.localPauseSince = 0;
  watchApply(true);
  watchToolsSync();
};
$('watchBack').onclick = function () { watchNudge(-10); };
$('watchFwd').onclick = function () { watchNudge(10); };
$('watchSound').onclick = function () {
  var lvv = $('watchLocalVideo');
  if (lvv && lvv.style.display !== 'none') {
    lvv.muted = false;
    var p = lvv.play(); if (p && p.catch) p.catch(function () {});
    if (LV.ac && LV.ac.state === 'suspended') LV.ac.resume().catch(function () {});
    lvNeedTap(false);
    renderWatchLocal(S, { local: lvLoc() });
    $('watchSound').classList.add('hidden');
    return;
  }
  try { W.p.unMute(); W.p.setVolume(100); } catch (e) {}
  $('watchSound').classList.add('hidden');
};
// ---- the movie's own controls: mute, and subtitles when the video carries them ----
function watchMutedNow() {
  try {
    var lvv = $('watchLocalVideo');
    if (lvv && lvv.style.display !== 'none') return !!lvv.muted;
    var dvm = $('directVideo');
    if (dvm && dvm.style.display !== 'none') return !!dvm.muted;
    if (W.p && W.p.isMuted) return !!W.p.isMuted();
  } catch (e) {}
  return false;
}
function watchMuteSet(on) {
  var lvv = $('watchLocalVideo');
  if (lvv && lvv.style.display !== 'none') lvv.muted = !!on;
  var dvm = $('directVideo');
  if (dvm && dvm.style.display !== 'none') dvm.muted = !!on;
  try { if (W.p) { if (on) W.p.mute(); else { W.p.unMute(); W.p.setVolume(100); } } } catch (e) {}
  watchToolsSync();
}
if ($('watchMute')) $('watchMute').onclick = function () { watchMuteSet(!watchMutedNow()); watchChromeShow(); };

var CC_TRACKS = [], CC_LANG = '', CC_VIDEO = '';
function watchCCTracks() {
  try {
    if (!W.p || !W.ready || !W.p.getOption) return [];
    var t = W.p.getOption('captions', 'tracklist');
    if (!t || !t.length) return [];
    return t.filter(function (x) { return x && x.languageCode; });
  } catch (e) { return []; }
}
function watchCCPaint() {
  var menu = $('watchCCMenu');
  if (!menu) return;
  var out = '<button type="button" data-lang=""' + (CC_LANG ? '' : ' aria-pressed="true"') + '>' + escText(ccT('Off', '\u0628\u062f\u0648\u0646')) + '</button>';
  CC_TRACKS.forEach(function (t) {
    var nm = t.displayName || t.languageCode || '';
    out += '<button type="button" data-lang="' + escText(t.languageCode) + '"' + (CC_LANG === t.languageCode ? ' aria-pressed="true"' : '') + '>' + escText(nm) + '</button>';
  });
  menu.innerHTML = out;
}
function watchCCSync() {
  var sb = $('watchSubs');
  if (sb) sb.classList.toggle('hidden', !document.body.classList.contains('watchroom'));
  var ab = $('watchAudio');
  if (ab) ab.classList.toggle('hidden', !document.body.classList.contains('watchroom'));
  var b = $('watchCC');
  if (!b) return;
  if (W.video !== CC_VIDEO) { CC_VIDEO = W.video || ''; CC_LANG = ''; }
  CC_TRACKS = watchCCTracks();
  var on = CC_TRACKS.length > 0;
  b.classList.toggle('hidden', !on);
  b.classList.toggle('on', !!CC_LANG);
  b.setAttribute('aria-pressed', CC_LANG ? 'true' : 'false');
  b.title = on ? ccT('Subtitles', '\u062a\u0631\u062c\u0645\u0629') : '';
  if (!on) { var m = $('watchCCMenu'); if (m) m.classList.add('hidden'); }
}
function watchCCOpen(on) {
  var menu = $('watchCCMenu'), b = $('watchCC');
  if (!menu || !b) return;
  if (!on) { menu.classList.add('hidden'); return; }
  watchCCPaint();
  menu.classList.remove('hidden');
  var r = b.getBoundingClientRect();
  menu.style.setProperty('left', '0px', 'important');
  var w = menu.getBoundingClientRect().width || 180;
  var left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), Math.max(8, window.innerWidth - w - 8));
  menu.style.setProperty('left', Math.round(left) + 'px', 'important');
  menu.style.setProperty('bottom', Math.round(window.innerHeight - r.top + 8) + 'px', 'important');
  menu.style.setProperty('top', 'auto', 'important');
  watchChromeShow();
}
function watchCCSet(lang) {
  CC_LANG = lang || '';
  try {
    if (W.p && W.p.setOption) {
      if (CC_LANG) W.p.setOption('captions', 'track', { languageCode: CC_LANG });
      else W.p.setOption('captions', 'track', {});
    }
  } catch (e) {}
  watchCCPaint(); watchCCSync(); watchCCOpen(false); watchChromeShow();
}
if ($('watchCC')) $('watchCC').onclick = function (ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  var m = $('watchCCMenu');
  watchCCOpen(!!(m && m.classList.contains('hidden')));
};
document.addEventListener('click', function (ev) {
  var t = ev.target;
  var m = $('watchCCMenu');
  if (t && t.closest && t.closest('#watchCCMenu')) {
    var pick = t.closest('button[data-lang]');
    if (pick) { ev.preventDefault(); watchCCSet(pick.getAttribute('data-lang')); }
    return;
  }
  if (!m || m.classList.contains('hidden')) return;
  if (t && t.closest && t.closest('#watchCC')) return;
  m.classList.add('hidden');
});
// ---- subtitles he adds himself: a link or a file, drawn over the movie on his own phone ----
// Per person and per video: nothing here is sent to the room, so one phone can read Arabic
// lines while the other reads none.
var SUBS = { tracks: [], on: -1 };
var SUBS_TICK = null, SUBS_AT = 0;
function subsKey() {
  var v = (typeof W !== 'undefined' && W.video) || (S.state && S.state.watch && S.state.watch.video) || '';
  return v ? ('fingers-subs:' + v) : '';
}
function subsLoad() {
  SUBS = { tracks: [], on: -1 };
  var k = subsKey();
  if (!k) return;
  try {
    var v = JSON.parse(localStorage.getItem(k) || 'null');
    if (v && Array.isArray(v.tracks)) {
      SUBS.tracks = v.tracks.filter(function (t) { return t && Array.isArray(t.cues) && t.cues.length; });
      SUBS.on = (typeof v.on === 'number' && v.on >= 0 && v.on < SUBS.tracks.length) ? v.on : -1;
    }
  } catch (e) {}
}
function subsSave() {
  var k = subsKey();
  if (!k) return;
  try { localStorage.setItem(k, JSON.stringify({ tracks: SUBS.tracks.slice(-6), on: SUBS.on })); } catch (e) {}
}
function subsStamp(v) {
  var m = /^\s*(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?\s*$/.exec(String(v || ''));
  if (!m) return null;
  var h = m[1] ? Number(m[1]) : 0, mi = Number(m[2]), se = Number(m[3]);
  var frac = m[4] ? Number((m[4] + '00').slice(0, 3)) / 1000 : 0;
  return h * 3600 + mi * 60 + se + frac;
}
function subsParse(txt) {
  var body = String(txt || '').replace(/\r/g, '').replace(/^\uFEFF/, '');
  var cues = [];
  body.split(/\n{2,}/).forEach(function (blk) {
    var lines = blk.split('\n').filter(function (l) { return l.trim() !== ''; });
    if (!lines.length) return;
    var at = -1;
    for (var i = 0; i < lines.length; i++) { if (lines[i].indexOf('-->') > -1) { at = i; break; } }
    if (at < 0) return;
    var m = /([\d:.,]+)\s*-->\s*([\d:.,]+)/.exec(lines[at]);
    if (!m) return;
    var s = subsStamp(m[1]), e = subsStamp(m[2]);
    if (s === null || e === null || e <= s) return;
    var text = lines.slice(at + 1).join('\n')
      .replace(/<[^>]*>/g, '')
      .replace(/\{[^}]*\}/g, '')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
      .trim();
    if (!text) return;
    cues.push({ s: Math.round(s * 1000) / 1000, e: Math.round(e * 1000) / 1000, t: text });
  });
  cues.sort(function (a, b) { return a.s - b.s; });
  return cues;
}
function subsAt(cues, t) {
  var lo = 0, hi = cues.length - 1, best = -1;
  while (lo <= hi) {
    var mid = (lo + hi) >> 1;
    if (cues[mid].s <= t) { best = mid; lo = mid + 1; } else hi = mid - 1;
  }
  if (best < 0) return null;
  // a line that has just ended is still the one on screen until the next starts
  var c = cues[best];
  if (t <= c.e + 0.25) return c;
  return null;
}
function subsRoomPos() {
  // the line follows the picture on this phone: the room's timeline drives the player, and the
  // player's own second is what he is looking at. The room's anchor is the fallback for the
  // moment before the player is up.
  try {
    if (typeof dvOn === 'function' && dvOn()) {
      var dt = dvPos();
      if (isFinite(dt) && dt >= 0) return dt;
    }
  } catch (e) {}
  try {
    if (W.p && W.ready && W.p.getCurrentTime) {
      var t = Number(W.p.getCurrentTime());
      if (isFinite(t) && t >= 0) return t;
    }
  } catch (e) {}
  try { return Math.max(0, Number(watchPosServer(watchNow(S.state))) || 0); } catch (e) { return 0; }
}
function subsLayer() {
  var el = document.getElementById('subsLayer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'subsLayer';
    el.className = 'hidden';
    el.innerHTML = '<span></span>';
    document.body.appendChild(el);
  }
  return el;
}
function subsPlace(el) {
  var yt = $('ytPlayer');
  var dvp = $('directVideo');
  if (dvp && dvp.style.display !== 'none') yt = dvp;
  var r = yt ? yt.getBoundingClientRect() : null;
  var box = (r && r.width > 40) ? r : { left: 0, top: 0, width: innerWidth, height: innerHeight, bottom: innerHeight, right: innerWidth };
  // above the transport row, and above the call square when it sits in that band
  // only what actually sits over the picture lifts the line: in Small the transport row is
  // under the movie, in Big and Full it lies on top of it
  var lift = 0;
  var tools = $('watchTools');
  var tb = tools ? tools.getBoundingClientRect() : null;
  if (tb && tb.height > 0 && tb.top < box.bottom && tb.bottom > box.top) lift = Math.max(lift, box.bottom - tb.top + 10);
  var cs = $('callStrip');
  if (cs && document.body.classList.contains('callview') && !cs.classList.contains('hidden')) {
    var cb = cs.getBoundingClientRect();
    if (cb.width > 0 && cb.top < box.bottom && cb.bottom > box.top) lift = Math.max(lift, box.bottom - cb.top + 10);
  }
  var band = lift;
  var left = Math.max(8, box.left + box.width * 0.05);
  var width = Math.max(140, box.width * 0.9);
  if (left + width > innerWidth - 8) width = innerWidth - 8 - left;
  el.style.setProperty('left', Math.round(left) + 'px', 'important');
  el.style.setProperty('width', Math.round(width) + 'px', 'important');
  var visBottom = Math.min(Math.max(box.bottom, 0), innerHeight);
  el.style.setProperty('bottom', Math.round(Math.max(0, innerHeight - visBottom) + band) + 'px', 'important');
  el.style.setProperty('top', 'auto', 'important');
}
function subsPaint() {
  var el = subsLayer();
  var tr = (SUBS.on >= 0) ? SUBS.tracks[SUBS.on] : null;
  if (!tr || !tr.cues.length || !document.body.classList.contains('watchroom')) {
    el.classList.add('hidden');
    return;
  }
  var cue = subsAt(tr.cues, subsRoomPos());
  var span = el.firstChild;
  if (!cue) { el.classList.add('hidden'); return; }
  if (span.textContent !== cue.t) span.textContent = cue.t;
  el.classList.remove('hidden');
  subsPlace(el);
}
function subsTick() {
  SUBS_TICK = requestAnimationFrame(function () { subsPaint(); subsTick(); });
}
function subsRun() {
  var on = SUBS.on >= 0 && SUBS.tracks.length > 0;
  if (on && !SUBS_TICK) subsTick();
  if (!on && SUBS_TICK) { cancelAnimationFrame(SUBS_TICK); SUBS_TICK = null; }
  var el = document.getElementById('subsLayer');
  if (!on && el) el.classList.add('hidden');
}
function subsNote(msg) {
  var p = $('subsNote');
  if (!p) return;
  p.textContent = msg || '';
  p.classList.toggle('hidden', !msg);
}
function subsMenuPaint() {
  var m = $('watchSubsMenu');
  if (!m) return;
  var out = '<button type="button" data-track="-1"' + (SUBS.on < 0 ? ' aria-pressed="true"' : '') + '>' + escText(ccT('Off', '\u0628\u062f\u0648\u0646')) + '</button>';
  SUBS.tracks.forEach(function (t, i) {
    out += '<button type="button" data-track="' + i + '"' + (SUBS.on === i ? ' aria-pressed="true"' : '') + '>' + escText(t.name || ('Track ' + (i + 1))) + '</button>';
  });
  out += '<button type="button" data-add="1" class="sa-add">+ ' + escText(ccT('Add subtitles', '\u0636\u064a\u0641 \u062a\u0631\u062c\u0645\u0629')) + '</button>';
  m.innerHTML = out;
}
function subsButtonPaint() {
  var b = $('watchSubs');
  if (!b) return;
  var on = SUBS.on >= 0 && SUBS.tracks[SUBS.on];
  b.textContent = on ? (SUBS.tracks[SUBS.on].name || 'Subs') : 'Subs';
  b.classList.toggle('on', !!on);
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
}
function subsMenuOpen(open) {
  var m = $('watchSubsMenu'), b = $('watchSubs');
  if (!m || !b) return;
  if (!open) { m.classList.add('hidden'); return; }
  subsMenuPaint();
  m.classList.remove('hidden');
  var r = b.getBoundingClientRect();
  var w = m.getBoundingClientRect().width || 190;
  var left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), Math.max(8, innerWidth - w - 8));
  m.style.setProperty('left', Math.round(left) + 'px', 'important');
  m.style.setProperty('bottom', Math.round(innerHeight - r.top + 8) + 'px', 'important');
  m.style.setProperty('top', 'auto', 'important');
  watchChromeShow();
}
function subsAddOpen(open) {
  var p = $('watchSubsAdd');
  if (!p) return;
  p.classList.toggle('hidden', !open);
  if (open) {
    subsNote('');
    var u = $('subsUrl');
    if (u) setTimeout(function () { try { u.focus(); } catch (e) {} }, 60);
  }
  watchChromeShow();
}
function subsAddText(txt, name) {
  var cues = subsParse(txt);
  if (!cues.length) { subsNote(ccT('That file could not be read as subtitles.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0627 \u0647\u0627\u0644\u0645\u0644\u0641 \u0643\u062a\u0631\u062c\u0645\u0629.')); return false; }
  SUBS.tracks.push({ name: String(name || ('Track ' + (SUBS.tracks.length + 1))).slice(0, 40), cues: cues.slice(0, 6000) });
  SUBS.on = SUBS.tracks.length - 1;
  subsSave(); subsMenuPaint(); subsButtonPaint(); subsRun(); subsPaint(); subsNote('');
  return true;
}
function subsAddLink() {
  var u = $('subsUrl');
  var url = u ? String(u.value || '').trim() : '';
  if (!/^https?:\/\//i.test(url)) { subsNote(ccT('Paste a link that starts with http.', '\u062d\u0637 \u0644\u064a\u0646\u0643 \u064a\u0628\u0644\u0634 \u0628\u0640 http.')); return; }
  subsNote(ccT('Reading the link…', '\u0639\u0645 \u0646\u0642\u0631\u0627 \u0627\u0644\u0644\u064a\u0646\u0643…'));
  post('/api/subs', { url: url }).then(function (r) {
    if (!r || !r.ok || !r.body || (!r.body.text && !r.body.files)) {
      subsNote((r && r.body && r.body.error) ? r.body.error : ccT('Could not read that link.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0627 \u0647\u0627\u0644\u0644\u064a\u0646\u0643.'));
      return;
    }
    var clean = function (n) { return String(n || '').replace(/\.(srt|vtt)$/i, ''); };
    if (r.body.files) {
      var texts = r.body.files.filter(function (x) { return x.kind === 'text'; });
      if (!texts.length) { subsNote(ccT('That zip has no .srt or .vtt inside.', '\u0645\u0627 \u0641\u064a .srt \u0623\u0648 .vtt \u062c\u0648\u0651\u0627\u062a \u0647\u0627\u0644\u0632\u064a\u0628.')); return; }
      if (texts.length === 1) { if (subsAddText(texts[0].text, clean(texts[0].name))) { subsAddOpen(false); if (u) u.value = ''; } return; }
      subsNote('');
      pickList('subsPick', texts, null, function (x) { if (subsAddText(x.text, clean(x.name))) { subsAddOpen(false); if (u) u.value = ''; } });
      return;
    }
    var name = (function () { try { return decodeURIComponent((url.split('/').pop() || '').split('?')[0]).replace(/\.(srt|vtt)$/i, '') || 'Track'; } catch (e) { return 'Track'; } })();
    if (subsAddText(r.body.text, name)) { subsAddOpen(false); if (u) u.value = ''; }
  }).catch(function () { subsNote(ccT('Could not read that link.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0627 \u0647\u0627\u0644\u0644\u064a\u0646\u0643.')); });
}
if ($('watchSubs')) $('watchSubs').onclick = function (ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  var m = $('watchSubsMenu');
  subsMenuOpen(!!(m && m.classList.contains('hidden')));
};
if ($('subsAddBtn')) $('subsAddBtn').onclick = function () { subsAddLink(); };
if ($('subsUrl')) $('subsUrl').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); subsAddLink(); } });
// a file he picked: plain text, or a zip that holds one or several files
function fileAsB64(f) {
  return new Promise(function (res, rej) {
    var rd = new FileReader();
    rd.onload = function () { var t = String(rd.result || ''); res(t.slice(t.indexOf(',') + 1)); };
    rd.onerror = function () { rej(new Error('read')); };
    rd.readAsDataURL(f);
  });
}
function isZipName(f) { return /\.zip$/i.test(String((f && f.name) || '')) || /zip/i.test(String((f && f.type) || '')); }
function zipUnpack(f) {
  return fileAsB64(f).then(function (b64) { return post('/api/unzip', { data: b64 }); });
}
function pickList(boxId, list, label, cb) {
  var box = $(boxId);
  if (!box) return;
  box.innerHTML = '';
  list.forEach(function (f) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'sa-pick';
    b.textContent = label ? label(f) : f.name;
    b.onclick = function () { box.innerHTML = ''; box.classList.add('hidden'); cb(f); };
    box.appendChild(b);
  });
  box.classList.remove('hidden');
}
if ($('subsFile')) $('subsFile').addEventListener('change', function () {
  var f = this.files && this.files[0];
  if (!f) return;
  var clean = function (n) { return String(n || '').replace(/\.(srt|vtt)$/i, ''); };
  if (isZipName(f)) {
    subsNote(ccT('Reading the zip\u2026', '\u0639\u0645 \u0646\u0642\u0631\u0627 \u0627\u0644\u0632\u064a\u0628\u2026'));
    zipUnpack(f).then(function (r) {
      if (!r || !r.ok || !r.body || !r.body.files) { subsNote((r && r.body && r.body.error) || ccT('That zip could not be read.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0627 \u0647\u0627\u0644\u0632\u064a\u0628.')); return; }
      var texts = r.body.files.filter(function (x) { return x.kind === 'text'; });
      if (!texts.length) { subsNote(ccT('That zip has no .srt or .vtt inside.', '\u0645\u0627 \u0641\u064a .srt \u0623\u0648 .vtt \u062c\u0648\u0651\u0627\u062a \u0647\u0627\u0644\u0632\u064a\u0628.')); return; }
      if (texts.length === 1) { if (subsAddText(texts[0].text, clean(texts[0].name))) subsAddOpen(false); return; }
      subsNote('');
      pickList('subsPick', texts, null, function (x) { if (subsAddText(x.text, clean(x.name))) subsAddOpen(false); });
    }).catch(function () { subsNote(ccT('That zip could not be read.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0627 \u0647\u0627\u0644\u0632\u064a\u0628.')); });
    return;
  }
  var rd = new FileReader();
  rd.onload = function () {
    if (subsAddText(String(rd.result || ''), clean(f.name))) subsAddOpen(false);
  };
  rd.onerror = function () { subsNote(ccT('That file could not be opened.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0641\u062a\u062d \u0647\u0627\u0644\u0645\u0644\u0641.')); };
  rd.readAsText(f);
});
document.addEventListener('click', function (ev) {
  var t = ev.target;
  var m = $('watchSubsMenu');
  if (t && t.closest && t.closest('#watchSubsMenu')) {
    var pick = t.closest('button');
    if (pick && pick.getAttribute('data-add')) { subsMenuOpen(false); subsAddOpen(true); return; }
    if (pick && pick.getAttribute('data-track') !== null) {
      SUBS.on = Number(pick.getAttribute('data-track'));
      subsSave(); subsMenuPaint(); subsButtonPaint(); subsRun(); subsPaint(); subsMenuOpen(false);
    }
    return;
  }
  if (!m || m.classList.contains('hidden')) return;
  if (t && t.closest && (t.closest('#watchSubs') || t.closest('#watchSubsAdd'))) return;
  m.classList.add('hidden');
});
window.addEventListener('resize', function () { if (SUBS.on >= 0) subsPaint(); });
document.addEventListener('fullscreenchange', function () { if (SUBS.on >= 0) setTimeout(subsPaint, 120); });
// a new video starts with no track of his own
(function () {
  var was = '';
  setInterval(function () {
    var now = subsKey();
    if (now === was) return;
    was = now;
    subsLoad(); subsMenuPaint(); subsButtonPaint(); subsRun(); subsPaint();
  }, 1500);
})();

// ---- audio he adds himself: his own track in place of the movie's sound, on his own phone ----
var AUD = { tracks: [], on: -1, el: null, wasMuted: null, tick: null, note: '', pendingSeek: null };
function audKey() { return subsKey() ? ('fingers-audio:' + subsKey().slice('fingers-subs:'.length)) : ''; }
function audLoad() {
  AUD.tracks = [];
  AUD.on = -1;
  var k = audKey();
  if (!k) return;
  try {
    var v = JSON.parse(localStorage.getItem(k) || 'null');
    if (v && Array.isArray(v.tracks)) {
      AUD.tracks = v.tracks.filter(function (t) { return t && t.url; });
      AUD.on = (typeof v.on === 'number' && v.on >= 0 && v.on < AUD.tracks.length) ? v.on : -1;
    }
  } catch (e) {}
}
function audSave() {
  var k = audKey();
  if (!k) return;
  try {
    var keep = AUD.tracks.filter(function (t) { return t && t.url; }).slice(-6);
    localStorage.setItem(k, JSON.stringify({ tracks: keep, on: AUD.on }));
  } catch (e) {}
}
function audEl() {
  if (AUD.el) return AUD.el;
  var el = document.createElement('audio');
  el.id = 'userAudio';
  el.preload = 'auto';
  el.setAttribute('playsinline', '');
  el.addEventListener('error', function () {
    if (!el.getAttribute('src')) return;
    audNote(ccT('That audio file could not be played.', '\u0647\u0627\u0644\u0645\u0644\u0641 \u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0634\u063a\u0644\u0648.'));
  });
  document.body.appendChild(el);
  AUD.el = el;
  return el;
}
function audNote(msg) {
  AUD.note = msg || '';
  var p = $('audioNote');
  if (!p) return;
  p.textContent = msg || '';
  p.classList.toggle('hidden', !msg);
}
function audMenuPaint() {
  var m = $('watchAudioMenu');
  if (!m) return;
  var out = '<button type="button" data-atrack="-1"' + (AUD.on < 0 ? ' aria-pressed="true"' : '') + '>' + escText(ccT('Off', '\u0628\u062f\u0648\u0646')) + '</button>';
  AUD.tracks.forEach(function (t, i) {
    out += '<button type="button" data-atrack="' + i + '"' + (AUD.on === i ? ' aria-pressed="true"' : '') + '>' + escText(t.name || ('Audio ' + (i + 1))) + '</button>';
  });
  out += '<button type="button" data-aadd="1" class="sa-add">+ ' + escText(ccT('Add audio', '\u0636\u064a\u0641 \u0635\u0648\u062a')) + '</button>';
  m.innerHTML = out;
}
function audButtonPaint() {
  var b = $('watchAudio');
  if (!b) return;
  var on = AUD.on >= 0 && AUD.tracks[AUD.on];
  b.textContent = on ? (AUD.tracks[AUD.on].name || 'Audio') : 'Audio';
  b.classList.toggle('on', !!on);
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
}
function audMenuOpen(open) {
  var m = $('watchAudioMenu'), b = $('watchAudio');
  if (!m || !b) return;
  if (!open) { m.classList.add('hidden'); return; }
  audMenuPaint();
  m.classList.remove('hidden');
  var r = b.getBoundingClientRect();
  var w = m.getBoundingClientRect().width || 190;
  var left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), Math.max(8, innerWidth - w - 8));
  m.style.setProperty('left', Math.round(left) + 'px', 'important');
  m.style.setProperty('bottom', Math.round(innerHeight - r.top + 8) + 'px', 'important');
  m.style.setProperty('top', 'auto', 'important');
  watchChromeShow();
}
function audAddOpen(open) {
  var p = $('watchAudioAdd');
  if (!p) return;
  p.classList.toggle('hidden', !open);
  if (open) { audNote(''); var u = $('audioUrl'); if (u) setTimeout(function () { try { u.focus(); } catch (e) {} }, 60); }
  watchChromeShow();
}
// the movie goes quiet while his own track is on, and comes back the way he left it
function audSilenceMovie(on) {
  if (on) {
    if (AUD.wasMuted === null) AUD.wasMuted = watchMutedNow();
    if (!watchMutedNow()) watchMuteSet(true);
  } else if (AUD.wasMuted !== null) {
    watchMuteSet(!!AUD.wasMuted);
    AUD.wasMuted = null;
  }
}
function audStop() {
  var el = AUD.el;
  if (el) { try { el.pause(); } catch (e) {} }
  audSilenceMovie(false);
  if (AUD.tick) { cancelAnimationFrame(AUD.tick); AUD.tick = null; }
}
function audStep() {
  var tr = (AUD.on >= 0) ? AUD.tracks[AUD.on] : null;
  var el = audEl();
  if (!tr) { audStop(); return; }
  var pos = subsRoomPos();
  var playing = (function () { try { return String((watchNow(S.state) || {}).state || '') === 'PLAYING' || watchPlayingNow(); } catch (e) { return false; } })();
  if (el.getAttribute('src') !== tr.url) {
    el.setAttribute('src', tr.url);
    // a fresh source has no length yet: line it up the moment the file reports one
    AUD.pendingSeek = pos;
    el.addEventListener('loadedmetadata', function once() {
      el.removeEventListener('loadedmetadata', once);
      if (AUD.pendingSeek !== null) { try { el.currentTime = AUD.pendingSeek; } catch (e) {} AUD.pendingSeek = null; }
      if (AUD.on >= 0 && watchPlayingNow()) { var q = el.play(); if (q && q.catch) q.catch(function () {}); }
    });
    try { el.load(); } catch (e) {}
    audNote('');
  }
  audSilenceMovie(true);
  if (el.readyState >= 1) {
    // a host that will not serve ranges gives an element that cannot be seeked at all: it plays
    // from its own start rather than fighting a clock it cannot move
    var canSeek = (function () { try { return el.seekable && el.seekable.length > 0; } catch (e) { return false; } })();
    if (canSeek && AUD.pendingSeek === null && Math.abs((el.currentTime || 0) - pos) > 0.45) { try { el.currentTime = pos; } catch (e) {} }
    if (playing) { if (el.paused) { var p = el.play(); if (p && p.catch) p.catch(function () {}); } }
    else if (!el.paused) { try { el.pause(); } catch (e) {} }
  } else if (playing && el.paused) {
    var p2 = el.play(); if (p2 && p2.catch) p2.catch(function () {});
  }
}
function audRun() {
  if (AUD.tick) return;
  var loop = function () {
    AUD.tick = requestAnimationFrame(function () { audStep(); loop(); });
  };
  loop();
}
function audPick(i) {
  AUD.on = i;
  audSave(); audMenuPaint(); audButtonPaint();
  var tr = (i >= 0) ? AUD.tracks[i] : null;
  if (tr) { audRun(); audStep(); } else { audStop(); }
}
function audAddUrl(url, name) {
  if (!/^(https?:|blob:)/i.test(String(url || ''))) { audNote(ccT('That is not a link to an audio file.', '\u0647\u0627\u0644\u0644\u064a\u0646\u0643 \u0645\u0627 \u0644\u0648\u0635\u0648\u062a.')); return false; }
  AUD.tracks.push({ name: String(name || ('Audio ' + (AUD.tracks.length + 1))).slice(0, 40), url: String(url) });
  audSave(); audMenuPaint();
  audPick(AUD.tracks.length - 1);
  return true;
}
function audAddLink() {
  var u = $('audioUrl');
  var url = u ? String(u.value || '').trim() : '';
  if (!/^https?:\/\//i.test(url)) { audNote(ccT('Paste a link that starts with http.', '\u062d\u0637 \u0644\u064a\u0646\u0643 \u064a\u0628\u0644\u0634 \u0628\u0640 http.')); return; }
  var clean = function (n) { return String(n || '').replace(/\.(mp3|m4a|wav|ogg|oga|aac)$/i, ''); };
  if (/\.zip(\?|$)/i.test(url)) {
    audNote(ccT('Reading the zip\u2026', '\u0639\u0645 \u0646\u0642\u0631\u0627 \u0627\u0644\u0632\u064a\u0628\u2026'));
    post('/api/subs', { url: url }).then(function (r) {
      if (!r || !r.ok || !r.body || !r.body.files) { audNote((r && r.body && r.body.error) || ccT('That zip could not be read.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0627 \u0647\u0627\u0644\u0632\u064a\u0628.')); return; }
      var sounds = r.body.files.filter(function (x) { return x.kind === 'audio'; });
      if (!sounds.length) { audNote(ccT('That zip has no audio file inside.', '\u0645\u0627 \u0641\u064a \u0635\u0648\u062a \u062c\u0648\u0651\u0627\u062a \u0647\u0627\u0644\u0632\u064a\u0628.')); return; }
      if (sounds.length === 1) {
        var b64 = sounds[0].b64;
        try { var bin = atob(b64), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          if (audAddUrl(URL.createObjectURL(new Blob([arr], { type: 'audio/mpeg' })), clean(sounds[0].name))) { audAddOpen(false); if (u) u.value = ''; } } catch (e) {}
        return;
      }
      audNote('');
      pickList('audioPick', sounds, null, function (x) {
        try { var b2 = atob(x.b64), a2 = new Uint8Array(b2.length); for (var i = 0; i < b2.length; i++) a2[i] = b2.charCodeAt(i);
          if (audAddUrl(URL.createObjectURL(new Blob([a2], { type: 'audio/mpeg' })), clean(x.name))) { audAddOpen(false); if (u) u.value = ''; } } catch (e) {}
      });
    }).catch(function () { audNote(ccT('That zip could not be read.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0627 \u0647\u0627\u0644\u0632\u064a\u0628.')); });
    return;
  }
  var name = (function () { try { return decodeURIComponent((url.split('/').pop() || '').split('?')[0]).replace(/\.(mp3|m4a|wav|ogg|oga)$/i, '') || 'Audio'; } catch (e) { return 'Audio'; } })();
  if (audAddUrl(url, name)) { audAddOpen(false); if (u) u.value = ''; }
}
if ($('watchAudio')) $('watchAudio').onclick = function (ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  var m = $('watchAudioMenu');
  audMenuOpen(!!(m && m.classList.contains('hidden')));
};
if ($('audioAddBtn')) $('audioAddBtn').onclick = function () { audAddLink(); };
if ($('audioUrl')) $('audioUrl').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); audAddLink(); } });
if ($('audioFile')) $('audioFile').addEventListener('change', function () {
  var f = this.files && this.files[0];
  if (!f) return;
  var clean = function (n) { return String(n || '').replace(/\.(mp3|m4a|wav|ogg|oga|aac)$/i, ''); };
  var fromB64 = function (b64, name) {
    try {
      var bin = atob(b64), arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var url = URL.createObjectURL(new Blob([arr], { type: 'audio/mpeg' }));
      if (audAddUrl(url, clean(name))) audAddOpen(false);
    } catch (e) { audNote(ccT('That file could not be opened.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0641\u062a\u062d \u0647\u0627\u0644\u0645\u0644\u0641.')); }
  };
  if (isZipName(f)) {
    audNote(ccT('Reading the zip\u2026', '\u0639\u0645 \u0646\u0642\u0631\u0627 \u0627\u0644\u0632\u064a\u0628\u2026'));
    zipUnpack(f).then(function (r) {
      if (!r || !r.ok || !r.body || !r.body.files) { audNote((r && r.body && r.body.error) || ccT('That zip could not be read.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0627 \u0647\u0627\u0644\u0632\u064a\u0628.')); return; }
      var sounds = r.body.files.filter(function (x) { return x.kind === 'audio'; });
      if (!sounds.length) { audNote(ccT('That zip has no audio file inside.', '\u0645\u0627 \u0641\u064a \u0635\u0648\u062a \u062c\u0648\u0651\u0627\u062a \u0647\u0627\u0644\u0632\u064a\u0628.')); return; }
      if (sounds.length === 1) { fromB64(sounds[0].b64, sounds[0].name); return; }
      audNote('');
      pickList('audioPick', sounds, null, function (x) { fromB64(x.b64, x.name); });
    }).catch(function () { audNote(ccT('That zip could not be read.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0627 \u0647\u0627\u0644\u0632\u064a\u0628.')); });
    return;
  }
  try {
    var url = URL.createObjectURL(f);
    if (audAddUrl(url, clean(f.name))) audAddOpen(false);
  } catch (e) { audNote(ccT('That file could not be opened.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0641\u062a\u062d \u0647\u0627\u0644\u0645\u0644\u0641.')); }
});
document.addEventListener('click', function (ev) {
  var t = ev.target;
  var m = $('watchAudioMenu');
  if (t && t.closest && t.closest('#watchAudioMenu')) {
    var pick = t.closest('button');
    if (pick && pick.getAttribute('data-aadd')) { audMenuOpen(false); audAddOpen(true); return; }
    if (pick && pick.getAttribute('data-atrack') !== null) { audPick(Number(pick.getAttribute('data-atrack'))); audMenuOpen(false); }
    return;
  }
  if (!m || m.classList.contains('hidden')) return;
  if (t && t.closest && (t.closest('#watchAudio') || t.closest('#watchAudioAdd'))) return;
  m.classList.add('hidden');
});
(function () {
  var was = '';
  setInterval(function () {
    var now = subsKey();
    if (now === was) return;
    was = now;
    audLoad(); audMenuPaint(); audButtonPaint();
    if (AUD.on >= 0) { audRun(); audStep(); } else audStop();
  }, 1500);
})();

setInterval(watchTick, 500);

$('resetBtn').onclick = function () {
  if (!S.code) return;
  if (!confirm(ccT('Start this room over? The video, the queue, the chat and the scores are cleared for both of you. The room stays open and the code stays the same.', 'نبلّش الغرفة من جديد؟ الفيديو والطابور والشات والنقاط بينمحوا للطرفين. الغرفة بتضل مفتوحة والكود نفسه.'))) return;
  post('/api/room/reset', { code: S.code, playerId: S.playerId }).then(function () {
    try { if (W.p && W.p.stopVideo) W.p.stopVideo(); } catch (e) {}
    try { if (lvEl()) { lvEl().srcObject = null; lvEl().src = ''; lvEl().style.display = 'none'; } } catch (e) {}
    Object.keys(LV.peers).forEach(function (k) { try { LV.peers[k].close(); } catch (e) {} });
    LV.peers = {}; LV.stream = null; LV.mine = false; LV.applied = 0;
    if ($('chatList')) $('chatList').innerHTML = '';
    if ($('watchSound')) $('watchSound').classList.add('hidden');
    if (typeof watchErr === 'function') watchErr('');
    if (typeof watchSearchErr === 'function') watchSearchErr('');
    renderWatchLocal(S, { local: null });
  }).catch(function () {});
};
$('playAgainBtn').onclick = function () {
  if (!S.code) return;
  if (!confirm(ccT('Play again? The board, the cards and the scores start fresh for both of you. The room stays open and the code stays the same.', 'نلعب من جديد؟ اللوح والكروت والنقاط بيرجعوا من الأول للطرفين. الغرفة بتضل مفتوحة والكود نفسه.'))) return;
  post('/api/room/reset', { code: S.code, playerId: S.playerId }).catch(function () {});
};
$('leaveBtn').onclick = function () {
  if (!S.code) return;
  if (!confirm(ccT('Leave this room? It stays open for the other person.', 'تطلع من الغرفة؟ بتضل مفتوحة للتاني.'))) return;
  post('/api/room/leave', { code: S.code, playerId: S.playerId }).then(function () {
    $('homeBtn').onclick();
  }).catch(function () { $('homeBtn').onclick(); });
};
if ($('roomLostHome')) $('roomLostHome').onclick = function () { leaveToHome(); };
$('homeBtn').onclick = function () {
  try { watchTeardown(); } catch (e) {}
  if (CALL.on) endCall();
  if (S.es) S.es.close();
  try { if (S.code) localStorage.removeItem('fingers-snap-' + S.code); } catch (e) {}
  S.code = '';
  try { localStorage.removeItem('fingers'); } catch (e) {}
  location.href = '/';
};

window.addEventListener('pagehide', saveSnap);


// ---- escape chapters ---------------------------------------------------
var ESC_COLOR = { amber: '#f59e0b', green: '#22c55e', blue: '#3b82f6', red: '#ef4444' };
var ESC_NAME = { amber: 'Amber', green: 'Green', blue: 'Blue', red: 'Red' };
var escNotes = {};
var escLeft = null, escAt = 0, escLast = null, escAwait = false, ESC_SOLVED_N = 0;
var escTyped = {};
var lastEscape = null;
var ESC_AUDIO = { on: false, ctx: null, src: null, gain: null, lfo: null, tick: null, chapter: null };

function escText(v) {
  return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function mmss(ms) {
  var s = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
}
function escSetMsg(id, text) {
  escNotes[id] = text || '';
  var el = document.getElementById('escMsg-' + id);
  if (el) { el.textContent = escNotes[id]; el.style.color = '#fda4af'; }
}
function escShake(id) {
  var card = document.getElementById('escCard-' + id) || document.getElementById('escFinale');
  if (!card) return;
  card.style.transition = 'transform .07s';
  card.style.transform = 'translateX(-5px)';
  setTimeout(function () { card.style.transform = 'translateX(5px)'; }, 70);
  setTimeout(function () { card.style.transform = ''; }, 150);
  if (navigator.vibrate) navigator.vibrate([12, 40, 12]);
}
function escType(el, text) {
  if (!el) return;
  if (el.getAttribute('data-full') === text) { return; }
  el.setAttribute('data-full', text);
  el.textContent = '';
  var i = 0;
  if (el._t) clearInterval(el._t);
  el._t = setInterval(function () {
    i += 2;
    el.textContent = text.slice(0, i);
    if (i >= text.length) { clearInterval(el._t); el._t = null; }
  }, 18);
}

// the room art: drawn here, nothing loaded from anywhere
function escArt(id) {
  var svg = '';
  if (id === 'lighthouse') {
    svg = '<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice">' +
      '<defs><linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffd166" stop-opacity=".34"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></linearGradient></defs>' +
      '<g transform="translate(200,54)"><g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="14s" repeatCount="indefinite"/>' +
      '<polygon points="0,0 130,-14 130,14" fill="url(#beam)"/><polygon points="0,0 -130,-14 -130,14" fill="url(#beam)" opacity=".5"/></g></g>' +
      '<rect x="186" y="54" width="28" height="162" fill="#040f16"/><rect x="180" y="40" width="40" height="18" rx="3" fill="#07171f"/>' +
      '<circle cx="200" cy="48" r="5" fill="#ffe9a8"/>' +
      '<path d="M0 216 Q100 206 200 214 T400 210 V260 H0 Z" fill="#03121a"/>' +
      '<path d="M0 230 Q120 222 240 232 T400 226" stroke="#123c52" stroke-width="2" fill="none" opacity=".8"/>' +
      '<path d="M0 244 Q140 236 260 246 T400 240" stroke="#123c52" stroke-width="2" fill="none" opacity=".55"/></svg>';
  } else if (id === 'train') {
    svg = '<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice">' +
      '<g opacity=".85">' +
      '<rect x="26" y="40" width="96" height="120" rx="10" fill="#0b1226" stroke="#2b3768" stroke-width="2"/>' +
      '<rect x="152" y="40" width="96" height="120" rx="10" fill="#0b1226" stroke="#2b3768" stroke-width="2"/>' +
      '<rect x="278" y="40" width="96" height="120" rx="10" fill="#0b1226" stroke="#2b3768" stroke-width="2"/>' +
      '<g stroke="#3b4a86" stroke-width="2" opacity=".7"><line x1="34" y1="150" x2="120" y2="60"/><line x1="160" y1="150" x2="246" y2="60"/><line x1="286" y1="150" x2="372" y2="60"/></g>' +
      '<g fill="#8ea0e0" opacity=".25"><circle cx="60" cy="70" r="2"/><circle cx="90" cy="120" r="1.6"/><circle cx="200" cy="80" r="2"/><circle cx="230" cy="130" r="1.5"/><circle cx="330" cy="96" r="2"/></g>' +
      '</g>' +
      '<rect x="0" y="186" width="400" height="10" fill="#0d1428"/><rect x="0" y="206" width="400" height="54" fill="#080d1c"/>' +
      '<g stroke="#1b2547" stroke-width="3"><line x1="0" y1="236" x2="400" y2="236"/></g></svg>';
  } else {
    svg = '<svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice">' +
      '<g transform="translate(200,110)" opacity=".9">' +
      '<g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="26s" repeatCount="indefinite"/>' +
      '<circle r="78" fill="none" stroke="#4c3a6b" stroke-width="10" stroke-dasharray="10 14"/></g>' +
      '<g><animateTransform attributeName="transform" type="rotate" from="360" to="0" dur="17s" repeatCount="indefinite"/>' +
      '<circle r="52" fill="none" stroke="#6b4f92" stroke-width="8" stroke-dasharray="7 11"/></g>' +
      '<g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="40s" repeatCount="indefinite"/>' +
      '<circle r="26" fill="none" stroke="#a78bfa" stroke-width="6" stroke-dasharray="5 9"/></g>' +
      '<circle r="6" fill="#e9d5ff"/></g>' +
      '<g stroke="#3a2c52" stroke-width="2" opacity=".8"><line x1="0" y1="196" x2="400" y2="196"/></g>' +
      '<rect x="0" y="196" width="400" height="64" fill="#0d0817"/></svg>';
  }
  return '<div class="esc-fog"></div>' + svg + '<div class="esc-grain"></div><div class="esc-vig"></div>';
}

function escSoundStop() {
  var a = ESC_AUDIO;
  if (a.tick) { clearInterval(a.tick); a.tick = null; }
  if (a.src) { try { a.src.stop(); } catch (e) {} a.src = null; }
  if (a.ctx) { try { a.ctx.close(); } catch (e) {} a.ctx = null; }
  a.on = false; a.chapter = null;
  var b = document.getElementById('escSound');
  if (b) {
    b.classList.add('off');
    b.textContent = ccT('Sound on', '\u0627\u0644\u0635\u0648\u062a \u0645\u0643\u062a\u0648\u0645');
    b.setAttribute('aria-label', ccT('Turn the sound on', '\u0634\u063a\u0651\u0644 \u0627\u0644\u0635\u0648\u062a'));
  }
}
function escSoundStart(chapter) {
  var a = ESC_AUDIO;
  escSoundStop();
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  var ctx = new AC();
  a.ctx = ctx;
  var buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
  var src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  var lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = chapter === 'train' ? 420 : chapter === 'attic' ? 260 : 620;
  var g = ctx.createGain();
  g.gain.value = chapter === 'train' ? 0.05 : 0.035;
  src.connect(lp); lp.connect(g); g.connect(ctx.destination);
  src.start();
  a.src = src; a.gain = g;
  if (chapter === 'train') {
    var lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 1.7; lg.gain.value = 0.035;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
    a.lfo = lfo;
  }
  if (chapter === 'attic') {
    a.tick = setInterval(function () {
      if (!a.ctx) return;
      var o = a.ctx.createOscillator(), og = a.ctx.createGain();
      o.type = 'square'; o.frequency.value = 1400;
      og.gain.setValueAtTime(0.02, a.ctx.currentTime);
      og.gain.exponentialRampToValueAtTime(0.0001, a.ctx.currentTime + 0.04);
      o.connect(og); og.connect(a.ctx.destination);
      o.start(); o.stop(a.ctx.currentTime + 0.05);
    }, 1000);
  }
  a.on = true; a.chapter = chapter;
  var b = document.getElementById('escSound');
  if (b) {
    b.classList.remove('off');
    b.textContent = ccT('Sound off', '\u0627\u0644\u0635\u0648\u062a \u0634\u063a\u0651\u0627\u0644');
    b.setAttribute('aria-label', ccT('Turn the sound off', '\u0637\u0641\u0651\u064a \u0627\u0644\u0635\u0648\u062a'));
  }
}

function renderXo(st) {
  var x = st.xo; if (!x) return;
  var grid = $('xoGrid'); grid.innerHTML = '';
  x.board.forEach(function (cell, i) {
    var b = document.createElement('button');
    b.type = 'button';
    var mine = x.myPick === i;
    b.style.cssText = 'position:relative;aspect-ratio:1/1;min-height:66px;border-radius:18px;padding:0;border:1px solid ' + (mine ? 'rgba(255,209,102,.9)' : (cell === '#' ? 'rgba(255,138,92,.28)' : 'rgba(255,255,255,.1)')) + ';background:' + (cell === '#' ? 'radial-gradient(120% 120% at 30% 10%,rgba(255,138,92,.2),rgba(255,138,92,.07))' : (cell ? 'radial-gradient(120% 120% at 30% 10%,rgba(124,77,255,.22),rgba(124,77,255,.06))' : 'linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.015))')) + ';box-shadow:inset 0 1px 0 rgba(255,255,255,.09)' + (mine ? ',0 0 0 3px rgba(255,209,102,.18)' : '') + ';display:flex;align-items:center;justify-content:center;transition:transform .1s ease,box-shadow .12s ease';
    if (cell === '#') {
      // a burned square is the one thing that can happen in this game and nowhere else, so it has a mark of its own
      b.innerHTML = '<svg viewBox="0 0 24 24" style="width:34px;height:34px;display:block" aria-hidden="true"><path d="M12 2.4c3.3 3.5 5.6 6.2 5.6 9.6a5.6 5.6 0 1 1-11.2 0c0-2.1 1-3.8 2.7-5.4.3 1.5 1 2.5 2.1 3.1.2-2.7.7-4.9 2.8-7.3z" fill="#ff8a5c"/><path d="M12 12.4c1.5 1.6 2.3 2.8 2.3 4.1a2.3 2.3 0 1 1-4.6 0c0-1.3.8-2.5 2.3-4.1z" fill="#ffe0c9"/></svg>';
      b.setAttribute('aria-label', 'burned');
    } else {
      var mk = cell || (mine ? x.mark : '');
      if (mk === 'X') b.innerHTML = '<svg viewBox="0 0 40 40" style="width:56%;height:56%;display:block" aria-hidden="true"><path d="M10 10 30 30M30 10 10 30" fill="none" stroke="#b9a6ff" stroke-width="4.4" stroke-linecap="round"/></svg>';
      else if (mk === 'O') b.innerHTML = '<svg viewBox="0 0 40 40" style="width:56%;height:56%;display:block" aria-hidden="true"><circle cx="20" cy="20" r="10.6" fill="none" stroke="#5ee9a4" stroke-width="4.4"/></svg>';
      else b.textContent = mk;
    }
    b.disabled = x.done || !!cell || !x.twoPlayers || x.myPick != null;
    if (x.line && x.line.indexOf(i) > -1) b.style.boxShadow = 'inset 0 0 0 2px rgba(255,209,102,.9),0 0 22px rgba(255,209,102,.28)';
    b.onclick = function () { post('/api/xo/pick', { code: S.code, playerId: S.playerId, cell: i }); };
    grid.appendChild(b);
  });
  $('xoStatus').textContent = x.done ? 'Finished' : ('Round ' + (x.round + 1));
  $('xoYou').textContent = 'You ' + x.myWins + ' – ' + x.oppWins + ' them';
  $('xoLine').textContent = x.done
    ? (x.winner === 'draw' ? 'Nobody won. The board ran out.' : (x.winner === x.mark ? 'You won.' : 'Your partner won.'))
    : (x.myPick != null ? (x.oppPicked ? ccT('Revealing…', 'عم نكشف…') : ccT('Picked. Waiting for them…', 'اخترت. ناطرينو…')) : ccT('Tap a square. You both pick at once.', 'اضغط ع مربع. انتو التنين بتختاروا بنفس الوقت.'));
  $('xoSub').textContent = (x.twoPlayers ? ccT('You are ', 'انت ') + x.mark + ccT(' · they are ', ' · وهو ') + x.oppMark : ccT('Waiting for a second player.', 'ناطرين لاعب تاني.')) + (x.oppBot ? ccT(' · BOT', ' · بوت') : '');
  var end = $('xoEnd');
  end.classList.toggle('hidden', !x.done);
  if (x.done) {
    var head = x.winner === 'draw' ? 'Burned out. Nobody won that round.' : (x.winner === x.mark ? 'You took the round.' : 'Your partner took the round.');
    var tail = x.matchOver ? (x.myWins > x.oppWins ? ccT('You win the match ', 'ربحت الماتش ') + x.myWins + '–' + x.oppWins + '.' : ccT('Your partner wins the match ', 'رفيقك فاز بالماتش ') + x.oppWins + '–' + x.myWins + '.') : (ccT('Match: you ', 'الماتش: إنت ') + x.myWins + ' – ' + x.oppWins + ccT('. First to two.', '. أول واحد بيوصل تنتين.'));
    end.innerHTML = '<div style="text-align:center;font-size:20px;font-weight:800">' + head + '</div>' +
      '<div style="text-align:center;font-size:13px;color:#c9bfff;margin-top:6px">' + tail + '</div>' +
      '<button class="btn primary" id="xoAgain" style="margin-top:10px">Play again</button>';
    $('xoAgain').onclick = function () {
      post(x.matchOver ? '/api/xo/reset' : '/api/xo/next', { code: S.code, playerId: S.playerId });
    };
  }
}

// ---- Insan Hayawan Jamad: the Lebanese word game ----------------------
var IHJ_TIMER = null;
function ihjCatLabel(c) { return LANG === 'ar' ? (c.ar || c.en) : (c.en || c.ar); }
function ihjPost(path, body) { return post(path, body).catch(function () {}); }
function ihjSendAnswers() {
  if (IHJ_TIMER) clearTimeout(IHJ_TIMER);
  IHJ_TIMER = setTimeout(function () {
    var answers = {};
    document.querySelectorAll('#ihjForm input[data-cat]').forEach(function (i) {
      if (i.value.trim()) answers[i.getAttribute('data-cat')] = i.value.trim();
    });
    ihjPost('/api/ihj/answers', { code: S.code, playerId: S.playerId, answers: answers });
  }, 700);
}
function renderIhj(st) {
  var g = st.ihj;
  if (!g) return;
  var form = $('ihjForm');
  var draw = $('ihjDraw'), stop = $('ihjStop'), next = $('ihjNext');
  var playing = g.phase === 'play' || g.phase === 'stopping';
  if (draw) draw.classList.toggle('hidden', g.phase !== 'pick');
  if ($('ihjPick')) {
    var pk = $('ihjPick');
    pk.classList.toggle('hidden', g.phase !== 'pick');
    if (g.phase === 'pick') {
      var pool = (LANG === 'ar' ? 'أبتثجحخدذرزسشصضطظعغفقكلمنهوي' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ').split('');
      var sig2 = LANG + ':' + pool.join('');
      if (pk.getAttribute('data-sig') !== sig2) {
        pk.setAttribute('data-sig', sig2);
        pk.innerHTML = '<option value="">' + ccT('Pick a letter', 'اختار حرف') + '</option>' +
          pool.map(function (L) { return '<option value="' + L + '">' + L + '</option>'; }).join('');
        pk.value = '';
      }
    }
  }
  if (stop) { stop.classList.toggle('hidden', !playing); stop.disabled = g.phase !== 'play'; }
  if (next) next.classList.toggle('hidden', g.phase !== 'reveal');
  if ($('ihjLetter')) $('ihjLetter').textContent = g.letter || '—';
  if ($('ihjStatus')) $('ihjStatus').textContent = g.round ? (ccT('Round ', 'جولة ') + g.round) : ccT('Ready', 'جاهزين');
  if ($('ihjLine')) {
    $('ihjLine').textContent = g.phase === 'pick'
      ? ccT('Draw a letter, then everyone fills the categories with words that start with it.', 'اسحب حرف، وكل واحد يعبّي الفئات بكلمات تبدأ فيه.')
      : g.phase === 'reveal'
        ? ccT('Round over. Points are below.', 'خلصت الجولة. النقاط تحت.')
        : g.phase === 'stopping'
          ? ((g.stoppedBy ? g.stoppedBy + ccT(' called stop!', ' قال ستوب!') : ccT('Stop called!', 'ستوب!')))
          : ccT('Every category, a word that starts with ', 'كل فئة، كلمة تبدأ بحرف ') + g.letter;
  }
  if ($('ihjSub')) $('ihjSub').textContent = (g.scores || []).map(function (x) { return x.name + ' ' + x.pts; }).join(' · ');
  if (form && (g.phase === 'play' || g.phase === 'stopping')) {
    var sig = LANG + '|' + (g.letter || '') + '|' + g.phase + '|' + g.cats.map(function (c) { return c.id; }).join(',');
    if (form.getAttribute('data-sig') !== sig) {
      form.setAttribute('data-sig', sig);
      form.innerHTML = '';
      g.cats.forEach(function (c) {
        var row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;align-items:center';
        var lab = document.createElement('div');
        lab.textContent = ihjCatLabel(c);
        lab.style.cssText = 'width:84px;flex:0 0 auto;font-size:12px;font-weight:800;color:#cfc7e6';
        var inp = document.createElement('input');
        inp.className = 'grow';
        inp.style.margin = '0';
        inp.maxLength = 40;
        inp.setAttribute('data-cat', c.id);
        inp.value = (g.mine || {})[c.id] || '';
        inp.disabled = g.phase !== 'play';
        inp.oninput = ihjSendAnswers;
        row.appendChild(lab); row.appendChild(inp);
        form.appendChild(row);
      });
    }
  } else if (form) { form.innerHTML = ''; form.setAttribute('data-sig', ''); }
  var tbl = $('ihjTable');
  if (tbl) {
    if (g.phase === 'reveal' && g.last) {
      tbl.classList.remove('hidden');
      tbl.innerHTML = '';
      g.cats.forEach(function (c) {
        var box = document.createElement('div');
        box.style.cssText = 'display:flex;flex-direction:column;gap:3px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,.07)';
        var head = document.createElement('div');
        head.textContent = ihjCatLabel(c);
        head.style.cssText = 'font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:#9a93b8;font-weight:800';
        box.appendChild(head);
        (g.last.table[c.id] || []).forEach(function (cell) {
          var nm = ((g.scores || []).filter(function (p) { return p.id === cell.id; })[0] || {}).name || '';
          var line = document.createElement('div');
          line.style.cssText = 'display:flex;gap:8px;align-items:baseline;font-size:13px';
          var t = document.createElement('span');
          t.textContent = cell.text || '—';
          t.style.cssText = 'flex:1;color:#e6e1f5;overflow-wrap:anywhere';
          if (cell.bad) { t.textContent = '✗ ' + t.textContent; t.style.color = '#fda4af'; }
          var w = document.createElement('span');
          w.textContent = nm;
          w.style.cssText = 'color:#9a93b8;font-size:11px';
          var pts = document.createElement('b');
          pts.textContent = String(cell.pts);
          pts.style.color = cell.pts === 10 ? '#7ef0b0' : cell.pts === 5 ? '#ffd166' : '#fda4af';
          line.appendChild(t); line.appendChild(w); line.appendChild(pts);
          box.appendChild(line);
        });
        tbl.appendChild(box);
      });
    } else { tbl.classList.add('hidden'); tbl.innerHTML = ''; }
  }
}
$('ihjDraw').onclick = function () { ihjPost('/api/ihj/letter', { code: S.code, playerId: S.playerId, lang: LANG }); };
$('ihjPick').onchange = function () { var v = this.value; if (!v) return; ihjPost('/api/ihj/letter', { code: S.code, playerId: S.playerId, lang: LANG, letter: v }); };
$('ihjStop').onclick = function () { ihjSendAnswers(); ihjPost('/api/ihj/stop', { code: S.code, playerId: S.playerId }); };
$('ihjNext').onclick = function () { ihjPost('/api/ihj/next', { code: S.code, playerId: S.playerId }); };
$('ihjCatsBtn').onclick = function () {
  var panel = $('ihjCats');
  if (!panel) return;
  panel.classList.toggle('hidden');
  if (panel.classList.contains('hidden')) return;
  var g = (S.state && S.state.ihj) || {};
  panel.innerHTML = '';
  var title = document.createElement('div');
  title.textContent = ccT('Categories in this room', 'الفئات بهالغرفة');
  title.style.cssText = 'font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#9a93b8;font-weight:800';
  panel.appendChild(title);
  (g.cats || []).forEach(function (c) {
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:8px';
    var nm = document.createElement('div');
    nm.textContent = ihjCatLabel(c);
    nm.style.cssText = 'flex:1;font-size:13px';
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'btn ghost'; x.textContent = '×';
    x.style.cssText = 'padding:2px 8px;font-size:14px';
    x.onclick = function () { ihjPost('/api/ihj/cats', { code: S.code, playerId: S.playerId, remove: c.id }); setTimeout(function () { $('ihjCatsBtn').click(); $('ihjCatsBtn').click(); }, 400); };
    row.appendChild(nm); row.appendChild(x);
    panel.appendChild(row);
  });
  var addRow = document.createElement('div');
  addRow.style.cssText = 'display:flex;gap:6px;margin-top:6px';
  var en = document.createElement('input');
  en.placeholder = ccT('New category in English', 'فئة جديدة بالإنكليزي');
  en.className = 'grow'; en.style.margin = '0'; en.maxLength = 24;
  var ar = document.createElement('input');
  ar.placeholder = ccT('in Arabic', 'بالعربي');
  ar.className = 'grow'; ar.style.margin = '0'; ar.maxLength = 24;
  var add = document.createElement('button');
  add.type = 'button'; add.className = 'btn primary'; add.textContent = ccT('Add', 'زيد');
  add.style.cssText = 'padding:8px 12px;font-size:13px';
  add.onclick = function () {
    if (!en.value.trim() && !ar.value.trim()) return;
    ihjPost('/api/ihj/cats', { code: S.code, playerId: S.playerId, add: { en: en.value.trim(), ar: ar.value.trim() } });
    en.value = ''; ar.value = '';
    setTimeout(function () { $('ihjCatsBtn').click(); $('ihjCatsBtn').click(); }, 400);
  };
  addRow.appendChild(en); addRow.appendChild(ar); addRow.appendChild(add);
  panel.appendChild(addRow);
};
function hangCatLabel(c) {
  var t = String(c || '').trim().replace(/^(a|an|the)\s+/i, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function hangPips(n) {
  var out = '';
  for (var i = 0; i < 6; i++) {
    out += '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;margin-inline-end:3px;vertical-align:middle;background:' + (i < n ? '#FF4D5E' : 'rgba(255,255,255,.15)') + ';box-shadow:' + (i < n ? '0 0 6px rgba(255,77,94,.7)' : 'none') + '"></span>';
  }
  return out;
}
// a wrong letter rocks the card, so the miss is felt and not only read
function hangShake() {
  var svg = document.querySelector('#hangView svg');
  var card = svg && svg.closest ? svg.closest('.card') : document.querySelector('#hangView .card');
  if (!card) return;
  card.style.transition = 'transform .07s';
  card.style.transform = 'translateX(-6px)';
  setTimeout(function () { card.style.transform = 'translateX(6px)'; }, 70);
  setTimeout(function () { card.style.transform = 'translateX(-3px)'; }, 140);
  setTimeout(function () { card.style.transform = ''; }, 210);
  if (navigator.vibrate) navigator.vibrate([12, 40, 12]);
}
function gallows(n) {
  var parts = [
    '<line x1="14" y1="124" x2="126" y2="124" stroke="#a9a2c0" stroke-width="5" stroke-linecap="round"/>',
    '<line x1="44" y1="124" x2="44" y2="14" stroke="#a9a2c0" stroke-width="5" stroke-linecap="round"/>',
    '<line x1="44" y1="14" x2="104" y2="14" stroke="#a9a2c0" stroke-width="5" stroke-linecap="round"/>',
    '<line x1="104" y1="14" x2="104" y2="30" stroke="#a9a2c0" stroke-width="4" stroke-linecap="round"/>',
    '<circle cx="104" cy="44" r="13" stroke="#ff8fa3" stroke-width="4" fill="none"/>',
    '<line x1="104" y1="57" x2="104" y2="92" stroke="#ff8fa3" stroke-width="4" stroke-linecap="round"/>',
    '<line x1="104" y1="66" x2="86" y2="80" stroke="#ff8fa3" stroke-width="4" stroke-linecap="round"/><line x1="104" y1="66" x2="122" y2="80" stroke="#ff8fa3" stroke-width="4" stroke-linecap="round"/><line x1="104" y1="92" x2="88" y2="112" stroke="#ff8fa3" stroke-width="4" stroke-linecap="round"/><line x1="104" y1="92" x2="120" y2="112" stroke="#ff8fa3" stroke-width="4" stroke-linecap="round"/>'
  ];
  var m = Math.max(0, Math.min(6, n));
  var out = parts[0] + parts[1] + parts[2] + parts[3];
  if (m >= 2) out += parts[4];
  if (m >= 4) out += parts[5];
  if (m >= 6) out += parts[6];
  return '<svg viewBox="0 0 140 132" width="100%" height="132" fill="none">' + out + '</svg>';
}

function hangWordBoxes(w) {
  var el = $('hangWord');
  if (!el) return;
  el.innerHTML = (w || '').split('').map(function (ch) {
    var shown = ch && ch !== '_';
    return '<span style="min-width:26px;height:32px;display:inline-flex;align-items:center;justify-content:center;border-bottom:3px solid ' + (shown ? '#a78bfa' : 'rgba(255,255,255,.28)') + ';padding:0 2px">' + (shown ? escText(ch) : '') + '</span>';
  }).join('');
}
function fitRoomGame() {
  var g = document.getElementById('roomGame');
  if (!g) return;
  var base = (typeof LANG !== 'undefined' && LANG === 'ar') ? 11 : ((window.innerWidth <= 380) ? 8.5 : 9);
  var guard = 0;
  g.style.fontSize = base + 'px';
  while (base > 6.5 && g.scrollWidth > g.clientWidth + 0.5 && guard++ < 14) {
    base = Math.round((base - 0.25) * 100) / 100;
    g.style.fontSize = base + 'px';
  }
  g.style.transform = '';
  if (g.clientWidth > 4 && g.scrollWidth > g.clientWidth + 0.5) {
    var k = Math.max(0.72, g.clientWidth / g.scrollWidth);
    g.style.transformOrigin = (typeof LANG !== 'undefined' && LANG === 'ar') ? 'right center' : 'left center';
    g.style.transform = 'scaleX(' + (Math.round(k * 1000) / 1000) + ')';
  }
}
window.addEventListener('resize', function () { setTimeout(fitRoomGame, 60); });
function renderHang(st) {
  var h = st.hang; if (!h) return;
  var setMode = h.mode === 'set';
  var iAmSetter = !!h.isSetter;
  // the mode bar stays up until the round is really under way: a dealt word is not a started round
  var played = !!((h.guessed && h.guessed.length) || (h.wrong && h.wrong.length) || h.done);
  var playing = setMode ? !!h.setterName : played;
  $('hangMode').classList.toggle('hidden', playing);
  var pubHang = !!(S.state && S.state.public);
  var iSetIt = setMode && !!h.setterName && iAmSetter;
  $('hangModeRace').setAttribute('aria-pressed', setMode ? 'false' : 'true');
  $('hangModeSet').setAttribute('aria-pressed', setMode ? 'true' : 'false');
  var eb = $('hangEyebrow');
  if (eb) eb.textContent = setMode ? (h.setterName ? 'Hangman · ' + h.setterName + ' set your word' : 'Hangman · set the word') : 'Hangman · race your partner';
  $('hangModeNote').textContent = setMode
    ? 'One of you sets the word, the other guesses it. Six misses and the guesser is out.'
    : 'Both of you get your own hidden word and race to solve it.';

  // the panel where a word gets set: shown until somebody has set one
  var setter = $('hangSetter');
  var canSet = setMode && !h.setterName && h.twoPlayers && !h.iAmLastSetter;
  setter.classList.toggle('hidden', !canSet);
  if (canSet) {
    $('hangSetterTitle').textContent = 'Set a word for your partner';
    $('hangSetterNote').textContent = 'Type the word they have to guess. They never see it, only the blanks and the misses.';
  }
  if (setMode && !h.setterName) {
    // nobody has set a word yet: the mode bar and the box are the whole screen
    $('hangWord').textContent = '';
    $('hangCat').textContent = h.twoPlayers ? '' : ccT('Waiting for a second player.', 'ناطرين لاعب تاني.');
    $('hangLives').textContent = '';
    $('hangWrong').textContent = '';
    $('hangKeys').innerHTML = '';
    $('hangOpp').textContent = '';
    $('hangDraw').innerHTML = gallows(0);
    var endBox = $('hangEnd'); if (endBox) endBox.classList.add('hidden');
    var oppBar = $('hangOppBar'); if (oppBar) oppBar.classList.add('hidden');
    return;
  }

  if (iSetIt) {
    // the setter's screen: the word, and how the guesser is doing
    $('hangLives').textContent = h.oppLives + (h.oppLives === 1 ? ' life left for them' : ' lives left for them');
    $('hangOpp').textContent = 'You set this one';
    hangWordBoxes(h.word || '');
    $('hangCat').textContent = 'Your word' + (h.hint ? ' · hint: ' + h.hint : '');
    $('hangWrong').textContent = h.done ? 'Round over.' : ('They still have ' + Math.max(0, h.oppLen - h.oppRevealed) + ' of ' + h.oppLen + ' letters to find.');
    $('hangDraw').innerHTML = gallows(6 - h.oppLives);
    $('hangOppBar').textContent = 'Watching your partner guess. No board on this side.';
  $('hangOppBar').classList.remove('hidden');
    $('hangKeys').innerHTML = '';
    var send = $('hangEnd');
    send.classList.toggle('hidden', !h.done);
    if (h.done) {
      var theyWon = h.winner && h.winner !== (S.playerId);
      send.innerHTML = '<div style="text-align:center;font-size:20px;font-weight:800">' + (theyWon ? 'They got it' : 'They ran out of lives') + '</div>' +
        '<div style="text-align:center;font-size:13px;color:#c9bfff;margin-top:6px">Your word was ' + String(h.word || '').toUpperCase() + '</div>' +
        '<button class="btn primary" id="hangAgain" style="margin-top:8px">Play again</button>';
      $('hangAgain').onclick = function () { post('/api/hang/reset', { code: S.code, playerId: S.playerId }); };
    }
    return;
  }

  $('hangLives').innerHTML = hangPips(h.lives) + '<span style="margin-inline-start:7px">' + escText(ccT(h.lives + (h.lives === 1 ? ' try' : ' tries'), '\u2066' + h.lives + '\u2069 ' + (h.lives === 1 ? '\u0645\u062d\u0627\u0648\u0644\u0629' : '\u0645\u062d\u0627\u0648\u0644\u0627\u062a'))) + '</span>';
  $('hangOpp').textContent = setMode ? '' : ccT('Partner: ' + h.oppLives + (h.oppLives === 1 ? ' try' : ' tries'), '\u0634\u0631\u064a\u0643\u0643: \u2066' + h.oppLives + '\u2069 ' + (h.oppLives === 1 ? '\u0645\u062d\u0627\u0648\u0644\u0629' : '\u0645\u062d\u0627\u0648\u0644\u0627\u062a'));
  if (!h.waiting) hangWordBoxes(h.word || '');
  $('hangCat').textContent = setMode
    ? (h.setterName ? ('Word set by ' + h.setterName + (h.hint ? ' · hint: ' + h.hint : '')) : '')
    : (h.cat ? ((LANG === 'ar' ? '\u0627\u0644\u0641\u0626\u0629: ' : 'Category: ') + hangCatLabel(h.cat)) : '');
  var latinWord = /[A-Za-z]/.test(String(h.word || ''));
  if (latinWord && typeof LANG !== 'undefined' && LANG === 'ar') {
    $('hangCat').textContent = ($('hangCat').textContent ? $('hangCat').textContent + ' · ' : '') + '\u0627\u0644\u0643\u0644\u0645\u0629 \u0625\u0646\u0643\u0644\u064a\u0632\u064a\u0629';
  }
  $('hangDraw').innerHTML = gallows(6 - h.lives);
  $('hangOppBar').textContent = setMode ? '' : (h.oppLen ? ('Partner has ' + h.oppRevealed + ' of ' + h.oppLen + ' letters') : '');
  $('hangWrong').textContent = h.wrong.length ? ('Missed: ' + h.wrong.join(' ')) : 'Pick a letter.';
  var keys = $('hangKeys'); keys.innerHTML = '';
  var hangLetters = (st && st.hang && st.hang.arabic && !latinWord) ? 'ءابتثجحخدذرزسشصضطظعغفقكلمنهوي'.split('') : 'abcdefghijklmnopqrstuvwxyz'.split('');
  hangLetters.forEach(function (ch) {
    var hit = h.guessed.indexOf(ch) > -1;
    var used = hit || h.wrong.indexOf(ch) > -1;
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = ch.toUpperCase();
    b.style.cssText = 'flex:0 0 auto;min-width:40px;padding:10px 8px;border-radius:10px;font-weight:800;font-size:13px;border:1px solid ' + (hit ? '#22c55e' : used ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.2)') + ';background:' + (hit ? 'rgba(34,197,94,.22)' : used ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.08)') + ';color:#f6f4ff;';
    b.disabled = used || h.done || !h.twoPlayers || !!h.waiting;
    b.onclick = function () {
      post('/api/hang/guess', { code: S.code, playerId: S.playerId, letter: ch }).then(function (r) {
        if (!r || !r.ok || !r.body) return;
        if (r.body.hit === false) { hangShake(); Sfx.wrong(); }
        else if (r.body.hit === true) Sfx.hop(2);
      });
    };
    keys.appendChild(b);
  });
  // digits are letters in Arabizi: 3 is ع, 7 is ح, 2 is ء, 5 is خ, 9 is ق
  var drow = document.createElement('div');
  drow.style.cssText = 'display:flex;flex-wrap:nowrap;gap:4px;width:100%;margin-top:2px';
  '0123456789'.split('').forEach(function (ch) {
    var hit = h.guessed.indexOf(ch) > -1;
    var used = hit || h.wrong.indexOf(ch) > -1;
    var db = document.createElement('button');
    db.type = 'button'; db.textContent = ch;
    db.style.cssText = 'flex:1 1 0;min-width:0;padding:9px 0;border-radius:9px;font-weight:800;font-size:13px;border:1px solid ' + (hit ? '#22c55e' : used ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.2)') + ';background:' + (hit ? 'rgba(34,197,94,.22)' : used ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.08)') + ';color:#f6f4ff;';
    db.disabled = used || h.done || !h.twoPlayers || !!h.waiting;
    db.onclick = function () {
      post('/api/hang/guess', { code: S.code, playerId: S.playerId, letter: ch }).then(function (r) {
        if (!r || !r.ok || !r.body) return;
        if (r.body.hit === false) { hangShake(); Sfx.wrong(); }
        else if (r.body.hit === true) Sfx.hop(2);
      });
    };
    drow.appendChild(db);
  });
  keys.appendChild(drow);
  var end = $('hangEnd');
  end.classList.toggle('hidden', !h.done);
  if (h.done) {
    var won = h.winner === S.playerId;
    var head = setMode
      ? (won ? 'You got it' : 'Six misses. Out.')
      : (won ? 'You got it first' : 'Your partner got there first');
    end.innerHTML = '<div style="text-align:center;font-size:20px;font-weight:800">' + head + '</div>' +
      '<div style="text-align:center;font-size:13px;color:#c9bfff;margin-top:6px">' + (setMode ? 'The word was ' + String(h.reveal || '').toUpperCase() : 'Your word was ' + String(h.reveal || '').toUpperCase()) + '</div>' +
      '<button class="btn primary" id="hangAgain" style="margin-top:8px">Play again</button>';
    $('hangAgain').onclick = function () { post('/api/hang/reset', { code: S.code, playerId: S.playerId }); };
  }
}

// ---- colour clash ------------------------------------------------------
var ccPendingWild = null, ccSeenCalls = {};
function ccCallMoment(text, sub) {
  var d = document.createElement('div');
  d.className = 'cc-moment';
  d.innerHTML = '<div class="cc-moment-in"><div class="cc-moment-k">' + escText(sub || 'Last card') + '</div>' +
    '<div class="cc-moment-t">' + escText(text) + '</div></div>';
  document.body.appendChild(d);
  Sfx.call();
  setTimeout(function () { d.classList.add('out'); }, 950);
  setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1450);
}
function pileHit() {
  var el = $('ccTop');
  if (!el) return;
  Sfx.lay();
  el.classList.remove('pile-hit'); void el.offsetWidth; el.classList.add('pile-hit');
}
function flyCardBack(rect, toEl) {
  if (!toEl || !rect) return;
  var b = toEl.getBoundingClientRect();
  var c = document.createElement('div');
  c.className = 'pcard sm flycard';
  c.style.cssText = 'position:fixed;left:' + rect.left + 'px;top:' + rect.top + 'px;width:' + rect.width + 'px;height:' + rect.height + 'px;background:repeating-linear-gradient(135deg,#2a1f47 0 8px,#241b3a 8px 16px);z-index:9998;pointer-events:none;transition:transform 340ms cubic-bezier(.3,.9,.35,1),opacity 340ms linear';
  document.body.appendChild(c);
  requestAnimationFrame(function () {
    var dx = (b.left + b.width / 2) - (rect.left + rect.width / 2);
    var dy = (b.top + Math.min(b.height / 2, 60)) - (rect.top + rect.height / 2);
    c.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(-8deg) scale(.9)';
    c.style.opacity = '0.25';
  });
  setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 430);
}
function lcSym(v) {
  var w = 4.6;
  if (v === 'skip') return '<svg viewBox="0 0 48 48" width="100%" height="100%"><circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" stroke-width="' + w + '"/><line x1="13" y1="35" x2="35" y2="13" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round"/></svg>';
  if (v === 'rev') return '<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="M11 19h26" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round"/><path d="M31 13l6 6-6 6" fill="none" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/><path d="M37 31H11" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round"/><path d="M17 25l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  if (v === 'draw2') return '<svg viewBox="0 0 48 48" width="100%" height="100%"><rect x="7" y="12" width="15" height="23" rx="3" fill="none" stroke="currentColor" stroke-width="3.6"/><rect x="17" y="17" width="15" height="23" rx="3" fill="#fff" stroke="currentColor" stroke-width="3.6"/></svg>';
  if (v === 'wild' || v === 'wild4') return '<svg viewBox="0 0 48 48" width="100%" height="100%"><path d="M24 24V5a19 19 0 0 1 19 19z" fill="#D6273C"/><path d="M24 24h19a19 19 0 0 1-19 19z" fill="#E3A008"/><path d="M24 24v19A19 19 0 0 1 5 24z" fill="#1B8A4B"/><path d="M24 24H5A19 19 0 0 1 24 5z" fill="#1668A8"/></svg>';
  return '';
}
// the four suits: a cedar, a wave, a mountain, a sun, drawn here as paths
function lcSuitMark(c) {
  var f = 'fill="currentColor"';
  // tall and narrow: a cedar is unmistakable next to the wide low mountain below
  if (c === 'cedar') return '<svg viewBox="0 0 48 34" aria-hidden="true"><path d="M24,3 L34.5,5.6 L30.1,7.9 L40,9.4 L33.3,11.7 L45.2,13.2 L36.3,15.5 L44.6,17 L35.9,19.3 L39.4,20.6 L32.9,22.9 L33.6,24 L29.6,26.3 L26.3,26.4 L26.3,34 L21.7,34 L21.7,26.4 L18.4,26.3 L14.4,24 L15.1,22.9 L8.6,20.6 L12.1,19.3 L3.4,17 L11.7,15.5 L2.8,13.2 L14.7,11.7 L8,9.4 L17.9,7.9 L13.5,5.6 Z" ' + f + '/></svg>';
  if (c === 'wave') return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.2 10.4c2.4-3.2 4.6-3.2 7 0s4.6 3.2 7 0 4-2.4 5.6-1.2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M2.2 16.6c2.4-3.2 4.6-3.2 7 0s4.6 3.2 7 0 4-2.4 5.6-1.2" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
  // wide and low with a snow cap, so it never reads as the cedar
  if (c === 'mountain') return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.4 18.6 8.4 7.4l3.9 6.2 2.2-3.4 6.1 8.4z" ' + f + '/><path d="M6.6 11.2 8.4 8.3l1.9 3z" fill="#fff" opacity=".9"/><rect x="1.4" y="18.6" width="21.2" height="1.6" rx=".8" ' + f + '/></svg>';
  if (c === 'sun') return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6" ' + f + '/><g stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.9 1.9M17.3 17.3l1.9 1.9M19.2 4.8l-1.9 1.9M6.7 17.3l-1.9 1.9"/></g></svg>';
  return '';
}

// one card face: a numeral or an action symbol, in the corner and in the middle
function lcCardHtml(card, opts) {
  opts = opts || {};
  var v = String((card && card.v) || '');
  var isNum = /^[0-9]$/.test(v);
  var cls = 'lc c-' + ((card && card.c) || 'wild') + (opts.size === 'pile' ? ' lc-pile' : ' lc-hand');
  if (opts.dim) cls += ' dim';
  if (opts.playable) cls += ' playable';
  if (opts.rise) cls += ' rise';
  if (opts.flip) cls += ' flip';
  var drawN = v === 'draw2' ? '+2' : v === 'wild4' ? '+4' : '';
  var corner = drawN ? escText(drawN) : isNum ? escText(v) : (v === 'wild' ? 'W' : lcSym(v));
  var isWildFace = ((card && card.c) === 'wild');
  var mid = drawN ? '<span class="lc-big">' + escText(drawN) + '</span>' : isNum ? '<span class="lc-bignum">' + escText(v) + '</span>' : (v === 'wild' ? '<span class="lc-sym lc-wildmark">' + lcSym('wild') + '</span>' : '<span class="lc-sym">' + lcSym(v) + '</span>');
  var minis = ((card && card.c) === 'wild') ? '<span class="wildminis"><i></i><i></i><i></i><i></i></span>' + '<span class="wildsuit">' + ['cedar','wave','mountain','sun'].map(function (s) { return lcSuitMark(s); }).join('') + '</span>' : '';
  var suit = lcSuitMark((card && card.c) || '');
  var cornerHtml = '<span class="lc-v">' + corner + '</span>' + (suit ? '<span class="lc-st">' + suit + '</span>' : '');
  if (suit && !isNum) mid = mid + '<span class="lc-pip">' + suit + '</span>';
  var badge = '';
  return '<div class="' + cls + '" ' + (opts.attrs || '') + '>' +
    '<span class="lc-corner tl">' + cornerHtml + '</span>' +
    '<span class="lc-face">' + mid + '</span>' +
    '<span class="lc-corner br">' + cornerHtml + '</span>' + minis + badge + '</div>';
}

// the card table keeps three header buttons; the rest live in the room menu while it is open
var ccMovedBtns = [];
function ccHeaderCompact(on) {
  var menu = $('moreMenu');
  if (!menu) return;
  if (on) {
    if (ccMovedBtns.length) return;
    // the four small controls sit side by side on one short row at the top of the menu,
    // so the room actions below them start where they should
    var row = document.createElement('div');
    row.className = 'cc-menu-row';
    menu.insertBefore(row, menu.firstChild);
    ['langbtn-sm', 'reactOpen', 'copyBtn', 'resetBtn', 'homeBtn'].forEach(function (id) {
      var el = id === 'langbtn-sm' ? document.querySelector('.langbtn-sm') : $(id);
      if (!el || !el.parentNode) return;
      ccMovedBtns.push({ el: el, parent: el.parentNode, next: el.nextSibling });
      el.classList.add('iconbtn');
      row.appendChild(el);
    });
  } else if (ccMovedBtns.length) {
    ccMovedBtns.forEach(function (r) { try { r.parent.insertBefore(r.el, r.next || null); } catch (e) {} });
    ccMovedBtns = [];
    var oldRow = menu.querySelector('.cc-menu-row');
    if (oldRow && oldRow.parentNode) oldRow.parentNode.removeChild(oldRow);
  }
}
// a call in a card room lives on <body>, above the fixed table, and its videos are nudged back to life
var ccCallHome = null, ccCallNext = null;
function ccCallAbove(on) {
  var strip = $('callStrip');
  if (!strip) return;
  if (on) {
    if (strip.parentNode !== document.body) {
      ccCallHome = strip.parentNode; ccCallNext = strip.nextSibling;
      document.body.appendChild(strip);
    }
    if (!document.body.classList.contains('callview')) {
      strip.classList.add('floatcall');
      strip.classList.remove('call-tr', 'call-bl', 'call-br');
      strip.classList.add('call-tl');
    }
    [].forEach.call(strip.querySelectorAll('video'), function (v) { try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {} });
  } else if (ccCallHome) {
    strip.classList.remove('floatcall', 'call-tl');
    try { ccCallHome.insertBefore(strip, ccCallNext || null); } catch (e) {}
    ccCallHome = null; ccCallNext = null;
  }
}
var ccSelId = null;
var ccHandSeen = 0, ccWasMyTurn = null, ccPrevTurn = null, ccPrevTop = '', ccPassId = null, ccPassAt = 0;
var ccCountSeen = {};
var CC_COLOUR_INIT = { cedar: 'C', wave: 'W', mountain: 'M', sun: 'S', wild: '\u2605' };
var CC_COLOUR_NAME = { cedar: 'Cedar', wave: 'Wave', mountain: 'Mountain', sun: 'Sun' };
var CC_COLOUR_HEX = { cedar: '#D6273C', wave: '#1668A8', mountain: '#1B8A4B', sun: '#E3A008' };
var CC_COLOUR_INK = { cedar: '#fff', wave: '#fff', mountain: '#fff', sun: '#2a1c02' };
var CC_COLOUR_AR = { cedar: 'أرز', wave: 'موجة', mountain: 'جبل', sun: 'شمس' };
// the table speaks the page's language, and names stay isolated inside Arabic
function ccT(en, ar) { return LANG === 'ar' ? ar : en; }

// a seat a bot is holding says so on the seat itself, in every game
function botPlayer(pid) {
  var list = (S && S.players) || [];
  for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === pid && list[i].bot) return list[i];
  return null;
}
function markBotSeats() {
  var els = document.querySelectorAll('[data-pid]');
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    var p = botPlayer(el.getAttribute('data-pid'));
    var has = el.querySelector(':scope > .botmk');
    if (p && !has) {
      var b = document.createElement('span');
      b.className = 'botmk';
      b.textContent = (LANG === 'ar') ? 'بوت' : 'BOT';
      el.appendChild(b);
    } else if (!p && has) {
      has.remove();
    }
  }
}
setInterval(function () { try { markBotSeats(); } catch (e) {} }, 900);

// the table you bought is painted on the board, in the game you are in
function paintMyTable() {
  var st = (window.S && S.state) || {};
  var list = (st.cc && st.cc.counts) || (st.ludo && st.ludo.seats) || (st.sl && st.sl.players) || (st.c4 && st.c4.seats) || [];
  var me = null;
  for (var i = 0; i < list.length; i++) if (list[i] && (list[i].id === S.playerId || list[i].pid === S.playerId)) me = list[i];
  var tint = me && me.tableSkin;
  var stage = document.getElementById('ccStage') || document.getElementById('ludoView') || document.getElementById('slView') || document.getElementById('c4View');
  if (!stage) return;
  if (!tint) {
    if (stage.getAttribute('data-table')) {
      stage.removeAttribute('data-table');
      stage.style.removeProperty('background-image');
      stage.style.removeProperty('background-color');
      stage.style.removeProperty('box-shadow');
    }
    return;
  }
  if (stage.getAttribute('data-table') === tint) return;
  stage.setAttribute('data-table', tint);
  // a cedar table you can see: the whole surface is the colour, with grain across it, a lit
  // top edge and a shadowed rim, and it runs all the way down behind your hand
  stage.style.setProperty('background-color', tint, 'important');
  stage.style.setProperty('background-image',
    'repeating-linear-gradient(0deg, rgba(0,0,0,.15) 0 2px, rgba(255,255,255,.035) 2px 3px, rgba(0,0,0,0) 3px 11px),' +
    'repeating-linear-gradient(90deg, rgba(0,0,0,.05) 0 40px, rgba(255,255,255,.02) 40px 42px, rgba(0,0,0,0) 42px 96px),' +
    'radial-gradient(120% 66% at 50% 3%, rgba(255,255,255,.13) 0%, rgba(255,255,255,0) 60%),' +
    'radial-gradient(130% 110% at 50% 42%, rgba(0,0,0,0) 30%, rgba(0,0,0,.58) 100%),' +
    'linear-gradient(180deg, rgba(3,10,6,.62) 0%, rgba(3,10,6,.44) 20%, rgba(3,10,6,.42) 62%, rgba(3,10,6,.66) 100%)',
    'important');
  stage.style.setProperty('box-shadow', 'inset 0 0 0 7px rgba(0,0,0,.30), inset 0 0 70px rgba(0,0,0,.45)', 'important');
}
setInterval(function () { try { paintMyTable(); } catch (e) {} }, 1200);

// an emote you bought and put on shows up in the room's emote row
(function () {
  var tries = 0;
  function put() {
    tries++;
    var bar = document.getElementById('reactBar');
    if (!bar) { if (tries < 8) setTimeout(put, 1200); return; }
    fetch('/api/store/items', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var id = j && j.ok && j.equipped ? j.equipped.emote : null;
        if (!id) return;
        var cat = (j.categories || []).filter(function (c) { return c.id === 'emote'; })[0];
        var it = cat && cat.items.filter(function (x) { return x.id === id; })[0];
        if (!it || !it.value) return;
        if (bar.querySelector('[data-react="' + it.value + '"]')) return;
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'reactbtn';
        b.setAttribute('data-react', it.value);
        b.innerHTML = stickerSvg(it.value, 26);
        b.style.cssText = 'flex:0 0 auto;width:38px;height:38px;padding:0;border-radius:12px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)';
        bar.appendChild(b);
      })
      .catch(function () {});
  }
  setTimeout(put, 1500);
})();
var ccToastT = null;

// put each avatar's centre on the ring's line, whatever the seat's own column looks like
function ccSeatAlign() {
  // the avatars straddle the gold ring: each avatar's centre sits exactly on the ring's
  // stroke line, so half of the circle is inside the table and half of it outside
  var ring = $('ccRing');
  var seats = document.querySelectorAll('#ccRingOpp .cc-ro');
  var rrect = ring ? ring.getBoundingClientRect() : null;
  for (var i = 0; i < seats.length; i++) {
    var ro = seats[i], av = ro.querySelector('.av');
    if (!av) continue;
    var base = ro.classList.contains('pos-right') ? 'translate(50%,-50%)' : 'translate(-50%,-50%)';
    ro.style.transform = base;                       // measure the seat where the CSS puts it
    var rr = ro.getBoundingClientRect(), ar = av.getBoundingClientRect();
    if (!rr.width || !ar.width) continue;
    if (rrect && rrect.width) {
      var cx = rrect.left + rrect.width / 2, cy = rrect.top + rrect.height / 2;
      var R = rrect.width / 2 - 3;                   // the 6px gold border: its centre line
      var acx = ar.left + ar.width / 2, acy = ar.top + ar.height / 2;
      var dx = acx - cx, dy = acy - cy, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var tx = cx + dx / d * R, ty = cy + dy / d * R;
      ro.style.transform = base + ' translate(' + (tx - acx).toFixed(1) + 'px,' + (ty - acy).toFixed(1) + 'px)';
      rr = ro.getBoundingClientRect();
    }
    var ax = (ar.left + ar.width / 2) - (rr.left + rr.width / 2);
    var ay = (ar.top + ar.height / 2) - (rr.top + rr.height / 2);
    ro.style.setProperty('--ax', ax.toFixed(1) + 'px');
    ro.style.setProperty('--ay', ay.toFixed(1) + 'px');
  }
}
function ccToast(m) { var el = $('ccMsg'); if (!el) return; el.textContent = m || ''; el.classList.toggle('on', !!m);
  if (ccToastT) { clearTimeout(ccToastT); ccToastT = null; }
  if (m) ccToastT = setTimeout(function () { el.classList.remove('on'); }, 1500); }
function ccD(s) { s = String(s == null ? '' : s); return LANG === 'ar' ? (langLookup(langKey(s)) || s) : s; }
function ccNm(n) { return '\u2068' + String(n == null ? '' : n) + '\u2069'; }
function ccHexRgba(hex, a) {
  var h = String(hex || '#555555').replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  var r = parseInt(h.slice(0, 2), 16), g2 = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return 'rgba(' + (r || 85) + ',' + (g2 || 85) + ',' + (b || 85) + ',' + a + ')';
}

// hand geometry: place the fan, measure what the browser actually drew, then correct until it fits
var ccRelayoutT = null;
window.addEventListener('resize', function () {
  if (ccRelayoutT) clearTimeout(ccRelayoutT);
  ccRelayoutT = setTimeout(function () { try { ccLayoutHand(); } catch (e) {} }, 120);
});
function ccLayoutHand() {
  var hand = $('ccHand'); if (!hand) return;
  var wrapEl = $('ccHandWrap');
  var kids = hand.children, n = kids.length;
  hand.style.position = 'relative';
  hand.style.display = 'block';
  hand.style.padding = '0'; hand.style.margin = '0';
  hand.style.overflow = 'visible';
  if (!n) { hand.style.height = '0px'; return; }
  // the width the hand actually has: the band it sits in, never the whole screen, because
  // the draw pile has its own column at the left of that band
  var availW = Math.floor((wrapEl ? wrapEl.clientWidth : hand.clientWidth) || (window.innerWidth || 390));
  if (availW < 120) availW = Math.floor(window.innerWidth || 390);
  var cardW = availW < 412 ? 88 : (availW >= 1000 ? 132 : 96);
  if (window.innerHeight < 720) cardW = 76;
  var cardH = Math.round(cardW * 134 / 96);
  var stepCap = availW >= 1000 ? 118 : 50;
  var stepFloor = 28;
  var stepOf = function (w) { return n > 1 ? Math.min(stepCap, (availW - w - 12) / (n - 1)) : 0; };
  var step = stepOf(cardW);
  // every card stays on screen: the cards shrink until the whole row fits the width
  while (n > 1 && step < stepFloor && cardW > 46) { cardW -= 2; cardH = Math.round(cardW * 134 / 96); step = stepOf(cardW); }
  var zoomK = cardW / 96;
  step = Math.floor(step);
  var scrolls = n > 1 && step < stepFloor;
  if (scrolls) step = stepFloor;
  var rowW = (n - 1) * step + cardW;
  var startX = 10;
  if (rowW + startX > availW) startX = Math.max(2, Math.floor((availW - rowW) / 2));
  hand.style.setProperty('--ccRank', Math.max(12, Math.min(34, step - 9)) + 'px');
  var handH = cardH + 22;
  hand.style.height = handH + 'px';
  hand.style.width = (scrolls ? Math.max(rowW + 12, availW) : availW) + 'px';
  if (wrapEl) {
    wrapEl.scrollLeft = 0;
    wrapEl.style.overflowX = scrolls ? 'auto' : 'hidden';
    wrapEl.style.overflowY = 'visible';
    wrapEl.style.boxSizing = 'border-box';
    wrapEl.style.paddingRight = scrolls ? '10px' : '0';
  }
  for (var i = 0; i < n; i++) {
    var el = kids[i];
    var lift = el.classList.contains('playable') ? 16 : 0;
    el.style.position = 'absolute';
    el.style.transition = 'none';
    el.style.left = (startX + i * step) + 'px';
    el.style.bottom = '10px';
    el.style.width = '96px';
    el.style.height = '134px';
    el.style.zoom = zoomK < 1 ? zoomK.toFixed(3) : '';
    el.style.marginLeft = '0';
    el.style.transform = 'translateY(' + (-lift) + 'px)';
    el.style.zIndex = String(10 + i);
    el.setAttribute('data-lift', String(-lift));
    if (ccSelId) el.classList.toggle('sel', el.getAttribute('data-cc') === ccSelId);
  }
}

var ccTimerInt = null;
// the ring is drawn at the avatar's own size and centred on it, whatever the row CSS says
function ccFitRing(node, av) {
  if (!node || !av) return;
  var r = av.getBoundingClientRect();
  if (!r.width || !r.height) return;
  var w = Math.round(r.width), h = Math.round(r.height);
  // the ring is centred on the avatar itself, not on whatever box holds it
  var box = node.parentNode && node.parentNode.getBoundingClientRect ? node.parentNode.getBoundingClientRect() : r;
  var dx = Math.round((r.left + r.width / 2) - (box.left + box.width / 2));
  var dy = Math.round((r.top + r.height / 2) - (box.top + box.height / 2));
  if (node.__w === w && node.__h === h && node.__dx === dx && node.__dy === dy) return;
  node.__w = w; node.__h = h; node.__dx = dx; node.__dy = dy;
  node.style.setProperty('width', w + 'px', 'important');
  node.style.setProperty('height', h + 'px', 'important');
  node.style.setProperty('left', 'calc(50% + ' + dx + 'px)', 'important');
  node.style.setProperty('top', 'calc(50% + ' + dy + 'px)', 'important');
  node.style.setProperty('margin', (-h / 2) + 'px 0 0 ' + (-w / 2) + 'px', 'important');
  node.style.setProperty('transform', 'none', 'important');
}
function ccPaintTimer() {
  var st = (window.S && S.state && S.state.cc) ? S.state.cc : null;
  var el = document.querySelector('.cc-ro.on .tring');
  var mine = document.getElementById('ccMeTring');
  if (el) ccFitRing(el, el.parentNode);
  if (mine) ccFitRing(mine, document.getElementById('ccMeAv'));
  var over = !st || st.phase === 'over' || !st.turnEnds;
  var span = (st && st.turnMs) || 30000;
  var now = Date.now() + (S.skew || 0);
  var p = over ? 0 : Math.max(0, Math.min(1, (st.turnEnds - now) / span));
  var deg = (p * 360).toFixed(1) + 'deg';
  function spark(node, rad) {
    var sp = node.querySelector('i');
    if (!sp) { sp = document.createElement('i'); node.appendChild(sp); }
    var ang = p * 2 * Math.PI;
    sp.style.transform = 'translate(' + (rad * Math.sin(ang)).toFixed(1) + 'px,' + (-rad * Math.cos(ang)).toFixed(1) + 'px)';
  }
  if (el) { el.style.setProperty('--p', deg); spark(el, 28.5); }
  if (mine) {
    var on = !!(st && st.myTurn && st.phase !== 'over');
    mine.style.display = on ? 'block' : 'none';
    if (on) { mine.style.setProperty('--p', deg); spark(mine, 27.5); }
  }
}
function ccTimerStart() {
  if (ccTimerInt) return;
  ccTimerInt = setInterval(ccPaintTimer, 200);
  ccPaintTimer();
}
ccTimerStart();
function renderCc(st) {
  var g = st.cc; if (!g) return;
  if (ccPendingWild && (!g.myTurn || !(g.hand || []).some(function (c) { return c.id === ccPendingWild; }))) ccPendingWild = null;
  var myTurn = !!g.myTurn && g.phase !== 'over';
  var ccArrived = !!(myTurn && ccWasMyTurn !== true && g.phase !== 'over');
  if (ccArrived) Sfx.yourTurn();
  ccWasMyTurn = (g.phase === 'over') ? null : myTurn;
  var turnName = g.turnName || ccT('the next player', 'اللاعب اللي بعدك');
  var turnLabel = g.phase === 'over' ? ccT('Game over', 'خلصت اللعبة')
    : myTurn ? ccT('Your turn', 'دورك') : ccT(turnName + "'s turn", 'دور ' + ccNm(turnName));
  $('ccTurn').textContent = turnLabel;
  var tb = $('ccTurnBig');
  if (tb) { tb.textContent = g.phase === 'over' ? '' : turnLabel; tb.className = myTurn ? 'mine' : ''; }
  var colHex = CC_COLOUR_HEX[g.colour] || '#555555';
  var colName = ccT(CC_COLOUR_NAME[g.colour] || '', CC_COLOUR_AR[g.colour] || '');
  var suitGlyph = lcSuitMark(g.colour);
  $('ccColour').innerHTML = '<span class="lc-chip" title="' + escText(ccT('Active suit', 'اللون الفعلي')) + '">' +
    '<span class="lc-suitlbl">' + escText(ccT('Suit', 'اللون')) + '</span>' +
    (suitGlyph
      ? '<span class="lc-suit" style="color:' + colHex + '">' + suitGlyph + '</span>'
      : '<span class="lc-dot" style="background:' + colHex + '"></span>') +
    escText(colName) + '</span>';
  var haloEl = $('ccHalo');
  if (haloEl) haloEl.style.boxShadow = '0 0 60px 30px ' + ccHexRgba(colHex, .30);
  var topEl = $('ccTop');
  if (topEl) topEl.style.boxShadow = '0 10px 26px rgba(0,0,0,.55), 0 0 0 3px ' + ccHexRgba(colHex, .85);
  var cnEl = $('ccColourName'); if (cnEl) { cnEl.textContent = ''; cnEl.style.display = 'none'; }
  var hdEl = $('ccHand'); if (hdEl) hdEl.classList.toggle('noturn', !myTurn);
  var hwEl = $('ccHandWrap');
  if (hwEl) {
    hwEl.classList.toggle('lit', myTurn);
    if (ccArrived) {
      // the turn arrives with a glow, so a player looking away sees it land
      hwEl.classList.remove('turnin');
      void hwEl.offsetWidth;
      hwEl.classList.add('turnin');
      setTimeout(function () { if (hwEl) hwEl.classList.remove('turnin'); }, 700);
    }
  }
  // running totals, lowest first: the lowest total ranks highest, there is no target
  var sl = $('ccScoreLine');
  if (sl) {
    var rows = (g.scores || []).slice().sort(function (a, b) { return a.pts - b.pts; });
    var pts = rows.map(function (x, i) { return (i + 1) + '. ' + x.name + ' ' + x.pts; }).join('  ·  ');
    var tgt = Number(g.target) || 500;
    sl.textContent = pts
      ? ccT('Lowest wins · first to ' + tgt + ':  ', 'الأقل بيفوز · أول واحد بيوصل ' + tgt + ':  ') + pts
      : '';
  }
  $('ccTop').outerHTML = lcCardHtml({ c: g.top ? g.top.c : 'wild', v: g.top ? g.top.v : 'wild' }, { size: 'pile', attrs: 'id="ccTop"' });
  try { var rgw = $('ccRing').getBoundingClientRect().width || 304; var tp = $('ccTop'); if (tp) tp.style.zoom = (rgw / 304).toFixed(3); } catch (e) {}
  ccSeatAlign();
  var chip = $('ccSuitChip');
  if (chip) {
    var ch = g.colour && CC_COLOUR_HEX[g.colour] ? g.colour : '';
    chip.classList.toggle('on', !!ch);
    if (ch) {
      chip.style.background = CC_COLOUR_HEX[ch];
      if (chip.getAttribute('data-c') !== ch) { chip.setAttribute('data-c', ch); chip.innerHTML = lcSuitMark(ch) || ''; }
      var csvg = chip.querySelector('svg'); if (csvg) csvg.style.color = (ch === 'sun' ? '#2a1c02' : '#fff');
    }
  }
  var opp = $('ccOpp');
  if (opp) {
    opp.innerHTML = (g.counts || []).filter(function (c) { return c.id !== S.playerId; }).map(function (c) {
      var n = Math.min(c.n, 7), backs = '';
      for (var i = 0; i < n; i++) {
        var a = (i - (n - 1) / 2) * 9;
        backs += '<span class="lc-back" style="transform:translateX(-50%) rotate(' + a + 'deg) translateY(' + Math.abs(i - (n - 1) / 2) * 0.8 + 'px)"></span>';
      }
      return '<div class="opp' + (c.id === g.turnId && g.phase !== 'over' ? ' active' : '') + '" data-pid="' + c.id + '"><div class="oppfan">' + backs + '</div>' +
        '<div class="oppname">' + escText(c.name) + (c.bot ? '<span class="botmk">BOT</span>' : '') + '</div>' +
        '<div class="oppn">' + c.n + (c.called ? ' \u00b7 called' : '') + '</div></div>';
    }).join('');
  }
  var ringOpp = $('ccRingOpp');
  if (ringOpp) {
    var foes = (g.counts || []).filter(function (c) { return c.id !== S.playerId; });
    var spots = foes.length >= 3 ? ['pos-top', 'pos-left', 'pos-right']
      : foes.length === 2 ? ['pos-left', 'pos-right'] : ['pos-top'];
    // a pass: the turn moved on and the pile card did not change
    var topKey = (g.top ? g.top.c : '') + ':' + (g.top ? g.top.v : '');
    if (ccPrevTurn && ccPrevTurn !== g.turnId && ccPrevTop === topKey && g.phase !== 'over' && ccPrevTurn !== S.playerId) {
      ccPassId = ccPrevTurn; ccPassAt = Date.now();
    }
    ccPrevTurn = g.turnId; ccPrevTop = topKey;
    ringOpp.innerHTML = foes.map(function (f, i) {
      var pl = (st.players || []).filter(function (x) { return x.id === f.id; })[0] || {};
      var face = '';
      try { face = avatarImg({ id: f.id, name: pl.name || f.name, photo: pl.photo, colour: (f.seatColour || pl.seatColour) || pl.colour, have: pl.have, face: f.botFace || pl.botFace }); }
      catch (e) { face = '<span class="in">' + escText((f.name || '?').slice(0, 1).toUpperCase()) + '</span>'; }
      var n = Math.min(f.n || 0, 4), backs = '';
      for (var k = 0; k < n; k++) {
        var a = (k - (n - 1) / 2) * 13;
        backs += '<i style="transform:translateX(-50%) rotate(' + a + 'deg)"></i>';
      }
      var on = f.id === g.turnId && g.phase !== 'over';
      var pass = (ccPassId === f.id && Date.now() - ccPassAt < 3200) ? '<span class="bub show">' + escText(ccT('Pass', 'باس')) + '</span>' : '<span class="bub"></span>';
      return '<div class="cc-ro ' + spots[i] + (on ? ' on' : '') + '" data-pid="' + f.id + '">' + pass +
        '<div class="fan">' + backs + '</div>' +
        '<div class="av">' + face + '<span class="tring"' + ((f.seatColour || pl.seatColour) ? ' style="box-shadow:0 0 0 2px ' + (f.seatColour || pl.seatColour) + '"' : '') + '></span></div>' +
        '<div class="nm"' + ((f.nameColour || pl.nameColour) ? ' style="--nmc:' + (f.nameColour || pl.nameColour) + '"' : '') + '>' + escText(f.name) + (f.bot ? '<span class="botmk">BOT</span>' : '') + (on ? ' \u25cf' : '') + '</div>' +
        '<div class="cn">' + f.n + (f.called ? ' \u00b7 LC' : '') + '</div></div>';
    }).join('');
  }
  ccPaintTimer(g);
  var dirEl = $('ccDir');
  if (dirEl) { dirEl.innerHTML = ''; dirEl.style.display = 'none'; }
  var dc = $('ccDrawCount'); if (dc) dc.textContent = g.deckLeft;
  $('ccLine').textContent = g.phase === 'over'
    ? (g.winnerName ? ccT(g.winnerName + ' went out.', ccNm(g.winnerName) + ' طلع.') : ccT('Someone went out.', 'حدا طلع.'))
    : myTurn
      ? (g.mustCall ? ccT('Two cards left: press "Last card!" before you play the next one.', 'بقي عندك كرتين: دوس «آخر كرت!» قبل ما تلعب اللي بعدو.')
                     : ccT('Tap a card you can play, or draw.', 'دوس ع كرت بتقدر تلعبو، أو اسحب كرت.'))
      : ccT('Not your turn. Waiting for ' + turnName + '.', 'مش دورك. ناطرين ' + ccNm(turnName) + '.');
  $('ccCounts').innerHTML = (g.counts || []).map(function (c) {
    return '<div style="display:flex;justify-content:space-between;gap:8px;padding:2px 0"><span>' + escText(c.name) + (c.id === S.playerId ? ' (you)' : '') + '</span><span style="color:#ffd166;font-weight:800">' + c.n + (c.n === 1 ? ' card' : ' cards') + (c.called ? ' · called' : '') + '</span></div>';
  }).join('');
  var ccSubEl = $('ccSub'); if (ccSubEl) ccSubEl.textContent = g.phase === 'over' ? '' : (g.deckLeft + ' cards left in the pile');
  (g.counts || []).forEach(function (c) {
    if (!c.called) return;
    if (!ccSeenCalls[c.id] && c.id !== S.playerId) ccToast(ccT(c.name + ' called last card.', ccNm(c.name) + ' نادى آخر كرت.'));
    ccSeenCalls[c.id] = 1;
  });
  if (!(g.counts || []).some(function (c) { return c.called; })) ccSeenCalls = {};

  var hand = $('ccHand');
  var handLen = (g.hand || []).length;
  $('ccHandCount').textContent = ccT(handLen + (handLen === 1 ? ' card' : ' cards'), handLen + ' كروت');
  var grew = handLen > ccHandSeen && ccHandSeen > 0;
  hand.innerHTML = (g.hand || []).map(function (c, i) {
    return lcCardHtml(c, { size: 'hand', dim: !c.playable, playable: !!c.playable, rise: false, flip: grew && i === handLen - 1, attrs: 'data-cc="' + c.id + '"' });
  }).join('');
  ccHandSeen = handLen;
  hand.classList.toggle('many', handLen >= 7 && handLen < 10);
  hand.classList.toggle('lots', handLen >= 10);
  ccLayoutHand();
  // a draw by someone else: a card back leaves the pile and turns down toward their side
  (g.counts || []).forEach(function (c) {
    var prev = ccCountSeen[c.id];
    if (typeof prev === 'number' && c.n > prev && c.id !== S.playerId) {
      var from = $('ccDraw'); var tile = document.querySelector('#ccOpp [data-pid="' + c.id + '"]') || document.querySelector('#players .p[data-pid="' + c.id + '"]');
      if (from && tile) {
        var a = from.getBoundingClientRect(), b = tile.getBoundingClientRect();
        if (a.width && b.width) {
          var el = document.createElement('div');
          el.className = 'lc-back';
          el.style.cssText = 'position:fixed;left:' + a.left + 'px;top:' + a.top + 'px;width:' + a.width + 'px;height:' + a.height + 'px;z-index:9998;pointer-events:none;transition:transform 420ms cubic-bezier(.3,.9,.35,1),opacity 420ms linear';
          document.body.appendChild(el);
          requestAnimationFrame(function () {
            var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
            var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
            el.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(-14deg) scale(.5)';
            el.style.opacity = '0.15';
          });
          setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 520);
        }
      }
    }
    ccCountSeen[c.id] = c.n;
  });

  var notMine = !myTurn;
  $('ccDraw').disabled = notMine;
  var ccDb = $('ccDrawBtn');
  if (ccDb) {
    ccDb.disabled = notMine;
    ccDb.textContent = notMine ? ccT('Not your turn', 'مش دورك') : g.mustDraw ? ccT('Draw (no fit)', 'اسحب (ما في شي بيمشي)') : ccT('Draw a card', 'اسحب كرت');
  }
  var ccCb = $('ccCall');
  ccCb.disabled = g.phase === 'over' || notMine || g.called || (g.counts.filter(function (c) { return c.id === S.playerId; })[0] || {}).n !== 2;
  ccCb.style.borderColor = g.called ? 'rgba(34,197,94,.6)' : '';
  ccCb.textContent = g.called ? ccT('Called', 'منادى') : ccT('Last card!', 'آخر كرت!');
  var meAv = $('ccMeAv'), meNm = $('ccMeName');
  var myLook = (g.counts || []).filter(function (c) { return c.id === S.playerId; })[0] || {};
  // the room knows the name you sat down with, even when this phone did not type it again
  var typed = (S.name && S.name !== 'Player') ? S.name : '';
  var meName = (typed || (S.me && S.me.name) || String(myLook.name || '').replace(/\s*\(you\)\s*$/, '') || 'You');
  var meFresh = !meAv || (!meAv.querySelector('.av3d') && !meAv.querySelector('img'));
  if (meAv && (meFresh || (meAv.getAttribute('data-look') || '') !== (myLook.seatColour || ''))) {
    try { meAv.innerHTML = avatarImg({ id: S.playerId, name: meName, photo: S.photo, colour: myLook.seatColour || '' }); meAv.setAttribute('data-look', myLook.seatColour || ''); } catch (e) {}
  }
  if (meNm) meNm.textContent = meName;
  // your own chip wears what you bought: the seat colour on the ring, the font colour on the name
  var mySeat = (g.counts || []).filter(function (c) { return c.id === S.playerId; })[0] || {};
  var meAvR = $('ccMeAv');
  if (meAvR) meAvR.style.boxShadow = '';
  if (meNm && mySeat.nameColour) meNm.style.color = mySeat.nameColour;

  var sndB = $('ccSound'); if (sndB) { sndB.classList.toggle('off', !SND.on); sndB.setAttribute('aria-label', SND.on ? 'Sound on' : 'Sound off'); }
  var pick = $('ccPickBox');
  if (pick) pick.classList.toggle('hidden', !ccPendingWild);
  if (ccPendingWild) {
    var pt = $('ccPickTitle'); if (pt) pt.textContent = ccT('Which colour is in play?', 'أي لون بدك يلعب؟');
    var pc = $('ccPickCancel'); if (pc) pc.textContent = ccT('Cancel', 'إلغاء');
    $('ccPickRow').innerHTML = ['cedar', 'wave', 'mountain', 'sun'].map(function (c) {
      return '<button class="btn" data-cccolour="' + c + '" style="background:' + CC_COLOUR_HEX[c] + ';color:' + (CC_COLOUR_INK[c] || '#0b0714') + '">' +
        '<span class="lc-dot" style="background:rgba(255,255,255,.85);box-shadow:none"></span>' + escText(ccT(CC_COLOUR_NAME[c], CC_COLOUR_AR[c])) + '</button>';
    }).join('');
  }

  if (g.phase === 'over' && !ccWasOver) { ccWasOver = true; if (g.winner && g.winner !== S.playerId) Sfx.lose(); else celebrate(); winnerReact(g.winner); }
  if (g.phase !== 'over') { ccWasOver = false; ccScored = false; }
  var end = $('ccEnd');
  end.classList.toggle('hidden', g.phase !== 'over');
  if (g.phase === 'over') {
    if (!ccScored) { bumpScore(g.winnerName); ccScored = true; }
    var finalRows = g.finalScores
      ? (g.scores || []).slice().sort(function (a, b) { return a.pts - b.pts; }).map(function (x) { return { name: x.name, colour: '#8b5cf6', value: ccT(x.pts + ' points', x.pts + ' نقطة') }; })
      : (g.counts || []).map(function (c) { return { name: c.name, colour: '#8b5cf6', value: ccT(c.n + ' left', 'بقي ' + c.n) }; });
    end.innerHTML = endScreen({
      facePid: g.winner,
      kicker: 'Winner',
      name: g.winner === S.playerId ? (g.finalScores ? 'You won' : 'You went out') : (g.winnerName || 'Nobody') + (g.finalScores ? ' won' : ' went out'),
      sub: g.finalScores
        ? ccT('Lowest total when someone reached ' + (Number(g.target) || 500) + '.', 'الأقل لما حدا وصل ' + (Number(g.target) || 500) + '.')
        : (g.winner === S.playerId ? 'Last card called, hand empty.' : 'Hand empty, last card called.'),
      rows: finalRows,
      rematchId: 'ccAgain',
      scoreName: g.winnerName
    });
  }
}
var ccChatHome = null;
function ccDrawerOpen(open) {
  var d = $('ccDrawer'); if (!d) return;
  var list = document.getElementById('chatList');
  var card = list ? list.closest('.card') : null;
  var body = $('ccDrawerBody');
  if (open) {
    if (card && body && card.parentNode !== body) {
      if (!ccChatHome) ccChatHome = { parent: card.parentNode, next: card.nextSibling };
      body.appendChild(card);
    }
    d.classList.remove('hidden');
  } else {
    d.classList.add('hidden');
    if (card && ccChatHome && card.parentNode === body) {
      if (ccChatHome.next && ccChatHome.next.parentNode === ccChatHome.parent) ccChatHome.parent.insertBefore(card, ccChatHome.next);
      else ccChatHome.parent.appendChild(card);
    }
  }
}
document.addEventListener('click', function (ev) {
  var t2 = ev.target;
  if (!t2 || !t2.closest) return;
  if (t2.closest('#ccHome')) { var hb = $('homeBtn'); if (hb) hb.click(); return; }
  if (t2.closest('#ccSound') || t2.closest('#ccSndBtn')) { sndToggle(); sndPaint(); return; }
  if (t2.closest('#ccMore')) { ccDrawerOpen(true); return; }
  if (t2.closest('#ccDrawerClose')) { ccDrawerOpen(false); return; }
});
document.addEventListener('click', function (ev) {
  var t = ev.target && ev.target.closest ? ev.target.closest('[data-cc]') : null;
  if (t) {
    var id = t.getAttribute('data-cc');
    var card = (S.state && S.state.cc && S.state.cc.hand || []).filter(function (c) { return c.id === id; })[0];
    if (!card || !card.playable || !(S.state.cc.myTurn)) { Sfx.wrong(); ccToast(ccT('That one does not fit the pile.', 'هالكرت ما بيمشي ع الكومة.')); return; }
    // first tap lifts the card, the second tap plays it
    if (ccSelId !== id) {
      ccSelId = id;
      Array.prototype.forEach.call(document.querySelectorAll('#ccHand .lc'), function (el) {
        el.classList.toggle('sel', el.getAttribute('data-cc') === id);
      });
      return;
    }
    ccSelId = null;
    if (card.c === 'wild') { ccPendingWild = id; renderCc(S.state); return; }
    Sfx.move();
    flyClone(t, $('ccTop'), { ms: 300 });
    t.style.visibility = 'hidden';
    post('/api/card/play', { code: S.code, playerId: S.playerId, cardId: id }).then(function (r) {
      if (!r.ok) { t.style.visibility = ''; ccToast((r.body && r.body.error) || 'Not now.'); return; }
      ccToast('');
      setTimeout(pileHit, 280);
    });
    return;
  }
  if (ev.target && ev.target.id === 'ccPickCancel') { ccPendingWild = null; renderCc(S.state); return; }
  var col = ev.target && ev.target.closest ? ev.target.closest('[data-cccolour]') : null;
  if (col) {
    var colour = col.getAttribute('data-cccolour');
    var id2 = ccPendingWild;
    ccPendingWild = null;
    post('/api/card/play', { code: S.code, playerId: S.playerId, cardId: id2, colour: colour });
    return;
  }
  if (ev.target && ev.target.closest && ev.target.closest('#ccDraw, [data-ccdraw]')) {
    Sfx.draw();
    post('/api/card/draw', { code: S.code, playerId: S.playerId }).then(function (r) {
      if (!r.ok) { ccToast((r.body && r.body.error) || 'Not now.'); return; }
      var b = r.body || {};
      if (b.drew) { Sfx.card(); flyCardBack($('ccDraw') ? $('ccDraw').getBoundingClientRect() : null, $('ccHand')); }
      ccToast(b.drew
        ? (b.playable ? ccT('You drew a card you can play.', 'سحبت كرت بتقدر تلعبو.') : ccT('Nothing playable. Turn passed.', 'ما في كرت بيمشي. الدور راح ع غيرك.'))
        : ccT('Nothing left to draw.', 'ما بقي كروت تسحب.'));
    });
    return;
  }
  if (ev.target && ev.target.id === 'ccCall') {
    post('/api/card/call', { code: S.code, playerId: S.playerId }).then(function (r) {
      if (!r.ok) { ccToast((r.body && r.body.error) || 'Not now.'); return; }
      ccToast('');
      ccCallMoment('Called', 'Last card');
    });
    return;
  }
  if (ev.target && ev.target.id === 'ccAgain') { post('/api/card/next', { code: S.code, playerId: S.playerId }); }
});

// ---- polish: sound, motion, celebration ---------------------------------
var SND = { on: true, ctx: null };
var lastLudoDice = 1, lastSlDice = 1, lastLudoDice2 = [1, 1], lastSlDice2 = [1, 1];
var LUDO_LAST_CAP = 0;
var TOD_VERDICT_KEY = '';
var ludoScored = false, ludoWasOver = false, slWasOver = false, slScored = false, c4WasOver = false, c4Scored = false, ccWasOver = false, ccScored = false, oddWasOver = false, c4PrevBoard = null;
function sndCtx() {
  if (!SND.ctx) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    SND.ctx = new AC();
  }
  if (SND.ctx.state === 'suspended') { try { SND.ctx.resume(); } catch (e) {} }
  return SND.ctx;
}
var SND_UNLOCKED = false;
function sndUnlock() {
  if (SND_UNLOCKED) return;
  var c = sndCtx(); if (!c) return;
  SND_UNLOCKED = true;
  try { var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) {}
}
document.addEventListener('pointerdown', sndUnlock, true);
document.addEventListener('touchstart', sndUnlock, true);
function sndTone(freq, dur, type, vol, when) {
  if (!SND.on) return;
  var c = sndCtx(); if (!c) return;
  var t0 = c.currentTime + (when || 0);
  var o = c.createOscillator(), g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function sndNoise(dur, vol, filterHz) {
  if (!SND.on) return;
  var c = sndCtx(); if (!c) return;
  var buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  var d = buf.getChannelData(0);
  for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  var src = c.createBufferSource(); src.buffer = buf;
  var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = filterHz || 1800;
  var g = c.createGain(); g.gain.value = vol || 0.06;
  src.connect(lp); lp.connect(g); g.connect(c.destination);
  src.start();
}

var REACT_AUDIO = {
  en: { laugh: 'data:audio/mpeg;base64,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2RY6Ne07/TpSy+Qi6/73ulLkzz46qs236yAK7ZwTLCSUFdP9BNqNriyEhhMxA51IEavU4ZVN7Wge//NExCMYKpqeVkmGtDSiYb+WMXc6XTmHiQhOfoUw7svmDT81MMufnfKxyrnnIZcRZCpxcnzaeXn+cOf5oT6F2MWqdPHUlv0QPndNvku0YJTkkgGCgCGBOgvEEBgUHXXc//NExBUTau6uXhhFdXKOGLYSqT9EMwooQLVrJK5m3k8RY8Bm2QzstBwN2ZO+1/zDyJVKeQX/WcuVd7ZfO53f/71bH1Rlgqh5AAZJQaQObhnFjiCrCFHnsuld0Z1vb1xf//NExBoT0MaRlhhM4FEQi/HY8DNvD4lEiiwbKrWOEpIcEjIGU9KiVqyzrlgJuabpMQ60ads1ysHp1m9imtQexG6HKnXHI2Sm5JIB6oITAc0lBo5I3EvZRuyFw6bWE0P0//NExB0R0V6yXjDE1jqmDX/zi7c9jI41JSm2nrMRnKQUQztb9dnuxR88yFZ29SVSjEyyfbX95WpJuP9k25JAKCMXaTRczRgIRBX905ZQ9EtWlpFCH1jtA0YzVS2Ocq6y//NExCgRwVaaPhmGNgpGaUyXnLnS1W1Qo13/W4X6V5X/9KK3AExJPIqia+9xuSStOS2wAHREZNkLCZ7ok4AJAzTuVdCXBIoiCJooEqLRw8ajIcQuX7S6y+JIKDEwZMy6//NExDQSaVqSXkmGPrxjKlsxdUTVivm4u9FkDPYIjznKnWUalMXNBNWNhf1QMRhjLCEh0NtBwHgCgAdhyWky9SWIR1ZoOEul6wVSWg0w6RFjyuRfSZS6RFm39aP+36Vt//NExD0QSLJMFHjScP/KVfSqOTRQbLGl4IEnFaFKxycnmPn3SodzaR5bcQTQS4qNMSZIv02MG/IZZz8rGMlQ3MzPxAuZYRNEmBGdBhjwj/97u8VsNK8awz6P6xNciYCu//NExE4SQVpECGGGPOC8JRo4yCRMKmQ0tDVCyTwicda6lgdJoAoDCJZwVWgyxaxU4wOg0WSUUP4s5nBxtYSjUf/Qz1//03q4TkeLEG7uAXmJijOMQVOuwMr2h7NJYOEt//NExFgPeDJQNmCGADPCMY9bzyjz6bqqu9DGUsUodVakWo0cjmPcO7m+5iodQ/BoOFYlqLsoCO4o0IiQQPC5oyDwQCBBKAZNpFUKZJEzI97hC/smnxwo1SqWXLOO/bNX//NExG0OCEZEDHpGAFSRXWyqipIv21ZJNSIHQZAoE6rqgEaiREMCoaDoLFQEFQkGlA0SIMBUFUkZY8dOxKdUeLHmTwldfI6jzas9+RrdiItvku1ktw15FUxBTUUzLjEw//NExIcP2D40AGGGBDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExJoPoEIYAEiGAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV', comeon: 'data:audio/mpeg;base64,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', noway: 'data:audio/mpeg;base64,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' , poor: 'data:audio/mpeg;base64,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YvuBbMTNuRNrV+9KF7RqbUrGgo2/7FraA5OQb+boHHBB//NExDAWIZq6XMoK7LwTQcmnCtPKwt/o//6K7n1u7GSdmDoMLgcwT////6kFhwu8LKd/piyawGMTVrJCVGYklnBizICCO1AWsdqJwWs/E9hl4LSxmAITlwQBFQsfwKHa//NExCoUAYbRvoIE8jmlhYVrKOyb4NqEa3homa7X+uWb/96AiwAb/////GrBQRBz/4LPgABRL7Flh/1GocyZ461h9w1Un5g51tLV6he2Xg3b7O+2obvxfCDKFppx+ujb//NExC0RurLCPMPKcWnfX9unz69tGc52Qhv/////////o92Yozg1gADpOACcyghHPtclN2EJKnYEHTwEvprPy9FNAqZwemnmwAZqp6oprQN2iHW4oW9JwYvXAgwSIB////NExDkSWLK2GsPScAwwdQfFgE1f////7HC5eHFKqSmzSewaElHo/Rm8ncTf6IHEtZRRYKJNaukLqCTIZgiHSOSCnhhYXHMj/vRBko/SNk1f//+oAwdD4VHjZr////6k//NExEIRwWLuXnoE0gju/8ZqhCmrIEgBDUH0wGlNK/FXu4urS4RiSrMCKlvczV8IfmdimvKfx/jLhBwuYk5TBgHQhCGRIETWNQ9//L09l3////wRUd/8wqmGKiADiPoh//NExE4SEP7WXnoezjsEwM6JqtAOoI0msdhSNScMGfmZ+tTVNq6OpqkujuetFHcPldQyHox2W8hERhOTUdjYImk0TTlPtYIuZkM2MdgZDgc////6mFogBLqpyEGEoP4R//NExFgTcZrO/GvFRDC2EiSSI4kBmN3QQCP9SdrKBOLu3CnW1hXxtb7G/LxnJQFAVJKTDZYkKhAixANGgaBuGwMCwKhcJ/////RRTVRHuN3ZtwgDUD3eAphmRsiL0bDy//NExF0SKObHFHsGVBjI/RGg7+LuuhPKkl7hdlEebj0kEmFvLqJhkgrsajdOXtp07aj8S////+6CqiKaOUnCocDbLEXfd7ty1CAzhtDbe4uEk3kgoDQXliFOFN4sTfHp//NExGcSgYrPHnpKiEXIWvrN8nviLI35mqg0w2br27d/23Z6mww0Dfw9HIax7w24N//63U2d7nKVIFWrzdyakDggP4Y5THxsL+LSQ+UvjhlQ+pT79AWBjJsuyz06oNZU//NExHASEZLSVntEkk/OZsqE+VLFOcMHOROtELbr/fvnGUoEP8X/cqr///TWZUlussotGDuFaoRP/q+cqlE0Rf+sW46+iAhQDEFFf2TpJ0nNnR6F/mbIBizq3/rZDfVa//NExHoRuYLHHnpEyOacOwfO/5hjGhu0kpRNCE//7v7uVVUAKWqLu4qGIsf4XYWUfUqAG/o7h9OGsk9tHdCCwUnf9Zzk4ZjTCGfmJ/ojnFqBP/12oz7aIqoYpzoOYf/U//NExIYSGYLKVsDEspqeWmplZn/+3+/+5XFou93szSvWTiWUfk19E+F/9JIu8/6dPDWLicKAEoDACFh24glRiL9SdbAxAG3uSEB6YusuWCThC7wuHL9lGjvf/9tNFSY6//NExJASIYbHFnmErDjltKpCZXj//NNSB4f3oWN0a7IYA5GjcA7jHp642/8CAEaojmAGVxFsjSsf/VVVBAZxUQHwYmXV4UFgygXd5lXs9xhzP//s861N2mpSlnqZl3jj//NExJoSiQLfHgvEFNQANUXsF8RwHJFGYl6YTwblItyfIRrCmVcTkCFgBcCuWzv8VP/+ROoBiwaCp8RggKGks/aBDAiBE7DEYh3/qRVAMpu3dmAakBAsOyYhWI2ekFAU//NExKIR0Pry/npEhmjwT1eQ70joR1I/KfqmVCdj/6jA4KFAYRDhEMsUZTM7//rOpjknVGd65/Tr//+y//////T7edUG6tqdQUSYmHZQW5QsP8/kxDLx8F2cR6lbETIt//NExK0RmPcHHoPGUgyHSOcAhlOohVXsPrlVZuwARf850UYW7etWb//7UkuOD5D//zJ9v//+tJ8oBGtSXHqI2+Yh0RblRY3nAYDfhpIHMTT/txvi0Z8RTC3qulsKYt6r//NExLkTcurTHgvKFdZgp1SR9ZqqdBvlChR8SAM7yu33b3+/u3MJkECFMOFwSPH3f/wCAv/xzP9kwOdn6oAIPbvbeCOUCBamw/AV+dEBERm6Q0isqzB9E6WqgIcCLVx2//NExL4SKYr7HnoEroOdK8xHg2sOSc1lQnQD2bZ0YUt6kn6iJ+pf/xF8rhMfMcoJ9P///9DH/f//4j6/P9eZxTIzBR20FjpzKGioqXls0jgoqxYCKzYSQFoBGdSx/Dds//NExMgUUZb2flPKWrTDuz5WcHerqWgRXxetdgphGxKuB/nG4/4xlCs/TGh5S5+6ajfQpvl/9TZ0EARpw4Z3yMVuxn///6t1N/9H6F//+r8gXIIhF9Vwdr7d7FT61ZY+//NExMkXMxrXHmlFiWB4BMAYyngbLoPSL1uq/JGdWtwE4Xgyr4Ugm53IVfcBgRKh8M/zqpVwMOAiShGq9ihRIh2Y/1KtUszf/1WymClP//2M/0oaICP+hMeJBeUVYmN6//NExL8YSusLHmvE8rqnAiuYjDW67DEE/Eoq0gI+DSfIO3iPvThODYk+kMCwL3lhglOj5ijdUJ5i7IRyHClkcqHRWM5v2v7dv02KspmcVMo//3Sf/4sr/UxYovk1IKPr//NExLAWUYrrHnjFKIQBC/6NoB8cW28YAQRLVO6uonroxm5+ZNubUHCFVbVPXyJqgJwIOr/d1RO7v/9bMjKFEjHB4/d///98UFjk3rgYaokdDq0EklAXmphkSLyiMDlm//NExKkUoY7bHnsEdCWud4sQ8VYuzenxlsfFA4nQKzOa7uTmECrXIze//5EZuwxdDXQvb6iDhgJmFBD//9X6CrRcQfKOiUKFmj5iAZqXU1SqlfBT5i4uDhWy9xIYHAAm//NExKkSuZbKWHjEfGi4FPuybaIMtcj9zQIsqPmG1v+lChpznv//mb/93KFg0LBq46epQGAGJ0v///+72+2fUZXVQAGttkZ2sET4lTNcZCgOXiuTTIVBmSr4QquT2/CQ//NExLER8PbrHlvGLPKI4QEsKkZhfRsq/7ZzUIP/5vNov/mGqI4jHO5GaUZR////kresYWA6hVCIq+S2SQIYKi0EDVpgIbEgIe7cIabMWysS38NxfosJ+K+bTRm+AmeU//NExLwSiZbfGHpOWCVDe+j5uoksoEhrPJS0koNTy/kihKdU0Hn////zyooVkp5gRnl1YB3Q1h68GE+P3UbtY+PEVou2eq35HE/lCSHlA1AzmDT3zCzy2NzddOVKldS///NExMQSOYrfGnsOpN9Obm//hSTtq8GzV///+x455C9LGjFhuJHN8qqAF4zWI1wRQfurTrMwj5ZUOOLDl0f/lgjr1gdhIenrG3sQWpc8UdizrezMvXZbAxAr+6v8wEje//NExM4TWP7mXEvOOiIi3//6dDRV5KQH3MkUb4AWQNojTuhwDnbtKkTR1IeaAGgcy+KRAgyIhHFRSSnGKqS2RyVnM52ZnYszozWXouzCjl/eyuszzf/Kw6ixnZDsMA7n//NExNMSGarOfsMETH//h1wuudBUteoCBBMmpgXtBC3+mC5OH/jNCNwdPr+MOKiQikV7p0m0pI6yp87GIkEBKbmFCElakVVOMZpOz+tJKCQCUy/dPN//5EBsJlPedK9f//NExN0RgPbGfMMEUP/304zSLjwKxdofo2cOVYYGTN9pXO3Rr8/mkHh8jnPKqAqAOWWEQBydj/lGPJEFF21FpqMKTZSxXMqHnVGdzOrpUyDjV1Xqd///VxAVyqiPIVmf//NExOoVQaLCfsJEcKez///6f//9XSxRZ3KodzQsKb/xioU2nd/rpe3h/n5M0EBWm4JyikOGcQUaLQ6/kSdmsckkQyWSJYzeFxmGqchM3lnRCgIa6IZaaLv/twRyHYZT//NExOgUCYatHsDE1KgXIjqf/2fb8VQsWML/+ozVkJcu1cMpKHP39VpJyHB9nW7aHYWhOZ6jTxIK38PmXRUxb8dK/WgWgzR9Zoci7HjJySTlH9HCi3obfCjiEJKzPbVP//NExOoWGrbWXsJEWv92YpcZGuImCClqKf+70s7KwAoDMYBv6+QVjCeRXhvdNwqOttloPB9PNW1lFAG6PdzM+0UZajc64goaE68/xKaBl3vnqYU3QMHF8ogAEFqDEOgP//NExOQTiZLmXnmEzhIyR5NABBaNFErWYrM3f8U//opb/+ElBAEofu/tmyQHQLyIdiDpP7wvcoCnI52sn4UECErGe2jtiMC8n0Gwlt1FJ+zuKj0u9xp5zjd+3vtfEoOO//NExOgW0Y7BvsME6pXKgm8tOOWn9v/+zQpAAwt62J3XP/L9XSUxPvLLt/Sd7zLNfiHcqQkGBCZxWByECS/jgPiNne3iIHAqcM7+lCkrm8CJDNK/vrO3/rE0Oqp3f5j9//NExN8T4ObifmPEPqY/s41dtlcxaoMRzNY8iGzlFrO6gx10dmADZ4BFxAiPKpF3G5NhISyJhlUEEYFzWRwEwfCNIEvfObdtcF8xCi/STsTWRxZ7hOLxhLI4RFOeRFwZ//NExOISGQLi/m4Obrk3NAiNEdv9R4bK8wxEZePPfLKSNFq/Vlgh///7GWdnazW6VDqMq1Obf2+pUTMmBYVbse+IlOP34wEwYdxwpfj+hQoa5PaJULL8Lvy5itzWwQl///NExOwcCdK6XMvU7uf/51TXLMo7Mzlzs4ZMQL8t//7ubX1f03bdY5L7JYkxPrzj0CrKem5w3WEH8PWf1hTp09Nrfduv3Z24pE3p1dx/WyTBhEHgqr5sWMnxr/yQQ/////NExM4TOTrGXgvONtDUtWaZH63UUuQKgspX6WJW/WbEEeNIKgRAkjSffJA1C2IGRXiNLLN3NtyLjFoIa260MYQU3J/IS5isyAJmUh2p69iMzzGd3b5ej5gp3GLC4YrV//NExNQRedLeXgpGLs/+WFZFJFVRMkmApkrTy1UyRJtSWSWJMfYVItgEg+F5Feaa80aMtBpCvuEBh0DRWlDnh5xl+y2g846v3sorAYhBA+tVvc6KyMDahvfySvYGMHcM//NExOER2R7OXlmEfn6G+z89a+9QdtaHSXI7SQoJVSm2Qpfb6mBcjpohBEnlFql2ySenSXOliswT8XgKoslWdQ4kaGWRzOezsxpmx/zPy1Ug1h8mecv6lF/pYUggFdPZ//NExOwVSeKiXkmEXG+ve+pB4RDpWRyWKNDqngrWhGpx/YeM1hDbdLheXoyq7lIIXUaA6qZUMmToIjA4EMRNcB4HCQ6Vl09P+hiiAih4qw6wFAVvn1UVNmlf6//8sHSN//NExOkVEdKuXkBFZoW9/65lEACHC0n8PkWUWhWsDc8E4kiWZmrx0EQBSqsEJclcdSicH0IEVj0f/ZgckpDigmVAL1llbgMVQL0FG4OzZ4DGsGnrdU99urWlDnlkoYy3//NExOcT+dKBvgmGGElKXXa7GxkQzEmgc4njkViVJcEalGUHoklueKgtE/LikDD3mWDUzvNR71xuSIpbFL6zF0CET4dQzZax54WHrWhJIWRo46t6PeF7Cai7rXoWEDIZ//NExOoR8SJUNGDFBCMFCuWDjOCQSoTtYzLCSEw85H2jEuhgihmo61yg5LWIEbjyg8KNKZxMjbvpgjSZtkaNO084kvn6nau3z/qKSHPddA54ppyWt3l5dC0bzZxKoaoX//NExPUVeL40AHsGWCEhApTNclm5Oxi6qhDC3qCCgpQ+XOw3EkQEP0x9BgGQGOAwL2qOBKhBu5z6Jk33/78bldNyf/953uvo9gdM6n3b0I7v/evY+qg6L7TJ//P/y2vb//NExPIR6F48NnoMIGx+FydiO7lbaodC4BCU5AIFBv8J4XVbqCZeO9ZWL5kYYQOyEl2aLDvkPGZppzTmdOOUh+590X6mwdYbr0M179Dretk8gcTM3/uw/ToFwmbs4oTv//NExP0YkwIkAHpGND5mn10KB3Hn7vj1/WIaQOYMwXjBkwP1zCUb0oogyl1kcnmRUydLUsJCfpPHh/lodU7nM9WeZtDkS9tMfpJkNy3s8E8ZxyQt5WmmpjXSxk3fWh1l//NExO0T8IIsAsMGBZCV9gJWtUozle5x4U9+NdVQJgmAck8KJo4uUBsXA5kISJCLjFD0tRKqtrem48giV7hIVyLS5JKMUQRpKJi1yK60HFNUAAdMVEIcS0KBEPrEsiDw//NExPAVsZ4oAMGGFWLmyrmpXY3hERyZ+vBKlyxLDQ26CxhkaUzeJBc3kVlUi97ZqUzv2V+lkR5ZQrKTdyzSZiTOnD6Z5zzz/hk57FCpGdnvw2N/3tLINmcWNfvMYpcM//NExOwVSXYoAHmGIQmOlM9XGaopkyFUsGb77vDTK0YIgcRQwchh0CoqbcaWZY4bQ4DvmljUP3NETSzjNVG9L1qIzKogNaT7QgyhhZ5fbCa5GKqmmEBcZWQM4iodiXVR//NExOkSABo0DntEAJobhEXWOriA8Ky6hpQ+9RcgVxrXr41BLEbmI7E7qKtsCLjleSCeEwkxTBCZyRWOM7h6hv0Gp6nHIm6UZ0wForxsnS2tlQQQETXPdwt1tLSZaQs7//NExPQWep4oAMIGLQyIxARzENTEStK5dlNV81BAzKg6dF1ANQIBYJISQKROOFc6IEoatVF5k2JFheQQB56iL2zkwsYPl8XULHHsopYVmNzIu9lJs4DtJxxt6Rd0kKkF//NExO0QoBJEVHhEAAwnW/2aiDDjEPQlEoA5ieiRdEyjQUsv2UTlBJqJZmrRVMS2pRy6q66z1ntZVOOUal6+Tc6Tlr6kzazy/Daykaryz72KW3kq0tYFBf7bKoUl1/G6//NExP0bmwocAMJGPXW31ceKqubxCdEHG5b+EgmMyy1GYl4/UrWI1rV+mzW9avWmoSYRGsjQjTCRP/7CRr/IvQjL//kwmTReVP+w1lI/sMvlsMmpMtL//5k1RgsxXKYo//NExOERcGowBHpGAjioklKSiJSiUqrVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExO4VqhIkAnpGDVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExOoTionsAGBG/VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV', cheat: 'data:audio/mpeg;base64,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LsfsrCAYMeLnSzxAsJCQstFF3wrG//NExKMQAIJQFGGEbIEjqL0ozd1RRDXyIsH3hRI5CxgssNKdVQjJhdDmDBjhcapH3ehRQWeGl9X9n9cxhooIbFykh1c0UElen1WNRJdGyVvZyXImFujJEmmd+gnzL1f7//NExLYR6JJAAHmSjH93psCULhJhsnWMK78NHbmqeRS+l9HtrTdpXo0YaeR1XaUAq1k5JG6AAPTG8ZOrus31lfdaj6X8o0oAFTqeo29HFml5IWb+und7dWjfd/VpALgq//NExMESOLZICHsMCIUsmTa/UjylkhsEk8u7AQc0WMkRS0KEa3VICB1Tdp5mSHm+VNLIj2dJjIiXIivkV4hatSM2Y75MO41M00KE6zK/SqIAt7qRcNSPYlc005qQM2z4//NExMsRsR5ECHmGPI3slKmWSPmj8zMZpA6DuD8Rz6FU1sBdGIoYNm1rFgj8ZKOA5SSe1opE479upak+Y+3+d7rRH8q93IT9dfQOf5g0f9JS86Ig920kWVGvjpTIOvtg//NExNcLgBJhnjBGACHMso/2harvJIoRWFv2ACz855YMxBCQ8Zx09Yurs6ZE515dqfHVy/c88st6uZQu+fDyOyfrbDzpz/+RuF3kn33etUj7mVaDzUr3jUvYvGTCa88X//NExPwYgxYsAHmGZbZOZylXdYRngz7aAJgAsHcThaLZrMVTGt2W7Kos9lS7ZSqb19PvZlflvlIdTNPOX8vwZSlKRn8f+nl8ptkWRZ/8fyqdQ+/3y1puxlDJ+Tza6sbx//NExO0UGI40AHmGJcmIzp8p9uWKGHWhamFVAlGGB6iq4M1/V/qJpv0Y8iVfHf5fluPkdmd451vnBQRBNie5xTPtFZ2fHJiGYSAuZcM5xj9/AcGTfTQxhuhqU82/Gb/G//NExO8VAnIwAMsGBbWfrPywtkO9d2x9Z+PXX+qY+9a9MbmeyZg5/+P/vd/f/7v931jqxRrSpfMUGSAzuEXN/jX/tjWKf+lIn+vndPmmv4T1hxe01sXpWNUxA5g78mbr//NExO4VWt4wAVEYAdOZl+rS9b03mYsWCFpvoCAg5CgJ2gYCkHDGUFTBGZTY32NPKTfrk39v588y7nfKc585PzqUEKQg1fuyG4d3rdKXZtG4TWXvdz3k9f37MgMiGFEb//NExOskQypEK4x4AE4OpG/k7dU9M5sNCe315l2kqhkFEY5IxGezLpZNGdaZGeeWgVvvPnmaHzONNtjbzOefZxS28lp7dT1I08qnzPsz950sF8h7EsXW7G2y9vSsrVUY//NExK0VOe44AcwYAQYAY8aKJhwxOH5qTGrfGbUEpMwZohi4a5YOzsqdUeLP5XyN14a89lvr4iLeS1WSz8Fc9DtOYUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKsVioYwAGGGPVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKcNsKogDjBGFFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV', bravo: 'data:audio/mpeg;base64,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'},
  ar: { laugh: 'data:audio/mpeg;base64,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', comeon: 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYyLjEyLjEwMwAAAAAAAAAAAAAA//OEwAAAAAAAAAAAAEluZm8AAAAPAAAAQgAAGYAACw8PEhYWGh4eISUlKS0tMDQ0ODw8QENDR0tLT1JSVlpaXmFhZWlpbXBwdHh4fICAg4eHi4uPkpKWmpqeoaGlqamtsLC0uLi8wMDDx8fLz8/S1tba3t7h5eXp7e3w9PT4/Pz/AAAAAExhdmM2Mi4yOAAAAAAAAAAAAAAAACQDwAAAAAAAABmAvfgrkQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NExAAOOHXENUMwAAwIEAG8CJu8AwMW/lEfQQVAxYQBhYWOCcuf5xb/qB8osHy5/hj+oH/8P/lBoIVBgSBjgh+J3/wfPiCiihSiyimBzrXzFpQ8BUwwGsOAmmsHvqSE//NExBoYKb5xk5hoAJ2q6e4pjjC6DBBUwdr8X0aZu1vpGikS+cME0D/60E0EVFweYnJNq/zeirqXW6f/oX6Z4SGXAVn+TIizxEFIx7v9VzvYKvitA1MHh7v9rQKsihee//NExAwVmdqN38wYAKaT2jLbqNyZrVi3V++fUUIUVBhRDKyjv1Zbl3pZxqDlU5mblOJfbOmSnfWlmmTv/+uZ//1w4JQ5SdK1RinqUxDtIEAJYmRez69VCgk/72DwiRXB//NExAgTsIpo8npGDOC+nwsKC5CVG0KkTSiQgp1uSMHgirYJWjACTYAI8IBoFY7LKcMY6wKCpY36qmhAXLCUGjqTyJsOobp8VqyIiCD6fUWbSp5qdmGl/+21skG4kKo1//NExAwVOQbGXjASYjebZJZR0/8xORQkRicgDBEdAGPmAo4u2msghFNG+cmIwTFDttfbb67bWkMIoB8QOGAN5wp7Fff+uUdB+CC1SHpdUnovWbP1hZ26jk1AoSJkjEPt//NExAoTYw6YAEhHHVeslVY6WiN12kxY3nMb/uZGV8gDB5fjkkNDIY4F///3g+Syg6zckxoSIen8zLA+ITxSfA4hHBebnvd/QpTFiA7wRdj1Nn/HlBtRZkIYyEJXQIRl//NExA8VavqoyhiHbRM8GwMofDERsWFar0zpiKtYQzvIhOT7PpNBJO5GUun/dE0bbWl171EO+/zOpYjtVb5Ee7uRAoHktQZz2jcf9Nu0jYQak6PS/t+2u9u2sgFVweAA//NExAwSIUMGXmGGFgoaW9dgaWdziKJmbIVuVrG5qTplVZRDfHY2RLIpN6dO0yLdWAQeQcFAVueyPKrQKjGTdVCu57/xRX/+UsqoV4Xb/OS+woMHa4SOhvUkbQKAkBT4//NExBYSWUra/tvEKF+Sc70exsT1+d7msHPPBsGMrzTf+mpGchLpKp2Hr7/V0i2fXLGknTzkLV53/0Yr/9Y//TW1G1ygLpJ6QtWeW2GWWjL7LuU0NtbsVJRFL/7x/DHG//NExB8ScUrOUNANBG43ct3eWcMN9+fZRTv78dBlaqChlrqMKwmkaThj///////3CMkgBvGAH6EAGRCeCAEoEb0LuNRhO4C6UqoRrk8HhJcU2UU+S+UJR37rve/+mWwc//NExCgSKVrOfHmEcFGt95WMYqGLMa5jK4MgoxjQ4ut/D6Cjv////Esraq3XUk5PmaIayTeAD8JDSjiB0vhmt2jfHkUld51cwtyE+d6vYQdpP+S9dOv/b/vaLXysxgjb//NExDIR0isKfjCM3k7vc7jLoIxMkgYkeDIT5P8SWFv3+moAxWv9Dh/sCWpeglFeNU4BSHDmCGc+8jsfdtGHPPBEUQceiUac92xAnpAQri/9/iJUEOZLhUm8xrSjrdw1//NExD0SeQrSSsGGeCRXlv9Wn//FFt58AdMAFXhnhlaUHzKqfDfbeEwBjByB3nOOM7gQ2W/6C8GRcupReiYW+5dEsQz8tjgkF4gE4SYCgdlD7FHSihsL6NlOZPTFg4MI//NExEYRwVbzGHsGlOgAAzgP29dFnKM5j+wQ5TOlg3YMaRp0ReytE56yFQbp782YeLmBPpEGLVvK1RuJtNynQdEWiMIoX9bYZJurwmyFSaZjqmUAAbgAJsMTdYPtCEi5//NExFIQ2UrSIMIMyXtXGbIFSqYgbZKf3hvZ/v6bVL78BKxcujWrjozJQfK8RcYDOLvPLXWj5DG//2//oirIQ/dlw4k/tSkADgzBYTIdIrBXZMUGDhsvmy8Fn5K0bhS8//NExGERmf7NXmFHNdtU4oPrx2+jW0wMaxb/03mdBKlHpR5at67V29f//+0FYcFFr///xRHe1Av8sklGoldnNsLhOjXWFBsnbIxZEVNc5ASwEtczqmpMKNqSrGNS2/Lm//NExG0RqerRlmLEkKtUv+pRLGf/vV4dXHAQMk0/1HHHUmGf//5CdMAiPF1pe6RpHwAJGXbXE8Y+BbIyZNzZMEvDb+Zh1xlNP32C3sITiqhaybDA2XUq2KXKxt1t+jOc//NExHkSeWr2XmDEmlM1TerT9ANggCUoZGN5Njux3chXlOZGUGco///+4QKcT/oVACljl1bT6D8xnUAStCiMddr63GGNuRzw1x+qKme+fKK9AHZdHY8dw2quORNd5P9Z//NExIIUUeLCXHoEqv/9MlwNzs70bZDJLVqszg1OB1JTd+v2/qi7UjF5FSoAK6ybaxOAAfJ23wU+4RXvUw7ej9niuWsreGbokcERrB0VqYGRHro17kpo3XeCcUb/5zdX//NExIMTicLGXHmE5kDqzF//rrmyICSKbDkAJ+p29oKAAcpgoBb1kFkmltgJSEBiHnFNj9o1K3aPeaUIWz1U2e4/DSNTbaudptv5qC//vV5mgxEBiFa/dvXt5SmRxMmL//NExIcQOebSXnlE46SYKP6///Utn6Vmya0AK1k2xoNowZwCSSnDfroEoBpk+QSGEGGI9QpY040bXDokve4d/nfdROo/fc27lEWatEbzuFIcM5P+SfSwHdv6EPSW3dCI//NExJkUsdqqXsPKVEAgSQUMryXeUCJQMf/9a/+6pb0lAyoAGVByRgGAPxh5qETUNxbkyJsTJlBDa8ThjzQtTnmwYoJos6/bly7dTCUP2yxYphw6/m4OpUXO6+EP8rLT//NExJkW2eq+XniTNvP4Dw3gOOu+su2iXnf0cbbsf1AEPVxLP/o/lKbOdcindGGW3//96FVQQwCEOw5QmI+aSZnaftaUoEH4t3ndPxbkjt/ciyvgCNmOAJohqVcwaLZu//NExJAbsfLCXNMFL1WUQ/6fVV940/aXc7XKAD0qIAaQpFu4GOwpXOgpFy0mLqN/D6iwCDxgqiMa65j323///9DOUcQAgsOJf/////XV6lSUkLdwnHeAlXAZz5thc+hF//NExHQYSdrqXtmLJq6LeL128XlNc0oETUGeUbtbORyCatNtup/6yFGCbspjnKc5iFQjp///tQnsYeADopZ/////qWtGBAKNFSx4fBGMSs3o7lHGu10965cewWb3nl+H//NExGUSQeLtvmJErqoSFvNVsVQ7Jrl2ttOxAkYSOitLvaqTCrHZC/+1NEmu16VDRwGCxmCoZ//9diVBU7/9CQQTIyVLKBaoSOgip/vDKb0OTalCWJHjTs5qMklSZLHf//NExG8TwfrZvnlG/j08I5ryck1S1fmM67EAisZ/3lysYSCQFd+IhKWhoOqDoTOrGPW7//4KiKDKSREBAxGbRy+AwA0TLN8NATANdU91Rvm2XtVe+8qXvGXziMYDFWUt//NExHMTgUq1HnmEelWkzMDZ0Mn/5qklSMQztlr5mPlRRyxjQbx///+3Hfzz6xDWZKoAADsND8/20SD9jgdgBjD7tGZ7BS5YRSuAqGAlUFa4YKFy0OPuPhYXB5BuE0eg//NExHgSSdKyWU9AAlrIxfTNwQJqNxSHieSoMgyx7GJgSMvIomqVRoaLTWgB7k0omSky4PIxUt0DReRRYDHJpKUJsiPUpN6vrSSrdGptbX//3ZH12V////84ZnzVKGhV//NExIEhusbKX5hoATnf61/VK1ggfgeJMYhGmcLCTgnRfhS4DEa10iHAeg+j6vC3h/FbTAbCeJiza81cw1vS3IvVVlWOH87n81uN7LkXtine7tG2GxxAPQ7ER8ebKv+///NExE0Z4ebRl89YAvffH3Vd1V72Sxd6mcB0cXYv//sVOq/3HylpNU4UCTIyTLJhixKMJkOkOrSROnSuHjlqUaX3ZYSLjaJbScX8t2jtHFHZra3RXl+W4pUX4SoaBv/g//NExDgR2Q7uXmsEduIJCaHKLv//zyG2foKbw2qRAAAO0lSiga2XUdFV0Pzmrv0xULBUFpb36b0ePJSyJNcz1YrKt3f5H63b6ocpG7fuk06jzr/9Tbs6lFq4MW5A7OLk//NExEMTAeLWXnsEOP///sDBBrG6aq00CTNE24IBlMRGFIoxQUnXOLpKY8w6MbRG3fpm+GbqqruUELabn/kYZkQkMzc3pmSYwSST7nS6f//0tINMMRa1f///LHwEMrvQ//NExEoR8dbuXjCHRggORJnCAYTOPFVkxTbW72nIwcGW6GmBFCg7sDlmujpT7d2tqwOBCA4gGZbtZSLKUUACwQMMGw81zvyL7Xz0yKlf//4dGjbqu1ZTUm0QQDWF8uTu//NExFUSIWLSXgsEEFICq4S+V+VBbbBf2jf1DMoIkXD63ollmPhhPXR3L78mn8JHEMEu4Kuazi+R4cMvf//NAT0f//xY3GeZJ9tYY1IyVKKBzVILIxgsG1mQBLRF6lU///NExF8R+VbuVnpGdsgLKy5Oj/E7uma2VmSkPfYrVGRUyafT8jlPRnXtvcExg5Uv/8Vlygv///+VhoWvS4W6lY20VGQKAQawTAhuqBuRX4E3mCDSAbZw4vy7HLCrk95Y//NExGoSUVb+XsMEPl8oJa+fVaJttTs0IDCBDORFZ07MVwZ2Yigk//gIFSYCemfA62f////g+lE0QLgOAQTKYF/LwdvyDkeCoR1wLALP6HZp0MdjkR+kr5ydvl3Cd5N6//NExHMSaWbmNnsEVsfdXZ93Y4Q4L/pmkQyhh0t/9OFJ4ULHRvu////9VYNDIAKIAnzAtQ/CL8AQq8aEfNgOu1CKLeZZvh/rsVpTDhb4zw3eraftpqZVAxDWm7W6HYYB//NExHwRmVrqNmGEsnBhQqT/9M4GQRmlyUmMPv///0KxtIgyIgy14VsZo/K6GcWLloIq0kQAtKDH0L87eCZ6bbIAm9kfE4fTt20uB3D//pgtTPE/os0Xg3LKOrhlLhA9//NExIgR6V7e3mPEjL///6/STvuQLQOYUaykBAYmDVt0+gZ0ieHhh1ZyJWVVwW+Ka+wh4KizmGQM1Re+unbCLZ6Ppm1anE4Zv9f/1y0Kd77/Ratg3cILyrP///wfrbRl//NExJMRcWryXnrEPngOZwYqSIRueguUShRusUKzXF7qqfddCinC31gQe5CHxtc7VH000b58FTrkry1F/96pecX3qsWaBq0r//02rWOGirQKeuVNgE4WNYKslV8kxvo+//NExKASgj7hlnrErm+T4UOKCi28UX4jG8Ki7oDxlmBnyjeVNB6prppzYgsM2bTV8uJw4mEOo8nrkINl+5FCniU////seOKMFTZo6yryRK65ntbEtiy/SsFFkMCtXk7W//NExKkR8QrqNnsExv+Vmh5V0RZ/cGyP6y/+4qK2MVtxXKsG8TctKmZHTRsnlXhbQnUReo6pqAegk0IkmO1/2/07auhSaa0MSyDjEV1EG//////XXmZlIqiiZKD6d4Yw//NExLQTUWbVdnrErqKQPdQZbeotHPUoY9ZtgbJHyLkzocgf0SjCfflRFbDk/LOP8hNivKtls7TvmbEomDGZo+22OuqFqhK8cav7/9NGxhdvvvubnY////8DMC5G0ZWR//NExLkYowbuNsHLD7ZUZA3CxzUGgkXJsYDF7zVWr7pAxtBiQhg5hOUfwKewfo5FKFXQzI9RSgm8RenNm0F6B19t9dOlhjKwPVf3IU+roZqkoehnqT9s8pGmagu7dP////NExKkVGjba1sPOVP//+2q17YudhHdTkVrSV3lF7NWxveaMFm2ipYOva9mhdzbCZHXjsY7C9NDGfsLVofEXcdayfmZ+g3215sN201769qitP02761Vqvk7ba0Z6NrQA//NExKcW8x7eNsMKqn7///TadFWseCzSRlq8SqCAwh/Ag42gjSzQNud4vkRWQ0HcrHXwEbXBgxoBAFLAYAFcIKhCusdP/1ZTiYHcv9gIjCVv/7Ge4uBUMExf///qse6c//NExJ4VOjcK/sNEzkWyRmm2ipc4PQXcdW1IIzF54Xfm+syiFoAmVkE8ixyOSWdSMaTR6p30nRD1cGDGI7r/+6EnCmA6W9Xd3iddAo5NiZE1///5IxRSvkAdJKSsDDMX//NExJwSaPryLnjFBkwNO4IMlw89IFXMNn5XyBSKzjPFIpc9U2sNb//yGT0BSz7c7D6zGTPGFDWJ/xfQkKlWPTFTFJgRTn//+BRdz0VxtkkORRyV4awVgiQ+TJmP2aZI//NExKUSOVr+PnoEjoBQTwldozlXZqqqpKpKX8FM3s06vcvY8MpKDQ9Q4Sgq4SgqCrv9eAQVO2/8s////lie0sGlCl0rc2221oHpYmasgRb6IsPgeLQTLVGMNjBtGq8V//NExK8SKVrtnlJGFsBLUiQ0L9vOak9diKVzW5z+qaPOHhCThM78gSBoPFjr9vlfd/lXd6jzCWoE5I7AALMkNPFNIvEhGUIOuhioybSQvcpMaJmmv4xsitmyFr/F3dsx//NExLkR4QLiXnmGTliI60M5c4RHMYp2NKiPtpqQ44yiW+3ebDoavPC3n6UwEP4XVTMG4sSe9YzvVjganpKJW00AVFMG+RGsrqAtlVm+yX/t3+1FilEa1OknC6nWN7/7//NExMQSQW7OXkjO0paoxfcikf/u/+zQhXUa6YK3lIrMKCi6p+usbFdhoKO6G2qdvvGPmb1A8I6FqU8MGaWF1im57CEig6u8WHOqMMeTuZfcxBJLlrcOMn58Y8eHVro3//NExM4RsWZoXsJKPDEXtZ3VqqIMEzBYM9wt3mewubyGCiEyWXDvtI9E89l4iFNsA5sFlDHNXfJ6+pfJ1756sTe7z85/3q8+TVt/Nn39fHLv/S3N52CrhWPuKGYvt6BD//NExNoP4SJEDNJEUDiNaqfvmNUSHdxjMYQcxmmeBqSqrzIRmB6FqKZZS/xy3K69hdlQhh38zqsSXz4h1I/9fuRx7rm665p5nwjJ17an7CtvzOz9izYaeK9a3GNe6jZt//NExO0TCI40ANsMKFO93Pe50VVAGAKg08L1CJ2rARAJjhSnFRV0RkNLs+ecvTN93KMVLL27GYoTuZw/TciuU26vnf12hn+Wfr0wfL9J96yj/jma9SLe9fhnXb5JHHkC//NExPMUyGowAN6MBaLtI6+xvt8iPvcqIIQJQpkF5hwpuUgoZ2gpSFYclJKVawBZkAsR8mLltX2q/3sqHU1ddr9iM76uEd3zY370F8V/gf+W//bh3STMqz395h/lU5MS//NExPIUkMowAtJGJVDbu77Dy17XdJUIWqZwhriaIeE5t3r2DxJNq2c/5h3BfvMd8kv6fZrVTnG2J89ya6nL7vb9aWle69DN7ct3199t8FNjdow3zm5hPUfO65/9b/Vh//NExPIVubYwDMJGJWZnepUC3CXYKNKyIlGWTBBKcEClVBgNuFEB6xaMyLnW/R9ZQblvDh2czMyzIlt87IeyyStVu+bnDzz02gIukUNu3c3lQj3cwrRzJZem2qNsT42y//NExO4UWDYwKsJMIV61WP65eWS1p/pI+F7gKizB4kM0iIhGRIUAZGwYlNEkN9grG1SaXzUxUaZ+e7nzUa/X29wbKbrL5a1H/zdnRWH4/dbBtWH7+dvDMIfX/z3qPbcw//NExO8TQDI8VHsEBV9mLfrIYVsrp6kKqrTmAoB44AtCk5PDo0+ZE5I3WOMmCKUxZaDViHGFNInza4mNLGIkR1KoodrUtU6qYkXMllqTW1lx1iUrrQPJPWhbANZNPh5K//NExPUXWwIoAMmGKUUJMBmDCHqMpmV0dPIczMTMpTRUKtCtIlJGo+XIkZNROJVOM85/RqOORmcJEZ/GZmgEKybjRjVYGCgXLXTQp4KbzFh4zEVkFOYCvyOGxQVtFi4q//NExOoTeDYsAMpMBQuLD/l8bfjxoKc7Hh0vxf//G0xBTaASrAFBgUMDBCwQmDlTf///xYWFhcVFRUV/xasVFRQWFhYWFWf//+LCwsKhUVFRQTCwsDgqKioqTEFNRTMu//NExO8SKCpEVkmABDEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExPkZOT4IAHmGtaqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//NExOQN+CUYtDCMAKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq', noway: 'data:audio/mpeg;base64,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' , poor: 'data:audio/mpeg;base64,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', cheat: 'data:audio/mpeg;base64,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6IBvav1+pDI52MuZlO4ZdSNaBuky//NExJ4gWyosC5hYANIvFY+DyqRtRa7mS111KbZ0E3MF2qXugzOkYnDhmyTVIV3Wv2TSRQOF8uHOy7Utteo3PHS4PceQWkLcAPQGkDoHau60K2PpJft1rEvGEJU+fKR4//NExG8fuqo4CZhoAPl5E4cNjGKGwnfbOzzVAdYCDkGAxgb4JMhqFGDO/lcMTQMalvqDizytIl7ZZvM1kS5m8zIulMaWv7e7Tsd2nXlreXUfl2mfTO/bxa2zvEY7Vt5y//NExEMeQxocT88wAbMpaU1LIxrr1Cowntu2vpmXsspWxGkaDnbnlBKXry1W7ttRTI6YZ68Y5ZcoYa7WV+prvHfCmArka0GNHN0Or2T1N1oh4FfBSh0OFJmlGJ1pg/Gt//NExB0YIdogAMMGCQOYhFdT/gfTNdxwbkIWxIvJDUGzmiCNzmbF6TInhqCNoGFAEUfZDUbsKgKgCWXRGDvoalGjWGkEzW40xAh+47tUUo2aBw3SrN8PG2VGB0JjWBOI//NExA8SMCowBMJGAACR6zcnekoLEjWLuDSSaA8pYAYMOLcbcA3HjelLkhNk1a8kfstOpBGEZtXeWQbZFUKIBVR9KUHlKm4b6UIakiC71GZNEE6aCklCUCi9+bU1IA7W//NExBkR6DYwAMpEBW77o592VNd925P6p9zN/1Xmxrz4TfWvo+fLa/C7rX1/tvOtg0uzpfv8///+X5flPi0iLSILAUKm30BqEGPHFTZhZ0YI1JBAquMeoYQHMMsIYu9j//NExCQQaDY0AMpGAADBntep9TQBsaOF1bCTXjlRTSx0cpvXY119LYy/WjU0Boe8gsfbBCAFxBNAMUIEAkGxc4YTcpql5d4GGR6XoXew0PAmtKRMcXcoSUMuW96uWvSZ//NExDUQAB40ANMEAPIHwyi1ped62KVrAXkaX3pugkDTBnjUi8esUCMqyec36vZt6+TazxdvY+t1ns/32M2X/7lf6ySkISjQI2PwnVaoyHh4nMhwMtQ9QqHh67wGYFkG//NExEgKwBJVtkhGAAq5gobDJJoXBtRJ5iB2JHilj6GRQqmVcp/Cjb7Q1cV2V+5n9NXBEBp6RNJZpZqUpoVQViYVarqQZoqChKHRENCQFDS3Eg7BoDAURPGPDqjsrJ6z//NExHAQSDYwAHpMALWdBry2Ih51X4KlTqBF+WzuVd/kVTmCALDJATnjSEiKiRBNBaKRpxx6C0UpONEmE1JESRooULIJqqak0oPPqv+Em4CFhUVMhJv/////+oWFaRje//NExIEQkJ4kAEhGiKFVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExJEP4L2ALEmMTFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV', bravo: 'data:audio/mpeg;base64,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xJMSErrFHmpEGmAOb5ABMsyGYKjfJpzhT2JK+cdicbV0Rx9SrQrou+QiyWVuxUMtDCTf5sMZ9W5jSlQGKFEDG05n7VX//2CgjjMd/i5ds20O1aWxakIBiQ1a9DTW//NExJ0SEdalvsJEOOdtboMDWaiy3Lg0JAJKgUkXJJcqTRypdL2NuiWYrLCwFGuhSVYRDp7eIj3HEY3zyyo1xYO9sGTDqruj/1IaUYPSZNItKy7FowGkpAmI21GZ73Cg//NExKcSCe6BlsGEWEDId0Ous/aLsQtlcSBwkpwwiaTprSguT1r1LI2gAYEBEI1tHohe8EAxoIMtl49Vyw3JSDEPAIqPBSKybGrV/f133u5GfTI10lQj3RXQ9RFSJYyM//NExLER6NZgEsmGVNRqJRCZVKx2pf9lVNEZrSPdX+e8JLYRTJZe//1DYK/1d19qKqQFldAVC3us+29ZkDySfz/iN3/f/6UO950iyT/Lh5104xQj85c+WzPSI2dQvrn5//NExLwRgHJQEspGIGZmjvQobBRh6CF7GHGrNnkUbzlxjNdNBhyx9AaWAOMWvj/y/+jt0JZf/5Su3m21cwip58tLiQ6fatKFnyZmmfI9KPIa79fWyN8ONlXLL9CJqi04//NExMkRUnJcHJgE7V+bFn+Hiw8ylpEbMY17S1DtOi5RFqFeLybd1jAIMYmyT1fbJktQ+U//9PAKaKckOJ2ZhW7M3GftzryE+5dUvP9587mtK9pn8R+of3U8mn3WonXK//NExNYRqhpUFHhGfED5MQWDsokzpsQpW1MIRH0qUQyBNSx10bLKZk7LSV3e6tbXWq/3p1v/7oruszs1qrNGadNRCTIyA9bImSCx02iED2Xxu2dGIRs3f8HzomeyVQWU//NExOITaupkXFBGfex5t2u51MgCJUBIVlEGzForoB8CyIPMr0dAo697d/tT4PvmOte7n/b9NaBp/Ibet5A5EOlsk8Mrd2Fb7AuuUJXa/J77X//+2rueJ102/C8Lu0v///NExOcUKw5UEGhG3V0+wj/wjlXAG7kwbBMCUJot/e2Pbcky8WYQO5U1OIPNXvYYXiH1C0oDwRsUvr+SL/ofKUdSXKlIKMTnDIib/8i1q2Bvm3FAm3Ar/X0zzHanu/4u//NExOkUqw5QEGhFjSh4sa1biiSYAGhZYjrPrehchmsNZYvTlJlNZBczRjbmxPD12I5fNYZVl+jMcPhbOVY7VJrqx6lGzJi9dukpfYctWGaw2akx1WImyZqXo3swUpQQ//NExOkSSDpQEllGBaMoyxjUqVIqRqVgMbksEwH1gMOAgnEiSzFQIUUWsSSzFUUwUOKopqksrvmKq/xLKinJJZSUv7Bru/ZISb9U7H5EpTf0UmS/9Q7+lJktvqmK/yZu//NExPIUWipIVFhGnVJS/3/qWsit/8nVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExPMW+vYsAGDGkVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExOoTkB38FBDCAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV'}
};
var REACT_PLAYERS = {};
function reactKeyOf(r) { return r === '\u0647\u0647\u0647\u0647\u0647\u0647' ? 'laugh' : r === '\u064A\u0644\u0627' ? 'comeon' : r === '\u0648\u0644\u0648!' ? 'noway' : r === '\u064A\u0627 \u062D\u0631\u0627\u0645' ? 'poor' : r === '\u063A\u0634\u0651\u0627\u0634' ? 'cheat' : r === '\u0628\u0631\u0627\u0641\u0648' ? 'bravo' : ''; }
function reactPreload() {
  Object.keys(REACT_AUDIO).forEach(function (lg) {
    Object.keys(REACT_AUDIO[lg]).forEach(function (k) {
      var id = lg + ':' + k;
      if (REACT_PLAYERS[id]) return;
      try { var a = new Audio(REACT_AUDIO[lg][k]); a.preload = 'auto'; a.load(); REACT_PLAYERS[id] = a; } catch (e) {}
    });
  });
}
// a real laugh: four breathy "ha" bursts, each a glottal buzz through two
// formant filters, the last one longer and lower
function sndLaugh() {
  if (!SND.on) return;
  var c = sndCtx(); if (!c) return;
  var t0 = c.currentTime + 0.015;
  var beats = [[0, 0.10, 1.00], [0.135, 0.10, 0.96], [0.26, 0.11, 1.03], [0.395, 0.34, 0.90]];
  beats.forEach(function (b) {
    var t = t0 + b[0], dur = b[1], k = b[2], f0 = 148 * k;
    var o = c.createOscillator(), g = c.createGain(), g2 = c.createGain();
    var f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 1.22, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.78, t + dur);
    f1.type = 'bandpass'; f1.frequency.setValueAtTime(700 * k, t); f1.Q.value = 5;
    f2.type = 'bandpass'; f2.frequency.setValueAtTime(1150 * k, t); f2.Q.value = 7;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.13, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f1); f1.connect(g2);
    o.connect(f2); f2.connect(g2);
    g2.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
    try {
      var len = Math.max(1, Math.floor(c.sampleRate * 0.06));
      var buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (var j = 0; j < len; j++) d[j] = (Math.random() * 2 - 1) * (1 - j / len);
      var src = c.createBufferSource(); src.buffer = buf;
      var hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1400;
      var ng = c.createGain(); ng.gain.value = 0.05;
      src.connect(hp); hp.connect(ng); ng.connect(c.destination);
      src.start(t);
    } catch (e) {}
  });
}
function reactSound(react) {
  // the mute covers reactions too, and one reaction at a time is plenty
  if (!SND.on) return;
  var now = Date.now();
  if (now - (SND.reactAt || 0) < 900) return;
  SND.reactAt = now;
  sndUnlock();
  var k = reactKeyOf(react);
  if (k === 'laugh') { sndLaugh(); return; }
  Sfx.react(react);
}

var Sfx = {
  tap: function () { sndTone(700, 0.04, 'sine', 0.028); },
  card: function () { sndNoise(0.09, 0.05, 5200); sndTone(880, 0.05, 'triangle', 0.02, 0.03); },
  wood: function () { sndTone(190, 0.09, 'square', 0.055); sndNoise(0.06, 0.04, 900); },
  coin: function () { sndTone(1046, 0.06, 'triangle', 0.05); sndTone(1568, 0.08, 'triangle', 0.04, 0.05); },
  yourTurn: function () { sndTone(660, 0.1, 'sine', 0.05); sndTone(990, 0.12, 'sine', 0.045, 0.09); },
  wrong: function () { sndTone(200, 0.14, 'sawtooth', 0.05); sndTone(150, 0.16, 'square', 0.04, 0.08); },
  roll: function () { for (var i = 0; i < 4; i++) sndTone(320 + Math.random() * 260, 0.06, 'square', 0.03, i * 0.07); sndNoise(0.18, 0.03, 2400); },
  move: function () { sndTone(520, 0.09, 'triangle', 0.06); sndTone(700, 0.07, 'triangle', 0.04, 0.05); },
  capture: function () { sndTone(220, 0.18, 'sawtooth', 0.07); sndTone(140, 0.22, 'square', 0.05, 0.06); },
  win: function () { [523, 659, 784, 1047].forEach(function (f, i) { sndTone(f, 0.22, 'triangle', 0.07, i * 0.11); }); },
  lose: function () { [400, 330, 262].forEach(function (f, i) { sndTone(f, 0.2, 'sine', 0.05, i * 0.1); }); },
  hop: function (i) { sndTone(300 + Math.min(i || 1, 6) * 34, 0.06, 'triangle', 0.045); sndNoise(0.035, 0.025, 900); },
  click: function () { sndTone(660, 0.05, 'square', 0.03); },
  bbPlace: function () { sndTone(330, 0.05, 'triangle', 0.05); sndNoise(0.03, 0.03, 2400); },
  bbClear: function (n) {
    var steps = Math.min(7, 2 + (n || 1));
    for (var i = 0; i < steps; i++) sndTone(523 * Math.pow(1.19, i), 0.12, 'triangle', 0.06, i * 0.05);
    sndNoise(0.16, 0.05, 5600);
  },
  bbCombo: function (n) {
    var up = 1 + Math.min(4, (n || 2) - 1) * 0.08;
    [523, 659, 784, 1047, 1319].forEach(function (f, i) { sndTone(f * up, 0.15, 'sine', 0.055, i * 0.06); });
    sndTone(196 * up, 0.32, 'triangle', 0.05, 0.02);
  },
  bbJunk: function () { sndNoise(0.32, 0.11, 360); sndTone(84, 0.34, 'sawtooth', 0.09); sndTone(52, 0.42, 'sine', 0.07, 0.06); },
  bbOver: function () { [392, 311, 262, 196].forEach(function (f, i) { sndTone(f, 0.32, 'sawtooth', 0.06, i * 0.13); }); sndNoise(0.4, 0.06, 300); },
  // quick reactions: one short, soft sound each, never the same blip twice
  react: function (name) {
    switch (name) {
      case '\u064A\u0644\u0627':            // Come on: a clap and a rising call
        sndNoise(0.05, 0.05, 2600);
        sndTone(392, 0.09, 'sawtooth', 0.03); sndTone(587, 0.1, 'sawtooth', 0.03, 0.08); sndTone(784, 0.16, 'triangle', 0.05, 0.16); break;
      case '\u0648\u0644\u0648!':           // No way!: a sharp downward woop
        sndTone(900, 0.05, 'sawtooth', 0.045); sndTone(620, 0.09, 'sawtooth', 0.04, 0.05); sndTone(330, 0.22, 'sine', 0.05, 0.13); break;
      case '\u064A\u0627 \u062D\u0631\u0627\u0645': // Poor you: a sigh that falls away
        sndNoise(0.12, 0.03, 900);
        sndTone(330, 0.22, 'sine', 0.05); sndTone(262, 0.26, 'sine', 0.04, 0.16); sndTone(196, 0.3, 'sine', 0.028, 0.3); break;
      case '\u0647\u0647\u0647\u0647\u0647': // Hahaha: the laugh itself
        sndLaugh(); break;
      case '\u063A\u0634\u0651\u0627\u0634': // Cheater: a double buzzer
        sndTone(150, 0.12, 'square', 0.05); sndTone(150, 0.14, 'square', 0.05, 0.15); sndNoise(0.06, 0.03, 700); break;
      case '\u0646\u0627\u0631':            // On fire: a crackle and a rising whoosh
        sndNoise(0.18, 0.06, 1800);
        sndTone(330, 0.1, 'sawtooth', 0.035); sndTone(494, 0.1, 'sawtooth', 0.035, 0.07); sndTone(740, 0.18, 'triangle', 0.05, 0.14); break;
      case '\u062e\u0644\u0635':            // Done: a firm two-note settle
        sndTone(587, 0.08, 'triangle', 0.05); sndTone(880, 0.12, 'triangle', 0.045, 0.07); break;
      case '\u0628\u0631\u0627\u0641\u0648': // Bravo: a small three note flourish
        [523, 659, 784, 1047].forEach(function (f, i) { sndTone(f, 0.11, 'triangle', 0.05, i * 0.075); });
        sndNoise(0.12, 0.03, 3200); break;
      default:
        sndTone(660, 0.08, 'sine', 0.04);
    }
  },
  // the last card call: a knock on the table, then two rising notes
  call: function () {
    sndNoise(0.07, 0.055, 1500);
    sndTone(392, 0.13, 'triangle', 0.062, 0.02);
    sndTone(587, 0.18, 'triangle', 0.058, 0.13);
  },
  // drawing from the deck: a soft slip of card on card
  draw: function () { sndNoise(0.11, 0.045, 3600); sndTone(520, 0.05, 'sine', 0.022, 0.02); },
  // buying a place in Beyti: two coins, then a thud of the deed
  buy: function () { sndTone(1046, 0.05, 'triangle', 0.05); sndTone(1568, 0.06, 'triangle', 0.035, 0.045); sndNoise(0.07, 0.035, 700); },
  // rent going the other way: coins leaving, lower and flatter
  rent: function () { sndTone(784, 0.06, 'triangle', 0.04); sndTone(523, 0.09, 'triangle', 0.038, 0.06); sndNoise(0.06, 0.03, 600); },
  // a snake takes you down, a ladder takes you up
  snake: function () { for (var i = 0; i < 5; i++) sndTone(520 - i * 70, 0.1, 'sawtooth', 0.03, i * 0.06); sndNoise(0.2, 0.03, 800); },
  ladder: function () { for (var i = 0; i < 5; i++) sndTone(392 + i * 90, 0.09, 'triangle', 0.035, i * 0.055); },
  // a dare settles: done rings up, chickened drops
  verdict: function (done) {
    if (done) { sndTone(659, 0.1, 'triangle', 0.045); sndTone(988, 0.14, 'triangle', 0.04, 0.08); }
    else { sndTone(392, 0.12, 'sine', 0.045); sndTone(262, 0.18, 'sine', 0.04, 0.1); }
  },
  // landing a card on the pile: a short wooden tap, no ring
  lay: function () { sndNoise(0.05, 0.042, 2600); sndTone(240, 0.05, 'sine', 0.035); },
  // winning: a small run up and a warm chord, not a fanfare
  cheer: function () {
    [523, 659, 784, 1047].forEach(function (f, i) { sndTone(f, 0.16, 'triangle', 0.058, i * 0.085); });
    [523, 659, 784].forEach(function (f) { sndTone(f, 0.5, 'sine', 0.032, 0.34); });
  }
};
// one tap unlocks audio on iOS, then every button gets the tap sound
document.addEventListener('pointerdown', function () {
  if (window.AC && AC.state === 'suspended' && AC.resume) AC.resume();
  var b = window.event && window.event.target;
}, true);
document.addEventListener('click', function (ev) {
  var el = ev.target && ev.target.closest ? ev.target.closest('button, .chip, .gcard') : null;
  if (el && !el.disabled) Sfx.tap();
}, true);
// one mute for the whole site: the sound effects, the media on the page and the call audio
function sndApply() {
  if (typeof SND === 'undefined' || !SND) return;
  var m = !SND.on;
  var selfId = (typeof S !== 'undefined' && S.playerId) ? ('tile-' + S.playerId) : '';
  Array.prototype.forEach.call(document.querySelectorAll('audio, video'), function (el) {
    var own = false;
    try { own = !!(selfId && el.closest && el.closest('#' + (window.CSS && CSS.escape ? CSS.escape(selfId) : selfId))); } catch (e) {}
    try { el.muted = own ? true : m; } catch (e) {}
  });
}
function sndPaint() {
  if (typeof SND === 'undefined' || !SND) return;
  var on = SND.on;
  Array.prototype.forEach.call(document.querySelectorAll('.snd-toggle'), function (b) {
    b.classList.toggle('off', !on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
    b.title = on ? 'Sound on' : 'Sound off';
  });
}
function sndToggle() {
  if (typeof SND === 'undefined' || !SND) return;
  SND.on = !SND.on;
  try { localStorage.setItem('fingers-mute', SND.on ? '0' : '1'); } catch (e) {}
  sndPaint();
  sndApply();
  if (SND.on) Sfx.click();
}
function callPaint() {
  var on = !!(typeof CALL !== 'undefined' && CALL.on);
  Array.prototype.forEach.call(document.querySelectorAll('.call-toggle'), function (b) {
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? (LANG === 'ar' ? 'خلص المكالمة' : 'End the call') : (LANG === 'ar' ? 'بلّش المكالمة' : 'Start the call'));
    b.title = on ? (LANG === 'ar' ? 'خلص المكالمة' : 'End the call') : (LANG === 'ar' ? 'بلّش المكالمة' : 'Start the call');
  });
}
function callViewVisible() {
  var st = $('callStrip');
  if (!st || st.classList.contains('hidden')) return false;
  if (document.body.classList.contains('cam-hidden')) return false;
  var tiles = st.querySelectorAll('div[id^="tile-"]');
  for (var i = 0; i < tiles.length; i++) {
    var b = tiles[i].getBoundingClientRect();
    if (b.width > 4 && b.height > 4) return true;
  }
  return false;
}
// the watch room's square must not inherit the old docked-row inline styling
function callSquareClean() {
  var st = $('callStrip');
  if (!st) return;
  ['position', 'left', 'right', 'top', 'bottom', 'display', 'flex-direction', 'align-items', 'gap', 'padding',
    'height', 'width', 'max-width', 'max-height', 'background', 'border', 'border-radius', 'z-index', 'opacity',
    'pointer-events', 'overflow-x', 'overflow-y', 'transform'].forEach(function (k) { st.style.removeProperty(k); });
  [].slice.call(st.querySelectorAll(':scope > div[id^="tile-"]')).forEach(function (t) {
    ['width', 'height', 'flex', 'border-radius', 'aspect-ratio'].forEach(function (k) { t.style.removeProperty(k); });
  });
}
window.callSquareClean = callSquareClean;
function callShow() {
  var st = $('callStrip'), bar = $('callBar');
  if (st) st.classList.remove('hidden');
  if (bar) bar.classList.remove('hidden');
  document.body.classList.remove('cam-hidden');
  document.body.classList.remove('call-light');
  if (typeof wrViewPaint === 'function') wrViewPaint();
  if (typeof watchFloatTick === 'function') watchFloatTick();
  callPaint();
}
var CALL_TAP_AT = 0, CALL_TAP_T = 0;
// one tap: the square stays small and the controls come up under it
function callControlsOpen() {
  if (typeof CALL === 'undefined') return;
  document.body.classList.remove('callfull');
  document.body.classList.add('callview');
  if (!CALL.on) { startCall(); callCtlShow(); if (window.callSquarePlace) setTimeout(window.callSquarePlace, 60); return; }
  callShow();
  var bar = $('callBar'), strip = $('callStrip');
  if (bar && strip && bar.parentNode !== strip) strip.appendChild(bar);
  if (bar) bar.classList.remove('hidden');
  if (strip) strip.classList.remove('hidden');
  callCtlShow();
  if (typeof sndApply === 'function') sndApply();
  if (window.callSquarePlace) window.callSquarePlace();
  callPaint();
}
// double tap: the square fills the screen, and the next double tap puts it back small
function callFullToggle() {
  if (typeof CALL === 'undefined') return;
  if (!CALL.on) { callControlsOpen(); return; }
  var bar = $('callBar'), strip = $('callStrip');
  if (document.body.classList.contains('callfull')) {
    document.body.classList.remove('callfull');
    document.body.classList.add('callview');
    if (window.callSquareClean) window.callSquareClean();
    if (window.callSquarePlace) window.callSquarePlace();
    callCtlShow();
    callPaint();
    return;
  }
  if (bar && strip && bar.parentNode !== strip) strip.appendChild(bar);
  if (bar) bar.classList.remove('hidden');
  if (strip) strip.classList.remove('hidden');
  document.body.classList.add('callview');
  document.body.classList.add('callfull');
  callCtlShow();
  callPaint();
}
function callStage() {
  if (typeof CALL === 'undefined' || !CALL.on) return 0;
  if (document.body.classList.contains('callfull')) return 2;
  return callViewVisible() ? 1 : 0;
}
function callToggle() {
  if (typeof CALL === 'undefined') return;
  // the watch room keeps its own call behaviour, untouched
  if (document.body.classList.contains('watchroom')) {
    if (!CALL.on) { startCall(); return; }
    if (!callViewVisible()) { callShow(); return; }
    // a tap on the square opens the call to the whole screen, and a second tap puts it back;
    // hanging up stays where it was, in the call controls in the sheet
    var sq = $('callStrip');
    if (document.body.classList.contains('callfull')) {
      document.body.classList.remove('callfull');
      document.body.classList.add('callview');
      if (window.callSquareClean) window.callSquareClean();
      if (window.callSquarePlace) window.callSquarePlace();
      callCtlShow();
      callPaint();
      return;
    }
    document.body.classList.add('callfull');
    document.body.classList.add('callview');
    if (window.callSquareClean) window.callSquareClean();
    callCtlShow();
    callPaint();
    return;
  }
  // game rooms: one tap opens the controls, a double tap is the full screen and back.
  // The first tap waits 260ms to see whether a second one is coming, so a double tap never
  // flashes the controls first.
  var nowT = Date.now();
  if (nowT - (CALL_TAP_AT || 0) < 300) {
    CALL_TAP_AT = 0;
    clearTimeout(CALL_TAP_T);
    callFullToggle();
    return;
  }
  CALL_TAP_AT = nowT;
  clearTimeout(CALL_TAP_T);
  CALL_TAP_T = setTimeout(function () { CALL_TAP_AT = 0; callControlsOpen(); }, 260);
}
// the controls show for three seconds, then the call sits clean; a tap brings them back
var CALL_CTL_T = 0;
function callCtlShow() {
  document.body.classList.remove('callctl-hidden');
  clearTimeout(CALL_CTL_T);
  CALL_CTL_T = setTimeout(function () {
    if (typeof CALL !== 'undefined' && CALL.on) document.body.classList.add('callctl-hidden');
  }, 3000);
}
// the small square: drag it to another corner, tap it for full screen
(function callSquareWire() {
  var strip = $('callStrip');
  if (!strip) return;
  var drag = null;
  var save = function (l, t) { try { localStorage.setItem('fingers-callsq', JSON.stringify({ l: Math.round(l), t: Math.round(t) })); } catch (e) {} };
  // the square sits in the bottom corner and the room reserves that band for it, so the board
  // and the controls are never underneath it
  var autoCorner = function () {
    // the small square owns the layout; Last Card's old floating strip must not fight it
    strip.classList.remove('floatcall', 'call-tl', 'call-tr', 'call-bl', 'call-br');
    // in Full the square takes a step down, and a game room keeps it small so it never covers
    // the board: only a watch room uses the bigger square
    var sq = document.body.classList.contains('watchfull') ? 88 : (document.body.classList.contains('watchroom') ? 132 : 96);
    strip.style.setProperty('width', sq + 'px', 'important');
    strip.style.setProperty('height', sq + 'px', 'important');
    strip.style.setProperty('right', '8px', 'important');
    strip.style.setProperty('left', 'auto', 'important');
    strip.style.setProperty('bottom', 'calc(8px + env(safe-area-inset-bottom,0px))', 'important');
    strip.style.setProperty('top', 'auto', 'important');
  };
  var restore = function () {
    try {
      var v = JSON.parse(localStorage.getItem('fingers-callsq') || 'null');
      if (!v) return;
      var b = strip.getBoundingClientRect();
      if (!b.width) return;
      var l = Math.min(Math.max(6, v.l), innerWidth - b.width - 6);
      var t = Math.min(Math.max(60, v.t), innerHeight - b.height - 6);
      strip.style.setProperty('left', l + 'px', 'important');
      strip.style.setProperty('top', t + 'px', 'important');
      strip.style.setProperty('right', 'auto', 'important');
      strip.style.setProperty('bottom', 'auto', 'important');
    } catch (e) {}
  };
  var reset = function () {
    ['left', 'top'].forEach(function (k) { strip.style.removeProperty(k); });
    strip.style.removeProperty('right');
    strip.style.removeProperty('bottom');
  };
  strip.addEventListener('pointerdown', function (ev) {
    if (!document.body.classList.contains('callview')) return;
    if (ev.target && ev.target.closest && ev.target.closest('#callBar')) return;
    var b = strip.getBoundingClientRect();
    drag = { x: ev.clientX, y: ev.clientY, left: b.left, top: b.top, w: b.width, h: b.height, moved: false };
    try { strip.setPointerCapture(ev.pointerId); } catch (e) {}
  });
  strip.addEventListener('pointermove', function (ev) {
    if (!drag) return;
    var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.moved && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) drag.moved = true;
    if (!drag.moved) return;
    var l = Math.min(Math.max(6, drag.left + dx), innerWidth - drag.w - 6);
    var t = Math.min(Math.max(60, drag.top + dy), innerHeight - drag.h - 6);
    strip.style.setProperty('left', l + 'px', 'important');
    strip.style.setProperty('top', t + 'px', 'important');
    strip.style.setProperty('right', 'auto', 'important');
    strip.style.setProperty('bottom', 'auto', 'important');
  });
  strip.addEventListener('pointerup', function () {
    if (!drag) return;
    var moved = drag.moved; drag = null;
    if (moved) { var b = strip.getBoundingClientRect(); save(b.left, b.top); }
    else { callToggle(); }
  });
  strip.addEventListener('pointercancel', function () { drag = null; });
  // a fresh call starts in the default corner unless he moved it before
  var origStart = null;
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest || !t.closest('#callBtn')) return;
    if (typeof CALL === 'undefined' || !CALL.on) { reset(); restore(); }
  });
  window.callSquareRestore = restore;
  window.callSquarePlace = function () {
    // the size follows the size row even when a dragged spot is restored, so leaving Full and
    // coming back does not leave the square at the old size
    var n = document.body.classList.contains('watchfull') ? 88 : (document.body.classList.contains('watchroom') ? 132 : 96);
    // with the controls open the box grows to hold them; closed, it is just the small square, so
    // it never sits over the play area
    var barEl = $('callBar');
    var open = !!(barEl && barEl.parentNode === strip && !barEl.classList.contains('hidden') && document.body.classList.contains('callview') && !document.body.classList.contains('callfull'));
    if (open) {
      strip.style.setProperty('width', 'auto', 'important');
      strip.style.setProperty('height', 'auto', 'important');
    } else {
      strip.style.setProperty('width', n + 'px', 'important');
      strip.style.setProperty('height', n + 'px', 'important');
    }
    try { if (localStorage.getItem('fingers-callsq')) restore(); else autoCorner(); } catch (e) { autoCorner(); }
  };
})();
(function callCtlWire() {
  document.addEventListener('pointerup', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (!t.closest('#callStrip')) return;
    if (typeof CALL === 'undefined' || !CALL.on) return;
    callCtlShow();
  }, true);
})();
function celebrate() {
  Sfx.cheer();
  var host = document.createElement('div');
  host.className = 'celebrate';
  var cols = ['#e11d48', '#f59e0b', '#0d9488', '#7c3aed', '#ffd166', '#22c55e'];
  for (var i = 0; i < 44; i++) {
    var d = document.createElement('i');
    var left = Math.random() * 100;
    var delay = Math.random() * 0.5;
    var dur = 1.1 + Math.random() * 0.9;
    var size = 6 + Math.random() * 7;
    d.style.cssText = 'left:' + left + '%;background:' + cols[i % cols.length] + ';width:' + size + 'px;height:' + size + 'px;animation-delay:' + delay + 's;animation-duration:' + dur + 's;border-radius:' + (i % 3 ? '2px' : '50%');
    host.appendChild(d);
  }
  document.body.appendChild(host);
  setTimeout(function () { if (host.parentNode) host.parentNode.removeChild(host); }, 2400);
}
// FLIP: remember where things were, then animate them to their new place
function flipTake(sel, keyAttr) {
  var out = {};
  var els = document.querySelectorAll(sel);
  for (var i = 0; i < els.length; i++) {
    var k = els[i].getAttribute(keyAttr);
    if (!k) continue;
    var r = els[i].getBoundingClientRect();
    out[k] = { x: r.left, y: r.top };
  }
  return out;
}
function flipPlay(sel, keyAttr, prev, ms) {
  var els = document.querySelectorAll(sel);
  for (var i = 0; i < els.length; i++) {
    var k = els[i].getAttribute(keyAttr);
    if (!k || !prev[k]) continue;
    var r = els[i].getBoundingClientRect();
    var dx = prev[k].x - r.left, dy = prev[k].y - r.top;
    if (!dx && !dy) continue;
    els[i].style.transition = 'none';
    els[i].style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    (function (el) {
      requestAnimationFrame(function () {
        el.style.transition = 'transform ' + (ms || 300) + 'ms cubic-bezier(.2,.8,.25,1)';
        el.style.transform = '';
      });
    })(els[i]);
  }
}


// ---- turning a card over ------------------------------------------------
function turnCard() {
  var d = $('qcard3d'), w = $('qcardWrap');
  if (!d || !w) return;
  // the new card starts face down, then turns over onto the table
  d.classList.remove('turn');
  d.style.transition = 'none';
  d.style.transform = 'rotateY(180deg) rotateZ(-1.2deg)';
  void d.offsetWidth;
  w.classList.remove('deal'); void w.offsetWidth; w.classList.add('deal');
  d.style.transition = '';
  d.style.transform = 'rotateY(0deg) rotateZ(0deg)';
  Sfx.card();
}
function flip3dTo(el, turn) {
  if (!el) return;
  el.classList.toggle('turn', !!turn);
}
// a card leaving one place and landing in another
function flyClone(fromEl, toEl, opts) {
  if (!fromEl || !toEl) return;
  var a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
  if (!a.width || !b.width) return;
  opts = opts || {};
  var c = fromEl.cloneNode(true);
  c.classList.add('flycard');
  c.style.cssText = 'position:fixed;left:' + a.left + 'px;top:' + a.top + 'px;width:' + a.width + 'px;height:' + a.height + 'px;margin:0;padding:' + (opts.pad || 0) + 'px;z-index:9998;pointer-events:none;transition:transform ' + (opts.ms || 300) + 'ms cubic-bezier(.3,.9,.35,1),opacity ' + (opts.ms || 300) + 'ms linear';
  document.body.appendChild(c);
  requestAnimationFrame(function () {
    var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    c.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + (Math.random() * 10 - 5).toFixed(1) + 'deg) scale(.92)';
    c.style.opacity = '0.2';
  });
  setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, (opts.ms || 300) + 80);
}

// ---- picker icons (our own svg, no emoji) -----------------------------
var PICK_ICONS = {
  // one readable object per game, 24 grid, drawn for this app
  gameNhie: '<path d="M8.6 20.6v-2.4c-1.2-.8-1.9-2.1-1.9-3.6V9.4c0-.7.5-1.2 1.2-1.2s1.2.5 1.2 1.2v2.4M9.1 9.4V5.2c0-.7.5-1.2 1.2-1.2s1.2.5 1.2 1.2v4.2M11.5 9.2V4.3c0-.7.5-1.2 1.2-1.2s1.2.5 1.2 1.2v4.9M13.9 9.6V6.1c0-.7.5-1.2 1.2-1.2s1.2.5 1.2 1.2v6.5c0 2.6-1.7 4.4-4.1 4.4H10c-.8 0-1.4-.6-1.4-1.4"/><path d="M7 20.8h9.6" stroke-opacity=".45"/>',
  gameTod: '<g transform="rotate(-22 12 12)"><path d="M10.1 20.8h3.8v-6.2c0-.8.3-1.5.8-2.1l.8-1c.4-.5.6-1.1.6-1.8V4.6c0-.7-.5-1.2-1.2-1.2h-4.4c-.7 0-1.2.5-1.2 1.2v5.1c0 .7.2 1.3.6 1.8l.8 1c.5.6.8 1.3.8 2.1v6.2Z"/><path d="M9.4 8.6h5.2" stroke-opacity=".5"/></g><path d="M3.6 9.4a9 9 0 0 1 1.6-3.6M20.4 9.4a9 9 0 0 0-1.6-3.6" stroke-opacity=".5"/>',
  gameXo: '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3.4"/><path d="M9.2 3.6v16.8M14.8 3.6v16.8M3.6 9.2h16.8M3.6 14.8h16.8" stroke-opacity=".35"/><path d="M5.9 5.9l2.4 2.4M8.3 5.9 5.9 8.3"/><circle cx="17.2" cy="17.2" r="1.9"/>',
  gameHang: '<path d="M3.8 21h16.4M7.4 21V3.6h9.4M16.8 3.6v3"/><circle cx="16.8" cy="9.2" r="2.1"/><path d="M16.8 11.3v3.9M14.6 12.8h4.4M16.8 15.2l-1.7 2.7M16.8 15.2l1.7 2.7"/>',
  gameOdd: '<circle cx="6.6" cy="9" r="2.7"/><circle cx="17.4" cy="9" r="2.7"/><circle cx="12" cy="9" r="2.7" fill="currentColor" fill-opacity=".22"/><path d="M4.2 18.6c1-1.7 2.4-2.6 4.2-2.6M15.6 18.6c1-1.7 2.4-2.6 4.2-2.6"/><path d="M9.6 18.6c.7-1.1 1.5-1.7 2.4-1.7s1.7.6 2.4 1.7"/>',
  gameCc: '<rect x="3.6" y="5.4" width="8" height="11.8" rx="1.8" transform="rotate(-13 7.6 11.3)"/><rect x="12.4" y="5.4" width="8" height="11.8" rx="1.8" transform="rotate(13 16.4 11.3)"/><rect x="7.8" y="6.4" width="8.4" height="12" rx="1.8" fill="currentColor" fill-opacity=".16"/><path d="M11 10.6h2.2M12.1 9.5v2.2" stroke-width="1.5"/><path d="M11.2 14.2h2" stroke-width="1.4" stroke-opacity=".65"/>',
  gameCcp: '<rect x="3.6" y="5.4" width="8" height="11.8" rx="1.8" transform="rotate(-13 7.6 11.3)"/><rect x="12.4" y="5.4" width="8" height="11.8" rx="1.8" transform="rotate(13 16.4 11.3)"/><rect x="7.8" y="6.4" width="8.4" height="12" rx="1.8" fill="currentColor" fill-opacity=".16"/><path d="M10.6 11h3M12.1 9.5v3" stroke-width="1.6"/><path d="M10.6 15.2h3" stroke-width="1.5" stroke-opacity=".65"/>',
  gameLudo: '<path d="M9.6 2.8h4.8v6.8h6.8v4.8h-6.8v6.8H9.6v-6.8H2.8V9.6h6.8z" fill="currentColor" fill-opacity=".14"/><path d="M9.6 2.8h4.8v6.8h6.8v4.8h-6.8v6.8H9.6v-6.8H2.8V9.6h6.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-opacity=".5"/><circle cx="12" cy="6.3" r="1.9" fill="currentColor" stroke="none"/>',
  gameSl: '<path d="M7.6 21V3M16.4 21V3M7.6 7.4h8.8M7.6 12h8.8M7.6 16.6h8.8"/><path d="M19.2 8.2c1.8.2 2.8 1.5 2.4 2.9-.4 1.5-2.2 1.9-3.4 1.2"/>',
  gameC4: '<rect x="3.4" y="3.4" width="17.2" height="17.2" rx="3.4" stroke-opacity=".55"/><circle cx="7" cy="17" r="1.9" fill="currentColor" stroke="none"/><circle cx="10.3" cy="13.7" r="1.9" fill="currentColor" stroke="none"/><circle cx="13.6" cy="10.4" r="1.9" fill="currentColor" stroke="none"/><circle cx="16.9" cy="7.1" r="1.9" fill="currentColor" stroke="none"/>',
  gameProp: '<path d="M3.4 11.4 12 4l8.6 7.4"/><path d="M6.2 9.8V20h11.6V9.8"/><circle cx="12" cy="13.6" r="1.9"/><path d="M12 15.5V18"/><path d="M16.4 15.2h4M19 15.2v1.8" stroke-opacity=".65"/>',
  gameBb: '<rect x="4" y="4" width="7" height="7" rx="2" fill="currentColor" stroke="none"/><rect x="13" y="4" width="7" height="7" rx="2" fill="currentColor" stroke="none" fill-opacity=".4"/><rect x="8.5" y="13" width="7" height="7" rx="2" fill="currentColor" stroke="none" fill-opacity=".7"/>',
  gameIhj: '<path d="M4 20l1.3-4.4L15.6 5.3a2.1 2.1 0 0 1 3 0l.1.1a2.1 2.1 0 0 1 0 3L8.4 18.7 4 20Z"/><path d="M14.2 6.7l3.1 3.1"/><path d="M17.4 13.4l1.3-3.2 1.3 3.2M17.9 12.4h1.7"/>',
  gameEsc: '<path d="M6.2 21V4.6c0-.9.7-1.6 1.6-1.6h8.4c.9 0 1.6.7 1.6 1.6V21"/><path d="M3.6 21h16.8"/><circle cx="12" cy="10.4" r="2"/><path d="M12 12.4V16"/>',
  gameWatch: '<rect x="2.8" y="4.5" width="18.4" height="12.4" rx="2.4"/><path d="M10.4 8.2v5.2l4.6-2.6z" fill="currentColor" stroke="none"/><path d="M8 20.2h8"/>'
};var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5 9.5 17.5 19.5 7"/></svg>';
var GP_GAMES = [['nhie', 'Never Have I Ever', 'gameNhie'], ['tod', 'Truth or Dare', 'gameTod'], ['xo', 'XO', 'gameXo'], ['hang', 'Hangman', 'gameHang'], ['odd', 'Imposter', 'gameOdd'], ['cc', 'Last Card', 'gameCc'], ['ccp', 'Last Card Plus', 'gameCcp'], ['ludo', 'Ludo', 'gameLudo'], ['sl', 'Snakes & Ladders', 'gameSl'], ['c4', '4 in a Row', 'gameC4'], ['prop', 'Beyti', 'gameProp'], ['bb', 'Blast', 'gameBb'], ['ihj', 'Insan Hayawan Jamad', 'gameIhj'], ['escape', 'Escape Room', 'gameEsc']];
var homeToastT = null;
function homeToastShow(msg) {
  var el = $('homeToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(homeToastT);
  homeToastT = setTimeout(function () { el.classList.add('hidden'); }, 1900);
}
function homeCopyLink(v) {
  try {
    var t = document.createElement('textarea');
    t.value = v; t.setAttribute('readonly', '');
    t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(t); t.select();
    document.execCommand('copy');
    document.body.removeChild(t);
  } catch (e) {}
}
// one tap puts the link on the clipboard: no share sheet
function homeShareNow() {
  var url = location.origin + '/';
  var text = ccT('Party games for friends & couples, online and multiplayer.',
    '\u0623\u0644\u0639\u0627\u0628 \u0644\u0644\u0631\u0641\u0642\u0627\u062a \u0648\u0627\u0644\u0623\u0632\u0648\u0627\u062c\u060c \u0623\u0648\u0646\u0644\u0627\u064a\u0646 \u0648\u0645\u0644\u062a\u064a \u0628\u0644\u0627\u064a\u0631.');
  var done = function () { homeToastShow(ccT('Link copied', '\u0627\u0644\u0644\u064a\u0646\u0643 \u0645\u0646\u0633\u0648\u062e')); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done, function () { homeCopyLink(url); done(); });
  } else { homeCopyLink(url); done(); }
}
if ($('homeShare')) $('homeShare').onclick = homeShareNow;
function paintHeroCount() {
  // no number in the copy: it went stale against the picker once already, and a count that is
  // written by hand or by script is one more thing to keep true
  var el = document.getElementById('heroSub');
  if (!el) return;
  el.textContent = ccT('Party games for friends & couples, online and multiplayer.',
    '\u0623\u0644\u0639\u0627\u0628 \u0644\u0644\u0631\u0641\u0642\u0627\u062a \u0648\u0627\u0644\u0623\u0632\u0648\u0627\u062c\u060c \u0623\u0648\u0646\u0644\u0627\u064a\u0646 \u0648\u0645\u0644\u062a\u064a \u0628\u0644\u0627\u064a\u0631.');
}
paintHeroCount();
function gpOpen() {
  var cur = S.state && S.state.game;
  // the room plays the Plus rule set whenever its plus flag is on, so the picker has to say
  // "Last Card Plus" for that room even though the room's game family is plain "cc"
  if (cur === 'cc' && S.state && (S.state.ccPlus || (S.state.cc && S.state.cc.plus))) cur = 'ccp';
  var grid = document.getElementById('gpGrid');
  if (!grid) return;
  grid.innerHTML = GP_GAMES.map(function (g) {
    return '<button class="gp-item" type="button" data-gp="' + g[0] + '" aria-pressed="' + (cur === g[0] ? 'true' : 'false') + '">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true">' + (PICK_ICONS[g[2]] || '') + '</svg><span>' + g[1] + '</span></button>';
  }).join('');
  var mm = document.getElementById('moreMenu'); if (mm) mm.classList.add('hidden');
  document.getElementById('gamePick').classList.remove('hidden');
}
function gpClose() { var el = document.getElementById('gamePick'); if (el) el.classList.add('hidden'); }
document.addEventListener('click', function (ev) {
  var t = ev.target;
  if (!t) return;
  if (t.id === 'chgBtn') { gpOpen(); return; }
  if (t.id === 'watchBtn') {
    var wm = document.getElementById('moreMenu'); if (wm) wm.classList.add('hidden');
    if (S.code && S.playerId) post('/api/game', { code: S.code, playerId: S.playerId, game: 'watch' });
    return;
  }
  if (t.id === 'gpClose' || t.id === 'gamePick') { gpClose(); return; }
  var pick = t.closest ? t.closest('[data-gp]') : null;
  if (pick) {
    var g = pick.getAttribute('data-gp');
    if (g && S.code && S.playerId) {
      gpClose();
      post('/api/game', { code: S.code, playerId: S.playerId, game: g }).then(function (r) {
        if (!r.ok) { var m = document.getElementById('propMsg'); if (m) m.textContent = (r.body && r.body.error) || 'Could not change the game.'; }
      });
    }
  }
});
(function () {
  Object.keys(PICK_ICONS).forEach(function (id) {
    var b = document.getElementById(id);
    if (!b) return;
    var ico = b.querySelector('.gcard-ico');
    var chk = b.querySelector('.gcard-check');
    if (ico) ico.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + PICK_ICONS[id] + '</svg>';
    if (chk) chk.innerHTML = TICK;
  });
  var pickRow = document.getElementById('pickIcons');
  if (pickRow) {
    pickRow.innerHTML = '';
    Array.prototype.forEach.call(document.querySelectorAll('#pickGrid .gcard'), function (card) {
      var ico = card.querySelector('.gcard-ico');
      var nm = card.querySelector('.gcard-name');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pick-ico';
      b.setAttribute('data-gm', nm ? nm.textContent : '');
      b.setAttribute('aria-label', (nm ? nm.textContent : 'Game') + ', open it');
      langGameIcons();
      b.title = nm ? nm.textContent : '';
      b.innerHTML = ico ? ico.innerHTML : '';
      // each tile wears its own game's colour, the same one the card uses
      try {
        var gc = getComputedStyle(card).getPropertyValue('--gc');
        if (gc && gc.trim()) b.style.setProperty('--gc', gc.trim());
      } catch (e) {}
      b.addEventListener('click', function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); card.click(); });
      pickRow.appendChild(b);
    });
  }
  var pickT = document.getElementById('pickToggle'), pickG = document.getElementById('pickGrid');
  if (pickT && pickG) {
    var pickCard = document.getElementById('pickCard'), gameNote = document.getElementById('gameNote'), chap = document.getElementById('chapterPick');
    var pickSet = function (open) {
      pickG.classList.toggle('hidden', !open);
      pickG.style.display = open ? '' : 'none';
      pickT.setAttribute('aria-expanded', open ? 'true' : 'false');
      pickT.setAttribute('aria-label', open ? (LANG === 'ar' ? 'اختار لعبة، خبّي اللستة' : 'Pick a game, hide the list') : (LANG === 'ar' ? 'اختار لعبة، اعرض اللستة' : 'Pick a game, show the list'));
      // folded: the bar and the marks, nothing else - no description, no empty panel
      if (pickCard) pickCard.classList.toggle('pick-closed', !open);
      if (gameNote) gameNote.classList.toggle('hidden', !open);
      if (chap) chap.classList.toggle('hidden', !open);
    };
    var pickFlip = function (ev) {
      if (ev) { if (ev.preventDefault) ev.preventDefault(); }
      pickSet(pickG.classList.contains('hidden'));
    };
    pickT.addEventListener('click', pickFlip);
    pickT.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') pickFlip(ev);
    });
    pickSet(false);   // the list starts folded away
  }
  var chips = document.getElementById('pickChips');
  if (chips) {
    chips.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('.chip') : null;
      if (!b) return;
      Array.prototype.forEach.call(chips.querySelectorAll('.chip'), function (c) { c.classList.toggle('on', c === b); });
      var cat = b.getAttribute('data-cat');
      Array.prototype.forEach.call(document.querySelectorAll('#pickGrid .gcard'), function (card) {
        card.style.display = (cat === 'all' || card.getAttribute('data-cat') === cat) ? '' : 'none';
      });
    });
  }
})();


// ---- shared end screen + scoreboard -----------------------------------
var SCORES = (function () { try { return JSON.parse(localStorage.getItem('fingers.scores') || '{}'); } catch (e) { return {}; } })();
function scoreKey() { return (S.code || '') + ':' + ((S.state && S.state.game) || ''); }
function bumpScore(name) {
  if (!name) return;
  var k = scoreKey();
  SCORES[k] = SCORES[k] || {};
  SCORES[k][name] = (SCORES[k][name] || 0) + 1;
  try { localStorage.setItem('fingers.scores', JSON.stringify(SCORES)); } catch (e) {}
}
function scoreRowsHtml(winnerName) {
  var s = SCORES[scoreKey()] || {};
  var names = Object.keys(s).sort(function (a, b) { return s[b] - s[a]; });
  if (!names.length) return '';
  return '<div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#8f88a8;font-weight:800;margin-top:12px">Tonight</div>' +
    '<div class="end-rows">' + names.slice(0, 5).map(function (n) {
      return '<div class="end-row"><span class="end-dot" style="background:' + (n === winnerName ? '#ffd166' : '#6b6386') + '"></span>' +
        '<span class="end-pn">' + escText(n) + '</span><span class="end-pv">' + s[n] + (s[n] === 1 ? ' win' : ' wins') + '</span></div>';
    }).join('') + '</div>';
}
function playerByPid(pid) {
  return (S.state && S.state.players || []).filter(function (p) { return p.id === pid; })[0] || null;
}
function endHeadHtml(o) {
  var p = o.facePid ? playerByPid(o.facePid) : null;
  var face = p ? '<div class="end-face end-winner">' + avatarImg(p) + '</div>' : '';
  return '<div class="end-head pop-in">' + face +
    '<div><div class="end-kicker">' + escText(o.kicker || 'Winner') + '</div>' +
    '<div class="end-name">' + escText(o.name) + '</div>' +
    '<div class="end-sub">' + escText(o.sub || '') + '</div></div></div>';
}
function bumpScoreOnce(key, name) {
  if (!name) return;
  if (!S.scoreOnce) S.scoreOnce = {};
  if (S.scoreOnce[key]) return;
  S.scoreOnce[key] = 1;
  bumpScore(name);
}
function endScreen(o) {
  var rows = (o.rows || []).length
    ? '<div class="end-rows">' + o.rows.map(function (r) {
        return '<div class="end-row"><span class="end-dot" style="background:' + (r.colour || '#6b6386') + '"></span>' +
          '<span class="end-pn">' + escText(r.name) + '</span><span class="end-pv">' + escText(String(r.value)) + '</span></div>';
      }).join('') + '</div>'
    : '';
  return endHeadHtml(o) +
    rows + scoreRowsHtml(o.scoreName || o.name) +
    '<div style="display:flex;gap:8px;margin-top:12px">' +
      '<button class="btn primary" id="' + o.rematchId + '" style="flex:1">' + (o.rematchLabel || 'Rematch') + '</button>' +
      '<button class="btn ghost" id="anotherGame" style="flex:1">Another game</button></div>';
}
document.addEventListener('click', function (ev) {
  if (ev.target && ev.target.id === 'anotherGame') { leaveToHome(); }
});

// ---- beyti: lebanese property board ------------------------------------
// 40 squares, the floor of an old Lebanese house: painted cement tiles in dark grout
var PROP_GC = { Beirut: '#B23A6F', Matn: '#2F7D6B', Keserwan: '#C2571A', South: '#8A6A00', Chouf: '#5B4B8A', Bekaa: '#4F7A28', North: '#1F6FB2', Akkar: '#8C3B2E' };
// one palette for every game, so a player's colour is the same everywhere
var SEAT_C = { red: '#FF4D5E', amber: '#FFB020', teal: '#2DD4BF', violet: '#9B6BFF' };
var PROP_SC = SEAT_C;
var PROP_INK = '#221C35';
var PROP_N = 40, PROP_SIDE = 10, PROP_TILE = 32, PROP_STEP = 33, PROP_GRID = 362, PROP_ZOOM_MAX = 2.6;
// one stroke language: 24x24, stroke only, round caps and joins
var PROP_ICONS = {
  start: '<circle cx="7" cy="12" r="4"/><path d="M11 12h10M17 12v4M21 12v3"/>',
  sarraf: '<path d="M4 7h16v10H4zM8 12h.01M12 12h4M7 15h4M15 9h3"/>',
  moulida: '<path d="M4 10h10v7H4zM14 12h3l3 3v2h-6M6 17v2M12 17v2M7 10V7h4v3"/>',
  taxi: '<path d="M5 16V9l2-3h10l2 3v7M5 16h14M7 16v2M17 16v2M8 9h8"/><circle cx="8" cy="13" r="1"/><circle cx="16" cy="13" r="1"/>',
  fibre: '<path d="M4 20c0-6 4-10 8-10s8 4 8 10M8 20c0-4 2-6 4-6s4 2 4 6"/><circle cx="12" cy="20" r="1.2"/>',
  baladiye: '<path d="M4 20V9l8-4 8 4v11M4 20h16M9 20v-6h6v6"/>',
  service: '<path d="M4 16V8a2 2 0 0 1 2-2h9l4 4v6M4 16h15M7 16v2M17 16v2M8 10h4"/>',
  '2at3a': '<path d="M13 3 6 13h5l-1 8 8-11h-5z"/>',
  powercut: '<path d="M13 3 6 13h5l-1 8 8-11h-5z"/>',
  dark: '<path d="M13 3 6 13h5l-1 8 8-11h-5z"/>',
  hamra: '<path d="M5 10h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 11h1a2.5 2.5 0 0 1 0 5h-1M9 3v3M13 3v3"/>',
  achrafie: '<path d="M3 20v-8a3 3 0 0 1 6 0v8M9 12a3 3 0 0 1 6 0v8M15 12a3 3 0 0 1 6 0v8M9 12v8M2 20h20M3 6l9-3 9 3"/>',
  verdun: '<path d="M5 8h14l-1 13H6zM9 11V7a3 3 0 0 1 6 0v4"/>',
  gemmayzeh: '<path d="M3 21h3v-3h3v-3h3V9h3V5h5M3 21h18"/>',
  kaslik: '<path d="M11 3v12M11 4l8 11h-8M8 8l-4 7h4M3 18h18l-3 3H6z"/>',
  jounieh: '<path d="M2 7l20-4M12 5v6M7 11h10v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2zM7 15h10"/>',
  faraya: '<path d="M2 20L9 5l4.5 9L16 10l6 10zM6 11.5l3 2 3-2"/>',
  jeita: '<path d="M3 21c0-7 4-12 9-12s9 5 9 12M6 21c0-4.5 2.7-8 6-8s6 3.5 6 8M12 13V9M9 9l3-3 3 3M2 21h20"/>',
  nabatieh: '<path d="M2 21l5-9h10l5 9zM7 12V5h3v3h4V5h3v7"/>',
  sour: '<path d="M5 17V6h14v11M3 6h18M9 17v-4a3 3 0 0 1 6 0v4M2 21q2.5-3 5 0t5 0 5 0 5 0"/>',
  saida: '<path d="M3 16V6h3v3h1V6h3v10M10 12h5M15 16V9h5v7M2 20q2.5-3 5 0t5 0 5 0 5 0"/>',
  jezzine: '<path d="M7 3h10M8 3v10M16 3v10M6 13c0 4.5 2.4 8 6 8s6-3.5 6-8M12 13v8M3 21h18"/>',
  bteddine: '<path d="M4 14h16c0 3-3 4-8 4s-8-1-8-4zM12 18v3M7 21h10M12 14V5M12 5c-3 0-5 2-5 5M12 5c3 0 5 2 5 5"/>',
  deirqamar: '<circle cx="18" cy="5.5" r="3"/><path d="M3 21v-9l6-5 6 5v9zM7 21v-4a2 2 0 0 1 4 0v4"/>',
  aley: '<path d="M12 21V10M12 16l-4-5M12 15l3-4M3 11c0-4 4-7 9-7s9 3 9 7zM8 21h8"/>',
  barouk: '<path d="M12 3v18M12 7 7 12h3.5L6 17h12l-4.5-5H17zM8 21h8"/>',
  chtaura: '<path d="M8 3h8v3H8zM9 6l-3 4v9a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-9l-3-4M6 13h12"/>',
  zahle: '<circle cx="7" cy="10" r="2.5"/><circle cx="12" cy="10" r="2.5"/><circle cx="17" cy="10" r="2.5"/><circle cx="9.5" cy="14.5" r="2.5"/><circle cx="14.5" cy="14.5" r="2.5"/><circle cx="12" cy="19" r="2.5"/><path d="M12 7.5V4q3 0 5-2"/>',
  baalbek: '<path d="M3 3h18v4H3zM6 7v13M12 7v13M18 7v13M3 20h18"/>',
  anjar: '<path d="M3 21V12h4v9M17 21V12h4v9M9 21v-6a3 3 0 0 1 6 0v6M2 21h20M3 12h4M17 12h4"/>',
  batroun: '<path d="M5 19c-3-3-1-9 3-11.5 2.5-1.5 5-1 7-2.5 2-1 4.5 1 3.5 3.5-1 2 0 4-2 7-2.5 4-7 5.5-9.5 3.5M5 19l-2 2"/>',
  byblos: '<path d="M5 20V5h3v3h2.5V5h3v3H16V5h3v15M3 20h18M10 20v-4a2 2 0 0 1 4 0v4"/>',
  ehden: '<path d="M2 21l7-11 4 6 3-4 6 9zM6 21v-3.5h3V21"/>',
  tripoli: '<path d="M8 21V9h8v12M7 9l5-6 5 6M5 21h14"/><circle cx="12" cy="13.5" r="1.8"/>',
  mahatta: '<rect x="4" y="5" width="16" height="11" rx="3"/><path d="M4 11h16M8 19l-2 2M16 19l2 2M9 8h6M12 5v6"/>',
  marfa: '<circle cx="12" cy="5" r="2"/><path d="M12 7v13M5 13a7 7 0 0 0 14 0M3 13h4M17 13h4"/>',
  matar: '<path d="M12 3c1 0 1.5 1 1.5 2v4l7.5 4.5v2L13.5 13v5l2.5 2v1.5L12 20l-4 1.5V20l2.5-2v-5L3 15.5v-2L10.5 9V5c0-1 .5-2 1.5-2z"/>',
  cola: '<rect x="3" y="5" width="18" height="11" rx="2"/><path d="M3 11h18M7 16v2M17 16v2M6 8h4M14 8h4"/>',
  kahraba: '<path d="M8 21 12 3l4 18M6 9h12M7 14h10M9 21h6"/>',
  mai: '<path d="M12 3c3.5 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2.5-6 6-10z"/>',
  mazout: '<path d="M4 11h11v8H4zM6 19v2M13 19v2M12 11V6a2 2 0 0 1 2-2h6M8 15h3"/>',
  jomrok: '<path d="M3 8h18v11H3zM3 12h18M9 8v11M15 8v11M7 5h10"/>',
  mostashfa: '<path d="M4 21V9l8-5 8 5v12M2 21h20M10 21v-5h4v5M12 8v5M9.5 10.5h5"/>',
roumieh: '<path d="M4 5h16v14H4zM9 5v14M15 5v14"/>',
  generatorshop: '<path d="M4 8h9v9H4zM13 11h3l3 3v3h-6M7 8V5h4v3M6 19h.01M14 19h.01"/>',
  wasta: '<path d="M3 12l4-4 5 3 5-3 4 4M7 12v5h10v-5"/>',
  zahmeh: '<path d="M4 15h16M6 15V9h4l2 3h6v3M8 15v2M16 15v2"/>',
  broummana: '<path d="M3 19l6-9 4 5 3-4 5 8z"/>',
  beitmeri: '<path d="M4 12l8-6 8 6M6 12v7h12v-7M10 19v-4h4v4"/>',
  baabdat: '<path d="M5 19V9l7-4 7 4v10M9 19v-5h6v5"/>',
  halba: '<path d="M12 3l4 6h-2l4 6H6l4-6H8zM12 15v5"/>',
  qoubaiyat: '<path d="M12 3l3 5h-2l4 6H7l4-6H9zM12 14v6"/>',
  hermel: '<path d="M4 20V8l8-4 8 4v12M8 20v-6h8v6"/>',
  deirkamar: '<path d="M5 20V10l7-5 7 5v10M9 20v-5h6v5M12 3v2"/>',
  zahle: '<path d="M3 19h18M6 19v-5l4-4 3 3 5-6v12"/>',
  
  sobhiye: '<path d="M7 9h8l1.5 11H5.5zM15 11h2.5a2.5 2.5 0 0 1 0 5H15M9 5h4v4"/>',
  hazz: '<circle cx="9.4" cy="9.4" r="3"/><circle cx="14.6" cy="9.4" r="3"/><circle cx="9.4" cy="14.6" r="3"/><circle cx="14.6" cy="14.6" r="3"/><path d="M12 16.5V21"/>',
  chorta: '<path d="M3 9c3-6 15-6 18 0l-2 5H5zM5 14v3h14v-3M7 17c1 5 9 5 10 0"/><circle cx="12" cy="9.5" r="1.2"/>',
  roumieh: '<path d="M8 7l4-5 4 5M4 7h16v14H4zM9 7v14M15 7v14"/>',
  istiraha: '<path d="M7 3h10v9H7zM4 14h16M7 14l-2 7M17 14l2 7M10 6v3M14 6v3"/>'
};
// tokens: one Lebanese object per player, solid silhouette on a player-colour disc
var PROP_TOKENS = {
  red: '<path d="M8 8h6l1.3 11H6.7z"/><rect x="9.6" y="4.6" width="2.8" height="3.2" rx="1"/><path d="M14 10.6h2.4a2.3 2.3 0 0 1 0 4.6H14z"/>',
  amber: '<path d="M12 4.6c2.6 0 4.3 2.7 4.3 5.4V16a3 3 0 0 1-3 3h-2.6a3 3 0 0 1-3-3V10c0-2.7 1.7-5.4 4.3-5.4z"/><path d="M8.4 9 5.8 7.6 8.2 6.4z"/>',
  teal: '<ellipse cx="12" cy="15" rx="4.8" ry="5.2"/><rect x="11" y="3.2" width="2" height="7.4" rx="1"/><rect x="9.9" y="2.2" width="4.2" height="2" rx="1"/>',
  violet: '<path d="M12 6.4c3.8 0 6.4 2.8 6.4 6.4 0 3.8-2.8 6.2-6.4 6.2s-6.4-2.4-6.4-6.2c0-3.6 2.6-6.4 6.4-6.4z"/><path d="M9.6 6.6 10.4 3.2l1.6 1.5L12 2l1.9 2.7 1.7-1.5.8 3.4z"/>'
};
var propWasOver = false, propScored = false, lastPropDice = 1, lastPropDice2 = [1, 1];
var PROP_BUSY = false, PROP_PENDING = null, PROP_SIG = '', PROP_TOK_PREV = null, PROP_CASH = {}, PROP_DICE_SPIN = false, PROP_POSTING = false;
var PROP_VIEW = { z: 1, x: 0, y: 0 }, PROP_PTRS = {}, PROP_PINCH0 = null;
function propIconKey(name) { return String(name || '').toLowerCase().replace(/[^a-z]/g, ''); }
function propIcon(name) {
  var d = PROP_ICONS[propIconKey(name)];
  if (!d) return '';
  return '<svg class="prop-ico" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
}
function propCell(i) {
  var s = PROP_SIDE;
  if (i <= s) return [0, s - i];
  if (i <= 2 * s) return [i - s, 0];
  if (i <= 3 * s) return [s, i - 2 * s];
  return [4 * s - i, s];
}
function propFitScale() {
  var wrap = $('propBoardWrap');
  var w = wrap ? (wrap.clientWidth || 0) : 0;
  return Math.min(1, w ? w / 374 : 1) || 1;
}
function propApplyView() {
  var wrap = $('propBoardWrap'), board = $('propBoard');
  if (!wrap || !board) return;
  var fit = propFitScale();
  var base = 374 * fit;
  var disp = base * PROP_VIEW.z;
  PROP_VIEW.x = Math.min(0, Math.max(base - disp, PROP_VIEW.x));
  PROP_VIEW.y = Math.min(0, Math.max(base - disp, PROP_VIEW.y));
  board.style.transform = 'translate(' + PROP_VIEW.x.toFixed(1) + 'px,' + PROP_VIEW.y.toFixed(1) + 'px) scale(' + (fit * PROP_VIEW.z).toFixed(3) + ')';
  wrap.style.height = base + 'px';
  wrap.style.touchAction = PROP_VIEW.z > 1 ? 'none' : 'pan-y';
  var lvl = $('propZoomLvl');
  if (lvl) lvl.textContent = (Math.round(PROP_VIEW.z * 10) / 10).toFixed(1).replace(/\.0$/, '') + '\u00d7';
}
function propSetZoom(z) {
  var fit = propFitScale(), base = 374 * fit;
  z = Math.max(1, Math.min(PROP_ZOOM_MAX, z));
  var g = (S.state && S.state.prop) || {};
  var seats = g.seats || [];
  var seat = seats.filter(function (s) { return s.pid === S.playerId; })[0] ||
             seats.filter(function (s) { return s.pid === g.turnPid; })[0] || seats[0];
  if (seat && typeof seat.pos === 'number') {
    var c = propCell(seat.pos);
    var tx = c[0] * PROP_STEP + PROP_TILE / 2;
    var ty = c[1] * PROP_STEP + PROP_TILE / 2;
    PROP_VIEW.z = z;
    PROP_VIEW.x = base / 2 - tx * z;
    PROP_VIEW.y = base / 2 - ty * z;
    propApplyView();
    return;
  }
  var cx = (base / 2 - PROP_VIEW.x) / PROP_VIEW.z;
  var cy = (base / 2 - PROP_VIEW.y) / PROP_VIEW.z;
  PROP_VIEW.z = z;
  PROP_VIEW.x = base / 2 - cx * z;
  PROP_VIEW.y = base / 2 - cy * z;
  propApplyView();
}
function propRosette() {
  return '<svg class="prop-ros" viewBox="0 0 296 296" aria-hidden="true"><defs><pattern id="propRos" width="74" height="74" patternUnits="userSpaceOnUse">' +
    '<g fill="none" stroke="#EDE4CF" stroke-width="1.5" opacity=".07">' +
    '<circle cx="37" cy="37" r="17"/><circle cx="37" cy="37" r="8"/>' +
    '<path d="M37 3v68M3 37h68"/>' +
    '<path d="M37 20c9 0 17 8 17 17s-8 17-17 17-17-8-17-17 8-17 17-17"/>' +
    '</g></pattern></defs><rect width="296" height="296" fill="url(#propRos)"/></svg>';
}
function propFitNames(root) {
  if (!root || !root.querySelectorAll) return;
  var els = root.querySelectorAll('#propBoard .prop-nm');
  for (var i = 0; i < els.length; i++) {
    var el = els[i], txt = String(el.textContent || '');
    var guard = 0, fs = 9;
    // a name wraps only at a space; a single word shrinks instead of being cut
    if (txt.indexOf(' ') > -1) {
      el.style.whiteSpace = 'normal';
    } else {
      el.style.whiteSpace = 'nowrap';
      el.style.left = '0px';
      el.style.right = '0px';
    }
    el.style.fontSize = fs + 'px';
    while (fs > 5.5 && (el.scrollWidth > el.clientWidth + 0.5 || el.scrollHeight > el.clientHeight + 0.5) && guard++ < 16) {
      fs = Math.round((fs - 0.25) * 100) / 100;
      el.style.fontSize = fs + 'px';
    }
  }
}
function propTileHtml(t) {
  var rc = propCell(t.i);
  var gc = PROP_GC[t.group] || '#6B6580';
  var ownerCol = t.ownerColour ? PROP_SC[t.ownerColour] : '';
  var cls = 'prop-tile', art = '', fig = '', roof = '';
  var icon = propIcon(t.name);
  if (t.kind === 'corner') {
    cls += ' corner';
    art = '<div class="prop-corner-art">' + icon + '</div>';
    if (t.name === 'Start') fig = '+200';
    else if (t.name === '2at3a') fig = 'Dark';
  } else if (t.kind === 'p') {
    art = '<div class="prop-arch" style="background:' + gc + '">' + icon + '</div>';
    fig = t.owner ? (t.rentLabel || t.rentNow) : t.price;
  } else if (t.kind === 'st' || t.kind === 'ut') {
    cls += ' asset';
    art = '<div class="prop-arch" style="background:#221C35">' + icon + '</div>';
    fig = t.owner ? (t.rentLabel || t.rentNow) : t.price;
  } else {
    cls += ' side' + (t.kind === 'jail' ? ' chorta' : '');
    art = '<div class="prop-corner-art">' + (t.kind === 'jail' ? propIcon('roumieh') : icon) + '</div>';
    fig = t.amount ? '\u2212' + t.amount : (t.note ? '' : '');
  }
  if (ownerCol) {
    cls += ' owned' + (t.owner === S.playerId ? ' mine' : '');
    var chim = t.fullGroup ? '<rect x="18" y="0" width="3" height="4" fill="' + ownerCol + '" stroke="' + PROP_INK + '" stroke-width=".8"/>' : '';
    roof = '<svg class="prop-roof" viewBox="0 0 32 8" aria-hidden="true"><path d="M2 7 16 1 30 7Z" fill="' + ownerCol + '" stroke="' + PROP_INK + '" stroke-width=".8"/>' + chim + '</svg>';
  }
  var nm = '<div class="prop-nm">' + escText(propLabel(t)) + '</div>';
  if (t.gen) nm += '<div class="prop-gen" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M13 3 6 13h5l-1 8 8-11h-5z"/></svg></div>';
  var ownStyle = ownerCol ? ';box-shadow:inset 0 0 0 3px ' + ownerCol + ',inset 0 1px 0 rgba(255,255,255,.6),0 1px 0 rgba(0,0,0,.35)' : '';
  return '<div class="' + cls + '" data-prop="' + t.i + '" style="grid-column:' + (rc[0] + 1) + ';grid-row:' + (rc[1] + 1) + ownStyle + '">' +
    roof + art + nm + '</div>';
}
var PROP_AR = {
  'Start': 'البداية', 'Hamra': 'الحمرا', 'Achrafie': 'الأشرفية', 'Sobhiye': 'صبحيّة',
  'Gemmayzeh': 'الجميزة', 'Mazout': 'المازوت', 'Broummana': 'برمانا', 'Beit Meri': 'بيت مري',
  'Baabdat': 'بعبدات', 'Roumieh': 'الرومية', 'Jounieh': 'جونية', 'Kaslik': 'كسليك',
  'Zahmeh': 'الزحمة', 'Faraya': 'فاريا', 'Sarraf': 'الصرّاف', 'Saida': 'صيدا', 'Sour': 'صور',
  'Jezzine': 'جزين', 'Mostashfa': 'المستشفى', 'Aley': 'عاليه', 'Barouk': 'باروك',
  'Moulida': 'المولّدة', 'Deir Qamar': 'دير القمر', 'Generator shop': 'محل المولّدة',
  'Chtaura': 'شتورا', 'Zahle': 'زحلة', 'Wasta': 'واسطة', 'Baalbek': 'بعلبك',
  'Baladiye': 'البلدية', 'Byblos': 'جبيل', 'Ehden': 'إهدن', 'Fibre': 'الفايبر',
  'Tripoli': 'طرابلس', 'Halba': 'حلبا', 'Qoubaiyat': 'القبيات', 'Jomrok': 'الجمرك', 'Hermel': 'الهرمل'
};
// the board keeps its own log on the server in English; the Arabic board says the same things in Arabic
var PROP_LOG_AR = [
  [/^(.+) drew Sobhiye: (.+?)( \((\+?-?\d+)\))?$/, '$1 سحب صبحيّة: $2$3'],
  [/^(.+) drew Hazz: (.+?)( \((\+?-?\d+)\))?$/, '$1 سحب حظ: $2$3'],
  [/^(.+) drew Wasta: (.+)$/, '$1 سحب واسطة: $2'],
  [/^(.+) moved to (.+)\.$/, '$1 مشي ل$2.'],
  [/^(.+) is stuck in Zahmeh traffic\. The next roll is halved\.$/, '$1 وقع بالزحمة. الرمية الجاية بتنصّف.'],
  [/^(.+) called in a favour and the (.+) fee is cancelled\.$/, '$1 استعمل واسطة و$2 بلا رسوم.'],
  [/^(.+) paid (\d+) at (.+)\.$/, '$1 دفع $2 بـ$3.'],
  [/^(.+) hit a power cut and is sitting in the dark for 2 turns\.$/, '$1 عليه قطع كهربا وقاعد بالعتمة لـ2 أدوار.'],
  [/^(.+) landed on (.+) and paid (\d+)\.$/, '$1 وقف ع$2 ودفع $3.'],
  [/^(.+) stopped at the generator shop, but has no place without one\.$/, '$1 وقف عند محل المولّدة، بس ما عندو بيت بلا مولّدة.'],
  [/^(.+) cannot afford a generator \((\d+)\)\.$/, '$1 ما يقدر يشتري مولّدة ($2).'],
  [/^(.+) bought a generator for (.+) \((\d+)\)\. It charges double in a power cut\.$/, '$1 اشترى مولّدة لـ$2 ($3). بتضاعف الإيجار وقت القطع.'],
  [/^(.+) has a neighbour who wants to sell: (.+) drops to (\d+)\.$/, '$1 عندو جار بدو يبيع: $2 نزل لـ$3.'],
  [/^(.+) landed on (.+)\. Nobody owns it yet\. (\d+) to buy\.$/, '$1 وقف ع$2. فاضي، بـ$3.'],
  [/^(.+) landed on (.+) but cannot afford it\.$/, '$1 وقف ع$2 بس ما يقدر يشتري.'],
  [/^(.+) is the last one standing\.$/, '$1 آخر واحد واقف.'],
  [/^(.+) owes (\d+) and must raise it\.$/, '$1 عليه $2 ولازم يدبّرها.'],
  [/^(.+) paid (\d+)\.$/, '$1 دفع $2.'],
  [/^(.+) is bankrupt\. Everything goes to (.+)\.$/, '$1 أفلس. كل شي بيروح لـ $2.'],
  [/^(.+) is bankrupt and out of the game\.$/, '$1 أفلس وطلع من اللعبة.'],
  [/^Last round\. The fullest house takes it\.$/, 'آخر جولة. أكتر بيت معبّي بياخدها.'],
  [/^(.+) is out of cash\.$/, '$1 خلص مصريو.'],
  [/^(.+) lets a favour go: (.+)$/, '$1 خلّى واسطة تمشي: $2']
];
function propLogAr(text) {
  var out = String(text == null ? '' : text);
  if (LANG !== 'ar' || !out) return out;
  for (var i = 0; i < PROP_LOG_AR.length; i++) {
    var m = PROP_LOG_AR[i][0].exec(out);
    if (m) { out = PROP_LOG_AR[i][1].replace(/\$(\d)/g, function (_, n) { return m[Number(n)] || ''; }); break; }
  }
  var k;
  for (k in AR) { if (k.length > 9 && out.indexOf(k) >= 0) out = out.split(k).join(AR[k]); }
  for (k in PROP_AR) { if (out.indexOf(k) >= 0) out = out.split(k).join(PROP_AR[k]); }
  return out;
}
var PROP_GROUP_AR = { 'Beirut': 'بيروت', 'Matn': 'المتن', 'Keserwan': 'كسروان', 'South': 'الجنوب', 'Chouf': 'الشوف', 'Bekaa': 'البقاع', 'North': 'الشمال', 'Akkar': 'عكار' };
function propLabel(t) {
  if (!t) return '';
  if (LANG === 'ar' && PROP_AR[t.name]) return PROP_AR[t.name];
  return String(t.sn || t.name || '');
}
function propCentreHtml(g) {
  var line = (g.last || []).slice(-1)[0] || ccT('Roll to start.', 'ارمو الزهرة تا نبلّش.');
  var seat = (g.seats || []).filter(function (s) { return s.pid === g.turnPid; })[0];
  var t = seat ? (g.tiles || []).filter(function (x) { return x.i === seat.pos; })[0] : null;
  var here = '';
  if (g.phase === 'over') {
    var ranked = (g.seats || []).slice().sort(function (a, b) { return (b.net === undefined ? b.cash : b.net) - (a.net === undefined ? a.cash : a.net); });
    var win = ranked[0], second = ranked[1];
    var wnet = win ? (win.net === undefined ? win.cash : win.net) : 0;
    var snet = second ? (second.net === undefined ? second.cash : second.net) : 0;
    var busted = (g.seats || []).some(function (x) { return x.out; });
    here = '<div class="prop-here"><div class="ph-name">' + (win ? (win.pid === S.playerId ? ccT('You win', 'ربحت') : escText(win.name) + ccT(' wins', ' فاز')) : ccT('Game over', 'خلصت اللعبة')) + '</div>' +
      (second ? '<div class="ph-sub">' + ccT('by ' + (wnet - snet), 'بفارق ' + (wnet - snet)) + '</div>' +
        '<div class="ph-sub">' + escText(win.name) + ' ' + wnet + ' \u00b7 ' + escText(second.name) + ' ' + snet + '</div>' : '') +
      '<div class="ph-sub">' + (busted ? ccT('last one standing', 'آخر واحد واقف') : ccT('fullest house after ' + (g.roundLimit || 24) + ' rounds', 'أكتر بيت معبّي بعد ' + (g.roundLimit || 24) + ' جولة')) + '</div></div>';
  } else if (t) {
    var bits = [];
    if (g.phase === 'haggle' && g.haggle) {
      bits.push(g.haggle.to === S.playerId ? ccT('yours', 'إلك') : escText(g.haggle.toName));
      bits.push(g.haggle.rent + ccT(' rent', ' إيجار'));
    } else if (t.owner) {
      bits.push(t.owner === S.playerId ? ccT('yours', 'إلك') : escText(t.ownerName));
      if (t.rentNow) bits.push((t.rentLabel || t.rentNow) + ccT(' rent', ' إيجار'));
    } else if (t.price) bits.push(t.price);
    else if (t.amount) bits.push('\u2212' + t.amount);
    here = '<div class="prop-here"><div class="ph-name">' + escText(propLabel(t)) + '</div>' +
      (bits.length ? '<div class="ph-sub">' + escText(bits.join(' \u00b7 ')) + '</div>' : '') + '</div>';
  }
  // the centre carries the die and what just happened, not a copy of the square's own label
  var centreDie = (g.phase === 'over' || !lastPropDice2) ? '' :
    '<div class="prop-centre-die dicewrap">' + propDiceHTML(lastPropDice2) + '</div>';
  return '<div class="prop-centre">' + propRosette() +
    '<div class="prop-centre-in">' + (LANG === 'ar' ? '<div class="prop-logo-ar">\u0628\u064a\u062a\u064a</div>' : '<div class="prop-logo">BEYTI</div>') +
    (g.phase === 'over' ? here : centreDie) +
    (g.phase === 'over' ? '' : '<div class="prop-round">' + ccT('Round ' + Math.min((g.round || 0) + 1, g.roundLimit || 24) + ' of ' + (g.roundLimit || 24), 'الجولة ' + Math.min((g.round || 0) + 1, g.roundLimit || 24) + ' من ' + (g.roundLimit || 24)) + '</div>') + '</div></div>';
}
function propTokSize(n) { return n === 1 ? 11 : n === 2 ? 10 : 8; }
function propTokXY(i, n, slot) {
  var c = propCell(i), s = propTokSize(n);
  var cx = c[0] * PROP_STEP + PROP_TILE / 2 + (slot - (n - 1) / 2) * (s - 1);
  var cy = c[1] * PROP_STEP + 10;
  return { x: cx, y: cy, s: s };
}
function propTokenEl(seat, n, slot) {
  var p = propTokXY(seat.pos, n, slot);
  var el = document.createElement('div');
  el.className = 'prop-token' + (seat.pid === S.playerId ? ' me' : '');
  el.setAttribute('data-seat', seat.pid);
  el.style.width = p.s + 'px';
  el.style.height = p.s + 'px';
  el.style.transform = 'translate(' + (p.x - p.s / 2) + 'px,' + (p.y - p.s / 2) + 'px)';
  el.style.background = PROP_SC[seat.colour] || '#8A83A8';
  el.innerHTML = '<span class="prop-tok-in"><svg viewBox="0 0 24 24" aria-hidden="true">' + (PROP_TOKENS[seat.colour] || '') + '</svg></span>';
  return el;
}
function propPlaceToken(el, pos, n, slot, ms) {
  var p = propTokXY(pos, n, slot);
  el.style.width = p.s + 'px';
  el.style.height = p.s + 'px';
  el.style.transition = ms ? 'transform ' + ms + 'ms ease-out' : 'none';
  el.style.transform = 'translate(' + (p.x - p.s / 2) + 'px,' + (p.y - p.s / 2) + 'px)';
}
// 170ms a hop with a crouch, a take-off, an apex and a landing; 130ms once the move is long
function propHopToken(el, from, to, n, slot, onDone) {
  var steps = ((to - from) % PROP_N + PROP_N) % PROP_N;
  if (!steps) { propPlaceToken(el, to, n, slot); if (onDone) onDone(); return; }
  var ms = steps > 8 ? 130 : 170;
  var inner = el.querySelector('.prop-tok-in');
  var k = 0;
  el.style.zIndex = 9;
  (function step() {
    if (k >= steps) {
      el.style.zIndex = '';
      propPlaceToken(el, to, n, slot, 120);
      // the token lands on the square it stopped on, with a knock of its own
      if (steps > 0) { window.__knock = (window.__knock || 0) + 1; Sfx.wood(); }
      if (onDone) onDone();
      return;
    }
    k++;
    var tile = (from + k) % PROP_N;
    var p = propTokXY(tile, 1, 0);
    if (inner) {
      inner.style.animationDuration = ms + 'ms';
      inner.classList.remove('arc'); void inner.offsetWidth; inner.classList.add('arc');
    }
    el.style.transition = 'transform ' + ms + 'ms cubic-bezier(.35,0,.65,1)';
    el.style.transform = 'translate(' + (p.x - p.s / 2) + 'px,' + (p.y - p.s / 2) + 'px)';
    Sfx.hop(k);
    var tileEl = document.querySelector('.prop-tile[data-prop="' + tile + '"]');
    if (tileEl) { tileEl.classList.remove('dip'); void tileEl.offsetWidth; tileEl.classList.add('dip'); }
    setTimeout(step, ms);
  })();
}
function propPips(n) {
  var map = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  var on = map[n] || [], out = '';
  for (var i = 0; i < 9; i++) out += '<span class="pip' + (on.indexOf(i) > -1 ? ' on' : '') + (n === 1 && i === 4 ? ' star' : '') + '"></span>';
  return out;
}
function propMoneyRows(g) {
  var head = '<div style="display:flex;justify-content:space-between;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#8F88A8;font-weight:800;padding:0 2px 2px"><span>Player</span><span>Cash \u00b7 Net worth</span></div>';
  return head + (g.seats || []).map(function (s) {
    var net = s.net === undefined ? s.cash : s.net;
    return '<div class="prop-wrow" data-seat="' + s.pid + '">' +
      '<span class="end-dot" style="background:' + PROP_SC[s.colour] + '"></span>' +
      '<span class="end-pn">' + escText(s.name) + (s.pid === S.playerId ? ' (you)' : '') + (s.out ? ' \u00b7 out' : '') + (s.jail > 0 ? ' \u00b7 dark ' + s.jail : '') + '</span>' +
      '<span class="prop-cash">' + s.cash + '</span>' +
      '<span class="prop-net">' + net + '</span></div>';
  }).join('');
}
function propMoneyFx(g) {
  var CASH_MOVES = [];
  (g.seats || []).forEach(function (s) {
    var row = document.querySelector('.prop-wrow[data-seat="' + s.pid + '"]');
    if (!row) return;
    var netEl = row.querySelector('.prop-net');
    var cashEl = row.querySelector('.prop-cash');
    var now = s.net === undefined ? s.cash : s.net;
    var old = PROP_CASH[s.pid];
    if (cashEl) cashEl.textContent = s.cash;
    if (old === undefined) { PROP_CASH[s.pid] = { cash: s.cash, net: now }; return; }
    if (old.net !== now && netEl) {
      var d = now - old.net;
      var dur = Math.min(900, Math.max(300, Math.abs(d) * 4));
      var from = old.net, to = now, t0 = (window.performance && performance.now) ? performance.now() : Date.now();
      (function (el, a, b, ms) {
        function tick(t) {
          var k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
          el.textContent = Math.round(a + (b - a) * e);
          if (k < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      })(netEl, from, to, dur);
      var chip = document.createElement('span');
      chip.className = 'prop-chip';
      chip.style.color = d > 0 ? '#2DD4BF' : '#FF4D5E';
      chip.textContent = (d > 0 ? '+' : '\u2212') + Math.abs(d);
      row.appendChild(chip);
      setTimeout(function () { if (chip.parentNode) chip.parentNode.removeChild(chip); }, 950);
    }
    if (old.cash !== undefined && s.cash !== old.cash) CASH_MOVES.push({ pid: s.pid, d: s.cash - old.cash });
    PROP_CASH[s.pid] = { cash: s.cash, net: now };
  });
  if (CASH_MOVES.length) {
    var payer = CASH_MOVES.filter(function (m) { return m.d < 0; }).sort(function (a, b) { return a.d - b.d; })[0];
    var taker = CASH_MOVES.filter(function (m) { return m.d > 0; }).sort(function (a, b) { return b.d - a.d; })[0];
    if (payer && taker) propFlyCoins(payer.pid, taker.pid);
  }
}
function propFlyCoins(fromPid, toPid) {
  var a = document.querySelector('.prop-token[data-seat="' + fromPid + '"]');
  var b = document.querySelector('.prop-token[data-seat="' + toPid + '"]');
  if (!a || !b) return;
  var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
  var x0 = ra.left + ra.width / 2, y0 = ra.top + ra.height / 2;
  var x1 = rb.left + rb.width / 2, y1 = rb.top + rb.height / 2;
  for (var i = 0; i < 5; i++) {
    (function (k) {
      var c = document.createElement('div');
      c.className = 'prop-coin';
      c.textContent = '\u00a3';
      document.body.appendChild(c);
      c.style.left = (x0 - 7) + 'px';
      c.style.top = (y0 - 7) + 'px';
      var dx = x1 - x0, dy = y1 - y0;
      var lift = -34 - Math.random() * 18;
      setTimeout(function () {
        c.style.transition = 'transform 500ms cubic-bezier(.3,.7,.4,1), opacity 120ms linear 420ms';
        c.style.transform = 'translate(' + dx + 'px,' + (dy + lift) + 'px) scale(.9)';
        c.style.opacity = '0.15';
      }, k * 45);
      setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 700 + k * 45);
    })(i);
  }
}
function propPlaces(g) {
  var card = $('propPlacesCard'), box = $('propPlaces');
  if (!card || !box) return;
  var mine = (g.tiles || []).filter(function (t) { return t.kind === 'p' && t.owner === S.playerId; });
  card.classList.toggle('hidden', !mine.length);
  if (!mine.length) { box.innerHTML = ''; return; }
  var sig = mine.map(function (t) { return t.name + ':' + t.houses + ':' + (t.canBuild ? 1 : 0) + (t.canSell ? 1 : 0) + (t.mortgaged ? 'm' : '') + (t.canUnmortgage ? 'u' : ''); }).join('|') + '|' + LANG;
  if (box.getAttribute('data-sig') === sig) return;
  box.setAttribute('data-sig', sig);
  box.innerHTML = mine.map(function (t) {
    var h = t.houses || 0;
    var label = h >= 5 ? ccT('Hotel', '\u0641\u0646\u062f\u0642') : h ? ccT(h + (h === 1 ? ' house' : ' houses'), h + (h === 1 ? ' \u0628\u064a\u062a' : ' \u0628\u064a\u0648\u062a')) : ccT('No houses yet', '\u0628\u0644\u0627 \u0628\u064a\u0648\u062a \u0628\u0639\u062f');
    if (t.fullGroup) label += ' \u00b7 ' + ccT('whole group', '\u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629 \u0643\u0627\u0645\u0644\u0629');
    if (t.mortgaged) label = ccT('Mortgaged', '\u0645\u0631\u0647\u0648\u0646') + ' \u00b7 ' + t.unmortCost;
    return '<div style="display:flex;align-items:center;gap:8px">' +
      '<div style="flex:1;min-width:0">' +
      '<div style="font-size:13px;font-weight:700">' + escText(t.name) + '</div>' +
      '<div style="font-size:11px;color:#9a93b8">' + label + (t.canBuild || t.canSell ? ' \u00b7 ' + t.housePrice : '') + '</div></div>' +
      (t.canBuild ? '<button class="btn ghost pp-b" type="button" data-tile="' + escText(t.name) + '" data-dir="build" style="padding:8px 11px;font-size:12px">' + ccT('Build', '\u0628\u0646\u064a') + '</button>' : '') +
      (t.canSell ? '<button class="btn ghost pp-b" type="button" data-tile="' + escText(t.name) + '" data-dir="sell" style="padding:8px 11px;font-size:12px">' + ccT('Sell', '\u0628\u064a\u0639') + '</button>' : '') +
      (t.canMortgage ? '<button class="btn ghost pp-b" type="button" data-tile="' + escText(t.name) + '" data-dir="mortgage" style="padding:8px 11px;font-size:12px">' + ccT('Mortgage', '\u0631\u0647\u0646') + '</button>' : '') +
      (t.canUnmortgage ? '<button class="btn ghost pp-b" type="button" data-tile="' + escText(t.name) + '" data-dir="unmortgage" style="padding:8px 11px;font-size:12px">' + ccT('Buy back', '\u0627\u0633\u062a\u0631\u062c\u0639') + '</button>' : '') +
      '</div>';
  }).join('');
}
var TRADE_SEL = { give: {}, want: {} };
function propTrade(g) {
  var card = $('propTradeCard'), box = $('propTradeBody');
  if (!card || !box) return;
  var tiles = g.tiles || [];
  var mine = tiles.filter(function (t) { return t.owner === S.playerId && t.tradeable; });
  var theirs = tiles.filter(function (t) { return t.owner && t.owner !== S.playerId && t.tradeable; });
  var tr = g.trade;
  var live = g.phase !== 'over' && !g.debt;
  card.classList.toggle('hidden', !live || (!mine.length && !theirs.length && !tr));
  if (card.classList.contains('hidden')) { box.innerHTML = ''; return; }
  var sig = (tr ? 'T' + tr.n + (tr.mine ? 'me' : 'them') : 'B') + '|' + mine.map(function (t) { return t.name; }).join(',') + '|' + theirs.map(function (t) { return t.name; }).join(',') + '|' + LANG + '|' + Object.keys(TRADE_SEL.give).join(',') + '|' + Object.keys(TRADE_SEL.want).join(',');
  if (box.getAttribute('data-sig') === sig) return;
  box.setAttribute('data-sig', sig);
  if (tr) {
    var names = function (arr) { return arr.length ? arr.map(function (n) { return escText(n); }).join(', ') : ccT('nothing', '\u0648\u0644\u0627 \u0634\u064a'); };
    var line = (tr.mine ? escText(tr.fromName) + ' ' + ccT('offers', '\u0639\u0627\u0631\u0636') : ccT('Your offer:', '\u0639\u0631\u0636\u0643:')) +
      ' ' + names(tr.give) + (tr.cashGive ? ' + ' + tr.cashGive : '') + ' ' + ccT('for', '\u0645\u0642\u0627\u0628\u0644') + ' ' +
      names(tr.want) + (tr.cashWant ? ' + ' + tr.cashWant : '');
    box.innerHTML = '<div style="font-size:13px;line-height:1.4">' + line + '</div>' +
      (tr.mine
        ? '<div style="display:flex;gap:8px"><button class="btn primary grow" id="trAccept" type="button" style="padding:10px;font-size:13px">' + ccT('Accept', '\u0627\u0642\u0628\u0644') + '</button><button class="btn ghost grow" id="trDecline" type="button" style="padding:10px;font-size:13px">' + ccT('Decline', '\u0631\u0641\u0636') + '</button></div>'
        : '<button class="btn ghost" id="trCancel" type="button" style="padding:10px;font-size:13px">' + ccT('Take the offer back', '\u0627\u0633\u062d\u0628 \u0627\u0644\u0639\u0631\u0636') + '</button>');
    return;
  }
  var chips = function (list, key) {
    return list.map(function (t) {
      var on = !!TRADE_SEL[key][t.name];
      return '<button class="btn ghost tr-chip" type="button" data-key="' + key + '" data-name="' + escText(t.name) + '" style="padding:7px 10px;font-size:12px' + (on ? ';background:#7c3aed;border-color:#a78bfa;color:#fff' : '') + '">' + escText(t.name) + '</button>';
    }).join('');
  };
  box.innerHTML =
    '<div style="font-size:11px;color:#9a93b8;font-weight:700">' + ccT('You give', '\u062a\u0639\u0637\u064a') + '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (chips(mine, 'give') || '<span style="font-size:12px;color:#8f88a8">' + ccT('No streets to offer yet.', '\u0645\u0627 \u0641\u064a \u0634\u0648\u0627\u0631\u0639 \u062a\u0639\u0631\u0636\u0647\u0627 \u0628\u0639\u062f.') + '</span>') + '</div>' +
    '<div style="font-size:11px;color:#9a93b8;font-weight:700">' + ccT('You want', '\u062a\u0628\u062f\u064a \u062a\u0627\u062e\u062f') + '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (chips(theirs, 'want') || '<span style="font-size:12px;color:#8f88a8">' + ccT('They own nothing you can take yet.', '\u0645\u0627 \u0639\u0646\u062f\u0646 \u0634\u064a \u062a\u0627\u062e\u062f\u0648 \u0628\u0639\u062f.') + '</span>') + '</div>' +
    '<div style="display:flex;gap:8px;align-items:center">' +
    '<input id="trCashGive" type="number" inputmode="numeric" min="0" placeholder="' + ccT('cash you add', '\u0643\u0627\u0634 \u0645\u0646 \u0639\u0646\u062f\u0643') + '" style="flex:1;margin:0;padding:9px;font-size:13px">' +
    '<input id="trCashWant" type="number" inputmode="numeric" min="0" placeholder="' + ccT('cash you ask', '\u0643\u0627\u0634 \u0628\u062a\u0637\u0644\u0628') + '" style="flex:1;margin:0;padding:9px;font-size:13px">' +
    '</div>' +
    '<button class="btn primary" id="trSend" type="button" style="padding:11px;font-size:13px">' + ccT('Send the offer', '\u0627\u0628\u0639\u062a \u0627\u0644\u0639\u0631\u0636') + '</button>' +
    '<div style="font-size:11px;color:#8f88a8">' + ccT('Nothing moves until they accept.', '\u0645\u0627 \u0628\u064a\u062a\u062d\u0631\u0643 \u0634\u064a \u0644\u062d\u062f \u0645\u0627 \u064a\u0642\u0628\u0644.') + '</div>';
}
function propTradePost(action) {
  var body = { code: S.code, playerId: S.playerId, action: action };
  if (action === 'offer') {
    body.give = Object.keys(TRADE_SEL.give);
    body.want = Object.keys(TRADE_SEL.want);
    body.cashGive = Number(($('trCashGive') || {}).value || 0);
    body.cashWant = Number(($('trCashWant') || {}).value || 0);
  }
  post('/api/prop/trade', body).then(function (r) {
    if (!r.ok) { var m = $('propMsg'); if (m) m.textContent = (r.body && r.body.error) || 'Not now.'; }
    else if (action === 'offer') { TRADE_SEL = { give: {}, want: {} }; var b2 = $('propTradeBody'); if (b2) b2.setAttribute('data-sig', ''); }
  });
}
function renderProp(st) {
  var g = st.prop; if (!g) return;
  if (PROP_BUSY) { PROP_PENDING = st; return; }
  var board = $('propBoard');
  if (!board) return;
  var mine = g.turnPid === S.playerId;
  var sig = (g.tiles || []).map(function (t) { return (t.owner || '') + (t.ownerColour || '') + (t.fullGroup ? '1' : ''); }).join(',') + '|' + (g.round || 0) + '|' + ((g.last || []).slice(-1)[0] || '');
  if (sig !== PROP_SIG) {
    PROP_SIG = sig;
    var layer = $('propTokens');
    var html = '<div class="prop-grid">';
    (g.tiles || []).forEach(function (t) { html += propTileHtml(t); });
    html += propCentreHtml(g) + '</div>';
    board.innerHTML = html;
    propFitNames(board);
    if (!layer) { layer = document.createElement('div'); layer.className = 'prop-tokens'; layer.id = 'propTokens'; }
    board.appendChild(layer);
  }
  var cutEl = $('propCut');
  if (cutEl) {
    var cutTxt = g.cutNow ? ccT('Power cut this round: rent only from a generator.', 'قطع كهربا هالجولة: الإيجار بس من المولّدة.')
      : (g.cutNext ? ccT('Power cut next round.', 'قطع كهربا الجولة الجاية.') : '');
    cutEl.textContent = cutTxt;
    cutEl.classList.toggle('hidden', !cutTxt);
  }
  if (board) board.classList.remove('cut');
  propApplyView();
  var layer2 = $('propTokens');
  var seats = g.seats || [];
  var byPos = {}, slotOf = {};
  seats.forEach(function (s) { (byPos[s.pos] = byPos[s.pos] || []).push(s); });
  Object.keys(byPos).forEach(function (k) {
    byPos[k].forEach(function (s, idx) { slotOf[s.pid] = { n: byPos[k].length, slot: idx }; });
  });
  var prev = PROP_TOK_PREV || {};
  var moving = [];
  layer2.innerHTML = '';
  seats.forEach(function (s) {
    var sl = slotOf[s.pid] || { n: 1, slot: 0 };
    var el = propTokenEl(s, sl.n, sl.slot);
    layer2.appendChild(el);
    var was = prev[s.pid];
    if (was !== undefined && was !== s.pos) { propPlaceToken(el, was, sl.n, sl.slot); moving.push({ el: el, seat: s, from: was, sl: sl }); }
  });
  var here = {};
  seats.forEach(function (s) { if (!s.out) here[s.pos] = 1; });
  Array.prototype.forEach.call(board.querySelectorAll('.prop-tile'), function (el) {
    el.classList.toggle('here', !!here[Number(el.getAttribute('data-prop'))]);
  });
  if (moving.length) {
    PROP_BUSY = true;
    var left = moving.length;
    moving.forEach(function (m) {
      propHopToken(m.el, m.from, m.seat.pos, m.sl.n, m.sl.slot, function () {
        left--;
        if (left <= 0) {
          PROP_BUSY = false;
          var pend = PROP_PENDING;
          PROP_PENDING = null;
          if (pend) renderProp(pend);
        }
      });
    });
  }
  PROP_TOK_PREV = {};
  seats.forEach(function (s) { PROP_TOK_PREV[s.pid] = s.pos; });
  if (!PROP_DICE_SPIN) {
    $('propDice').innerHTML = propDiceHTML(g.dice2 || lastPropDice2);
    $('propDice').style.opacity = 1;
  }
  if (g.dice) lastPropDice = g.dice;
  if (g.dice2) lastPropDice2 = g.dice2;
  $('propDice').classList.toggle('hot', !!(mine && g.phase === 'roll'));
  $('propTurn').textContent = g.phase === 'over' ? 'Game over' : (mine ? 'Your turn' : (g.turnName || 'Next player') + "'s turn");
  $('propTurn').style.color = g.turnColour ? PROP_SC[g.turnColour] : '';
  var rawLine;
  if (g.phase === 'over') rawLine = g.winner ? escText(g.winnerName) + ' takes the board.' : 'Game over.';
  else if (g.debt) rawLine = g.debt.pid === S.playerId
    ? ccT('You owe ' + g.debt.amount + '. Mortgage or sell to cover it.', 'عليك ' + g.debt.amount + '. ارهن أو بيع تا تغطيها.')
    : escText(g.debt.name || 'The other player') + ccT(' owes ' + g.debt.amount + '.', ' عليه ' + g.debt.amount + '.');
  else if (g.phase === 'auction' && g.auction) rawLine = g.auction.mine
    ? ccT('Bid for ' + g.auction.name + ' \u00b7 highest ' + (g.auction.high || 0), 'زايد على ' + g.auction.name + ' \u00b7 الأعلى ' + (g.auction.high || 0))
    : escText(g.auction.byName || 'The table') + ccT(' leads ' + g.auction.name + ' at ' + (g.auction.high || 0), ' عم يزايد على ' + g.auction.name + ' ب' + (g.auction.high || 0));
  else if (mine && g.myJail > 0) rawLine = 'Roll a six for the power to come back, or pay ' + g.jailFee + ' for the generator.';
  else if (g.phase === 'buy' && mine) rawLine = 'Buy ' + escText(g.pendingName) + ' for ' + g.pendingPrice + '?';
  else rawLine = (g.last || []).slice(-1)[0] || (mine ? ccT('Tap the dice to roll.', '\u0643\u0628\u0648\u0633 \u0639\u0627\u0644\u0632\u0647\u0631 \u062a\u0627 \u062a\u0631\u0645\u064a.') : escText(g.turnName || 'The other player') + ' is rolling.');
  $('propLine').textContent = propLogAr(rawLine);
  var acts = '';
  if (g.phase === 'over') acts = '';
  else if (g.debt) acts = (g.debt.pid === S.playerId
    ? '<button class="btn primary" id="propBankrupt" style="flex:1;padding:11px;font-size:13px">' + ccT('Declare bankruptcy', 'أعلن إفلاسي') + '</button>'
    : '<div style="flex:1;text-align:center;font-size:12px;color:#fda4af">' + ccT('Waiting for the debt to be settled', 'ناطرين الدين يتسدد') + '</div>');
  else if (mine && g.myJail > 0) acts = '<div style="flex:1;text-align:center;font-size:12px;color:#fda4af">In the dark \u00b7 ' + g.myJail + (g.myJail === 1 ? ' turn' : ' turns') + ' left</div>';
  else if (mine && g.phase === 'roll') acts = '<button class="btn primary" id="propRoll" style="flex:1;padding:11px;font-size:14px">Roll the dice</button>';
  else if (mine && g.phase === 'buy') acts = '<div style="flex:1;text-align:center;font-size:12px;color:#ffd166">' + escText(g.pendingName) + ' \u00b7 ' + g.pendingPrice + ' on the table</div>';
  else if (g.phase === 'haggle' && g.haggle) acts = (mine
    ? '<button class="btn primary" id="propHaggle" style="flex:1;padding:11px;font-size:13px">Haggle: pay ' + Math.round(g.haggle.rent / 2) + ' or ' + Math.round(g.haggle.rent * 1.5) + '</button><button class="btn ghost" id="propPayRent" style="flex:1;padding:11px;font-size:13px">Pay ' + g.haggle.rent + '</button>'
    : '<div style="flex:1;text-align:center;font-size:12px;color:#ffd166">' + escText(g.haggle.name) + ' owes ' + g.haggle.rent + ' at ' + escText(g.haggle.tile) + '</div>');
  else if (g.phase === 'auction' && g.auction) acts = (g.auction.mine
    ? '<button class="btn primary" id="propBid" style="flex:1;padding:11px;font-size:13px">' + ccT('Bid ' + g.auction.min, 'زايد ' + g.auction.min) + '</button><button class="btn ghost" id="propBidPass" style="flex:1;padding:11px;font-size:13px">' + ccT('Out', 'انسحب') + '</button>'
    : '<div style="flex:1;text-align:center;font-size:12px;color:#ffd166">' + escText(g.auction.name) + ' \u00b7 ' + ccT('bidding now', 'عم يزايدوا') + '</div>');
  else acts = '<div style="flex:1;padding:11px;text-align:center;font-size:12px;color:#8f88a8">Waiting for ' + escText(g.turnName || 'the next player') + '</div>';
  $('propActions').innerHTML = acts;
  $('propScores').innerHTML = propMoneyRows(g);
  propPlaces(g);
  propTrade(g);
  propMoneyFx(g);
  var jailCard = $('propJail');
  var jailedMe = mine && g.myJail > 0 && g.phase !== 'over';
  jailCard.classList.toggle('hidden', !jailedMe);
  if (jailedMe) {
    jailCard.innerHTML = '<div class="end-head"><div class="end-medal" style="background:linear-gradient(160deg,#e11d48,#7f1d1d)"></div>' +
      '<div><div class="end-kicker">Power cut</div><div class="end-name">The power is out</div>' +
      '<div class="end-sub">' + g.myJail + (g.myJail === 1 ? ' turn' : ' turns') + ' in the dark \u00b7 a six brings it back, or pay ' + g.jailFee + '</div></div></div>' +
      '<div style="display:flex;gap:8px"><button class="btn primary" id="propPay" style="flex:1;padding:11px;font-size:13px">Pay ' + g.jailFee + '</button>' +
      '<button class="btn ghost" id="propRoll" style="flex:1;padding:11px;font-size:13px">Roll for a 6</button></div>' +
      '<div style="font-size:11px;color:#8f88a8">Wait ' + g.myJail + (g.myJail === 1 ? ' more turn' : ' more turns') + ' and you walk out automatically.</div>';
  }
  if (g.phase === 'over' && !propWasOver) { propWasOver = true; if (g.winner && g.winner !== S.playerId) Sfx.lose(); else { celebrate(); Sfx.win(); } }
  if (g.phase !== 'over') { propWasOver = false; propScored = false; }
  var end = $('propEnd');
  end.classList.toggle('hidden', g.phase !== 'over');
  end.style.cssText = g.phase === 'over'
    ? 'position:fixed;left:10px;right:10px;top:62px;max-height:calc(100vh - 76px);z-index:9200;overflow:auto;background:#1b1630;border:1px solid rgba(255,255,255,.16);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px;box-shadow:0 24px 70px rgba(0,0,0,.7)'
    : '';
  if (g.phase === 'over') {
    if (!propScored) { bumpScore(g.winnerName); propScored = true; }
    var ranked = (g.seats || []).slice().sort(function (a, b) { return (b.net === undefined ? b.cash : b.net) - (a.net === undefined ? a.cash : a.net); });
    var owned = function (pid) { return (g.tiles || []).filter(function (t) { return t.owner === pid; }).length; };
    var bustedEnd = (g.seats || []).some(function (x) { return x.out; });
    end.innerHTML = endScreen({
      facePid: g.winner,
      kicker: g.winner ? 'Winner' : 'Game over',
      name: g.winner ? (g.winner === S.playerId ? 'You own Beirut' : (g.winnerName || 'Nobody') + ' owns Beirut') : 'Nobody went furthest',
      sub: g.winner ? (bustedEnd ? ccT('Last one standing: everyone else ran out of cash.', 'آخر واحد واقف: الباقيين خلصت مصاريهم.') : ccT('Biggest house after ' + (g.roundLimit || 24) + ' rounds: cash plus what you own.', 'أكبر بيت بعد ' + (g.roundLimit || 24) + ' جولة: الكاش مع اللي بتملكو.')) : ccT('The round limit ran out.', 'خلصت الجولات.'),
      rows: ranked.map(function (s) {
        var n = (s.net === undefined ? s.cash : s.net);
        return { name: s.name + (s.pid === S.playerId ? ' (you)' : ''), colour: PROP_SC[s.colour], value: n + ' \u00b7 ' + owned(s.pid) + ' deeds' };
      }),
      rematchId: 'propAgain',
      scoreName: g.winnerName
    });
    var erows = end.querySelectorAll('.end-row');
    Array.prototype.forEach.call(erows, function (r) { r.style.opacity = '0'; r.style.transition = 'opacity .4s ease-out, transform .4s ease-out'; r.style.transform = 'translateY(6px)'; });
    Array.prototype.slice.call(erows).reverse().forEach(function (r, i) {
      setTimeout(function () { r.style.opacity = '1'; r.style.transform = 'translateY(0)'; }, 150 + i * 220);
    });
    var rbtn = document.getElementById('propAgain');
    if (rbtn) {
      rbtn.style.opacity = '0';
      rbtn.style.width = '100%';
      rbtn.style.flex = '0 0 100%';
      if (rbtn.parentNode) { rbtn.parentNode.style.flexWrap = 'wrap'; }
      setTimeout(function () { rbtn.style.transition = 'opacity .5s'; rbtn.style.opacity = '1'; }, 300 + erows.length * 220);
    }
  }
  propOverlays(g, mine);
}
function propDiceHTML(faces) {
  if (faces && faces.length === 1) return '<div class="dice prop-dice">' + propPips(faces[0]) + '</div>';
  var f = (faces && faces.length === 2) ? faces : [1, 1];
  return '<div class="dice prop-dice">' + propPips(f[0]) + '</div><div class="dice prop-dice">' + propPips(f[1]) + '</div>';
}
function diceFxStart(count) {
  diceFxStop();
  var n = count === 1 ? 1 : 2;
  var d = document.createElement('div');
  d.id = 'diceRollFx';
  d.innerHTML = '<div class="dice prop-dice big" id="fxA">' + propPips(1) + '</div>' +
    (n === 2 ? '<div class="dice prop-dice big" id="fxB">' + propPips(1) + '</div>' : '');
  document.body.appendChild(d);
  d._spin = setInterval(function () {
    var a = document.getElementById('fxA'), b = document.getElementById('fxB');
    if (a) a.innerHTML = propPips(1 + Math.floor(Math.random() * 6));
    if (b) b.innerHTML = propPips(1 + Math.floor(Math.random() * 6));
  }, 80);
}
function diceFxLand(faces) {
  var a = document.getElementById('fxA'), b = document.getElementById('fxB');
  var fx = document.getElementById('diceRollFx');
  if (fx && fx._spin) clearInterval(fx._spin);
  if (!a) return;
  a.innerHTML = propPips(faces[0]);
  a.classList.add('land');
  if (b && faces.length > 1) { b.innerHTML = propPips(faces[1]); b.classList.add('land'); }
}
function diceFxStop() {
  var fx = document.getElementById('diceRollFx');
  if (!fx) return;
  if (fx._spin) clearInterval(fx._spin);
  if (fx.parentNode) fx.parentNode.removeChild(fx);
}
function propRollSettle() {
  PROP_DICE_SPIN = false;
  PROP_POSTING = false;
  PROP_BUSY = false;
  var pend = PROP_PENDING;
  PROP_PENDING = null;
  if (pend) renderProp(pend);
}
function propRollNow() {
  if (PROP_POSTING) return;
  PROP_POSTING = true;
  PROP_BUSY = true;
  PROP_DICE_SPIN = true;
  Sfx.roll();
  diceFxStart();
  var guard = setTimeout(function () { diceFxStop(); propRollSettle(); }, 4000);
  post('/api/prop/roll', { code: S.code, playerId: S.playerId }).then(function (r) {
    var body = r.body || {};
    var faces = (body.dice2 && body.dice2.length === 2) ? body.dice2 : null;
    setTimeout(function () {
      clearTimeout(guard);
      var land = faces || [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
      diceFxLand(land);
      if (faces) lastPropDice2 = faces;
      if (body.dice) lastPropDice = body.dice;
      var dz = $('propDice');
      if (dz) { dz.innerHTML = propDiceHTML(lastPropDice2); dz.classList.remove('hot'); }
      var cd = document.querySelector('.prop-centre-die');
      if (cd) cd.innerHTML = propDiceHTML(lastPropDice2);
      $('propMsg').textContent = r.ok ? '' : (body.error || 'Not now.');
      setTimeout(diceFxStop, 520);
      setTimeout(propRollSettle, 300);
    }, 660);
  }).catch(function () { clearTimeout(guard); diceFxStop(); propRollSettle(); });
}
function propBidPost(extra, done) {
  if (PROP_POSTING) return;
  PROP_POSTING = true;
  var body = { code: S.code, playerId: S.playerId };
  Object.keys(extra || {}).forEach(function (k) { body[k] = extra[k]; });
  post('/api/prop/bid', body).then(function (r) {
    PROP_POSTING = false;
    $('propMsg').textContent = r.ok ? '' : ((r.body && r.body.error) || 'Not now.');
    if (r.ok && done) done(r.body || {});
  }).catch(function () { PROP_POSTING = false; });
}
function propPost(url, extra) {
  if (PROP_POSTING) return;
  PROP_POSTING = true;
  post(url, { code: S.code, playerId: S.playerId }).then(function (r) {
    PROP_POSTING = false;
    $('propMsg').textContent = r.ok ? '' : ((r.body && r.body.error) || 'Not now.');
    if (r.ok && extra) extra(r.body || {});
  });
}
document.addEventListener('click', function (ev) {
  var t = ev.target;
  if (!t) return;
  if (t.classList && t.classList.contains('reactbtn')) { var rr = t.getAttribute('data-react'); showReact({ pid: S.playerId, react: rr, n: 'me' + Date.now() }, true); post('/api/react', { code: S.code, playerId: S.playerId, react: rr }); var rbx = document.getElementById('reactBar'); if (rbx) rbx.classList.add('hidden'); return; }
  var dzTap = t.closest ? t.closest('.dicewrap') : null;
  if (dzTap) {
    var st = S.state || {};
    if (document.getElementById('propRoll')) propRollNow();
    else if (st.ludo && st.ludo.myTurn && st.ludo.phase !== 'over') { var lb = document.getElementById('ludoRoll'); if (lb) lb.click(); }
    else if (st.sl && st.sl.myTurn && st.sl.phase !== 'over') { var sb = document.getElementById('slRoll'); if (sb) sb.click(); }
    return;
  }
  var chip = t.closest ? t.closest('.tr-chip') : null;
  if (chip) {
    var key = chip.getAttribute('data-key'), nm = chip.getAttribute('data-name');
    if (TRADE_SEL[key][nm]) delete TRADE_SEL[key][nm]; else TRADE_SEL[key][nm] = 1;
    var bd = $('propTradeBody'); if (bd) bd.setAttribute('data-sig', '');
    if (S.state && S.state.prop) propTrade(S.state.prop);
    return;
  }
  if (t.id === 'trSend') { propTradePost('offer'); return; }
  if (t.id === 'trAccept') { propTradePost('accept'); return; }
  if (t.id === 'trDecline') { propTradePost('decline'); return; }
  if (t.id === 'trCancel') { propTradePost('cancel'); return; }
  var pb = t.closest ? t.closest('.pp-b') : null;
  if (pb) {
    var pdir = pb.getAttribute('data-dir');
    post(pdir === 'mortgage' || pdir === 'unmortgage' ? '/api/prop/mortgage' : '/api/prop/build', { code: S.code, playerId: S.playerId, tile: pb.getAttribute('data-tile'), dir: pdir }).then(function (r) {
      if (!r.ok) { var m = document.getElementById('propMsg'); if (m) m.textContent = (r.body && r.body.error) || 'Not now.'; }
      else { Sfx.coin(); }
    });
    return;
  }
  if (!t.id) { var owner = t.closest ? t.closest('[id]') : null; if (owner) t = owner; }
  if (!t.id) return;
  if (t.id === 'dareDone') { post('/api/dare/vote', { code: S.code, playerId: S.playerId, vote: 'done' }); return; }
  if (t.id === 'dareChick') { post('/api/dare/vote', { code: S.code, playerId: S.playerId, vote: 'chickened' }); return; }
  if (t.id === 'propRoll') { propRollNow(); return; }
  if (t.id === 'propBankrupt') {
    t.disabled = true;
    post('/api/prop/bankrupt', { code: S.code, playerId: S.playerId }).then(function (r) {
      if (!r || !r.ok) t.disabled = false;
    });
    return;
  }
  if (t.id === 'reactOpen') {
    var rb = document.getElementById('reactBar');
    if (rb) {
      rb.classList.toggle('hidden');
      clearTimeout(window.REACT_T);
      if (!rb.classList.contains('hidden')) window.REACT_T = setTimeout(function () { rb.classList.add('hidden'); }, 5000);
    }
    return;
  }
  if (t.id === 'propHaggle') { post('/api/prop/haggle', { code: S.code, playerId: S.playerId, roll: true }); return; }
  if (t.id === 'propPayRent') { post('/api/prop/haggle', { code: S.code, playerId: S.playerId, roll: false }); return; }
  if (t.id === 'propBuy') { propPost('/api/prop/buy', function () { Sfx.buy(); }); return; }
  if (t.id === 'propPass') { propPost('/api/prop/pass', function () { Sfx.tap(); }); return; }
  if (t.id === 'propPay') { propPost('/api/prop/pay', function () { Sfx.rent(); }); return; }
  if (t.id === 'propAgain') { post('/api/prop/next', { code: S.code, playerId: S.playerId }); return; }
  if (t.id === 'propZoomIn') { propSetZoom(PROP_VIEW.z * 1.35); return; }
  if (t.id === 'propZoomOut') { propSetZoom(PROP_VIEW.z / 1.35); return; }
});
// pinch to zoom, drag to pan once zoomed in
(function () {
  var wrap = $('propBoardWrap');
  if (!wrap) return;
  wrap.addEventListener('pointerdown', function (e) {
    PROP_PTRS[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (Object.keys(PROP_PTRS).length === 2) {
      var p = Object.keys(PROP_PTRS).map(function (k) { return PROP_PTRS[k]; });
      PROP_PINCH0 = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), z: PROP_VIEW.z };
    }
  });
  wrap.addEventListener('pointermove', function (e) {
    if (!PROP_PTRS[e.pointerId]) return;
    var prev = PROP_PTRS[e.pointerId];
    PROP_PTRS[e.pointerId] = { x: e.clientX, y: e.clientY };
    var n = Object.keys(PROP_PTRS).length;
    if (n === 1 && PROP_VIEW.z > 1) {
      PROP_VIEW.x += e.clientX - prev.x;
      PROP_VIEW.y += e.clientY - prev.y;
      propApplyView();
    } else if (n === 2 && PROP_PINCH0) {
      var p = Object.keys(PROP_PTRS).map(function (k) { return PROP_PTRS[k]; });
      var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (PROP_PINCH0.d > 8) propSetZoom(PROP_PINCH0.z * d / PROP_PINCH0.d);
    }
  });
  function up(e) {
    delete PROP_PTRS[e.pointerId];
    if (Object.keys(PROP_PTRS).length < 2) PROP_PINCH0 = null;
  }
  wrap.addEventListener('pointerup', up);
  wrap.addEventListener('pointercancel', up);
})();
window.addEventListener('resize', propApplyView);
// ---- beyti overlays: buy sheet, tile card, drawn card, jail door ---------
var PROP_SHEET_KEY = '', PROP_CARD_AT = 0, PROP_DOOR_AT = 0, PROP_CARD_TIMER = 0, PROP_DOOR_TIMER = 0;
function propTileByPos(g, pos) { return (g.tiles || []).filter(function (t) { return t.i === pos; })[0] || null; }
function propGroupChips(g, t) {
  if (!t.group) return '';
  var sibs = (g.tiles || []).filter(function (x) { return x.group === t.group; });
  return '<div class="ps-chips">' + sibs.map(function (x) {
    var col = x.ownerColour ? PROP_SC[x.ownerColour] : '';
    return '<span class="ps-chip">' + (col ? '<i style="background:' + col + '"></i>' : '') + escText(x.name) + '</span>';
  }).join('') + '</div>';
}
function propSheetHtml(g, t, mode) {
  var gc = t.group ? (PROP_GC[t.group] || '#221C35') : '#221C35';
  var ownerCol = t.ownerColour ? PROP_SC[t.ownerColour] : '';
  var rows = '';
  var groupName = (t.group && LANG === 'ar' && PROP_GROUP_AR[t.group]) ? PROP_GROUP_AR[t.group] : t.group || (t.kind === 'st' ? 'Station' : t.kind === 'ut' ? 'Utility' : t.kind === 'tax' ? 'Tax' : t.kind === 'hospital' ? 'Hospital' : t.kind === 'card' ? 'Sobhiye' : t.kind === 'card2' ? ccT('Hazz', '\u062d\u0638') : t.kind === 'fee' ? 'Fee' : t.kind === 'powercut' ? 'Power cut' : 'Corner');
  if (mode === 'buy') {
    var mySeat = (g.seats || []).filter(function (s) { return s.pid === S.playerId; })[0];
    rows += '<div class="ps-row"><span>Price</span><b>' + (g.pendingPrice || t.price) + '</b></div>';
    rows += '<div class="ps-row"><span>Rent you collect</span><b>' + (t.rentLabel || t.rentNow || t.rent || 0) + '</b></div>';
    if (mySeat) rows += '<div class="ps-row small"><span>Your cash</span><b>' + mySeat.cash + '</b></div>';
    if (t.group) rows += '<div class="ps-row small"><span>Rent with the whole group</span><b>' + ((t.rent || 0) * 2) + '</b></div>';
    if (t.kind === 'st') rows += '<div class="ps-row small"><span>With 2 or 3 stations</span><b>50 · 100</b></div>';
    if (t.kind === 'ut') rows += '<div class="ps-row small"><span>One, both utilities</span><b>4x · 10x dice</b></div>';
  } else {
    rows += '<div class="ps-row"><span>Owner</span><b>' + (t.owner ? (t.owner === S.playerId ? 'Yours' : escText(t.ownerName)) : 'Not owned') + '</b></div>';
    rows += '<div class="ps-row"><span>' + (t.owner ? 'Rent now' : 'Price') + '</span><b>' + (t.owner ? (t.rentLabel || t.rentNow || t.rent || 0) : (t.price || t.amount || 0)) + '</b></div>';
    if (t.group) rows += '<div class="ps-row small"><span>Rent with the whole group</span><b>' + ((t.rent || 0) * 2) + '</b></div>';
    if (t.kind === 'st') rows += '<div class="ps-row small"><span>With 2 or 3 stations</span><b>50 · 100</b></div>';
    if (t.kind === 'ut') rows += '<div class="ps-row small"><span>One, both utilities</span><b>4x · 10x dice</b></div>';
  }
  var foot = mode === 'buy'
    ? 'If others land here, they pay you ' + (t.rentLabel || t.rentNow || t.rent || 0) + '.'
    : (t.owner ? (t.owner === S.playerId ? 'Counts ' + (t.price || 0) + ' toward your score.' : 'Land here and you pay ' + (t.rentLabel || t.rentNow || t.rent || 0) + '.') : 'Nobody owns it yet.');
  return '<div class="ps-card">' +
    '<div class="ps-head" style="background:' + gc + '">' + propIcon(t.kind === 'jail' ? 'roumieh' : t.name) + '</div>' +
    '<div class="ps-body"><div class="ps-name">' + escText(t.name) + '</div>' +
    '<div class="ps-sub">' + escText(groupName) + (ownerCol ? ' \u00b7 ' + (t.owner === S.playerId ? 'yours' : escText(t.ownerName)) : '') + '</div>' +
    '<div class="ps-rows">' + rows + '</div>' +
    (t.group ? propGroupChips(g, t) : '') +
    '<div class="ps-foot">' + escText(foot) + '</div></div>' +
    (mode === 'buy'
      ? '<button class="ps-buy" id="psBuy">Buy for ' + (g.pendingPrice || t.price) + '</button><button class="ps-pass" id="psPass">Pass</button>'
      : '<button class="ps-pass" id="psClose">Close</button>') +
    '</div>';
}
function propShowSheet(html) {
  var el = $('propSheet');
  if (!el) return;
  el.innerHTML = html;
  el.classList.remove('hidden');
}
function propHideSheet() {
  var el = $('propSheet');
  if (el && !el.classList.contains('hidden')) { el.classList.add('hidden'); el.innerHTML = ''; }
}
function propCardFx(g) {
  var c = g.card;
  if (!c || !c.at || c.at === PROP_CARD_AT) return;
  PROP_CARD_AT = c.at;
  var el = $('propCardFx');
  if (!el) return;
  var sob = c.deck === 'sob', hazz = c.deck === 'hazz';
  el.innerHTML = '<div class="pc-card">' +
    '<div class="pc-top" style="background:' + (hazz ? '#1F6B4A' : sob ? '#B23A6F' : '#221C35') + '">' + propIcon(hazz ? 'hazz' : sob ? 'sobhiye' : 'chorta') + '</div>' +
    '<div class="pc-deck">' + (hazz ? ccT('Hazz', '\u062d\u0638') : sob ? ccT('Sobhiye', '\u0635\u0628\u062d\u064a\u0629') : ccT('Wasta', '\u0648\u0627\u0633\u0637\u0629')) + (c.name ? ' \u00b7 ' + escText(c.name) : '') + '</div>' +
    '<div class="pc-txt">' + escText(LANG === 'ar' && c.text_ar ? c.text_ar : c.text) + '</div>' +
    '<div class="pc-num">' + (c.held ? 'Held \u00b7 use it when you need it' : (c.delta ? (c.delta > 0 ? '+' : '\u2212') + Math.abs(c.delta) : 'No money moves')) + '</div>' +
    '</div>';
  el.classList.remove('hidden');
  el.onclick = function () { el.classList.add('hidden'); el.innerHTML = ''; };
  clearTimeout(PROP_CARD_TIMER);
  PROP_CARD_TIMER = setTimeout(function () { el.classList.add('hidden'); el.innerHTML = ''; }, 3400);
}
function propDoorFx(g) {
  var d = g.door;
  var el = $('propDoor');
  if (!el || !d || !d.at || d.at === PROP_DOOR_AT) return;
  PROP_DOOR_AT = d.at;
  var bars = '';
  for (var i = 0; i < 7; i++) bars += '<i style="left:' + (i * 14.2) + '%;animation-delay:' + (i * 40) + 'ms"></i>';
  el.innerHTML = bars;
  el.classList.remove('hidden');
  el.classList.toggle('open', d.mode === 'out');
  clearTimeout(PROP_DOOR_TIMER);
  PROP_DOOR_TIMER = setTimeout(function () { el.classList.add('hidden'); el.innerHTML = ''; }, 1500);
}
function propOverlays(g, mine) {
  propCardFx(g);
  propDoorFx(g);
  if (g.phase === 'buy' && mine && g.pending !== null) {
    var key = 'buy:' + g.pending + ':' + (g.pendingPrice || 0);
    if (key !== PROP_SHEET_KEY) {
      PROP_SHEET_KEY = key;
      var t = propTileByPos(g, g.pending);
      if (t) propShowSheet(propSheetHtml(g, t, 'buy'));
    }
  } else if (PROP_SHEET_KEY.indexOf('buy:') === 0) {
    PROP_SHEET_KEY = '';
    propHideSheet();
  }
  var jail = $('propJail');
  if (jail && !jail.classList.contains('hidden') && (g.myHeld || []).some(function (c) { return c.k === 'cousin'; }) && !$('propCousin')) {
    var b = document.createElement('button');
    b.className = 'btn ghost';
    b.id = 'propCousin';
    b.style.cssText = 'width:100%;padding:11px;font-size:13px;margin-top:6px';
    b.textContent = 'Call your cousin at the station';
    jail.appendChild(b);
  }
}
document.addEventListener('click', function (ev) {
  var t = ev.target;
  if (!t) return;
  if (t.id === 'psBuy') { propHideSheet(); propPost('/api/prop/buy', function () { Sfx.buy(); }); return; }
  if (t.id === 'psPass') { propHideSheet(); propPost('/api/prop/pass', function () { Sfx.tap(); }); return; }
  if (t.id === 'propBid') { propBidPost({ amount: (S.prop && S.prop.auction ? S.prop.auction.min : 10) }, function () { Sfx.coin(); }); return; }
  if (t.id === 'propBidPass') { propBidPost({ pass: true }, function () { Sfx.tap(); }); return; }
  if (t.id === 'psClose') { PROP_SHEET_KEY = ''; propHideSheet(); return; }
  if (t.id === 'propCousin') { propPost('/api/prop/card', function () { Sfx.coin(); }); return; }
  if (t.id === 'propSheet') { if (PROP_SHEET_KEY.indexOf('tile:') === 0) { PROP_SHEET_KEY = ''; propHideSheet(); } return; }
  var tile = t.closest ? t.closest('.prop-tile') : null;
  if (tile) {
    var g = S.state && S.state.prop;
    if (!g) return;
    var i = Number(tile.getAttribute('data-prop'));
    var tt = propTileByPos(g, i);
    if (!tt) return;
    PROP_SHEET_KEY = 'tile:' + i;
    propShowSheet(propSheetHtml(g, tt, 'owned'));
  }
});
// ---- four in a row -----------------------------------------------------
// four in a row plays in the original red and yellow, whatever the seat palette says
var C4_C = { red: '#E23636', amber: '#F2C400', teal: '#2DD4BF', violet: '#9B6BFF' };
function renderC4(st) {
  var g = st.c4; if (!g) return;
  var mine = g.turnPid === S.playerId;
  var wrap = $('c4Board');
  var html = '<div class="c4-cols">';
  var mySeat = (g.seats || []).filter(function (s) { return s.pid === S.playerId; })[0];
  var myInk = mySeat ? (C4_C[mySeat.colour] || '#f6f4ff') : '#f6f4ff';
  for (var c = 0; c < 7; c++) {
    var free = false;
    for (var r = 0; r < 6; r++) if (!g.board[r][c]) { free = true; break; }
    var fullCol = !free;
    // the arrows are drawn in the colour of whoever is to move, so the board says whose turn it is
    var arrowCol = (mine && g.phase !== 'over' && !fullCol) ? myInk : '';
    html += '<button class="c4-col' + (fullCol ? ' c4-full' : '') + '" data-c4col="' + c + '" data-full="' + (fullCol ? '1' : '0') + '" ' + (mine && g.phase !== 'over' ? '' : 'disabled') + ' style="color:' + arrowCol + '" aria-label="' + (fullCol ? 'column ' + (c + 1) + ' is full' : 'drop in column ' + (c + 1)) + '">' +
      '<span class="c4-arrow"></span></button>';
  }
  html += '</div><div class="c4-grid">';
  for (var r2 = 0; r2 < 6; r2++) {
    for (var c2 = 0; c2 < 7; c2++) {
      var who = g.board[r2][c2];
      var win = false;
      if (g.line) g.line.forEach(function (p) { if (p[0] === r2 && p[1] === c2) win = true; });
      var cellBg = who ? 'transparent' : 'radial-gradient(circle at 50% 26%, rgba(0,0,0,.6) 0%, rgba(18,12,30,.9) 58%, rgba(255,255,255,.055) 100%)';
      var cellShadow = who ? 'none' : 'inset 0 4px 7px rgba(0,0,0,.7), inset 0 -2px 0 rgba(255,255,255,.09), 0 1px 0 rgba(255,255,255,.05)';
      // a won board keeps the four lit and dims everything else, so the line reads with the result card up
      var cls = 'c4-cell' + (win ? ' win' : '') + (g.line && !win ? ' dim' : '');
      var disc = who ? '<span class="c4-disc" style="background:' + C4_C[who] + '"></span>' : '';
      html += '<div class="' + cls + '" style="background:' + cellBg + ';box-shadow:' + cellShadow + '">' + disc + '</div>';
    }
  }
  html += '</div>';
  wrap.innerHTML = html;
  var cells = wrap.querySelectorAll('.c4-grid .c4-cell');
  var prevB = null;
  if (c4PrevBoard) { try { prevB = JSON.parse(c4PrevBoard); } catch (e) { prevB = null; } }
  if (prevB && cells.length === 42) {
    var cellH = cells[0].getBoundingClientRect().height || 42;
    for (var rr = 0; rr < 6; rr++) {
      for (var cc = 0; cc < 7; cc++) {
        if (g.board[rr][cc] && !(prevB[rr] && prevB[rr][cc])) {
          var cel = cells[rr * 7 + cc];
          if (!cel) continue;
          var dsc = cel.querySelector('.c4-disc');
          if (!dsc) continue;
          dsc.style.setProperty('--from', (-(rr + 1) * (cellH + 6)) + 'px');
          dsc.classList.add('drop');
        }
      }
    }
  }
  c4PrevBoard = JSON.stringify(g.board);
  $('c4Turn').textContent = g.phase === 'over' ? ccT('Game over', 'خلصنا') : (mine ? ccT('Your turn', 'دورك') : ccT(g.turnName + "'s turn", 'دور ' + g.turnName));
  $('c4Turn').style.color = g.turnColour ? C4_C[g.turnColour] : '';
  $('c4Line').textContent = g.phase === 'over'
    ? (g.winnerName
      ? ccT(g.winnerName + ' got four in a row.', g.winnerName + ' عمل أربعة ع خط.')
      : ccT('Full board, nobody got four. A draw.', 'اللوحة امتلت، وما حدا عمل أربعة. تعادل.'))
    : (mine ? ccT('Tap a column to drop your disc.', 'دوس ع عمود تا تنزّل قرصك.') : ccT('Waiting for ' + g.turnName + '.', 'ناطرين ' + g.turnName + '.'));
  $('c4Scores').innerHTML = (g.seats || []).map(function (s) {
    return '<div style="display:flex;align-items:center;gap:6px;font-size:12px;padding:2px 0"><span style="width:10px;height:10px;border-radius:50%;background:' + C4_C[s.colour] + ';display:inline-block"></span><span>' + escText(s.name) + (s.pid === S.playerId ? ' (you)' : '') + (s.bot ? '<span class="botmk">BOT</span>' : '') + '</span></div>';
  }).join('');
  if (g.phase === 'over' && !c4WasOver) { c4WasOver = true; if (g.winner && g.winner !== S.playerId) Sfx.lose(); else celebrate(); }
  if (g.phase !== 'over') c4WasOver = false;
  var end = $('c4End');
  end.classList.toggle('hidden', g.phase !== 'over');
  if (g.phase === 'over') {
    if (!c4Scored) { bumpScore(g.winnerName); c4Scored = true; }
    end.innerHTML = endScreen({
      facePid: g.winner,
      kicker: g.winner ? 'Winner' : 'Draw',
      name: g.winner ? (g.winner === S.playerId ? 'You win' : (g.winnerName || 'Nobody') + ' wins') : 'Nobody got four',
      sub: g.winner ? 'Four in a row.' : 'The board filled up.',
      rows: (g.seats || []).map(function (s) {
        var n = 0;
        for (var r3 = 0; r3 < 6; r3++) for (var c3 = 0; c3 < 7; c3++) if (g.board[r3][c3] === s.colour) n++;
        return { name: s.name, colour: C4_C[s.colour], value: n + (n === 1 ? ' disc' : ' discs') };
      }),
      rematchId: 'c4Again',
      scoreName: g.winnerName
    });
  }
}
// hover or touch on a column shows the disc you would drop there
['pointerover', 'touchstart'].forEach(function (evName) {
  document.addEventListener(evName, function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-c4col]') : null;
    if (!t || t.disabled || t.getAttribute('data-full') === '1') return;
    [].forEach.call(document.querySelectorAll('.c4-col.c4-aim'), function (b) { if (b !== t) b.classList.remove('c4-aim'); });
    t.classList.add('c4-aim');
  }, true);
});
document.addEventListener('pointerout', function (ev) {
  var t = ev.target && ev.target.closest ? ev.target.closest('[data-c4col]') : null;
  if (t) t.classList.remove('c4-aim');
}, true);
document.addEventListener('click', function (ev) {
  var t = ev.target && ev.target.closest ? ev.target.closest('[data-c4col]') : null;
  if (t) t.classList.remove('c4-aim');
  if (t) {
    Sfx.move();
    if (t.getAttribute('data-full') === '1') { $('c4Msg').textContent = ccT('That column is full. Pick another one.', 'هالعمود معبّي. اختار غيرو.'); return; }
    post('/api/c4/drop', { code: S.code, playerId: S.playerId, col: Number(t.getAttribute('data-c4col')) }).then(function (r) {
      if (!r.ok) $('c4Msg').textContent = (r.body && r.body.error) || 'Not now.';
      else $('c4Msg').textContent = '';
    });
    return;
  }
  if (ev.target && ev.target.id === 'c4Again') { post('/api/c4/next', { code: S.code, playerId: S.playerId }); }
});

// ---- snakes and ladders -------------------------------------------------
var SL_C = SEAT_C;
var slBuilt = false, SL_PREV = null;
function slCellXY(n) {
  var row = Math.floor((n - 1) / 10);
  var col = (n - 1) % 10;
  if (row % 2 === 1) col = 9 - col;
  return { x: col, y: 9 - row };
}
function slCenter(n) {
  var p = slCellXY(n);
  return { x: (p.x + 0.5) * 10, y: (p.y + 0.5) * 10 };
}
function slSnakePath(from, to) {
  // a wavy body from the head square down to the tail square
  var a = slCenter(from), b = slCenter(to);
  var dx = b.x - a.x, dy = b.y - a.y;
  var len = Math.sqrt(dx * dx + dy * dy) || 1;
  var nx = -dy / len, ny = dx / len;
  var amp = Math.min(3.4, 1.4 + len / 22);
  var pts = [];
  var steps = 18;
  for (var i = 0; i <= steps; i++) {
    var t = i / steps;
    var wave = Math.sin(t * Math.PI * 2.6) * amp * Math.sin(Math.PI * Math.min(1, t * 1.15));
    pts.push([a.x + dx * t + nx * wave, a.y + dy * t + ny * wave]);
  }
  var d = 'M' + pts[0][0].toFixed(2) + ' ' + pts[0][1].toFixed(2);
  for (var k = 1; k < pts.length; k++) d += ' L' + pts[k][0].toFixed(2) + ' ' + pts[k][1].toFixed(2);
  var angle = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) * 180 / Math.PI;
  return { d: d, head: pts[0], angle: angle, tail: pts[pts.length - 1] };
}
function slSnakeSvg(from, to) {
  var s = slSnakePath(from, to);
  var hx = s.head[0], hy = s.head[1];
  var tongue = '<g transform="translate(' + hx.toFixed(2) + ',' + hy.toFixed(2) + ') rotate(' + (s.angle + 180).toFixed(1) + ')">' +
    '<line x1="1.6" y1="0" x2="4.2" y2="0" stroke="#a78bfa" stroke-width=".45" stroke-linecap="round"/>' +
    '<line x1="4.2" y1="0" x2="5.6" y2="-1" stroke="#a78bfa" stroke-width=".4" stroke-linecap="round"/>' +
    '<line x1="4.2" y1="0" x2="5.6" y2="1" stroke="#a78bfa" stroke-width=".4" stroke-linecap="round"/>' +
    '<ellipse cx="0" cy="0" rx="2.1" ry="1.55" fill="#8b5cf6" stroke="#4c1d95" stroke-width=".4"/>' +
    '<circle cx=".55" cy="-.55" r=".34" fill="#fff"/><circle cx=".55" cy=".55" r=".34" fill="#fff"/>' +
    '<circle cx=".62" cy="-.55" r=".16" fill="#111"/><circle cx=".62" cy=".55" r=".16" fill="#111"/>' +
    '</g>';
  return '<path d="' + s.d + '" fill="none" stroke="#4c1d95" stroke-width="2.1" stroke-linecap="round" opacity=".55"/>' +
    '<path d="' + s.d + '" fill="none" stroke="#a78bfa" stroke-width="1.15" stroke-linecap="round" stroke-dasharray="2.4 1.6" opacity=".95"/>' +
    tongue;
}
function slLadderSvg(from, to) {
  var a = slCenter(from), b = slCenter(to);
  var dx = b.x - a.x, dy = b.y - a.y;
  var len = Math.sqrt(dx * dx + dy * dy) || 1;
  var ux = dx / len, uy = dy / len;
  var nx = -uy, ny = ux;
  var w = 2.1;
  var ax = a.x + nx * w, ay = a.y + ny * w, bx = b.x + nx * w, by = b.y + ny * w;
  var cx = a.x - nx * w, cy = a.y - ny * w, dx2 = b.x - nx * w, dy2 = b.y - ny * w;
  var out = '<line x1="' + ax.toFixed(2) + '" y1="' + ay.toFixed(2) + '" x2="' + bx.toFixed(2) + '" y2="' + by.toFixed(2) + '" stroke="#15803d" stroke-width="1.1" stroke-linecap="round"/>' +
    '<line x1="' + cx.toFixed(2) + '" y1="' + cy.toFixed(2) + '" x2="' + dx2.toFixed(2) + '" y2="' + dy2.toFixed(2) + '" stroke="#15803d" stroke-width="1.1" stroke-linecap="round"/>';
  var rungs = Math.max(2, Math.round(len / 3.4));
  for (var i = 1; i < rungs; i++) {
    var t = i / rungs;
    var px = a.x + dx * t, py = a.y + dy * t;
    out += '<line x1="' + (px + nx * w).toFixed(2) + '" y1="' + (py + ny * w).toFixed(2) + '" x2="' + (px - nx * w).toFixed(2) + '" y2="' + (py - ny * w).toFixed(2) + '" stroke="#22c55e" stroke-width=".85" stroke-linecap="round"/>';
  }
  return out;
}
var LUDO_CAPTURED = false;
function hopSteps(el, cells, ms, onDone) {
  if (!el || !cells.length) return;
  var i = 0;
  el.style.zIndex = 30;
  (function step() {
    if (i >= cells.length) {
      el.classList.remove('hop');
      el.style.zIndex = '';
      // the piece lands where it stopped, with a knock of its own, unless this
      // move sent someone home: a capture keeps its own sound and nothing after it
      if (!LUDO_CAPTURED) { window.__knock = (window.__knock || 0) + 1; Sfx.wood(); }
      LUDO_CAPTURED = false;
      if (onDone) onDone();
      return;
    }
    var c = cells[i++];
    el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
    el.style.transition = 'left ' + ms + 'ms linear, top ' + ms + 'ms linear';
    el.style.left = c.left;
    el.style.top = c.top;
    Sfx.hop(i);
    setTimeout(step, ms);
  })();
}
function hopSlToken(el, from, to, last, pid) {
  var cells = [];
  var head = (last && last.pid === pid && last.dice) ? Math.min(100, from + last.dice) : to;
  var step = head >= from ? 1 : -1;
  for (var n = from + step; step > 0 ? n <= head : n >= head; n += step) {
    var c = slCellXY(n);
    cells.push({ left: ((c.x + 0.5) * 10) + '%', top: ((c.y + 0.5) * 10) + '%' });
  }
  if (to !== head) { var f = slCellXY(to); cells.push({ left: ((f.x + 0.5) * 10) + '%', top: ((f.y + 0.5) * 10) + '%' }); }
  if (!cells.length) return;
  el.style.transition = 'none';
  var a = slCellXY(from);
  el.style.left = ((a.x + 0.5) * 10) + '%';
  el.style.top = ((a.y + 0.5) * 10) + '%';
  void el.offsetWidth;
  hopSteps(el, cells, 150);
}
function slBuildBoard(g) {
  var board = $('slBoard');
  var art = '';
  Object.keys(g.ladders || {}).forEach(function (a) { art += slLadderSvg(Number(a), g.ladders[a]); });
  Object.keys(g.snakes || {}).forEach(function (a) { art += slSnakeSvg(Number(a), g.snakes[a]); });
  var svg = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1">' + art + '</svg>';
  var cells = '';
  for (var n = 1; n <= 100; n++) {
    var p = slCellXY(n);
    var cls = 'sl-cell' + (n % 2 ? '' : ' alt');
    if (n === 100) cls += ' finish';
    var mark = '';
    if ((g.spikes || []).indexOf(n) > -1) { mark = '\u25B2'; cls += ' spike'; }
    else if ((g.bouncers || []).indexOf(n) > -1) { mark = '\u25BC'; cls += ' bounce'; }
    else if ((g.traps || []).indexOf(n) > -1) { mark = '\u25A0'; cls += ' trap'; }
    else if (g.powerAt && g.powerAt[n]) { mark = '\u2605'; cls += ' power'; }
    cells += '<div class="' + cls + '" style="left:' + (p.x * 10) + '%;top:' + (p.y * 10) + '%">' + (mark ? '<b style="font-size:9px">' + mark + '</b>' : '') + n + '</div>';
  }
  board.innerHTML = svg + cells;
  slBuilt = true;
}
function renderSl(st) {
  var g = st.sl; if (!g) return;
  var prevSl = flipTake('#slBoard .sl-token', 'data-key');
  var wasSlOver = slWasOver;
  var prevPos = SL_PREV || {};
  slBuildBoard(g);
  var board = $('slBoard');
  var olds = board.querySelectorAll('.sl-token');
  for (var i = 0; i < olds.length; i++) olds[i].remove();
  var stack = {}, tokEls = {};
  (g.players || []).forEach(function (p) {
    var cell = slCellXY(Math.max(1, p.pos || 1));
    var key = p.pos;
    stack[key] = stack[key] || 0;
    var n = stack[key]++;
    var el = document.createElement('div');
    el.className = 'sl-token';
    el.setAttribute('data-key', p.pid);
    el.style.left = ((cell.x + 0.5) * 10) + '%';
    el.style.top = ((cell.y + 0.5) * 10) + '%';
    el.style.background = SL_C[p.colour];
    el.style.marginLeft = (n * 3) + 'px';
    el.style.zIndex = 5 + n;
    board.appendChild(el);
    tokEls[p.pid] = el;
  });
  if (SL_PREV) {
    var jumped = null;
    (g.players || []).forEach(function (p) {
      var el = tokEls[p.pid], was = prevPos[p.pid];
      if (!el || was === undefined || was === p.pos) return;
      if (!jumped && Math.abs(p.pos - was) > 6) jumped = p.pos > was ? 'ladder' : 'snake';
      hopSlToken(el, was, p.pos, g.last, p.pid);
    });
    if (jumped === 'ladder') Sfx.ladder();
    else if (jumped === 'snake') Sfx.snake();
  }
  SL_PREV = {};
  (g.players || []).forEach(function (p) { SL_PREV[p.pid] = p.pos; });
  if (g.dice) lastSlDice = g.dice;
  if (g.dice2) lastSlDice2 = g.dice2;
  $('slDice').innerHTML = propDiceHTML(g.dice2 || lastSlDice2);
  $('slDice').style.opacity = 1;
  $('slDice').classList.toggle('hot', !!(g.turnPid === S.playerId && g.phase !== 'over'));
  if (g.phase === 'over' && !wasSlOver) { slWasOver = true; if (g.winner && g.winner !== S.playerId) Sfx.lose(); else celebrate(); }
  if (g.phase !== 'over') slWasOver = false;
  var mine = g.turnPid === S.playerId;
  $('slTurn').textContent = g.phase === 'over' ? 'Game over' : (mine ? 'Your turn' : g.turnName + "'s turn");
  $('slTurn').style.color = g.turnColour ? SL_C[g.turnColour] : '';
  var last = g.last;
  $('slLine').textContent = g.phase === 'over'
    ? (g.winnerName ? ccT(g.winnerName + ' reached 100.', g.winnerName + ' وصل ١٠٠.') : ccT('Game over.', 'خلصنا.'))
    : (mine ? ccT('Roll the die. Ladders take you up, snakes take you down, and overshooting 100 bounces you back.', '\u0627\u0631\u0645\u064a \u0627\u0644\u0632\u0647\u0631. \u0627\u0644\u0633\u0644\u0627\u0644\u0645 \u0628\u062a\u0637\u0644\u0651\u0639\u0643 \u0641\u0648\u0642\u060c \u0648\u0627\u0644\u062d\u064a\u0627\u062a \u0628\u062a\u0646\u0632\u0651\u0644\u0643 \u062a\u062d\u062a\u060c \u0648\u0625\u0630\u0627 \u0632\u0627\u062f \u0639\u0646 \u0661\u0660\u0660 \u0628\u062a\u0631\u062c\u0639 \u0644\u0648\u0631\u0627.') : ccT('Waiting for ' + g.turnName + '.', '\u0646\u0627\u0637\u0631\u064a\u0646 ' + g.turnName + '.'))
      + (last && last.move === 'ladder' ? ccT(' Someone climbed a ladder.', ' \u062d\u062f\u0627 \u0637\u0644\u0639 \u0633\u0644\u0645.') : last && last.move === 'snake' ? ccT(' Someone slid down a snake.', ' \u062d\u062f\u0627 \u0646\u0632\u0644 \u062d\u064a\u0651\u0629.') : '');
  $('slScores').innerHTML = (g.players || []).map(function (p) {
    return '<div style="display:flex;align-items:center;gap:6px;font-size:12px;padding:2px 0"><span style="width:10px;height:10px;border-radius:50%;background:' + SL_C[p.colour] + ';display:inline-block"></span><span style="flex:1">' + escText(p.name) + (p.pid === S.playerId ? ' (you)' : '') + (p.bot ? '<span class="botmk">BOT</span>' : '') + '</span><span style="color:#ffd166;font-weight:800">' + (p.pos || 0) + '</span></div>';
  }).join('');
  $('slRoll').disabled = !(mine && g.phase !== 'over');
  $('slRoll').textContent = g.phase === 'over' ? ccT('New game', '\u0644\u0639\u0628\u0629 \u062c\u062f\u064a\u062f\u0629') : (mine ? ccT('Roll the die', '\u0627\u0631\u0645\u064a \u0627\u0644\u0632\u0647\u0631') : ccT('Waiting…', '\u0646\u0627\u0637\u0631\u2026'));
  var held = g.held || null;
  var hn = $('slHeld');
  if (hn) hn.textContent = held ? (ccT('Holding: ', 'معك: ') + (g.heldName || held)) : ccT('No power-up held', 'ما معك قوة');
  var usable = !!held && held !== 'shield' && g.canUse;
  var adv = held === 'advance';
  var bu = $('slUse');
  if (bu) { bu.classList.toggle('hidden', !(usable && !adv)); bu.textContent = ccT('Use ', 'استعمل ') + (g.heldName || ''); }
  [1, 2, 3].forEach(function (n) { var b = $('slUse' + n); if (b) b.classList.toggle('hidden', !(adv && usable)); });
  if (g.phase === 'over') $('slRoll').disabled = false;
  var end = $('slEnd');
  end.classList.toggle('hidden', g.phase !== 'over');
  if (g.phase === 'over') {
    if (!slScored) { bumpScore(g.winnerName); slScored = true; }
    var order = g.order || [];
    end.innerHTML = endScreen({
      facePid: g.winner,
      kicker: g.winner ? 'Winner' : 'Game over',
      name: g.winner === S.playerId ? ccT('You reached 100', 'وصلت ١٠٠') : ccT((g.winnerName || 'Nobody') + ' reached 100', (g.winnerName || 'ما حد') + ' وصل ١٠٠'),
      sub: order.length > 1 ? order.length + ' finished the climb.' : 'All the way up the board.',
      rows: order.map(function (n, i) { return { name: (i + 1) + '. ' + n, colour: i === 0 ? '#ffd166' : '#6b6386', value: i === 0 ? 'winner' : 'finished' }; }),
      rematchId: 'slAgain',
      scoreName: g.winnerName
    });
  }
}
document.addEventListener('click', function (ev) {
  if (ev.target && ev.target.id === 'slUse') { post('/api/sl/use', { code: S.code, playerId: S.playerId }).then(function () { Sfx.tap(); }); return; }
  if (ev.target && ev.target.id === 'hangWordGo') {
    var wi = $('hangWordIn');
    var val = (wi && wi.value || '').trim();
    if (val.length > 1) post('/api/hang/guess', { code: S.code, playerId: S.playerId, letter: val }).then(function (r) {
      if (r && r.ok && r.body) { if (r.body.hit) Sfx.hop(3); else { hangShake(); Sfx.wrong(); } }
      if (wi) wi.value = '';
    });
    return;
  }
  if (ev.target && /^slUse[123]$/.test(ev.target.id)) { post('/api/sl/use', { code: S.code, playerId: S.playerId, steps: Number(ev.target.id.slice(-1)) }).then(function () { Sfx.tap(); }); return; }
  if (ev.target && ev.target.id === 'slRoll') {
    var over = S.state && S.state.sl && S.state.sl.phase === 'over';
    Sfx.roll();
    if (over) { post('/api/sl/next', { code: S.code, playerId: S.playerId }); return; }
    diceFxStart(1);
    post('/api/sl/roll', { code: S.code, playerId: S.playerId }).then(function (r) {
      var body = r.body || {};
      var faces = (body.dice2 && body.dice2.length) ? body.dice2 : [body.dice || 1];
      diceFxLand(faces);
      lastSlDice2 = faces;
      if (body.dice) lastSlDice = body.dice;
      var sd = $('slDice'); if (sd) { sd.innerHTML = propDiceHTML(faces); sd.classList.remove('hot'); }
      setTimeout(diceFxStop, 520);
      if (!r.ok) $('slMsg').textContent = body.error || 'Not now.';
      else if (body.move === 'ladder') $('slMsg').textContent = ccT('Ladder up to ' + body.pos + '.', '\u0633\u0644\u0645 \u0641\u0648\u0642 \u0644\u0640 ' + body.pos + '.');
      else if (body.move === 'snake') $('slMsg').textContent = ccT('Snake down to ' + body.pos + '.', '\u062d\u064a\u0651\u0629 \u062a\u062d\u062a \u0644\u0640 ' + body.pos + '.');
      else if (body.move === 'bounce') $('slMsg').textContent = ccT('Too many. Bounced back to ' + body.pos + '.', '\u0632\u0627\u062f\u062a. \u0631\u062c\u0639\u062a \u0644\u0640 ' + body.pos + '.');
      else $('slMsg').textContent = '';
    }).catch(function () { diceFxStop(); });
    return;
  }
  if (ev.target && ev.target.id === 'slAgain') { post('/api/sl/next', { code: S.code, playerId: S.playerId }); }
  if (ev.target && ev.target.id === 'ludoQuickBtn') { post('/api/ludo/quick', { code: S.code, playerId: S.playerId, on: !(S.state && S.state.ludo && S.state.ludo.quick) }); }
});

// ---- ludo --------------------------------------------------------------
var LUDO_C = SEAT_C;
var LUDO_HOME_FILL = { red: '#8C3442', amber: '#C8811A', teal: '#0A5850', violet: '#4B268C' };
var LUDO_LOOP_C = [[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[14,8],[13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],[7,14],[6,14],[6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],[0,7],[0,6]];
var LUDO_HOME_C = { red: [[1,7],[2,7],[3,7],[4,7],[5,7]], amber: [[7,1],[7,2],[7,3],[7,4],[7,5]], teal: [[13,7],[12,7],[11,7],[10,7],[9,7]], violet: [[7,13],[7,12],[7,11],[7,10],[7,9]] };
var LUDO_START_C = { red: 0, amber: 13, teal: 26, violet: 39 };
var LUDO_SAFE_C = [0, 8, 13, 21, 26, 34, 39, 47];
var ludoBuilt = false, LUDO_PREV = null;

function ludoCell(x, y, cls, extra) {
  return '<div class="ludo-cell ' + cls + '" style="left:' + (x / 15 * 100) + '%;top:' + (y / 15 * 100) + '%;' + (extra || '') + '"></div>';
}
function ludoBuildBoard() {
  if (ludoBuilt) return;
  var board = $('ludoBoard');
  var html = '';
  var corners = [
    { c: 'red', x: 0, y: 0 }, { c: 'amber', x: 9, y: 0 }, { c: 'teal', x: 9, y: 9 }, { c: 'violet', x: 0, y: 9 }
  ];
  var YARD_T = {
    red: [[1, 1], [4, 1], [1, 4], [4, 4]],
    amber: [[10, 1], [13, 1], [10, 4], [13, 4]],
    teal: [[10, 10], [13, 10], [10, 13], [13, 13]],
    violet: [[1, 10], [4, 10], [1, 13], [4, 13]]
  };
  corners.forEach(function (k) {
    var socks = '';
    YARD_T[k.c].forEach(function (t) {
      var rx = ((t[0] + 0.5) / 15 * 100 - k.x / 15 * 100 - 2) / 36 * 100;
      var ry = ((t[1] + 0.5) / 15 * 100 - k.y / 15 * 100 - 2) / 36 * 100;
      socks += '<span class="ludo-socket" style="left:' + rx + '%;top:' + ry + '%;color:' + LUDO_C[k.c] + '"></span>';
    });
    html += '<div class="ludo-yard" style="left:' + (k.x / 15 * 100 + 2) + '%;top:' + (k.y / 15 * 100 + 2) + '%;color:' + LUDO_C[k.c] + ';background:' + LUDO_C[k.c] + '22">' + socks + '</div>';
  });
  var START_AT = {};
  Object.keys(LUDO_START_C).forEach(function (c) { START_AT[LUDO_START_C[c]] = c; });
  LUDO_LOOP_C.forEach(function (p, i) {
    var cls = 'track';
    if (i === LUDO_SAFE_C[0] || i === LUDO_SAFE_C[1]) cls += ' s-red';
    if (i === LUDO_SAFE_C[2] || i === LUDO_SAFE_C[3]) cls += ' s-amber';
    if (i === LUDO_SAFE_C[4] || i === LUDO_SAFE_C[5]) cls += ' s-teal';
    if (i === LUDO_SAFE_C[6] || i === LUDO_SAFE_C[7]) cls += ' s-violet';
    if (LUDO_SAFE_C.indexOf(i) > -1) cls += ' safe';
    if (START_AT[i]) {
      cls += ' start st-' + START_AT[i];
      html += ludoCell(p[0], p[1], cls, '', '<span class="ludo-start-arrow" style="color:' + LUDO_C[START_AT[i]] + '"></span>');
    } else {
      html += ludoCell(p[0], p[1], cls);
    }
  });
  Object.keys(LUDO_HOME_C).forEach(function (c) {
    LUDO_HOME_C[c].forEach(function (p) { html += ludoCell(p[0], p[1], 'home h-' + c, 'background:' + LUDO_HOME_FILL[c] + ';'); });
  });
  html += '<div class="ludo-centre" style="left:' + (6 / 15 * 100) + '%;top:' + (6 / 15 * 100) + '%"></div>';
  board.innerHTML = html;
  ludoBuilt = true;
}
function ludoCellFor(colour, r) {
  if (r < 0) return null;
  if (r <= 50) { var c = LUDO_LOOP_C[(LUDO_START_C[colour] + r) % 52]; return { x: c[0], y: c[1] }; }
  if (r <= 55) { var h = LUDO_HOME_C[colour][r - 51]; return { x: h[0], y: h[1] }; }
  return null;
}
function hopLudoToken(el, t, was) {
  var from = was.r >= 0 ? ludoCellFor(t.colour, was.r) : { x: was.x, y: was.y };
  var cells = [];
  var r0 = was.r >= 0 ? was.r + 1 : 0;
  for (var r = r0; r <= Math.min(t.r, 55); r++) {
    var c = ludoCellFor(t.colour, r);
    if (c) cells.push({ left: ((c.x + 0.5) / 15 * 100) + '%', top: ((c.y + 0.5) / 15 * 100) + '%' });
  }
  if (!cells.length) return;
  el.style.transition = 'none';
  if (from) {
    el.style.left = ((from.x + 0.5) / 15 * 100) + '%';
    el.style.top = ((from.y + 0.5) / 15 * 100) + '%';
  }
  void el.offsetWidth;
  hopSteps(el, cells, 150, function () {
    if (t.r >= 56) { el.style.transition = 'opacity 220ms linear'; el.style.opacity = '0'; }
  });
}
function spinFace(el) {
  if (!el) return 0;
  return setInterval(function () { el.innerHTML = ludoPips(1 + Math.floor(Math.random() * 6)); }, 80);
}
function ludoPips(n) {
  var map = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  var on = map[n] || [];
  var out = '';
  for (var i = 0; i < 9; i++) out += '<div style="width:100%;height:100%;border-radius:50%;background:' + (on.indexOf(i) > -1 ? '#0b0714' : 'transparent') + '"></div>';
  return out;
}
// the two dice are two moves: a 6 lifts a token out of home, the other die moves after it
function ludoLegalClient(r, dice, left) {
  var q = (left && left.length) ? left : (dice ? [dice] : []);
  if (r >= 56) return false;
  if (r < 0) return q.indexOf(6) > -1;
  for (var i = 0; i < q.length; i++) if (r + q[i] <= 56) return true;
  return false;
}
function ludoStepText(g, ar) {
  var q = (g.diceLeft && g.diceLeft.length) ? g.diceLeft : (g.dice ? [g.dice] : []);
  if (!q.length) return String(g.dice || '');
  // 6 and 6 is one number, not "6 or 6"
  var uniq = q.filter(function (v, i) { return q.indexOf(v) === i; });
  if (ar) return uniq.map(function (v) { return String(v).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; }); }).join(' أو ');
  return uniq.join(' or ');
}
function renderLudo(st) {
  var g = st.ludo; if (!g) return;
  var prevTokens = flipTake('#ludoBoard .ludo-token', 'data-key');
  var wasOver = ludoWasOver;
  var mine = g.turnPid === S.playerId;
  var myMoves = [];
  if (mine && g.phase === 'move' && (g.dice || (g.diceLeft && g.diceLeft.length))) {
    // the server owns the rule; only fall back to the local check if it sent nothing
    if (Array.isArray(g.moves) && g.moves.length) myMoves = g.moves.slice();
    else (g.tokens || []).forEach(function (t) { if (t.pid === S.playerId && ludoLegalClient(t.r, g.dice, g.diceLeft)) myMoves.push(t.i); });
  }
  g.myTurn = mine;
  g.moves = myMoves;
  var myCol = null;
  (g.tokens || []).forEach(function (t) { if (t.pid === S.playerId) myCol = t.colour; });
  var rbtn = $('ludoRoll');
  if (myCol) {
    rbtn.style.background = LUDO_C[myCol];
    rbtn.style.color = '#140f1e';
    rbtn.style.boxShadow = '0 3px 0 rgba(0,0,0,.35), 0 0 18px ' + LUDO_C[myCol] + '55';
  }
  ludoBuildBoard();
  var board = $('ludoBoard');
  var olds = board.querySelectorAll('.ludo-token');
  for (var i = 0; i < olds.length; i++) olds[i].remove();
  var stack = {}, tokEls = {};
  (g.tokens || []).forEach(function (t) {
    if (t.home) return;
    var key = t.x + ',' + t.y;
    stack[key] = stack[key] || 0;
    var n = stack[key]++;
    var el = document.createElement('div');
    var movable = g.myTurn && g.moves.indexOf(t.i) > -1 && t.pid === S.playerId;
    el.className = 'ludo-token' + (movable ? ' movable' : '');
    el.setAttribute('data-key', t.pid + '-' + t.i);
    el.style.left = ((t.x + 0.5) / 15 * 100) + '%';
    el.style.top = ((t.y + 0.5) / 15 * 100) + '%';
    el.style.background = LUDO_C[t.colour];
    el.style.marginLeft = (n * 3) + 'px';
    el.style.marginTop = (n * 3) + 'px';
    el.style.zIndex = 5 + n;
    if (movable) el.setAttribute('data-ludo', t.i);
    board.appendChild(el);
    tokEls[t.pid + '-' + t.i] = el;
  });
  if (LUDO_PREV) {
    (g.tokens || []).forEach(function (t) {
      var k = t.pid + '-' + t.i, el = tokEls[k], was = LUDO_PREV[k];
      if (!el || !was || was.r === t.r) return;
      if (t.r < 0) { el.style.transition = 'opacity 200ms linear, transform 200ms linear'; el.style.opacity = '0'; el.style.transform = 'translate(-50%,-50%) scale(.4)'; return; }
      hopLudoToken(el, t, was);
    });
  }
  LUDO_PREV = {};
  (g.tokens || []).forEach(function (t) { LUDO_PREV[t.pid + '-' + t.i] = { r: t.r, x: t.x, y: t.y }; });
  if (g.lastCapture && g.lastCapture.at && g.lastCapture.at !== LUDO_LAST_CAP) {
    LUDO_LAST_CAP = g.lastCapture.at;
    var boardRect = board.getBoundingClientRect();
    floatSticker('خلص', boardRect.left + boardRect.width / 2 - 20, boardRect.top + boardRect.height * 0.42, 40);
  }
  if (g.dice) lastLudoDice = g.dice;
  if (g.dice2) lastLudoDice2 = g.dice2;
  var lq = $('ludoQuickBtn');
  if (lq) {
    lq.classList.toggle('hidden', !(S.state && S.state.host === S.playerId));
    lq.textContent = g.quick ? ccT('Quick Mode: on', 'وضع سريع: مفعّل') : ccT('Quick Mode: off', 'وضع سريع: مسكّر');
    lq.setAttribute('aria-pressed', g.quick ? 'true' : 'false');
  }
  var ludoFaces = (g.dice2 && g.dice2.length) ? g.dice2 : (lastLudoDice2 || []);
  if (ludoFaces.length !== 1) ludoFaces = [ludoFaces[0] || 1];
  $('ludoDice').innerHTML = propDiceHTML(ludoFaces);
  $('ludoDice').style.opacity = 1;
  $('ludoDice').classList.toggle('hot', !!(g.myTurn && g.phase !== 'over'));
  if (g.phase === 'over' && !wasOver) { ludoWasOver = true; if (g.winner && g.winner !== S.playerId) Sfx.lose(); else celebrate(); winnerReact(g.winner); }
  if (g.phase !== 'over') { ludoWasOver = false; ludoScored = false; }
  $('ludoTurn').textContent = g.phase === 'over' ? 'Game over' : (g.myTurn ? 'Your turn' : g.turnName + "'s turn");
  $('ludoTurn').style.color = g.turnColour ? LUDO_C[g.turnColour] : '';
  $('ludoLine').textContent = g.phase === 'over'
    ? (g.winnerName ? ccT(g.winnerName + ' got all four home.', g.winnerName + ' وصّل الأربعة عالبيت.') : ccT('Game over.', 'خلصنا.'))
    : g.myTurn
      ? (g.phase === 'roll'
        ? ccT('Roll the die. A six brings a token out and gives you another roll.', 'ارمي الزهر. الستّة بتطلّع حجر وبتعطيك رمية تانية.')
        : (g.moves.length
          ? ccT('Tap a ringed token to move it ' + ludoStepText(g) + '.', 'دوس عالقطعة المحيّطة تا تحرّكها ' + ludoStepText(g, true) + '.')
          : ccT('Nothing can move this turn. The turn passes.', 'ما في شي يتحرك هالدور. الدور بيمشي ع غيرك.')))
      : 'Waiting for ' + (g.turnName || 'the next player') + '.';
  $('ludoScores').innerHTML = (g.seats || []).map(function (s) {
    return '<div style="display:flex;align-items:center;gap:6px;font-size:12px;padding:2px 0"><span style="width:10px;height:10px;border-radius:50%;background:' + LUDO_C[s.colour] + ';display:inline-block"></span><span style="flex:1">' + escText(s.name) + (s.pid === S.playerId ? ' (you)' : '') + (s.bot ? '<span class="botmk">BOT</span>' : '') + '</span><span style="color:#ffd166;font-weight:800">' + s.home + '/4 home</span></div>';
  }).join('');
  var ludoBtn = $('ludoRoll');
  if (g.phase === 'over') {
    ludoBtn.disabled = false;
    ludoBtn.className = 'btn primary';
    ludoBtn.textContent = ccT('New game', '\u0644\u0639\u0628\u0629 \u062c\u062f\u064a\u062f\u0629');
  } else {
    // only red when the tap does something; otherwise it reads as a quiet status
    var ludoCan = !!(g.myTurn && g.phase === 'roll');
    ludoBtn.disabled = !ludoCan;
    ludoBtn.className = ludoCan ? 'btn primary' : 'btn ghost';
    // flat and quiet while the tap does nothing, so nobody reaches for it
    var mySeat = (g.seats || []).filter(function (x) { return x.pid === S.playerId; })[0];
    ludoBtn.style.background = ludoCan ? (LUDO_C[(mySeat || {}).colour] || 'var(--brand)') : 'rgba(255,255,255,.06)';
    ludoBtn.style.color = ludoCan ? '#1a1024' : '#a9a2c4';
    ludoBtn.style.boxShadow = ludoCan ? 'var(--press)' : 'none';
    ludoBtn.textContent = g.myTurn ? (g.phase === 'roll' ? ccT('Roll the die', '\u0627\u0631\u0645\u064a \u0627\u0644\u0632\u0647\u0631') : ccT('Move a token', '\u062d\u0631\u0651\u0643 \u062d\u062c\u0631')) : ccT('Waiting for ' + (g.turnName || 'the next player'), '\u0646\u0627\u0637\u0631\u064a\u0646 ' + (g.turnName || '\u0627\u0644\u0644\u0627\u0639\u0628 \u0627\u0644\u062a\u0627\u0646\u064a'));
  }
  var end = $('ludoEnd');
  end.classList.toggle('hidden', g.phase !== 'over');
  if (g.phase === 'over') {
    if (!ludoScored) { bumpScore(g.winnerName); ludoScored = true; }
    end.innerHTML = endScreen({
      facePid: g.winner,
      kicker: g.winner === S.playerId ? 'Winner' : 'Winner',
      name: g.winner === S.playerId ? 'You win' : (g.winnerName || 'Nobody') + ' wins',
      sub: 'All four tokens home.',
      rows: (g.order || []).map(function (n, i) { return { name: (i + 1) + '. ' + n, value: i === 0 ? 'winner' : 'finished' }; }),
      rematchId: 'ludoAgain',
      scoreName: g.winnerName
    });
  }
}
document.addEventListener('click', function (ev) {
  var t = ev.target && ev.target.closest ? ev.target.closest('[data-ludo]') : null;
  if (t) {
    var idx = t.getAttribute('data-ludo');
    post('/api/ludo/move', { code: S.code, playerId: S.playerId, tokenIdx: Number(idx) }).then(function (r) {
      if (!r.ok) {
        var err = (r.body && r.body.error) || '';
        $('ludoMsg').textContent = err === 'blocked'
          ? ccT('A block is in the way. Two of their tokens hold that square.', 'في صدّاد بالطريق. قطعتين من عندهم واقفين على هالمربع.')
          : (err || 'Not now.');
      }
      else if (r.body && r.body.captured) { LUDO_CAPTURED = true; Sfx.capture(); $('ludoMsg').textContent = ccT('Token eaten and sent back to the start. Roll again.', 'أكلت القطعة ورجعت عالبداية. ارمي كمان مرة.'); }
      else if (r.ok) Sfx.move();
      else $('ludoMsg').textContent = '';
    });
    return;
  }
  if (ev.target && ev.target.id === 'ludoRoll') {
    if (S.state && S.state.ludo && S.state.ludo.phase === 'over') { post('/api/ludo/next', { code: S.code, playerId: S.playerId }); return; }
    Sfx.roll();
    diceFxStart(1);
    post('/api/ludo/roll', { code: S.code, playerId: S.playerId }).then(function (r) {
      var body = r.body || {};
      var faces = (body.dice2 && body.dice2.length) ? body.dice2 : [body.dice || 1];
      diceFxLand(faces);
      lastLudoDice2 = faces;
      if (body.dice) lastLudoDice = body.dice;
      var dz = $('ludoDice'); if (dz) { dz.innerHTML = propDiceHTML(faces); dz.classList.remove('hot'); }
      setTimeout(diceFxStop, 520);
      if (!r.ok) $('ludoMsg').textContent = body.error || 'Not now.';
      else if (body.forfeit) $('ludoMsg').textContent = ccT('Three sixes in a row. The turn passes.', 'تلات ستّات ورا بعض. الدور راح على غيرك.');
      else if (body.skipped) $('ludoMsg').textContent = ccT('Rolled ' + faces[0] + '. No legal move, turn passed.', 'طلعت ' + faces[0] + '. ما في حركة، الدور راح على غيرك.');
      else $('ludoMsg').textContent = '';
    }).catch(function () { diceFxStop(); });
    return;
  }
  if (ev.target && ev.target.id === 'ludoAgain') { post('/api/ludo/next', { code: S.code, playerId: S.playerId }); }
});

// ---- blast: 8x8 block puzzle with attack --------------------------------
var BB_SEL = -1, BB_DRAG = false, BB_GHOST = null, BB_BUSY = false, BB_OPPJUNK = null, BB_OVER = false, BB_TIMER = 0;
var BB_PREV = null, BB_LASTSCORE = -1;
function langGameIcons() {
  if (typeof document === 'undefined' || !document.querySelectorAll) return;
  var ar = langIsAr();
  Array.prototype.forEach.call(document.querySelectorAll('[data-gm]'), function (el) {
    var en = el.getAttribute('data-gm') || 'Game';
    if (!ar) { el.setAttribute('aria-label', en + ', open it'); return; }
    var t = langLookup(langKey(en)) || (en === 'Game' ? 'لعبة' : en);
    el.setAttribute('aria-label', t + '، افتحها');
  });
}
function langIsAr() { try { if (typeof LANG !== 'undefined' && LANG === 'ar') return true; return localStorage.getItem('fingers-lang') === 'ar'; } catch (e) { return false; } }
function bbCellClass(v) { return v === 9 ? 'bb-cell junk' : (v > 0 ? 'bb-cell on c' + v : 'bb-cell'); }
function bbWash(col) {
  var old = document.getElementById('bbWash');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var el = document.createElement('div');
  el.id = 'bbWash';
  var map = { 1: ['rgba(255,154,139,.55)', 'rgba(244,91,105,.22)'], 2: ['rgba(255,210,122,.55)', 'rgba(255,166,43,.22)'], 3: ['rgba(212,245,126,.5)', 'rgba(155,212,60,.2)'], 4: ['rgba(124,240,210,.5)', 'rgba(31,200,169,.2)'], 5: ['rgba(157,187,255,.55)', 'rgba(91,124,250,.22)'], 6: ['rgba(230,168,255,.55)', 'rgba(181,102,242,.22)'] };
  var pair = map[col] || map[6];
  el.style.setProperty('--w1', pair[0]);
  el.style.setProperty('--w2', pair[1]);
  document.body.appendChild(el);
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 380);
}
function bbBurst(board, cells) {
  var box = board.getBoundingClientRect();
  var size = (box.width - 16 - 21) / 8;
  var made = 0;
  var counts = {};
  cells.forEach(function (c) { counts[c.col] = (counts[c.col] || 0) + 1; });
  var topCol = 6, best = 0;
  Object.keys(counts).forEach(function (k) { if (counts[k] > best) { best = counts[k]; topCol = Number(k); } });
  bbWash(topCol);
  cells.forEach(function (c) {
    if (made >= 40) return;
    var r = Math.floor(c.i / 8), col = c.i % 8;
    var cx = 8 + col * (size + 3) + size / 2;
    var cy = 8 + r * (size + 3) + size / 2;
    for (var k = 0; k < 3 && made < 40; k++, made++) {
      var pt = document.createElement('div');
      pt.className = 'bb-particle c' + (c.col >= 1 && c.col <= 6 ? c.col : 1);
      pt.style.left = (cx - 3.5) + 'px';
      pt.style.top = (cy - 3.5) + 'px';
      pt.style.background = 'var(--mid)';
      var ang = Math.random() * Math.PI * 2, dist = 26 + Math.random() * 38;
      pt.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      pt.style.setProperty('--dy', Math.round(Math.sin(ang) * dist) + 'px');
      pt.style.setProperty('--rot', Math.round(Math.random() * 360) + 'deg');
      board.appendChild(pt);
      (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 560); })(pt);
    }
  });
}
function bbPaintBoard(board, g) {
  var n = g.n * g.n;
  if (board.childElementCount !== n) {
    var html = '';
    for (var i = 0; i < n; i++) html += '<div class="' + bbCellClass(g.board[i]) + '"></div>';
    board.innerHTML = html;
    BB_PREV = g.board.slice();
    return;
  }
  var cleared = [];
  for (var k = 0; k < n; k++) {
    var el = board.children[k];
    var want = bbCellClass(g.board[k]);
    var was = BB_PREV ? BB_PREV[k] : 0;
    if (el.className !== want) {
      el.className = want;
      if (g.board[k] && !was) {
        el.classList.add('pop');
        (function (e) { setTimeout(function () { e.classList.remove('pop'); }, 300); })(el);
      }
    }
    if (was > 0 && !g.board[k]) cleared.push({ i: k, col: was });
  }
  BB_PREV = g.board.slice();
  if (cleared.length) {
    bbBurst(board, cleared);
    // a line clear is the moment to look pleased about
    var br = board.getBoundingClientRect();
    floatSticker('نار', br.left + br.width / 2 - 22, br.top + br.height * 0.34, 44);
  }
}
function bbPieceHTML(piece, idx, used, sel) {
  if (!piece) return '<div class="bb-slot used"></div>';
  var tiles = '';
  for (var r = 0; r < piece.h; r++) {
    for (var c = 0; c < piece.w; c++) {
      var on = false;
      for (var i = 0; i < piece.cells.length; i++) if (piece.cells[i][0] === r && piece.cells[i][1] === c) { on = true; break; }
      tiles += '<div class="bb-tile' + (on ? ' c' + (piece.col || 1) : ' off') + '"></div>';
    }
  }
  return '<div class="bb-slot' + (used ? ' used' : '') + (sel ? ' sel' : '') + '" data-bbp="' + idx + '">' +
    '<div class="bb-piece" style="grid-template-columns:repeat(' + piece.w + ',22px)">' + tiles + '</div></div>';
}
function bbGainFloat(board, text) {
  var el = document.createElement('div');
  el.className = 'bb-gain';
  el.textContent = text;
  el.style.left = '50%';
  el.style.top = '46%';
  board.appendChild(el);
  setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 660);
}
function bbGhostClear() {
  var gs = document.querySelectorAll('#bbBoard .bb-cell.ghost');
  for (var i = 0; i < gs.length; i++) gs[i].classList.remove('ghost');
}
function bbGhostPaint(r0, c0, piece) {
  var board = $('bbBoard');
  if (!board) return;
  for (var i = 0; i < piece.cells.length; i++) {
    var r = r0 + piece.cells[i][0], c = c0 + piece.cells[i][1];
    if (r < 0 || c < 0 || r > 7 || c > 7) return;
  }
  for (var k = 0; k < piece.cells.length; k++) {
    var rr = r0 + piece.cells[k][0], cc = c0 + piece.cells[k][1];
    var el = board.children[rr * 8 + cc];
    if (el) { el.classList.add('ghost', 'c' + (piece.col || 1)); }
  }
}
function bbCellFromPoint(x, y) {
  var board = $('bbBoard');
  if (!board) return null;
  var box = board.getBoundingClientRect();
  if (x < box.left || x > box.right || y < box.top || y > box.bottom) return null;
  var pad = 8, gap = 3;
  var size = (box.width - pad * 2 - gap * 7) / 8;
  var c = Math.floor((x - box.left - pad) / (size + gap));
  var r = Math.floor((y - box.top - pad) / (size + gap));
  if (r < 0 || c < 0 || r > 7 || c > 7) return null;
  return { r: r, c: c };
}
function bbBanner(text) {
  var el = $('bbBanner');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  clearTimeout(BB_TIMER);
  BB_TIMER = setTimeout(function () { el.classList.add('hidden'); }, 950);
}
function bbFlash() {
  var board = $('bbBoard');
  if (!board) return;
  board.classList.remove('clearflash');
  void board.offsetWidth;
  board.classList.add('clearflash');
  setTimeout(function () { board.classList.remove('clearflash'); }, 380);
}
// paint the piece and start the clear on the phone at once: waiting for the server's answer made
// every line clear land a round trip late, which is what made it feel slow
function bbOptimistic(piece, r, c) {
  var board = $('bbBoard');
  var g = S.state && S.state.bb;
  if (!board || !g || !piece) return false;
  var n = g.n || 8;
  var hit = {};
  piece.cells.forEach(function (cl) {
    var i = (r + cl[0]) * n + (c + cl[1]);
    hit[i] = 1;
    var el = board.children[i];
    if (el) {
      el.className = 'bb-cell on c' + (piece.col || 1);
      el.classList.add('pop');
      setTimeout(function () { el.classList.remove('pop'); }, 200);
    }
  });
  var marked = {};
  for (var rr = 0; rr < n; rr++) {
    var full = true;
    for (var cc = 0; cc < n; cc++) { var e1 = board.children[rr * n + cc]; if (!e1 || !(e1.classList.contains('on') || e1.classList.contains('junk'))) { full = false; break; } }
    if (full) for (var cc2 = 0; cc2 < n; cc2++) marked[rr * n + cc2] = 1;
  }
  for (var c3 = 0; c3 < n; c3++) {
    var full2 = true;
    for (var r3 = 0; r3 < n; r3++) { var e2 = board.children[r3 * n + c3]; if (!e2 || !(e2.classList.contains('on') || e2.classList.contains('junk'))) { full2 = false; break; } }
    if (full2) for (var r4 = 0; r4 < n; r4++) marked[r4 * n + c3] = 1;
  }
  var any = false;
  Object.keys(marked).forEach(function (k) {
    var el = board.children[Number(k)];
    if (el) { el.classList.add('clearing'); any = true; }
  });
  return any;
}
function bbPlace(pieceIdx, r, c) {
  if (BB_BUSY) return;
  BB_BUSY = true;
  var gp = S.state && S.state.bb;
  var pc = gp && gp.pieces ? gp.pieces[pieceIdx] : null;
  var clearing = pc ? bbOptimistic(pc, r, c) : false;
  var go = function () {
  post('/api/bb/place', { code: S.code, playerId: S.playerId, pieceIdx: pieceIdx, r: r, c: c }).then(function (res) {
    BB_BUSY = false;
    var b = (res && res.body) || {};
    if (!res || !res.ok) { $('bbMsg').textContent = b.error || 'Not now.'; Sfx.wrong(); return; }
    BB_SEL = -1;
    $('bbMsg').textContent = '';
    Sfx.bbPlace();
    if (b.gained > 0) {
      var bd0 = $('bbBoard');
      if (bd0) bbGainFloat(bd0, '+' + b.gained);
    }
    if (b.lines > 0) {
      bbFlash();
      if (b.lines > 1) { Sfx.bbCombo(b.lines); bbPraise(b.lines, Math.min(8, b.streak || 0)); }
      else { Sfx.bbClear(1); }
      if (b.attack > 0) $('bbMsg').textContent = b.attack === 1 ? ccT('You sent 1 block.', 'بعتت قالب واحد.') : ccT('You sent ' + b.attack + ' blocks.', 'بعتت ' + b.attack + ' قوالب.');
    }
    if (b.revived) { bbBanner(ccT('Saved!', 'نجيت!')); $('bbMsg').textContent = ccT('One save per run. Three rows cleared, combo reset.', 'نجاة وحدة بالجولة. تلات سطور انمسحوا والكومبو رجع صفر.'); }
    if (b.out) { var bd = $('bbBoard'); bd.classList.remove('shake'); void bd.offsetWidth; bd.classList.add('shake'); }
  });
  };
  // a clear gets its 130ms on screen before the board is rebuilt from the server's answer
  if (clearing) setTimeout(go, 130); else go();
}
function renderBb(st) {
  var g = st.bb;
  if (!g) return;
  var board = $('bbBoard');
  if (!board) return;
  bbPaintBoard(board, g);
  var tray = $('bbTray');
  if (tray) {
    var html = '';
    for (var i = 0; i < (g.pieces || []).length; i++) html += bbPieceHTML(g.pieces[i], i, !!(g.used || [])[i], BB_SEL === i);
    tray.innerHTML = html;
  }
  if ($('bbTurn')) $('bbTurn').textContent = ccT('BLAST', 'بلاست');
  if ($('bbVs')) $('bbVs').textContent = ccT('VS', 'ضد');
  if ($('bbYou')) $('bbYou').textContent = ccT('YOU', 'انت');
  bbScoreTo(g.score);
  if (BB_LASTSCORE >= 0 && g.score > BB_LASTSCORE) {
    var se = $('bbScore');
    se.classList.remove('pop'); void se.offsetWidth; se.classList.add('pop');
  }
  BB_LASTSCORE = g.score;
  $('bbOppScore').textContent = g.oppScore;
  if ($('bbMyCard')) $('bbMyCard').classList.toggle('lead', g.score > g.oppScore);
  if ($('bbOppCard')) $('bbOppCard').classList.toggle('lead', g.oppScore > g.score);
  if ($('bbWarn')) {
    $('bbWarn').classList.toggle('hidden', !(g.pending > 0));
    if ($('bbWarnTxt')) $('bbWarnTxt').textContent = ccT(g.pending + ' junk on the way', g.pending + ' قالب عالطريق');
  }
  $('bbOppName').textContent = String(g.oppName || 'THEM').toUpperCase();
  $('bbOppSent').textContent = g.oppSent ? ccT('sent ' + g.oppSent, 'بعت ' + g.oppSent) : '';
  $('bbCombo').textContent = g.combo > 1 ? ccT('combo x' + g.combo, 'كومبو x' + g.combo) : '';
  $('bbPendingTxt').textContent = g.pending > 0 ? ccT(g.pending + ' junk coming', g.pending + ' بالمقابل') : ccT('no junk', 'ما في قوالب');
  $('bbJunkBar').style.width = Math.min(100, (g.pending / 12) * 100) + '%';
  $('bbStreak').textContent = g.revive === false ? ccT('save used', 'النجاة استعملت') : '';
  var mini = $('bbOppMini');
  if (mini) {
    if (mini.childElementCount !== g.n * g.n) {
      var m = '';
      for (var k = 0; k < g.n * g.n; k++) m += '<div class="' + bbCellClass(g.oppBoard[k]) + '"></div>';
      mini.innerHTML = m;
    } else {
      for (var j = 0; j < g.n * g.n; j++) {
        var cls = bbCellClass(g.oppBoard[j]);
        if (mini.children[j].className !== cls) mini.children[j].className = cls;
      }
    }
    var oppJunk = 0;
    for (var q = 0; q < g.oppBoard.length; q++) if (g.oppBoard[q] === 2) oppJunk++;
    if (BB_OPPJUNK !== null && oppJunk > BB_OPPJUNK) {
      mini.classList.remove('crash');
      void mini.offsetWidth;
      mini.classList.add('crash');
      Sfx.bbJunk();
      bbBanner(ccT('Junk!', 'قوالب!'));
    }
    BB_OPPJUNK = oppJunk;
  }
  var bbAuto = '';
  var comboLine = (g.combo > 1 && !g.over) ? ccT('  ·  combo x' + g.combo, '  ·  كومبو x' + g.combo) : '';
  $('bbLine').textContent = (g.over
    ? ccT('Match over.', 'خلصت المباراة.')
    : (g.out ? ccT('Your board is jammed.', 'لوحك انسدّ.') : ccT('Fill a row or a column to clear it. Big clears drop junk on the other board.', 'عبي سطر أو عمود تا ينمسح. المسح الكبير بيبعت قوالب على لوح الخصم.'))) + comboLine + bbAuto;
  var end = $('bbEnd');
  if (end) {
    end.classList.toggle('hidden', !g.over);
    if (g.over && !BB_OVER) {
      BB_OVER = true;
      var iWon = g.winner === S.playerId;
      var drawn = !g.winner;
      if (iWon) { celebrate(); Sfx.win(); } else { Sfx.bbOver(); }
      setTimeout(function () { try { end.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }, 250);
      end.innerHTML = endScreen({
        facePid: g.winner,
        kicker: drawn ? ccT('Draw', 'تعادل') : (iWon ? 'You win' : 'You lost'),
        name: drawn ? ccT('Nobody takes it', 'ما حد ربح') : (iWon ? 'You blasted it' : (g.winnerName || 'Nobody') + ' takes it'),
        sub: ccT('You ' + g.score + ' \u00b7 ' + (g.oppName || 'them') + ' ' + g.oppScore, 'انت ' + g.score + ' \u00b7 ' + (g.oppName || 'الخصم') + ' ' + g.oppScore),
        rows: [
          { name: ccT('You', 'انت'), colour: '#a78bfa', value: g.score },
          { name: g.oppName || ccT('Them', 'الخصم'), colour: '#f87171', value: g.oppScore }
        ],
        rematchId: 'bbAgain',
        scoreName: iWon ? S.name : g.oppName
      });
    }
    if (!g.over) BB_OVER = false;
  }
  bbTick(g);
}
function bbScoreTo(target) {
  var el = $('bbScore');
  if (!el) return;
  var from = Number(String(el.textContent).replace(/[^0-9]/g, '')) || 0;
  if (from === target) { el.textContent = target; return; }
  if (BB_COUNTING) { clearInterval(BB_COUNTING); BB_COUNTING = 0; }
  var t0 = Date.now(), dur = 420;
  BB_COUNTING = setInterval(function () {
    var k = Math.min(1, (Date.now() - t0) / dur);
    el.textContent = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 2)));
    if (k >= 1) { clearInterval(BB_COUNTING); BB_COUNTING = 0; el.textContent = target; }
  }, 40);
}
var BB_COUNTING = 0;
function bbPraise(lines, combo) {
  if (!lines) return;
  var msg = lines >= 5 ? ccT('Five!', 'خمسة!') : lines === 4 ? ccT('Four lines!', 'أربع سطور!') : lines === 3 ? ccT('Three lines!', 'تلات سطور!') : lines === 2 ? ccT('Two lines!', 'سطرين!') : '';
  if (!msg) return;
  if (combo > 1) msg += ' x' + combo;
  bbBanner(msg);
}
function bbTick(g) {
  var el = $('bbTimer');
  if (!el || !g) return;
  el.style.display = 'none';
  var left = Math.max(0, Math.round(((g.endsAt || 0) - Date.now()) / 1000));
  var m = Math.floor(left / 60), sec = left % 60;
  el.textContent = m + ':' + (sec < 10 ? '0' + sec : sec);
  el.style.color = left <= 20 ? '#f87171' : '#ffd166';
}
setInterval(function () {
  var v = document.getElementById('bbView');
  if (!v || v.classList.contains('hidden')) return;
  if (S.state && S.state.bb) bbTick(S.state.bb);
}, 500);
var BB_RQ = 0, BB_PT = { x: 0, y: 0 }, BB_CS = 38, BB_SNAP = null;
function bbCellSize() {
  var b = $('bbBoard');
  if (b && b.children.length) {
    var w = b.children[0].getBoundingClientRect().width;
    if (w > 4) return w;
  }
  return 34;
}
function bbCellBox(r, c) {
  var board = $('bbBoard');
  if (!board) return null;
  var box = board.getBoundingClientRect();
  var pad = 8, gap = 3;
  var size = (box.width - pad * 2 - gap * 7) / 8;
  return { x: box.left + pad + c * (size + gap), y: box.top + pad + r * (size + gap), s: size };
}
function bbDragMake(piece, x, y) {
  bbDragKill();
  var cs = Math.round(bbCellSize());
  BB_CS = cs;
  var el = document.createElement('div');
  el.className = 'bb-drag lift';
  el.id = 'bbDrag';
  el.style.gridTemplateColumns = 'repeat(' + piece.w + ',' + cs + 'px)';
  var tiles = '';
  for (var r = 0; r < piece.h; r++) {
    for (var c = 0; c < piece.w; c++) {
      var on = false;
      for (var i = 0; i < piece.cells.length; i++) if (piece.cells[i][0] === r && piece.cells[i][1] === c) { on = true; break; }
      tiles += '<div class="bb-tile' + (on ? ' c' + (piece.col || 1) : ' off') + '"></div>';
    }
  }
  el.innerHTML = tiles;
  document.body.appendChild(el);
  bbDragMove(x, y, true);
  return el;
}
// the piece is moved on its own layer with a transform, once per frame, so a fast finger never
// queues a layout: the old code wrote left/top on every pointer event
function bbDragMove(x, y, immediate) {
  BB_PT.x = x; BB_PT.y = y;
  if (immediate) { bbDragPaint(); return; }
  if (BB_RQ) return;
  BB_RQ = requestAnimationFrame(function () { BB_RQ = 0; bbDragPaint(); });
}
function bbDragPaint() {
  var el = document.getElementById('bbDrag');
  if (!el) return;
  var g = S.state && S.state.bb;
  var piece = (g && BB_SEL >= 0) ? g.pieces[BB_SEL] : null;
  var w = el.offsetWidth, h = el.offsetHeight;
  // the finger holds the piece just above itself, so the board under it stays visible
  var left = BB_PT.x - w / 2;
  var top = BB_PT.y - h - BB_CS * 0.9;
  BB_SNAP = null;
  if (piece && g) {
    var anchor = bbCellFromPoint(left + BB_CS / 2, top + BB_CS / 2);
    if (anchor && bbFitsLocal(g.board, piece, anchor.r, anchor.c)) {
      var cb = bbCellBox(anchor.r, anchor.c);
      if (cb) {
        // it locks onto the cell it would land in, the way the original does
        left = cb.x; top = cb.y;
        BB_SNAP = anchor;
      }
    }
  }
  el.style.transform = 'translate3d(' + Math.round(left) + 'px,' + Math.round(top) + 'px,0)';
  el.classList.toggle('snap', !!BB_SNAP);
}
function bbFitsLocal(board, piece, r0, c0) {
  if (!board || !piece) return false;
  for (var i = 0; i < piece.cells.length; i++) {
    var r = r0 + piece.cells[i][0], c = c0 + piece.cells[i][1];
    if (r < 0 || c < 0 || r > 7 || c > 7) return false;
    if (board[r * 8 + c]) return false;
  }
  return true;
}
function bbDragKill() {
  var el = document.getElementById('bbDrag');
  if (el && el.parentNode) el.parentNode.removeChild(el);
}
document.addEventListener('pointerdown', function (ev) {
  var view = document.getElementById('bbView');
  if (!view || view.classList.contains('hidden')) return;
  var pc = ev.target && ev.target.closest ? ev.target.closest('#bbTray [data-bbp]') : null;
  if (!pc) return;
  var idx = Number(pc.getAttribute('data-bbp'));
  var g = S.state && S.state.bb;
  if (!g || (g.used || [])[idx] || !g.pieces[idx]) return;
  BB_SEL = idx;
  BB_DRAG = true;
  var tray = $('bbTray');
  if (tray) for (var i = 0; i < tray.children.length; i++) tray.children[i].classList.toggle('sel', i === idx);
  bbDragMake(g.pieces[idx], ev.clientX, ev.clientY);
  try { if (pc.setPointerCapture) pc.setPointerCapture(ev.pointerId); } catch (e) {}
  if (ev.preventDefault) ev.preventDefault();
});
document.addEventListener('pointermove', function (ev) {
  if (!BB_DRAG || BB_SEL < 0) return;
  var g = S.state && S.state.bb;
  if (!g || !g.pieces || !g.pieces[BB_SEL]) return;
  bbDragMove(ev.clientX, ev.clientY);
  var piece = g.pieces[BB_SEL];
  bbGhostClear();
  BB_GHOST = null;
  if (BB_SNAP && bbFitsLocal(g.board, piece, BB_SNAP.r, BB_SNAP.c)) { bbGhostPaint(BB_SNAP.r, BB_SNAP.c, piece); BB_GHOST = BB_SNAP; }
});
document.addEventListener('pointerup', function (ev) {
  if (!BB_DRAG) return;
  BB_DRAG = false;
  var anchor = BB_SNAP;
  if (BB_RQ) { cancelAnimationFrame(BB_RQ); BB_RQ = 0; }
  bbDragKill();
  bbGhostClear();
  BB_SNAP = null;
  if (anchor && BB_SEL >= 0) bbPlace(BB_SEL, anchor.r, anchor.c);
  else if (BB_SEL >= 0) { BB_SEL = -1; var tr = $('bbTray'); if (tr) for (var i2 = 0; i2 < tr.children.length; i2++) tr.children[i2].classList.remove('sel'); }
});
document.addEventListener('click', function (ev) {
  var view = document.getElementById('bbView');
  if (!view || view.classList.contains('hidden')) return;
  var cell = ev.target && ev.target.closest ? ev.target.closest('#bbBoard .bb-cell') : null;
  if (cell && BB_SEL >= 0 && !BB_BUSY) {
    var board = $('bbBoard');
    var idx = Array.prototype.indexOf.call(board.children, cell);
    if (idx >= 0) bbPlace(BB_SEL, Math.floor(idx / 8), idx % 8);
    return;
  }
  if (ev.target && ev.target.id === 'bbAgain') { BB_OVER = false; post('/api/bb/again', { code: S.code, playerId: S.playerId }); }
});

// ---- odd one out -------------------------------------------------------
var oddSeenRound = 0, oddRevealHeld = '';
function oddShown(st) { return st.odd && oddSeenRound === st.odd.round; }
function oddRevealBody(r) {
  var ar = LANG === 'ar';
  var cat = r.cat ? (ar ? (langLookup(langKey(r.cat)) || r.cat) : r.cat) : '';
  var W = escText(String(r.word || '').toUpperCase());
  var bit = '<bdi>' + W + '</bdi>' + (cat ? (ar ? '، من ' + escText(cat) : ' (' + escText(cat) + ')') : '');
  if (r.mode === 'call') {
    return escText(r.oddName) + (ar ? ' كان الجاسوس. ' : ' was the imposter. ') +
      escText(r.callByName || '') + (ar ? ' قال ' : ' called him ') +
      (r.call === 'odd' ? (ar ? 'إنو جاسوس' : 'the imposter') : (ar ? 'إنو نظيف' : 'clean')) +
      (ar ? '. الكلمة كانت ' : '. The word was ') + bit + '.';
  }
  return escText(r.oddName) + (ar ? ' كان الجاسوس' : ' was the imposter') + (r.tie ? (ar ? '، والتصويت انقسم' : ', and the vote was split') : '') +
    (ar ? '. الكلمة كانت ' : '. The word was ') + bit + '.';
}
function renderOdd(st) {
  var o = st.odd; if (!o) return;
  $('oddRound').textContent = 'Round ' + (o.round || 1);
  var needMore = !!o.needMore;
  var nm = $('oddNeedMore'); if (nm) nm.classList.toggle('hidden', !needMore);
  var nmT = $('oddNeedMoreT'); if (nmT) nmT.textContent = ccT('Waiting for a second player (', 'ناطرين لاعب تاني (') + (o.playerCount || 1) + '/2)';
  var needThird = !!o.needMore;
  var oddR = $('oddRound'); if (oddR) oddR.style.display = needThird ? 'none' : '';
  var oddC = $('oddCat'); if (oddC) oddC.style.display = needThird ? 'none' : '';
  var oddLineEl = $('oddLine'); if (oddLineEl) oddLineEl.style.display = needThird ? 'none' : '';
  var oddEye = document.querySelector('#oddView .eyebrow'); if (oddEye) oddEye.style.display = needThird ? 'none' : '';
  var inv = document.getElementById('oddInvite');
  if (needThird && !inv) {
    var boxEl = document.getElementById('oddNeedMore');
    if (boxEl) {
      var bb = document.createElement('button');
      bb.className = 'btn primary'; bb.id = 'oddInvite'; bb.style.cssText = 'margin-top:10px;padding:10px 14px;font-size:13px';
      bb.textContent = 'Invite a third player';
      bb.onclick = function () { var cb = document.getElementById('copyBtn'); if (cb) cb.click(); };
      boxEl.appendChild(bb);
    }
  } else if (!needThird && inv) { inv.remove(); }
  $('oddCat').textContent = o.cat ? ((LANG === 'ar' ? 'الفئة: ' : 'Category: ') + (LANG === 'ar' ? (langLookup(langKey(o.cat)) || o.cat) : o.cat)) : '';
  $('oddSub').textContent = o.phase === 'clue'
    ? (o.myTurn ? 'Your turn: say one word.' : 'Waiting for the next clue.')
    : o.phase === 'vote'
      ? 'Clues are in. Vote for the player you think has no word.'
      : o.phase === 'reveal' ? 'The reveal.' : 'Look at your card first.';

  // who gives a clue, in what order, and whose turn it is right now
  var ord = $('oddOrder');
  if (ord) {
    var inClue = o.phase === 'clue';
    var clued = {};
    (o.clues || []).forEach(function (c) { clued[c.pid] = 1; });
    ord.innerHTML = (o.order || []).map(function (p, i) {
      var now = inClue && o.turnId === p.id;
      var done = !!clued[p.id];
      var style = 'display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font-size:11.5px;font-weight:800;border:1px solid ' +
        (now ? '#ffd166' : done ? 'rgba(34,197,94,.5)' : 'rgba(255,255,255,.14)') + ';background:' +
        (now ? 'rgba(255,209,102,.18)' : done ? 'rgba(34,197,94,.14)' : 'rgba(255,255,255,.05)') + ';color:' +
        (now ? '#ffd166' : done ? '#9ae6b4' : '#cfc7e6') + ';' + (now ? 'box-shadow:0 0 0 1px rgba(255,209,102,.5)' : '');
      return '<span style="' + style + '">' + '<bdi>' + (i + 1) + '.</bdi> <bdi>' + escText(p.name) + '</bdi>' + (now ? ' \u2190' : done ? ' \u2713' : '') + '</span>';
    }).join('');
  }
  var shown = oddShown(st);
  var hide = $('oddHide');
  flip3dTo($('odd3d'), shown);
  hide.classList.toggle('hidden', !shown);
  if (o.iAmOdd) {
    $('oddFaceLabel').textContent = 'You are the imposter';
    $('oddFaceWord').textContent = 'No word';
    $('oddFaceNote').textContent = (S.state && S.state.odd && S.state.odd.callMode)
      ? 'The other player has the secret word. Listen to the clue, bluff one of your own, and do not get called out.'
      : 'Everyone else has the same secret word. Listen to their clues, bluff one of your own, and do not get voted out.';
  } else {
    $('oddFaceLabel').textContent = 'Your secret word';
    $('oddFaceWord').textContent = o.word || '';
    $('oddFaceNote').textContent = (o.hint ? 'Hint: ' + o.hint + ' \u00b7 ' : '') + ((S.state && S.state.odd && S.state.odd.callMode)
      ? 'The other player has no word. Give a clue that fits, and watch what he says.'
      : 'One of you has no word at all. Give a clue that fits, and watch who is guessing.');
  }
  var cbox = $('oddCustomBox');
  if (cbox) {
    var iHost = !!(S.state && S.state.host && S.state.host === S.playerId);
    var pubOdd = !!(S.state && S.state.public);
    cbox.classList.toggle('hidden', !iHost);
    if (iHost) {
      var addBtn = $('oddAddWord');
      var wInput = $('oddWordInput');
      var hInput = $('oddHintInput');
      if (addBtn) addBtn.disabled = false;
      if (wInput) wInput.disabled = false;
      if (hInput) hInput.disabled = false;
    }
    if (iHost) {
      var note = $('oddWordNote');
      if (note && !note.textContent && o.customCount) note.textContent = o.customCount + (o.customCount === 1 ? ' word' : ' words') + ' of your own in the rotation.';
    }
  }

  // clue input only for the player whose turn it is
  var clueBox = $('oddClueBox');
  var canClue = o.phase === 'clue' && o.myTurn && shown;
  clueBox.classList.toggle('hidden', !canClue);
  if (canClue) {
    $('oddClueNote').textContent = o.iAmOdd
      ? 'You have no word. Say something that sounds like it fits, and keep it short.'
      : 'One word that fits the secret word, but not so obvious that the imposter can copy it.';
  }
  var cluesCard = $('oddCluesCard');
  cluesCard.classList.toggle('hidden', !(o.clues && o.clues.length));
  if (o.clues && o.clues.length) {
    $('oddClues').innerHTML = o.clues.map(function (c) {
      return '<div style="display:flex;gap:8px;align-items:baseline"><div style="font-size:12px;color:#9a93b8;font-weight:800;min-width:64px">' + escText(c.name) + '</div>' +
        '<div style="font-size:14px;font-weight:700">' + escText(c.text) + '</div></div>';
    }).join('');
  }

  var callBox = $('oddCallBox');
  if (callBox) {
    callBox.classList.toggle('hidden', o.phase !== 'call');
    if (o.phase === 'call') {
      var cb = $('oddCallBtns');
      if (o.canCall) {
        cb.innerHTML = '<button class="btn ghost" data-oddcall="odd" style="padding:13px;font-size:13.5px;font-weight:800">He is the imposter</button>' +
          '<button class="btn ghost" data-oddcall="clean" style="padding:13px;font-size:13.5px;font-weight:800">He is clean</button>';
        $('oddCallMsg').textContent = 'You had the word, so the call is yours.';
      } else {
        cb.innerHTML = '';
        $('oddCallMsg').textContent = 'Waiting for ' + (o.players.filter(function (p) { return p.id !== S.playerId; })[0] || {}).name + ' to call it.';
      }
    }
  }
  var mBox = $('oddModeBox');
  if (mBox) {
    var preRound = o.phase === 'deal' || o.phase === 'set' || (o.phase === 'clue' && (!o.clues || !o.clues.length));
    mBox.classList.toggle('hidden', !preRound || o.playerCount > 2);
    $('oddModeDeal').setAttribute('aria-pressed', o.mode === 'set' ? 'false' : 'true');
    $('oddModeSet').setAttribute('aria-pressed', o.mode === 'set' ? 'true' : 'false');
    $('oddModeBoxNote').textContent = o.mode === 'set'
      ? ccT('One of you writes the word, then chooses who holds it. The other is the imposter.', '\u0648\u0627\u062d\u062f \u0645\u0646\u0643\u0646 \u064a\u0643\u062a\u0628 \u0627\u0644\u0643\u0644\u0645\u0629\u060c \u0648\u0628\u0639\u062f\u064a\u0646 \u064a\u062e\u062a\u0627\u0631 \u0645\u064a\u0646 \u064a\u0627\u062e\u062f\u0647\u0627. \u0627\u0644\u062a\u0627\u0646\u064a \u0647\u0648 \u0627\u0644\u062c\u0627\u0633\u0648\u0633.')
      : ccT('Everyone gets the same word and one of you gets nothing.', '\u0643\u0644\u0646\u0627 \u0646\u0627\u062e\u062f \u0646\u0641\u0633 \u0627\u0644\u0643\u0644\u0645\u0629 \u0648\u0648\u0627\u062d\u062f \u0645\u0646\u0643\u0646 \u0645\u0627 \u0628\u064a\u0627\u062e\u062f \u0634\u064a.');
  }
  var setBox = $('oddSetBox');
  if (setBox) {
    var canSetNow = o.mode === 'set' && o.phase === 'set' && o.playerCount === 2;
    setBox.classList.toggle('hidden', !canSetNow);
  }
  var modeLine = $('oddMode');
  if (modeLine) {
    modeLine.textContent = o.callMode
      ? 'Two players: no vote. The one who had the word calls it at the end.'
      : (o.playerCount >= 3 ? 'Three or more: everyone votes for who they think has no word.' : '');
    modeLine.classList.toggle('hidden', !modeLine.textContent);
  }
  var voteBox = $('oddVoteBox');
  voteBox.classList.toggle('hidden', o.phase !== 'vote');
  if (o.phase === 'vote') {
    var row = $('oddVoteRow');
    row.innerHTML = (o.players || []).filter(function (p) { return p.id !== S.playerId; }).map(function (p) {
      var on = o.myVote === p.id;
      return '<button class="btn ghost" data-oddvote="' + p.id + '" style="padding:12px;font-size:14px;font-weight:800;' + (on ? 'border-color:#ffd166;background:rgba(255,209,102,.14)' : '') + '">' + escText(p.name) + '</button>';
    }).join('');
    $('oddVoteMsg').textContent = o.myVote
      ? 'Vote in. ' + o.votesIn + ' of ' + o.playerCount + ' have voted.'
      : 'Tap a name. You cannot vote for yourself.';
  }

  if (needMore) {
    ['oddClueBox', 'oddVoteBox', 'oddCluesCard', 'oddReveal', 'oddWrap', 'oddHide', 'oddCallBox'].forEach(function (id) {
      var el = $(id); if (el) el.classList.add('hidden');
    });
    $('oddSub').textContent = '';
  } else {
    // the room has enough players now: the seats that sat through the waiting screen get their card back
    var w = $('oddWrap'); if (w) w.classList.remove('hidden');
    hide.classList.toggle('hidden', !oddShown(st));
  }
  if (o.phase === 'reveal' && !oddWasOver) { Sfx.win(); oddWasOver = true; }
  if (o.phase !== 'reveal') oddWasOver = false;
  var rev = $('oddReveal');
  rev.classList.toggle('hidden', o.phase !== 'reveal' || !o.reveal);
  if (o.phase === 'reveal' && o.reveal) {
    var r = o.reveal;
    var mine = r.oddId === S.playerId;
    var head = r.caught ? 'The crew caught the imposter' : 'The imposter got away';
    if (r.matchOver) head = r.matchWinner === 'crew' ? 'The crew wins the match' : 'The imposter survives the match';
    if (r.mode === 'call') head = mine ? (r.right ? 'You got called out' : 'You got away with it') : (r.right ? 'You called it right' : 'You called it wrong');
    var ballots = (r.ballots || []).map(function (b, bi) {
      var zebra = bi % 2 ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.015)';
      return '<div dir="' + (LANG === 'ar' ? 'rtl' : 'ltr') + '" style="display:grid;grid-template-columns:17px minmax(0,1fr) 16px minmax(0,1fr);align-items:center;gap:6px;font-size:13px;padding:4px 6px;background:' + zebra + ';border-radius:6px">' +
        '<span></span>' +
        '<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + escText(b.fromName) + '</span>' +
        '<span style="color:#9a93b8;text-align:center">' + (LANG === 'ar' ? '\u2190' : '\u2192') + '</span>' +
        '<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right;font-weight:700">' + escText(b.toName) + (b.right ? ' \u2713' : '') + '</span></div>';
    }).join('');
    rev.innerHTML = '<div style="text-align:center;font-size:20px;font-weight:800">' + escText(head) + '</div>' +
      '<div id="oddRevealLine" style="text-align:center;font-size:13px;color:#c9bfff;margin-top:6px">' + oddRevealBody(r) + '</div>' +
      (r.eliminatedName ? '<div style="text-align:center;font-size:12px;color:#fda4af;margin-top:4px">' + escText(r.eliminatedName) + ' is out of the game.</div>' : '') +
      (r.hint ? '<div style="text-align:center;font-size:12px;color:#9a93b8;margin-top:4px">Hint: ' + escText(r.hint) + '</div>' : '') +
      (r.mode === 'call' ? '' : '<div style="text-align:center;font-size:12px;color:#9a93b8;margin-top:6px">' + (mine ? (r.caught ? 'They saw through you.' : 'You survived the vote.') : (r.iVotedRight ? 'You voted right.' : 'You voted for someone else.')) + '</div>') +
      (ballots ? '<div style="margin-top:14px"><div style="font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:800;margin:0 0 6px">Who voted for whom</div><div style="display:flex;flex-direction:column;gap:5px">' + ballots + '</div></div>' : '') +
      '<div style="font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:800;margin:14px 0 6px">Points so far</div>' +
      '<div style="display:flex;flex-direction:column;margin-top:6px;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.08)">' + (function () {
        var ranked = (o.players || []).slice().sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
        var out = '', prev = null, prevRank = 0;
        ranked.forEach(function (p, pi) {
          var sc = p.score || 0;
          var rank = (prev !== null && sc === prev) ? prevRank : pi + 1;
          prev = sc; prevRank = rank;
          var zb = pi % 2 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.015)';
          var lead = rank === 1 && sc > 0;
          out += '<div dir="' + (LANG === 'ar' ? 'rtl' : 'ltr') + '" style="display:grid;grid-template-columns:22px minmax(0,1fr) 42px;align-items:center;background:' + zb + '">' +
            '<div style="padding:6px 6px;font-size:11px;font-weight:800;color:' + (lead ? '#ffd166' : 'var(--muted)') + ';text-align:center;font-variant-numeric:tabular-nums">' + rank + '</div>' +
            '<div dir="auto" style="padding:6px 4px;font-size:13px;font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:start;' + (p.out ? 'opacity:.45;text-decoration:line-through' : '') + '">' + escText(p.name) + '</div>' +
            '<div style="padding:6px 6px;font-size:15px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;color:' + (lead ? '#ffd166' : '#f6f4ff') + '">' + sc + '</div></div>';
        });
        return out;
      })() + '</div>' +
      (r.matchOver ? '' : '<button class="btn primary" id="oddNext" style="margin-top:10px">Next round</button>');
    // the name lands a beat after the reveal, so the room looks up before it reads who it was
    var revKey = (o.round || 1) + ':' + (r.word || '') + ':' + (r.mode || '');
    if (oddRevealHeld !== revKey) {
      oddRevealHeld = revKey;
      var lineEl = $('oddRevealLine');
      if (lineEl) {
        var fullLine = lineEl.textContent;
        // the name always arrives: whichever timer fires first lands it, and a lost
        // timer still lands it late rather than leaving the sentence held forever
        var landed = false;
        var land = function () {
          if (landed) return;
          landed = true;
          var el = $('oddRevealLine');
          if (!el) return;
          el.textContent = fullLine;
          window.__revealLandAt = Date.now();
          el.classList.remove('held');
          el.classList.add('landed');
        };
        lineEl.textContent = LANG === 'ar' ? '\u0627\u0644\u062c\u0627\u0633\u0648\u0633 \u0643\u0627\u0646\u2026' : 'The imposter was\u2026';
        lineEl.classList.add('held');
        window.__revealHeldAt = Date.now();
        Sfx.yourTurn();
        setTimeout(land, 780);
        setTimeout(land, 1500);
      }
    }
  }
}
document.addEventListener('click', function (ev) {
  var t = ev.target;
  if (t && t.id === 'oddFlip') { if (S.state && S.state.odd) { oddSeenRound = S.state.odd.round; renderOdd(S.state); } return; }
  if (t && t.id === 'oddHide') { oddSeenRound = -1; renderOdd(S.state); return; }
  if (t && t.id === 'oddNext') { post('/api/odd/next', { code: S.code, playerId: S.playerId }); return; }
  if (t && t.id === 'oddClueSend') {
    var v = ($('oddClueInput').value || '').trim();
    if (!v) { $('oddClueMsg').textContent = 'Type a word first.'; return; }
    $('oddClueMsg').textContent = '';
    post('/api/odd/clue', { code: S.code, playerId: S.playerId, text: v }).then(function (r) {
      if (!r.ok) { $('oddClueMsg').textContent = (r.body && r.body.error) || 'Not now.'; return; }
      $('oddClueInput').value = '';
    });
    return;
  }
  var c2 = t && t.getAttribute && t.getAttribute('data-oddcall');
  if (c2) { post('/api/odd/call', { code: S.code, playerId: S.playerId, call: c2 }); return; }
  var v2 = t && t.getAttribute && t.getAttribute('data-oddvote');
  if (v2) { post('/api/odd/vote', { code: S.code, playerId: S.playerId, targetId: v2 }); }
});

function renderEscape(st, started) {
  var e = st.escape;
  if (!e) return;
  escAwait = !!e.awaiting;
  escLeft = escAwait ? e.totalMs : e.msLeft; escAt = Date.now();
  lastEscape = e;
  var ch = e.chapter || { id: 'lighthouse', num: 'I', title: 'The Lighthouse', place: 'Last Watch', eyebrow: 'Chapter I', palette: { sky: '#061a26', deep: '#0b3140' } };
  var scene = $('escScene');
  scene.className = 'qcard esc-scene scene-' + ch.id;
  scene.style.background = 'linear-gradient(165deg,' + ch.palette.sky + ',' + ch.palette.deep + ')';
  var art = $('escArt');
  if (art && art.getAttribute('data-ch') !== ch.id) { art.innerHTML = escArt(ch.id); art.setAttribute('data-ch', ch.id); }
  $('escTimer').textContent = mmss(escLeft);
  var bw = $('escBegin');
  if (bw) {
    bw.classList.toggle('hidden', !escAwait);
    var bb = $('escBeginBtn');
    if (bb) {
      bb.disabled = !!e.myBegin;
      bb.textContent = e.myBegin ? 'Waiting for your partner…' : 'Begin · start the clock';
    }
    var bn = $('escBeginNote');
    if (bn) bn.textContent = e.myBegin
      ? 'You are ready. The clock starts when your partner taps Begin.'
      : (e.partnerBegin ? 'Your partner is ready. Tap Begin and the clock starts.' : 'Read the intro out loud. The 15 minutes start when you both tap Begin.');
  }
  $('escLocks').textContent = e.solved.length + ' / ' + e.total + ' locks';
  if (e.solved.length > (ESC_SOLVED_N || 0)) { $('escLocks').classList.remove('swing'); void $('escLocks').offsetWidth; $('escLocks').classList.add('swing'); }
  ESC_SOLVED_N = e.solved.length;
  $('escRole').textContent = e.roleLabel || '';
  var tag = $('escChapterTag');
  if (tag) tag.textContent = 'Chapter ' + ch.num + ' \u00b7 ' + ch.title;
  $('escEyebrow').style.display = 'none';
  var tb = $('escTitleBig');
  var titleTxt = (LANG === 'ar' ? (langLookup(langKey(ch.title)) || ch.title) : ch.title);
  if (tb) tb.textContent = titleTxt;
  var pl = $('escPlace');
  var placeTxt = 'Chapter ' + ch.num + ' \u00b7 ' + (ch.place || '');
  if (LANG === 'ar') placeTxt = langLookup(langKey(placeTxt)) || placeTxt;
  if (pl) pl.textContent = placeTxt;
  var sub = '';
  if (e.won) sub = (e.clockRan && Number(e.msLeft) > 0)
    ? ccT('Out with ' + mmss(e.msLeft) + ' to spare.', 'طلعت وباقي ' + mmss(e.msLeft) + '.')
    : ccT('You got out.', 'طلعت.');
  else if (e.lost) sub = ccT('The clock ran out.', 'خلص الوقت.');
  else if (e.solved.length >= e.total) sub = ccT('Everything is open. ' + (e.finale && e.finale.title ? e.finale.title + ' is waiting.' : ''), 'كل شي انفتح. ' + (e.finale && e.finale.title ? 'باقي ' + ccD(e.finale.title) + '.' : ''));
  else if (e.solved.length) sub = ccT(e.solved.length + ' of ' + e.total + ' open. Keep talking.', e.solved.length + ' من ' + e.total + ' انفتحوا. كمّلوا حكي.');
  else sub = ccT('Nothing is open yet. Read your side out to your partner.', 'ما انفتح شي بعد. اقرأ شقّك لرفيقك.');
  $('escSub').textContent = sub;
  $('escScene').classList.toggle('hidden', !!(e.won || e.lost));
  if (e.won) $('escLine').textContent = e.winLine || ccT('You are out.', 'طلعت.');
  else if (e.lost) $('escLine').textContent = e.loseLine || ccT('Out of time.', 'خلص الوقت.');
  else if (e.solved.length >= e.total) $('escLine').textContent = ccT('The last lock is open.', 'آخر قفل انفتح.');
  else if (e.solved.length) $('escLine').textContent = e.solved.length + ccT(e.solved.length === 1 ? ' lock open.' : ' locks open.', e.solved.length === 1 ? ' قفل انفتح.' : ' أقفال انفتحوا.');
  else {
    var introTxt = e.intro || '';
    if (LANG === 'ar') introTxt = langLookup(langKey(introTxt)) || introTxt;
    escType($('escLine'), introTxt);
  }

  var clues = (e.stations || []).filter(function (s) { return !s.solved; });
  var box = $('escClues');
  box.innerHTML = clues.map(function (s, i) {
    return '<div style="display:flex;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(255,209,102,.07);border:1px solid rgba(255,209,102,.22)">' +
      '<div style="flex:0 0 auto;width:22px;height:22px;border-radius:8px;background:rgba(255,209,102,.16);color:#ffd166;font-weight:800;font-size:12px;display:grid;place-items:center">' + (i + 1) + '</div>' +
      '<div style="min-width:0"><div style="font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#ffd166;font-weight:800">' + escText(s.title) + '</div>' +
      '<div style="font-size:13px;line-height:1.4;color:#f2ecff;margin-top:2px">' + escText(s.clue) + '</div></div></div>';
  }).join('');
  $('escSide').classList.toggle('hidden', !clues.length || e.won || e.lost);
  $('escSideTitle').textContent = 'Your side of the room';

  var keep = {}, active = document.activeElement, activeInEsc = active && active.id && String(active.id).indexOf('escIn-') === 0;
  [].forEach.call(document.querySelectorAll('#escStations input'), function (i) { keep[i.id] = i.value; });

  var html = (e.stations || []).map(function (s) {
    if (s.solved) {
      return '<div class="card" style="padding:13px;gap:6px;border-color:rgba(34,197,94,.35);background:rgba(34,197,94,.07)">' +
        '<div style="display:flex;align-items:center;gap:8px"><div style="font-weight:800;font-size:14px">' + escText(s.title) + '</div><div style="flex:1"></div>' +
        '<div style="font-size:10px;font-weight:800;letter-spacing:.1em;color:#4ade80">' + ccT('OPEN \u2713', '\u0645\u0641\u062a\u0648\u062d \u2713') + '</div></div>' +
        '<div style="font-size:12px;line-height:1.4;color:#c9f7d8">' + escText(s.found) + '</div></div>';
    }
    var numeric = String(s.slot || '').indexOf('digit') > -1;
    return '<div class="card" id="escCard-' + s.id + '" style="padding:13px;gap:8px">' +
      '<div style="display:flex;align-items:center;gap:8px"><div style="font-weight:800;font-size:14px">' + escText(s.title) + '</div><div style="flex:1"></div>' +
      '<div style="font-size:10px;font-weight:800;letter-spacing:.1em;color:#ffd166">' + ccT('LOCKED', '\u0645\u0633\u0643\u0651\u0631') + '</div></div>' +
      '<div style="font-size:12px;line-height:1.4;color:#a9a2c0">' + escText(s.prompt) + '</div>' +
      '<div style="display:flex;gap:8px">' +
      '<input id="escIn-' + s.id + '" maxlength="8" placeholder="' + escText(s.slot) + '" ' + (numeric ? 'inputmode="numeric" ' : 'autocapitalize="characters" ') + 'autocomplete="off" spellcheck="false" style="margin:0;letter-spacing:.18em;font-weight:800;text-transform:uppercase">' +
      '<button class="btn primary" data-esc="' + s.id + '" style="padding:10px 15px;font-size:14px">' + ccT('Unlock', '\u0627\u0641\u062a\u062d') + '</button></div>' +
      '<div id="escMsg-' + s.id + '" style="font-size:12px;color:#fda4af;min-height:14px">' + escText(escNotes[s.id] || '') + '</div></div>';
  }).join('');
  $('escStations').innerHTML = html;
  $('escStations').classList.toggle('hidden', !!(e.won || e.lost));
  [].forEach.call(document.querySelectorAll('#escStations input'), function (i) { if (keep[i.id]) i.value = keep[i.id]; });
  if (activeInEsc && document.getElementById(active.id)) {
    var el = document.getElementById(active.id);
    el.focus();
    try { el.setSelectionRange(el.value.length, el.value.length); } catch (err) {}
  }

  renderFinale(e);
  renderEscEnd(e);
  escScrollSync();
}
function escScrollSync() {
  var sc = $('escScene'), h = $('escScrollHint');
  if (!sc || !h) return;
  var top = sc.getBoundingClientRect().top, last = null;
  [].forEach.call(sc.children, function (k) {
    if (getComputedStyle(k).position === 'absolute') return;
    var b = k.getBoundingClientRect().bottom - top;
    if (last === null || b > last) last = b;
  });
  var over = (last === null ? 0 : last) - sc.clientHeight;
  var atEnd = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 6;
  sc.classList.toggle('esc-more', over > 4);
  h.classList.toggle('hidden', over <= 4 || atEnd);
}
if (typeof window !== 'undefined' && !window.__escScrollBound) {
  window.__escScrollBound = true;
  window.addEventListener('scroll', function () { if (typeof escScrollSync === 'function') escScrollSync(); }, true);
  window.addEventListener('resize', function () { if (typeof escScrollSync === 'function') escScrollSync(); });
}

function renderFinale(e) {
  var lamp = $('escLamp');
  var f = e.finale || {};
  var show = f.open && !e.won && !e.lost;
  lamp.classList.toggle('hidden', !show);
  if (!show) return;
  var head = '<div style="display:flex;align-items:center;gap:8px"><div style="font-weight:800;font-size:15px">' + escText(ccD(f.title)) + '</div><div style="flex:1"></div>' +
    '<div style="font-size:10px;font-weight:800;letter-spacing:.1em;color:#ffd166">' + (f.type === 'code' ? ccT('TWO HALVES', '\u0646\u0635\u0651\u064a\u0646') : f.type === 'together' ? ccT('TWO HANDS', '\u0625\u064a\u062f\u064a\u0646') : ccT('TWO SWITCHES', '\u0633\u0648\u064a\u062a\u0634\u064a\u0646')) + '</div></div>' +
    '<div style="font-size:12px;line-height:1.45;color:#a9a2c0">' + escText(ccD(f.note)) + '</div>';
  var body = '';

  if (f.type === 'sequence') {
    var all = f.mine || [];
    var setCols = (f.pressed || []).map(function (c) { return (f.colors && f.colors[c]) || '#7c4dff'; });
    var beams = setCols.length
      ? setCols.map(function (c, i) { return c + ' ' + (i * 360 / setCols.length) + 'deg ' + ((i + 1) * 360 / setCols.length) + 'deg'; }).join(',')
      : 'rgba(255,255,255,.10) 0deg 360deg';
    var glow = setCols.length ? setCols[setCols.length - 1] : 'rgba(255,255,255,.12)';
    var slots = all.map(function (c, i) {
      var on = i < setCols.length;
      return '<div style="width:22px;height:22px;border-radius:6px;flex:0 0 auto;background:' + (on ? setCols[i] : 'rgba(255,255,255,.06)') + ';border:1px solid ' + (on ? setCols[i] : 'rgba(255,255,255,.18)') + ';box-shadow:' + (on ? '0 0 10px ' + setCols[i] : 'none') + '"></div>';
    }).join('');
    var mine = all.map(function (c) {
      var set = f.pressed.indexOf(c) > -1;
      var col = (f.colors && f.colors[c]) || '#7c4dff';
      return '<button class="btn" data-lamp="' + c + '" ' + (f.ready ? 'disabled' : '') + ' style="flex:1;padding:14px 8px;font-size:13px;font-weight:800;background:' + (set ? col : 'rgba(255,255,255,.05)') + ';color:' + (set ? '#0b0714' : '#f6f4ff') + ';border:1px solid ' + (set ? col : col + '66') + ';box-shadow:' + (set ? '0 0 14px ' + col + '88' : 'inset 0 0 0 1px rgba(0,0,0,.25)') + '">' + escText(ccD((f.labels && f.labels[c]) || c)) + '</button>';
    }).join('');
    body = '<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.10)">' +
        '<div style="width:44px;height:44px;border-radius:50%;flex:0 0 auto;background:conic-gradient(' + beams + ');border:2px solid rgba(255,255,255,.35);box-shadow:0 0 20px ' + glow + ',inset 0 0 10px rgba(0,0,0,.55)"></div>' +
        '<div style="min-width:0"><div style="font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#cfc9e6;font-weight:800;margin-bottom:4px">' + ccT('Your switches, in order', '\u0633\u0648\u064a\u062a\u0634\u0627\u062a\u0643\u060c \u0628\u0627\u0644\u062a\u0631\u062a\u064a\u0628') + '</div>' +
        '<div style="display:flex;gap:5px">' + slots + '</div></div></div>' +
      '<div style="display:flex;gap:8px">' + mine + '</div>' +
      '<div style="font-size:12px;color:#9a93b8">' + ccT('Your side: ' + f.pressed.length + ' of ' + all.length + ' set \u00b7 ' + ccD(f.partnerLabel) + ': ' + f.partnerPressed + ' of ' + (f.partnerTotal || 2) + ' set', '\u062c\u0647\u062a\u0643: ' + f.pressed.length + ' \u0645\u0646 ' + all.length + ' \u00b7 ' + ccD(f.partnerLabel) + ': ' + f.partnerPressed + ' \u0645\u0646 ' + (f.partnerTotal || 2)) + '</div>';
  } else if (f.type === 'together') {
    body = '<button class="btn primary" id="escPull" style="padding:15px;font-size:15px;font-weight:800">' + escText(ccD(f.mineLabel || 'Pull')) + '</button>' +
      '<div style="font-size:12px;color:#9a93b8;line-height:1.45">' + (f.pulled ? ccT('You are holding it. Your partner has about two seconds to pull.', '\u0625\u0646\u062a \u0645\u0627\u0633\u0643\u0647\u0627. \u0634\u0631\u064a\u0643\u0643 \u0639\u0646\u062f\u0648 \u062a\u0642\u0631\u064a\u0628\u0627\u064b \u062b\u0627\u0646\u064a\u062a\u064a\u0646 \u064a\u0633\u062d\u0628.') : (f.partnerPulled ? ccT('Your partner is holding theirs. Pull now.', '\u0634\u0631\u064a\u0643\u0643 \u0645\u0627\u0633\u0643 \u062d\u0642\u0647. \u0627\u0633\u062d\u0628 \u0647\u0644\u0642.') : ccT('Neither valve is pulled. Count it out loud together.', '\u0645\u0627 \u062d\u062f\u0627 \u0633\u0627\u062d\u0628. \u0639\u062f\u0648\u0647\u0627 \u0639\u0627\u0644\u064a \u0633\u0648\u0627.'))) + '</div>' +
      '<div style="font-size:11px;color:#6f6890">' + ccT('It only holds if both of you pull within ' + Math.round((f.window || 2500) / 100) / 10 + ' seconds.', '\u0645\u0627 \u0628\u064a\u0645\u0633\u0643 \u0625\u0644\u0627 \u0625\u0630\u0627 \u0633\u062d\u0628\u062a\u0648 \u0627\u0644\u062a\u0646\u064a\u0646 \u0628\u062d\u062f\u0648\u062f ' + Math.round((f.window || 2500) / 100) / 10 + ' \u062b\u0627\u0646\u064a\u0629.') + '</div>';
  } else {
    body = '<div style="display:flex;align-items:center;gap:10px;padding:12px;border-radius:14px;background:rgba(167,139,250,.12);border:1px solid rgba(167,139,250,.3)">' +
      '<div style="font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#c4b5fd;font-weight:800">' + ccT('Your half', '\u0646\u0635\u0651\u0643') + '</div>' +
      '<div style="font-size:26px;font-weight:800;letter-spacing:.16em">' + escText(f.half || '') + '</div></div>' +
      '<div style="display:flex;gap:8px"><input id="escCode" maxlength="' + (f.len || 4) + '" inputmode="numeric" placeholder="' + ccT((f.len || 4) + ' digits', (f.len || 4) + ' \u0623\u0631\u0642\u0627\u0645') + '" autocomplete="off" style="margin:0;letter-spacing:.2em;font-weight:800">' +
      '<button class="btn primary" id="escCodeGo" style="padding:10px 15px;font-size:14px">' + ccT('Enter', '\u062f\u062e\u0648\u0644') + '</button></div>' +
      '<div style="font-size:12px;color:#9a93b8">' + ccT('You: ' + (f.myDone ? 'in \u2713' : 'not yet') + ' \u00b7 ' + ccD(f.partnerLabel) + ': ' + (f.partnerDone ? 'in \u2713' : 'not yet'), '\u0625\u0646\u062a: ' + (f.myDone ? '\u062f\u0627\u062e\u0644 \u2713' : '\u0644\u0633\u0651\u0627') + ' \u00b7 ' + ccD(f.partnerLabel) + ': ' + (f.partnerDone ? '\u062f\u0627\u062e\u0644 \u2713' : '\u0644\u0633\u0651\u0627')) + '</div>';
  }
  lamp.innerHTML = head + body + '<div id="escMsg-lamp" style="font-size:12px;color:#fda4af;min-height:14px">' + escText(escNotes.lamp || '') + '</div>';
}

function renderEscEnd(e) {
  var end = $('escEnd');
  var over = !!(e.won || e.lost);
  end.classList.toggle('hidden', !over);
  if (!over) return;
  if (e.won) {
    end.innerHTML = '<div style="text-align:center"><div style="width:64px;height:64px;border-radius:50%;margin:0 auto;background:radial-gradient(circle at 50% 45%,#fde68a,#f59e0b 60%,rgba(245,158,11,.15) 72%);box-shadow:0 0 34px rgba(245,158,11,.55)"></div>' +
      '<div style="font-size:24px;font-weight:800;margin-top:10px">' + ccT('You got out', '\u0637\u0644\u0639\u062a') + '</div>' +
      '<div style="font-size:13px;color:#c9bfff;margin-top:6px">' + ((e.clockRan && Number(e.msLeft) > 0)
        ? ccT(escText(ccD(e.winLine || '')) + ' ' + mmss(e.msLeft) + ' to spare.', '\u0628\u0627\u0642\u064a ' + mmss(e.msLeft) + '.')
        : escText(ccD(e.winLine || ''))) + '</div></div>' +
      '<div style="display:flex;gap:10px;text-align:center;margin-top:6px">' +
      '<div style="flex:1"><div style="font-size:22px;font-weight:800">' + (e.clockRan ? mmss((e.timeUsed || 0) * 1000) : '\u2014') + '</div><div style="font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:800">' + ccT('Time used', '\u0627\u0644\u0648\u0642\u062a \u0627\u0644\u0645\u0633\u062a\u0639\u0645\u0644') + '</div></div>' +
      '<div style="flex:1"><div style="font-size:22px;font-weight:800">' + (e.wrong || 0) + '</div><div style="font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:800">' + ccT('Wrong tries', '\u0645\u062d\u0627\u0648\u0644\u0627\u062a \u063a\u0644\u0637') + '</div></div>' +
      '</div>' +
      (function () {
        // the next chapter, in the same room with the same two players
        var order = ['lighthouse', 'train', 'attic'];
        var at = order.indexOf(((e.chapter || {}).id) || '');
        var nx = (at >= 0 && at < order.length - 1) ? CHAPTER_META[at + 1] : null;
        if (!nx) return '';
        return '<button class="btn primary" id="escNextChapter" style="margin-top:4px">' + ccT('Next chapter: ' + nx.title, '\u0627\u0644\u0641\u0635\u0644 \u0627\u0644\u062c\u0627\u064a: ' + ccD(nx.title)) + '</button>';
      })() +
      '<button class="btn ghost" id="escAgain" style="margin-top:4px">' + ccT('Play again', '\u0627\u0644\u0639\u0628\u0647\u0627 \u0645\u0631\u0629 \u062a\u0627\u0646\u064a\u0629') + '</button>';
  } else {
    end.innerHTML = '<div style="text-align:center"><div style="width:64px;height:64px;border-radius:50%;margin:0 auto;background:#1b1830;border:1px solid rgba(255,255,255,.16)"></div>' +
      '<div style="font-size:24px;font-weight:800;margin-top:10px">' + ccT('Out of time', '\u062e\u0644\u0635 \u0627\u0644\u0648\u0642\u062a') + '</div>' +
      '<div style="font-size:13px;color:#c9bfff;margin-top:6px">' + ccT(escText(ccD(e.loseLine || '')) + ' The room resets.', '\u0627\u0644\u063a\u0631\u0641\u0629 \u0628\u062a\u0631\u062c\u0639 \u0645\u0646 \u0627\u0644\u0623\u0648\u0651\u0644.') + '</div></div>' +
      '<button class="btn primary" id="escAgain" style="margin-top:4px">' + ccT('Try again', '\u062c\u0631\u0651\u0628 \u062a\u0627\u0646\u064a') + '</button>';
  }
}

function escUnlock(id) {
  var input = $('escIn-' + id);
  if (!input) return;
  var v = input.value.trim();
  if (!v) { escSetMsg(id, 'Type the answer first.'); return; }
  post('/api/escape/unlock', { code: S.code, playerId: S.playerId, station: id, answer: v }).then(function (r) {
    if (!r.ok) { escSetMsg(id, (r.body && r.body.error) || 'Not now.'); return; }
    if (r.body && r.body.ok === false) {
      var msg = (r.body.error || 'Not it.');
      if (r.body.hint) msg += ' Hint: ' + r.body.hint;
      escSetMsg(id, msg);
      escShake(id); input.value = ''; input.focus(); return;
    }
    escNotes[id] = '';
    input.value = '';
  });
}

document.addEventListener('click', function (ev) {
  var t = ev.target;
  var un = t && t.getAttribute && t.getAttribute('data-esc');
  if (un) { escUnlock(un); return; }
  var lamp = t && t.getAttribute && t.getAttribute('data-lamp');
  if (lamp) {
    escNotes.lamp = '';
    post('/api/escape/finale', { code: S.code, playerId: S.playerId, color: lamp }).then(function (r) {
      if (r.ok && r.body && r.body.ok === false) { escNotes.lamp = 'The switch springs back. That is not the order.'; escShake('lamp'); }
      else if (!r.ok) escNotes.lamp = (r.body && r.body.error) || 'Not now.';
    });
    return;
  }
  if (t && t.id === 'escPull') {
    escNotes.lamp = '';
    post('/api/escape/finale', { code: S.code, playerId: S.playerId }).then(function (r) {
      if (r.ok && r.body && r.body.ok === false) { escNotes.lamp = 'The valve kicks back.'; escShake('lamp'); }
      else if (!r.ok) escNotes.lamp = (r.body && r.body.error) || 'Not now.';
    });
    return;
  }
  if (t && t.id === 'escCodeGo') {
    var inp = $('escCode');
    var v = inp ? inp.value.trim() : '';
    if (!v) { escNotes.lamp = 'Enter the four digits.'; return; }
    post('/api/escape/finale', { code: S.code, playerId: S.playerId, code: v }).then(function (r) {
      if (r.ok && r.body && r.body.ok === false) { escNotes.lamp = 'The dials spin back. Not that number.'; escShake('lamp'); if (inp) { inp.value = ''; inp.focus(); } }
      else if (!r.ok) escNotes.lamp = (r.body && r.body.error) || 'Not now.';
      else escNotes.lamp = '';
    });
    return;
  }
  if (t && t.id === 'escSound') {
    if (ESC_AUDIO.on) escSoundStop();
    else if (S.code && lastEscape) escSoundStart((lastEscape.chapter && lastEscape.chapter.id) || 'lighthouse');
    return;
  }
  if (t.id === 'escBeginBtn') {
    post('/api/escape/begin', { code: S.code, playerId: S.playerId });
    t.disabled = true;
    t.textContent = 'Waiting for your partner…';
    return;
  }
  if (t && t.id === 'escNextChapter') {
    escNotes = {};
    escTyped = {};
    post('/api/escape/next-chapter', { code: S.code, playerId: S.playerId });
    t.disabled = true;
    return;
  }
  if (t && t.id === 'escAgain') {
    escNotes = {};
    escTyped = {};
    post('/api/restart', { code: S.code, playerId: S.playerId });
  }
});

setInterval(function () {
  var el = $('escTimer');
  if (!el || escLeft === null || escLeft === undefined) return;
  if ($('escView').classList.contains('hidden')) return;
  var left = escAwait ? escLeft : escLeft - (Date.now() - escAt);
  el.textContent = mmss(Math.max(0, left));
  var low = left <= 120000 && left > 0;
  el.style.color = low ? '#ffb020' : '';
  if (low && !el._tick) { el._tick = setInterval(function () { if (ESC_AUDIO.on) sndTone(880, 0.04, 'sine', 0.02); }, 1000); }
  if (!low && el._tick) { clearInterval(el._tick); el._tick = null; }
}, 500);


document.addEventListener('click', function (ev) {
  var t = ev.target;
  if (!t || !t.id) return;
  if (t.id === 'oddAddWord') {
    var w = (document.getElementById('oddWordInput').value || '').trim();
    var h = (document.getElementById('oddHintInput').value || '').trim();
    var note = document.getElementById('oddWordNote');
    if (w.length < 2) { if (note) { note.style.color = '#fda4af'; note.textContent = 'Type a word first.'; } return; }
    post('/api/odd/custom', { code: S.code, playerId: S.playerId, word: w, hint: h }).then(function (r) {
      if (!note) return;
      if (r.ok) {
        note.style.color = '#7ef0b0';
        note.textContent = '"' + w + '" is in. ' + (r.body && r.body.count ? r.body.count + ' of your own in the rotation.' : '');
        document.getElementById('oddWordInput').value = '';
        document.getElementById('oddHintInput').value = '';
      } else {
        note.style.color = '#fda4af';
        note.textContent = (r.body && r.body.error) || 'Could not add it.';
      }
    });
  }
});

// ---- categories and saved custom cards --------------------------------
var CATS = {
  popular: { label: 'Popular', note: 'Its own deck: the broad, funny, most-playable cards.' },
  normal: { label: 'Normal', note: 'Its own deck: everyday, relatable cards.' },
  party: { label: 'Party', note: 'Its own deck: the loud night-out cards.' },
  couple: { label: 'For Couple', note: 'Its own deck: couples and relationships, nothing explicit.' },
  teens: { label: 'Teens', note: 'Its own deck: clean and suitable for teenagers.' }
};
var CATEGORY = 'popular';
function setCategory(k) {
  CATEGORY = CATS[k] ? k : 'popular';
  [].forEach.call(document.querySelectorAll('#catRow .cat'), function (b) {
    b.setAttribute('aria-pressed', b.dataset.cat === CATEGORY ? 'true' : 'false');
  });
  if ($('catNote')) $('catNote').textContent = CATS[CATEGORY].note;
}
// the category is picked inside the never-have-i-ever room, not on the home page
[].forEach.call(document.querySelectorAll('#roomCatRow .rcat'), function (b) {
  b.onclick = function () {
    var cat = b.getAttribute('data-rcat');
    if (!S.code || !cat) return;
    if (cat === ((S.state && S.state.category) || 'popular')) return;
    post('/api/category', { code: S.code, playerId: S.playerId, category: cat });
  };
});
[].forEach.call(document.querySelectorAll('#catRow .cat'), function (b) {
  b.onclick = function () { setCategory(b.dataset.cat); };
});

var SAVED = 'fingers-custom';
function savedCards() {
  try {
    var v = JSON.parse(localStorage.getItem(SAVED) || '{}');
    return { nhie: Array.isArray(v.nhie) ? v.nhie : [], truth: Array.isArray(v.truth) ? v.truth : [], dare: Array.isArray(v.dare) ? v.dare : [] };
  } catch (e) { return { nhie: [], truth: [], dare: [] }; }
}
function saveCards(v) { try { localStorage.setItem(SAVED, JSON.stringify(v)); } catch (e) {} }
function harvestCards(list) {
  if (!Array.isArray(list) || !list.length) return;
  var v = savedCards(), added = false;
  list.forEach(function (c) {
    var text = String((c && c.text) || '').trim();
    if (text.length < 6) return;
    // only ever keep my own cards on my own device
    if (c.byId) { if (!S.playerId || c.byId !== S.playerId) return; }
    else if (String(c.by || '') !== String(S.name || '')) return;
    var key = c.kind === 'dare' ? 'dare' : c.kind === 'truth' ? 'truth' : 'nhie';
    var pool = v[key];
    if (pool.some(function (x) { return x.text === text; })) return;
    pool.push({ text: text, by: String(c.by || 'saved').slice(0, 16) });
    added = true;
  });
  if (added) { saveCards(v); refreshSaved(); }
}
function refreshSaved() {
  var v = savedCards();
  var total = v.nhie.length + v.truth.length + v.dare.length;
  var note = $('savedNote');
  if (!note) return;
  note.textContent = total
    ? 'Your saved cards: ' + total + ' (they start in your next room of the same game).'
    : 'No saved custom cards yet. Cards you add in a room are kept here when it closes.';
  $('savedClear').classList.toggle('hidden', !total);
}
$('savedClear').onclick = function () {
  if (!confirm('Clear the custom cards saved on this device?')) return;
  saveCards({ nhie: [], truth: [], dare: [] });
  refreshSaved();
};
function savedFor(game) {
  var v = savedCards();
  if (game === 'tod') return { truth: v.truth, dare: v.dare };
  return { nhie: v.nhie };
}

// ---- game choice ------------------------------------------------------
var GAME = 'nhie';
var CQ_KIND = 'truth';
var CHAPTER = 'lighthouse';
var CHAPTER_META = [
  { id: 'lighthouse', num: 'I', title: 'The Lighthouse', place: 'Last Watch', blurb: 'A lamp room above a cold sea, and a boat at dawn that only comes for a turning light.' },
  { id: 'train', num: 'II', title: 'The Night Train', place: 'Carriage Nine', blurb: 'A sleeper stopped in fog between stations, and a door locked from the outside.' },
  { id: 'attic', num: 'III', title: 'The Clockmaker\u2019s Attic', place: 'Twelve Past Midnight', blurb: 'A workshop shut since the night its owner died, and one clock still ticking.' }
];
function renderChapters() {
  var row = $('chapterRow');
  if (!row) return;
  row.innerHTML = CHAPTER_META.map(function (c) {
    var on = c.id === CHAPTER;
    return '<button class="btn ghost visbtn" data-chapter="' + c.id + '" aria-pressed="' + (on ? 'true' : 'false') + '" style="text-align:left;padding:12px;line-height:1.35;border-color:' + (on ? 'rgba(255,209,102,.6)' : 'rgba(255,255,255,.14)') + '">' +
      '<div style="display:flex;gap:8px;align-items:baseline"><div style="font-size:10px;letter-spacing:.14em;font-weight:800;color:#ffd166">CHAPTER ' + c.num + '</div>' +
      '<div style="font-weight:800;font-size:14px">' + c.title + '</div></div>' +
      '<div style="font-size:11px;color:#a9a2c0;margin-top:2px">' + c.place + '</div>' +
      '<div style="font-size:12px;color:#cfc7e6;margin-top:4px">' + c.blurb + '</div></button>';
  }).join('');
  var note = $('chapterNote');
  if (note) {
    var cur = CHAPTER_META.filter(function (c) { return c.id === CHAPTER; })[0] || CHAPTER_META[0];
    note.textContent = 'Starting with Chapter ' + cur.num + ': ' + cur.title + ' \u00b7 ' + cur.place + '. Two players, two halves of the same place.';
  }
}
function setChapter(id) {
  CHAPTER = CHAPTER_META.some(function (c) { return c.id === id; }) ? id : 'lighthouse';
  renderChapters();
}
function gameLabel(g) {
  if (g === 'cc' && S.state && S.state.cc && S.state.cc.plus) return 'Last Card Plus';
  return g === 'watch' ? 'Watch together' : g === 'tod' ? 'Truth or Dare' : g === 'escape' ? 'Escape Room' : g === 'xo' ? 'XO' : g === 'hang' ? 'Hangman' : g === 'odd' ? 'Imposter' : g === 'ccp' ? 'Last Card Plus' : g === 'cc' ? 'Last Card' : g === 'ludo' ? 'Ludo' : g === 'sl' ? 'Snakes & Ladders' : g === 'c4' ? '4 in a Row' : g === 'prop' ? 'Beyti' : g === 'bb' ? 'Blast' : g === 'ihj' ? 'Insan Hayawan Jamad' : 'Never Have I Ever';
}
// one description per game, so no game ever shows another game's cards or rules
var GAME_NOTE = {
  nhie: 'Everyone answers each card. Points for confessions.',
  tod: 'One player picks Truth or Dare each turn, the card is read out, then the turn moves on.',
  escape: 'A story the two of you play together, one chapter at a time. Each phone holds only its own half of the place, so you have to talk to get out.',
  xo: 'Both of you pick a square at the same time. Same square burns and nobody gets it. Three in a row wins.',
  hang: 'Both of you get your own word and race to solve it. Six misses and you are out.',
  odd: 'Everyone gets the same secret word except one of you, who gets nothing and has to bluff. Clues, then a vote.',
  ccp: 'Last Card Plus: Last Card with stacking built in. A Draw 2 takes a Draw 2 or a Wild Draw 4, a Wild Draw 4 takes only another Wild Draw 4, and whoever cannot answer draws the pile.',
  cc: 'Last Card: match the colour or the number, and the first hand to empty wins the round. Call your last card before you play it. Last Card Plus adds stacking: a Draw 2 takes a Draw 2 or a Wild Draw 4, a Wild Draw 4 takes only another Wild Draw 4, and whoever cannot answer draws the pile.',
  ludo: 'Four tokens each. Roll a six to bring one out, land on a token to send it back, and the first to walk all four home wins.',
  sl: 'Roll the die and race to square 100. Overshoot and you bounce back. Jawaker board on our own 100 squares: spikes at 19, 44 and 73 send you back one; bouncers at 25, 58 and 84 push you one forward; trap boxes at 33, 61 and 92 drop you to the snake head below. Power-up squares at 12 (Switch), 27 (Multiplier), 39 (Advancement), 52 (Red Button), 64 (Blizzard), 77 (Shield) and 88 (Reverse): landing on one claims it, you hold one at a time, and you use it before you roll. Turn order is decided by a roll before the first turn.',
  c4: 'Drop a disc in a column. Four in a row, across, down or diagonal, wins.',
  prop: 'Beyti: roll, buy places across Beirut, charge rent when they land on yours, and the fullest wallet wins.',
  bb: 'Blast: drop the pieces on your own 8x8 board, clear rows and columns for points, and every big clear drops junk on the other board.',
  ihj: 'A letter is drawn, everyone fills the categories on their own phone, and the first to finish calls stop. Ten for an answer nobody else wrote, five if you match.',
  watch: 'One video for both phones. Paste a video link, and play, pause and seek stay together. '
};
// leaving the watch stage has to hand the phone back: a full-screen video on Android can leave the
// app rotated and still in full screen, which is what put ordinary screens on their side
function dropFullscreen() {
  try {
    if (typeof WATCH_ZOOM !== 'undefined' && WATCH_ZOOM && typeof watchZoom === 'function') watchZoom(false);
  } catch (e) {}
  try {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    else if (document.webkitFullscreenElement && document.webkitExitFullscreen) document.webkitExitFullscreen();
  } catch (e) {}
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
}
function setGame(g) {
  GAME = g === 'watch' ? 'watch' : g === 'tod' ? 'tod' : g === 'escape' ? 'escape' : g === 'xo' ? 'xo' : g === 'hang' ? 'hang' : g === 'odd' ? 'odd' : g === 'cc' ? 'cc' : g === 'ccp' ? 'ccp' : g === 'ludo' ? 'ludo' : g === 'sl' ? 'sl' : g === 'c4' ? 'c4' : g === 'prop' ? 'prop' : g === 'bb' ? 'bb' : g === 'ihj' ? 'ihj' : 'nhie';
  $('gameNhie').setAttribute('aria-pressed', GAME === 'nhie' ? 'true' : 'false');
  $('gameTod').setAttribute('aria-pressed', GAME === 'tod' ? 'true' : 'false');
  $('gameEsc').setAttribute('aria-pressed', GAME === 'escape' ? 'true' : 'false');
  $('gameXo').setAttribute('aria-pressed', GAME === 'xo' ? 'true' : 'false');
  $('gameHang').setAttribute('aria-pressed', GAME === 'hang' ? 'true' : 'false');
  $('gameOdd').setAttribute('aria-pressed', GAME === 'odd' ? 'true' : 'false');
  $('gameCc').setAttribute('aria-pressed', GAME === 'cc' ? 'true' : 'false');
  if ($('gameCcp')) $('gameCcp').setAttribute('aria-pressed', GAME === 'ccp' ? 'true' : 'false');
  $('gameLudo').setAttribute('aria-pressed', GAME === 'ludo' ? 'true' : 'false');
  $('gameSl').setAttribute('aria-pressed', GAME === 'sl' ? 'true' : 'false');
  $('gameC4').setAttribute('aria-pressed', GAME === 'c4' ? 'true' : 'false');
  $('gameProp').setAttribute('aria-pressed', GAME === 'prop' ? 'true' : 'false');
  if ($('gameBb')) $('gameBb').setAttribute('aria-pressed', GAME === 'bb' ? 'true' : 'false');
  if ($('gameIhj')) $('gameIhj').setAttribute('aria-pressed', GAME === 'ihj' ? 'true' : 'false');
  if ($('gameWatch')) $('gameWatch').setAttribute('aria-pressed', GAME === 'watch' ? 'true' : 'false');
  if ($('gameNote')) $('gameNote').textContent = GAME_NOTE[GAME] || GAME_NOTE.nhie;
  $('deckPick').classList.toggle('hidden', GAME !== 'tod');
  $('chapterPick').classList.toggle('hidden', GAME !== 'escape');
  if (GAME === 'escape') renderChapters();
  if (GAME !== 'tod') setDeck(false, true);
}
var MATURE = false;
function setDeck(m, silent) {
  if (m && !silent && !confirm('18+ deck: adult in tone. Nothing explicit, but not for a mixed or under-18 room. Everyone in the room should be 18 or over. Continue?')) return;
  MATURE = !!m;
  $('deckStd').setAttribute('aria-pressed', MATURE ? 'false' : 'true');
  $('deck18').setAttribute('aria-pressed', MATURE ? 'true' : 'false');
  $('deckNote').textContent = MATURE
    ? '18+ deck: adult in tone, nothing explicit. The room shows an 18+ badge.'
    : 'Standard deck: adult-friendly, nothing explicit.';
}
$('deckStd').onclick = function () { setDeck(false); };
$('deck18').onclick = function () { setDeck(true); };
$('roomStd').onclick = function () { if (S.code) post('/api/piles', { code: S.code, playerId: S.playerId, mature: false }); };
$('room18').onclick = function () {
  if (!S.code) return;
  if (!confirm(ccT('Switch this room to the 18+ deck? Adult in tone, nothing explicit. Everyone here should be 18 or over.', '\u0628\u062f\u0643 \u062a\u062d\u0648\u0651\u0644 \u0627\u0644\u063a\u0631\u0641\u0629 \u0639\u0644\u0649 \u0643\u0631\u0648\u062a +18\u061f \u0627\u0644\u062c\u0648\u0651\u0629 \u0644\u0644\u0643\u0628\u0627\u0631\u060c \u0628\u0644\u0627 \u0634\u064a \u0635\u0631\u064a\u062d. \u0643\u0644 \u0645\u0646 \u0628\u0627\u0644\u063a\u0631\u0641\u0629 \u0644\u0627\u0632\u0645 \u064a\u0643\u0648\u0646 18 \u0623\u0648 \u0623\u0643\u062a\u0631.'))) return;
  var note = document.getElementById('roomDeckNote');
  if (note) { note.classList.add('hidden'); note.textContent = ''; }
  post('/api/piles', { code: S.code, playerId: S.playerId, mature: true }).then(function (r) {
    if (r.ok && r.body && r.body.mature === false && note) {
      note.textContent = ccT('The 18+ deck needs everyone in this room to be 18 or over, with their date of birth on file.', '\u0643\u0631\u0648\u062a +18 \u0628\u062f\u0647\u0627 \u0643\u0644 \u0645\u0646 \u0628\u0627\u0644\u063a\u0631\u0641\u0629 \u064a\u0643\u0648\u0646 18 \u0623\u0648 \u0623\u0643\u062a\u0631\u060c \u0648\u062a\u0627\u0631\u064a\u062e \u0645\u064a\u0644\u0627\u062f\u0648 \u0645\u0633\u062c\u0651\u0644.');
      note.classList.remove('hidden');
    }
  });
};
$('gameNhie').onclick = function () { setGame('nhie'); };
$('gameTod').onclick = function () { setGame('tod'); };
$('gameEsc').onclick = function () { setGame('escape'); };
document.addEventListener('click', function (ev) {
  var b = ev.target && ev.target.closest && ev.target.closest('[data-chapter]');
  if (b) setChapter(b.getAttribute('data-chapter'));
});
$('gameXo').onclick = function () { setGame('xo'); };
$('gameHang').onclick = function () { setGame('hang'); };
$('gameOdd').onclick = function () { setGame('odd'); };
$('gameCc').onclick = function () { setGame('cc'); };
$('gameCcp').onclick = function () { setGame('ccp'); };
$('gameLudo').onclick = function () { setGame('ludo'); };
$('gameSl').onclick = function () { setGame('sl'); };
$('gameC4').onclick = function () { setGame('c4'); };
$('gameProp').onclick = function () { setGame('prop'); };
$('gameIhj').onclick = function () { setGame('ihj'); };
$('gameBb').onclick = function () { setGame('bb'); };
$('oddModeDeal').onclick = function () { if (S.code) post('/api/odd/mode', { code: S.code, playerId: S.playerId, mode: 'deal' }); };
$('oddModeSet').onclick = function () { if (S.code) post('/api/odd/mode', { code: S.code, playerId: S.playerId, mode: 'set' }); };
var ODD_HOLD = 'me';
function oddHoldSet(hold) {
  ODD_HOLD = hold === 'them' ? 'them' : 'me';
  $('oddHoldMe').setAttribute('aria-pressed', ODD_HOLD === 'me' ? 'true' : 'false');
  $('oddHoldThem').setAttribute('aria-pressed', ODD_HOLD === 'them' ? 'true' : 'false');
  $('oddHoldNote').textContent = ODD_HOLD === 'me'
    ? ccT('You hold the word, they bluff. The call at the end decides it.', '\u0627\u0646\u062a \u062a\u0627\u062e\u062f \u0627\u0644\u0643\u0644\u0645\u0629\u060c \u0648\u0647\u0648\u0647 \u064a\u062a\u0645\u0633\u0643\u0646. \u0627\u0644\u0642\u0631\u0627\u0631 \u0628\u0627\u0644\u0622\u062e\u0631.')
    : ccT('They hold the word and you are the imposter: bluff as if you never saw it.', '\u0647\u0648\u0647 \u064a\u0627\u062e\u062f \u0627\u0644\u0643\u0644\u0645\u0629 \u0648\u0627\u0646\u062a \u0627\u0644\u062c\u0627\u0633\u0648\u0633: \u062a\u0645\u0633\u0643\u0646 \u0643\u0623\u0646\u0643 \u0645\u0627 \u0634\u0641\u062a\u0647\u0627.');
}
$('oddHoldMe').onclick = function () { oddHoldSet('me'); };
$('oddHoldThem').onclick = function () { oddHoldSet('them'); };
$('oddSetGo').onclick = function () {
  if (!S.code) return;
  var w = ($('oddSetWord').value || '').trim();
  var h = ($('oddSetHint').value || '').trim();
  if (w.length < 2) { $('oddSetNote').textContent = ccT('Type a word first.', '\u0627\u0643\u062a\u0628 \u0643\u0644\u0645\u0629 \u0623\u0648\u0644.'); return; }
  $('oddSetNote').textContent = '';
  post('/api/odd/set', { code: S.code, playerId: S.playerId, word: w, hint: h, hold: ODD_HOLD }).then(function (r) {
    if (!r.ok) $('oddSetNote').textContent = (r.body && r.body.error) || ccT('Not now.', '\u0645\u0627 \u0628\u064a\u0635\u064a\u0631 \u0647\u0644\u0623.');
    else { $('oddSetWord').value = ''; $('oddSetHint').value = ''; }
  });
};
$('hangModeRace').onclick = function () { if (S.code) post('/api/hang/mode', { code: S.code, playerId: S.playerId, mode: 'race' }); };
$('hangModeSet').onclick = function () { if (S.code) post('/api/hang/mode', { code: S.code, playerId: S.playerId, mode: 'set' }); };
$('hangSetSend').onclick = function () {
  var w = ($('hangSetWord').value || '').trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '');
  if (!w) { $('hangSetMsg').textContent = 'Type the word first.'; return; }
  if (w.replace(/[^a-z0-9\u0600-\u06FF]/g, '').length < 3) { $('hangSetMsg').textContent = 'Three letters at least.'; return; }
  $('hangSetMsg').textContent = '';
  post('/api/hang/setword', { code: S.code, playerId: S.playerId, word: w, hint: ($('hangSetHint').value || '').trim() }).then(function (r) {
    if (!r.ok) { $('hangSetMsg').textContent = (r.body && r.body.error) || 'Could not set it.'; return; }
    $('hangSetWord').value = ''; $('hangSetHint').value = '';
  });
};
function setCqKind(k) {
  CQ_KIND = k === 'dare' ? 'dare' : 'truth';
  $('cqTruth').setAttribute('aria-pressed', CQ_KIND === 'truth' ? 'true' : 'false');
  $('cqDare').setAttribute('aria-pressed', CQ_KIND === 'dare' ? 'true' : 'false');
  $('cqInput').placeholder = cqPlaceholder();
}
function cqPlaceholder() {
  if (GAME !== 'tod') return 'Never have I ever…';
  return CQ_KIND === 'dare' ? 'Dare: …' : 'Truth: …';
}
$('cqTruth').onclick = function () { setCqKind('truth'); };
$('cqDare').onclick = function () { setCqKind('dare'); };

// ---- rooms around you -------------------------------------------------
var CREATE_PUBLIC = false;
var CREATE_PIN = '';
function setVis(pub) {
  CREATE_PUBLIC = pub;
  $('pubBtn').setAttribute('aria-pressed', pub ? 'true' : 'false');
  $('privBtn').setAttribute('aria-pressed', pub ? 'false' : 'true');
  $('pinWrap').classList.toggle('hidden', pub);
  $('visNote').textContent = pub
    ? 'Public: the room shows in the public list on the front page and anyone can walk in. No PIN.'
    : 'Private: the room is not in the public list. Only people with the code or the invite link can join, and you can add a PIN.';
}

var MYROOMS = 'fingers-rooms';
function myRooms() { try { return JSON.parse(localStorage.getItem(MYROOMS) || '[]'); } catch (e) { return []; } }
function saveMyRooms(l) { try { localStorage.setItem(MYROOMS, JSON.stringify(l.slice(0, 20))); } catch (e) {} }
function rememberRoom(code, name, role, game, mature, category) {
  var list = myRooms().filter(function (r) { return r.code !== code; });
  list.unshift({ code: code, name: name || 'Room', role: role || 'joined', game: game || 'nhie', mature: !!mature, category: category || '', me: S.name, playerId: S.playerId, ts: Date.now() });
  saveMyRooms(list);
}
function dropRoom(code) { saveMyRooms(myRooms().filter(function (r) { return r.code !== code; })); }
function leaveToHome() {
  dropFullscreen();
  S.watchSticky = false;
  try { var cf = $('code'); if (cf) cf.value = ''; } catch (e) {}
  document.title = 'Qasr El Laab — party games with friends, on your own phones';
  if (S.es) { try { S.es.close(); } catch (e) {} }
  try { if (S.code) localStorage.removeItem('fingers-snap-' + S.code); } catch (e) {}
  S.code = '';
  try { localStorage.removeItem('fingers'); } catch (e) {}
  location.href = '/';
}
function deckLabel(decks) {
  if (!decks || !decks.length) return 'Mix';
  if (decks.length >= 4) return 'All decks';
  if (decks.length === 1) return deckName(decks[0]);
  return decks.map(deckName).join(' + ');
}
function joinCode(code) {
  $('code').value = code;
  $('joinPinWrap').classList.add('hidden');
  $('joinPin').value = '';
  if (!$('name').value.trim()) { try { $('err').textContent = ccT('Type your name first, then tap Join.', '\u0627\u0643\u062a\u0628 \u0627\u0633\u0645\u0643 \u0623\u0648\u0644\u060c \u0628\u0639\u062f\u064a\u0646 \u0643\u0628\u0648\u0633 \u0627\u0646\u0636\u0645.'); } catch (e) {} askNameFirst(); return; }
  $('err').textContent = '';
  $('joinBtn').click();
}
function openMyRoom(r) {
  if (!r.playerId) { joinCode(r.code); return; }
  post('/api/rejoin', { code: r.code, playerId: r.playerId }).then(function (res) {
    if (res.ok && res.body && res.body.ok) {
      S.code = r.code; S.playerId = r.playerId; if (r.me || r.name) S.name = r.me || r.name;
      history.replaceState(null, '', '?room=' + S.code);
      remember(); connect();
      return;
    }
    dropRoom(r.code); refreshHomeLists(); joinCode(r.code);
  }).catch(function () { joinCode(r.code); });
}
function listRow(title, meta, right, btnText, onOpen) {
  var row = document.createElement('div');
  row.style.cssText = 'display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.05)';
  var left = document.createElement('div');
  left.style.cssText = 'flex:1;min-width:0';
  var t = document.createElement('div');
  t.style.cssText = 'font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  t.textContent = title;
  var m = document.createElement('div');
  m.style.cssText = 'font-size:12px;color:#a9a2c0';
  m.textContent = meta;
  left.appendChild(t); left.appendChild(m);
  var b = document.createElement('button');
  b.className = 'btn ghost';
  b.style.cssText = 'padding:8px 12px;font-size:12px';
  b.textContent = btnText;
  b.onclick = onOpen;
  row.appendChild(left); row.appendChild(right); row.appendChild(b);
  return row;
}
function refreshHomeLists() {
  if (S.code) return;
  var list = myRooms();
  var box = $('myRooms');
  if (!box) return;
  box.innerHTML = '';
  if (!list.length) {
    var e = document.createElement('div');
    e.style.cssText = 'font-size:12px;color:var(--muted)';
    e.textContent = 'Rooms you create or join land here, so you can come back without the link.';
    box.appendChild(e);
    return;
  }
  list.forEach(function (r) {
    var cnt = document.createElement('div');
    cnt.style.cssText = 'font-size:12px;color:#a9a2c0;white-space:nowrap;font-weight:700';
    cnt.textContent = '…';
    cnt.dataset.code = r.code;
    var catLabel = (r.game === 'nhie' || !r.game) ? (r.category || 'Popular') : gameLabel(r.game);
    var row = listRow(r.name || 'Room', catLabel + (r.mature ? ' · 18+' : '') + ' · ' + (r.role === 'host' ? 'you made it' : 'you joined'), cnt, 'Open', function () { openMyRoom(r); });
    box.appendChild(row);
  });
  post('/api/rooms-info', { codes: list.map(function (r) { return r.code; }) }).then(function (res) {
    if (!res.ok) return;
    (res.body.rooms || []).forEach(function (info) {
      var el = box.querySelector('[data-code="' + info.code + '"]');
      if (!el) return;
      el.textContent = info.alive ? (info.players === 1 ? '1 in' : info.players + ' in') : 'closed';
      if (!info.alive) el.style.color = '#7b7495';
    });
  }).catch(function () {});
}
function loadPublic() {
  if (S.code) return Promise.resolve();
  return fetch('/api/public').then(function (r) { return r.json(); }).then(function (j) {
    var box = $('pubRooms');
    if (!box) return;
    var list = (j.rooms || []);
    box.innerHTML = '';
    if (!list.length) {
      var e = document.createElement('div');
      e.style.cssText = 'font-size:12px;color:var(--muted)';
      e.textContent = ccT('No public rooms open right now. Create one and pick Public.', 'ما في غرف عامة فاتحة هلق. افتح غرفة واختار عامة.');
      box.appendChild(e);
      return;
    }
    list.forEach(function (r) {
      var cnt = document.createElement('div');
      cnt.style.cssText = 'font-size:12px;color:#9ff5c7;font-weight:800;white-space:nowrap';
      cnt.textContent = '● ' + r.players;
      var sub = (r.game === 'tod' ? ('Truth or Dare' + (r.mature ? ' · 18+' : '')) : r.game === 'escape' ? 'Escape Room · two players' : r.game === 'xo' ? 'XO · two players' : r.game === 'hang' ? 'Hangman · two players' : r.game === 'bb' ? 'Blast · 2 players' : r.game === 'ludo' ? 'Ludo · 2 players' : (r.categoryLabel || deckLabel(r.decks))) + (r.started ? ' · playing' : ' · waiting');
      var rowName = (r.locked ? '\uD83D\uDD12 ' : '') + (r.name || 'Room');
      if (r.locked) sub += ccT(' · private, needs the code', ' · خاصة، بدها الكود');
      box.appendChild(listRow(rowName, sub, cnt, 'Join', function () {
        if (r.mature && !confirm('This room is on the 18+ Truth or Dare deck. Everyone in it should be 18 or over. Join anyway?')) return;
        joinCode(r.code);
      }));
    });
  }).catch(function () {});
}
$('pubRefresh').onclick = function () {
  var b = $('pubRefresh');
  if (b.disabled) return;
  b.disabled = true;
  b.textContent = ccT('Refreshing…', 'عم يحدّث…');
  loadPublic().then(function () {
    setTimeout(function () { b.disabled = false; b.textContent = 'Refresh'; }, 350);
  });
};
function forgetRooms(list) {
  var payload = (list || []).slice(0, 20).map(function (r) { return { code: r.code, playerId: r.playerId || '' }; }).filter(function (x) { return !!x.code; });
  if (!payload.length) return;
  post('/api/rooms-forget', { rooms: payload }).then(function () { loadPublic(); }).catch(function () {});
}
$('clearRooms').onclick = function () {
  if (!confirm('Clear your room list on this device?')) return;
  var gone = myRooms();
  saveMyRooms([]);
  refreshHomeLists();
  forgetRooms(gone);
};
$('waitCopy').onclick = function () {
  var link = S.inviteLink || (location.origin + '/?room=' + S.code);
  var text = 'Qasr El Laab: ' + link + '  (room ' + S.code + ')';
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(function () {
      $('waitCopy').textContent = 'Copied';
      setTimeout(function () { $('waitCopy').textContent = 'Copy invite link'; }, 1600);
    }).catch(function () {});
  } else { window.prompt('Copy this link', link); }
};
var waitHomeBtn = $('waitHome'); if (waitHomeBtn) waitHomeBtn.onclick = function () { leaveToHome(); };
$('lockBtn').onclick = function () {
  lockSheetOpen();
};
function lockSheetOpen() {
  var sh = $('lockSheet');
  if (!sh) return;
  var locked = !!(S.state && S.state.locked);
  $('lockPriv').setAttribute('aria-pressed', locked ? 'true' : 'false');
  $('lockPub').setAttribute('aria-pressed', locked ? 'false' : 'true');
  $('lockPin').value = '';
  $('lockNote').textContent = ccT('Private: the room is not in the public list. Only people with the code or the invite link can join, and you can add a PIN.', 'خاصة: الغرفة ما بتبيّن بالقائمة العامة. بس اللي معهم الكود أو اللينك بيقدروا ينضموا، وفيك تحط رمز.');
  $('lockPinWrap').classList.toggle('hidden', !locked);
  $('lockErr').textContent = '';
  sh.classList.remove('hidden');
  var mm = $('moreMenu'); if (mm) mm.classList.add('hidden');
}
function lockSheetClose() { var sh = $('lockSheet'); if (sh) sh.classList.add('hidden'); }
$('lockPriv').onclick = function () {
  $('lockPriv').setAttribute('aria-pressed', 'true');
  $('lockPub').setAttribute('aria-pressed', 'false');
  $('lockPinWrap').classList.remove('hidden');
  $('lockNote').textContent = ccT('Private: only people with the invite link or the code can join. You can add a PIN.', 'خاصة: بس اللي معهم اللينك أو الكود بيقدروا ينضموا. فيك تحط رمز.');
};
$('lockPub').onclick = function () {
  $('lockPriv').setAttribute('aria-pressed', 'false');
  $('lockPub').setAttribute('aria-pressed', 'true');
  $('lockPinWrap').classList.add('hidden');
  $('lockNote').textContent = ccT('Public: anyone can join from the room list. No PIN.', 'عامة: أي حدا بيقدر ينضم من لستة الغرف. بلا رمز.');
};
$('lockCancel').onclick = lockSheetClose;
$('lockSave').onclick = function () {
  var priv = $('lockPriv').getAttribute('aria-pressed') === 'true';
  var pin = $('lockPin').value.trim();
  if (priv && pin && !/^[0-9]{4,8}$/.test(pin)) { $('lockErr').textContent = ccT('The PIN is 4 to 8 digits.', 'الرمز من 4 لـ 8 أرقام.'); return; }
  post('/api/lock', { code: S.code, playerId: S.playerId, locked: priv, pin: pin }).then(function (r) {
    if (!r.ok) { $('lockErr').textContent = (r.body && r.body.error) || 'Could not save.'; return; }
    lockSheetClose();
  });
};
$('sndBtn').onclick = sndToggle;
$('closeBtn').onclick = function () {
  if (!confirm(ccT('Close this room for everyone?', '\u062a\u0633\u0643\u0651\u0631 \u0627\u0644\u063a\u0631\u0641\u0629 \u0639\u0644\u0649 \u0627\u0644\u0643\u0644\u061f'))) return;
  post('/api/close', { code: S.code, playerId: S.playerId }).then(function () {
    dropRoom(S.code);
    leaveToHome();
  });
};
CREATE_PUBLIC = false;
setGame('nhie');
setCategory('popular');
refreshSaved();
setDeck(false, true);
setCqKind('truth');
refreshHomeLists();
loadPublic();
setInterval(loadPublic, 20000);
setInterval(refreshHomeLists, 20000);
document.addEventListener('visibilitychange', function () { if (!document.hidden) { loadPublic(); refreshHomeLists(); } });

if ('serviceWorker' in navigator) {
  var hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('/sw.js').then(function (reg) {
    reg.update();
    setInterval(function () { reg.update(); }, 60 * 60 * 1000);
  }).catch(function () {});
  // a new build never reloads the page on its own: the update strip asks, and reloads on tap
}

(function () {
  var strip = document.getElementById('upStrip'), txt = document.getElementById('upTxt'), btn = document.getElementById('upBtn');
  if (!strip || !btn) return;
  var meta = document.querySelector('meta[name="build"]');
  var MY = meta ? String(meta.getAttribute('content') || '') : '';
  if (!MY || MY === '987eabe04f97') return;
  var showing = false, told = false;
  function hideStrip() {
    showing = false;
    strip.classList.add('hidden');
    document.body.classList.remove('up-on');
  }
  // a game in progress is never interrupted: the notice waits for the home screen or a finished game
  function busy() {
    var rv = document.getElementById('roomView');
    if (!rv || rv.classList.contains('hidden')) return false;
    var st = (window.S && S.state) || {};
    if (st.game && st.prop && st.prop.phase === 'over') return false;
    return true;
  }
  function check() {
    if (busy() || told) { if (showing) hideStrip(); return; }
    fetch('/api/version?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      var newer = !!(j && j.build && j.build !== MY);
      if (!newer) return;
      if (busy() || told) return;
      told = true;
      showing = true;
      // hand the notice to the single bar instead of showing a second one
      try { if (window.__showUpd) { window.__showUpd(); return; } } catch (e) {}
      txt.textContent = ccT('A new version is ready', '\u0641\u064a \u0646\u0633\u062e\u0629 \u062c\u062f\u064a\u062f\u0629');
      btn.textContent = ccT('Update', '\u062a\u062d\u062f\u064a\u062b');
      strip.classList.remove('hidden');
      document.body.classList.add('up-on');
    }).catch(function () {});
  }
  btn.addEventListener('click', function () { hideStrip(); location.reload(); });
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
  setInterval(check, 60000);
  setTimeout(check, 5000);
})();

(function () {
  var bw = document.getElementById('brandWord');
  if (!bw) return;
  bw.addEventListener('click', function (ev) { ev.stopPropagation(); location.reload(); });
  bw.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); location.reload(); } });
})();
var pre = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
// a returning player should not have to type their name again on a second room
// the home field always comes back empty: the name is not restored on a reload
function inviteLine(msg) { var e = $('err'); if (e) e.textContent = msg; }
function autoJoin(code) {
  var saved = '';
  var name = $('name').value.trim();
  if (!name) {
    inviteLine('Type your name and you are in.');
    $('name').focus();
    $('name').onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); autoJoin(code); } };
    return;
  }
  post('/api/join', { dob: storedDob(), device: deviceId(), code: code, name: name, avatar: S.avatar, photo: S.photo, lang: LANG, pin: ($('joinPin').value || '').trim() }).then(function (r) {
    if (!r.ok) {
      var b = (r.body || {});
      if (b.needsPin) {
        $('joinPinWrap').classList.remove('hidden');
        inviteLine(b.error === 'wrong pin' ? 'Wrong PIN. Try again.' : 'This room needs its PIN.');
        $('joinPin').focus();
        $('joinPin').onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); autoJoin(code); } };
        return;
      }
      if (b.underage) { inviteLine('That room is 18+ only.'); return; }
      if (b.locked) { inviteLine('That room is locked.'); return; }
      if (/full/i.test(b.error || '')) { inviteLine('That room is full.'); return; }
      inviteLine('Ask for a new id or link.');
      return;
    }
    S.code = r.body.code; S.playerId = r.body.playerId; S.name = name;
    $('joinPinWrap').classList.add('hidden');
    $('joinPin').value = '';
    history.replaceState(null, '', (S.roomGame === 'watch') ? ('/#watch/' + S.code) : ('?room=' + S.code));
    remember();
    rememberRoom(S.code, r.body.roomName || ('Room ' + String(S.code).slice(0, 6)), 'joined', r.body.game || 'nhie', !!r.body.mature, r.body.categoryLabel || '');
    connect();
  });
}
// a phone that already holds a seat in this room restores it instead of joining again:
// joining twice put a second "Joey" in the room and in the standings
// the name is never remembered: drop anything an older build stored
try {
  localStorage.removeItem('fingers-watch-name');
  localStorage.removeItem('fingers-name');
  var __f = JSON.parse(localStorage.getItem('fingers') || 'null');
  if (__f && __f.name) { delete __f.name; localStorage.setItem('fingers', JSON.stringify(__f)); }
} catch (e) {}
var savedSess = null;
try { savedSess = JSON.parse(localStorage.getItem('fingers') || 'null'); } catch (e) { savedSess = null; }
var alreadySeated = !!(savedSess && savedSess.code && savedSess.playerId && pre && savedSess.code === pre);
if (pre && !alreadySeated) autoJoin(pre);
try { S.photo = localStorage.getItem('fingers-photo') || null; } catch (e) {}
showSelfie();
try {
  var saved = savedSess;
  // a watch link never restores a game session this phone was still in: the lobby or the
  // deep link owns that route
  var watchBoot = (location.hash || '').indexOf('#watch') === 0;
  if (saved && saved.code && !watchBoot && (!pre || pre === saved.code)) {
    S.code = saved.code; S.playerId = saved.playerId; S.name = saved.name || 'Player'; S.avatar = saved.avatar || AVS[0];
    history.replaceState(null, '', '?room=' + S.code);
    connect();
  }
} catch (e) {}

// ---- new build notice -------------------------------------------------
var BUILD = null, UPD_TOLD = false;
function updBusy() {
  var rv = document.getElementById('roomView');
  if (!rv || rv.classList.contains('hidden')) return false;
  var st = (window.S && S.state) || {};
  if (st.game && st.prop && st.prop.phase === 'over') return false;
  return true;
}
function showUpd() {
  // one notice only, and it is the family's update variant: the old purple strip and the old bar
  // are retired here so a version poll and a service-worker update can never stack two banners
  try { var old = document.getElementById('upStrip'); if (old && old.parentNode) old.parentNode.removeChild(old); } catch (e) {}
  UPD_TOLD = true;
  var ar = (typeof LANG !== 'undefined' && LANG === 'ar');
  if (window.NOTIFY) {
    window.NOTIFY.update(ar ? '\u0646\u0633\u062e\u0629 \u062c\u062f\u064a\u062f\u0629' : 'New version',
      ar ? '\u0646\u0633\u062e\u0629 \u062c\u062f\u064a\u062f\u0629 \u062c\u0627\u0647\u0632\u0629. \u062c\u062f\u0651\u062f \u0648\u0643\u0645\u0651\u0644 \u0644\u0639\u0628\u0643.' : 'Refresh to keep playing.',
      ar ? '\u062c\u062f\u0651\u062f' : 'Refresh', function () { location.reload(); });
    var ob = document.getElementById('updBar'); if (ob && ob.parentNode) ob.parentNode.removeChild(ob);
    return;
  }
  var el = document.getElementById('updBar');
  if (!el) return;
  if (el.classList.contains('show')) return;   // already up: never show it twice
  var t = el.querySelector('.ut'), b = el.querySelector('#updBtn');
  if (t) t.textContent = 'New version update now';
  if (b) b.textContent = ccT('Refresh', 'حدّث');
  el.classList.add('show');
  el.style.setProperty('display', 'flex', 'important');
  el.style.setProperty('pointer-events', 'auto', 'important');
  el.style.setProperty('visibility', 'visible', 'important');
  el.style.setProperty('opacity', '1', 'important');
}
function checkVersion() {
  fetch('/api/version', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
    if (!d || !d.build) return;
    // the notice is shown wherever a newer build exists, the test link included, so it can be
    // seen and checked there before it ever reaches the live site
    if (!BUILD) { BUILD = d.build; return; }
    if (d.build !== BUILD) {
      // nothing moves on its own, not even on the home page: he taps when he is ready, and the
      // tap puts him back in the room he was in
      showUpd();
    }
  }).catch(function () {});
}
window.__checkVersion = checkVersion;
window.__showUpd = showUpd;
document.addEventListener('click', function (e) {
  if (!e.target || e.target.id !== 'updBtn') return;
  // he tapped: say it is updating, arm the stuck-screen watchdog, and reload onto the new build.
  // the session is already stored, so the reload puts him back in the same room as the same player
  try { sessionStorage.setItem('fingers-updating', String(Date.now())); } catch (err) {}
  e.target.disabled = true;
  e.target.textContent = ccT('Updating...', 'عمّال يحدّث...');
  setTimeout(function () { location.reload(); }, 120);
});
checkVersion();
setInterval(checkVersion, 90 * 1000);
document.addEventListener('visibilitychange', function () { if (!document.hidden) checkVersion(); });
// ---- language: English by default, Arabic on request --------------------
var AR = {
  'Qasr El Laab: play Never Have I Ever online with friends.': 'قصر اللعب: العب أنا ولا مرة أونلاين مع أصحابك.',
  'Qasr El Laab': 'قصر اللعب',
  'Make a room, send the invite, and start. There is a video call inside it if you want faces with it.': 'افتح غرفة، ابعت اللينك، وبلّشو. وفي مكالمة فيديو جوّا إذا بدكن تشوفو بعض.',
  'Pick a game': 'شو بدنا نلعب؟',
  'All': 'كلها',
  'Party': 'سهرة',
  'Board': 'طاولة',
  'Cards': 'شدّة',
  'Party · 2-12 players': 'سهرة · \u202a2-12\u202c لاعبين',
  'Party · 2 players': 'سهرة · ‪2‬ لاعبين',
  'Party · 2-10 players': 'سهرة · \u202a2-10\u202c لاعبين',
  'Party · 2-8 players': 'سهرة · \u202a2-8\u202c لاعبين',
  'Refresh the list': 'حدّث اللستة',
  'Refresh the public rooms list': 'حدّث لستة الغرف العامة',
  '18 or over, saved on this phone': '١٨ أو أكثر، محفوظة على هالتيلفون',
  'Under 18, saved on this phone': 'تحت ١٨، محفوظة على هالتيلفون',
  'Not set · needed to play': 'ما محدد · لازم تا تلعب',
  'No public rooms open right now. Create one and pick Public.': 'ما في غرف عامة فاتحة هلق. افتح غرفة واختار عامة.',
  'Cards · 2-6 players': 'شدّة · \u202a2-6\u202c لاعبين',
  'Board · 2-4 players': 'طاولة · \u202a2-4\u202c لاعبين',
  'Board · 2 players': 'طاولة · ‪2‬ لاعبين',
  'Everyone answers each card. Points for confessions.': 'كل واحد يجاوب عالكرت. نقاط عالاعترافات.',
  'Pick a chapter': 'اختار فصل',
  'Each chapter is a story the two of you play together, one at a time. You land in the same place and each phone holds only its own half, so you have to talk your way out.': 'كل فصل قصة تلعبوها سوا، واحد بعد التاني. بتوصلوا لنفس المكان وكل تلفون عندو نص الحكاية، فلازم تحكوا مع بعض تا تطلعوا.',
  'Deck': 'الكروت',
  'Deck by deck': 'باكيت ورا باكيت',
  'Standard': 'عادي',
  'Standard deck: adult-friendly, nothing explicit.': 'كروت عادية: للكبار، بلا شي صريح.',
  'Your name': 'شو اسمك؟',
  'Your face': 'صورتك',
  'Take a selfie': 'خود سيلفي',
  'From photos': 'من ألبومك',
  'Use the hand': 'خلّي الإيد',
  'It shows on your tile, in the chat and in the results. Skip it and you keep the default player.': 'بتطلع على بلاطتك، بالشات وبالنتايج. ما بدك؟ بتضل اللاعب الافتراضي.',
  'Room name': 'اسم الغرفة',
  'Choose category': 'اختار الجو',
  'Popular': 'مشهور',
  'Normal': 'عادي',
  'For Couple': 'للثنائي',
  'Teens': 'مراهقين',
  'Party and Spicy cards.': 'كروت السهرة والحارّة.',
  'Who can join': 'مين بيقدر ينضم',
  'Private': 'خاصة',
  'Public': 'عامة',
  'Private: only people with the invite link can join. You can add a PIN.': 'خاصة: بس اللي معو رابط الدعوة بيقدر ينضم. فيك تحط رمز.',
  'Room PIN (optional)': 'رمز الغرفة (اختياري)',
  '4 to 8 digits, shared with your friends': '4 لـ8 أرقام، بتشاركها مع رفقاتك',
  'Create a room': 'افتح غرفة',
  'No saved custom cards.': 'ما في كروت محفوظة.',
  'Clear': 'مسح',
  'Join with an invite': 'عندك دعوة؟',
  'Join': 'دخول',
  'Room id or invite link': 'حط الرمز أو اللينك',
  'This room needs its PIN.': 'هالغرفة بدها رمز.',
  'That room needs its PIN.': 'هالغرفة بدها رمز.',
  'Wrong PIN. Try again.': 'الرمز غلط. جرّب تاني.',
  'That room is 18+ only.': 'هالغرفة لـ18 سنة وما فوق.',
  'That room is locked.': 'هالغرفة مقفولة.',
  'That room is full.': 'هالغرفة مليانة.',
  'Ask for a new id or link.': 'اطلب رمز غرفة أو لينك جديد.',
  'Final results': 'النتائج النهائية',
  'Type your name and you are in.': 'كتب اسمك وبتدخل.',
  'Room PIN': 'رمز الغرفة',
  '⭐ My rooms': '⭐ غرفي',
  'Public rooms': 'غرف عامة',
  'Refresh': 'حدّث',
  'Open rooms anyone can walk into.': 'غرف مفتوحة أي حدا بيقدر يدخلها.',
  'Change game': 'بدّل اللعبة',
  'Watch together': 'شاهدوا مع بعض',
  'Same room, same players, same code. Only the new game starts fresh.': 'نفس الغرفة، نفس الشباب، نفس الرمز. بس اللعبة الجديدة بتبلّش من الأول.',
  'Cancel': 'بطّل',
  'Room': 'الغرفة',
  'LOCKED': 'مقفلة',
  'Lock room': 'اقفل الغرفة',
  'Unlock room': 'افتح الغرفة',
  'Close room': 'سكّر الغرفة',
  'Close room for everyone': 'سكّر الغرفة على الكل',
  'Home': 'الرئيسية',
  'Sound on': 'الصوت شغّال',
  'Tap Roll the dice to move.': 'كبوس «ارمي الزهر» تا تتحرك.',
  'Come on': 'يلا',
  'Its own deck: the broad, funny, most-playable cards.': 'كروت خاصة: أوسع وأضحك كروت، وكلها بتتلعب.',
  'Its own deck: everyday, relatable cards.': 'كروت خاصة: كروت من يوميّاتنا.',
  'Its own deck: the loud night-out cards.': 'كروت خاصة: كروت السهرات الصاخبة.',
  'No saved custom cards yet. Cards you add in a room are kept here when it closes.': 'ما في كروت محفوظة بعد. الكروت اللي بتزيدها بالغرفة بتنحفظ هون لما تسكّر.',
  'Rooms you create or join land here, so you can come back without the link.': 'الغرف اللي بتفتحها أو بتنضم إلها بتطلع هون، تا ترجع بلا لينك.',
  'Invite a third player': 'اعزم لاعب تالت',
  'Roll the dice. A six on either die brings a token out and gives you another roll.': 'ارمي الزهر. الستّة على أي زهر بتطلّع حجر وبتعطيك رمية تانية.',
  'Tap the dice to roll.': 'كبوس عالزهر تا ترمي.',
  'No move with that roll.': 'ما في حركة بهالرمية.',
  'X O · both of you pick at the same time': 'إكس أو · التنين بتختاروا بنفس الوقت',
  'Unlock': 'افتح',
  'Your turn: pick one.': 'دورك: اختار وحدة.',
  'No way!': 'ولو!',
  'Poor you': 'يا حرام',
  'Hahaha': 'هههههه',
  'Cheater': 'غشّاش',
  'Bravo': 'برافو',
  'Sound off': 'الصوت مكتوم',
  '📹 Call': '📹 مكالمة',
  'Invite': 'دعوة',
  'Mix': 'الخلطة',
  'Shrink back': 'صغّرها',
  '🎤 Mic on': '🎤 المايك شغّال',
  '📷 Camera on': '📷 الكاميرا شغّالة',
  'Leave call': 'اطلع من المكالمة',
  'Waiting for players': 'ناطرين الشباب',
  'Room is open': 'الغرفة مفتوحة',
  'The first card opens as soon as a second player is in.': 'أول كرت بيفتح أول ما يوصل لاعب تاني.',
  'Copy invite link': 'انسخ اللينك',
  'PIN:': 'الرمز:',
  'Chapter': 'الفصل',
  '0 / 3 locks': '0 / 3 أقفال',
  'The place': 'المكان',
  'Your side of the room': 'نصّك من الغرفة',
  'Only your phone shows these. Your partner has the other half of the room.': 'بس تلفونك بيوري هدول. شريكك عندو النص التاني من الغرفة.',
  'Round 1': 'الجولة 1',
  'How you play': 'كيف تلعبوا',
  'Race: random words': 'سباق: كلمات عشوائية',
  'Set the word': 'حدّد الكلمة',
  'Both of you get your own hidden word and race to solve it.': 'كل واحد بياخد كلمة مخبّية وإنتو تتسابقوا تحلّوها.',
  'Set a word for your partner': 'حدّد كلمة لشريكك',
  'Type the word they have to guess. They never see it, only the blanks and the misses.': 'اكتب الكلمة اللي لازم يخمّنها. هو ما بيشوفها، بس الفراغات والغلطات.',
  'Send': 'ابعت',
  '6 lives': '6 محاولات',
  'Imposter · one of you has no word': 'الجاسوس · واحد منكن بلا كلمة',
  'Everyone gets the same secret word. One of you gets nothing and has to bluff.': 'كل واحد بياخد نفس الكلمة السرّية. واحد منكن ما بياخد شي ولازم يلفّق.',
  'Tap to see your card': 'دوس لتشوف كرتك',
  'Hide it again': 'خبّيها',
  'Your own word': 'كلمتك إنت',
  "Type a word and the hint that goes to the crew. The imposter sees neither. Your words join this room's rotation.": 'اكتب كلمة وتلميح للفريق. الجاسوس ما بيشوف ولا واحد منهم. كلماتك بتنضم لدورة هالغرفة.',
  'Add to this room': 'زيدها لهالغرفة',
  'Your clue': 'تلميحك',
  'One word that fits the secret word, but not so obvious that the imposter can copy it.': 'كلمة وحدة تناسب الكلمة السرّية، بس مو واضحة كتير تا الجاسوس ياخدها.',
  'Say it': 'قولها',
  'Clues so far': 'التلميحات',
  'Who is the imposter?': 'مين الجاسوس؟',
  'Your turn': 'دورك',
  'Haggle': 'فاصل',
  'Red': 'أحمر',
  'Last Card · match the colour or the number': 'آخر كرت · لاقي نفس اللون أو نفس الرقم',
  'Match the colour or the number. Wilds go on anything.': 'طابق اللون أو الرقم. الوايلد على أي شي.',
  'Draw a card': 'اسحب كرت',
  'Last card!': 'آخر كرت!',
  'Pick a colour': 'اختار لون',
  'Your hand': 'إيدك',
  'Only your cards are on your phone. Nobody else sees this row.': 'بس كروتك على تلفونك. حدا ما بيشوف هالصف.',
  'Roll the dice': 'ارمي الزهر',
  'Tokens home': 'القطع بالبيت',
  'Squares': 'المربعات',
  'Pinch or tap to zoom the board': 'كبّر اللوحة بإصبعين أو بالزر',
  'Wallets': 'الجياب',
  'You are on the call. Others can join from their phone.': 'إنت عالخط. غيرك فيك ينضم من تلفونه.',
  'Calls are off in public rooms.': 'المكالمات ممنوعة بالغرف العامة.',
  'Calls are 18+ only. Add your date of birth to use them.': 'المكالمات لـ18+. حط تاريخ ميلادك تا تستعملها.',
  'Calls are 18+ only.': 'المكالمة لـ18 سنة وما فوق.',
  'Enter your date of birth to use the call.': 'حط تاريخ ميلادك لتستعمل المكالمة.',
  'Video call · 18+': 'مكالمة فيديو · 18+',
  'Calls are for adults': 'المكالمة للكبار',
  'The camera can be on in a call. You have to be 18 or over to use it. Put your date of birth to confirm.': 'الكاميرا ممكن تكون مفتوحة بالمكالمة. لازم تكون 18 سنة أو أكتر لتستعملها. حط تاريخ ميلادك تا نتأكد.',
  'Under 18: you can still play, without the call.': 'تحت 18: فيك تلعب بس بلا مكالمة.',
  'Not now': 'مو هلق',
  'The host removed you from this room.': 'المضيف طلّعك من هالغرفة.',
  'Reported. Thank you.': 'تبلّغنا. شكرا.',
  'Public room: your own cards are off here. Make a private room to add your own.': 'غرفة عامة: كروتك الخاصة ممنوعة هون. افتح غرفة خاصة تا تزيد كروتك.',
  'Public room: the words are random here. Make a private room to set your own.': 'غرفة عامة: الكلمات عشوائية هون. افتح غرفة خاصة تا تحط كلمتك.',
  'This room is 18+ only.': 'هالغرفة لـ18+ بس.',
  'Cash \u00b7 Net worth': 'كاش \u00b7 صافي',
  'You win': 'ربحت',
  'last one standing': 'آخر واحد واقف',
  'PARTY': 'سهرة',
  'Waiting for the first card…': 'ناطر أول كرت…',
  'Truth': 'صدق',
  'Dare': 'تحدي',
  'I have not': 'ما عملتها',
  'I have': 'عملتها',
  'Next card': 'الكرت اللي بعدو',
  'Skip': 'تخطّى',
  'Add your own question': 'زيد سؤالك',
  'Truth pile': 'كومة الحقيقة',
  'Dare pile': 'كومة التحدي',
  'Add': 'زيد',
  "It joins this room's deck, after the deck you are playing now. Your name stays on it.": 'بتنضم لكروت هالغرفة، بعد الكروت اللي عم تلعبوها. اسمك بيضل عليها.',
  'Room chat': 'شات الغرفة',
  'Every answer shows on every phone. The card moves on when everyone has answered.': 'كل جواب بيبان على كل تلفون. الكرت بيمشي لما الكل يجاوب.',
  'Results': 'النتايج',
  'Close': 'سكّر',
  'Next deck': 'الكروت اللي بعدها',
  'Play again': 'العب مرة تانية',
  'Share as image': 'شارك كصورة',
  'Share Qasr El Laab': 'شارك قصر اللعب',
  'Link copied': 'اللينك منسوخ',
  'Pick truth or dare': 'اختار صدق ولا تحدي',
  'Your turn': 'دورك',
  'waiting': 'ناطر',
  'ready': 'جاهز',
  'Waiting for a third player': 'ناطرين لاعب تالت',
  'Imposter needs three. Two of you share a word and one has to bluff, so with two there is nobody to guess.': 'الجاسوس بيلعب تنين غير التنين: التنين بياخدو نفس الكلمة وواحد بيلفّق، فإذا كنتو تنين ما في حدا يخمّن.',
  'needs a third player': 'ناطرين لاعب تالت',
  'Truth': 'صدق',
  'Dare': 'تحدي',
  'How many will say "I have"?': 'قديش منهن رح يقولو أنا عملتها؟',
  'Pick a number before you answer. Exact guess is a point.': 'اختار رقم قبل ما تجاوب. إذا صبت بتاخد نقطة.',
  'Done': 'نفّذ',
  'Chickened out': 'انسحب',
  'Start': 'البداية',
  'Warm-up': 'تسخين',
  'It goes into that pile for this room. Your name stays on it.': 'بتنزاد على هيك كومة لهالغرفة. اسمك بيضل عليها.',
  'Truth...': 'صدق...',
  'Never have I ever…': 'أنا ولا مرة…',
  'Truth: …': 'صدق: …',
  'Dare: …': 'تحدي: …',
  'the word': 'الكلمة',
  'a hint for them (optional)': 'تلميح إلهن (اختياري)',
  'Dare...': 'تحدي...',
  'Party': 'سهرة',
  'Spicy': 'حار',
  'Deep': 'غرقان',
  'Popular': 'المشهور',
  'Normal': 'عادي',
  'For Couple': 'للتنين',
  'Teens': 'مراهقين',
  'Never have I ever': 'أنا ولا مرة',
  'Never Have I Ever': 'أنا ولا مرة',
  'POPULAR': 'المشهور',
  'NORMAL': 'عادي',
  'PARTY': 'سهرة',
  'COUPLE': 'للتنين',
  'TEENS': 'مراهقين',
  'Deck': 'الكروت',
  'Broummana': 'برمانا',
  'Brummana': 'برمانا',
  'Gemmayze': 'الجميزة',
  'Achrafie': 'الأشرفية',
  'Qubayat': 'القبيات',
  'Hospital': 'المستشفى',
  'Gen Shop': 'محل المولّدة',
  'Beit Meri': 'بيت مري',
  'Baabdat': 'بعبدات',
  'Roumieh': 'رومية',
  'Mostashfa': 'المستشفى',
  'Baladiye': 'البلدية',
  'Sarraf': 'صرّاف',
  'Moulida': 'مولّدة',
  'Fibre': 'فايبر',
  'Halba': 'حلبا',
  'Qoubaiyat': 'القبيات',
  'Hermel': 'الهرمل',
  'Hamra': 'حمرا',
  'Achrafie': 'الأشرفية',
  'Gemmayzeh': 'الجميزة',
  'Kaslik': 'كسليك',
  'Jounieh': 'جونية',
  'Faraya': 'فاريا',
  'Saida': 'صيدا',
  'Sour': 'صور',
  'Jezzine': 'جزين',
  'Mazout': 'مازوت',
  'Istiraha': 'استراحة',
  'Aley': 'عاليه',
  'Barouk': 'باروك',
  'Deir Qamar': 'دير القمر',
  'Zahle': 'زحلة',
  'Chtaura': 'شتورا',
  'Baalbek': 'بعلبك',
  'Tripoli': 'طرابلس',
  'Ehden': 'إهدن',
  'Byblos': 'جبيل',
  'Jomrok': 'جمرك',
  'Zahmeh': 'زحمة',
  'Wasta': 'واسطة',
  'Sobhiye': 'صبيحة',
  'Hazz': 'حظ',
  'Generator shop': 'محل المولّدة',
  'Say something…': 'قول شي…',
  'No messages yet. This is just for the room.': 'ما في رسائل بعد. هاد للغرفة بس.',
  'Ready': 'جاهز',
  'Open seat': 'مقعد فاضي',
  'Waiting': 'ناطر',
  'Waiting…': 'ناطر…',
  'Watch together': 'اتفرجوا سوا',
  'YouTube search': 'بحث يوتيوب',
  'Search': 'ابحث',
  'Search YouTube': 'ابحث على يوتيوب',
  'Link or search': 'لينك أو بحث',
  'This site will not play inside the page. Open it on both phones instead.': 'هالموقع ما بينفتح جوّا الصفحة. افتحو على التلفونين.',
  'Open on both phones': 'افتحو على التلفونين',
  'Pick a screen or a tab, and tick Share audio.': 'اختار شاشة أو تبويب، وفعّل مشاركة الصوت.',
  'Not a game': 'مش لعبة',
  'Start a watch room': 'افتح غرفة تفرّج',
  'One video, both phones': 'فيديو واحد، على التلفونين',
  'Paste a YouTube link. Play, pause and seek stay together, and a phone that buffers catches up instead of drifting.': 'حط لينك يوتيوب. التشغيل والوقف والتقديم والتأخير بيمشوا سوا، والتلفون اللي بيتأخر بيلحق ما بيضيع.',
  'Tap for sound': 'دوس للصوت',
  'Play again': 'العب من جديد',
  'Insan Hayawan Jamad': 'إنسان حيوان جماد',
  'Make a room and send the invite or room code.': 'افتحوا غرفة وابعتوا الدعوة أو كود الغرفة.',
  'Turn on the video call and enjoy the experience while you play.': 'شغّلوا الفيديو كول وعيشوا الجو وانتو تلعبوا.',
  'Watch together: movie party 🍿 🎥': 'اتفرجوا سوا: سهرة فيلم 🍿 🎥',
  'Leave room': 'اطلع من الغرفة',
  'Start over': 'من جديد',
  'You': 'إنت',
  'Store': 'المتجر',
  'Clubs': 'النوادي',
  'Mic on': 'المايك شغّال',
  'Mic off': 'المايك مطفّي',
  'Camera on': 'الكاميرا شغّالة',
  'Camera off': 'الكاميرا مطفّية',
  'Leave call': 'اطلع من المكالمة',
  'Connected': 'متّصلين',
  'Asking for camera and mic…': 'عم يطلب الكاميرا والمايك…',
  'You are on the call. Others can join from their phone.': 'انت بالمكالمة. غيرك بيقدر ينضم من تلفونه.',
  'Connection dropped. Reconnecting…': 'الاتصال انقطع. عم يرجع…',
  'This browser cannot do calls. Try Safari or Chrome.': 'هالمتصفح ما بيعمل مكالمات. جرّب سفاري أو كروم.',
  '1 other on the call': 'واحد غيرك بالمكالمة',
  'others on the call': 'غيرك بالمكالمة',
  'Nothing playing yet': 'ما في شي شغّال بعد',
  'Nothing playing': 'ما في شي شغّال',
  'Full': 'شاشة كبيرة',
  '-10': '١٠-',
  '+10': '١٠+',
  'YouTube link': 'لينك يوتيوب',
  'Paste a YouTube link': 'حط لينك يوتيوب',
  'Paste a video link': 'حط لينك فيديو',
  'Video link': 'لينك فيديو',
  'That is not a link.': 'هيدا مو لينك.',
  'The first link starts for both of you. The rest wait in the queue.': 'أول لينك بيبلّش على التلفونين. الباقي بينتظر بالطابور.',
  'Up next': 'بعدها',
  'Nothing queued.': 'ما في شي بالطابور.',
  'Other sites': 'مواقع تانية',
  'From your phone': 'من تلفونك',
  'Pick a video from this phone': 'اختار فيديو من هالتلفون',
  'No video from a phone yet.': 'ما في فيديو من تلفون بعد.',
  'Screen': 'شاشة',
  'Video · 2+ players': 'فيديو · ٢ لاعبين أو أكتر',
  'READY': 'جاهز',
  'WAITING': 'ناطر',
  'Watch Together': 'شاهدوا سوا',
  'Last Card Plus': 'الكرت الأخير بلس',
  'Your card comes up on the next draw. Your name stays on it.': 'كرتك بتيجي على السحبة الجاية. اسمك بيضل عليها.',
  'It is the next card drawn from that pile. Your name stays on it.': 'بتبقى أول كرت بينسحب من هالكومة. اسمك بيضل عليها.',
  'The clock starts as soon as a second player is in. This one is for two players.': 'الوقت بيبلّش أول ما يدخل لاعب تاني. هي للاعبين تنين.',
  'No messages yet. This chat is just for the room.': 'ما في رسائل بعد. هالشات للغرفة بس.',
  'Watch big': 'كبّر الفيديو',
  'Subs': 'الترجمة',
  'Audio': 'الصوت',
  'Small': 'صغير',
  'Big': 'كبير',
  'Back': 'رجوع',
  'Queue, add a video and room controls': 'الطابور، زيد فيديو وأدوات الغرفة',
  'YouTube video player': 'مشغّل يوتيوب',
  'Seek': 'تنقيل',
  'Subtitles he adds himself': 'ترجمة يزيدها هو',
  'Audio track he adds himself': 'صوت بيزيده هو',
  'Video size': 'حجم الفيديو',
  'Rotate to landscape': 'دوّر التلفون بالعرض',
  'Add a video': 'زيد فيديو',
  'Message this room': 'اكتب للغرفة',
  'Emoji': 'إيموجي',
  'Switch to English': 'بدّل للإنجليزي',
  'Switch to Arabic': 'بدّل للعربي',
  'Pick a game, show the list': 'اختار لعبة، اعرض اللستة',
  'Pick a game, hide the list': 'اختار لعبة، خبّي اللستة',
  'Games in this room': 'ألعاب هالغرفة',
  'Start the call': 'بلّش المكالمة',
  'End the call': 'خلص المكالمة',
  ', open it': '، افتحها',
  'Watch Together, open the watch lobby': 'شاهدوا سوا، افتح ردهة المشاهدة',
  'Games in this room': 'ألعاب هالغرفة',
  'Add a video': 'زيد فيديو',
  ' Online': ' أونلاين',
  'Remove ': 'طلّع ',
  'Report ': 'بلّغ عن '
};
// the game descriptions, and the category label inside the never-have-i-ever room
Object.assign(AR, {
  'Category': 'الجو',
  'Move a token': 'حرّك قطعة',
  'New game': 'لعبة جديدة',
  'Waiting for the next player': 'ناطرين اللاعب اللي بعدك',
  'Waiting for': 'ناطرين',
  'One player picks Truth or Dare each turn, the card is read out, then the turn moves on.': 'واحد بيختار «صراحة أو تحدي» كل دور، بينقرأ الكرت، وبعدها الدور بيمشي ع غيرو.',
  'A story the two of you play together, one chapter at a time. Each phone holds only its own half of the place, so you have to talk to get out.': 'قصة بتلعبوها سوا، فصل ورا فصل. كل تلفون عندو نصّو من المكان، فلازم تحكو سوا تا تطلعوا.',
  'Both of you pick a square at the same time. Same square burns and nobody gets it. Three in a row wins.': 'التنين بتختارو مربّع بنفس الوقت. نفس المربّع بيحرق وما حدا بياخدو. تلاتة ع خط بتربح.',
  'Both of you get your own word and race to solve it. Six misses and you are out.': 'كل واحد عندو كلمة مخفية، والتلزيم مين يخلّصها أول. ست غلطات وبتطلع من اللعبة.',
  'Everyone gets the same secret word except one of you, who gets nothing and has to bluff. Clues, then a vote.': 'الكل بياخد نفس الكلمة السرّية إلا واحد منكن، ما بياخد شي وعليه يلفّق. إشارات، وبعدها تصويت.',
  'Last Card: match the colour or the number, and the first hand to empty wins the round. Call your last card before you play it. Last Card Plus adds stacking: a Draw 2 takes a Draw 2 or a Wild Draw 4, a Wild Draw 4 takes only another Wild Draw 4, and whoever cannot answer draws the pile.': 'آخر كرت: لاقي نفس اللون أو نفس الرقم، وأول واحد تفرغ إيدو بيربح الجولة. نادي «آخر كرت!» قبل ما تلعبو. آخر كرت بلس بيضيف التجميع: الجومرك بترد عليها جومرك أو ٢ات٣، وال٢ات٣ ما بترد عليها غير ٢ات٣، واللي ما عندو جواب بيسحب الكومة.',
  'Four tokens each. Roll a six to bring one out, land on a token to send it back, and the first to walk all four home wins.': 'أربع قطع لكل واحد. ارمي ستّة تا تطلّع وحدة، وإذا وقفت ع قطعة غيرك بترجّعها، وأول واحد يوصّل الأربعة عالبيت بيربح.',
  'Roll the dice, climb the ladders and slide down the snakes, and the first to square 100 wins.': 'ارمي الزهر، اطلّع عالسلالم وانزل عالحيّات، وأول واحد بيوصل المربّع ١٠٠ بيربح.',
  'Drop a disc in a column. Four in a row, across, down or diagonal, wins.': 'نزّل قرص بعمود. أربعة ع خط، بالعرض أو بالطول أو بالزاوية، بتربح.',
  'Beyti: roll, buy places across Beirut, charge rent when they land on yours, and the fullest wallet wins.': 'بيتي: ارمي، اشتري أماكن ببيروت، وخُد إيجار لمّا يوقفوا ع أملاكك، وأكتر بيت معبّي بيربح.',
  'Blast: drop the pieces on your own 8x8 board, clear rows and columns for points, and every big clear drops junk on the other board.': 'بلاست: نزّل القطع ع لوحتك 8×8، فكّي الصفوف والأعمدة تا تجيب نقاط، وكل فكّي كبير بينزّل زبالة ع لوحة التاني.',
  'A letter is drawn, everyone fills the categories on their own phone, and the first to finish calls stop. Ten for an answer nobody else wrote, five if you match.': 'بينسحب حرف، وكل واحد يعبّي الفئات على تلفونه، وأول واحد يخلص بيقول ستوب. عشرة للجواب اللي ما حدا غيرك كتبه، وخمسة إذا تطابق.'
});
var LANG = 'en';
try { LANG = localStorage.getItem('fingers-lang') === 'ar' ? 'ar' : 'en'; } catch (e) { LANG = 'en'; }
// the labels that stayed English on an Arabic page: the tagline, the store's board
// shelf, and the level pill. A tagline is a name, so it is translated as a name.
try {
  AR['Lebanese Game Night'] = 'ليلة لعب لبنانية';
  AR['Boards'] = 'ألعاب اللوح';
  AR['New games'] = 'ألعاب جديدة';
  AR['what just landed on Qasr El Laab'] = 'آخر اللي نزل ع قصر اللعب';
  AR['Live now'] = 'هلا عالطاولة';
  AR['Top players'] = 'أحسن لاعبين';
  AR['Invite'] = 'عزيمة';
  AR['Guest'] = 'زائر';
  AR['tap to set your name'] = 'دوس تا تكتب اسمك';
  AR['Everything else drawn here.'] = 'والباقي مرسوم هون.';
} catch (e) {}
var LANG_EN = new WeakMap(), LANG_AR = new WeakMap(), LANG_APPLYING = false, LANG_QUEUE = null;
function langIsolate(v) {
  var t = v.trim();
  if (!t) return v;
  var latin = (t.match(/[A-Za-z]/g) || []).length;
  var arabic = (t.match(/[\u0600-\u06FF]/g) || []).length;
  if (latin < 4 || arabic > 0) return v;
  return v.replace(t, '\u2068' + t + '\u2069');
}
function langNames(s) {
  return String(s || '').replace(/[A-Z][a-zA-Z]+(?: [A-Z][a-zA-Z]+)?/g, function (w) { return AR[w] || w; });
}
function langKey(s) { return String(s || '').replace(/[\u2066-\u2069\u202a-\u202e\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim(); }
function langDir() { return LANG === 'ar' ? 'rtl' : 'ltr'; }
// exact key first, then the pattern table for lines the game builds out of names and numbers
function langLookup(k) {
  if (!k) return null;
  if (typeof AR === 'undefined' || !AR) return null;
  if (AR[k]) return AR[k];
  if (!/[A-Za-z]/.test(k)) return null;
  for (var i = 0; i < LANG_PATS.length; i++) {
    var m = LANG_PATS[i][0].exec(k);
    if (m) return langNames(LANG_PATS[i][1].replace(/\$(\d)/g, function (_, n) { return m[Number(n)] || ''; }));
  }
  return null;
}
function langApplyText(node) {
  var v = node.nodeValue;
  if (!v || !v.trim()) return;
  if (LANG === 'ar') {
    if (LANG_AR.get(node) === v) {
      // text isolated before its translation arrived: try the lookup again
      if (v.indexOf('\u2068') === -1) return;
      var late = langLookup(langKey(v));
      if (!late) return;
      var lateNext = v.replace(v.trim(), late);
      LANG_AR.set(node, lateNext);
      node.nodeValue = lateNext;
      return;
    }
    var ar = langLookup(langKey(v));
    if (!ar) {
      // text we have not translated yet: keep it left to right inside the Arabic page
      var iso = langIsolate(v);
      if (iso !== v) { LANG_EN.set(node, v); LANG_AR.set(node, iso); node.nodeValue = iso; }
      else { LANG_EN.delete(node); LANG_AR.delete(node); }
      return;
    }
    var next = v.replace(v.trim(), ar);
    LANG_EN.set(node, v);
    LANG_AR.set(node, next);
    node.nodeValue = next;
  } else if (LANG_EN.has(node)) {
    var en = LANG_EN.get(node);
    LANG_EN.delete(node);
    LANG_AR.delete(node);
    if (v !== en) node.nodeValue = en;
  }
}
var LANG_ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
function langApplyAttrs(el) {
  if (!el || !el.getAttribute) return;
  for (var i = 0; i < LANG_ATTRS.length; i++) {
    var a = LANG_ATTRS[i], v = el.getAttribute(a);
    if (!v || !v.trim()) continue;
    if (LANG === 'ar') {
      var ar = langLookup(langKey(v));
      // a label the app rewrites on every render comes back in English: translate it again
      if (ar && el.getAttribute(a) !== ar) { el.setAttribute('data-en-' + a, v); el.setAttribute(a, ar); }
    } else if (el.getAttribute('data-en-' + a)) {
      el.setAttribute(a, el.getAttribute('data-en-' + a));
      el.removeAttribute('data-en-' + a);
    }
  }
}
function langWalk(root) {
  if (!root) return;
  if (root.nodeType === 3) { langApplyText(root); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  if (root.nodeType === 1) langApplyAttrs(root);
  if (root.querySelectorAll) {
    var els = root.querySelectorAll('*');
    for (var i = 0; i < els.length; i++) langApplyAttrs(els[i]);
  }
  var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  var n, batch = [];
  while ((n = walker.nextNode())) batch.push(n);
  for (var j = 0; j < batch.length; j++) langApplyText(batch[j]);
}
var AR_CARDS = null, AR_CARDS_LOADING = false;
function langLoadCards() {
  if (AR_CARDS || AR_CARDS_LOADING) return;
  AR_CARDS_LOADING = true;
  fetch('cards-ar.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (m) {
    AR_CARDS = m || {};
    for (var k in AR_CARDS) { if (!AR[k]) AR[k] = AR_CARDS[k]; }
    AR_CARDS_LOADING = false;
    if (LANG === 'ar') langWalk(document.body);
  }).catch(function () {
    AR_CARDS_LOADING = false;
    if (!AR_CARDS) setTimeout(function () { if (LANG === 'ar') langLoadCards(); }, 1500);
  });
}
var AR_ATTR = {
  'e.g. Friday night': 'مثلا ليلة الجمعة',
  'one word': 'كلمة وحدة',
  'Reload Qasr El Laab': 'رجّع تحميل قصر اللعب',
  'Refresh the public rooms list': 'حدّث الغرف العامة',
  'Sound': 'الصوت',
  'Video call': 'مكالمة فيديو',
  'Reactions': 'ردّات فعل',
  'Room menu': 'قائمة الغرفة',
  'Start over': 'من جديد',
  'Leave room (the room stays open)': 'اطلع من الغرفة (بتضل مفتوحة)',
  'Host': 'المضيف',
  'Room PIN': 'رمز الغرفة',
  'Room id or invite link': 'رمز الغرفة أو اللينك'
};
function langAttrText(v) {
  if (AR_ATTR[v]) return AR_ATTR[v];
  var m = /^drop in column (\d+)$/.exec(v);
  if (m) return 'نزّل بالعمود \u202a' + m[1] + '\u202c';
  var t = langLookup(langKey(v));
  return t || null;
}
function langAttrs(root) {
  (root || document).querySelectorAll('[placeholder],[aria-label],[title]').forEach(function (el) {
    ['placeholder', 'aria-label', 'title'].forEach(function (a) {
      var v = el.getAttribute(a);
      if (!v) return;
      if (el.getAttribute('data-ar-' + a) === null) el.setAttribute('data-ar-' + a, v);
      var en = el.getAttribute('data-ar-' + a);
      var ar = langAttrText(en);
      if (LANG === 'ar' && ar) el.setAttribute(a, ar);
      else if (LANG !== 'ar' && en) el.setAttribute(a, en);
    });
  });
}
function langSet(next) {
  LANG = next === 'ar' ? 'ar' : 'en';
  try { localStorage.setItem('fingers-lang', LANG); } catch (e) {}
  var html = document.documentElement;
  html.setAttribute('lang', LANG === 'ar' ? 'ar' : 'en');
  html.setAttribute('dir', langDir());
  document.body.classList.toggle('ar', LANG === 'ar');
  if (LANG === 'ar') langLoadCards();
  langWalk(document.body);
  langGameIcons();
  langAttrs(document);
  document.querySelectorAll('[data-lang-btn]').forEach(function (b) {
    // the button reads the language the site is in right now: AR in Arabic, EN in English
    b.textContent = LANG === 'ar' ? 'AR' : 'EN';
    b.setAttribute('aria-label', LANG === 'ar' ? 'بدّل للإنجليزي' : 'Switch to Arabic');
  });
  propFitNames(document);
  if (LAST_RES_CARD) drawResultCard(LAST_RES_CARD);
  try { if (S && S.state) render(S.state); } catch (e) {}
  try { paintHeroCount(); } catch (e) {}
}
function langToggle() { langSet(LANG === 'ar' ? 'en' : 'ar'); }
// keep up with everything the game renders after this point
(function () {
  var obs = new MutationObserver(function (list) {
    if (LANG_APPLYING || LANG !== 'ar') return;
    LANG_APPLYING = true;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type === 'childList') {
        for (var j = 0; j < m.addedNodes.length; j++) { langWalk(m.addedNodes[j]); langAttrs(m.addedNodes[j].nodeType === 1 ? m.addedNodes[j] : document); }
      } else if (m.type === 'characterData') {
        langApplyText(m.target);
      }
    }
    LANG_APPLYING = false;
  });
  obs.observe(document.body, { childList: true, subtree: true, characterData: true });
})();
document.addEventListener('click', function (ev) {
  var t = ev.target && ev.target.closest ? ev.target.closest('[data-lang-btn]') : null;
  if (t) { ev.stopPropagation(); langToggle(); }
});

// ---- the line under every game's name: it says the players and the kind of game, per game
Object.assign(AR, {
  '2–12 players · cards': '2–12 لاعب · كارتات',
  '2 players · quick': '2 لاعبين · سريعة',
  '2 players · words': '2 لاعبين · كلمات',
  '2–10 players · bluff': '2–10 لاعبين · بلف',
  '2–6 players · about 5 min': '2–6 لاعبين · حوالي 5 دقايق',
  '2–6 players · plus rules': '2–6 لاعبين · قوانين بلس',
  '2–4 players · board': '2–4 لاعبين · طاولة',
  '2 players · board': '2 لاعبين · طاولة',
  '2 players · blocks': '2 لاعبين · مكعبات',
  '2–10 players · words': '2–10 لاعبين · كلمات',
  '2 players · story': '2 لاعبين · قصة',
  'one video, both phones': 'فيديو واحد ع التلفونين',
});

// ---- the static screens in Arabic: home, rooms, account, profile, friends, notifications, top players
Object.assign(AR, {
  'New Year room': 'غرفة رأس السنة',
  'countdown together': 'نعدّ سوا',
  'Quick match': 'مباراة سريعة',
  'Create room': 'افتح غرفة',
  'Join a room': 'فوت ع غرفة',
  'This week': 'هالأسبوع',
  'your room is still open': 'غرفتك بعدها مفتوحة',
  'Rejoin': 'رجع ع الغرفة',
  'Open rooms': 'غرف مفتوحة',
  'Your rooms': 'غرفك',
  'Games': 'ألعاب',
  'Rooms': 'غرف',
  'PIN code': 'رمز الغرفة',
  'Public rooms show up in Open rooms.': 'الغرف العامة بتطلع بغرف مفتوحة.',
  'Invite code or link': 'رمز الدعوة أو اللينك',
  'Enter': 'فوت',
  'Looking for open rooms…': 'عم ندور ع غرف مفتوحة…',
  'My room': 'غرفتي',
  'No room on this phone yet.': 'ما في غرفة ع هالتيلفون بعد.',
  'your account': 'حسابك',
  'Name': 'الاسم',
  'Selfie': 'سيلفي',
  'Photos': 'صور',
  'Saved cards': 'كارتات محفوظة',
  '0 saved': '٠ محفوظ',
  'Wins': 'فوزات',
  'this week': 'هالأسبوع',
  'all time': 'من الأول',
  'Account': 'الحساب',
  'Not signed in': 'ما في تسجيل دخول',
  'Sign in': 'سجّل دخول',
  'Sign out': 'اطلع',
  'Delete account': 'امسح الحساب',
  'Qasr El Laab account': 'حساب Qasr El Laab',
  'your rooms, cards and wins follow you': 'غرفك وكارتاتك وفوزاتك بيمشوا معك',
  'Sign up': 'اعمل حساب',
  'Email': 'الإيميل',
  'Password': 'الباسورد',
  'Birthday': 'عيد الميلاد',
  'Gender': 'الجنس',
  'Male': 'ذكر',
  'Female': 'أنثى',
  'Profile': 'البروفايل',
  'Write something about yourself…': 'اكتب شي عنك…',
  'Send Gift': 'ابعت هدية',
  'My Items': 'أغراضي',
  'Player Number:': 'رقم اللاعب:',
  'Badges': 'الأوسمة',
  'Win a game to earn your first badge': 'افوز بلعبة لتاخد أول وسام',
  'Gifts': 'الهدايا',
  'Gifts Wall': 'حيط الهدايا',
  'Gifts you receive land here': 'الهدايا اللي بتوصلك بتوصل هون',
  'points received': 'نقاط وصلتك',
  'points sent': 'نقاط بعتتها',
  'Profile Covers': 'أغلفة البروفايل',
  'Apply cover': 'حط الغلاف',
  'Edit Profile': 'عدّل البروفايل',
  'About you': 'عنك',
  'Country': 'البلد',
  'Save': 'خزّن',
  'Friends and chat': 'الأصحاب والدردشة',
  'Online': 'أونلاين',
  'Invite friends': 'اعزم أصحاب',
  'Create group': 'اعمل مجموعة',
  'Unread': 'ما انقرت',
  'Groups': 'مجموعات',
  'No friends yet. Add a player by their name, or invite one from a room once accounts are live.': 'ما في أصحاب بعد. ضيف لاعب باسمه، أو اعزمو من غرفة.',
  'Notifications': 'الإشعارات',
  'Alerts': 'تنبيهات',
  'Competitions': 'مسابقات',
  'Requests': 'طلبات',
  'Mark all as read': 'علّم الكل مقروء',
  'No friend requests.': 'ما في طلبات صداقة.',
  'Top players': 'أفضل اللاعبين',
  'Current week': 'هالأسبوع',
  'All time': 'من الأول',
});

// ---- phase 2: Beyti, and the lines every game builds from names and numbers
Object.assign(AR, {
  'Your age': 'عمرك',
  'Not set': 'ما محدد',
  'Change': 'غيّر',
  'Saved on this phone only, and it is what the 18+ decks and public rooms check.': 'محفوظة على هالتيلفون بس، وهي اللي بتشيك عليها الكارتات ١٨+ والغرف العامة.',
  'Game over': 'خلصنا',
  'Your turn': 'دورك',
  'Roll the dice': 'ارمي الزهر',
  'Tap roll to move.': 'كبوس «ارمي» تا تمشي.',
  'Roll to start.': 'ارمي الزهرة تا نبلّش.',
  'You are in Roumieh': 'إنت بروميه',
  'Roumieh': 'روميه',
  'Roll for a 6': 'ارمي عالـ6',
  'Pay': 'ادفع',
  'Winner': 'الفايز',
  'Draw': 'تعادل',
  'You own Beirut': 'بيروت صارت إلك',
  'Nobody went furthest': 'ما حدا مشي أبعد',
  'The round limit ran out.': 'خلص عدد الجولات.',
  'Player': 'اللاعب',
  'Cash · Score': 'مصاري · مجموع',
  'Price': 'السعر',
  'Rent': 'الإيجار',
  'Owner': 'الصاحب',
  'Not owned': 'ما حدا مالكها',
  'Yours': 'إلك',
  'Rent now': 'الإيجار هلق',
  'Rent with the whole group': 'الإيجار مع المجموعة كاملة',
  'With 2, 3, 4 stations': 'مع 2، 3، 4 محطات',
  'One, both utilities': 'وحدة، التنين',
  'Station': 'محطة',
  'Utility': 'شركة',
  'Tax': 'ضريبة',
  'Hospital': 'مستشفى',
  'Sobhiye': 'صبحيّة',
  'Hazz': 'حظ',
  'Wasta': 'واسطة',
  'Corner': 'زاوية',
  'Close': 'سكّر',
  'Pass': 'مرق',
  'Nobody owns it yet.': 'ما حدا مالكها بعد.',
  'Held · use it when you need it': 'محفوظة · استعملها وقت الحاجة',
  'No money moves': 'ما في مصاري تتحرك',
  'Call your cousin at the station': 'اتصل بقريبك ع المحطة',
  'Rematch': 'مرة تانية',
  'Another game': 'لعبة غيرها',
  'out': 'خارج',
  'deeds': 'عقارات',
  'Not now.': 'مش هلق.',
  'Pass and collect 200': 'مرق وخد 200',
  'Draw a Sobhiye card': 'اسحب كرت صبحيّة',
  'Draw a Hazz card': 'اسحب كرت حظ',
  'Pay 40': 'ادفع 40',
  'Pay 50': 'ادفع 50',
  'Pay 60': 'ادفع 60',
  'The old railway station': 'محطة القطار القديمة',
  'The electricity company': 'شركة الكهربا',
  'The port': 'المرفأ',
  'The water company': 'شركة المي',
  'The airport': 'المطار',
  'The bus hub': 'مفرق الباصات',
  'Just visiting': 'زيارة بس',
  'Nothing happens': 'ما في شي بيصير',
  'Go to Roumieh': 'روح ع روميه',
  'Waiting for players': 'ناطرين اللاعبين',
  'Waiting for players…': 'ناطرين اللاعبين…',
  'Waiting for the pick…': 'ناطرين الاختيار…',
  'Your answer?': 'جوابك؟',
  'Next card': 'كرت تاني',
  'Next turn': 'دور تاني',
  'Next deck': 'الكروت اللي بعدها',
  'Skip': 'تخطّى',
  'Skip turn': 'تخطّى الدور',
  'Sound on': 'الصوت مفتوح',
  'Sound off': 'الصوت مسكّر',
  'Invite': 'دعوة',
  'Copied': 'انسخ',
  'Type a name first.': 'اكتب اسمك أول شي.',
  'Paste the invite link or the room id.': 'الصق رابط الدعوة أو رمز الغرفة.',
  'Could not create the room.': 'ما قدرنا نعمل الغرفة.',
  'Could not join.': 'ما قدرنا ننضم.',
  'Could not add it.': 'ما قدرنا نضيفها.',
  'Wrong PIN for that room. Try again.': 'الرمز غلط لهالغرفة. جرّب تاني.',
  'Your turn: pick one.': 'دورك: اختار وحدة.',
  'Finished': 'خلصت',
  'Add your own card': 'زيد كرتك',
  'Add your own question': 'زيد سؤالك',
  'Added. It plays after the current deck.': 'انضافت. بتلعب بعد الكروت الحالية.',
  'Roll a six for the power to come back, or pay 100 for the generator.': 'ارمي 6 تا ترجع الكهربا، أو ادفع 100 عالمولّد.',
  'Fee': 'رسوم',
  'Power cut': 'قطعة كهربا',
  'The power is out': 'الكهربا مقطوعة',
  'In the dark · ': 'بالعتمة · ',
  'dark': 'عتمة',
  'Sarraf': 'صرّاف',
  'Moulida': 'مولّدة',
  'Taxi': 'تكسي',
  'Fibre': 'فايبر',
  'Baladiye': 'بلدية',
  'Service': 'سرفيس',
  'Rent you collect': 'إيجار بتقبضو',
  'Your cash': 'مصرياتك',
  'thinking…': 'عم يفكر…',
  'ready': 'جاهز',
  'away': 'غايب',
  'I have': 'عملتها',
  'I have not': 'ما عملتها',
  "keeper's side": 'جهة الحارس',
  "visitor's side": 'جهة الزائر',
  'Your turn: pick one.': 'دورك: اختار وحدة.',
  'Public room · 18+': 'غرفة عامة · 18+',
  'This room is open to strangers': 'هالغرفة مفتوحة للغريب',
  'Anyone with the link can walk in, and the camera can be on. You have to be 18 or over to be here. Put your date of birth to confirm.': 'أي حدا معو الرابط بيقدر يدخل، والكاميرا ممكن تكون مفتوحة. لازم تكون 18 سنة أو أكتر تا تكون هون. حط تاريخ ميلادك تا نتأكد.',
  'Date of birth': 'تاريخ الميلاد',
  'I am 18 or over': 'عمري 18 أو أكتر',
  'I am under 18': 'عمري أقل من 18',
  'Under 18: leave this room. Public rooms are for adults.': 'أقل من 18: اطلع من هالغرفة. الغرف العامة للكبار.',
  'Put your date of birth first.': 'حط تاريخ ميلادك أول شي.',
  'This room is 18+ only. You can join a private room instead.': 'هالغرفة 18+ بس. فيك تنضم لغرفة خاصة.',
  'Last Card · match the suit or the number': 'آخر كرت · طابق اللون أو الرقم',
  'Pick a suit': 'اختار اللون',
  'Pick a colour': 'اختار اللون',
  'Your turn: say one word.': 'دورك: قول كلمة وحدة.',
  'Waiting for the next clue.': 'ناطرين الكلمة اللي بعدها.',
  'Points so far': 'النقاط لهلق',
  'Your call': 'قرارك',
  'He is the imposter': 'هو الجاسوس',
  'He is clean': 'هو نظيف',
  'You had the word, so the call is yours.': 'إنت اللي عندك الكلمة، فالقرار إلك.',
  'Two players: no vote. The one who had the word calls it at the end.': 'لاعبين تنتين: بلا تصويت. اللي عندو الكلمة بيقرّر بآخر الجولة.',
  'Three or more: everyone votes for who they think has no word.': 'تلاتة أو أكتر: كل واحد بيصوّت للّي بيظن ما عندو كلمة.',
  'your turn': 'دورك',
  'You called it right': 'قرّرت صح',
  'You called it wrong': 'قرّرت غلط',
  'You got called out': 'انكشفت',
  'You got away with it': 'ما حدا كشفك',
  'Two is enough to play: one of you gets the word, the other bluffs, and the one with the word calls it at the end.': 'تنتين بيكفّوا: واحد بياخد الكلمة والتاني بيخدع، واللي عندو الكلمة بيقرّر بآخر الجولة.',
  'You voted right.': 'صوّتت صح.',
  'You voted for someone else.': 'صوّتت لغيرو.',
  'They saw through you.': 'شافوك.',
  'You survived the vote.': 'عدّيت التصويت.',
  'Who voted for whom': 'مين صوّت لمين',
  'Clues are in. Vote for the player you think has no word.': 'خلصت الكلمات. صوّت للّي بتظن ما عندو كلمة.',
  'Chapter I · The lighthouse': 'الفصل الأول · المنارة',
  'Ten past four in the lamp room, and a boat that will not wait.': 'أربعة وعشر بالغرفة، وبابور ما بينطر.',
  'A lamp room above a cold sea. The keeper’s wall and the visitor’s wall, and one light between you.': 'غرفة ضو فوق بحر بارد. حيطة الحارس وحيطة الزائر، وضو واحد بيناتكن.',
  'Ten past four, and the lamp room is cold enough to see your breath. The door shut behind you and the handle came away in your hand. Below, the sea is doing what it always does. At dawn the supply boat comes past the point, and it only comes if the light is turning. Two of you, two sides of the same room, and neither of you can see the other’s wall.': 'أربعة وعشر، وغرفة الضو بردانية لدرجة إنك تشوف نفسك. الباب تسكّر وراك والمقبض فضل بإيدك. تحت، البحر عم يعمل اللي بيعملو دايما. ع الفجر بيعدّي بابور التموين ع الراس، وما بيعدّي إلا إذا الضو كان داير. تنين، وتنتين جوانب نفس الغرفة، وما حدا فيكن بيشوف حيطة التاني.',
  'The lamp': 'الضو',
  'The screen opens as soon as a second player is in.': 'الشاشة بتفتح أول ما يدخل لاعب تاني.',
  'The clock starts as soon as a second player is in.': 'الوقت بيبلّش أول ما يدخل لاعب تاني. هي للاعبين تنين.',
  'The board opens as soon as a second player is in.': 'اللوح بيفتح أول ما يدخل لاعب تاني.',
  'BEYTI': 'بيتي',
  'Four switches around the lamp, two on each side of the room. Set your two in the order of the glasses, and your partner does the same on their side.': 'أربع مفاتيح حوالين الضو، تنين ع كل جهة. رتّب تنينك ع ترتيب القزازات، وشريكك بيعمل نفس الشي ع جهتو.',
  'The lamp is lit, and the boat sees it.': 'الضو ولع، والبابور شافو.',
  'The boat passed in the dark.': 'البابور مرق بالعتمة.',
  'The sea chest': 'صندوق البحر',
  'A three-digit padlock on the chest under the hooks.': 'قفل تلات أرقام ع الصندوق اللي تحت الشناكل.',
  'Three hooks above the chest, each with a brass tag: WICK 4, OIL 7, LENS 2.': 'تلات شناكل فوق الصندوق، وكل واحد معو طاقة نحاس: فتيل 4، زيت 7، قزازة 2.',
  'Stencilled on the chest lid: PACKED IN ORDER, OIL then WICK then LENS. The padlock takes the tag numbers in that order.': 'محفور ع غطا الصندوق: مرتّبين بالترتيب — الزيت، بعدين الفتيل، بعدين القزازة. القفل بياخد أرقام الطاقات ع هالترتيب.',
  'The chest opens. Inside: a fuse, wrapped in oilcloth.': 'الصندوق انفتح. جوّاتو فيوز ملفوف بقماش زيت.',
  'The ship radio': 'راديو البابور',
  'Four dials for a call sign.': 'أربع دواير تا تطلع إشارة.',
  'Four dials on the radio. The paint is worn off two of them: dial 2 reads I, dial 3 reads D.': 'أربع دواير ع الراديو. الدهان راح عن تنين: الدايرة 2 فيها حرف الـ ل، والدايرة 3 فيها حرف الـ م.',
  'A card taped under the chart: "The word is what the moon does to the sea, twice a day. Dials 2 and 3 hold its middle letters."': 'كرت ملزوق تحت الخريطة: "الكلمة هي اللي بيعملو القمر ع البحر مرتين بالنهار. الدايرتين 2 و3 فيهم نصّ الكلمة."',
  'The radio crackles. The power switch for the lamp is live.': 'الراديو شخشخ. مفتاح ضو اللمبة صار شغّال.',
  'The chart table': 'طاولة الخرايط',
  'Four spare lamp glasses on the shelf, and a rhyme pinned over the chart.': 'أربع قزازات ع الرف، وقافية معلّقة فوق الخريطة.',
  'Four lamp glasses on the shelf, numbered: 1 red, 2 green, 3 blue, 4 amber.': 'أربع قزازات ع الرف، مرقّمين: 1 أحمر، 2 أخضر، 3 أزرق، 4 عسلي.',
  'A rhyme in the keeper’s hand, pinned over the chart: "Set the glasses as the day goes: first the sun, then the grass, then the sea, then the warning light."': 'قافية بخط الحارس معلّقة فوق الخريطة: "رتّب القزازات متل ما بيمرق النهار: أول الشمس، بعدا العشب، بعدا البحر، وبالآخر ضو الخطر."',
  'Glass order: amber, green, blue, red.': 'ترتيب القزازات: عسلي، أخضر، أزرق، أحمر.',
  'Amber': 'عسلي',
  'Green': 'أخضر',
  'Blue': 'أزرق',
  'Red': 'أحمر',
  'Chapter II · The night train': 'الفصل التاني · قطار الليل',
  'The 01:40 sleeper, stopped between stations in the fog.': 'قطار الـ 01:40، واقف بين محطتين بالضباب.',
  'A sleeper carriage that has stopped moving. Two ends of the same corridor, and a guard who is not coming.': 'عربة نوم وقفت عن الحركة. تنين أطراف نفس الممر، وحارس ما جايي.',
  'The 01:40 sleeper stopped twenty minutes ago and has not moved since. Fog is pressed flat against the glass. The corridor lamp has gone out, and the door at the end of carriage nine is locked from the outside. Somewhere ahead the dining car is dark, and the guard’s rounds are not coming. Two of you, at two ends of the same carriage.': 'قطار الـ 01:40 وقف من عشرين دقيقة وما تحرّك بعدها. الضباب ملزوق ع القزاز. ضو الممر طفي، والباب بآخر العربة رقم تسعة مقفول من برّا. فوق، عربة الأكل عتمة، ودوريات الحارس ما جايي. تنين، ع تنين أطراف نفس العربة.',
  'The rear end': 'الطرف الخلفي',
  'The forward end': 'الطرف القدّام',
  'The emergency valve': 'صمّام الطوارئ',
  'There is one valve at each end of the carriage. The pressure only holds if both of you pull at the same moment. Count it out loud, then pull together.': 'في صمّام ع كل طرف من العربة. الضغط ما بيمسك إلا إذا سحبتوا التنين بنفس اللحظة. عدّوا بصوت عالي، وبعدين اسحبوا سوا.',
  'Pull the rear valve': 'اسحب صمّام الخلف',
  'Pull the forward valve': 'اسحب صمّام القدّام',
  'The brakes let go, and the carriage rolls free of the fog.': 'الفرامل انفكّت، والعربة طلعت من الضباب.',
  'The fog closes over the carriage for good.': 'الضباب سكّر ع العربة للأبد.',
  'The brass plates': 'الصفايح النحاس',
  'Three plates riveted above the door, and a lock beneath them.': 'تلات صفايح مسمرّة فوق الباب، وقفل تحتيهن.',
  'Three brass plates above the door, stamped: LAMP 6, COAL 3, WATER 9.': 'تلات صفايح نحاس فوق الباب، محفور عليهن: لمبة 6، فحم 3، مي 9.',
  'Chalked under the plates: "When the whistle goes the order is WATER, then LAMP, then COAL." The lock takes the numbers in that order.': 'مكتوب بالطبشور تحت الصفايح: "لما يصفّر، الترتيب هو المي، بعدين اللمبة، بعدين الفحم." القفل بياخد الأرقام ع هالترتيب.',
  'The lock drops. A guard’s key on a string, still warm.': 'القفل وقع. مفتاح حارس معلّق بخيط، ولسا دافي.',
  'The dining car menu': 'منيو عربة الأكل',
  'A menu card from the dining car, and a safe under the fold-down table.': 'كرت منيو من عربة الأكل، وخزنة تحت الطاولة اللي بتتطبق.',
  'The menu card: SOUP 2/6, PIE 1/9, CHEESE 4/1, PORT 7/3.': 'كرت المنيو: شوربة 2/6، فطيرة 1/9، جبنة 4/1، بورتو 7/3.',
  'On the back, in pencil: "The safe takes the second number of the soup, the first of the pie, the second of the cheese, the first of the port."': 'ع ظهر الكرت، بالقلم: "الخزنة بتاخد الرقم التاني من الشوربة، والأول من الفطيرة، والتاني من الجبنة، والأول من البورتو."',
  'The safe opens. A folded timetable, one line circled in red.': 'الخزنة انفتحت. جدول مواعيد مطبّق، وعليه سطر محاط بالأحمر.',
  'The corridor lamp': 'ضو الممر',
  'The lamp over the corridor door is blinking, slow and deliberate.': 'الضو فوق باب الممر عم يغمز، بطيء ومقصود.',
  'The corridor lamp blinks three groups: dot dot dash dot, then dash dash dash, then dash dash dot.': 'ضو الممر بيغمز تلات مجموعات: نقطة نقطة شرطة نقطة، بعدين تلات شرطات، بعدين شرطتين ونقطة.',
  'A morse card in the seat pocket: F is dot dot dash dot, O is dash dash dash, G is dash dash dot. The lock takes the three letters.': 'كرت مورس بجيبة الكرسي: F هي نقطة نقطة شرطة نقطة، O هي تلات شرطات، G هي شرطتين ونقطة. القفل بياخد التلات حروف.',
  'The lamp steadies. The corridor door is unlocked from this side.': 'الضو وقف يغمز. باب الممر صار مفتوح من هالجهة.',
  'Chapter III · The clockmaker’s attic': 'الفصل التالت · علّية الساعاتي',
  'Every clock in the room stopped at twelve past midnight. One of them is still ticking.': 'كل ساعة بالغرفة وقفت ع 12 دقيقة بعد نص الليل. وحدة بس لسا عم تدق.',
  'A workshop shut since the night its owner died. Gears, dust, and a door behind the clock face.': 'ورشة مسكّرة من ليلة ما مات صاحبها. ترسات، غبار، وباب ورا وج الساعة.',
  'The workshop has been shut since the night the clockmaker died, and the dust on the bench says so. Every clock in the room is stopped at twelve past midnight, except one, and that one is ticking. The only door out is behind the great clock face, and the face has no handle. Two of you, two halves of a workshop, and a man’s last work still running.': 'الورشة مسكّرة من ليلة ما مات الساعاتي، والغبار ع الطاولة بيقول هيك. كل ساعة بالغرفة واقفة ع 12 دقيقة بعد نص الليل، إلا وحدة، وهي عم تدق. الباب الوحيد للخروج ورا وج الساعة الكبيرة، والوج بلا مقبض. تنين، وتنتين نصص من نفس الورشة، وشغل رجال لسا عم يمشي.',
  'The bench side': 'جهة الطاولة',
  'The wall side': 'جهة الحيط',
  'The clock face': 'وج الساعة',
  'The door behind the clock face takes four digits, and neither of you was given all of them. Say your half out loud, then both of you enter the whole code.': 'الباب اللي ورا وج الساعة بياخد أربع أرقام، وما حدا منكن أخد كلّن. قول نصّك بصوت عالي، وبعدين التنين تكتبوا الكود كامل.',
  'The clock face swings open on the stair.': 'وج الساعة انفتح عالدرج.',
  'The ticking stops, and the workshop goes quiet for good.': 'الدقّ وقف، والورشة سكتت للأبد.',
  'The drawer of springs': 'جارور النوابض',
  'A shallow drawer of labelled springs, and a brass safe behind it.': 'جارور رفيع مليان نوابض مكتوب عليها، وخزنة نحاس وراه.',
  'A drawer of labelled springs: QUARTER 15, HALF 30, THREE-QUARTER 45, FULL 60. The safe beside it has a dial for minutes, one for hours, one for seconds.': 'جارور نوابض مكتوب عليها: ربع 15، نص 30، تلات أرباع 45، كامل 60. والخزنة حدّو فيها قرص للدقايق، وقرص للساعات، وقرص للثواني.',
  'A note pinned inside the drawer: "Minutes in a quarter. Hours in a full turn of the clock. Seconds in half a minute. In that order."': 'ورقة معلّقة جوّا الجارور: "دقايق الربع. ساعات الدورة الكاملة للساعة. ثواني نص الدقيقة. ع هالترتيب."',
  'The safe clicks. Inside: a brass key, too small for any door here.': 'الخزنة طقّت. جوّا: مفتاح نحاس، صغير كتير ع أي باب هون.',
  'The gear train': 'مجموعة الترسات',
  'Four gears on the bench, each stamped with a tooth count and a letter.': 'أربع ترسات ع الطاولة، كل واحد محفور عليه عدد سنانو وحرف.',
  'Four gears on the bench, stamped: 8 with R, 12 with I, 24 with N, 40 with G.': 'أربع ترسات ع الطاولة، محفورين: 8 معها R، 12 معها I، 24 معها N، 40 معها G.',
  'Chalk on the bench: "Smallest to largest, the letters spell the lock."': 'طبشور ع الطاولة: "من الأصغر للأكبر، الحروف بتعمل كلمة القفل."',
  'The gear train turns. Something heavy shifts behind the wall.': 'الترسات دارت. شي تقيل تحرّك ورا الحيط.',
  'The chime barrel': 'برميل الدقّ',
  'The chime barrel is pinned for a tune that never got played.': 'برميل الدقّ معمول للحن ما انعزف ولا مرة.',
  'The chime barrel is pinned in four places: 3, 7, 1, 9.': 'برميل الدقّ مزبّز بأربع أماكن: 3، 7، 1، 9.',
  'A note under the barrel: "Play the pins backwards, then the last two digits of the hour the clock stopped." The lock takes six digits.': 'ورقة تحت البرميل: "اعزف الزبّات من الآخر، وبعدين آخر رقمين من الساعة اللي وقف عليها الوقت." القفل بياخد ست أرقام.',
  'The barrel turns. The clock face is lit from behind.': 'البرميل دار. وج الساعة صار مضوي من ورا.',
  'Nothing is open yet. Read your side out to your partner.': 'ما في شي مفتوح بعد. اقرا نصّك ع شريكك.',
  'Scroll the card for the rest': 'اسحب الكرت تا تشوف الباقي',
  'Chapter I · Last Watch': 'الفصل الأول · الدورية الأخيرة',
  'Chapter II · Carriage Nine': 'الفصل التاني · Carriage Nine',
  'Chapter III · Twelve Past Midnight': 'الفصل التالت · Twelve Past Midnight',
  'Escape · The lamp room': 'هروب · غرفة الضو',
  'Play again': 'العابها مرة تانية',
  'Host': 'المضيف',
  'host': 'المضيف',
  'remove a player': 'شيل لاعب',
  'report a player': 'بلّغ عن لاعب',
  'Try again': 'جرّب مرة تانية',
  'Out of time': 'خلص الوقت',
  'You are out': 'طلعتم',
  'You got out': 'طلعتوا',
  'Time used': 'الوقت المستعمل',
  'Time': 'الوقت',
  'Wrong tries': 'غلطات',
  'Type the answer first.': 'اكتب الجواب أول شي.',
  'Not it. Try again.': 'مش هي. جرّب تاني.',
  'The Lighthouse': 'المنارة',
  'The Night Train': 'قطار الليل',
  'The Clockmaker’s Attic': 'علّية الساعاتي',
  'Last Watch': 'الدورية الأخيرة',
  'Carriage Nine': 'العربة رقم تسعة',
  'Twelve Past Midnight': '12 بعد نص الليل',
  'Chapter I · The Lighthouse': 'الفصل الأول · المنارة',
  'Chapter II · The Night Train': 'الفصل التاني · قطار الليل',
  'Chapter II · Carriage Nine': 'الفصل التاني · العربة رقم تسعة',
  'Chapter III · Twelve Past Midnight': 'الفصل التالت · 12 بعد نص الليل',
  'Chapter III · The Clockmaker’s Attic': 'الفصل التالت · علّية الساعاتي',
  'Keeper’s side': 'جهة الحارس',
  'Visitor’s side': 'جهة الزائر',
  'The rear end': 'الطرف الخلفي',
  'The forward end': 'الطرف القدّام',
  'The bench side': 'جهة الطاولة',
  'The wall side': 'جهة الحيط',
  'Waiting for the first card…': 'ناطرين أول كرت…',
  'That is the whole deck.': 'خلصت الكروت كلها.',
  'Waiting for the next clue.': 'ناطرين الكلمة الجاية.',
  'Watching your partner guess. No board on this side.': 'عم تنتظر شريكك يخمّن. ما في لوحة ع هالجهة.',
  'Waiting for a second player.': 'ناطرين لاعب تاني.',
  'X O · one square each turn': 'إكس أو · مربع كل دور',
  'You both pick a square at the same time. The same square burns and nobody gets it. Three in a row wins.': 'إكس بيبلّش. خود مربع، وبعدها دورو. تلاتة عالخط بيفوزوا.',
  'New game': 'لعبة جديدة',
  'Nobody won. The board ran out.': 'ما حد فاز. اللوح خلص.',
  'You won.': 'ربحت.',
  'Your partner won.': 'رفيقك فاز.',
  'Burned out. Nobody won that round.': 'انحرقت. ما حد فاز هالجولة.',
  'You took the round.': 'خدت الجولة.',
  'Your partner took the round.': 'رفيقك خد الجولة.',
  'Play again': 'العابها مرة تانية',
  'Waiting for a second player (': 'ناطرين لاعب تاني (',
  'Round over.': 'خلصت الجولة.',
  'Pick a letter.': 'اختار حرف.',
  'Tap a column to drop your disc.': 'كبوس ع عمود تا تنزّل القرص.',
  'Roll the dice. Ladders take you up, snakes take you down.': 'ارمي الزهر. السلالم بتطلّعك، والحيّات بتنزّلك.',
  'Nobody got four': 'ما حدا عمل أربعة',
  'Full board, nobody got four. A draw.': 'اللوحة امتلت، وما حدا عمل أربعة. تعادل.',
  'Draw a card': 'اسحب كرت',
  'Truth or dare': 'صدق ولا تحدي',
  'Never have I ever': 'ما عملتها بحياتي',
  'Truth or Dare': 'صدق ولا تحدي',
  'TRUTH': 'صدق',
  'DARE': 'تحدي',
  'TRUTH OR DARE': 'صدق ولا تحدي',
  'Next turn': 'الدور الجاي',
  'Skip turn': 'تخطّى الدور',
  'Your answer?': 'شو جوابك؟',
  'Waiting for the pick…': 'ناطرين الاختيار…',
  'Waiting for players…': 'ناطرين الشباب…',
  'Your turn: say one word.': 'دورك: قول كلمة وحدة.',
  'WHO IS THE IMPOSTER?': 'مين الجاسوس؟',
  'Tap a name. You cannot vote for yourself.': 'دوس ع اسم. ما فيك تصوّت لحالك.',
  'CLUES SO FAR': 'الكلمات لهلق',
  'The reveal.': 'النتيجة.',
  'Next round': 'جولة تانية',
  'Categories': 'الفئات',
  'Blocks · 2 players': 'بلوكات · لاعبين',
  'Stop!': 'ستوب!',
  'Draw a letter': 'اسحب حرف',
  'The crew caught the imposter': 'الشباب لقطوا الجاسوس',
  'The imposter got away': 'الجاسوس هرب',
  'WHO VOTED FOR WHOM': 'مين صوّت لمين',
  'YOU ARE THE IMPOSTER': 'إنت الجاسوس',
  'You are the imposter': 'إنت الجاسوس',
  'No word': 'بلا كلمة',
  'the word, e.g. kibbeh': 'الكلمة، مثلا كبّة',
  'hint for the crew, e.g. Sunday lunch': 'تلميح للفريق، مثلا غدا الأحد',

  'Your secret word': 'كلمتك السرّية',
  'Everyone else has the same secret word. Listen to their clues, bluff one of your own, and do not get voted out.': 'كلن عندن نفس الكلمة السرّية. اسمع تلميحاتهن، لفّق تلميح من عندك، وما تخلي حد يصوّت عليك.',
  'The other player has the secret word. Listen to the clue, bluff one of your own, and do not get called out.': 'اللاعب التاني عندو الكلمة السرّية. اسمع التلميح، لفّق تلميح من عندك، وما تخلي حد يكشفك.',
  'One of you has no word at all. Give a clue that fits, and watch who is guessing.': 'حدا منكن ما عندو كلمة. عطي تلميح بيمشي، وراقب مين عم يخمّن.',
  'The other player has no word. Give a clue that fits, and watch what he says.': 'اللاعب التاني ما عندو كلمة. عطي تلميح بيمشي، وراقب شو بيقول.',
  'One word that fits the secret word, but not so obvious that the imposter can copy it.': 'كلمة وحدة بتشبه الكلمة السرّية، بس مو واضحة كتير تا الجاسوس ياخدها.',

  'Kitchen': 'المطبخ',
  'Places': 'أماكن',
  'Animals': 'حيوانات',
  'Jobs': 'شغل',
  'Objects': 'أشيا',
  'Travel': 'سفر',
  'Party': 'سهرة',
  'Weather': 'طقس',
  'Screen': 'شاشة',
  'Body': 'الجسم',
  'Your own words': 'كلماتك',

  'YOUR SECRET WORD': 'كلمتك السرية',
  'YOUR OWN WORD': 'كلمتك إنت',
  'Add to this room': 'زيدها ع هالغرفة',
  'Say it': 'قولها',
  'Set a word for your partner': 'حط كلمة لشريكك',
  'Type the word they have to guess. They never see it, only the blanks and the misses.': 'اكتب الكلمة اللي لازم يخمّنها. ما بيشوفها، بس الفراغات والغلطات.',
  'Waiting for your partner to set your word.': 'ناطرين شريكك يحط كلمتك.',
  'You set this one': 'هيدي إنت حطّيتها',
  'Your word': 'كلمتك',
  'One of you sets the word, the other guesses it. Six misses and the guesser is out.': 'واحد منكن بيحط الكلمة والتاني بيخمّنها. ست غلطات واللي عم يخمّن بيطلع.',
  'Hangman · set the word': 'المشنقة · حط الكلمة',
  'Hangman · race your partner': 'المشنقة · سابق شريكك',
  'You set this one': 'إنت حطيت هالكلمة',
  'Round over.': 'خلصت الجولة.',
  'Waiting for your partner to set your word.': 'ناطر شريكك يحطلك كلمة.',
  'Type the word they have to guess. They never see it, only the blanks and the misses.': 'اكتب الكلمة اللي لازم يخمّنها. ما بيشوفها، بس الفراغات والغلطات.',
  'Watching your partner guess. No board on this side.': 'عم تشوف شريكك يخمّن. ما في لوحة على هالجانب.',
  'You got it': 'جبتها',
  'Six misses. Out.': 'ست غلطات. طلعت.',
  'Type the word first.': 'اكتب الكلمة أول شي.',
  'Three letters at least.': 'تلات حروف عالأقل.',
  'Could not set it.': 'ما قدرنا نحطها.',
  'Waiting for a second player.': 'ناطر لاعب تاني.',
  'at least three letters': 'تلات حروف عالأقل.',
  'twenty letters at most': 'عشرين حرف كحد أقصى.',
  'waiting for a second player': 'ناطر لاعب تاني.',
  'your own word is off in public rooms': 'كلمتك إنت مطفية بالغرف العامة.',
  'your partner is already setting this one': 'رفيقك عم يحط الكلمة هلق.',
  'you set the last one, your partner sets this one': 'إنت حطيت الكلمة المرة اللي فاتت. هالمرة رفيقك بيحطها.',
  'not in set-the-word mode': 'الغرفة مو على وضع حط الكلمة.',
  'Hangman · set the word': 'المشنقة · حط الكلمة',
  'Hangman · race your partner': 'المشنقة · سابق شريكك',
  'Partner: ': 'شريكك: ',
  'Pick a square. Your partner is picking one too. Same square burns.': 'اختار مربع. شريكك عم يختار كمان. نفس المربع بيحترق.',
  'Same square. It burned.': 'نفس المربع. احترق.',
  'Picked. Waiting for your partner…': 'اخترت. ناطرين شريكك…',
  'Burned: ': 'محروق: ',
  'Round ': 'الجولة ',
  'Your turn. Tap a card you can play, or draw.': 'دوس ع كرت بتقدر تلعبو، أو اسحب كرت.',
  'Truth': 'صدق',
  'Dare': 'تحدي',
  'Dare ': 'تحدي ',
  'IMPOSTER ·': 'الجاسوس ·',
  'IMPOSTER': 'الجاسوس',
  'Begin · start the clock': 'يلا نبلّش · شغّل الوقت',
  'Waiting for your partner…': 'ناطرين شريكك يدوس يلا نبلّش…',
  'Read the intro out loud. The 15 minutes start when you both tap Begin.': 'اقرا المقدّمة بصوت عالي. الـ15 دقيقة بتبلّش لما انتو التنين تدوسوا يلا نبلّش.',
  'You are ready. The clock starts when your partner taps Begin.': 'انت جاهز. الوقت بيمشي لما شريكك يدوس يلا نبلّش.',
  'Your partner is ready. Tap Begin and the clock starts.': 'شريكك جاهز. دوس يلا نبلّش وبيمشي الوقت.',
  'Never Have I Ever': 'أنا ولا مرة',
  'Truth or Dare': 'صدق ولا تحدي',
  'Hangman': 'المشنقة',
  'Imposter': 'الجاسوس',
  'Last Card': 'آخر كرت',
  'Ludo': 'لودو',
  'Snakes & Ladders': 'الحيّة والسلّم',
  '4 in a Row': 'أربعة ع خط',
  'Escape Room': 'غرفة الهروب',
  'Blast': 'بلاست',
  'Beyti': 'بيتي',
  'XO': 'إكس أو',
  'X O': 'إكس أو',
  'Escape Room · two players': 'غرفة الهروب · ‪2‬ لاعبين',
  'Hangman · two players': 'المشنقة · ‪2‬ لاعبين',
  'XO · two players': 'إكس أو · ‪2‬ لاعبين',
  'X O · two players': 'إكس أو · ‪2‬ لاعبين',
  'PARTNER:': 'شريكك:',
  'Partner:': 'شريكك:',
  'Imposter ·': 'الجاسوس ·',
  'Imposter · one of you has no word': 'الجاسوس · واحد منكن بلا كلمة',
  'Cedar': 'أرز',
  'Wave': 'موجة',
  'Mountain': 'جبل',
  'Sun': 'شمس',
  'Tannoura': 'تنّورة',
  'Aaks': 'كوّع',
  'U-turn': 'كوّع',
  'Jomrok': 'جمرك',
  'Wasla': 'وصلة',
  'Join with code': 'انضم برمز',
  'Share invite': 'شارك الدعوة',
  'Room code': 'رمز الغرفة',
  'Last card!': 'آخر كرت!',
  'Called': 'ناديت',
  'Draw a card': 'اسحب كرت',
  'Your turn. Tap a card you can play, or draw.': 'دوس ع كرت بتقدر تلعبو، أو اسحب كرت.',
  'Two cards left: press "Last card!" before you play the next one.': 'باقي كرتين: دوس "آخر كرت!" قبل ما تلعب اللي بعدو.',
  'Only your cards are on your phone. Nobody else sees this row.': 'بس كروتك على تلفونك. ما حدا بيشوف هالصف.',
  'Tonight': 'الليلة',
  'It is a tie': 'تعادل',
  'It is a tie.': 'تعادل.',
  'Nobody answered': 'ما حدا جاوب',
  'You win': 'ربحت',
  'Nobody got four': 'ما حدا عمل أربعة',
  'The board filled up.': 'اللوحة امتلت.',
  'Four in a row.': 'أربعة عالخط.',
  'Pinch or tap to zoom the board': 'كبّر اللوحة بإصبعين أو بالزر',
  'Wallets': 'الجياب',
  'Zoom in': 'كبّر',
  'Zoom out': 'صغّر',
  'Teta slipped you an envelope.': 'تيتا عطتك ظرف.',
  'The generator bill arrived.': 'وصلت فاتورة المولّد.',
  'Your cousin is getting married. You pay 20 to each player.': 'ابن عمك بيتزوج. بتدفع 20 لكل لاعب.',
  'It is your name day. Each player pays you 20.': 'عيد اسمك. كل لاعب بيدفعلك 20.',
  'The road is closed. Go back two squares and settle there.': 'الطريق مسكّر. ارجع مربعين ووقّف هناك.',
  'You caught a service. Move up three squares and settle there.': 'لقطت سرفيس. تقدم تلات مربعات ووقّف هناك.',
  'Winter burst the pipes. You pay 15 per square you own, 90 at most.': 'الشتا فرّطت المواسير. بتدفع 15 عن كل مربع بتملكو، 90 كتير.',
  'A good olive harvest. You collect 20 per square you own.': 'موسم زيتون حلو. بتقبض 20 عن كل مربع بتملكو.',
  'A cousin at the station. Walk out of Roumieh free.': 'قريب بالمحطة. اطلع من روميه ببلاش.',
  'A friend at the baladiye. One fee is cancelled.': 'صاحب بالبلدية. بتنلغى رسوم وحدة.',
  'We are practically family. Pay half of one rent.': 'نحنا أهل. بتدفع نص إيجار واحد.',
  'One phone call. Roll again after this move.': 'تلفون واحد. ارمي مرة تانية بعد هالحركة.',
  'The neighbour wants to sell. Buy the square you land on at a quarter off.': 'الجار بدو يبيع. اشتري المربع اللي بتوقف عليه بربع أرخص.',
  'Collect with a smile. Your next rent received is half again.': 'اقبض وانت مبتسم. أول إيجار بتقبضو بينزل نص تاني زيادة.',
  'A word at the jomrok. One tax is cancelled.': 'واسطة بالجمرك. بتنلغى ضريبة وحدة.',
  'Traffic on the highway. Go back two squares and settle there.': 'زحمة عالأوتوستراد. ارجع مربعين ووقّف هناك.',
  'The bank is short of dollars and charges you 30.': 'المصرف ما عندو دولارات وعم ياخد منك 30.',
  'Électricité de Zahlé sends a bill. Pay 25.': 'فاتورة كهرباء زحلة. ادفع 25.',
  'The hospital bill, 40': 'فاتورة المستشفى، 40',
  'The municipality, 40': 'البلدية، 40',
  'Buy a generator for 60': 'اشتري مولّدة بـ60'
});
// lines the game assembles at render time: [pattern, arabic with $1..$9]
var LANG_PATS = [
  [/^1 room$/, 'غرفة وحدة'],
  [/^(\d+) rooms$/, '$1 غرف'],
  [/^LV (\d+) \u00b7 (\d+)%$/, 'مستوى $1 · \u2066$2%\u2067'],
  // a licensed photo is credited in Arabic, with the author and the licence left
  // exactly as the licence writes them
  [/^(.*?) photograph by (.+)\. Everything else drawn here\.$/, 'صورة $1: $2. والباقي مرسوم هون.'],
  [/^(.*?) photograph by (.+)\. Cropped and graded, shared under the same licence as the source\.$/, 'صورة $1: $2. مقصوصة ومتدرّجة، ومنشورة تحت نفس الترخيص.'],
  [/^Photograph by (.+)$/, 'صورة: $1'],
  [/^Waiting for (.+) to call it\.$/, 'ناطرين $1 يقرّر.'],
  [/^(.+) deck$/i, 'كروت $1'],
  [/^Room (.+) · (\d+) decks? · Points mode$/, 'غرفة $1 · \u202a$2\u202c كروت · نقاط'],
  [/^Most confessions across (\d+) decks?$/, 'أكتر اعترافات عبر \u202a$1\u202c كروت'],
  [/^Room (.+) · this deck only$/, 'غرفة $1 · هالكروت بس'],
  [/^Room (.+) · Points mode$/, 'غرفة $1 · نقاط'],
  [/^(.+) is done$/, 'خلص $1'],
  [/^Tie on this deck\.$/, 'تعادل بهالكروت.'],
  [/^Haggle \u00b7 (\d+)$/, 'فاصل · $1'],
  [/^(.+) owes (\d+) at (.+)$/, '$1 عليه $2 بـ $3'],
  [/^Waiting for a third player \((\d)\/3\)$/, 'ناطرين لاعب تالت ($1/3)'],
  [/^Your turn \u00b7 (.+)$/, 'دورك \u00b7 $1'],
  [/^(\d+)\/4 home$/, '$1/4 بالبيت'],
  [/^(\d+) tries$/, '$1 محاولات'],
  [/^Partner has (\d+) of (\d+) letters$/, 'شريكك لقى \u2066$1\u2069 من \u2066$2\u2069 من حروف كلمته'],
  [/^Your word is (.+)$/, 'كلمتك هي $1'],
  [/^Your word was (.+)$/, 'كلمتك كانت $1'],
  [/^(\d+) \/ (\d+) locks$/, '\u2066$1 / $2\u2069 أقفال'],
  // turns and headings, any game
  [/^(.+)'s turn$/, 'دور $1'],
  [/^Waiting for (.+)\.$/, 'ناطرين $1.'],
  [/^Waiting for (.+)$/, 'ناطرين $1'],
  [/^(.+) \(you\)$/, '$1 (إنت)'],
  [/^ROUND (\d+)$/, 'الجولة $1'],
  [/^Round (\d+)$/, 'الجولة $1'],
  [/^Round (\d+) of (\d+)$/, 'الجولة $1 من $2'],
  [/^(.+) wins$/, '$1 فاز'],
  [/^(.+) wins\.$/, '$1 فاز.'],
  // beyti: the board header and the turn line
  [/^(.+) takes the board\.$/, '$1 خد اللوح.'],
  [/^(.+)'s room$/, 'غرفة $1'],
  [/^Roll a six to get out, or pay (\d+)\.$/, 'ارمي 6 تا تطلع، أو ادفع $1.'],
  [/^Buy (.+) for (\d+)\?$/, 'تشتري $1 بـ$2؟'],
  [/^(.+) · (\d+) on the table$/, '$1 · $2 عالطاولة'],
  [/^yours · (\d+) rent$/, 'إلك · $1 إيجار'],
  [/^(.+) · (\d+) rent$/, '$1 · $2 إيجار'],
  [/^yours$/, 'إلك'],
  [/^In Roumieh · (\d+) turns? left$/, 'بروميه · باقي $1 دور'],
  [/^(\d+) turns? left · a six gets you out, or pay (\d+)$/, 'باقي $1 دور · 6 بتطلعك، أو ادفع $2'],
  [/^Wait (\d+) more turns? and you walk out automatically\.$/, 'استنى $1 أدوار بتطلع لحالك.'],
  [/^Wait (\d+) more turn and you walk out automatically\.$/, 'استنى $1 دور بتطلع لحالك.'],
  [/^(\d+) win$/, '$1 فوز'],
  [/^Waiting for (.+) to pick\.$/, 'ناطرين $1 يختار.'],
  [/^Waiting for (\d+) more…$/, 'ناطرين $1 كمان…'],
  [/^You (\d+) – (\d+) them$/, 'إنت $1 – $2 إلهم'],
  [/^If others land here, they pay you (\d+)\.$/, 'إذا غيرك وقف هون، بيدفعولك $1.'],
  [/^(\d+) cards$/, '$1 كروت'],
  [/^(\d+) card$/, '$1 كرت'],
  [/^(\d+) tokens home$/, '$1 أحجار بالبيت'],
  [/^(\d+) token home$/, '$1 حجر بالبيت'],
  [/^square (\d+)$/, 'مربع $1'],
  [/^(\d+) truths? · (\d+) dares?$/, '$1 صدق · $2 تحدي'],
  [/^In the dark · (\d+) turns? left$/, 'بالعتمة · باقي $1 دور'],
  [/^(\d+) turns? in the dark · a six brings it back, or pay (\d+)$/, 'باقي $1 دور بالعتمة · 6 بترجّع الكهربا، أو ادفع $2'],
  [/^(.+) paid (\d+) at (.+)\.$/, '$1 دفع $2 عند $3.'],
  [/^(.+) bought (.+) for (\d+)\.$/, '$1 اشترى $2 بـ$3.'],
  [/^(.+) landed on their own (.+)\. Nothing to pay\.$/, '$1 عندو $2.'],
  [/^(.+) landed on (.+)\. Nobody owns it yet\. (\d+) to buy\.$/, '$1 وقف على $2. فاضي، $3.'],
  [/^(.+) landed on (.+) but cannot afford it\.$/, '$1 وقف على $2 بس ما معو.'],
  [/^(.+) bought a generator for (.+) \((\d+)\)\./, '$1 اشترى مولّدة لـ$2 بـ$3.'],
  [/^(.+) hit a power cut and is sitting in the dark for (\d+) turns\.$/, '$1 صادفتو قطعة كهربا وقعد بالعتمة $2 أدوار.'],
  [/^(.+) rolled a six and the power came back\.$/, '$1 رمى 6 ورجعت الكهربا.'],
  [/^(.+) sat out the cut and the power is back\.$/, '$1 قعد بالعتمة ورجعت الكهربا.'],
  [/^(.+) is still in the dark, (\d+) turns? left\.$/, '$1 لسا بالعتمة، باقي $2 دور.'],
  [/^(.+) paid (\d+) at (.+)$/, '$1 دفع $2 عند $3'],
  [/^(\d+)-(\d+) players$/, '\u202a$1-$2\u202c لاعبين'],
  [/^(\d+) players$/, '\u202a$1\u202c لاعبين'],
  [/^(\d+) player$/, '\u202a$1\u202c لاعبين'],

  [/^(\d+) cards left in the pile$/, 'باقي \u202a$1\u202c كرت بالباكيت'],
  [/^(.+) went out\.$/, '$1 خلّص كروتو.'],
  [/^(\d+) cards?$/, '\u202a$1\u202c كرت'],
  [/^Suit: (.+)$/, 'اللون: \u202a$1\u202c'],
  [/^(\d+) digits?$/, '\u202a$1\u202c أرقام'],
  [/^(\d+) letters?$/, '\u202a$1\u202c حروف'],
  [/^Escape · (.+)$/, 'هروب · $1'],
  [/^They still have (\d+) of (\d+) letters to find\.$/, 'لسا عندن \u202a$1\u202c من \u202a$2\u202c حروف تا يلاقوها.'],
  [/^Missed: (.+)$/, 'غلط: $1'],
  [/^Burned: (\d+)$/, 'محروق: \u202a$1\u202c'],
  [/^(.+) called last card\.$/, '$1 نادى آخر كرت.'],
  [/^(.+) was the imposter, and the crew caught them\.$/, '$1 كان الجاسوس، والشباب لقطوه.'],
  [/^(.+) was the imposter, and the vote was split\.$/, '$1 كان الجاسوس، والتصويت انقسم.'],
  [/^The word was (.+)\.$/, 'الكلمة كانت $1.'],
  [/^IMPOSTER · (.+)$/, 'الجاسوس · $1'],
  [/^PARTNER: (\d+) LIVES$/i, 'شريكك: \u202a$1\u202c محاولات'],
  [/^PARTNER: (\d+) LIFE$/i, 'شريكك: \u202a$1\u202c محاولة'],
  [/^You said (\d+)\. (\d+) of (\d+) guessed\.$/, 'قلت \u202a$1\u202c. \u202a$2\u202c من \u202a$3\u202c خمّنوا.'],
  [/^(.+) is rolling\.$/, '$1 عم يرمي.'],
  [/^Waiting for (.+) to pick…$/, 'ناطرين $1 يختار…'],
  [/^(\d+) \u2013 (\d+) rounds$/, '\u202a$1\u202c \u2013 \u202a$2\u202c جولات'],
  [/^playing · your move$/, 'عم نلعب'],
  [/^playing · waiting$/, 'عم نلعب · ناطرين'],
  [/^playing · their move$/, 'عم نلعب · دورو'],
  [/^won · their move$/, 'ربحت · دورو'],
  [/^lost · their move$/, 'خسرت · دورو'],
  [/^won · your move$/, 'ربحت · دورك'],
  [/^won · waiting$/, 'ربحت · ناطرين'],
  [/^lost · your move$/, 'خسرت · دورك'],
  [/^lost · waiting$/, 'خسرت · ناطرين'],
  [/^Truth or Dare · playing$/, 'صدق أو تحدي · عم نلعب'],
  [/^Truth or Dare · waiting$/, 'صدق أو تحدي · ناطرين'],
  [/^Truth or Dare · 18\+ · playing$/, 'صدق أو تحدي · 18+ · عم نلعب'],
  [/^Truth or Dare · 18\+ · waiting$/, 'صدق أو تحدي · 18+ · ناطرين'],
  [/^(.+) · playing$/, '$1 · عم نلعب'],
  [/^(.+) · waiting$/, '$1 · ناطرين'],
  [/^(\d+) lives$/, 'باقي \u202a$1\u202c محاولات'],
  [/^(\d+) life$/, 'باقي \u202a$1\u202c محاولة'],
  [/^(\d+) lives left for them$/, 'باقيلن \u202a$1\u202c محاولات'],
  [/^(\d+) life left for them$/, 'باقيلن \u202a$1\u202c محاولة'],
  [/^(\d+) wins$/, '$1 فوز'],
  [/^Hangman · (.+) set your word$/, 'المشنقة · $1 حطّ كلمتك'],
  [/^Your word · hint: (.+)$/, 'كلمتك · تلميح: $1'],
  [/^Word set by (.+) · hint: (.+)$/, '$1 حطّ الكلمة · تلميح: $2'],
  [/^Hint: (.+)$/, 'تلميح: $1'],
  [/^Hint: (.+) · One of you has no word at all\. Give a clue that fits, and watch who is guessing\.$/, 'تلميح: $1 · حدا منكن ما عندو كلمة. عطي تلميح بيمشي، وراقب مين عم يخمّن.'],
  [/^Hint: (.+) · The other player has no word\. Give a clue that fits, and watch what he says\.$/, 'تلميح: $1 · اللاعب التاني ما عندو كلمة. عطي تلميح بيمشي، وراقب شو بيقول.'],
  [/^Word set by (.+)$/, '$1 حطّ الكلمة'],
  [/^They still have (\d+) of (\d+) letters to find\.$/, 'باقيلن \u202a$1\u202c من \u202a$2\u202c حروف'],
  [/^(\d+) lives left for them$/, 'باقيلن \u202a$1\u202c محاولات'],
  [/^1 life left for them$/, 'باقي إلها محاولة وحدة'],
  [/^The word was (.+)$/, 'الكلمة كانت $1'],
  [/^Your word was (.+)$/, 'كلمتك كانت $1'],
  [/^Pay (\d+)$/, 'ادفع $1'],
  [/^(\d+) turns? left$/, 'باقي $1 دور'],
  [/^(\d+) more turns?$/, 'باقي $1 أدوار'],
  // beyti: the end screen
  [/^(.+) owns Beirut$/, '$1 بيملك بيروت'],
  [/^Biggest house after (\d+) rounds: cash plus what you own\.$/, 'أكبر بيت بعد $1 جولة: الكاش مع اللي بتملكو.'],
  [/^(\d+) · (\d+) deeds$/, '$1 · $2 عقار'],
  [/^(\d+) deed$/, '$1 عقار'],
  // beyti: the buy sheet and the tile card
  [/^Buy for (\d+)$/, 'اشتري بـ$1'],
  [/^Landing here costs (\d+) and counts toward your score\.$/, 'الوقوف هون بيكلفك $1 وبيتحسب ع مجموعك.'],
  [/^Counts (\d+) toward your score\.$/, 'بيتحسب $1 ع مجموعك.'],
  [/^Land here and you pay (\d+)\.$/, 'إذا وقفت هون بتدفع $1.'],
  [/^(.+) · yours$/, '$1 · إلك'],
  [/^Sobhiye · (.+)$/, 'صبحيّة · $1'],
  [/^Hazz · (.+)$/, 'حظ · $1'],
  [/^Wasta · (.+)$/, 'واسطة · $1'],
  [/^\+(\d+)$/, '+$1'],
  [/^(\d+) disc$/, '$1 قرص'],
  [/^(\d+) discs$/, '$1 أقراص'],
  [/^(.+) · out$/, '$1 · خارج'],
  [/^(.+) · Roumieh (\d+)$/, '$1 · روميه $2'],
  // beyti: the log line under the board, built on the server
  [/^(.+) landed on (.+) and paid (\d+)\.$/, '$1 وقف ع $2 ودفع $3.'],
  [/^(.+) landed on (.+)\. Nobody owns it yet\. (\d+) to buy\.$/, '$1 وقف ع $2. فاضية، $3.'],
  [/^(.+) landed on (.+) but cannot afford it\.$/, '$1 وقف ع $2 بس ما معو.'],
  [/^(.+) landed on Chorta and is held in Roumieh for (\d+) turns\.$/, '$1 وقف ع الشورتا وانحبس بروميه $2 أدوار.'],
  [/^(.+) landed on (.+)\. (.*)$/, '$1 وقف ع $2. $3'],
  [/^(.+) landed on their own (.+)\. Nothing to pay\.$/, '$1 ببيتو بـ$2.'],
  [/^(.+) paid (\d+) rent to (.+) at (.+) \(whole group, double\)\.$/, '$1 دفع $2 إيجار لـ$3 بـ$4 (المجموعة كاملة، دبل).'],
  [/^(.+) paid (\d+) rent to (.+) at (.+)\.$/, '$1 دفع $2 إيجار لـ$3 بـ$4.'],
  [/^(.+) moved to (.+)\.$/, '$1 انتقل لـ$2.'],
  [/^(.+) drew Sobhiye: (.+)$/, '$1 سحب صبحيّة: $2'],
  [/^(.+) drew Wasta: (.+)$/, '$1 سحب واسطة: $2'],
  [/^(.+) lets a favour go: (.+)$/, '$1 خلّى واسطة تمشي: $2'],
  [/^(.+) passed Start and collected (\d+)\.$/, '$1 مرق ع البداية وخد $2.'],
  [/^(.+) rolled a six and walked out of Roumieh\.$/, '$1 رمى 6 وطلع من روميه.'],
  [/^(.+) is still in Roumieh, (\d+) turns? left\.$/, '$1 لسا بروميه، باقي $2 دور.'],
  [/^(.+) served the three turns and is out of Roumieh\.$/, '$1 خلّص التلات أدوار وطلع من روميه.'],
  [/^(.+) is the last one standing\.$/, '$1 ضل وحدو.'],
  [/^Last round\. The fullest house takes it\.$/, 'آخر جولة. أكتر بيت بيملك بيفوز.'],
  [/^(.+) is out of cash\.$/, '$1 خلصت مصاريو.'],
  [/^(.+) called in a favour and the (.+) fee is cancelled\.$/, '$1 استعمل واسطة وانلغت رسوم الـ$2.'],
  [/^(.+) called in family: half the rent\.$/, '$1 حكى قرابة: نص الإيجار.'],
  [/^(.+) collects with a smile: half again\.$/, '$1 قبض وبيبتسم: نص تاني زيادة.'],
  [/^(.+) has a neighbour who wants to sell: (.+) drops to (\d+)\.$/, '$1 عندو جار بدو يبيع: $2 نزل لـ$3.'],
  [/^(.+) used one phone call and rolls again\.$/, '$1 استعمل تلفون وبرمي مرة تانية.'],
  [/^(.+) is owned by (.+), who is in Roumieh, so no rent\.$/, '$2 مالك $1، وهو بروميه، فما في إيجار.']
];
// ---- room chrome: the ... menu, the public-room age gate, the home bar ---
function deviceId() {
  try {
    var d = localStorage.getItem('fingers-device');
    if (!d) { d = 'dev-' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('fingers-device', d); }
    return d;
  } catch (e) { return ''; }
}
function storedDob() { try { return localStorage.getItem('fingers-dob') || ''; } catch (e) { return ''; } }
function ageOk() { try { return localStorage.getItem('fingers-age-ok') === '1'; } catch (e) { return false; } }
var AGE_WAIT = null;
var CALL_AGE = false;
var AGE_EDIT = false;
var AGE_REQUIRED = false;
function needAge(then) {
  AGE_EDIT = true; AGE_REQUIRED = true; CALL_AGE = false;
  ageGate(then || null);
}
function paintAge() {
  var el = document.getElementById('ageState');
  if (!el) return;
  var dob = storedDob();
  if (ageOk()) el.textContent = ccT('18 or over, saved on this phone', '\u0661\u0668 \u0623\u0648 \u0623\u0643\u062a\u0631\u060c \u0645\u062d\u0641\u0648\u0638\u0629 \u0639\u0644\u0649 \u0647\u0627\u0644\u062a\u064a\u0644\u0641\u0648\u0646');
  else if (dob) el.textContent = ccT('Under 18, saved on this phone', '\u062a\u062d\u062a \u0661\u0668\u060c \u0645\u062d\u0641\u0648\u0638\u0629 \u0639\u0644\u0649 \u0647\u0627\u0644\u062a\u064a\u0644\u0641\u0648\u0646');
  else el.textContent = ccT('Not set · needed to play', '\u0645\u0627 \u0645\u062d\u062f\u062f \u00b7 \u0644\u0627\u0632\u0645 \u062a\u0627 \u062a\u0644\u0639\u0628');
}
function ageGate(after) {
  AGE_WAIT = after || null;
  var g = document.getElementById('ageGate');
  if (!g) return;
  // opened by the call button rather than by walking into a public room
  var forCall = CALL_AGE && !(S.state && S.state.public);
  var eb = document.getElementById('ageEyebrow'), bd = document.getElementById('ageBody'), ft = document.getElementById('ageFoot'), no = document.getElementById('ageNo');
  if (eb) eb.textContent = AGE_EDIT ? ccT('Your age', '\u0639\u0645\u0631\u0643') : (forCall ? 'Video call · 18+' : 'Public room · 18+');
  var tt = document.getElementById('ageTitle');
  if (tt) tt.textContent = AGE_REQUIRED
    ? ccT('Your age is needed to play', '\u0639\u0645\u0631\u0643 \u0644\u0627\u0632\u0645 \u062a\u0627 \u062a\u0644\u0639\u0628')
    : (AGE_EDIT ? ccT('Change the age saved here', '\u063a\u064a\u0651\u0631 \u0627\u0644\u0639\u0645\u0631 \u0627\u0644\u0645\u062d\u0641\u0648\u0638 \u0647\u0648\u0646') : (forCall ? 'Calls are for adults' : 'This room is open to strangers'));
  if (bd) bd.textContent = AGE_REQUIRED
    ? ccT('Qasr El Laab asks for your date of birth once, and keeps it on this phone. Enter it to carry on.', '\u0627\u0644\u0641\u0646\u063a\u0631\u0648\u0646 \u0628\u064a\u0633\u0623\u0644 \u0639\u0646 \u062a\u0627\u0631\u064a\u062e \u0645\u064a\u0644\u0627\u062f\u0643 \u0645\u0631\u0629 \u0648\u062d\u062f\u0629\u060c \u0648\u0628\u064a\u062d\u0641\u0638\u0648 \u0639\u0644\u0649 \u0647\u0627\u0644\u062a\u064a\u0644\u0641\u0648\u0646. \u062d\u0637\u0648 \u062a\u0627 \u062a\u0643\u0645\u0644.')
    : (AGE_EDIT
    ? ccT('This phone remembers the age you put, and the 18+ decks and public rooms check it. Put your date of birth to change it.', '\u0647\u0627\u0644\u062a\u064a\u0644\u0641\u0648\u0646 \u0628\u064a\u062d\u0641\u0638 \u0627\u0644\u0639\u0645\u0631 \u0644\u0644\u064a \u062d\u0637\u064a\u062a\u0648\u060c \u0648\u0627\u0644\u0643\u0627\u0631\u062a\u0627\u062a \u0661\u0668+ \u0648\u0627\u0644\u063a\u0631\u0641 \u0627\u0644\u0639\u0627\u0645\u0629 \u0628\u064a\u0634\u064a\u0643\u0648\u0627 \u0639\u0644\u064a\u0647. \u062d\u0637 \u062a\u0627\u0631\u064a\u062e \u0627\u0644\u0645\u064a\u0644\u0627\u062f \u062a\u0627 \u062a\u063a\u064a\u0631\u0648.')
    : (forCall
      ? 'The camera can be on in a call. You have to be 18 or over to use it. Put your date of birth to confirm.'
      : 'Anyone with the link can walk in, and the camera can be on. You have to be 18 or over to be here. Put your date of birth to confirm.'));
  if (ft) ft.textContent = AGE_EDIT ? ccT('Saved on this phone only.', '\u0645\u062d\u0641\u0648\u0638\u0629 \u0639\u0644\u0649 \u0647\u0627\u0644\u062a\u064a\u0644\u0641\u0648\u0646 \u0628\u0633.') : (forCall ? 'Under 18: you can still play, without the call.' : 'Under 18: leave this room. Public rooms are for adults.');
  if (no) no.textContent = AGE_EDIT ? ccT('Cancel', '\u0625\u0644\u063a\u0627\u0621') : (forCall ? 'Not now' : 'I am under 18');
  var go = document.getElementById('ageGo');
  if (go) go.textContent = AGE_EDIT ? ccT('Save', '\u062d\u0641\u0638') : ccT('Save', '\u062d\u0641\u0638');
  g.classList.remove('hidden');
  var err = document.getElementById('ageErr');
  if (err) err.textContent = '';
  var inp = document.getElementById('ageDob');
  if (inp) {
    inp.value = '';
    var sv = storedDob();
    if (sv && /^\d{4}-\d{2}-\d{2}$/.test(sv)) inp.value = sv.slice(8, 10) + '/' + sv.slice(5, 7) + '/' + sv.slice(0, 4);
  }
}
function ageClose() {
  var g = document.getElementById('ageGate');
  if (g) g.classList.add('hidden');
  AGE_EDIT = false;
  AGE_REQUIRED = false;
  var after = AGE_WAIT;
  AGE_WAIT = null;
  return after;
}
function ageMask(el) {
  var digits = String(el.value || '').replace(/[^0-9]/g, '').slice(0, 8);
  var out = digits.slice(0, 2);
  if (digits.length > 2) out += '/' + digits.slice(2, 4);
  if (digits.length > 4) out += '/' + digits.slice(4, 8);
  el.value = out;
}
function ageSubmit() {
  var v = ((document.getElementById('ageDob') || {}).value || '').trim();
  var m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) { document.getElementById('ageErr').textContent = ccT('Put the date as dd/mm/yyyy, like 28/10/1998.', '\u062d\u0637 \u0627\u0644\u062a\u0627\u0631\u064a\u062e \u064a\u0648\u0645/\u0634\u0647\u0631/\u0633\u0646\u0629\u060c \u0645\u062a\u0644 \u0662\u0668/\u0661\u0660/\u0661\u0669\u0669\u0668.'); return; }
  var dd = parseInt(m[1], 10), mm = parseInt(m[2], 10), yy = parseInt(m[3], 10);
  var d = new Date(yy, mm - 1, dd);
  if (d.getFullYear() !== yy || d.getMonth() !== mm - 1 || d.getDate() !== dd) { document.getElementById('ageErr').textContent = ccT('That date does not exist.', '\u0647\u0627\u0644\u062a\u0627\u0631\u064a\u062e \u0645\u0627 \u0645\u0648\u062c\u0648\u062f.'); return; }
  v = yy + '-' + (mm < 10 ? '0' : '') + mm + '-' + (dd < 10 ? '0' : '') + dd;
  var now = new Date();
  var age = now.getFullYear() - yy;
  var mo = now.getMonth() - (mm - 1);
  if (mo < 0 || (mo === 0 && now.getDate() < dd)) age--;
  if (AGE_EDIT) {
    try { localStorage.setItem('fingers-dob', v); if (age >= 18) localStorage.setItem('fingers-age-ok', '1'); else localStorage.removeItem('fingers-age-ok'); } catch (e) {}
    AGE_REQUIRED = false;
    AGE_EDIT = false;
    var then = ageClose();
    paintAge();
    if (then) then();
    return;
  }
  if (age < 18) {
    if (CALL_AGE) { document.getElementById('ageErr').textContent = 'Calls are 18+ only.'; callNote('Calls are 18+ only.'); }
    else document.getElementById('ageErr').textContent = 'This room is 18+ only. You can join a private room instead.';
    return;
  }
  try { localStorage.setItem('fingers-age-ok', '1'); localStorage.setItem('fingers-dob', v); } catch (e) {}
  CALL_AGE = false;
  if (S.code && S.playerId) post('/api/age', { code: S.code, playerId: S.playerId, dob: v }).then(function (r) {
    if (!r.ok) { callStatus('This room is 18+ only.'); }
  });
  var after = ageClose();
  if (after) after();
}
function appInit() {
  var dobEl = document.getElementById('ageDob');
  if (dobEl) dobEl.addEventListener('input', function () { ageMask(dobEl); });
  var ae = document.getElementById('ageEdit');
  if (ae) ae.addEventListener('click', function (ev) {
    ev.stopPropagation();
    AGE_EDIT = true; CALL_AGE = false; AGE_WAIT = null;
    ageGate(null);
  });
  paintAge();
  var m = document.getElementById('moreBtn'), menu = document.getElementById('moreMenu');
  if (m && menu) {
    m.addEventListener('click', function (ev) { ev.stopPropagation();
      var gp = document.getElementById('gamePick'); if (gp) gp.classList.add('hidden');
      menu.classList.toggle('hidden'); });
    document.addEventListener('click', function (ev) {
      if (!menu.classList.contains('hidden') && !menu.contains(ev.target) && ev.target !== m) menu.classList.add('hidden');
    });
  }
  var go = document.getElementById('ageGo'), no = document.getElementById('ageNo');
  if (go) go.addEventListener('click', ageSubmit);
  if (no) no.addEventListener('click', function () {
    ageClose();
    if (CALL_AGE) { callNote('Calls are 18+ only.'); CALL_AGE = false; return; }
    location.href = location.pathname;
  });
  var c = document.getElementById('homeCreate'), jn = document.getElementById('homeJoin');
  if (c) c.addEventListener('click', function () { var b = document.getElementById('createBtn'); if (b) b.click(); });
  if (jn) jn.addEventListener('click', function () {
    var card = document.getElementById('code');
    if (!card) return;
    var box = card.closest('.card') || card;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(function () { card.focus(); }, 350);
  });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', appInit); else appInit();
langSet(LANG);


window.__fingersBooted = true;
try { if (window.SP) window.SP.step(72); } catch (e) {}


/* ================= design: splash, New Year, home ================= */
(function () {
  var SP = { p: 0, gone: false };
  var T0 = (window.performance && performance.now) ? performance.now() : Date.now();
  function nowMs() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function paint(p) {
    SP.p = Math.max(SP.p, Math.min(100, p));
    var b = document.getElementById('spBar');
    if (b) b.style.width = SP.p + '%';
    // the three arches light in turn with the bar: a third, two thirds, the end
    [33, 66, 100].forEach(function (th, i) {
      var g = document.getElementById('spLit' + (i + 1));
      if (g && SP.p >= th && g.getAttribute('opacity') !== '1') g.setAttribute('opacity', '1');
    });
  }
  function step(p) {
    if (SP.gone) return;
    paint(p);
  }
  function leave() {
    if (SP.gone) return;
    // the line is driven by real load progress; it snaps home and lights the last window first,
    // then it holds a beat and fades. The third window is always seen lit: if the app came up
    // faster than the bar, the screen waits so the fade starts at least 1.2s after first paint.
    // snap the line home and light the two earlier windows now; the last window gets its own beat
    // so the three still read one after another even when the app comes up in one jump
    // the bar goes home now; the third window is held back one beat so it is seen last
    paint(99);
    SP.gone = true;
    var bar = document.getElementById('spBar');
    if (bar) bar.style.width = '100%';
    var since = nowMs() - T0;
    var wait = Math.max(500, Math.max(0, 1200 - since) + 120);
    var last = document.getElementById('spLit3');
    if (last && last.getAttribute('opacity') !== '1') {
      setTimeout(function () { last.setAttribute('opacity', '1'); }, 260);
      wait += 260;
    }
    setTimeout(leave2, wait);
  }
  function leave2() {
    var sp = document.getElementById('splash');
    if (!sp) return;
    // the mark and the wordmark travel into the home header instead of just fading
    try {
      var mark = document.getElementById('spMark'), tMark = document.querySelector('#joinView .brandmark');
      var word = document.getElementById('spWord'), tWord = document.getElementById('brandWord');
      if (mark && tMark) {
        var a = mark.getBoundingClientRect(), b = tMark.getBoundingClientRect();
        if (a.width && b.width) {
          mark.style.transform = 'translate(' + ((b.left + b.width / 2) - (a.left + a.width / 2)).toFixed(1) + 'px,' +
            ((b.top + b.height / 2) - (a.top + a.height / 2)).toFixed(1) + 'px) scale(' + (b.width / a.width).toFixed(3) + ')';
        }
      }
      if (word && tWord) {
        var w = word.getBoundingClientRect(), tw = tWord.getBoundingClientRect();
        if (w.height && tw.height) {
          word.style.transform = 'translate(' + ((tw.left + tw.width / 2) - (w.left + w.width / 2)).toFixed(1) + 'px,' +
            ((tw.top + tw.height / 2) - (w.top + w.height / 2)).toFixed(1) + 'px) scale(' + (tw.height / w.height).toFixed(3) + ')';
        }
      }
      var tag = sp.querySelector('.sp-tag'); if (tag) tag.style.opacity = '0';
      var ny = document.getElementById('spNy'); if (ny) ny.style.opacity = '0';
      var load = sp.querySelector('.sp-load'); if (load) load.style.opacity = '0';
    } catch (e) {}
    setTimeout(function () { if (sp && sp.parentNode) sp.parentNode.removeChild(sp); }, 430);
  }
  window.SP = { step: step, leave: leave };
  step(14);
  setTimeout(function () { step(36); }, 50);
  // a splash must never hold the app hostage
  setTimeout(function () { step(88); leave(); }, 2400);

  // ---- the New Year line lives only around the holiday
  function nyInfo() {
    var now = new Date();
    var y = now.getFullYear();
    var on = (now.getMonth() === 11 && now.getDate() >= 26) || (now.getMonth() === 0 && now.getDate() <= 2);
    var target = (now.getMonth() === 0) ? new Date(y, 0, 1) : new Date(y + 1, 0, 1);
    if (!on) target = new Date(y + 1, 0, 1);
    return { on: on, year: target.getFullYear(), ms: target - now };
  }
  var ny = nyInfo();
  var spNy = document.getElementById('spNy');
  if (spNy) {
    spNy.classList.toggle('hidden', !ny.on);
    var yr = document.getElementById('spNyYear'); if (yr) yr.textContent = String(ny.year);
  }
  function nyTick() {
    var i = nyInfo();
    var b = document.getElementById('dhBanner');
    if (b) b.classList.toggle('hidden', !i.on);
    if (!i.on) return;
    var s = Math.max(0, Math.floor(i.ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var el = document.getElementById('dhClock');
    if (el) el.textContent = pad(h) + ':' + pad(m) + ':' + pad(sec);
    var d = document.getElementById('dhBnDay'); if (d) d.textContent = (LANG === 'ar' ? 'لـ ' : 'to ') + i.year;
  }
  setInterval(nyTick, 1000); nyTick();

  // ---- profile chip
  function chip() {
    var nm = (window.S && S.name) || (document.getElementById('name') && document.getElementById('name').value) || '';
    if (!String(nm || '').trim()) { try { nm = localStorage.getItem('fingers-name') || ''; } catch (e) {} }
    nm = String(nm || '').trim();
    var nameEl = document.getElementById('dhName');
    if (nameEl) nameEl.textContent = nm || ccT('Guest', '\u0632\u0627\u0626\u0631');
    var metaEl = document.getElementById('dhMeta');
    if (metaEl) metaEl.textContent = nm ? ccT('ready to play', '\u062c\u0627\u0647\u0632 \u0646\u0644\u0639\u0628') : ccT('tap to set your name', '\u062f\u0648\u0633 \u0648\u062d\u0637 \u0627\u0633\u0645\u0643');
    var av = document.getElementById('dhAv');
    if (av) {
      var photo = (window.S && S.photo) || '';
      if (!photo) { try { photo = localStorage.getItem('fingers-photo') || ''; } catch (e) {} }
      if (photo) { av.style.backgroundImage = 'url("' + photo + '")'; av.textContent = ''; }
      else { av.style.backgroundImage = ''; av.textContent = nm ? nm.slice(0, 1).toUpperCase() : '?'; }
    }
  }
  chip(); setInterval(chip, 1200);
  // a signed-in player already has a name: put it on the device so the chip, Play and the
  // join form all use it instead of asking again
  (function seedMe() {
    try { if (String(localStorage.getItem('fingers-name') || '').trim()) return; } catch (e) {}
    fetch('/api/me', { headers: { 'cache-control': 'no-cache' } }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var u = d && d.user;
        if (!u) return;
        var n = String(u.name || '').trim();
        if (n) { try { localStorage.setItem('fingers-name', n); } catch (e) {} }
        if (u.dob) { try { localStorage.setItem('fingers-dob', String(u.dob).slice(0, 10)); } catch (e) {} }
        if (u.photo) { try { localStorage.setItem('fingers-photo', u.photo); } catch (e) {} }
        try { chip(); } catch (e) {}
      }).catch(function () {});
  })();

  // ---- the big card: the game, and a room waiting for you
  var META = {
    nhie: '2\u201312 players \u00b7 cards', tod: '2\u201312 players \u00b7 cards', xo: '2 players \u00b7 quick',
    hang: '2 players \u00b7 words', odd: '2\u201310 players \u00b7 bluff', cc: '2\u20136 players \u00b7 about 5 min',
    ccp: '2\u20136 players \u00b7 plus rules', ludo: '2\u20134 players \u00b7 board', sl: '2\u20134 players \u00b7 board',
    c4: '2 players \u00b7 board', prop: '2\u20134 players \u00b7 board', bb: '2 players \u00b7 blocks',
    ihj: '2\u201310 players \u00b7 words', escape: '2 players \u00b7 story', watch: 'one video, both phones'
  };
  // game id -> its own icon key, from the picker list the live page uses
  var ICON = {};
  (function () {
    var list = (typeof GP_GAMES !== 'undefined') ? GP_GAMES : [];
    for (var i = 0; i < list.length; i++) ICON[list[i][0]] = (typeof PICK_ICONS !== 'undefined' && PICK_ICONS[list[i][2]]) || '';
    if (!ICON.watch) ICON.watch = '<rect x="3" y="5.5" width="18" height="13" rx="3.2"/><path d="M10.4 9.4l4.6 2.6-4.6 2.6z" fill="currentColor" stroke="none"/>';
  })();
  var GV_ON = false;
  function gamesView(on) {
    GV_ON = !!on;
    document.body.classList.toggle('dh-games', GV_ON);
    var gv = document.getElementById('dhGamesView');
    if (gv) gv.classList.toggle('hidden', !GV_ON);
    // the games list is its own screen: the home's carousel, shortcuts and card step aside
    ['dhCur', 'dhCar', 'dhShort', 'dhCard', 'dhPrize', 'dhMore', 'dhRoomsSec', 'dh-top'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.toggle('dh-home-only-hidden', GV_ON);
    });
    var grid = document.getElementById('dhGvGrid');
    if (GV_ON && grid && !grid.firstChild) {
      var list = (typeof GP_GAMES !== 'undefined') ? GP_GAMES : [];
      list.forEach(function (g) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'dh-gcard';
        b.setAttribute('data-gv', g[0]);
        b.setAttribute('data-cat', ({ cc: 'cards', ccp: 'cards', ludo: 'boards', sl: 'boards', c4: 'boards', xo: 'boards', prop: 'boards', bb: 'boards', escape: 'boards' })[g[0]] || 'party');
        var label = (typeof gameLabel === 'function') ? gameLabel(g[0]) : g[1];
        if (typeof LANG !== 'undefined' && LANG === 'ar') label = (typeof langLookup === 'function' && langLookup(label)) || label;
        // every tile wears a real Lebanese place as a band across its top: the name, the
        // player count and Rules stay on the card body, never over the photograph
        var placeFor = { nhie: 'gemmayze', tod: 'beaufort', xo: 'anjar', hang: 'byblos', odd: 'tripoli',
          cc: 'hamra', ccp: 'corniche', ludo: 'nejmeh', sl: 'jezzine', c4: 'baalbek', prop: 'deirelqamar',
          bb: 'raouche', ihj: 'shouf', escape: 'jeita' }[g[0]] || 'raouche';
        b.setAttribute('data-place', placeFor);
        b.innerHTML = '<span class="dh-gband" aria-hidden="true" style="background-image:url(/band-' + placeFor + '.jpg)"></span>' +
          '<span class="dh-gico" aria-hidden="true"><svg viewBox="0 0 24 24">' + (ICON[g[0]] || '') + '</svg></span>' +
          '<span class="dh-gname">' + label + '</span>' +
          '<span class="dh-gmeta">' + ccT(META[g[0]] || 'on your phones', langLookup(META[g[0]] || 'on your phones') || 'on your phones') + '</span>' +
          '<span class="dh-gline"><b class="dh-gt" data-tables="' + g[0] + '"></b><span data-lead="' + g[0] + '"></span><span class="dh-gr" data-rules="' + g[0] + '">Rules</span></span>';
        grid.appendChild(b);
      });
      var note = document.getElementById('dhGvNote');
      if (note) note.textContent = list.length + ccT(' games', ' \u0644\u0639\u0628\u0629');
      // the cards are built after the first count arrived: ask again so they are never blank
      TABLES.at = 0;
      try { paintTables(); } catch (e) {}
    }
  }
  var gvGridClick = document.getElementById('dhGvGrid');
  if (gvGridClick && !gvGridClick.__rulesWired) {
    gvGridClick.__rulesWired = true;
    gvGridClick.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== gvGridClick) {
        var gid = t.getAttribute && t.getAttribute('data-rules');
        if (gid) { e.preventDefault(); e.stopPropagation(); if (window.PG) window.PG.open('rules', gid); return; }
        t = t.parentNode;
      }
    }, true);
  }
  window.gvFilter = function (cat) {
    var grid = document.getElementById('dhGvGrid');
    if (!grid) return;
    var cards = [].slice.call(grid.querySelectorAll('.dh-gcard'));
    cards.forEach(function (c) {
      var on = !cat || c.getAttribute('data-cat') === cat;
      c.classList.toggle('hidden', !on);
    });
  };
  // open tables and the week's board, refreshed on a slow tick so nothing jumps
  var TABLES = { counts: {}, match: null, at: 0 };
  var WEEK = { game: '', rows: [], at: 0 };
  function paintTables() {
    var now = Date.now();
    if (now - TABLES.at > 15000) {
      TABLES.at = now;
      fetch('/api/tables?game=' + encodeURIComponent(window.GAME || 'nhie'), { headers: { 'cache-control': 'no-cache' } })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          TABLES.counts = (j && j.counts) || {};
          TABLES.match = (j && j.match) || null;
          Array.prototype.forEach.call(document.querySelectorAll('[data-tables]'), function (el) {
            var g = el.getAttribute('data-tables');
            var n = TABLES.counts[g] || 0;
            el.textContent = n ? (n + (n === 1 ? ' table' : ' tables')) : ccT('no tables yet', '\u0645\u0627 \u0641\u064a \u0637\u0627\u0648\u0644\u0627\u062a');
            el.classList.toggle('has', !!n);
          });
        }).catch(function () {});
    }
    var g = window.GAME || 'nhie';
    if (now - WEEK.at > 30000 || WEEK.game !== g) {
      WEEK.at = now; WEEK.game = g;
      fetch('/api/weekly?game=' + encodeURIComponent(g), { headers: { 'cache-control': 'no-cache' } })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          WEEK.rows = (j && j.games && j.games[g]) || [];
          var box = document.getElementById('dhWeek');
          var rows = document.getElementById('dhWeekRows');
          if (rows) {
            rows.innerHTML = WEEK.rows.slice(0, 3).map(function (r, i) {
              return '<div class="dh-wrow"><em>' + (i + 1) + '</em><span>' + String(r.name || '').replace(/[<>&]/g, '') + '</span><i>' + r.wins + (r.wins === 1 ? ' win' : ' wins') + '</i></div>';
            }).join('');
          }
          if (box) box.classList.toggle('hidden', !WEEK.rows.length);
        }).catch(function () {});
    }
  }
  function card() {
    // the design home carries its own create and join, so the old bottom bar stays away
    // the old bottom bar stays away on the design home, but the create page needs it:
    // its "Create a room" button is the only way to finish creating from that page
    var hb = document.getElementById('homeBar');
    if (hb && !document.body.classList.contains('inroom')) {
      var lg = document.getElementById('dhLegacy');
      var legacyOpen = !!(lg && !lg.classList.contains('hidden'));
      hb.classList.toggle('hidden', !legacyOpen);
    }
    var g = (window.GAME || 'nhie');
    var nm = document.getElementById('dhGameName');
    if (nm) {
      var label = (typeof gameLabel === 'function') ? gameLabel(g) : g;
      if (typeof LANG !== 'undefined' && LANG === 'ar') label = langLookup(label) || label;
      nm.textContent = label;
    }
    var meta = document.getElementById('dhGameMeta');
    if (meta) meta.textContent = ccT(META[g] || 'on your phones', langLookup(META[g] || 'on your phones') || 'on your phones');
    // every game wears its own icon, the same set the live page uses
    var mini = document.getElementById('dhMini');
    if (mini && !mini.firstChild) {
      mini.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICON[g] || '') + '</svg>';
    } else if (mini && mini.getAttribute('data-g') !== g) {
      mini.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICON[g] || '') + '</svg>';
    }
    if (mini) mini.setAttribute('data-g', g);
    try { paintTables(); } catch (e) {}
    var rooms = (typeof myRooms === 'function') ? myRooms() : [];
    var box = document.getElementById('dhRooms');
    if (box) {
      box.innerHTML = '';
      rooms.slice(0, 3).forEach(function (r) {
        var row = document.createElement('button');
        row.type = 'button';
        row.className = 'dh-room';
        var nm = (typeof gameLabel === 'function') ? gameLabel(r.game || 'nhie') : 'room';
        row.innerHTML = '<b>' + String(r.code || '') + '</b><i>' + (r.name || nm) + '</i>';
        row.onclick = function () { if (typeof openMyRoom === 'function') openMyRoom(r); };
        box.appendChild(row);
      });
      var note = document.getElementById('dhRoomsNote');
      if (note) note.textContent = rooms.length
        ? (rooms.length === 1 ? ccT('1 room', '\u063a\u0631\u0641\u0629 \u0648\u062d\u062f\u0629') : (rooms.length + ccT(' rooms', ' \u063a\u0631\u0641')))
        : ccT('nothing yet', '\u0644\u0633\u0651\u0627\u062a \u0641\u064a\u0648\u0644\u0627');
      var sec = document.getElementById('dhRoomsSec');
      if (sec) sec.classList.toggle('hidden', !rooms.length);
    }
    var r = rooms && rooms.length ? rooms[0] : null;
    var ret = document.getElementById('dhReturn'), acts = document.getElementById('dhActions');
    if (ret && acts) {
      ret.classList.toggle('hidden', !r);
      acts.classList.toggle('hidden', !!r);
      if (r) {
        var code = document.getElementById('dhReturnCode'); if (code) code.textContent = r.code;
        var rm = document.getElementById('dhReturnMeta');
        if (rm) rm.textContent = ccT('your room is still open', '\u063a\u0631\u0641\u062a\u0643 \u0644\u0633\u0651\u0627\u062a \u0645\u0641\u062a\u0648\u062d\u0629');
        var back = document.getElementById('dhBack');
        if (back && !back.__wired) { back.__wired = true; back.onclick = function () { var l = myRooms(); if (l.length) openMyRoom(l[0]); }; }
      }
    }
  }
  card(); setInterval(card, 1500);

  // ---- the old home controls live behind the tabs, not on the first screen
  function legacyBox() {
    var jv = document.getElementById('joinView');
    if (!jv) return null;
    var box = document.getElementById('dhLegacy');
    if (!box) {
      box = document.createElement('div');
      box.id = 'dhLegacy';
      box.className = 'dh-legacy hidden';
      var keepIds = { dhBanner: 1, dhCar: 1, dhShort: 1, dhPost: 1, fgCredit: 1, dhCur: 1, dhPrize: 1, dhCard: 1, dhMore: 1, dhTabs: 1, homeToast: 1, dhLegacy: 1, dhRoomsSec: 1, dhGamesView: 1, homeMenu: 1 };
      var keepCls = { 'dh-top': 1, 'dh-acct': 1, 'dh-banner': 1, 'dh-card': 1, 'dh-more': 1, 'dh-tabs': 1, 'dh-sec': 1, 'dh-gv': 1, brand: 1 };
      Array.prototype.slice.call(jv.children).forEach(function (el) {
        if (!el) return;
        if (keepIds[el.id]) return;
        var cl = String(el.className || '');
        if (cl) {
          var parts = cl.split(/\s+/);
          for (var i = 0; i < parts.length; i++) if (keepCls[parts[i]]) return;
        }
        box.appendChild(el);
      });
      jv.appendChild(box);
    }
    // the wordmark belongs at the top, above the profile chip
    var brand = jv.querySelector('.brand');
    if (brand && jv.firstElementChild !== brand) jv.insertBefore(brand, jv.firstElementChild);
    return box;
  }
  legacyBox();
  function showLegacy(on) {
    var box = legacyBox();
    if (box) box.classList.toggle('hidden', !on);
  }

  // ---- actions
  var play = document.getElementById('dhPlay');
  // Create room always opens the create page first: name, room name, public or private, PIN.
  // Nothing is created from the home card itself.
  if (play) play.onclick = function () {
    showLegacy(true);
    var nf = document.getElementById('name');
    var page = (nf && nf.closest) ? nf.closest('.card') : null;
    try { (page || nf).scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    setTimeout(function () {
      try {
        var next = (nf && nf.value.trim()) ? document.getElementById('roomName') : nf;
        if (next) next.focus();
      } catch (e) {}
    }, 360);
  };
  var join = document.getElementById('dhJoin');
  if (join) join.onclick = function () {
    showLegacy(true);
    var c = document.getElementById('code');
    if (!c) return;
    try { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    setTimeout(function () { try { c.focus(); } catch (e) {} }, 320);
  };
  var gvGrid = document.getElementById('dhGvGrid');
  if (gvGrid) gvGrid.onclick = function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-gv]') : null;
    if (!b) return;
    var id = b.getAttribute('data-gv');
    if (id) { try { setGame(id); } catch (e) {} }
    gamesView(false);
    try { card(); } catch (e) {}
    showLegacy(false);
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
    var th = document.getElementById('tabHome'); if (th) { var tabs = document.querySelectorAll('#dhTabs .dh-tab'); for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i] === th); }
  };
  // one tap into an open table: join the busiest open room for this game, or open one
  // the home menu: three doors, nothing else. Pick a game opens the games page,
  // Quick match is the quick match, Room opens the room and join screens.
  (function homeMenuBoot() {
    function menuOn(on) { document.body.classList.toggle('homemenu', !!on); }
    // shelved: Joey wants Jawaker's home structure instead of the three-door menu,
    // so the switch stays off until the new home is drawn and approved.
    // if (!document.body.classList.contains('gameroom')) menuOn(true);
    var g = document.getElementById('hmGames');
    if (g) g.onclick = function () { menuOn(false); try { showLegacy(false); } catch (e) {} try { gamesView(true); } catch (e) {} try { window.scrollTo({ top: 0 }); } catch (e) {} };
    var q = document.getElementById('hmQuick');
    if (q) q.onclick = function () { menuOn(false); var b = document.getElementById('dhQuick'); if (b) b.click(); };
    var r = document.getElementById('hmRoom');
    if (r) r.onclick = function () { menuOn(false); };
    var p = document.getElementById('hmProfile');
    if (p) p.onclick = function () { try { if (window.dhOpenMe) return window.dhOpenMe(); } catch (e) {} var c = document.getElementById('dhChip'); if (c) c.click(); };
  })();
  // ---- the home's new pieces: tokens, the five shortcuts, the open-rooms strip
  (function homeExtras() {
    function el(id) { return document.getElementById(id); }
    // tokens: the one currency that exists today
    fetch('/api/tokens', { headers: { 'cache-control': 'no-cache' } }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { var n = el('dhTokN'); if (n && j && typeof j.tokens === 'number') n.textContent = Number(j.tokens).toLocaleString(); })
      .catch(function () {});
    var sRecap = el('dhSRecap'), sCount = el('dhSCount'), sLive = el('dhSLive'), sTop = el('dhSTop'), sInv = el('dhSInvite');
    if (sRecap) sRecap.onclick = function () { try { if (window.dhOpenMe) return window.dhOpenMe(); } catch (e) {} var c = el('dhChip'); if (c) c.click(); };
    if (sCount) sCount.onclick = function () { var b = el('dhBanner'); if (b && !b.classList.contains('hidden')) { try { b.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} } };
    if (sLive) sLive.onclick = function () { var w = el('dhStripWrap'); if (w) { try { w.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} } };
    if (sTop) sTop.onclick = function () { if (window.PG) return window.PG.open('leaderboard'); };
    if (sInv) sInv.onclick = function () { var h = el('homeShare'); if (h) h.click(); };
    // the carousel: three slides, rotating on their own, dots underneath
    (function carousel() {
      var car = el('dhCar'); if (!car) return;
      var slides = [].slice.call(car.querySelectorAll('.dh-slide'));
      var dots = [].slice.call(car.querySelectorAll('.dh-dots i'));
      if (slides.length < 2) return;
      var i = 0, timer = null;
      function show(n) {
        i = (n + slides.length) % slides.length;
        slides.forEach(function (s, k) { s.classList.toggle('on', k === i); });
        dots.forEach(function (d, k) { d.classList.toggle('on', k === i); });
      }
      function tick() { if (!document.hidden) show(i + 1); }
      timer = setInterval(tick, 5000);
      dots.forEach(function (d, k) { d.style.cursor = 'pointer'; d.onclick = function () { show(k); }; });
      car.addEventListener('touchstart', function () { if (timer) { clearInterval(timer); timer = setInterval(tick, 5000); } }, { passive: true });
    })();
    // the strip: open public rooms, newest count first, a tap joins by code
    var strip = el('dhStrip'), wrap = el('dhStripWrap'), note = el('dhStripNote');
    function render(rooms) {
      if (!strip) return;
      var open = (rooms || []).filter(function (r) { return r && r.players > 0; });
      if (wrap) wrap.classList.toggle('hidden', !open.length);
      if (note) note.textContent = open.length ? (open.length + ' open') : '';
      strip.innerHTML = open.slice(0, 12).map(function (r) {
        var cap = (window.SEATS_HINT && window.SEATS_HINT[r.game]) || 12;
        var left = Math.max(0, cap - r.players);
        return '<button class="rw" type="button" data-code="' + r.code + '"><span><b>' + (r.name || 'Room') + '</b>' +
          '<i>' + (r.gameLabel || r.game || '') + ' · ' + r.players + ' in</i></span>' +
          '<span class="seats"><span class="dot"></span>' + (left > 0 ? (left + ' seat' + (left === 1 ? '' : 's') + ' free') : 'full') + '</span></button>';
      }).join('');
    }
    if (strip) strip.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('.rw') : null; if (!b) return;
      var code = b.getAttribute('data-code'); if (!code) return;
      var cf = el('code'); if (cf) cf.value = code;
      var jb = el('joinBtn'); if (jb) { jb.click(); }
    });
    function loadStrip() { fetch('/api/public', { headers: { 'cache-control': 'no-cache' } }).then(function (r) { return r.json(); }).then(function (j) { render(j && j.rooms); }).catch(function () { render([]); }); }
    loadStrip();
    setInterval(loadStrip, 20000);
  })();
  // Play: land in a real open public room with strangers in it. If there is none, say so
  // plainly and offer to open one, instead of quietly dropping the player in an empty room.
  function qmName() {
    var v = '';
    try { v = String((window.S && S.name) || '').trim(); } catch (e) {}
    if (!v) { try { v = String(localStorage.getItem('fingers-name') || '').trim(); } catch (e) {} }
    if (!v) {
      var d = document.getElementById('dhName');
      var t = d ? String(d.textContent || '').trim() : '';
      if (t && !/^(guest|player)$/i.test(t)) v = t;
    }
    if (!v) { var nf = document.getElementById('name'); v = nf ? String(nf.value || '').trim() : ''; }
    return v;
  }
  function qmSay(title, text, actionLabel, action) {
    if (window.NOTIFY && NOTIFY.show) return NOTIFY.show({ kind: 'info', title: title, text: text, action: actionLabel ? { label: actionLabel, onClick: action } : null });
    if (typeof homeToastShow === 'function') homeToastShow(text || title);
  }
  var quick = document.getElementById('dhQuick');
  if (quick) quick.onclick = function () {
    var nm = qmName();
    // Play used to land on the account page when there was no name yet. It opens the
    // create-room page, which is where a name is asked for and a table is opened.
    if (!nm) { if (window.dhOpenCreateAs) { window.dhOpenCreateAs('competition'); return; } }
    var g = window.GAME || 'nhie';
    quick.disabled = true;
    fetch('/api/tables?game=' + encodeURIComponent(g), { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        quick.disabled = false;
        var code = (j && j.match) || '';
        if (!code) {
          var label = (typeof gameLabel === 'function') ? gameLabel(g) : g;
          if (window.dhOpenCreateAs) { window.dhOpenCreateAs('competition'); return; }
          qmSay(ccT('No open tables right now', '\u0645\u0627 \u0641\u064a \u0637\u0627\u0648\u0644\u0627\u062a \u0641\u0627\u062a\u062d\u0629 \u0647\u0644\u0644\u064a\u0642'),
            ccT('Nobody is waiting in a public ' + label + ' room. Open one and the next player who presses Play lands with you.', '\u0645\u0627 \u062d\u062f\u0627 \u0646\u0627\u0637\u0631 \u0628\u063a\u0631\u0641\u0629 \u0639\u0627\u0645\u0629. \u0627\u0641\u062a\u062d \u063a\u0631\u0641\u0629 \u0648\u0623\u0648\u0644 \u0648\u0627\u062d\u062f \u064a\u062f\u0648\u0633 Play \u0628\u064a\u0648\u0635\u0644 \u0639\u0646\u062f\u0643.'));
          return;
        }
        // a real room with real people: join it the same way the Join page does
        var nf = document.getElementById('name'); if (nf) nf.value = nm;
        var cf = document.getElementById('code'); if (cf) cf.value = code;
        var jb = document.getElementById('joinBtn');
        if (jb) { jb.click(); return; }
        if (window.dhOpenJoin) window.dhOpenJoin();
      })
      .catch(function () {
        quick.disabled = false;
        qmSay(ccT('Could not reach the tables', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0648\u0635\u0644 \u0644\u0644\u0637\u0627\u0648\u0644\u0627\u062a'), ccT('Check your connection and try again.', '\u062a\u0623\u0643\u062f \u0645\u0646 \u0627\u0644\u0627\u062a\u0635\u0627\u0644 \u0648\u062c\u0631\u0628 \u0645\u0631\u0629 \u062a\u0627\u0646\u064a\u0629.'));
      });
  };
  var chipBtn = document.getElementById('dhChip');
  if (chipBtn) chipBtn.onclick = function () {
    showLegacy(true);
    var n = document.getElementById('name');
    if (!n) return;
    try { n.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    setTimeout(function () { try { n.focus(); } catch (e) {} }, 320);
  };
  var inv = document.getElementById('dhInvite');
  if (inv) inv.onclick = function () { if (typeof homeShareNow === 'function') homeShareNow(); };
  var tw = document.getElementById('dhTStore');
  if (tw) tw.onclick = function () { if (window.PG) window.PG.open('store'); };
  var tr = document.getElementById('dhTRooms');
  if (tr) tr.onclick = function () { if (window.dhOpenRooms) return window.dhOpenRooms(); showLegacy(true); };
  var tru = document.getElementById('dhTRules');
  if (tru) tru.onclick = function () { if (window.PG) window.PG.open('rules'); };
  var ttp = document.getElementById('dhTTop');
  if (ttp) ttp.onclick = function () { if (window.PG) window.PG.open('leaderboard'); };
  var prz = document.getElementById('dhPrize');
  if (prz) prz.onclick = function () { if (window.PG) window.PG.open('store'); };
  var tm = document.getElementById('dhTMe');
  if (tm) tm.onclick = function () { showLegacy(true); var n = document.getElementById('name'); if (n) { try { n.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} } };

  // ---- the bottom bar
  function tabTo(id, el) {
    var tabs = document.querySelectorAll('.dh-tab');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i] === el);
    var target = document.getElementById(id);
    if (!target) return;
    try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  }
  var tHome = document.getElementById('tabHome');
  if (tHome) tHome.onclick = function () { closePage(); gamesView(false); showLegacy(false); window.scrollTo({ top: 0, behavior: 'smooth' }); tabTo('dhCard', tHome); };
  // any bar tab that goes to the page itself closes whatever page was open, or the
  // last opened page would sit there and the tab would look dead
  function closePage() { try { if (window.PG && window.PG.isOpen()) window.PG.close(); } catch (e) {} }
  var tGames = document.getElementById('tabGames');
  if (tGames) tGames.onclick = function () { closePage(); showLegacy(false); gamesView(true); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {} tabTo('dhGamesView', tGames); };
  var tPlay = document.getElementById('tabPlay');
  if (tPlay) tPlay.onclick = function () { var b = document.getElementById('createBtn'); if (b) b.click(); };
  // the middle of the bar is Home now, raised, and the plus for a room sits in Rooms
  var tRooms = document.getElementById('tabRooms');
  if (tRooms) tRooms.onclick = function () { closePage(); gamesView(false); showLegacy(true); tabTo('myRooms', tRooms); };
  var tStore = document.getElementById('tabStore');
  if (tStore) tStore.onclick = function () { if (window.PG) window.PG.open('store'); };
  var tClubs = document.getElementById('tabClubs');
  if (tClubs) tClubs.onclick = function () { if (window.PG) window.PG.open('clubs'); };
  var tMe = document.getElementById('tabMe');
  if (tMe) tMe.onclick = function () { gamesView(false); showLegacy(true); tabTo('name', tMe); };
  // the plus lives inside Rooms now: making a room starts from the rooms list
  var rp = document.getElementById('dhRoomsPlus');
  if (rp) rp.onclick = function () { var b = document.getElementById('createBtn'); if (b) b.click(); };
})();

/* ---- design build: the two pages Joey specified, Create room and Join room ---- */
(function () {
  function boot() {
  var cp = document.getElementById('createPage');
  var jp = document.getElementById('joinPage');
  if (!cp || !jp) return;
  var isPublic = true;

  function nameNow() {
    var n = document.getElementById('name');
    var v = n ? String(n.value || '').trim() : '';
    if (!v) { try { v = String(localStorage.getItem('fingers-name') || '').trim(); } catch (e) {} }
    if (!v) { var d = document.getElementById('dhName'); v = d ? String(d.textContent || '').trim() : ''; }
    if (/^(player|set your name|tap to set your name)$/i.test(String(v).trim())) v = '';
    if (n) n.value = v;
    return v;
  }
  function el(id) { return document.getElementById(id); }
  function setPub(v) {
    isPublic = !!v;
    el('cpPublic').classList.toggle('on', isPublic);
    el('cpPrivate').classList.toggle('on', !isPublic);
    el('cpPublic').setAttribute('aria-pressed', isPublic ? 'true' : 'false');
    el('cpPrivate').setAttribute('aria-pressed', isPublic ? 'false' : 'true');
    el('cpPinWrap').classList.toggle('hidden', isPublic);
    el('cpNote').textContent = isPublic ? 'Public rooms show up in Open rooms.' : 'Private rooms show up in Open rooms with a lock: the PIN is what gets people in.';
  }
  function openPage(which) {
    cp.classList.toggle('hidden', which !== 'create');
    jp.classList.toggle('hidden', which !== 'join');
    document.body.classList.toggle('dpopen', which === 'create' || which === 'join');
    if (which === 'create') {
      var g = document.getElementById('dhGameName');
      el('cpGame').textContent = g ? String(g.textContent || '').trim() : '';
      el('cpErr').textContent = '';
      setPub(isPublic);
      setTimeout(function () { try { el('cpName').focus(); } catch (e) {} }, 120);
    } else if (which === 'join') {
      el('jpErr').textContent = '';
      el('jpPinWrap').classList.add('hidden');
      el('jpPin').value = '';
      loadRooms();
      setTimeout(function () { try { el('jpCode').focus(); } catch (e) {} }, 120);
    }
  }
  function closePage() {
    cp.classList.add('hidden');
    jp.classList.add('hidden');
    document.body.classList.remove('dpopen');
  }
  window.dhOpenCreate = function () { openPage('create'); };
  // Competition: a public room carrying the bet chosen on the card.
  // Friendly game: a private room with no bet, so losing costs nothing.
  window.dhOpenCreateAs = function (mode) {
    var pub = (mode !== 'friendly');
    isPublic = pub;
    try { CREATE_PUBLIC = pub; } catch (e) {}
    try { window.dhRoomStake = pub ? (window.dhStake ? window.dhStake() : 20) : 0; } catch (e) {}
    openPage('create');
    try { setPub(pub); } catch (e) {}
  };
  window.dhOpenJoin = function () { openPage('join'); };

  el('cpBack').onclick = closePage;
  el('jpBack').onclick = closePage;
  el('cpPublic').onclick = function () { setPub(true); };
  el('cpPrivate').onclick = function () { setPub(false); };
  el('cpPin').oninput = function () { this.value = String(this.value || '').replace(/[^0-9]/g, '').slice(0, 6); };

  function watchCreate() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      var e = document.getElementById('err');
      if (typeof S !== 'undefined' && S && S.code) {
        clearInterval(iv);
        closePage();
        if (typeof avPose === 'function') avPose(S.playerId, 'wave', 3000);
        return;
      }
      if (e && String(e.textContent || '').trim()) {
        clearInterval(iv);
        el('cpErr').textContent = String(e.textContent || '').trim();
        e.textContent = '';
        return;
      }
      if (tries > 60) clearInterval(iv);
    }, 150);
  }
  el('cpGo').onclick = function () {
    var err = el('cpErr');
    err.textContent = '';
    var room = String(el('cpName').value || '').trim();
    var pin = isPublic ? '' : String(el('cpPin').value || '').trim();
    if (!isPublic && !/^\d{3,6}$/.test(pin)) { err.textContent = 'Pick a PIN of 3 to 6 digits, or switch to Public.'; try { el('cpPin').focus(); } catch (e) {} return; }
    nameNow();
    var rn = document.getElementById('roomName');
    if (rn) rn.value = room;
    CREATE_PUBLIC = isPublic;
    CREATE_PIN = pin;
    var cb = document.getElementById('createBtn');
    if (!cb) { err.textContent = 'Could not start a room on this build.'; return; }
    cb.click();
    watchCreate();
  };

  function watchJoin(pinTried) {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      var e = document.getElementById('err');
      var wrap = document.getElementById('joinPinWrap');
      if (typeof S !== 'undefined' && S && S.code) {
        clearInterval(iv);
        closePage();
        if (typeof avPose === 'function') avPose(S.playerId, 'wave', 3000);
        return;
      }
      if (wrap && !wrap.classList.contains('hidden')) {
        clearInterval(iv);
        el('jpPinWrap').classList.remove('hidden');
        var note = document.getElementById('joinPinNote');
        el('jpPinNote').textContent = (note && String(note.textContent || '').indexOf('Wrong') > -1) ? 'Wrong PIN for that room. Try again.' : 'This room needs its PIN.';
        el('jpErr').textContent = '';
        try { el('jpPin').focus(); } catch (x) {}
        return;
      }
      if (e && String(e.textContent || '').trim()) {
        clearInterval(iv);
        el('jpErr').textContent = String(e.textContent || '').trim();
        e.textContent = '';
        return;
      }
      if (tries > 60) clearInterval(iv);
    }, 150);
  }
  function startJoin() {
    var raw = String(el('jpCode').value || '').trim();
    var c = raw.toUpperCase();
    var m = raw.match(/[?&]room=([A-Za-z0-9]+)/) || raw.match(/#watch\/([A-Za-z0-9]+)/);
    if (m) c = m[1].toUpperCase();
    if (c.length < 4) { el('jpErr').textContent = 'Paste the invite link or the room id.'; return; }
    el('jpErr').textContent = '';
    nameNow();
    var codeEl = document.getElementById('code');
    if (codeEl) codeEl.value = c;
    var pinEl = document.getElementById('joinPin');
    if (pinEl) pinEl.value = String(el('jpPin').value || '').trim();
    var jb = document.getElementById('joinBtn');
    if (!jb) { el('jpErr').textContent = 'Could not join on this build.'; return; }
    jb.click();
    watchJoin();
  }
  el('jpGo').onclick = startJoin;
  el('jpPinGo').onclick = startJoin;
  el('jpPin').oninput = function () { this.value = String(this.value || '').replace(/[^0-9]/g, '').slice(0, 6); };

  var GNAMES = { nhie: 'Never Have I Ever', tod: 'Truth or Dare', xo: 'Tic Tac Toe', hang: 'Hangman', odd: 'Odd One Out', cc: 'Categories', ludo: 'Ludo', sl: 'Snakes & Ladders', c4: 'Connect Four', prop: 'Would You Rather', bb: 'Battleship', ihj: 'I Have Jever', escape: 'Escape' };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function loadRooms() {
    var list = el('jpList');
    list.innerHTML = '<p class="dp-note">Looking for open rooms…</p>';
    fetch('/api/public', { headers: { 'cache-control': 'no-cache' } }).then(function (r) { return r.json(); }).then(function (d) {
      var rooms = (d && d.rooms) || [];
      var cnt = el('jpCount');
      if (cnt) cnt.textContent = rooms.length ? (rooms.length + (rooms.length === 1 ? ' open' : ' open')) : '';
      if (!rooms.length) { list.innerHTML = '<p class="dp-note">No open rooms right now. Start one and it shows up here.</p>'; return; }
      list.innerHTML = rooms.map(function (r) {
        var g = GNAMES[r.game] || String(r.game || '').toUpperCase();
        var lock = r.hasPin
          ? '<span class="dp-lock closed" title="Needs a PIN" aria-label="Needs a PIN"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.4"/><path d="M8.2 11V8.4a3.8 3.8 0 0 1 7.6 0V11"/></svg></span>'
          : '<span class="dp-lock" title="No PIN needed" aria-label="No PIN needed"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.4"/><path d="M8.2 11V8.4a3.8 3.8 0 0 1 7.1-2"/></svg></span>';
        return '<div class="dp-room"><div class="dp-rt"><b>' + esc(r.name) + '</b><i>' + esc(g) + ' \u00b7 ' + (Number(r.players) || 0) + ' in</i></div>' + lock +
          '<button class="dp-go sm" type="button" data-code="' + esc(r.code) + '">Join</button></div>';
      }).join('');
      Array.prototype.forEach.call(list.querySelectorAll('button[data-code]'), function (b) {
        b.onclick = function () {
          el('jpCode').value = b.getAttribute('data-code');
          el('jpPin').value = '';
          startJoin();
        };
      });
    }).catch(function () { list.innerHTML = '<p class="dp-note">Could not load the list. Try again.</p>'; });
  }

  var play = document.getElementById('dhPlay');
  if (play) play.onclick = function () { openPage('create'); };
  var join = document.getElementById('dhJoin');
  if (join) join.onclick = function () { openPage('join'); };
  var tRooms = document.getElementById('dhTRooms');
  if (tRooms) tRooms.onclick = function () { openPage('join'); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- design build: the Rooms tab and the You tab open their own pages ---- */
(function () {
  function boot() {
    var rp = document.getElementById('roomsPage');
    var mp = document.getElementById('mePage');
    if (!rp || !mp) return;
    function el(id) { return document.getElementById(id); }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
    var GNAMES = { nhie: 'Never Have I Ever', tod: 'Truth or Dare', xo: 'Tic Tac Toe', hang: 'Hangman', odd: 'Odd One Out', cc: 'Categories', ludo: 'Ludo', sl: 'Snakes & Ladders', c4: 'Connect Four', prop: 'Would You Rather', bb: 'Battleship', ihj: 'I Have Jever', escape: 'Escape' };
    function nameNow() {
      var n = document.getElementById('name');
      var v = n ? String(n.value || '').trim() : '';
      if (!v) { try { v = String(localStorage.getItem('fingers-name') || '').trim(); } catch (e) {} }
      if (!v) { var d = document.getElementById('dhName'); v = d ? String(d.textContent || '').trim() : ''; }
      if (/^(player|set your name|tap to set your name)$/i.test(String(v).trim())) v = '';
      return v;
    }
    function openPage(which) {
      rp.classList.toggle('hidden', which !== 'rooms');
      mp.classList.toggle('hidden', which !== 'me');
      document.body.classList.toggle('dpopen', which === 'rooms' || which === 'me');
      if (which === 'rooms') loadMine(), loadPublic();
      if (which === 'me') fillMe();
    }
    function closePage() {
      rp.classList.add('hidden'); mp.classList.add('hidden');
      document.body.classList.remove('dpopen');
    }
    window.dhOpenRooms = function () { openPage('rooms'); };
    window.dhOpenMe = function () { openPage('me'); };
    el('rpBack').onclick = closePage;
    el('mpBack').onclick = closePage;

    // ---- my room: the last room this phone was in
    function loadMine() {
      var box = el('rpMine');
      var list = [];
      try { list = JSON.parse(localStorage.getItem('fingers-rooms') || '[]'); } catch (e) { list = []; }
      var r = list && list[0];
      if (!r || !r.code) { box.innerHTML = '<p class="dp-note">No room on this phone yet. Start one from the home card.</p>'; return; }
      var g = GNAMES[r.game] || String(r.game || '').toUpperCase();
      box.innerHTML = '<div class="dp-room"><div class="dp-rt"><b>' + esc(r.name || 'Room') + '</b><i>' + esc(g) + ' \u00b7 code ' + esc(r.code) + '</i></div>' +
        '<button class="dp-go sm" id="rpRejoin" type="button">Rejoin</button></div>';
      el('rpRejoin').onclick = function () {
        var c = document.getElementById('code');
        if (c) c.value = r.code;
        var n = document.getElementById('name');
        if (n && !String(n.value || '').trim()) n.value = nameNow();
        var b = document.getElementById('joinBtn');
        if (b) b.click();
        setTimeout(function () { if (typeof S !== 'undefined' && S && S.code) closePage(); }, 1500);
      };
    }
    function loadPublic() {
      var box = el('rpList');
      box.innerHTML = '<p class="dp-note">Looking for open rooms…</p>';
      fetch('/api/public', { headers: { 'cache-control': 'no-cache' } }).then(function (r) { return r.json(); }).then(function (d) {
        var rooms = (d && d.rooms) || [];
        el('rpCount').textContent = rooms.length ? rooms.length + ' open' : '';
        if (!rooms.length) { box.innerHTML = '<p class="dp-note">No open rooms right now.</p>'; return; }
        box.innerHTML = rooms.map(function (r) {
          var g = GNAMES[r.game] || String(r.game || '').toUpperCase();
          var lock = r.hasPin
            ? '<span class="dp-lock closed" title="Needs a PIN" aria-label="Needs a PIN"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.4"/><path d="M8.2 11V8.4a3.8 3.8 0 0 1 7.6 0V11"/></svg></span>'
            : '<span class="dp-lock" title="No PIN needed" aria-label="No PIN needed"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.4"/><path d="M8.2 11V8.4a3.8 3.8 0 0 1 7.1-2"/></svg></span>';
          return '<div class="dp-room"><div class="dp-rt"><b>' + esc(r.name) + '</b><i>' + esc(g) + ' \u00b7 ' + (Number(r.players) || 0) + ' in</i></div>' + lock +
            '<button class="dp-go sm" type="button" data-code="' + esc(r.code) + '">Join</button></div>';
        }).join('');
        Array.prototype.forEach.call(box.querySelectorAll('button[data-code]'), function (b) {
          b.onclick = function () {
            closePage();
            var jp = document.getElementById('joinPage');
            if (jp && window.dhOpenJoin) { window.dhOpenJoin(); el('jpCode').value = b.getAttribute('data-code'); }
          };
        });
      }).catch(function () { box.innerHTML = '<p class="dp-note">Could not load the list. Try again.</p>'; });
    }

    // ---- you: name, face, age, saved cards, wins
    function fillMe() {
      var nm = nameNow();
      el('mpName').textContent = nm || '\u2014';
      if (el('mpNameRow')) el('mpNameRow').textContent = nm || '\u2014';
      var face = el('mpFace');
      try {
        face.innerHTML = (typeof avatarImg === 'function') ? avatarImg({ id: (typeof S !== 'undefined' && S && S.playerId) || 'me', name: nm }) : '';
      } catch (e) { face.innerHTML = ''; }
      var dob = ''; try { dob = localStorage.getItem('fingers-dob') || ''; } catch (e) {}
      if (dob) {
        var d = new Date(dob);
        if (!isNaN(d.getTime())) {
          var a = new Date(); var age = a.getFullYear() - d.getFullYear();
          var m = a.getMonth() - d.getMonth();
          if (m < 0 || (m === 0 && a.getDate() < d.getDate())) age--;
          el('mpAge').textContent = age + ' years old';
        } else el('mpAge').textContent = 'Not set';
      } else el('mpAge').textContent = 'Not set';
      var cards = 0;
      try {
        var v = JSON.parse(localStorage.getItem('fingers-custom') || '{}');
        cards = (v.nhie || []).length + (v.truth || []).length + (v.dare || []).length;
      } catch (e) {}
      el('mpCards').textContent = cards + (cards === 1 ? ' card saved' : ' cards saved');
      var pid = (typeof S !== 'undefined' && S && S.playerId) || '';
      fetch('/api/my-wins?pid=' + encodeURIComponent(pid) + '&name=' + encodeURIComponent(nm), { headers: { 'cache-control': 'no-cache' } })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          el('mpWeek').textContent = String((d && d.week) || 0);
          el('mpTotal').textContent = String((d && d.total) || 0);
          el('mpNote').textContent = (d && d.total) ? 'Counted from the finished games this phone has won.' : 'No wins counted yet.';
        }).catch(function () { el('mpNote').textContent = 'Could not load your wins.'; });
    }
    if (el('mpSave')) el('mpSave').onclick = function () {
      var v = String(el('mpNameIn').value || '').trim();
      if (!v) { el('mpNameIn').focus(); return; }
      try { localStorage.setItem('fingers-name', v); } catch (e) {}
      var n = document.getElementById('name'); if (n) n.value = v;
      var d = document.getElementById('dhName'); if (d) d.textContent = v;
      el('mpName').textContent = v;
      fillMe();
    };
    function tap(id) { var b = document.getElementById(id); if (b) b.click(); }
    el('mpSelfie').onclick = function () { tap('selfieBtn'); setTimeout(fillMe, 2500); };
    el('mpGallery').onclick = function () { tap('galleryBtn'); setTimeout(fillMe, 2500); };
    el('mpHand').onclick = function () {
      // the old button it clicked is hidden unless a photo is set, so for a guest
      // with no photo "Use the hand" did nothing at all. Clear the photo and take
      // the hand here, then save it to the account when there is one.
      try { S.photo = null; } catch (e) {}
      try { localStorage.removeItem('fingers-photo'); } catch (e) {}
      try { S.avatar = 'wp'; } catch (e) {}
      try { if (typeof showSelfie === 'function') showSelfie(); } catch (e) {}
      var done = function () { try { if (window.refreshAcct) window.refreshAcct(); } catch (e) {} fillMe(); };
      fetch('/api/account/save', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ avatar: 'wp' }) })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function () { done(); })
        .catch(function () { done(); });
    };
    el('mpAgeBtn').onclick = function () { tap('ageEdit'); setTimeout(fillMe, 2500); };
    el('mpCardsClear').onclick = function () {
      try { localStorage.removeItem('fingers-custom'); } catch (e) {}
      fillMe();
    };

    var tRooms = document.getElementById('tabRooms');
    // the rooms page is its own surface: close any page panel first, or it stays on top
    if (tRooms) tRooms.onclick = function () {
      try { if (window.PG && window.PG.isOpen()) window.PG.close(); } catch (e) {}
      openPage('rooms');
    };
    var tMe = document.getElementById('tabMe');
    if (tMe) tMe.onclick = function () { openPage('me'); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- design build: Qasr El Laab accounts, Jawaker shape. Off until DATABASE_URL exists. ---- */
(function () {
  function boot() {
    var ap = document.getElementById('authPage');
    if (!ap) return;
    function el(id) { return document.getElementById(id); }
    var mode = 'in';
    // the session lives in an HttpOnly cookie set by the server; the page only asks whether it is signed in
    function token() { return ''; }
    function setTok(t) { try { localStorage.setItem('fg-signedin', t ? '1' : ''); } catch (e) {} }
    function setMode(m) {
      mode = m;
      el('apIn').classList.toggle('on', m === 'in');
      el('apUp').classList.toggle('on', m === 'up');
      el('apUpFields').classList.toggle('hidden', m !== 'up');
      el('apTitle').textContent = m === 'in' ? 'Sign in' : 'Sign up';
      el('apGo').textContent = m === 'in' ? 'Sign in' : 'Create account';
      el('apPass').setAttribute('autocomplete', m === 'in' ? 'current-password' : 'new-password');
      el('apErr').textContent = '';
    }
    var gender = '';
    function setGender(g) {
      gender = g;
      el('apMale').classList.toggle('on', g === 'm');
      el('apFemale').classList.toggle('on', g === 'f');
      el('apMale').setAttribute('aria-pressed', g === 'm' ? 'true' : 'false');
      el('apFemale').setAttribute('aria-pressed', g === 'f' ? 'true' : 'false');
      try { localStorage.setItem('fingers-gender', g); } catch (e) {}
    }
    el('apMale').onclick = function () { setGender('m'); };
    el('apFemale').onclick = function () { setGender('f'); };
    try { setGender(localStorage.getItem('fingers-gender') || ''); } catch (e) {}
    el('apIn').onclick = function () { setMode('in'); };
    el('apUp').onclick = function () { setMode('up'); };
    el('apBack').onclick = function () { ap.classList.add('hidden'); document.body.classList.remove('dpopen'); };
    // the account page needs a door: a player who is signed out reaches sign in, sign up
    // and the recovery box from the You sheet, which is where the profile icon lands
    window.dhOpenAuth = function () {
      try { var p = document.getElementById('mePage'); if (p) p.classList.add('hidden'); } catch (e) {}
      try { var r = document.getElementById('roomsPage'); if (r) r.classList.add('hidden'); } catch (e) {}
      ap.classList.remove('hidden');
      document.body.classList.add('dpopen');
      try { el('apEmail').focus(); } catch (e) {}
    };
    if (el('mpAcctBtn')) el('mpAcctBtn').onclick = window.dhOpenAuth;
    window.dhOpenAuth = function () {
      el('apMark').innerHTML = '<svg viewBox="0 0 64 64" style="width:100%;height:100%;display:block" aria-hidden="true"><rect x="19" y="27" width="27" height="27" rx="10" fill="#8b5cf6"/><rect x="19.5" y="13" width="6" height="22" rx="3" fill="#e11d48"/><rect x="27" y="9" width="6" height="26" rx="3" fill="#f59e0b"/><rect x="34.5" y="13" width="6" height="22" rx="3" fill="#0d9488"/><rect x="42" y="18" width="6" height="17" rx="3" fill="#7c3aed"/><rect x="11" y="32" width="6" height="16" rx="3" fill="#8b5cf6" transform="rotate(-22 14 40)"/></svg>';
      ap.classList.remove('hidden');
      document.body.classList.add('dpopen');
      setMode('in');
      fetch('/api/accounts').then(function (r) { return r.json(); }).then(function (d) {
        el('apNote').textContent = (d && d.on) ? '' : 'Accounts are being set up. Rooms and cards stay on this phone until they are live.';
        el('apGo').disabled = !(d && d.on);
      }).catch(function () { el('apNote').textContent = ''; });
      setTimeout(function () { try { el('apEmail').focus(); } catch (e) {} }, 150);
      renderAcct();
    };
    // ---- the signed-in account: name, face, birthday, country, the way out, the wipe ----
    var editAvatar = '';
    var segAuth = document.querySelector('#authPage .dp-seg[aria-label="Sign in or sign up"]');
    function hide(ids, on) { ids.forEach(function (id) { var e = el(id); if (e) e.classList.toggle('hidden', !!on); }); }
    function authLabels(on) {
      Array.prototype.forEach.call(document.querySelectorAll('#authPage label[for="apEmail"], #authPage label[for="apPass"]'), function (l) { l.classList.toggle('hidden', !!on); });
    }
    function faces(v) {
      var box = el('apFaces'); if (!box) return;
      editAvatar = '';
      box.innerHTML = '';
        AVS_SPRITES.forEach(function (a) {
        var b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = '<img src="/av/p_' + a + '_idle.webp" alt="" loading="lazy" decoding="async">';
        b.setAttribute('aria-label', 'face ' + a);
        b.setAttribute('aria-pressed', a === v ? 'true' : 'false');
        if (a === v) editAvatar = a;
        b.onclick = function () {
          editAvatar = a;
          [].forEach.call(box.children, function (c) { c.setAttribute('aria-pressed', 'false'); });
          b.setAttribute('aria-pressed', 'true');
        };
        box.appendChild(b);
      });
    }
    function showSignin() {
      el('apAcct').classList.add('hidden');
      hide(['apIn', 'apUp', 'apEmail', 'apPass', 'apGo', 'apRecover'], false);
      if (segAuth) segAuth.classList.remove('hidden');
      authLabels(false);
      el('apTitle').textContent = mode === 'in' ? 'Sign in' : 'Sign up';
    }
    function renderAcct() {
      fetch('/api/me', { headers: { 'cache-control': 'no-cache' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        var u = d && d.user;
        if (!u) { showSignin(); return; }
        hide(['apIn', 'apUp', 'apEmail', 'apPass', 'apGo', 'apRecover', 'apRecBox', 'apCodeBox', 'apUpFields'], true);
        if (segAuth) segAuth.classList.add('hidden');
        authLabels(true);
        el('apTitle').textContent = 'Your account';
        el('apEditName').value = u.name || '';
        el('apEditDob').value = u.dob ? String(u.dob).slice(0, 10) : '';
        el('apEditCountry').value = u.country || '';
        el('apEditErr').textContent = '';
        el('apEditOk').textContent = '';
        el('apDelBox').classList.add('hidden');
        el('apDelPass').value = '';
        el('apDelErr').textContent = '';
        faces(u.avatar || '');
        el('apAcct').classList.remove('hidden');
      }).catch(function () { showSignin(); });
    }
    el('apEditSave').onclick = function () {
      var name = String(el('apEditName').value || '').trim();
      var dob = String(el('apEditDob').value || '');
      var country = String(el('apEditCountry').value || '').trim();
      el('apEditErr').textContent = '';
      el('apEditOk').textContent = '';
      if (!name) { el('apEditErr').textContent = 'A player needs a name.'; return; }
      var body = { name: name, country: country };
      if (dob) body.dob = dob;
      if (editAvatar) body.avatar = editAvatar;
      el('apEditSave').disabled = true;
      fetch('/api/account/save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          el('apEditSave').disabled = false;
          if (!res.ok) { el('apEditErr').textContent = (res.j && res.j.error) || 'Could not save.'; return; }
          try { localStorage.setItem('fingers-name', name); } catch (e) {}
          if (res.j && res.j.user && res.j.user.dob) el('apEditDob').value = String(res.j.user.dob).slice(0, 10);
          el('apEditOk').textContent = 'Saved.';
          if (window.refreshAcct) window.refreshAcct();
        }).catch(function () { el('apEditSave').disabled = false; el('apEditErr').textContent = 'Could not reach the server.'; });
    };
    el('apSignOut').onclick = function () {
      fetch('/api/signout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(function () {});
      setTok('');
      setMode('in');
      showSignin();
      if (window.refreshAcct) window.refreshAcct();
      setTimeout(function () { try { el('apEmail').focus(); } catch (e) {} }, 120);
    };
    el('apDelete').onclick = function () {
      el('apDelBox').classList.toggle('hidden');
      el('apDelErr').textContent = '';
      if (!el('apDelBox').classList.contains('hidden')) setTimeout(function () { try { el('apDelPass').focus(); } catch (e) {} }, 100);
    };
    el('apDelGo').onclick = function () {
      var pw = String(el('apDelPass').value || '');
      el('apDelErr').textContent = '';
      if (!pw) { el('apDelErr').textContent = 'Type your password to delete the account.'; return; }
      el('apDelGo').disabled = true;
      fetch('/api/account/delete', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          el('apDelGo').disabled = false;
          if (!res.ok) { el('apDelErr').textContent = (res.j && res.j.error) || 'Could not delete the account.'; return; }
          el('apDelPass').value = '';
          el('apDelBox').classList.add('hidden');
          setTok('');
          setMode('in');
          showSignin();
          el('apErr').textContent = 'That account is gone.';
          if (window.refreshAcct) window.refreshAcct();
        }).catch(function () { el('apDelGo').disabled = false; el('apDelErr').textContent = 'Could not reach the server.'; });
    };
    function finishAuth() {
      ap.classList.add('hidden');
      document.body.classList.remove('dpopen');
      el('apCodeBox').classList.add('hidden');
      el('apRecBox').classList.add('hidden');
      el('apGo').classList.remove('hidden');
      el('apRecover').classList.remove('hidden');
      if (window.dhOpenMe) window.dhOpenMe();
    }
    function showCode(code) {
      el('apCode').textContent = code;
      el('apCodeBox').classList.remove('hidden');
      el('apRecBox').classList.add('hidden');
      el('apGo').classList.add('hidden');
      el('apRecover').classList.add('hidden');
      // the code is the whole point of this screen: put the form away and bring the code
      // to the top, or it lands under the fold and a player never sees it
      ['apEmail', 'apPass', 'apIn', 'apUp', 'apUpFields', 'apErr'].forEach(function (id) {
        var e = el(id); if (e) e.classList.add('hidden');
      });
      // and the labels that belong to them, or the screen keeps two orphan headings
      var orphan = document.querySelectorAll('#authPage label[for="apEmail"], #authPage label[for="apPass"]');
      Array.prototype.forEach.call(orphan, function (l) { l.classList.add('hidden'); });
      try { el('apTitle').textContent = 'Your recovery code'; } catch (e) {}
      setTimeout(function () {
        try { el('apCodeBox').scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
        try { var h = document.querySelector('#authPage .dp-h'); if (h) h.scrollIntoView({ block: 'start' }); } catch (e) {}
      }, 80);
    }
    el('apCodeDone').onclick = finishAuth;
    el('apRecover').onclick = function () {
      el('apRecBox').classList.remove('hidden');
      el('apErr').textContent = '';
      setTimeout(function () { try { el('apRecEmail').focus(); } catch (e) {} }, 120);
    };
    el('apRecGo').onclick = function () {
      var email = String(el('apRecEmail').value || el('apEmail').value || '').trim();
      var code = String(el('apRecCode').value || '').trim();
      el('apRecErr').textContent = '';
      if (!email || !code) { el('apRecErr').textContent = 'The email and the code are both needed.'; return; }
      el('apRecGo').disabled = true;
      fetch('/api/recover', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email, code: code, device: (typeof deviceId === 'function' ? deviceId() : '') }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          el('apRecGo').disabled = false;
          if (!res.ok) { el('apRecErr').textContent = (res.j && res.j.error) || 'That code did not work.'; return; }
          setTok('1');
          el('apRecCode').value = '';
          showCode(res.j.recoveryCode);
        }).catch(function () { el('apRecGo').disabled = false; el('apRecErr').textContent = 'Could not reach the server.'; });
    };
    el('apGo').onclick = function () {
      var email = String(el('apEmail').value || '').trim();
      var pass = String(el('apPass').value || '');
      var body = { email: email, password: pass, device: (typeof deviceId === 'function' ? deviceId() : '') };
      if (mode === 'up') {
        body.name = String(el('apName').value || '').trim();
        body.dob = String(el('apDob').value || '');
        body.gender = gender;
        body.country = String(el('apCountry').value || '').trim();
      }
      el('apErr').textContent = '';
      el('apGo').disabled = true;
      fetch(mode === 'up' ? '/api/signup' : '/api/signin', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          el('apGo').disabled = false;
          if (!res.ok) { el('apErr').textContent = (res.j && res.j.error) || 'That did not work.'; return; }
          setTok(res.j.token);
          if (res.j.user && res.j.user.name) { try { localStorage.setItem('fingers-name', res.j.user.name); } catch (e) {} }
          if (res.j.recoveryCode) { showCode(res.j.recoveryCode); return; }
          finishAuth();
        }).catch(function () { el('apGo').disabled = false; el('apErr').textContent = 'Could not reach the server.'; });
    };
    // the You page carries the account door (the built-in Account row) and, when a
    // player is signed in, the way out. The old duplicate card printed the account
    // email, collided its label with its button and pushed sign-out off the screen.
    var me = document.getElementById('mePage');
    if (me && !document.getElementById('mpAccount')) {
      var meBody = me.querySelector('.dp-body');
      if (meBody) {
        var row = document.createElement('div');
        row.id = 'mpAccount';
        row.style.marginTop = '4px';
        row.innerHTML = '<div class="dp-row hidden" id="mpAcctRow">' +
          '<button class="dp-go sm g2" id="mpSignOut" type="button">Sign out</button>' +
          '<button class="dp-go sm g2" id="mpDelete" type="button">Delete account</button></div>';
        meBody.appendChild(row);
        el('mpSignOut').onclick = function () {
          fetch('/api/signout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(function () {});
          setTok('');
          refreshAcct();
        };
        el('mpDelete').onclick = function () {
          // the account page owns the delete: password box, then the wipe
          if (window.dhOpenAuth) window.dhOpenAuth();
          setTimeout(function () { var d = el('apDelete'); if (d) d.click(); }, 400);
        };
      }
      window.refreshAcct = refreshAcct;
    }
    function refreshAcct() {
      var row2 = el('mpAcctRow');
      // signing in with a recovery code used to leave this page saying Guest while
      // the home already showed the name: the name only lived on the chip. Read the
      // account back and write it everywhere the page reads a name from.
      fetch('/api/me', { headers: { 'cache-control': 'no-cache' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var u = d && d.user;
          if (row2) row2.classList.toggle('hidden', !u);
          if (u && u.name) {
            try { localStorage.setItem('fingers-name', u.name); } catch (e) {}
            var n = document.getElementById('name'); if (n) n.value = u.name;
            var dn = document.getElementById('dhName'); if (dn) dn.textContent = u.name;
            var meta = document.getElementById('dhMeta');
            if (meta) meta.textContent = u.email ? u.email : 'signed in';
            try { fillMe(); } catch (e) {}
          }
        })
        .catch(function () {});
    }
    var origOpen = window.dhOpenMe;
    window.dhOpenMe = function () { if (origOpen) origOpen(); setTimeout(refreshAcct, 60); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- design build: a player's profile, opened from their face in a room ---- */
(function () {
  function boot() {
    var pf = document.getElementById('profPage');
    if (!pf) return;
    function el(id) { return document.getElementById(id); }
    var GNAMES = { nhie: 'Never Have I Ever', tod: 'Truth or Dare', xo: 'Tic Tac Toe', hang: 'Hangman', odd: 'Odd One Out', cc: 'Categories', ludo: 'Ludo', sl: 'Snakes & Ladders', c4: 'Connect Four', prop: 'Would You Rather', bb: 'Battleship', ihj: 'I Have Jever', escape: 'Escape' };
    el('pfBack').onclick = function () { pf.classList.add('hidden'); };
    window.dhProfile = function (pid) {
      if (!pid) return;
      var st = (typeof S !== 'undefined' && S) ? S.state : null;
      var list = (st && st.players) || [];
      var p = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === pid) p = list[i];
      if (!p) return;
      // the page must open even if one of its labels is not on this build
      var nmEl = el('pfName'); if (nmEl) nmEl.textContent = p.name || 'Player';
      var roleEl = el('pfRole'); if (roleEl) roleEl.textContent = (list[0] && list[0].id === pid) ? 'host of this room' : 'in this room';
      var face = el('pfFace');
      try { face.innerHTML = (typeof avatarImg === 'function') ? avatarImg({ id: p.id, name: p.name, photo: p.photo, colour: p.colour }) : ''; } catch (e) { face.innerHTML = ''; }
      var faceImg = face.querySelector('.av3d'); if (faceImg) { faceImg.removeAttribute('onclick'); faceImg.style.cursor = 'default'; }
      if (el('pfWeek')) el('pfWeek').textContent = '0';
      if (el('pfTotal')) el('pfTotal').textContent = '0';
      if (el('pfGames')) el('pfGames').textContent = 'Loading their wins…';
      fetch('/api/my-wins?pid=' + encodeURIComponent(p.id) + '&name=' + encodeURIComponent(p.name || ''), { headers: { 'cache-control': 'no-cache' } })
        .then(function (r) { return r.json(); }).then(function (d) {
          if (el('pfWeek')) el('pfWeek').textContent = String((d && d.week) || 0);
          if (el('pfTotal')) el('pfTotal').textContent = String((d && d.total) || 0);
          var pg = (d && d.perGame) || {};
          var parts = Object.keys(pg).map(function (g) { return (GNAMES[g] || g.toUpperCase()) + ' ' + pg[g]; });
          if (el('pfGames')) el('pfGames').textContent = parts.length ? ('Won this week: ' + parts.join(' \u00b7 ')) : 'No wins counted this week.';
        }).catch(function () { if (el('pfGames')) el('pfGames').textContent = 'Could not load their wins.'; });
      pf.classList.remove('hidden');
      document.body.classList.add('dpopen');
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- design build: friends and chat, notifications. Structure from Joey's Jawaker screens. ---- */
(function () {
  function boot() {
    var fp = document.getElementById('friendsPage');
    var np = document.getElementById('notifPage');
    if (!fp || !np) return;
    function el(id) { return document.getElementById(id); }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
    var filter = 'all', onlineOnly = false;

    // friends live on this phone until accounts are live; the list is real data or empty, never fake rows
    function friends() { try { return JSON.parse(localStorage.getItem('fg-friends') || '[]'); } catch (e) { return []; } }
    function requests() { try { return JSON.parse(localStorage.getItem('fg-friend-requests') || '[]'); } catch (e) { return []; } }
    function saveFriends(v) { try { localStorage.setItem('fg-friends', JSON.stringify(v)); } catch (e) {} }
    function saveRequests(v) { try { localStorage.setItem('fg-friend-requests', JSON.stringify(v)); } catch (e) {} }

    function initials(n) { return String(n || '?').trim().slice(0, 1).toUpperCase() || '?'; }
    function row(f) {
      return '<div class="fr-row' + (f.unread ? ' unread' : '') + '"><div class="fr-av">' + esc(initials(f.name)) + '</div>' +
        '<div class="fr-t"><b>' + esc(f.name || 'Player') + '</b><i>' + (f.unread ? 'New message' : 'Start conversation') + '</i></div>' +
        '<svg class="fr-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg></div>';
    }
    function paintFriends() {
      var list = el('frList');
      var all = friends();
      var q = String(el('frSearch').value || '').trim().toLowerCase();
      var rows = all.filter(function (f) {
        if (q && String(f.name || '').toLowerCase().indexOf(q) === -1) return false;
        if (onlineOnly && !f.online) return false;
        if (filter === 'unread' && !f.unread) return false;
        if (filter === 'online' && !f.online) return false;
        if (filter === 'groups' && !f.group) return false;
        return true;
      });
      el('frCount').textContent = all.length ? all.length + ' friends' : '';
      if (!rows.length) {
        list.innerHTML = '<div class="fr-empty">' + (all.length ? 'Nobody matches that.' : 'No friends yet. Add a player by their name, or invite one from a room once accounts are live.') + '</div>';
        return;
      }
      list.innerHTML = rows.map(row).join('');
    }
    el('frSearch').oninput = paintFriends;
    el('frOnline').onclick = function () {
      onlineOnly = !onlineOnly;
      this.setAttribute('aria-pressed', onlineOnly ? 'true' : 'false');
      paintFriends();
    };
    Array.prototype.forEach.call(document.querySelectorAll('#frFilters .fr-f'), function (b) {
      b.onclick = function () {
        filter = b.getAttribute('data-f');
        Array.prototype.forEach.call(document.querySelectorAll('#frFilters .fr-f'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        paintFriends();
      };
    });
    el('frInvite').onclick = function () { if (window.dhOpenRooms) window.dhOpenRooms(); };
    el('frGroup').onclick = function () {
      el('frList').insertAdjacentHTML('afterbegin', '<div class="fr-empty">Groups need accounts: a group is a friend list with its own chat. It lands with the accounts work.</div>');
    };
    el('frBack').onclick = function () { fp.classList.add('hidden'); document.body.classList.remove('dpopen'); };

    // ---- notifications
    var tab = 'req';
    function paintNotif() {
      el('ntAlerts').setAttribute('aria-pressed', tab === 'alerts' ? 'true' : 'false');
      el('ntComp').setAttribute('aria-pressed', tab === 'comp' ? 'true' : 'false');
      el('ntReq').setAttribute('aria-pressed', tab === 'req' ? 'true' : 'false');
      el('ntAlerts').classList.toggle('on', tab === 'alerts');
      el('ntComp').classList.toggle('on', tab === 'comp');
      el('ntReq').classList.toggle('on', tab === 'req');
      el('ntTitle').textContent = tab === 'req' ? 'Requests' : (tab === 'comp' ? 'Competitions' : 'Alerts');
      var box = el('ntList');
      if (tab !== 'req') { box.innerHTML = '<div class="fr-empty">Nothing here yet.</div>'; return; }
      var rq = requests();
      if (!rq.length) { box.innerHTML = '<div class="fr-empty">No friend requests.</div>'; return; }
      box.innerHTML = rq.map(function (r, i) {
        return '<div class="fr-req"><div class="fr-av">' + esc(initials(r.name)) + '</div>' +
          '<div class="fr-t"><b>' + esc(r.name || 'Player') + '</b><i>added you as a friend' + (r.when ? ' \u00b7 ' + esc(r.when) : '') + '</i></div>' +
          '<div class="fr-acts"><button class="fr-yes" data-i="' + i + '">Accept</button><button class="fr-no" data-i="' + i + '">Reject</button></div></div>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('.fr-yes'), function (b) {
        b.onclick = function () {
          var i = Number(b.getAttribute('data-i'));
          var rq2 = requests(); var r = rq2.splice(i, 1)[0];
          saveRequests(rq2);
          if (r) { var f = friends(); f.push({ name: r.name, online: false }); saveFriends(f); }
          paintNotif(); paintFriends();
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('.fr-no'), function (b) {
        b.onclick = function () {
          var i = Number(b.getAttribute('data-i'));
          var rq2 = requests(); rq2.splice(i, 1); saveRequests(rq2); paintNotif();
        };
      });
    }
    el('ntAlerts').onclick = function () { tab = 'alerts'; paintNotif(); };
    el('ntComp').onclick = function () { tab = 'comp'; paintNotif(); };
    el('ntReq').onclick = function () { tab = 'req'; paintNotif(); };
    el('ntMark').onclick = function () { saveRequests([]); paintNotif(); };
    el('ntBack').onclick = el('ntClose').onclick = function () { np.classList.add('hidden'); document.body.classList.remove('dpopen'); };

    var inv = document.getElementById('dhInvite');
    if (inv) inv.onclick = function () { window.dhOpenFriends(); };
    var bell = document.getElementById('dhBell');
    if (bell) bell.onclick = function () { window.dhOpenNotif(); };
    window.dhOpenFriends = function () {
      fp.classList.remove('hidden'); document.body.classList.add('dpopen');
      paintFriends();
    };
    window.dhOpenNotif = function () {
      np.classList.remove('hidden'); document.body.classList.add('dpopen');
      paintNotif();
    };
    paintFriends(); paintNotif();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- design build: top players board and the two friends modals ---- */
(function () {
  function boot() {
    var tp = document.getElementById('topPage');
    if (!tp) return;
    function el(id) { return document.getElementById(id); }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
    function initials(n) { return String(n || '?').trim().slice(0, 1).toUpperCase() || '?'; }
    var range = 'week';
    function pid() { return (typeof S !== 'undefined' && S && S.playerId) || ''; }
    function myName() {
      var v = '';
      var n = document.getElementById('name');
      if (n) v = String(n.value || '').trim();
      if (!v) { try { v = String(localStorage.getItem('fingers-name') || '').trim(); } catch (e) {} }
      if (!v && typeof S !== 'undefined' && S && S.name) v = String(S.name);
      if (!v) { var d = document.getElementById('dhName'); if (d) v = String(d.textContent || '').trim(); }
      if (/^(player|set your name|tap to set your name)$/i.test(v)) v = '';
      return v;
    }
    function paintTop() {
      el('tpWeek').classList.toggle('on', range === 'week');
      el('tpAll').classList.toggle('on', range === 'all');
      el('tpWeek').setAttribute('aria-pressed', range === 'week' ? 'true' : 'false');
      el('tpAll').setAttribute('aria-pressed', range === 'all' ? 'true' : 'false');
      var g = window.GAME || 'nhie';
      el('tpGame').textContent = (typeof gameLabel === 'function') ? gameLabel(g) : String(g).toUpperCase();
      fetch('/api/top?game=' + encodeURIComponent(g) + '&range=' + range + '&pid=' + encodeURIComponent(pid()) + '&name=' + encodeURIComponent(myName()), { headers: { 'cache-control': 'no-cache' } })
        .then(function (r) { return r.json(); }).then(function (d) {
          var rows = (d && d.rows) || [];
          var pod = el('tpPodium'), list = el('tpRows'), me = el('tpMe');
          if (!rows.length) {
            pod.innerHTML = '';
            list.innerHTML = '<div class="fr-empty">No wins on this board yet. Win a round and you land here.</div>';
            me.classList.add('hidden');
            return;
          }
          var top3 = rows.slice(0, 3);
          var order = [top3[1], top3[0], top3[2]];
          var cls = ['second', 'first', 'third'];
          pod.innerHTML = order.map(function (r, i) {
            if (!r) return '<div class="tp-pod"></div>';
            return '<div class="tp-pod ' + cls[i] + '"><div class="fr-av">' + esc(initials(r.name)) + '</div><b>' + esc(r.name) + '</b>' +
              '<div class="tp-plate"><em>' + r.rank + '</em><i>' + Number(r.wins).toLocaleString() + '</i></div></div>';
          }).join('');
          list.innerHTML = rows.slice(3).map(function (r) {
            return '<div class="tp-row"><span class="tp-rank">' + r.rank + '</span><div class="fr-av">' + esc(initials(r.name)) + '</div><b>' + esc(r.name) + '</b><i>' + Number(r.wins).toLocaleString() + '</i></div>';
          }).join('');
          var m = (d && d.me) || { rank: 0, name: myName() || 'You', wins: 0 };
          el('tpMeRank').textContent = m.rank ? String(m.rank) : '-';
          el('tpMeAv').textContent = initials(m.name);
          el('tpMeName').textContent = m.name || 'You';
          el('tpMeScore').textContent = Number(m.wins || 0).toLocaleString();
          me.classList.remove('hidden');
        }).catch(function () { el('tpRows').innerHTML = '<div class="fr-empty">Could not load the board.</div>'; });
    }
    el('tpWeek').onclick = function () { range = 'week'; paintTop(); };
    el('tpAll').onclick = function () { range = 'all'; paintTop(); };
    el('tpBack').onclick = function () { tp.classList.add('hidden'); document.body.classList.remove('dpopen'); };
    window.dhOpenTop = function () { tp.classList.remove('hidden'); document.body.classList.add('dpopen'); paintTop(); };
    var wk = document.getElementById('dhWeek');
    if (wk) { wk.style.cursor = 'pointer'; wk.onclick = function () { if (window.PG) return window.PG.open('leaderboard'); }; }

    // ---- the two friends modals
    var inv = document.getElementById('frInviteModal');
    var grp = document.getElementById('frGroupModal');
    function closeModals() { if (inv) inv.classList.add('hidden'); if (grp) grp.classList.add('hidden'); }
    if (inv) {
      document.getElementById('fimClose').onclick = closeModals;
      document.getElementById('fimShare').onclick = function () {
        var url = 'https://fingroon.onrender.com/';
        try { if (navigator.share) { navigator.share({ title: 'Qasr El Laab', text: 'Come play', url: url }); return; } } catch (e) {}
        try { navigator.clipboard.writeText(url); } catch (e) {}
        this.textContent = 'Link copied';
      };
      document.getElementById('fimWa').onclick = function () {
        var msg = encodeURIComponent('Come play Qasr El Laab with me: https://fingroon.onrender.com/');
        window.open('https://wa.me/?text=' + msg, '_blank');
      };
    }
    if (grp) {
      document.getElementById('fgmClose').onclick = closeModals;
      var nameIn = document.getElementById('fgmName');
      var create = document.getElementById('fgmCreate');
      var rule = document.getElementById('fgmRule');
      function checkName() {
        var v = String(nameIn.value || '').trim();
        var ok = v.length >= 4 && v.length <= 20;
        create.disabled = !ok;
        create.style.opacity = ok ? '1' : '.5';
        rule.style.color = ok ? '#34d399' : '#f59e0b';
        rule.textContent = ok ? 'Good to go' : 'Name must be between 4 and 20 characters';
      }
      nameIn.oninput = checkName;
      checkName();
      create.onclick = function () {
        var v = String(nameIn.value || '').trim();
        if (v.length < 4 || v.length > 20) return;
        try {
          var g = JSON.parse(localStorage.getItem('fg-groups') || '[]');
          g.push({ name: v, ts: Date.now() });
          localStorage.setItem('fg-groups', JSON.stringify(g));
        } catch (e) {}
        closeModals();
        if (window.dhOpenFriends) window.dhOpenFriends();
      };
      document.getElementById('fgmCam').onclick = function () {
        var f = document.getElementById('galleryInput');
        if (f) f.click();
      };
    }
    // wire the friends screen's two buttons to the modals
    var fi = document.getElementById('frInvite'), fg = document.getElementById('frGroup');
    if (fi) fi.onclick = function () { if (inv) inv.classList.remove('hidden'); };
    if (fg) fg.onclick = function () { if (grp) grp.classList.remove('hidden'); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ================= the table shell: top bar, stack total, menu, game info ================= */
(function () {
  function $(id) { return document.getElementById(id); }
  function ccg() { return (window.S && S.state && S.state.cc) || null; }
  function show(id, on) { var e = $(id); if (e) e.classList.toggle('hidden', !on); }
  function sync() {
    var g = ccg(); if (!g) return;
    var n = $('ccPlayersN'); if (n) n.textContent = String((g.counts || []).length || 0);
    // people in the room who are not in the game sit beside the table as watchers
    var watchers = ((window.S && S.state && S.state.players) || []).filter(function (p) {
      return p && p.connected && !(g.counts || []).some(function (c) { return c.id === p.id; });
    });
    var wBtn = $('ccWatchBtn'), wN = $('ccWatchN');
    if (wBtn) wBtn.classList.toggle('hidden', watchers.length === 0);
    if (wN) wN.textContent = String(watchers.length);
    var chip = $('ccStackChip');
    if (chip) {
      var p = g.pending || 0;
      if (p > 0) { chip.textContent = '+' + p; chip.classList.remove('hidden'); }
      else chip.classList.add('hidden');
    }
    var t = $('ccGameName');
    if (t) t.textContent = g.plus ? ccT('Last Card Plus', '\u0622\u062e\u0631 \u0643\u0631\u062a \u0628\u0644\u0633') : ccT('Last Card', '\u0622\u062e\u0631 \u0643\u0631\u062a');
    var sl = $('ccScoreLine'); if (sl) sl.style.display = 'none';
  }
  var counts = $('ccCounts');
  if (counts && window.MutationObserver) new MutationObserver(sync).observe(counts, { childList: true, subtree: true, characterData: true });
  setInterval(sync, 1500);

  // the invite button in the table's top bar opens the share sheet for this room
  function shareLink() { return location.origin + '/?room=' + ((window.S && S.code) || ''); }
  function openShare() {
    var sh = $('ccShare'); if (!sh) return;
    var code = $('ccShareCode'); if (code) code.textContent = (window.S && S.code) || '----';
    sh.classList.remove('hidden');
  }
  function closeShare() { var sh = $('ccShare'); if (sh) sh.classList.add('hidden'); }
  document.addEventListener('click', function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    if (t.closest('#ccInviteBtn')) { openShare(); return; }
    if (t.closest('#ccShareClose') || t.closest('#ccShare') === t) { closeShare(); return; }
    if (t.closest('#ccShareCopy')) {
      var txt = shareLink();
      try { if (navigator.clipboard) navigator.clipboard.writeText(txt); } catch (e) {}
      var b = $('ccShareCopy'); if (b) { b.textContent = ccT('Copied', 'انتسخ'); setTimeout(function () { b.textContent = ccT('Copy link', 'انسخ الرابط'); }, 1500); }
      return;
    }
    if (t.closest('#ccShareSend')) {
      var link = shareLink();
      var msg = ccT('Come play Last Card on Qasr El Laab: ', 'تعا العب آخر كرت على قصر اللعب: ') + link;
      try { if (navigator.share) { navigator.share({ title: 'Qasr El Laab', text: msg, url: link }).catch(function () {}); return; } } catch (e) {}
      try { if (navigator.clipboard) navigator.clipboard.writeText(msg); } catch (e) {}
    }
  });

  function info() {
    var g = ccg(); if (!g) return;
    var room = (window.S && S.state) || {};
    var host = (room.players || []).filter(function (p) { return p.id === room.host; })[0];
    var rows = [
      [ccT('Room code', '\u0631\u0645\u0632 \u0627\u0644\u063a\u0631\u0641\u0629'), room.code || (S && S.code) || ''],
      [ccT('Game', '\u0627\u0644\u0644\u0639\u0628\u0629'), g.plus ? ccT('Last Card Plus', '\u0622\u062e\u0631 \u0643\u0631\u062a \u0628\u0644\u0633') : ccT('Last Card', '\u0622\u062e\u0631 \u0643\u0631\u062a')],
      [ccT('Game type', '\u0646\u0648\u0639 \u0627\u0644\u0644\u0639\u0628\u0629'), room.public ? ccT('Public', '\u0639\u0627\u0645\u0629') : ccT('Private', '\u062e\u0627\u0635\u0629')],
      [ccT('Players', '\u0627\u0644\u0644\u0627\u0639\u0628\u064a\u0646'), String((g.counts || []).length)],
      [ccT('Cards left in the deck', '\u0643\u0631\u0627\u062a \u0628\u0627\u0644\u0643\u0648\u0645\u0629'), String(g.deckLeft || 0)],
      [ccT('Play to', '\u0646\u0644\u0639\u0628 \u0644'), String(g.target || 0) + ' ' + ccT('points', '\u0646\u0642\u0637\u0629')]
    ];
    if (host && host.name) rows.splice(3, 0, [ccT('Game creator', '\u0627\u0644\u0644\u064a \u0639\u0645\u0644 \u0627\u0644\u063a\u0631\u0641\u0629'), host.name]);
    var box = $('ccInfoRows');
    if (box) box.innerHTML = rows.map(function (r) {
      return '<div class="cc-row"><b>' + escText(r[0]) + '</b><i>' + escText(String(r[1])) + '</i></div>';
    }).join('');
    show('ccInfo', true);
  }

  var mb = $('ccMenuBtn'); if (mb) mb.onclick = function () { show('ccMenu', true); };
  var mn = $('ccMiNotif'); if (mn) mn.onclick = function () { show('ccMenu', false); var b = $('dhBell'); if (b) b.click(); };
  var mi = $('ccMiInfo'); if (mi) mi.onclick = function () { show('ccMenu', false); info(); };
  var ms = $('ccMiSettings'); if (ms) ms.onclick = function () { show('ccMenu', false); show('ccSettings', true); };
  var ml = $('ccMiLeave'); if (ml) ml.onclick = function () { show('ccMenu', false); var b = $('leaveBtn'); if (b) b.click(); };
  var ix = $('ccInfoX'); if (ix) ix.onclick = function () { show('ccInfo', false); };
  var sx = $('ccSetX'); if (sx) sx.onclick = function () { show('ccSettings', false); };
  ['ccMenu', 'ccInfo', 'ccSettings'].forEach(function (id) {
    var e = $(id);
    if (e) e.addEventListener('click', function (ev) { if (ev.target === e) e.classList.add('hidden'); });
  });
  // the gift sheet needs a wallet behind it, and there is no token economy yet: no dead button in the bar
  var gb = $('ccGift'); if (gb) gb.style.display = 'none';
  // sound: the room's own effects, remembered on this phone
  var au = $('ccAudio');
  if (au) {
    try { var v = localStorage.getItem('fingers-cc-volume'); if (v !== null) au.value = v; } catch (e) {}
    var sv = $('ccSetSave');
    if (sv) sv.onclick = function () {
      try { localStorage.setItem('fingers-cc-volume', au.value); } catch (e) {}
      var note = $('ccSetNote'); if (note) note.textContent = ccT('Saved. Sound effects at ' + au.value + '%.', '\u062a\u062d\u0641\u0637. \u0627\u0644\u0635\u0648\u062a ' + au.value + '%.');
    };
  }
  sync();
})();

/* ================= New Year: the moment ================= */
(function () {
  function $(id) { return document.getElementById(id); }
  var box = $('nyMoment'), num = $('nymNum'), zero = $('nymZero'), fx = $('nymFx'), hint = $('nymHint');
  if (!box) return;
  var ctx = fx && fx.getContext ? fx.getContext('2d') : null;
  var parts = [], raf = 0, ticker = 0, running = false, playedFor = 0;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the flag's own three colours, and the gold of the night
  var COLOURS = ['#C9A961', '#C9A961', '#EDE6D6', '#7DB39B', '#D9735A', '#C9A961'];

  function fit() {
    if (!fx) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    fx.width = Math.round(box.clientWidth * dpr);
    fx.height = Math.round(box.clientHeight * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function burst(n, fromTop) {
    if (!ctx) return;
    var w = box.clientWidth, h = box.clientHeight;
    for (var i = 0; i < n; i++) {
      var side = Math.random();
      var x = fromTop ? w * (0.18 + Math.random() * 0.64) : (side < .5 ? w * .06 : w * .94);
      var y = fromTop ? h * (0.16 + Math.random() * 0.12) : h * (0.45 + Math.random() * 0.35);
      var ang = fromTop ? Math.PI / 2 + (Math.random() - .5) * 2.4 : (side < .5 ? -0.5 : Math.PI + 0.5) + (Math.random() - .5);
      var sp = 2.2 + Math.random() * 6.4;
      parts.push({
        x: x, y: y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (fromTop ? 0 : 3.4),
        g: 0.055 + Math.random() * 0.05, life: 1, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .3,
        w: 3 + Math.random() * 5, h: 2 + Math.random() * 3, c: COLOURS[(Math.random() * COLOURS.length) | 0]
      });
    }
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function loop() {
    raf = 0;
    if (!ctx) return;
    ctx.clearRect(0, 0, box.clientWidth, box.clientHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.vy += p.g; p.vx *= .992; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 0.0055;
      if (p.life <= 0 || p.y > box.clientHeight + 40) { parts.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (parts.length) raf = requestAnimationFrame(loop);
  }
  function stop() {
    parts.length = 0;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (ctx) ctx.clearRect(0, 0, box.clientWidth, box.clientHeight);
  }
  function close() {
    box.classList.add('out');
    setTimeout(function () { box.classList.add('hidden'); box.classList.remove('out'); stop(); running = false; }, 520);
  }
  function play(seconds) {
    if (running) return;
    running = true;
    seconds = Math.max(1, Math.round(seconds || 10));
    zero.classList.add('hidden');
    var fr0 = box.querySelector('.nym-frame'); if (fr0) fr0.classList.remove('done');
    num.classList.remove('hidden');
    num.textContent = String(seconds);
    hint.style.display = '';
    hint.textContent = seconds > 10 ? 'العد التنازلي' : 'آخر ثواني السنة';
    box.classList.remove('hidden', 'out');
    fit();
    var left = seconds;
    num.classList.remove('tick');
    void num.offsetWidth;
    num.classList.add('tick');
    clearInterval(ticker);
    ticker = setInterval(function () {
      left--;
      if (left > 0) {
        num.textContent = String(left);
        num.classList.remove('tick');
        void num.offsetWidth;
        num.classList.add('tick');
        if (left <= 3 && !reduced) burst(26, true);
        return;
      }
      clearInterval(ticker);
      num.classList.add('hidden');
      var fr = box.querySelector('.nym-frame'); if (fr) fr.classList.add('done');
      zero.classList.remove('hidden');
      hint.textContent = '';
      hint.style.display = 'none';
      if (!reduced) {
        burst(120, true);
        setTimeout(function () { burst(70); }, 220);
        setTimeout(function () { burst(70); }, 520);
        setTimeout(function () { burst(50, true); }, 900);
      }
      setTimeout(close, 7200);
    }, 1000);
  }
  window.NY = { play: play, close: close };
  var x = $('nymClose');
  if (x) x.onclick = close;
  // midnight: the last ten seconds arrive on their own
  setInterval(function () {
    if (running) return;
    var now = new Date();
    var y = now.getFullYear();
    var t = new Date(y + 1, 0, 1).getTime();
    var ms = t - now.getTime();
    if (ms > 0 && ms <= 10500) play(Math.ceil(ms / 1000));
  }, 500);
  // and the banner is the way to see it before then
  var banner = $('dhBanner');
  if (banner) banner.addEventListener('click', function () {
    var now = new Date();
    var t = new Date(now.getFullYear() + 1, 0, 1).getTime();
    if (t - now.getTime() < 86400000 * 7) play(10);
  });
})();
/* profile flow wiring */
(function(){
  function q(id){return document.getElementById(id);}
  var page=q('profPage'); if(!page) return;
  function open(sub){ page.classList.remove('hidden'); show(sub||''); }
  function show(sub){
    ['pfCovers','pfEdit'].forEach(function(id){ var e=q(id); if(e) e.classList.toggle('hidden', id!==sub); });
  }
  document.addEventListener('click', function(ev){
    var t=ev.target;
    if(!t||!t.closest) return;
    if(t.closest('#pfClose')){ page.classList.add('hidden'); }
    if(t.closest('.pf-back')){ show(''); }
    if(t.closest('[data-pf="items"]')){ show('pfCovers'); }
    if(t.closest('[data-pf="gift"]')){ show('pfCovers'); }
    if(t.closest('#pfSet')){ var n=q('pfInName'),b=q('pfInBio');
      if(n&&q('pfName')) n.value=q('pfName').textContent;
      if(b&&q('pfBio')) b.value=q('pfBio').textContent;
      show('pfEdit'); }
    if(t.closest('#pfSaveBtn')){ var n2=q('pfInName'),b2=q('pfInBio');
      if(n2&&q('pfName')) q('pfName').textContent=n2.value;
      if(b2&&q('pfBio')) q('pfBio').textContent=b2.value;
      show(''); }
    var cov=t.closest('.pf-cover');
    if(cov){ var all=page.querySelectorAll('.pf-cover'); for(var i=0;i<all.length;i++) all[i].classList.remove('on'); cov.classList.add('on'); }
  });
  window.PFOPEN=open;
})();

// ---- the participants list: who is here, who left, who is still watching. It is a live list,
// re-rendered on every room state, not a snapshot from when the sheet opened.
(function () {
  function el(id) { return document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function label(p) {
    if (!p.connected) return ccT('left the room', 'طلع من الغرفة');
    if (p.inCall) return ccT('in the room, watching', 'بالغرفة، عم يتفرج');
    return ccT('in the room', 'بالغرفة');
  }
  function renderWho() {
    var box = el('whoList'); if (!box) return;
    var st = null; try { st = S && S.state; } catch (e) {}
    var ps = (st && st.players) || [];
    box.innerHTML = ps.length ? ps.map(function (p) {
      var on = !!p.connected;
      var initial = String(p.name || '?').trim().charAt(0).toUpperCase() || '?';
      return '<div class="who-row' + (on ? '' : ' gone') + '">' +
        '<span class="who-av">' + esc(initial) + '</span>' +
        '<b>' + esc(p.name || '') + '</b>' +
        '<i class="who-st' + (on ? ' on' : '') + '"><span class="who-dot"></span>' + esc(label(p)) + '</i></div>';
    }).join('') : '<p class="dp-note">' + ccT('No one here yet.', 'ما في حدا هون بعد.') + '</p>';
    var n = el('whoCount'); if (n) n.textContent = String(ps.length);
  }
  window.WHORENDER = renderWho;
  window.WHOOPEN = function () { var s = el('whoSheet'); if (!s) return; s.classList.remove('hidden'); renderWho(); };
  window.WHOCLOSE = function () { var s = el('whoSheet'); if (s) s.classList.add('hidden'); };
  document.addEventListener('click', function (ev) {
    var t = ev.target; if (!t || !t.closest) return;
    if (t.closest('#ccPlayersBtn')) { window.WHOOPEN(); }
    else if (t.closest('#whoClose') || t.closest('#whoSheet') === t) { window.WHOCLOSE(); }
  });
})();

/* ---- pages inside the site: leaderboard, rules, store, clubs -----------------
   One full-screen panel with a header, so every page shares the same shell. */
window.PG = (function () {
  var host, body, titleEl, tailEl, openName = '', bandGuard = null;
  function q(id) { return document.getElementById(id); }
  function T(en, ar) { try { return (typeof ccT === 'function') ? ccT(en, ar) : en; } catch (e) { return en; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function coin() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#d9b45b"/><circle cx="12" cy="12" r="5.6" fill="none" stroke="#07120e" stroke-width="1.6"/></svg>'; }
  function av(p) {
    try { if (typeof avatarImg === 'function') return avatarImg(p); } catch (e) {}
    var n = String((p && (p.name || p.avatar)) || 'P').slice(0, 1).toUpperCase();
    return '<div style="width:100%;height:100%;display:grid;place-items:center;background:#17352a;color:#F3ECDD;font-weight:800">' + esc(n) + '</div>';
  }
  function mount(name, title) {
    host = q('pgHost'); body = q('pgBody'); titleEl = q('pgTitle'); tailEl = q('pgTail');
    if (!host) return false;
    openName = name;
    titleEl.textContent = title;
    tailEl.textContent = '';
    body.innerHTML = '';
    // every page wears a place of its own, the way the home and the game tiles do.
    // a page that repaints its own body would wipe the band, so the band is put back.
    try {
      if (window.FGSheetPlaceInto) window.FGSheetPlaceInto(body, name);
      var band = body.querySelector('.dp-band');
      if (bandGuard) { try { bandGuard.disconnect(); } catch (e) {} bandGuard = null; }
      try {
        if (window.FGLangPass) { window.FGLangPass(); setTimeout(window.FGLangPass, 400); setTimeout(window.FGLangPass, 1400); }
      } catch (e) {}
      if (band && typeof MutationObserver !== 'undefined') {
        bandGuard = new MutationObserver(function () {
          if (!openName) return;
          if (!body.contains(band)) { try { body.insertBefore(band, body.firstChild); } catch (e) {} }
        });
        bandGuard.observe(body, { childList: true });
      }
    } catch (e) {}
    body.scrollTop = 0;
    host.classList.remove('hidden');
    host.setAttribute('aria-hidden', 'false');
    document.body.classList.add('pgopen');
    return true;
  }
  function close() {
    if (!host) return;
    host.classList.add('hidden');
    host.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('pgopen');
    openName = '';
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== document) {
        if (t.id === 'pgBack') { close(); return; }
        t = t.parentNode;
      }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openName) close(); });
  }

  // ---- leaderboard
  function leaderboard(range) {
    if (!mount('leaderboard', T('Leaderboard', '\u0645\u062a\u0635\u062f\u0631\u0648\u0646'))) return;
    var tabs = document.createElement('div');
    tabs.className = 'lb-tabs';
    var bNow = document.createElement('button');
    bNow.type = 'button'; bNow.className = 'lb-tab' + (range === 'last' ? '' : ' on');
    bNow.textContent = T('This week', '\u0647\u0627\u0644\u0623\u0633\u0628\u0648\u0639');
    var bLast = document.createElement('button');
    bLast.type = 'button'; bLast.className = 'lb-tab' + (range === 'last' ? ' on' : '');
    bLast.textContent = T('Last week', '\u0627\u0644\u0623\u0633\u0628\u0648\u0639 \u0627\u0644\u0645\u0627\u0636\u064a');
    bNow.onclick = function () { leaderboard('now'); };
    bLast.onclick = function () { leaderboard('last'); };
    tabs.appendChild(bNow); tabs.appendChild(bLast);
    body.appendChild(tabs);
    var list = document.createElement('div');
    list.className = 'lb-list';
    list.innerHTML = '<div class="lb-empty">' + esc(T('Reading the board...', '\u0639\u0645 \u0646\u0642\u0631\u0623 \u0627\u0644\u0644\u0648\u062d\u0629...')) + '</div>';
    body.appendChild(list);
    fetch('/api/leaderboard?range=' + (range === 'last' ? 'last' : 'now'), { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (openName !== 'leaderboard') return;
        list.innerHTML = '';
        var rows = (j && j.rows) || [];
        if (!rows.length) {
          var e = document.createElement('div');
          e.className = 'lb-empty';
          e.textContent = range === 'last'
            ? T('Nobody played last week. This board fills up as games finish.', '\u0645\u0627 \u062d\u062f\u0627 \u0644\u0639\u0628 \u0627\u0644\u0623\u0633\u0628\u0648\u0639 \u0627\u0644\u0645\u0627\u0636\u064a. \u0627\u0644\u0644\u0648\u062d\u0629 \u062a\u0645\u062a\u0644\u064a \u0643\u0644 \u0645\u0627 \u062a\u062e\u0644\u0635 \u0644\u0639\u0628\u0629.')
            : T('No games finished yet this week. Play one and you are on the board.', '\u0645\u0627 \u062e\u0644\u0635\u062a \u0644\u0639\u0628\u0629 \u0647\u0627\u0644\u0623\u0633\u0628\u0648\u0639. \u0627\u0644\u0639\u0628 \u0648\u062d\u062f\u0629 \u0648\u062a\u0646\u0632\u0644 \u0639\u0644\u0649 \u0627\u0644\u0644\u0648\u062d\u0629.');
          list.appendChild(e);
        }
        if (rows.length > 2) {
          var pod = document.createElement('div');
          pod.className = 'lb-pod';
          rows.slice(0, 3).forEach(function (r, i) {
            var c = document.createElement('div');
            c.className = 'lb-pod-c p' + (i + 1);
            c.innerHTML = '<span class="lb-av">' + av({ photo: r.photo, avatar: r.avatar, name: r.name }) + '</span>' +
              '<b>' + esc(r.name) + '</b>' +
              '<span class="lb-pod-pt">' + coin() + '<b>' + Number(r.pts || 0).toLocaleString() + '</b></span>';
            pod.appendChild(c);
          });
          list.appendChild(pod);
        }
        rows.forEach(function (r, i) {
          if (rows.length > 2 && i < 3) return;
          var row = document.createElement('div');
          row.className = 'lb-row' + (r.me ? ' me' : '') + (i < 3 ? ' top' : '');
          var ring = (range === 'last' && i < 3) ? (' g' + (i + 1)) : '';
          row.innerHTML = '<span class="lb-rk">' + (r.rank || (i + 1)) + '</span>' +
            '<span class="lb-av' + ring + '">' + av({ photo: r.photo, avatar: r.avatar, name: r.name }) + '</span>' +
            '<span class="lb-nm"><b>' + esc(r.name) + (i === 0 ? '<span class="crown">\u265B</span>' : '') + '</b><i>' + esc(T('level ', '\u0645\u0633\u062a\u0648\u0649 ')) + ((r.level || 0) + 1) + '</i></span>' +
            '<span class="lb-pt">' + coin() + '<b>' + Number(r.pts || 0).toLocaleString() + '</b></span>';
          list.appendChild(row);
        });
        if (j && j.me) {
          var mine = document.createElement('div');
          mine.className = 'lb-mine';
          mine.innerHTML = '<span class="lb-rk">' + (j.me.rank || '-') + '</span>' +
            '<span class="lb-av">' + av({ photo: j.me.photo, avatar: j.me.avatar, name: j.me.name }) + '</span>' +
            '<span class="lb-nm"><b>' + esc(T('You', '\u0627\u0646\u062a')) + '</b><i>' + esc(j.me.name) + '</i></span>' +
            '<span class="lb-pt">' + coin() + '<b>' + Number(j.me.pts || 0).toLocaleString() + '</b></span>';
          body.appendChild(mine);
        }
        tailEl.textContent = rows.length ? (rows.length + ' ' + T('players', '\u0644\u0627\u0639\u0628')) : '';
      })
      .catch(function () {
        if (openName === 'leaderboard') list.innerHTML = '<div class="lb-empty">' + esc(T('Could not read the board just now.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0623 \u0627\u0644\u0644\u0648\u062d\u0629 \u0647\u0644\u0642.') ) + '</div>';
      });
  }

  // ---- store: free-token slots (our own clip today, an ad network later), silver for coins
  var storeState = null;
  function coinSvg(size) { return '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:' + (size || 20) + 'px;height:' + (size || 20) + 'px"><circle cx="12" cy="12" r="9" fill="#d9b45b"/><circle cx="12" cy="12" r="5.4" fill="none" stroke="#07120e" stroke-width="1.7"/></svg>'; }
  function silverSvg(size) { return '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:' + (size || 20) + 'px;height:' + (size || 20) + 'px"><circle cx="12" cy="12" r="9" fill="#cfd6d2"/><circle cx="12" cy="12" r="5.4" fill="none" stroke="#07120e" stroke-width="1.7"/></svg>'; }
  function toast(kind, title, text) {
    try { if (window.NOTIFY && NOTIFY[kind]) return NOTIFY[kind](title, text); } catch (e) {}
  }
  function playGlyph() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5z"/></svg>'; }
  function lockGlyph() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.4"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>'; }

  // the store is the account's: coins follow a player, so a signed-out visitor is told
  // that plainly and handed the door, instead of a screen that says it is not ready
  function storeNeedsAccount() {
    body.innerHTML = '';
    var card = document.createElement('div');
    card.className = 'lb-empty';
    card.style.cssText = 'display:block;text-align:center;padding:26px 14px 24px';
    card.innerHTML = '<b style="display:block;font-size:15.5px;margin-bottom:8px">' + esc(T('Sign in to open the store', '\u0633\u062c\u0651\u0644 \u062f\u062e\u0648\u0644\u0643 \u0644\u062a\u0641\u062a\u062d \u0627\u0644\u0645\u062a\u062c\u0631')) + '</b>' +
      '<span style="display:block;font-size:12.5px;opacity:.72;line-height:1.55;margin-bottom:16px">' +
      esc(T('Coins are earned by playing, never bought, and they follow your account.', '\u0627\u0644\u0643\u0631\u0645\u0628\u0627\u062a \u062a\u062a\u0631\u0628\u062d \u0628\u0627\u0644\u0644\u0639\u0628\u060c \u0645\u0627 \u062a\u0646\u0634\u0631\u0649\u060c \u0648\u062a\u062a\u0628\u0639 \u062d\u0633\u0627\u0628\u0643.')) + '</span>';
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'dp-go';
    b.style.cssText = 'max-width:260px;margin:0 auto';
    b.textContent = T('Sign in or sign up', '\u0633\u062c\u0651\u0644 \u062f\u062e\u0648\u0644\u0643 \u0623\u0648 \u0627\u0641\u062a\u062d \u062d\u0633\u0627\u0628');
    b.onclick = function () { close(); if (window.dhOpenAuth) window.dhOpenAuth(); };
    card.appendChild(b);
    body.appendChild(card);
  }
  function store() {
    if (!mount('store', T('Store', '\u0627\u0644\u0645\u062a\u062c\u0631'))) return;
    body.innerHTML = '<div class="lb-empty">' + esc(T('Opening the store...', '\u0639\u0645 \u0646\u0641\u062a\u062d \u0627\u0644\u0645\u062a\u062c\u0631...')) + '</div>';
    fetch('/api/store', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, j: j }; }).catch(function () { return { status: r.status, j: null }; }); })
      .then(function (res) {
        if (openName !== 'store') return;
        if (res.status === 401) { storeNeedsAccount(); return; }
        var j = res.j;
        if (!j || !j.ok) { body.innerHTML = '<div class="lb-empty">' + esc(T('The store is not ready yet.', '\u0627\u0644\u0645\u062a\u062c\u0631 \u0644\u0633\u0651\u0627\u062a \u0645\u0627 \u062c\u0627\u0647\u0632.')) + '</div>'; return; }
        storeState = j;
        paintStore();
        storeRefresh();
      })
      .catch(function () {
        if (openName === 'store') body.innerHTML = '<div class="lb-empty">' + esc(T('Could not open the store just now.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0641\u062a\u062d \u0627\u0644\u0645\u062a\u062c\u0631 \u0647\u0644\u0642.')) + '</div>';
      });
  }

  // ---- things to buy with coins: seat colours, font colours, emotes, tables, badges, boosters
  var storeItems = null;
  function storeRefresh() {
    return fetch('/api/store/items', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.ok) return;
        storeItems = j;
        storeState = Object.assign(storeState || {}, { coins: j.coins });
        if (!document.getElementById('stItems')) {
          var home = document.createElement('div');
          home.id = 'stItems';
          home.style.cssText = 'margin:14px 0 4px';
          body.appendChild(home);
        }
        paintStoreItems();
      })
      .catch(function () {});
  }
  function storeAct(path, body) {
    return fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) { storeItems = Object.assign(storeItems || {}, { owned: j.owned, equipped: j.equipped, coins: j.coins || (storeItems && storeItems.coins) }); paintStoreItems(); if (j.coins !== undefined) { var c = document.getElementById('stCoins'); if (c) c.textContent = Number(j.coins || 0).toLocaleString(); } }
        else if (j && j.error) { alert(j.error); }
      })
      .catch(function () {});
  }
  function paintStoreItems() {
    var wrap = document.getElementById('stItems');
    if (!wrap || !storeItems) return;
    wrap.innerHTML = '';
    var equipped = storeItems.equipped || {}, owned = storeItems.owned || {};
    (storeItems.categories || []).forEach(function (cat) {
      var head = document.createElement('div');
      head.className = 'st-sec';
      head.innerHTML = '<b style="margin-inline-end:8px">' + esc(T(cat.name, cat.nameAr)) + '</b><span style="font-size:11px;opacity:.55">' + esc(T('one at a time', 'واحد بالمرة')) + '</span>';
      wrap.appendChild(head);
      var grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:0 0 14px';
      cat.items.forEach(function (it) {
        var isOn = equipped[cat.slot] === it.id;
        var have = !!owned[it.id];
        // a colour shows as a chip, everything else as our own line art, never a glyph
        var sw = '';
        if (it.value && it.value.charAt(0) === '#') sw = '<i style="display:inline-block;width:16px;height:16px;border-radius:5px;background:' + it.value + ';border:1px solid rgba(255,255,255,.25)"></i>';
        else sw = stickerSvg(it.value, 20);
        var label = isOn ? T('Equipped', 'متركّب') : (have ? T('Wear', 'ركّب') : T('Buy', 'اشتري') + ' \u00b7 ' + it.price);
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'st-item' + (isOn ? ' on' : '') + (have ? ' own' : '');
        cell.style.cssText = 'display:flex;align-items:center;gap:8px;text-align:start;padding:9px 10px;border-radius:12px;border:1px solid ' +
          (isOn ? 'rgba(217,180,91,.65)' : 'rgba(255,255,255,.10)') + ';background:' + (isOn ? 'rgba(217,180,91,.12)' : 'rgba(255,255,255,.03)') + ';color:inherit;font:inherit';
        cell.innerHTML = sw + '<span style="flex:1;font-size:12px;line-height:1.25">' + esc(T(it.name, it.nameAr)) + '</span>' +
          '<span style="font-size:11px;font-weight:800;color:' + (isOn ? '#e6c982' : have ? '#9fe0c0' : '#cfc7e6') + '">' + esc(label) + '</span>';
        cell.onclick = function () {
          if (!have) storeAct('/api/store/buy', { itemId: it.id });
          else storeAct('/api/store/equip', { itemId: it.id, on: !isOn });
        };
        grid.appendChild(cell);
      });
      wrap.appendChild(grid);
    });
  }

  function paintStore() {
    var st = storeState;
    if (!st) return;
    body.innerHTML = '';
    // balances
    var bal = document.createElement('div');
    bal.className = 'st-bal';
    bal.innerHTML = '<div class="b">' + coinSvg(20) + '<span id="stCoins">' + Number(st.coins || 0).toLocaleString() + '</span><i>' + esc(T('coins', '\u0646\u0642\u0627\u0637')) + '</i></div>' +
      '<div class="b">' + silverSvg(20) + '<span id="stSilver">' + Number(st.silver || 0).toLocaleString() + '</span><i>' + esc(T('silver', '\u0641\u0636\u064a')) + '</i></div>';
    body.appendChild(bal);

    // free tokens
    var sec1 = document.createElement('div');
    sec1.className = 'st-sec';
    sec1.innerHTML = '<div class="st-sec-h"><b>' + esc(T('Free tokens', '\u062a\u0648\u0643\u0646\u0627\u062a \u0645\u062c\u0627\u0646\u064a\u0629')) + '</b><span>' + esc(T('three a day', '\u062a\u0644\u0627\u062a\u0629 \u0628\u0627\u0644\u0646\u0647\u0627\u0631')) + '</span></div>';
    var grid = document.createElement('div');
    grid.className = 'st-free';
    (st.free || []).forEach(function (f) {
      var c = document.createElement('button');
      c.type = 'button';
      c.className = 'st-card' + (f.used ? ' done' : '');
      c.innerHTML = '<span class="play">' + (f.used ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7.5" fill="none" stroke="#93a89c" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : playGlyph()) + '</span>' +
        '<b>+' + f.coins + '</b><i>' + (f.used ? esc(T('claimed', '\u0627\u062e\u062f\u062a\u0647\u0627')) : esc(T('watch ' + f.seconds + 's', '\u0634\u0627\u0647\u062f ' + f.seconds + ' \u062b\u0627\u0646\u064a\u0629'))) + '</i>';
      if (!f.used) c.onclick = function () { openClip(f); };
      grid.appendChild(c);
    });
    sec1.appendChild(grid);
    body.appendChild(sec1);

    // silver
    var sec2 = document.createElement('div');
    sec2.className = 'st-sec';
    sec2.innerHTML = '<div class="st-sec-h"><b>' + esc(T('Silver tokens', '\u062a\u0648\u0643\u0646\u0627\u062a \u0641\u0636\u064a\u0629')) + '</b><span>' + esc(T('bought with coins', '\u062a\u0646\u062a\u0634\u0631\u0649 \u0628\u0627\u0644\u0646\u0642\u0627\u0637')) + '</span></div>';
    (st.silverPacks || []).forEach(function (pk) {
      var r = document.createElement('button');
      r.type = 'button';
      r.className = 'st-row';
      r.innerHTML = '<span class="ic">' + silverSvg(17) + '</span><b>' + Number(pk.silver).toLocaleString() + ' ' + esc(T('silver', '\u0641\u0636\u0629')) + '</b>' +
        '<span class="price">' + coinSvg(14) + Number(pk.coins).toLocaleString() + '</span>';
      var armed = false, t = null;
      r.onclick = function () {
        if (!armed) {
          armed = true;
          var pr = r.querySelector('.price');
          pr.innerHTML = '<span style="color:#F3ECDD">' + esc(T('Tap again to buy', '\u062f\u0642 \u0645\u0631\u0629 \u062a\u0627\u0646\u064a\u064a\u0646')) + '</span>';
          t = setTimeout(function () { armed = false; paintStore(); }, 3200);
          return;
        }
        clearTimeout(t);
        fetch('/api/store/silver', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pack: pk.id }) })
          .then(function (x) { return x.json().then(function (d) { return { ok: x.ok, d: d }; }); })
          .then(function (res) {
            if (res.ok && res.d && res.d.ok) {
              storeState.coins = res.d.coins; storeState.silver = res.d.silver;
              paintStore();
              toast('ok', T('Silver added', '\u0632\u0627\u062f\u062a \u0627\u0644\u0641\u0636\u0629'), '+' + Number(pk.silver).toLocaleString() + ' ' + T('silver', '\u0641\u0636\u0629'));
            } else {
              armed = false; paintStore();
              toast('err', T('Not enough coins', '\u0645\u0627 \u0641\u064a \u0646\u0642\u0627\u0637 \u0643\u0627\u0641\u064a\u0629'), T('Play a game and the coins come in.', '\u0627\u0644\u0639\u0628 \u0644\u0639\u0628\u0629 \u0648\u0627\u0644\u0646\u0642\u0627\u0637 \u0628\u062a\u064a\u062c\u064a.'));
            }
          })
          .catch(function () { armed = false; paintStore(); toast('err', T('Could not buy', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0634\u062a\u0631\u064a'), T('Try again in a moment.', '\u062c\u0631\u0651\u0628 \u0628\u0639\u062f \u0634\u0648\u064a.')); });
      };
      sec2.appendChild(r);
    });
    body.appendChild(sec2);

    // offers
    var sec3 = document.createElement('div');
    sec3.className = 'st-sec';
    sec3.innerHTML = '<div class="st-sec-h"><b>' + esc(T('Offers', '\u0639\u0631\u0648\u0636')) + '</b><span>' + esc(T('this week', '\u0647\u0627\u0644\u0623\u0633\u0628\u0648\u0639')) + '</span></div>';
    var offs = document.createElement('div');
    offs.className = 'st-offers';
    [['Friends challenge', 'Play with a friend and both of you earn double coins', '\u062a\u062d\u062f\u064a \u0627\u0644\u0623\u0635\u062f\u0642\u0627\u0621', '\u0627\u0644\u0639\u0628 \u0645\u0639 \u0635\u062f\u064a\u0642 \u0648\u0627\u0646\u062a \u0648\u0647\u0648 \u0628\u062a\u0627\u062e\u062f\u0648\u0627 \u0646\u0642\u0627\u0637 \u0636\u0639\u0641', 'x2'],
     ['First win of the day', 'The first win of the day pays a bonus', '\u0623\u0648\u0644 \u0641\u0648\u0632 \u0628\u0627\u0644\u0646\u0647\u0627\u0631', '\u0623\u0648\u0644 \u0641\u0648\u0632 \u0628\u0627\u0644\u0646\u0647\u0627\u0631 \u0628\u064a\u062f\u0641\u0639 \u0628\u0648\u0646\u0635', '+40'],
     ['Something new', 'Try a game you have never played and take the bonus', '\u0644\u0639\u0628\u0629 \u062c\u062f\u064a\u062f\u0629', '\u062c\u0631\u0651\u0628 \u0644\u0639\u0628\u0629 \u0639\u0645\u0631\u0643 \u0645\u0627 \u0644\u0639\u0628\u062a\u0647\u0627 \u0648\u062e\u0630 \u0627\u0644\u0628\u0648\u0646\u0635', '+25']].forEach(function (o) {
      var d = document.createElement('div');
      d.className = 'st-offer';
      d.innerHTML = '<b>' + esc(T(o[0], o[2])) + '</b><i>' + esc(T(o[1], o[3])) + '</i><em>' + o[4] + '</em>';
      offs.appendChild(d);
    });
    sec3.appendChild(offs);
    body.appendChild(sec3);

    // categories
    var sec4 = document.createElement('div');
    sec4.className = 'st-sec';
    sec4.innerHTML = '<div class="st-sec-h"><b>' + esc(T('Shop by game', '\u062a\u0633\u0648\u0651\u0642 \u062d\u0633\u0628 \u0627\u0644\u0644\u0639\u0628\u0629')) + '</b></div>';
    var cats = document.createElement('div');
    cats.className = 'st-cats';
    [['cards', 'Cards', '<rect x="4" y="5" width="10" height="14" rx="2"/><path d="M17.5 7.5h1.2a1.3 1.3 0 0 1 1.3 1.3v9.9"/>'],
     ['boards', 'Boards', '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M3.5 12h17M12 3.5v17"/>'],
     ['party', 'Party', '<circle cx="8" cy="9" r="2.6"/><circle cx="16" cy="9" r="2.6"/><path d="M3.5 19c.8-3 2.6-4.6 4.5-4.6S11.7 16 12.5 19M11.5 19c.8-3 2.6-4.6 4.5-4.6s3.7 1.6 4.5 4.6"/>']].forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'st-cat';
      b.innerHTML = '<span class="r"><svg viewBox="0 0 24 24" aria-hidden="true">' + c[2] + '</svg></span><span>' + esc(T(c[1], ({ Cards: '\u0643\u0631\u0648\u062a', Boards: '\u0623\u0644\u0639\u0627\u0628 \u0627\u0644\u0644\u0648\u062d', Party: '\u0633\u0647\u0631\u0627\u062a' })[c[1]] || c[1])) + '</span>';
      b.onclick = function () {
        close();
        try { if (window.gvFilter) window.gvFilter(c[0]); } catch (e) {}
        var tab = document.getElementById('tabGames'); if (tab) tab.click();
      };
      cats.appendChild(b);
    });
    sec4.appendChild(cats);
    body.appendChild(sec4);

    // clubs
    var sec5 = document.createElement('div');
    sec5.className = 'st-sec';
    sec5.innerHTML = '<div class="st-sec-h"><b>' + esc(T('Clubs', '\u0627\u0644\u0646\u0648\u0627\u062f\u064a')) + '</b></div>';
    var cb = document.createElement('button');
    cb.type = 'button';
    cb.className = 'st-row';
    cb.innerHTML = '<span class="ic" style="background:rgba(217,180,91,.16)">' + lockGlyph() + '</span><b>' + esc(T('Open the clubs', '\u0627\u0641\u062a\u062d \u0627\u0644\u0646\u0648\u0627\u062f\u064a')) + '</b>' +
      '<span class="price" style="color:#93a89c">' + esc(T('level 7', '\u0645\u0633\u062a\u0648\u0649 7')) + '</span>';
    cb.onclick = function () { clubs(); };
    sec5.appendChild(cb);
    body.appendChild(sec5);
    tailEl.textContent = T('level ', '\u0645\u0633\u062a\u0648\u0649 ') + ((st.level || 0) + 1);
  }

  // the clip in the free-token slot: ours today, one change to swap in an ad network later
  function openClip(f) {
    var wrap = document.createElement('div');
    wrap.className = 'st-vid';
    wrap.innerHTML = '<video src="' + (storeState.video || '/ad-demo.mp4') + '" playsinline preload="auto" muted></video>' +
      '<div class="bar"><i></i></div>' +
      '<div class="cap">' + esc(T('Watch to the end, then claim.', '\u0634\u0627\u0647\u062f \u0644\u0644\u0622\u062e\u0631 \u0648\u0628\u0639\u062f\u064a\u0646 \u0627\u0633\u062a\u0644\u0645.')) + '</div>' +
      '<div class="row"><button class="claim" type="button" disabled>+' + f.coins + ' ' + esc(T('Claim', '\u0627\u0633\u062a\u0644\u0645')) + '</button>' +
      '<button class="shut" type="button">' + esc(T('Close', '\u0633\u0643\u0631')) + '</button></div>';
    document.body.appendChild(wrap);
    var v = wrap.querySelector('video');
    var bar = wrap.querySelector('.bar i');
    var claim = wrap.querySelector('.claim');
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      claim.disabled = false;
      bar.style.width = '100%';
    }
    v.addEventListener('timeupdate', function () {
      var p = v.duration ? Math.min(1, v.currentTime / v.duration) : 0;
      bar.style.width = Math.round(p * 100) + '%';
      if (v.duration && v.currentTime >= v.duration - 0.15) finish();
    });
    v.addEventListener('ended', finish);
    var guard = setTimeout(finish, (f.seconds + 3) * 1000);
    try { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
    wrap.querySelector('.shut').onclick = function () { clearTimeout(guard); try { v.pause(); } catch (e) {} wrap.remove(); };
    claim.onclick = function () {
      if (claim.disabled) return;
      claim.disabled = true;
      fetch('/api/store/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slot: f.slot }) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          clearTimeout(guard); try { v.pause(); } catch (e) {} wrap.remove();
          if (res.ok && res.d && res.d.ok) {
            storeState.coins = res.d.coins;
            (storeState.free || []).forEach(function (x) { if (x.slot === f.slot) x.used = true; });
            paintStore();
            toast('ok', T('Coins added', '\u0632\u0627\u062f\u062a \u0627\u0644\u0646\u0642\u0627\u0637'), '+' + Number(res.d.amount || 0) + ' ' + T('coins', '\u0646\u0642\u0627\u0637'));
          } else {
            toast('info', T('Already claimed', '\u0627\u062e\u062f\u062a\u0647\u0627 \u0645\u0646 \u0642\u0628\u0644'), T('That slot is used for today.', '\u0647\u0627\u0644\u062e\u0627\u0646\u0629 \u0645\u0633\u062a\u0639\u0645\u0644\u0629 \u0644\u064a\u0648\u0645.')); 
            paintStore();
          }
        })
        .catch(function () { wrap.remove(); toast('err', T('Could not claim', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0633\u062a\u0644\u0645'), T('Try again in a moment.', '\u062c\u0631\u0651\u0628 \u0628\u0639\u062f \u0634\u0648\u064a.')); });
    };
  }


  // ---- rules: written by us, one page per game, English and Lebanese Arabic.
  // Each section is [english heading, english body, arabic heading, arabic body].
  var RULES = {
    cc: { name: 'Last Card', secs: [
      ['The deck', '108 cards in four colours: Cedar, Wave, Mountain and Sun. Each colour has 0 once and 1 to 9 twice, plus two Tannoura, two U-turn and two Jomrok. On top of that there are four Wasla and four 2at3a.', 'الورق', '١٠٨ ورقات بأربع ألوان: أرز، موجة، جبل، شمس. كل لون فيه ٠ مرة و١ لحد ٩ مرتين، مع تنورة وU-turn وجمرك مرتين. وفوقهن أربع وصلة وأربع ٢ عالطالع.'],
      ['The deal', 'Seven cards each. One card is turned to start the pile; if it is a Wasla or a 2at3a it goes back in the deck and another is turned. The seat that opens is picked at random, not the host.', 'التوزيع', 'سبع ورقات لكل واحد. تنقلب ورقة لتبدأ الكومة؛ إذا كانت وصلة أو ٢ عالطالع ترجع عالورق وتنقلب غيرها. اللي بيبلّش بيتختار عشوائي مش الهوست.'],
      ['The order', 'Play goes round the table. On your turn you play one card that matches the colour or the number on top of the pile, or a Wasla. If you have nothing that plays, you draw one, and you may play it if it fits.', 'الدور', 'اللعب بيمشي دور. بدورك تلعب ورقة بتطابق لون أو رقم الورقة اللي عالكومة، أو وصلة. إذا ما عندك شي تلعب، تسحب ورقة، وإذا زبطت بتقدر تلعبها.'],
      ['The special cards', 'Tannoura skips the next player. U-turn sends play the other way. Jomrok makes the next player draw two and lose the turn. Wasla lets you name the colour. 2at3a makes the next player draw four, lose the turn, and you name the colour.', 'الأوراق الخاصة', 'التنورة بتعدّي اللاعب اللي بعدك. U-turn بيرجع اللعب بالعكس. الجمرك بيخلي اللي بعدك يسحب ورقتين ويخسر دوره. الوصلة بتخليك تسمّي اللون. ٢ عالطالع بيخلي اللي بعدك يسحب أربع ويخسر دوره وانت بتسمّي اللون.'],
      ['Plus: stacking', 'In a Plus room the pile has to be answered. A Jomrok can be answered with a Jomrok or a 2at3a and the pile keeps growing; a 2at3a can only be answered with another 2at3a. Whoever cannot answer picks up the whole pile and loses the turn.', 'بلَس: التكديس', 'بغرفة بلَس الكومة لازم تنتجاوب. الجمرك بينتجاوب بجمرك أو ٢ عالطالع والكومة بتكبر؛ و٢ عالطالع بينتجاوب بس بـ٢ عالطالع تانية. اللي ما بيقدر يجاوب بيشيل الكومة كلها وبيخسر دوره.'],
      ['Last card', 'When you are down to one card you must call it. If you go out without calling, you draw two and play on.', 'آخر ورقة', 'لما يبقى معك ورقة وحدة لازم تعطي "آخر ورقة". إذا خلصت بلا ما تعطي، بتسحب ورقتين وبتكمّل.'],
      ['How a round ends', 'The first player to empty their hand takes the round. Everyone else keeps what is still in their hand against their total.', 'كيف تخلص الجولة', 'أول واحد بتخلص ورقته بياخد الجولة. الباقيين بتتحسب عليهم الورق اللي بقي بإيدهن.'],
      ['Scoring', 'Numbers count face value, action cards count 20, wilds count 50. The game ends when someone reaches 500, and the lowest total takes it.', 'النقاط', 'الأرقام بقيمتها، الأوراق الخاصة ٢٠، والوصلة ٥٠. اللعبة بتخلص لما حدا يوصل ٥٠٠، واللي مجموعه أقل بيربح.']
    ]},
    ccp: { name: 'Last Card Plus', secs: [
      ['Same cards, one change', 'The same 108 cards and the same deal as Last Card, with stacking always on: a Jomrok is answered by a Jomrok or a 2at3a, and a 2at3a only by another 2at3a.', 'نفس الورق، فرق واحد', 'نفس الـ١٠٨ ورقة ونفس التوزيع تبع آخر ورقة، بس التكديس دايماً شغّال: الجمرك بينتجاوب بجمرك أو ٢ عالطالع، و٢ عالطالع بس بـ٢ عالطالع تانية.'],
      ['Everything else', 'Seven cards each, play matches colour or number, Tannoura skips, U-turn reverses, Wasla names a colour, and going out without calling costs you two cards. First to empty their hand takes the round.', 'الباقي', 'سبع ورقات لكل واحد، اللعب بيطابق لون أو رقم، التنورة بتعدّي، U-turn بتعكس، الوصلة بتسمّي لون، وإذا خلصت بلا ما تعطي بتسحب ورقتين. أول واحد بتخلص ورقته بياخد الجولة.'],
      ['Scoring', 'Numbers face value, actions 20, wilds 50, and the round adds what the others still hold to their totals. Someone reaching 500 ends the game and the lowest total wins.', 'النقاط', 'الأرقام بقيمتها، الخاصة ٢٠، الوصلة ٥٠، والجولة بتزيد على الباقيين ورق اللي بإيدهن. لما حدا يوصل ٥٠٠ اللعبة بتخلص وأقل مجموع بيربح.']
    ]},
    xo: { name: 'XO', secs: [
      ['The board', 'Three by three. One of you takes the cross, the other takes the circle, and the cross moves first.', 'اللوحة', 'تلاتة ب تلاتة. واحد بياخد الإكس والتاني بياخد الدائرة، والإكس بيبلّش.'],
      ['A turn', 'Tap an empty square and your mark goes in it. There is nothing to draw and nothing to keep.', 'الدور', 'دق على مربع فاضي وعلامتك بتنزل فيه. ما في سحب ولا ورق بتضل معك.'],
      ['How it ends', 'Three of your marks in a line, across, down or on the slant, wins. If the board fills with no line, it is a draw.', 'كيف بتخلص', 'تلاتة من علاماتك على خط، أفقي أو نازل أو مايل، بتربح. إذا امتلت اللوحة بلا خط، تعادل.'],
      ['Scoring', 'The winner takes the round. A draw gives nobody the round.', 'النقاط', 'الرابح بياخد الجولة. التعادل ما بيعطي حدا الجولة.']
    ]},
    c4: { name: '4 in a Row', secs: [
      ['The board', 'Seven columns and six rows. You drop a disc and it falls to the lowest empty place in that column.', 'اللوحة', 'سبع أعمدة وست صفوف. بتنزّل قرص وبيوقع على أول مكان فاضي بالعمود.'],
      ['A turn', 'Pick a column that is not full and tap it. Your disc drops, then it is the other player.', 'الدور', 'اختار عمود مش معبّى ودق عليه. قرصك بينزل، وبعدها الدور عاللاعب التاني.'],
      ['How it ends', 'Four of your discs in a line wins: across, down, or on either slant. If every column fills with no line, it is a draw.', 'كيف بتخلص', 'أربعة من أقراصك على خط بتربح: أفقي، نازل، أو بأي مايل. إذا امتلت كل الأعمدة بلا خط، تعادل.'],
      ['Scoring', 'The winner takes the round, and a draw gives nobody the round.', 'النقاط', 'الرابح بياخد الجولة، والتعادل ما بيعطي حدا الجولة.']
    ]},
    ludo: { name: 'Ludo', secs: [
      ['The board', 'Fifteen by fifteen squares, four corners, one shared loop of 52 squares and a home column of five for each colour.', 'اللوحة', 'خمستعش ب خمستعش مربع، أربع زوايا، مسار مشترك من ٥٢ مربع، وبيت من خمس مربعات لكل لون.'],
      ['A turn', 'Roll the dice. A six brings a token out of the yard, and a six gives you another roll. Move a token by the number you rolled.', 'الدور', 'ارمي الزهر. الستة بتطلّع حجر من الدار، والستة بتعطيك رمية تانية. حرّك حجر بعدد الرمية.'],
      ['Capturing', 'Land on a square where an opponent is standing and their token goes back to their yard. Your own tokens can share a square.', 'الأكل', 'إذا نزلت على مربع فيه حجر خصم، حجره بيرجع عالدار. أحجارك بتقدر توقف سوا.'],
      ['How it ends', 'The first player to bring all four tokens along the loop and into their home column wins.', 'كيف بتخلص', 'أول واحد بيوصّل أحجاره الأربعة عالبيت بيربح.'],
      ['Scoring', 'The winner takes the game. Nobody else is placed.', 'النقاط', 'الرابح بياخد اللعبة. ما في مراكز تانية.']
    ]},
    sl: { name: 'Snakes & Ladders', secs: [
      ['The board', 'A hundred squares. Ladders lift you up, snakes drop you down. Roll the dice and move that many squares.', 'اللوحة', 'مية مربع. السلالم بترفعك والفخاخ بتنزّلك. ارمي الزهر وتحرّك بعدد الرمية.'],
      ['Our extras', 'Spikes send you back one square, a bouncer pushes you one forward, and a trap box drops you to the head of the snake at or below it, so the snake does the falling.', 'إضافاتنا', 'الشوكة بترجّعك مربع لورا، والنطّاطة بتزقّك مربع لقدّام، وصندوق الفخ بينزّلك على راس الحيّة اللي تحتك، فالحيّة بتوقعك.'],
      ['Power squares', 'Seven squares give a one-time power: Switch, Multiplier, Advancement, Red Button, Blizzard, Shield and Reverse. Each one is used on your next roll and then it is gone.', 'مربعات القوة', 'سبع مربعات بتعطي قوة لمرة وحدة: تبديل، مضاعف، تقدّم، الزر الأحمر، عاصفة، درع، وعكس. كل وحدة بتستعملها برميتك الجاية وبعدها بتروح.'],
      ['How it ends', 'The first player to reach the last square wins. You need the exact roll to land on it.', 'كيف بتخلص', 'أول واحد بيوصل عالمربع الأخير بيربح. بدك الرمية المضبوطة لتنزل عليه.'],
      ['Scoring', 'The winner takes the game.', 'النقاط', 'الرابح بياخد اللعبة.']
    ]},
    hang: { name: 'Hangman', secs: [
      ['The word', 'One player sets a word and the room guesses it letter by letter.', 'الكلمة', 'واحد بيختار كلمة والغرفة بتخمّنها حرف حرف.'],
      ['A turn', 'Guess a letter. A right letter turns over everywhere it appears; a wrong letter costs one of six chances.', 'الدور', 'خمّن حرف. الحرف الصح بينكشف بكل مكان فيه؛ والحرف الغلط بياخد من ست فرص.'],
      ['How it ends', 'Guess the whole word and the room wins. Six wrong letters and the round is lost.', 'كيف بتخلص', 'إذا انكشفت الكلمة كلها الغرفة بتربح. ست حروف غلط والجولة بتخسر.'],
      ['Scoring', 'A solved word gives the round to the room; a lost one gives it to whoever set the word.', 'النقاط', 'الكلمة اللي بتنحلّ بتروح للغرفة، واللي بتخسر بتروح لللي حطّها.']
    ]},
    odd: { name: 'Imposter', secs: [
      ['The setup', 'Everyone gets the same secret word, except one player who gets nothing and has to bluff.', 'البداية', 'كل الناس بياخدوا نفس الكلمة السرية، إلا واحد ما بياخد شي وعليه يشتغل عحاله.'],
      ['A turn', 'Going round, each player says one clue about the word, short and not too obvious.', 'الدور', 'بالدور، كل واحد بيقول كلمة دلالة عن الكلمة، قصيرة وما تكشفها كتير.'],
      ['The vote', 'When everyone has given a clue, the room votes on who the imposter is.', 'التصويت', 'لما يعطي كل واحد دلالته، الغرفة بتصوّت مين المزيّف.'],
      ['Scoring', 'If the imposter escapes the vote they score. If the imposter is caught but names the word, they still score. The room scores when the imposter is caught and cannot name it.', 'النقاط', 'إذا المزيّف هرب من التصويت بياخد نقاط. وإذا انكشف بس عرف يقول الكلمة، بياخد نقاط كمان. الغرفة بتاخد النقاط إذا انكشف وما عرف يقول الكلمة.']
    ]},
    nhie: { name: 'Never Have I Ever', secs: [
      ['The cards', 'A deck of "never have I ever" cards. The room picks which decks are in play, and an 18+ room adds the spicy cards on top.', 'الكروت', 'كومة كروت "أنا عمري ما". الغرفة بتختار أي كومة بدها، وغرفة ١٨+ بتزيد الكروت الجريئة.'],
      ['A turn', 'A card comes up and you answer it out loud: you have, or you have not. There is no timer and no score to chase.', 'الدور', 'بيطلع كرت وبتجاوب عليه بصوت عالي: عملتها أو ما عملتها. ما في وقت محدد ولا نقاط تلحق عليها.'],
      ['Your own cards', 'The host can add their own cards to the deck, so a room can play with what it knows about itself.', 'كروتك', 'الهوست بيقدر يزيد كروت من عنده عالكومة، فكل غرفة بتلعب عاللي بتعرفه عن حالها.'],
      ['How it ends', 'The deck runs out, or the room decides it has had enough.', 'كيف بتخلص', 'لما تخلص الكروت، أو لما الغرفة تقرر إنها كفّت.']
    ]},
    tod: { name: 'Truth or Dare', secs: [
      ['The cards', 'A deck of truths and a deck of dares, picked by the room before the round.', 'الكروت', 'كومة أسئلة صراحة وكومة تحديات، والغرفة بتختارهن قبل الجولة.'],
      ['A turn', 'The card goes to one player, who takes the truth or takes the dare. Refusing is allowed and it is up to the room what that costs.', 'الدور', 'الكرت بيروح لواحد، بياخد الصراحة أو التحدي. مسموح يرفض، والغرفة بتقرر شو بيكلّفه الرفض.'],
      ['How it ends', 'The deck runs out, or the room stops.', 'كيف بتخلص', 'لما تخلص الكروت، أو الغرفة توقف.']
    ]},
    ihj: { name: 'Insan Hayawan Jamad', secs: [
      ['The game', 'A letter is drawn and every player has to come up with a person, an animal, an object, a plant or a place that starts with that letter.', 'اللعبة', 'بينسحب حرف وكل لاعب لازم يجيب إنسان أو حيوان أو جماد أو نبات أو بلد بيبلّش بهالحرف.'],
      ['A round', 'Everyone fills their answers at the same time. One player can call stop, and whatever is written at that moment is what counts.', 'الجولة', 'الكل بيكتب جوابه بنفس الوقت. واحد بيقدر يقول "ستوب"، واللي مكتوب بهاللحظة هو اللي بينحسب.'],
      ['Scoring', 'Every answer that starts with the letter and has not been written by anyone else scores. A repeated answer scores less.', 'النقاط', 'كل جواب بيبلّش بالحرف وما حدا كتبه بياخد نقاط. الجواب المكرر بياخد أقل.']
    ]},
    prop: { name: 'Beyti', secs: [
      ['The board', 'Our own Lebanese board. You roll, you move, and you buy the places you land on with the money the game gives you.', 'اللوحة', 'لوحتنا اللبنانية. بترمي، بتتحرّك، وبتشتري الأماكن اللي بتنزل عليها بالمصاري اللي بتعطيها اللعبة.'],
      ['A turn', 'Roll the dice and move. Landing on a place nobody owns lets you buy it; landing on a place another player owns pays them rent.', 'الدور', 'ارمي الزهر وتحرّك. إذا نزلت على مكان بلا صاحب بتقدر تشتريه؛ وإذا نزلت على مكان حدا تاني بتدفعله إيجار.'],
      ['Coffee and taxi', 'The Sobhiye square is a coffee visit: money changes hands and there is nothing to hold. The taxi square moves you across the board.', 'القهوة والتاكسي', 'مربع الصبحية زيارة قهوة: مصاري بتتبادل وما في شي بتقبضه. ومربع التاكسي بينقلك عالجهة التانية من اللوحة.'],
      ['How it ends', 'When the money runs out for all but one player, the last one standing wins.', 'كيف بتخلص', 'لما تخلص المصاري عن الكل إلا واحد، آخر واحد واقف بيربح.']
    ]},
    bb: { name: 'Blast', secs: [
      ['The board', 'Eight by eight squares, and a set of block shapes to place. You are playing against one other player.', 'اللوحة', 'تمانية ب تمانية مربعات، ومجموعة أشكال بتنزّلها. بتبلعب ضد لاعب واحد.'],
      ['A turn', 'Drag a shape onto the board. Filling a whole row or column clears it and sends junk to the other side.', 'الدور', 'اسحب الشكل عاللوحة. إذا عبّيت صف أو عمود كامل بينمسح وبتبعت زبالة عالخصم.'],
      ['How it ends', 'When no shape fits on your board any more, you are out and the other player takes it.', 'كيف بتخلص', 'لما ما يزبط أي شكل عاللوحتك، بتطلع والخصم بياخد اللعبة.'],
      ['Scoring', 'Lines cleared and the win both count toward your coins at the end of the game.', 'النقاط', 'الخطوط اللي بتمسحها والفوز بينحسبوا عالنقاط آخر اللعبة.']
    ]},
    escape: { name: 'Escape Room', secs: [
      ['The room', 'A set of chapters, each one a puzzle with a lock on it. The room reads it together and the answer opens the lock.', 'الغرفة', 'مجموعة فصول، كل فصل فيه لغز عليه قفل. الغرفة بتقرأه سوا والجواب بيفتح القفل.'],
      ['A turn', 'Anyone in the room can type the answer. A wrong answer costs time off the clock, so guessing wildly costs the room.', 'الدور', 'أي واحد بالغرفة بيقدر يكتب الجواب. الجواب الغلط بياخد من الوقت، فالتخمين عالفاضي بيكلّف الغرفة.'],
      ['How it ends', 'Open the last lock before the clock runs out and the room escapes.', 'كيف بتخلص', 'افتح آخر قفل قبل ما يخلص الوقت والغرفة بتهرب.']
    ]}
  };
  function rules(gameId) {
    // opened from a tile with no game named, this page looked for the rules of an
    // empty string and showed nothing. It opens on the game on the card instead, and
    // every game's rules are one tap away from the strip at the top.
    var gid = String(gameId || (window.GAME || 'nhie'));
    var r = RULES[gid];
    if (!mount('rules', T('Rules', '\u0627\u0644\u0642\u0648\u0627\u0639\u062f'))) return;
    var ar = false;
    try { ar = (typeof LANG !== 'undefined' && LANG === 'ar'); } catch (e) {}
    var pick = document.createElement('div');
    pick.className = 'rl-pick';
    Object.keys(RULES).forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rl-chip' + (k === gid ? ' on' : '');
      var lbl = RULES[k].name;
      try { if (typeof gameLabel === 'function') lbl = gameLabel(k) || lbl; } catch (e) {}
      if (ar) { try { lbl = langLookup(lbl) || RULES[k].name; } catch (e) {} }
      b.textContent = lbl;
      b.onclick = function () { rules(k); };
      pick.appendChild(b);
    });
    body.appendChild(pick);
    if (!r) {
      var miss = document.createElement('div');
      miss.className = 'lb-empty';
      miss.textContent = T('The rules for this game are not written yet. Pick another game above.', '\u0642\u0648\u0627\u0639\u062f \u0647\u0627\u0644\u0644\u0639\u0628\u0629 \u0644\u0633\u0651\u0627\u062a \u0645\u0627 \u0645\u0643\u062a\u0648\u0628\u0629. \u0627\u062e\u062a\u0627\u0631 \u0644\u0639\u0628\u0629 \u062a\u0627\u0646\u064a\u0629 \u0645\u0646 \u0641\u0648\u0642.');
      body.appendChild(miss);
      return;
    }
    var ico = '';
    try { ico = (typeof ICON !== 'undefined' && ICON[gid]) || ''; } catch (e) { ico = ''; }
    var label = r.name;
    try { if (typeof gameLabel === 'function') label = gameLabel(gid) || r.name; } catch (e) {}
    var head = document.createElement('div');
    head.className = 'rl-top';
    head.innerHTML = '<span class="rl-ico"><svg viewBox="0 0 24 24" aria-hidden="true">' + (ico || '<path d="M6 4h9l3 3v13H6z"/>') + '</svg></span>' +
      '<span><b>' + esc(ar ? r.name : label) + '</b><i>' + esc(T('how this game is played', '\u0643\u064a\u0641 \u0628\u062a\u0646\u0644\u0639\u0628 \u0647\u0627\u0644\u0644\u0639\u0628\u0629')) + '</i></span>';
    body.appendChild(head);
    (r.secs || []).forEach(function (sec) {
      var d = document.createElement('div');
      d.className = 'rl-sec';
      d.innerHTML = '<h3>' + esc(ar ? sec[2] : sec[0]) + '</h3><p>' + esc(ar ? sec[3] : sec[1]) + '</p>';
      body.appendChild(d);
    });
    var note = document.createElement('p');
    note.className = 'lb-empty';
    note.textContent = T('These rules are ours, written for this site. Nothing is copied from anyone.', '\u0647\u0627\u0644\u0642\u0648\u0627\u0639\u062f \u062a\u0628\u0639\u062a\u0646\u0627 \u0648\u0645\u0643\u062a\u0648\u0628\u0629 \u0644\u0647\u0627\u0644\u0645\u0648\u0642\u0639. \u0645\u0627 \u0641\u064a \u0634\u064a \u0645\u0646\u0642\u0648\u0644 \u0639\u0646 \u062d\u062f\u0627.');
    body.appendChild(note);
  }

  // ---- high stakes: the tables with a bet on them, and an honest empty state
  function highstakes() {
    if (!mount('highstakes', T('High stakes', '\u0627\u0644\u0631\u0647\u0627\u0646 \u0627\u0644\u0639\u0627\u0644\u064a'))) return;
    var head = document.createElement('div');
    head.className = 'hs-head';
    head.innerHTML = '<span class="hs-trophy" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v3.2a4 4 0 0 1-8 0z"/><path d="M8 5H5.6v1.4A3.4 3.4 0 0 0 9 9.8M16 5h2.4v1.4A3.4 3.4 0 0 1 15 9.8"/><path d="M12 11.4V15M8.6 20h6.8M10 20c0-2.2.8-3.4 2-3.4s2 1.2 2 3.4"/></svg></span>' +
      '<b>' + esc(T('High stakes tables', '\u0637\u0627\u0648\u0644\u0627\u062a \u0627\u0644\u0631\u0647\u0627\u0646 \u0627\u0644\u0639\u0627\u0644\u064a')) + '</b>';
    body.appendChild(head);
    var list = document.createElement('div');
    list.className = 'hs-list';
    list.innerHTML = '<p class="lb-empty">' + esc(T('Looking for the tables with a bet on them...', '\u0639\u0645 \u0646\u062f\u0648\u0631 \u0639\u0644\u0649 \u0627\u0644\u0637\u0627\u0648\u0644\u0627\u062a \u0627\u0644\u0644\u064a \u0639\u0644\u064a\u0647\u0627 \u0631\u0647\u0627\u0646...')) + '</p>';
    body.appendChild(list);
    fetch('/api/public', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (openName !== 'highstakes') return;
        var rooms = ((j && j.rooms) || []).filter(function (r) { return Number(r.stake) === 20; });
        list.innerHTML = '';
        if (rooms.length) {
          rooms.slice(0, 6).forEach(function (r) {
            var row = document.createElement('button');
            row.type = 'button';
            row.className = 'hs-row';
            row.innerHTML = '<b>' + esc(r.name || 'Room') + '</b><i>' + esc(r.gameLabel || r.game || '') + ' \u00b7 ' + Number(r.players || 0) + ' ' + esc(T('in', '\u062c\u0648\u0627')) + '</i>' +
              '<span class="hs-bet">' + esc(T('Bet', '\u0631\u0647\u0627\u0646')) + ' 20</span>';
            row.onclick = function () { close(); var cf = document.getElementById('code'); if (cf) cf.value = r.code; var jb = document.getElementById('joinBtn'); if (jb) jb.click(); };
            list.appendChild(row);
          });
          return;
        }
        var none = document.createElement('p');
        none.className = 'hs-none';
        none.textContent = T('No high stakes tables are running right now. Open one, or try these games instead.',
          '\u0645\u0627 \u0641\u064a \u0637\u0627\u0648\u0644\u0627\u062a \u0631\u0647\u0627\u0646 \u0639\u0627\u0644\u064a \u0647\u0644\u0644\u064a\u0642. \u0627\u0641\u062a\u062d \u0648\u062d\u062f\u0629\u060c \u0623\u0648 \u062c\u0631\u0651\u0628 \u0647\u0627\u0644\u0623\u0644\u0639\u0627\u0628.');
        list.appendChild(none);
        var three = document.createElement('div');
        three.className = 'hs-games';
        [['cc', 'Last Card'], ['xo', 'XO'], ['c4', '4 in a Row']].forEach(function (g) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'hs-game';
          var lbl = g[1];
          try { if (typeof gameLabel === 'function') lbl = gameLabel(g[0]) || lbl; } catch (e) {}
          b.innerHTML = '<span class="r"><svg viewBox="0 0 24 24" aria-hidden="true">' + ((typeof ICON !== 'undefined' && ICON[g[0]]) || '<path d="M6 4h9l3 3v13H6z"/>') + '</svg></span><b>' + esc(lbl) + '</b>';
          b.onclick = function () { close(); try { setGame(g[0]); } catch (e) {} try { window.scrollTo({ top: 0 }); } catch (e) {} };
          three.appendChild(b);
        });
        list.appendChild(three);
        var all = document.createElement('button');
        all.type = 'button';
        all.className = 'hs-all';
        all.textContent = T('Open a table', '\u0627\u0641\u062a\u062d \u0637\u0627\u0648\u0644\u0629');
        all.onclick = function () { close(); if (window.dhOpenCreateAs) window.dhOpenCreateAs('competition'); };
        body.appendChild(all);
      })
      .catch(function () { if (openName === 'highstakes') list.innerHTML = '<p class="lb-empty">' + esc(T('Could not read the tables just now.', '\u0645\u0627 \u0642\u062f\u0631\u0646\u0627 \u0646\u0642\u0631\u0623 \u0627\u0644\u0637\u0627\u0648\u0644\u0627\u062a \u0647\u0644\u0642.')) + '</p>'; });
  }

  // ---- competitions: the open staked rooms, in the shape of the reference
  function competitions() {
    var gname = '';
    try { var gEl = document.getElementById('dhGameName'); gname = gEl ? String(gEl.textContent || '').trim() : ''; } catch (e) {}
    if (!gname) { try { gname = (typeof gameLabel === 'function') ? gameLabel(window.GAME || 'nhie') : ''; } catch (e) { gname = ''; } }
    if (!gname) gname = T('Competitions', 'المسابقات');
    if (!mount('competitions', gname)) return;
    var G = window.GAME || 'nhie';
    try { if (G === 'cc' && S && S.state && S.state.cc && S.state.cc.plus) G = 'ccp'; } catch (e) {}
    var tab = 'new', allGames = false, bet = 0, filterOpen = false, loading = true, failed = false;
    var data = { open: [], live: [], done: [] };
    var CUP = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 4.6h14v5.9a7 7 0 0 1-14 0z" fill="#e8c46a"/><path d="M9 6H5.6v2.1A4.3 4.3 0 0 0 10 12.4M23 6h3.4v2.1A4.3 4.3 0 0 1 22 12.4" fill="none" stroke="#e8c46a" stroke-width="1.8" stroke-linecap="round"/><path d="M16 17.7v4.4M11.4 26.4h9.2M13.5 26.4c0-2.7 1.1-4.3 2.5-4.3s2.5 1.6 2.5 4.3" fill="none" stroke="#e8c46a" stroke-width="1.8" stroke-linecap="round"/></svg>';

    var bar = document.createElement('div');
    bar.className = 'cx-bar';
    bar.innerHTML = '<button type="button" class="cx-create" id="cxCreate">' + esc(T('Create', 'أنشئ')) + '<span aria-hidden="true">+</span></button>' +
      '<button type="button" class="cx-chip" id="cxAll" aria-pressed="false">' + esc(T('All games', 'كل الألعاب')) + '</button>' +
      '<button type="button" class="cx-chip cx-filter" id="cxFilter" aria-expanded="false">' + esc(T('Filter', 'فلتر')) + '</button>';
    body.appendChild(bar);

    var bets = document.createElement('div');
    bets.className = 'cx-bets hidden';
    [['0', T('Any bet', 'أي رهان')], ['5', '5'], ['20', '20']].forEach(function (b) {
      var bt = document.createElement('button');
      bt.type = 'button'; bt.setAttribute('data-bet', b[0]); bt.textContent = b[1];
      bt.onclick = function () { bet = Number(b[0]); filterOpen = true; paint(); };
      bets.appendChild(bt);
    });
    body.appendChild(bets);

    var seg = document.createElement('div');
    seg.className = 'cx-seg';
    seg.setAttribute('role', 'tablist');
    [['new', T('New', 'جديدة')], ['live', T('In progress', 'جارية')], ['done', T('Finished', 'انتهت')]].forEach(function (t) {
      var bt = document.createElement('button');
      bt.type = 'button'; bt.setAttribute('role', 'tab'); bt.setAttribute('data-tab', t[0]); bt.textContent = t[1];
      bt.onclick = function () { tab = t[0]; load(); };
      seg.appendChild(bt);
    });
    body.appendChild(seg);

    var list = document.createElement('div');
    list.className = 'cx-list';
    body.appendChild(list);
    var empty = document.createElement('div');
    empty.className = 'cx-empty hidden';
    body.appendChild(empty);

    function emptyLine() {
      if (bet) return T('Nothing with a ' + bet + ' bet right now.', 'ما في ولا مسابقة برهان ' + bet + ' هلّق.');
      if (tab === 'live') return T('Nothing is being played right now.', 'ما في شي عم ينلعب هلّق.');
      if (tab === 'done') return T('No competition has finished yet.', 'ما خلصت ولا مسابقة بعد.');
      return T('Join a competition!', 'شارك بمسابقة!');
    }
    function emptyBtn() {
      if (tab === 'live') return T('Open a table', 'افتح طاولة');
      return T('Create a competition', 'افتح مسابقة');
    }
    function when(m) {
      m = Number(m) || 0;
      if (m < 1) return T('just now', 'هلّق');
      if (m < 60) return m + T(' min ago', ' د');
      return Math.round(m / 60) + T(' h ago', ' س');
    }
    function rowFor(r) {
      var lbl = '';
      try { lbl = (typeof gameLabel === 'function') ? gameLabel(r.game) : (r.game || ''); } catch (e) { lbl = r.game || ''; }
      var el2 = document.createElement(tab === 'done' ? 'div' : 'button');
      if (tab !== 'done') el2.type = 'button';
      el2.className = 'cx-row' + (tab === 'done' ? ' cx-done' : '');
      el2.innerHTML = '<span class="cx-cup">' + CUP + '</span>' +
        '<span class="cx-main">' +
          '<b>' + esc(r.name || 'Competition') + '</b>' +
          '<span class="cx-kv"><i>' + esc(T('Entry fee', 'رسم الدخول')) + '</i>' + coin() + '<em>' + (Number(r.stake) || 0) + '</em></span>' +
          '<span class="cx-kv"><i>' + esc(T('Prize', 'الجائزة')) + '</i>' + coin() + '<em>' + (Number(r.pot) || 0) + '</em></span>' +
          '<span class="cx-meta">' + esc(lbl) + ' \u00b7 ' + (Number(r.players) || 0) + ' ' + esc(T('in', 'داخلين')) + ' \u00b7 ' + esc(when(r.mins)) + '</span>' +
        '</span>';
      if (tab !== 'done') {
        el2.onclick = function () {
          close();
          try { if (window.dhOpenJoin) window.dhOpenJoin(); } catch (e) {}
          var ji = document.getElementById('jpCode'); if (ji) ji.value = r.code;
          var jb = document.getElementById('jpGo');
          if (jb) jb.click();
          else { var lb = document.getElementById('joinBtn'); var cf = document.getElementById('code'); if (cf) cf.value = r.code; if (lb) lb.click(); }
        };
      }
      return el2;
    }
    function paint() {
      var i;
      var tabs = seg.querySelectorAll('button');
      for (i = 0; i < tabs.length; i++) {
        var on = tabs[i].getAttribute('data-tab') === tab;
        tabs[i].classList.toggle('on', on);
        tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      }
      var allBtn = document.getElementById('cxAll');
      if (allBtn) { allBtn.classList.toggle('on', allGames); allBtn.setAttribute('aria-pressed', allGames ? 'true' : 'false'); }
      var fb = document.getElementById('cxFilter');
      if (fb) { fb.classList.toggle('on', !!bet); fb.setAttribute('aria-expanded', filterOpen ? 'true' : 'false'); }
      bets.classList.toggle('hidden', !filterOpen);
      var bs = bets.querySelectorAll('button');
      for (i = 0; i < bs.length; i++) bs[i].classList.toggle('on', Number(bs[i].getAttribute('data-bet')) === bet);
      list.innerHTML = '';
      if (loading) { list.innerHTML = '<p class="cx-note">' + esc(T('Looking for competitions...', 'عم ندوّر على مسابقات...')) + '</p>'; empty.classList.add('hidden'); return; }
      if (failed) { list.innerHTML = '<p class="cx-note">' + esc(T('Could not read the competitions just now.', 'ما قدرنا نقرأ المسابقات هلّق.')) + '</p>'; empty.classList.add('hidden'); return; }
      var rows = tab === 'new' ? data.open : (tab === 'live' ? data.live : data.done);
      if (bet) rows = rows.filter(function (r) { return Number(r.stake) === bet; });
      if (!rows.length) {
        list.innerHTML = '';
        empty.classList.remove('hidden');
        empty.innerHTML = '<span class="cx-bigcup">' + CUP + '</span><b>' + esc(emptyLine()) + '</b><button type="button" class="cx-go" id="cxGo">' + esc(emptyBtn()) + '</button>';
        empty.querySelector('#cxGo').onclick = function () { close(); if (window.dhOpenCreateAs) window.dhOpenCreateAs('competition'); };
        return;
      }
      empty.classList.add('hidden');
      rows.forEach(function (r) { list.appendChild(rowFor(r)); });
    }
    function load() {
      loading = true; failed = false; paint();
      fetch('/api/competitions?game=' + encodeURIComponent(allGames ? 'all' : G), { headers: { 'cache-control': 'no-cache' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          if (openName !== 'competitions') return;
          data = { open: (j && j.open) || [], live: (j && j.live) || [], done: (j && j.done) || [] };
          loading = false; failed = !j; paint();
        })
        .catch(function () { if (openName !== 'competitions') return; loading = false; failed = true; paint(); });
    }
    document.getElementById('cxCreate').onclick = function () { close(); if (window.dhOpenCreateAs) window.dhOpenCreateAs('competition'); };
    document.getElementById('cxAll').onclick = function () { allGames = !allGames; load(); };
    document.getElementById('cxFilter').onclick = function () { filterOpen = !filterOpen; if (!filterOpen) bet = 0; paint(); };
    load();
  }

  // ---- clubs: closed until level 7
  function clubs() {
    if (!mount('clubs', T('Clubs', '\u0627\u0644\u0646\u0648\u0627\u062f\u064a'))) return;
    var level = ((storeState && storeState.level) || 0) + 1;
    var need = 7;
    var head = document.createElement('div');
    head.className = 'cl-lock';
    var pct = Math.max(0, Math.min(100, Math.round((level / need) * 100)));
    head.innerHTML = '<span class="big">' + lockGlyph() + '</span><span style="flex:1"><b>' +
      (level >= need ? esc(T('Clubs are open', '\u0627\u0644\u0646\u0648\u0627\u062f\u064a \u0645\u0641\u062a\u0648\u062d\u0629')) : esc(T('Clubs open at level 7', '\u0627\u0644\u0646\u0648\u0627\u062f\u064a \u062a\u0641\u062a\u062d \u0639\u0644\u0649 \u0645\u0633\u062a\u0648\u0649 7'))) +
      '</b><i>' + esc(T('You are level ', '\u0627\u0646\u062a \u0628\u0645\u0633\u062a\u0648\u0649 ')) + level + '</i><span class="cl-bar"><i style="width:' + pct + '%"></i></span></span>';
    body.appendChild(head);
    [['Last Card club', 'Weekly tables, your own card back', 'cards'],
     ['Tawle club', 'Backgammon nights with the regulars', 'boards'],
     ['Party club', 'Never Have I Ever and Truth or Dare rooms', 'party']].forEach(function (c) {
      var d = document.createElement('div');
      d.className = 'cl-card';
      d.innerHTML = '<span class="r"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 12h8M12 8v8"/></svg></span>' +
        '<span class="t"><b>' + esc(c[0]) + '</b><i>' + esc(c[1]) + '</i></span>' +
        '<span class="lk">' + lockGlyph() + esc(T('level 7', '\u0645\u0633\u062a\u0648\u0649 7')) + '</span>';
      body.appendChild(d);
    });
    var note = document.createElement('p');
    note.className = 'lb-empty';
    note.textContent = T('Clubs open when you reach level 7. Nothing here is for sale: you get there by playing.', '\u0627\u0644\u0646\u0648\u0627\u062f\u064a \u062a\u0641\u062a\u062d \u0644\u0645\u0627 \u062a\u0648\u0635\u0644 \u0645\u0633\u062a\u0648\u0649 7. \u0645\u0627 \u0641\u064a \u0634\u064a \u0644\u0644\u0628\u064a\u0639: \u062a\u0648\u0635\u0644\u0647\u0627 \u0628\u0627\u0644\u0644\u0639\u0628.');
    body.appendChild(note);
    tailEl.textContent = T('level ', '\u0645\u0633\u062a\u0648\u0649 ') + level;
  }

  return {
    open: function (name, arg) {
      if (name === 'leaderboard') return leaderboard(arg || 'now');
      if (name === 'store') return store();
      if (name === 'clubs') return clubs();
      if (name === 'rules') return rules(arg || '');
      if (name === 'highstakes') return highstakes();
      if (name === 'competitions') return competitions();
      return false;
    },
    close: close,
    isOpen: function () { return !!openName; }
  };
})();

// the home's top bar: settings opens the menu, the profile icon opens the account page,
// and each counter's plus takes you to where that currency is bought
(function () {
  try {
    var gear = document.getElementById('dhGear');
    if (gear) gear.onclick = function () { var m = document.getElementById('homeMenu'); if (m) m.classList.toggle('hidden'); };
    var prof = document.getElementById('dhProf');
    if (prof) prof.onclick = function () { var c = document.getElementById('dhChip'); if (c) c.click(); };
    var coins = document.getElementById('dhCoins');
    if (coins) coins.onclick = function () { var s = document.getElementById('dhTStore'); if (s) s.click(); };
    var tok = document.getElementById('dhTok');
    if (tok) tok.onclick = function () { var s = document.getElementById('dhTStore'); if (s) s.click(); };
  } catch (e) {}
})();

// ---- the wallet: the level bar on the home, and the gift sheet in a room
(function () {
  var GIFT_LABEL = { manoushe: 'Manoushe', knefeh: 'Knefeh', tabbouleh: 'Tabbouleh', cedar: 'Cedar', raouche: 'Raouche', baalbek: 'Baalbek', taxi: 'Taxi', sticker: 'Sticker' };
  var GIFT_LABEL_AR = { manoushe: 'منقوشة', knefeh: 'كنافة', tabbouleh: 'تبولة', cedar: 'أرزة', raouche: 'روشة', baalbek: 'بعلبك', taxi: 'تكسي', sticker: 'ستيكر' };
  var GIFT_ART = {"manoushe": "<circle cx=\"12\" cy=\"12\" r=\"8\"/><circle cx=\"9.6\" cy=\"10.2\" r=\".7\"/><circle cx=\"14.4\" cy=\"10.2\" r=\".7\"/><circle cx=\"12\" cy=\"14\" r=\".7\"/><path d=\"M7 16.6c3 1.6 7 1.6 10 0\"/>", "knefeh": "<path d=\"M4.2 13.4h15.6a7.8 7.8 0 0 1-15.6 0z\"/><path d=\"M7 13.4c1.2-1.6 2.4-1.6 3.6 0M11.2 13.4c1.2-1.6 2.4-1.6 3.6 0\"/><path d=\"M9.4 7.6c0-1 1.2-1.4 1.2-2.4M13.4 7.6c0-1 1.2-1.4 1.2-2.4\"/>", "tabbouleh": "<path d=\"M4 12.4h16a8 8 0 0 1-16 0z\"/><path d=\"M8.4 9.6c.6-1.6 2-2.6 3.6-2.6s3 1 3.6 2.6\"/><path d=\"M12 7V5\"/><path d=\"M9.6 7.4 8.2 6M14.4 7.4 15.8 6\"/>", "cedar": "<path d=\"M12 4.2c2.4 2.2 3.8 4.2 3.8 6 0 1.2-.7 2-1.7 2.4 1.6.6 2.6 1.7 2.6 3 0 1.7-1.9 3-4.7 3s-4.7-1.3-4.7-3c0-1.3 1-2.4 2.6-3-1-.4-1.7-1.2-1.7-2.4 0-1.8 1.4-3.8 3.8-6z\"/><path d=\"M12 18.6V21\"/>", "raouche": "<path d=\"M4.4 19.4V13a7.6 7.6 0 0 1 15.2 0v6.4\"/><path d=\"M9.4 19.4v-5.2a2.6 2.6 0 0 1 5.2 0v5.2\"/><path d=\"M3 21h18\"/>", "baalbek": "<path d=\"M4 9.6h16\"/><path d=\"M4.4 9.6V20M9.2 9.6V20M14.8 9.6V20M19.6 9.6V20\"/><path d=\"M3.4 20h17.2\"/><path d=\"M6.6 9.6c1.2-2 3-3 5.4-3s4.2 1 5.4 3\"/>", "taxi": "<path d=\"M4.6 16.4v-3l1.8-4.2h11.2l1.8 4.2v3z\"/><path d=\"M6.4 9.2h11.2\"/><circle cx=\"8\" cy=\"17.6\" r=\"1.6\"/><circle cx=\"16\" cy=\"17.6\" r=\"1.6\"/><path d=\"M10.4 6.2h3.2\"/>", "sticker": "<rect x=\"4.4\" y=\"4.4\" width=\"15.2\" height=\"15.2\" rx=\"4\"/><path d=\"M12 8.2l1.4 2.9 3.2.4-2.3 2.2.6 3.1-2.9-1.5-2.9 1.5.6-3.1-2.3-2.2 3.2-.4z\"/>"};
  var wallet = null;
  function loadWallet() {
    return fetch('/api/tokens', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.ok) wallet = j; return wallet; })
      .catch(function () { return null; });
  }
  function paintLevel() {
    if (!wallet) return;
    var fill = document.getElementById('dhLvlFill'), pct = document.getElementById('dhLvlPct');
    if (fill) fill.style.width = Math.max(2, wallet.levelPct || 0) + '%';
    if (pct) pct.textContent = ccT('LV ', '\u0645\u0633\u062a\u0648\u0649 ') + ((wallet.level || 0) + 1) + ' · ' + (wallet.levelPct || 0) + '%';
    var tn = document.getElementById('dhTokN');
    if (tn) tn.textContent = String(wallet.tokens || 0);
  }
  loadWallet().then(paintLevel);
  window.dhWallet = loadWallet;
  setInterval(function () { loadWallet().then(paintLevel); }, 60000);

  // the gift sheet: who is at the table, what a gift costs, and what is left after it
  var sheet = null;
  function close() { if (sheet) sheet.classList.add('hidden'); }
  function seatName(p) { return (p && (p.name || p.botName)) || 'the other seat'; }
  function others() {
    var st = (window.S && S.state) || {};
    var list = (st.players || []).filter(function (p) { return p && p.id !== S.playerId; });
    return list;
  }
  function build() {
    if (sheet) return sheet;
    sheet = document.createElement('div');
    sheet.id = 'giftSheet';
    sheet.className = 'hidden';
    sheet.innerHTML = '<div class="gs-card"><div class="gs-h"><b id="gsTitle">Send a gift</b><span id="gsBal"></span>' +
      '<button class="gs-x" id="gsX" type="button" aria-label="Close">\u00d7</button></div>' +
      '<div class="gs-grid" id="gsGrid"></div><p class="gs-note" id="gsNote"></p></div>';
    document.body.appendChild(sheet);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
    sheet.querySelector('#gsX').onclick = close;
    return sheet;
  }
  function paint() {
    var b = build();
    var who = others();
    var title = b.querySelector('#gsTitle'), bal = b.querySelector('#gsBal'), grid = b.querySelector('#gsGrid'), note = b.querySelector('#gsNote');
    var ar = (typeof LANG !== 'undefined' && LANG === 'ar');
    title.textContent = who.length ? ((ar ? 'أرسل هدية لـ ' : 'Send a gift to ') + seatName(who[0])) : (ar ? 'أرسل هدية' : 'Send a gift');
    bal.textContent = (wallet ? wallet.tokens : 0) + (ar ? ' توكن' : ' tokens');
    var prices = (wallet && wallet.prices) || {};
    grid.innerHTML = Object.keys(GIFT_LABEL).map(function (k) {
      var price = prices[k] || 0;
      var off = !who.length || !wallet || wallet.tokens < price;
      var art = '<svg class="gs-ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (GIFT_ART[k] || '') + '</svg>';
      return '<button class="gs-g" type="button" data-gift="' + k + '"' + (off ? ' disabled' : '') + '>' +
        art + '<span>' + (ar ? GIFT_LABEL_AR[k] : GIFT_LABEL[k]) + '</span><em>' + price + '</em></button>';
    }).join('');
    note.textContent = !who.length
      ? (ar ? 'ما في حدا غيرك بالغرفة بعد.' : 'Nobody else is at the table yet.')
      : (ar ? 'التوكن بتكسّبه باللعب. كل هدية بتنخصم من رصيدك.' : 'Tokens are earned by playing. A gift comes out of your balance.');
    Array.prototype.forEach.call(grid.querySelectorAll('[data-gift]'), function (el) {
      el.onclick = function () { send(el.getAttribute('data-gift')); };
    });
  }
  function send(key) {
    var who = others();
    if (!who.length) return;
    var price = (wallet && wallet.prices && wallet.prices[key]) || 0;
    if (!wallet || wallet.tokens < price) return;
    fetch('/api/gift/send', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ gift: key, to: who[0].id, game: (window.S && S.roomGame) || null })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (res.ok && res.j && res.j.ok) {
          wallet.tokens = res.j.tokens;
          paintLevel(); paint();
          var note = sheet && sheet.querySelector('#gsNote');
          if (note) note.textContent = (GIFT_LABEL[key] || key) + ' sent to ' + seatName(who[0]) + '. ' + res.j.tokens + ' tokens left.';
        } else {
          var n2 = sheet && sheet.querySelector('#gsNote');
          if (n2) n2.textContent = (res.j && res.j.error) || 'The gift did not go through.';
        }
      }).catch(function () {});
  }
  function open() { loadWallet().then(function () { paint(); sheet.classList.remove('hidden'); }); }
  window.dhGiftSheet = open;
  var gb = document.getElementById('ccGift');
  if (gb) { gb.style.display = ''; gb.onclick = function (ev) { ev.preventDefault(); open(); }; }
})();

// ---- the featured card: a header with the countdown, a prize panel you can page through,
// and a swipe that moves to the next game, the way his page does
(function () {
  var ORDER = ['cc', 'ludo', 'sl', 'c4', 'xo', 'nhie', 'tod', 'hang', 'odd', 'ihj'];
  // the bet is symmetric: what a win pays is exactly what a loss costs. One bet is
  // shown at a time, and the arrows walk between the two.
  // the bets and the xp come from one table per game, fetched from the server, so the card
  // can never offer a level its own game does not run or promise xp its game does not pay
  var ECO = null;
  var stake = 20;
  try { stake = Number(localStorage.getItem('fingers-stake')) === 5 ? 5 : 20; } catch (e) { stake = 20; }
  function gameKey() { return String(window.GAME || 'nhie').toLowerCase(); }
  function row() {
    var g = gameKey();
    var r = (ECO && ECO[g]) ? ECO[g] : null;
    if (r) return { bets: (r.bets || []).slice(), xp: Number(r.xp) || 0 };
    // until the table lands, keep the two levels the build has always had
    return { bets: [5, 20], xp: 0 };
  }
  function levels() { var b = row().bets.filter(function (v) { return Number(v) > 0; }); return b.length ? b : [5, 20]; }
  function hasBet() { return row().bets.filter(function (v) { return Number(v) > 0; }).length > 0; }
  function paintStake() {
    var t = document.getElementById('dhPrTitle'), c = document.getElementById('dhPrCoins'), l = document.getElementById('dhPrLose');
    var prev = document.getElementById('dhPrPrev'), next = document.getElementById('dhPrNext');
    if (!hasBet()) {
      if (t) t.textContent = ccT('No bet', '\u0628\u0644\u0627 \u0631\u0647\u0627\u0646');
      if (c) c.textContent = '\u2014';
      if (l) l.textContent = '\u2014';
    } else {
      if (t) t.textContent = ccT('Bet ' + stake, '\u0631\u0647\u0627\u0646 ' + stake);
      if (c) c.textContent = '+' + stake;
      if (l) l.textContent = '\u2212' + stake;
    }
    var many = hasBet() && levels().length > 1;
    if (prev) { prev.classList.toggle('off', !many); prev.setAttribute('aria-disabled', many ? 'false' : 'true'); }
    if (next) { next.classList.toggle('off', !many); next.setAttribute('aria-disabled', many ? 'false' : 'true'); }
    note();
  }
  function setStake(v) {
    var lv = levels();
    if (!hasBet()) { stake = 0; }
    else if (lv.indexOf(Number(v)) > -1) stake = Number(v);
    else stake = lv[0];
    try { localStorage.setItem('fingers-stake', String(stake)); } catch (err) {}
    paintStake();
  }
  // the card moved to another game: the levels it offers move with it
  function syncGame() {
    var lv = levels();
    if (!hasBet()) stake = 0;
    else if (lv.indexOf(stake) === -1) stake = lv[0];
    paintStake();
  }
  window.dhStake = function () { return hasBet() ? stake : 0; };
  window.dhStakeFlip = function () {
    var lv = levels();
    if (lv.length < 2) return;
    var at = lv.indexOf(stake);
    setStake(lv[(at + 1) % lv.length]);
  };
  window.dhStakeSync = syncGame;
  function paintTier() { paintStake(); }
  function note() {
    var n = document.getElementById('dhPrNote');
    if (!n) return;
    var nm = '';
    try { nm = (typeof gameLabel === 'function') ? gameLabel(gameKey()) : ''; } catch (e) { nm = ''; }
    var xp = row().xp;
    if (!hasBet()) {
      n.textContent = ccT((nm || 'This game') + ' is played together, so there is no bet on it. Finishing it is worth ' + xp + ' XP.',
        '\u0647\u0627\u0644\u0644\u0639\u0628\u0629 \u0645\u0639 \u0628\u0639\u0636\u060c \u0641\u0645\u0627 \u0641\u064a \u0631\u0647\u0627\u0646. \u0627\u0644\u0641\u0648\u0632 \u0628\u0647\u0627 ' + xp + ' \u0646\u0642\u0637\u0629.');
      return;
    }
    n.textContent = ccT('Win +' + stake + ' or lose \u2212' + stake + '. A win in ' + (nm || 'this game') + ' is worth ' + xp + ' XP. Nothing here is bought with money.',
      '\u0628\u062a\u0631\u0628\u062d +' + stake + ' \u0623\u0648 \u0628\u062a\u062e\u0633\u0631 \u2212' + stake + '\u060c \u0648\u0627\u0644\u0641\u0648\u0632 ' + xp + ' \u0646\u0642\u0637\u0629. \u0648\u0645\u0627 \u0641\u064a \u0634\u064a \u0647\u0648\u0646 \u0645\u0628\u064a\u0639 \u0628\u0645\u0635\u0627\u0631\u064a.');
  }
  var prev = document.getElementById('dhPrPrev'), next = document.getElementById('dhPrNext'), info = document.getElementById('dhPrInfo');
  var info = document.getElementById('dhPrInfo');
  if (info) info.onclick = function (e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    var n = document.getElementById('dhPrNote');
    if (n) n.classList.toggle('hidden');
  };
  if (prev) prev.onclick = function (e) { e.stopPropagation(); if (window.dhStakeFlip) window.dhStakeFlip(); };
  if (next) next.onclick = function (e) { e.stopPropagation(); if (window.dhStakeFlip) window.dhStakeFlip(); };
  paintTier();
  fetch('/api/economy', { headers: { 'cache-control': 'no-cache' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (j && j.games) { ECO = j.games; try { syncGame(); } catch (e) {} } })
    .catch(function () {});
  ['dhPaintCard', 'paintCardNow'].forEach(function (n) {
    var f = window[n];
    if (typeof f === 'function') {
      window[n] = function () { var r = f.apply(this, arguments); try { syncGame(); } catch (e) {} return r; };
    }
  });
  try {
    var cardTitle = document.getElementById('dhGameName');
    if (cardTitle && typeof MutationObserver !== 'undefined') {
      new MutationObserver(function () { try { syncGame(); } catch (e) {} }).observe(cardTitle, { childList: true, characterData: true, subtree: true });
    }
  } catch (e) {}
  // the card's own countdown, the same clock the banner carries
  var clock = document.getElementById('dhClock'), cd = document.getElementById('dhCd');
  if (clock && cd) {
    var push = function () { cd.textContent = String(clock.textContent || '--:--:--'); };
    push();
    new MutationObserver(push).observe(clock, { childList: true, characterData: true, subtree: true });
  }
  // a sideways swipe on the card moves to the next game
  var cardEl = document.getElementById('dhCard');
  if (cardEl) {
    var x0 = null, y0 = null;
    cardEl.addEventListener('touchstart', function (e) {
      if (!e.touches || !e.touches.length) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    }, { passive: true });
    cardEl.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var t = (e.changedTouches && e.changedTouches[0]) || null;
      if (!t) { x0 = null; return; }
      var dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Math.abs(dx) < 46 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      var cur = ORDER.indexOf(window.GAME || 'nhie');
      if (cur < 0) cur = 0;
      var nxt = (cur + (dx < 0 ? 1 : ORDER.length - 1)) % ORDER.length;
      window.GAME = ORDER[nxt];
      try { if (typeof window.paintCardNow === 'function') window.paintCardNow(); } catch (e2) {}
      try { var ev = new Event('resize'); window.dispatchEvent(ev); } catch (e3) {}
      try { if (window.dhPaintCard) window.dhPaintCard(); } catch (e4) {}
    }, { passive: true });
  }
})();

/* ---- design build: the drawn backdrops.
   Real places, drawn from photographs of them. The Raouche pair follows the true shape:
   a broad flat-topped stack with a wide arch cut through its base, and the narrow spire
   standing off to its right. The form is modelled with light, not outlined: the moon side
   warms, the far side falls to black, and the arch bounces light off the water behind it.
   No photograph is embedded and nothing is traced off a file. ---- */
(function () {
  var DARK = '#04120c';

  // one rock, lit from the moon side. opts: warm (moon side), dark, arch (water colour), id
  function rock(path, archPath, id, o) {
    var g = 'rkG' + id, cl = 'rkC' + id, m = 'rkM' + id;
    var s = '<defs>' +
      '<linearGradient id="' + g + '" x1="0.92" y1="0.05" x2="0.18" y2="0.95">' +
        '<stop offset="0" stop-color="' + o.warm + '"/><stop offset="0.34" stop-color="' + o.mid + '"/>' +
        '<stop offset="0.72" stop-color="' + o.dark + '"/><stop offset="1" stop-color="' + o.dark + '"/></linearGradient>' +
      '<clipPath id="' + cl + '"><path clip-rule="evenodd" d="' + path + (archPath ? ' ' + archPath : '') + '"/></clipPath>' +
      '<radialGradient id="' + m + '"><stop offset="0" stop-color="#8d8563" stop-opacity="0.16"/><stop offset="1" stop-color="#8d8563" stop-opacity="0"/></radialGradient>' +
      '</defs>';
    s += '<path fill="url(#' + g + ')" fill-rule="evenodd" d="' + path + (archPath ? ' ' + archPath : '') + '"/>';
    return { svg: s, clip: cl, mottle: m };
  }

  function stacks(x, baseY, W, o) {
    var H = W * 0.80;
    var big = 'M' + x + ' ' + baseY +
      ' C' + (x - W * 0.04) + ' ' + (baseY - H * 0.30) + ' ' + (x + W * 0.02) + ' ' + (baseY - H * 0.62) + ' ' + (x + W * 0.13) + ' ' + (baseY - H * 0.80) +
      ' C' + (x + W * 0.22) + ' ' + (baseY - H * 0.93) + ' ' + (x + W * 0.40) + ' ' + (baseY - H * 0.99) + ' ' + (x + W * 0.56) + ' ' + (baseY - H * 0.97) +
      ' C' + (x + W * 0.74) + ' ' + (baseY - H * 0.95) + ' ' + (x + W * 0.86) + ' ' + (baseY - H * 0.80) + ' ' + (x + W * 0.90) + ' ' + (baseY - H * 0.58) +
      ' C' + (x + W * 0.95) + ' ' + (baseY - H * 0.34) + ' ' + (x + W * 1.00) + ' ' + (baseY - H * 0.12) + ' ' + (x + W * 0.97) + ' ' + baseY + ' Z';
    var ax0 = x + W * 0.48, ax1 = x + W * 0.88, ah = H * 0.34;
    var arch = 'M' + ax0 + ' ' + baseY +
      ' L' + ax0 + ' ' + (baseY - ah * 0.55) +
      ' C' + ax0 + ' ' + (baseY - ah * 0.92) + ' ' + (ax0 + (ax1 - ax0) * 0.22) + ' ' + (baseY - ah) + ' ' + ((ax0 + ax1) / 2) + ' ' + (baseY - ah) +
      ' C' + (ax1 - (ax1 - ax0) * 0.22) + ' ' + (baseY - ah) + ' ' + ax1 + ' ' + (baseY - ah * 0.92) + ' ' + ax1 + ' ' + (baseY - ah * 0.55) +
      ' L' + ax1 + ' ' + baseY + ' Z';
    var sx = x + W * 1.26, sw = W * 0.46, sh = H * 0.70;
    var small = 'M' + sx + ' ' + baseY +
      ' C' + (sx - sw * 0.08) + ' ' + (baseY - sh * 0.40) + ' ' + (sx + sw * 0.04) + ' ' + (baseY - sh * 0.70) + ' ' + (sx + sw * 0.20) + ' ' + (baseY - sh * 0.86) +
      ' C' + (sx + sw * 0.34) + ' ' + (baseY - sh * 0.98) + ' ' + (sx + sw * 0.60) + ' ' + (baseY - sh * 0.99) + ' ' + (sx + sw * 0.70) + ' ' + (baseY - sh * 0.86) +
      ' C' + (sx + sw * 0.86) + ' ' + (baseY - sh * 0.68) + ' ' + (sx + sw * 0.94) + ' ' + (baseY - sh * 0.36) + ' ' + (sx + sw * 1.00) + ' ' + baseY + ' Z';

    var A = rock(big, arch, 'A' + o.tag, o), B = rock(small, '', 'B' + o.tag, o);
    var out = A.svg + B.svg;

    // limestone mottling, inside the silhouette only
    var mot = '';
    [[0.30, 0.72, 0.26], [0.58, 0.52, 0.20], [0.22, 0.40, 0.17], [0.72, 0.78, 0.22]].forEach(function (p) {
      mot += '<ellipse cx="' + (x + W * p[0]).toFixed(1) + '" cy="' + (baseY - H * p[1]).toFixed(1) +
        '" rx="' + (W * p[2]).toFixed(1) + '" ry="' + (W * p[2] * 0.62).toFixed(1) + '" fill="url(#' + A.mottle + ')"/>';
    });
    mot += '<ellipse cx="' + (sx + sw * 0.5).toFixed(1) + '" cy="' + (baseY - sh * 0.55).toFixed(1) +
      '" rx="' + (sw * 0.34).toFixed(1) + '" ry="' + (sw * 0.26).toFixed(1) + '" fill="url(#' + B.mottle + ')"/>';
    out += '<g clip-path="url(#' + A.clip + ')">' + mot + '</g>';

    // the water seen through the arch, and the inner wall that bounces its light
    out += '<path fill="' + o.arch + '" d="' + arch + '"/>';
    out += '<g clip-path="url(#' + A.clip + ')"><path fill="none" stroke="' + o.bounce + '" stroke-width="' + (W * 0.030).toFixed(1) +
      '" stroke-opacity="0.30" d="' + arch + '"/></g>';

    // a broken glint on the top edge only, never a border
    out += '<g clip-path="url(#' + A.clip + ')">' +
      '<path fill="none" stroke="' + o.top + '" stroke-width="' + (W * 0.022).toFixed(1) + '" stroke-opacity="0.5" stroke-linecap="round" ' +
      'd="M' + (x + W * 0.16).toFixed(1) + ' ' + (baseY - H * 0.82).toFixed(1) +
      ' C' + (x + W * 0.26).toFixed(1) + ' ' + (baseY - H * 0.94).toFixed(1) + ' ' + (x + W * 0.42).toFixed(1) + ' ' + (baseY - H * 0.98).toFixed(1) + ' ' + (x + W * 0.56).toFixed(1) + ' ' + (baseY - H * 0.96).toFixed(1) +
      ' M' + (x + W * 0.66).toFixed(1) + ' ' + (baseY - H * 0.94).toFixed(1) +
      ' C' + (x + W * 0.76).toFixed(1) + ' ' + (baseY - H * 0.88).toFixed(1) + ' ' + (x + W * 0.84).toFixed(1) + ' ' + (baseY - H * 0.76).toFixed(1) + ' ' + (x + W * 0.88).toFixed(1) + ' ' + (baseY - H * 0.60).toFixed(1) + '"/></g>';

    // foam where the water meets the stone
    out += '<g stroke="' + o.foam + '" fill="none" stroke-linecap="round" opacity="0.55">' +
      '<path stroke-width="' + (W * 0.026).toFixed(1) + '" d="M' + (x - W * 0.10).toFixed(1) + ' ' + (baseY + W * 0.02).toFixed(1) +
      ' q' + (W * 0.30).toFixed(1) + ' ' + (-W * 0.045).toFixed(1) + ' ' + (W * 0.58).toFixed(1) + ' 0"/>' +
      '<path stroke-width="' + (W * 0.018).toFixed(1) + '" stroke-opacity="0.6" d="M' + (x + W * 0.62).toFixed(1) + ' ' + (baseY + W * 0.03).toFixed(1) +
      ' q' + (W * 0.20).toFixed(1) + ' ' + (-W * 0.03).toFixed(1) + ' ' + (W * 0.40).toFixed(1) + ' 0"/>' +
      '<path stroke-width="' + (W * 0.020).toFixed(1) + '" d="M' + (sx - sw * 0.24).toFixed(1) + ' ' + (baseY + W * 0.02).toFixed(1) +
      ' q' + (sw * 0.34).toFixed(1) + ' ' + (-W * 0.035).toFixed(1) + ' ' + (sw * 0.62).toFixed(1) + ' 0"/></g>';
    return out;
  }
  window.fgStacks = stacks;

  // the Corniche: a low cluster of warm window light, not an even dotted line
  function shoreGlow(x0, x1, y, w, seed) {
    var s = '';
    // three low banks of light, unevenly placed, each with its own soft halo
    var banks = [0.16, 0.47, 0.80];
    banks.forEach(function (t, i) {
      var x = x0 + (x1 - x0) * t;
      s += '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="' + (w * (0.07 + i * 0.015)).toFixed(1) +
        '" ry="' + (w * 0.032).toFixed(1) + '" fill="url(#shG' + seed + ')"/>';
    });
    for (var j = 0; j < 9; j++) {
      var t2 = (j + 0.5) / 9;
      var x2 = x0 + (x1 - x0) * t2 + Math.sin(j * 4.7 + seed) * w * 0.018;
      var big = j % 3 === 1;
      s += '<circle cx="' + x2.toFixed(1) + '" cy="' + (y + Math.sin(j * 2.9 + seed) * w * 0.008).toFixed(1) +
        '" r="' + (w * (big ? 0.0075 : 0.0045)).toFixed(2) +
        '" fill="#ffd79a" opacity="' + (0.35 + ((Math.sin(j * 2.3) + 1) / 2) * 0.45).toFixed(2) + '"/>';
    }
    return s;
  }
  window.fgShoreGlow = shoreGlow;

  function rnd(n) { var v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

  function build() {
    var w = Math.max(window.innerWidth || 390, 320), h = Math.max(window.innerHeight || 844, 480);
    var moonX = w * 0.755, moonY = h * 0.10, moonR = Math.min(w, h) * 0.020;
    var seaY = h * 0.615;
    var stars = '';
    for (var i = 0; i < 22; i++) {
      stars += '<circle cx="' + (rnd(i + 1) * w).toFixed(1) + '" cy="' + (rnd(i + 40) * h * 0.38).toFixed(1) +
        '" r="' + (0.7 + rnd(i + 80) * 0.9).toFixed(1) + '" fill="#e8e2cf" opacity="' + (0.10 + rnd(i + 120) * 0.20).toFixed(2) + '"/>';
    }
    var ridge = 'M0 ' + (h * 0.505) + ' L' + (w * 0.12) + ' ' + (h * 0.452) + ' L' + (w * 0.22) + ' ' + (h * 0.487) +
      ' L' + (w * 0.34) + ' ' + (h * 0.408) + ' L' + (w * 0.46) + ' ' + (h * 0.470) + ' L' + (w * 0.58) + ' ' + (h * 0.430) +
      ' L' + (w * 0.71) + ' ' + (h * 0.478) + ' L' + (w * 0.84) + ' ' + (h * 0.436) + ' L' + w + ' ' + (h * 0.482) + ' V' + seaY + ' H0 Z';
    var W = Math.min(w * 0.105, h * 0.165);
    var rockX = w * 0.055, baseY = seaY + h * 0.035;
    var st = stacks(rockX, baseY, W, {
      warm: '#5d5540', mid: '#1b2a1e', dark: DARK, arch: '#27604a', bounce: '#7cc39f',
      top: '#efe2bd', foam: '#cfe6d6', tag: 'S'
    });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
        '<linearGradient id="fgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#040c09"/><stop offset="0.58" stop-color="#0b2419"/><stop offset="1" stop-color="#1c5238"/></linearGradient>' +
        '<linearGradient id="fgSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c5238"/><stop offset="0.30" stop-color="#164734"/><stop offset="1" stop-color="#05120c"/></linearGradient>' +
        '<radialGradient id="fgMoon"><stop offset="0" stop-color="#fff6d8" stop-opacity="0.95"/><stop offset="0.55" stop-color="#ffeec2" stop-opacity="0.5"/><stop offset="1" stop-color="#ffeec2" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="fgHalo"><stop offset="0" stop-color="#ffe6a8" stop-opacity="0.20"/><stop offset="1" stop-color="#ffe6a8" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="fgRefl"><stop offset="0" stop-color="#ffe0a0" stop-opacity="0.26"/><stop offset="1" stop-color="#ffe0a0" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="fgCity" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf8a" stop-opacity="0"/><stop offset="0.55" stop-color="#ffcf8a" stop-opacity="0.16"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></linearGradient>' +
        '<radialGradient id="shGS"><stop offset="0" stop-color="#ffcf8a" stop-opacity="0.30"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="fgFoot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#04100b" stop-opacity="0"/><stop offset="1" stop-color="#04100b" stop-opacity="0.92"/></linearGradient>' +
        '<filter id="fgGrain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>' +
      '</defs>' +
      '<rect width="' + w + '" height="' + h + '" fill="url(#fgSky)"/>' + stars +
      '<circle cx="' + moonX + '" cy="' + moonY + '" r="' + (moonR * 7) + '" fill="url(#fgHalo)"/>' +
      '<circle cx="' + moonX + '" cy="' + moonY + '" r="' + (moonR * 2.2) + '" fill="url(#fgMoon)"/>' +
      '<path d="' + ridge + '" fill="#0a2118" opacity="0.9"/>' +
      '<rect x="0" y="' + seaY + '" width="' + w + '" height="' + (h - seaY) + '" fill="url(#fgSea)"/>' +
      '<rect x="0" y="' + (seaY - h * 0.055) + '" width="' + w + '" height="' + (h * 0.11) + '" fill="url(#fgCity)"/>' +
      '<ellipse cx="' + moonX + '" cy="' + (seaY + h * 0.17) + '" rx="' + (w * 0.13) + '" ry="' + (h * 0.17) + '" fill="url(#fgRefl)"/>' +
      st + shoreGlow(w * 0.42, w * 0.96, seaY + h * 0.004, w, 3) +
      '<rect x="0" y="' + (h * 0.74) + '" width="' + w + '" height="' + (h * 0.26) + '" fill="url(#fgFoot)"/>' +
      '<rect width="' + w + '" height="' + h + '" filter="url(#fgGrain)" opacity="0.05"/>' +
      '</svg>';
  }

  function paint() {
    var box = document.getElementById('fgScene');
    if (!box) return;
    box.innerHTML = build();
    box.setAttribute('data-scene', 'home');
  }
  window.fgScene = paint;
  var t = null;
  window.addEventListener('resize', function () { if (t) clearTimeout(t); t = setTimeout(paint, 200); });
  function boot() { paint(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- the postcard band under the shortcut row: the same rocks at phone scale ---- */
(function () {
  function art(w, h) {
    var seaY = h * 0.62;
    var moonX = w * 0.815, moonY = h * 0.20, moonR = Math.min(w, h) * 0.075;
    var W = Math.min(h * 0.60, w * 0.185);
    var rockX = w * 0.10, baseY = seaY + h * 0.03;
    var out = [];
    out.push('<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">');
    out.push('<defs>' +
      '<linearGradient id="poSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d2b20"/><stop offset="0.62" stop-color="#1b5440"/><stop offset="1" stop-color="#2a7556"/></linearGradient>' +
      '<linearGradient id="poSea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a7556"/><stop offset="0.42" stop-color="#1a5238"/><stop offset="1" stop-color="#0a2019"/></linearGradient>' +
      '<radialGradient id="poMoon"><stop offset="0" stop-color="#fff6d8" stop-opacity="0.98"/><stop offset="0.6" stop-color="#ffeec2" stop-opacity="0.5"/><stop offset="1" stop-color="#ffeec2" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="poHalo"><stop offset="0" stop-color="#ffe6a8" stop-opacity="0.26"/><stop offset="1" stop-color="#ffe6a8" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="poRefl"><stop offset="0" stop-color="#ffe0a0" stop-opacity="0.30"/><stop offset="1" stop-color="#ffe0a0" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="poCity" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf8a" stop-opacity="0"/><stop offset="0.5" stop-color="#ffcf8a" stop-opacity="0.18"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="shGP"><stop offset="0" stop-color="#ffcf8a" stop-opacity="0.32"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></radialGradient>' +
      '<filter id="poGrain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>' +
      '</defs>');
    out.push('<rect width="' + w + '" height="' + h + '" fill="url(#poSky)"/>');
    out.push('<circle cx="' + moonX.toFixed(1) + '" cy="' + moonY.toFixed(1) + '" r="' + (moonR * 3.0).toFixed(1) + '" fill="url(#poHalo)"/>');
    out.push('<circle cx="' + moonX.toFixed(1) + '" cy="' + moonY.toFixed(1) + '" r="' + moonR.toFixed(1) + '" fill="url(#poMoon)"/>');
    out.push('<path d="M0 ' + (h * 0.44).toFixed(1) + ' L' + (w * 0.14).toFixed(1) + ' ' + (h * 0.34).toFixed(1) +
      ' L' + (w * 0.28).toFixed(1) + ' ' + (h * 0.42).toFixed(1) + ' L' + (w * 0.44).toFixed(1) + ' ' + (h * 0.33).toFixed(1) +
      ' L' + (w * 0.60).toFixed(1) + ' ' + (h * 0.42).toFixed(1) + ' L' + (w * 0.78).toFixed(1) + ' ' + (h * 0.36).toFixed(1) +
      ' L' + w + ' ' + (h * 0.43).toFixed(1) + ' V' + seaY.toFixed(1) + ' H0 Z" fill="#123c2b" opacity="0.85"/>');
    out.push('<rect x="0" y="' + seaY.toFixed(1) + '" width="' + w + '" height="' + (h - seaY).toFixed(1) + '" fill="url(#poSea)"/>');
    out.push('<rect x="0" y="' + (seaY - h * 0.10).toFixed(1) + '" width="' + w + '" height="' + (h * 0.20).toFixed(1) + '" fill="url(#poCity)"/>');
    out.push('<ellipse cx="' + moonX.toFixed(1) + '" cy="' + (seaY + (h - seaY) * 0.55).toFixed(1) + '" rx="' + (w * 0.11).toFixed(1) + '" ry="' + ((h - seaY) * 0.75).toFixed(1) + '" fill="url(#poRefl)"/>');
    out.push(window.fgShoreGlow(w * 0.55, w * 0.99, seaY + h * 0.008, w, 7));
    out.push(window.fgStacks(rockX, baseY, W, {
      warm: '#6b6146', mid: '#1d2d20', dark: '#04120c', arch: '#27604a', bounce: '#7cc39f',
      top: '#efe2bd', foam: '#d6ead9', tag: 'P'
    }));
    out.push('<rect width="' + w + '" height="' + h + '" filter="url(#poGrain)" opacity="0.06"/>');
    out.push('</svg>');
    return out.join('');
  }
  function draw() {
    var box = document.getElementById('dhPost'); if (!box) return;
    var w = Math.round(box.clientWidth || box.offsetWidth || 354);
    var h = Math.round(box.clientHeight || box.offsetHeight || 88);
    box.innerHTML = art(w, h);
  }
  window.fgPost = draw;
  var t = null;
  window.addEventListener('resize', function () { if (t) clearTimeout(t); t = setTimeout(draw, 200); });
  function boot() { draw(); setTimeout(draw, 1200); setTimeout(draw, 3000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* the place the page is wearing. A link can name one, otherwise every load picks a
   different landmark from the list, so the splash and the home are never the same
   view twice. The credit line follows whichever place was picked. */
(function () {
  function list() { return (window.FG_PLACES && window.FG_PLACES.length) ? window.FG_PLACES : [{ id: 'raouche', en: 'Raouche Rocks', ar: '\u0635\u062e\u0631\u0629 \u0627\u0644\u0631\u0648\u0634\u0629', credit: 'Raouch\u00e9 photograph by Vyacheslav Argenberg, CC BY 4.0, via Wikimedia Commons.' }]; }
  function byId(id) { var L = list(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function pick() {
    var L = list(), p = null;
    try {
      var q = new URLSearchParams(location.search).get('place');
      if (q) p = byId(q);
      if (!p) p = L[Math.floor(Math.random() * L.length)];
      localStorage.setItem('fingers-place', p.id);
    } catch (e) { p = p || L[0]; }
    return p || L[0];
  }
  function apply() {
    var p = pick();
    document.body.setAttribute('data-place', p.id);
    // every surface paints this same file as its own background: one image per page,
    // and nothing from the page underneath can ever show through a sheet
    try { document.documentElement.style.setProperty('--place-scene', 'url(/scene-' + p.id + '.jpg)'); } catch (e) {}
    var ar = document.documentElement.getAttribute('lang') === 'ar' || document.body.getAttribute('data-lang') === 'ar';
    var c = document.getElementById('fgCredit');
    var sa = p.sa ? ' Cropped and graded under the same licence as the source.' : '';
    if (c) c.textContent = (ar && p.ar ? p.ar + ' \u2014 ' : '') + p.credit + sa + ' Everything else drawn here.';
    window.FG_PLACE = p;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})();

/* ---- every sheet wears a place of its own ------------------------------------
   The home carries a landmark behind the wordmark and each game tile wears a band
   across its top. The other sheets were bare, so each one now opens on a real
   Lebanese place that means something to what the sheet does: Clubs opens on
   Batroun after dark, the Store on Hamra Street, the board on the citadel that
   sits above the city, Rules on Nahr el-Kalb where the decrees were cut. The
   photograph is the same band crop the tiles use, the name sits on it, and the
   credit sits under it, because every one of these is somebody's licensed photo. */
(function () {
  var MAP = {
    clubs: 'batroun', store: 'hamra', leaderboard: 'sanjil', rules: 'nahrelkalb',
    rooms: 'jounieh', you: 'bcharri', profile: 'cedar', friends: 'amioun',
    notifications: 'corniche', account: 'byblos', create: 'beiteddine', join: 'anjar'
  };
  // the sheets that are not PG pages: page id -> what the sheet is
  var PAGES = {
    roomsPage: 'rooms', mePage: 'you', profPage: 'profile', friendsPage: 'friends',
    notifPage: 'notifications', authPage: 'account', createPage: 'create', joinPage: 'join'
  };
  var made = [];
  function list() { return (window.FG_PLACES && window.FG_PLACES.length) ? window.FG_PLACES : []; }
  function byId(id) { var L = list(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return L[0] || null; }
  function isAr() { try { return document.documentElement.getAttribute('lang') === 'ar' || document.body.getAttribute('data-lang') === 'ar'; } catch (e) { return false; } }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function fill(d, p) {
    var ar = isAr();
    var nm = (ar && p.ar) ? p.ar : p.en;
    var cr = p.credit + (p.sa ? ' Cropped and graded, shared under the same licence.' : '');
    d.setAttribute('data-place', p.id);
    d.innerHTML = '<div class="dp-band-img" style="background-image:url(/band-' + p.id + '.jpg)">' +
      '<b class="dp-band-n">' + esc(nm) + '</b></div>' +
      '<i class="dp-band-c">' + esc(cr) + '</i>';
  }
  window.FGSheetPlace = function (key) {
    var p = byId(MAP[key] || 'raouche') || byId('raouche');
    var d = document.createElement('div');
    d.className = 'dp-band';
    d.setAttribute('data-key', key || '');
    if (p) fill(d, p);
    made.push(d);
    return d;
  };
  window.FGSheetPlaceInto = function (el, key) {
    if (!el || !el.insertBefore) return null;
    var old = el.querySelector('.dp-band');
    if (old && old.parentNode === el) old.parentNode.removeChild(old);
    var d = window.FGSheetPlace(key);
    el.insertBefore(d, el.firstChild);
    return d;
  };
  function relabel() {
    for (var i = made.length - 1; i >= 0; i--) {
      var d = made[i];
      if (!d.parentNode) { made.splice(i, 1); continue; }
      var p = byId(MAP[d.getAttribute('data-key')] || 'raouche');
      if (p) fill(d, p);
    }
  }
  window.FGSheetPlaceRelabel = relabel;
  function boot() {
    Object.keys(PAGES).forEach(function (id) {
      var page = document.getElementById(id);
      if (!page) return;
      var body = page.querySelector('.dp-body') || page;
      window.FGSheetPlaceInto(body, PAGES[id]);
    });
    try {
      new MutationObserver(relabel).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- the second player's door ------------------------------------------------
   The profile page existed with nothing to open it. At a table every other player
   sits in a row that carries their id, so tapping their seat opens their profile:
   their face, their name, their week and all time. Your own seat does nothing. */
(function () {
  function boot() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== document && t.nodeType === 1) {
        var inRoomStrip = t.classList && t.classList.contains('p') && t.parentNode && t.parentNode.id === 'players';
        if (t.classList && (t.classList.contains('cc-ro') || inRoomStrip)) {
          var pid = t.getAttribute('data-pid');
          var me = (typeof S !== 'undefined' && S) ? S.playerId : '';
          if (pid && pid !== me && typeof window.dhProfile === 'function') {
            try { window.dhProfile(pid); } catch (err) {}
          }
          return;
        }
        t = t.parentNode;
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- the language pass, last part -------------------------------------------
   The app translates the strings it writes itself. These are the words that sit in
   the page as plain markup: the home's offer strip, the shortcut tiles, the game
   club names, the account's recovery link. Each one is swapped for Arabic when the
   page is in Arabic, and put back when it is not, so the two languages never mix.
   Photo credits are left alone on purpose: an author's name and a licence are not
   ours to translate. */
(function () {
  var D = {
    'Offers': '\u0627\u0644\u0639\u0631\u0648\u0636',
    'token bundles and table deals': '\u0628\u0627\u0642\u0627\u062a \u0627\u0644\u062a\u0648\u0643\u0646 \u0648\u0635\u0641\u0642\u0627\u062a \u0627\u0644\u0637\u0627\u0648\u0644\u0627\u062a',
    'LIVE OFFERS': '\u0639\u0631\u0648\u0636 \u0645\u0628\u0627\u0634\u0631\u0629',
    'Year recap': '\u0645\u0644\u062e\u0651\u0635 \u0627\u0644\u0633\u0646\u0629',
    'Countdown': '\u0627\u0644\u0639\u062f \u0627\u0644\u062a\u0646\u0627\u0632\u0644\u064a',
    'Live now': '\u0634\u063a\u0651\u0627\u0644 \u0647\u0644\u0642',
    'Play': '\u0627\u0644\u0639\u0628',
    'For a win': '\u0644\u0644\u0631\u0628\u062d',
    'Entry fee: free': '\u0627\u0644\u062f\u062e\u0648\u0644 \u0645\u062c\u0627\u0646\u064a',
    'Rules': '\u0627\u0644\u0642\u0648\u0627\u0639\u062f',
    'Leaderboard': '\u0627\u0644\u0645\u062a\u0635\u062f\u0631\u0648\u0646',
    'JUST IN': '\u062c\u062f\u064a\u062f',
    'Last Card club': '\u0646\u0627\u062f\u064a \u0627\u0644\u0644\u0627\u0633\u062a \u0643\u0627\u0631\u062f',
    'Weekly tables, your own card back': '\u0637\u0627\u0648\u0644\u0627\u062a \u0623\u0633\u0628\u0648\u0639\u064a\u0629\u060c \u0648\u0634\u0643\u0644 \u0643\u0631\u062a \u062e\u0627\u0635 \u0641\u064a\u0643',
    'Tawle club': '\u0646\u0627\u062f\u064a \u0627\u0644\u0637\u0627\u0648\u0644\u0629',
    'Backgammon nights with the regulars': '\u0644\u064a\u0627\u0644\u064a \u0637\u0627\u0648\u0644\u0629 \u0645\u0639 \u0627\u0644\u0631\u0648\u062a\u064a\u0646',
    'Party club': '\u0646\u0627\u062f\u064a \u0627\u0644\u062d\u0641\u0644\u0627\u062a',
    'Never Have I Ever and Truth or Dare rooms': '\u063a\u0631\u0641 \u0645\u0627 \u0633\u0628\u0642 \u0648\u062c\u0631\u0623\u0629 \u0623\u0648 \u062d\u0642\u064a\u0642\u0629',
    'I have a recovery code': '\u0645\u0639\u064a \u0643\u0648\u062f \u0627\u0633\u062a\u0631\u062c\u0627\u0639',
    'Your name': '\u0627\u0633\u0645\u0643',
    'Your face': '\u0648\u062c\u0647\u0643',
    'Take a selfie': '\u062e\u0648\u062f \u0633\u0644\u0641\u064a',
    'From photos': '\u0645\u0646 \u0627\u0644\u0635\u0648\u0631'
  };
  var done = [];
  function isAr() { try { return document.documentElement.getAttribute('lang') === 'ar' || document.body.getAttribute('data-lang') === 'ar'; } catch (e) { return false; } }
  function skip(el) {
    if (!el) return true;
    try {
      if (el.closest('#fgCredit') || el.closest('.dp-band-c')) return true;
      if (el.closest('#players') || el.closest('.lb-nm')) return true;   // a player's own name
    } catch (e) {}
    return false;
  }
  function restore() {
    for (var i = done.length - 1; i >= 0; i--) { try { done[i].n.nodeValue = done[i].en; } catch (e) {} }
    done = [];
  }
  function apply() {
    restore();
    if (!isAr()) return;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = w.nextNode())) {
      // Chrome wraps right-to-left text in bidi isolates; they are not part of the words
      var raw = n.nodeValue || '';
      var t = raw.replace(/[\u2066-\u2069\u200e\u200f\u202a-\u202e]/g, '').trim();
      if (!t || !Object.prototype.hasOwnProperty.call(D, t)) continue;
      if (skip(n.parentElement)) continue;
      done.push({ n: n, en: raw });
      n.nodeValue = D[t];
    }
    var ph = document.querySelectorAll('[placeholder]');
    for (var k = 0; k < ph.length; k++) {
      var e = ph[k], p = String(e.getAttribute('placeholder') || '').trim();
      if (D[p] && !e.getAttribute('data-ph-en')) { e.setAttribute('data-ph-en', p); e.setAttribute('placeholder', D[p]); }
      else if (D[p]) e.setAttribute('placeholder', D[p]);
    }
    var ph2 = document.querySelectorAll('[data-ph-en]');
    for (var j = 0; j < ph2.length; j++) {
      if (!isAr()) ph2[j].setAttribute('placeholder', ph2[j].getAttribute('data-ph-en'));
    }
  }
  window.FGLangPass = apply;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
  document.addEventListener('click', function () { setTimeout(apply, 350); }, true);
  try { new MutationObserver(function () { apply(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-lang'] }); } catch (e) {}
})();

/* ---- the dead buttons on the home -------------------------------------------
   A sweep of every button on the home and the bar found these doing nothing:
   the two promo arrows, the promo "i", the three shortcut tiles, the share button
   and the gear. Each one now does the thing its label promises. Nothing here
   charges anybody anything: the "how the pay works" note says the truth, that
   coins are earned by playing and nothing is for sale. */
(function () {
  function boot() {
    function el(id) { return document.getElementById(id); }
    function T(en, ar) { try { return (typeof ccT === 'function') ? ccT(en, ar) : en; } catch (e) { return en; } }
    function slides() { return [].slice.call(document.querySelectorAll('.dh-slide')); }
    function nowAt() {
      var s = slides();
      for (var i = 0; i < s.length; i++) if (s[i].classList.contains('on')) return i;
      return 0;
    }
    function go(n) {
      var s = slides();
      if (!s.length) return;
      var at = ((n % s.length) + s.length) % s.length;
      s.forEach(function (x, i) { x.classList.toggle('on', i === at); });
    }
    // the promo card underneath opens the store, so an arrow tap must not fall through to it
    var prev = el('dhPrPrev'), next = el('dhPrNext');
    if (prev) prev.onclick = function (e) { if (e) { e.stopPropagation(); e.preventDefault(); } if (window.dhStakeFlip) window.dhStakeFlip(); };
    if (next) next.onclick = function (e) { if (e) { e.stopPropagation(); e.preventDefault(); } if (window.dhStakeFlip) window.dhStakeFlip(); };
    if (el('dhPrInfo')) el('dhPrInfo').onclick = function (e) {
      // the (i) opens the same sentence that sits under the bet, not a second copy of it
      if (e) { e.stopPropagation(); e.preventDefault(); }
      var nb = document.getElementById('dhPrNote');
      if (nb) { nb.classList.toggle('hidden'); return; }
      try {
        if (window.NOTIFY && NOTIFY.info) NOTIFY.info(
          T('How the coins work', '\u0643\u064a\u0641 \u062a\u0634\u062a\u063a\u0644 \u0627\u0644\u0643\u0631\u0645\u0628\u0627\u062a'),
          T('You earn coins by finishing a game and more by winning one. They buy gifts for the table. Nothing here costs money and there is nothing to subscribe to.', '\u0628\u062a\u0631\u0628\u062d \u0643\u0631\u0645\u0628\u0627\u062a \u0643\u0644 \u0645\u0627 \u062a\u062e\u0644\u0651\u0635 \u0644\u0639\u0628\u0629\u060c \u0648\u0623\u0643\u062a\u0631 \u0643\u0644 \u0645\u0627 \u062a\u0631\u0628\u062d. \u0628\u062a\u0634\u062a\u0631\u064a \u0641\u064a\u0647\u0646 \u0647\u062f\u0627\u064a\u0627 \u0644\u0644\u0637\u0627\u0648\u0644\u0629. \u0645\u0627 \u0641\u064a \u0634\u064a \u0628\u062f\u0641\u0639 \u0645\u0635\u0627\u0631\u064a \u0648\u0644\u0627 \u0627\u0634\u062a\u0631\u0627\u0643.'));
      } catch (e) {}
    };
    if (el('dhGear')) el('dhGear').onclick = function () { try { if (window.dhOpenMe) window.dhOpenMe(); } catch (e) {} };
    if (el('dhSLive')) el('dhSLive').onclick = function () { var t = el('tabRooms'); if (t) t.click(); };
    // Countdown: turn the card to the slide that carries the clock and bring it into view
    if (el('dhSCount')) el('dhSCount').onclick = function () {
      var clock = el('dhClock');
      var slide = clock ? clock.closest('.dh-slide') : null;
      if (slide) {
        var s = slides();
        var i = s.indexOf(slide);
        if (i > -1) go(i);
        try { slide.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
        return;
      }
      var t = el('dhSRecap'); if (t) t.click();
    };
    function shareSite() {
      var link = 'https://fingroon-design.onrender.com/';
      var msg = T('Come play Qasr El Laab with me.', '\u062a\u0639\u0627 \u0646\u0644\u0639\u0628 \u0642\u0635\u0631 \u0627\u0644\u0644\u0639\u0628 \u0645\u0639\u0628\u0639\u0636.');
      try { if (navigator.share) { navigator.share({ title: 'Qasr El Laab', text: msg, url: link }).catch(function () {}); return; } } catch (e) {}
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link); } catch (e) {}
      try { if (window.NOTIFY && NOTIFY.info) NOTIFY.info(T('Link copied', '\u0627\u0644\u0644\u064a\u0646\u0643 \u0645\u0646\u0633\u0648\u062e'), link); } catch (e) {}
    }
    if (el('homeShare')) el('homeShare').onclick = shareSite;
    if (el('dhSInvite')) el('dhSInvite').onclick = shareSite;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- the header's person, the friends list, and where the profile lives now ----
   Joey asked for the person icon to open the friends list, and the friends page had
   no door at all until now: it was built and unreachable. The profile keeps a door
   inside settings (the gear), so nothing is orphaned: the You page carries a row
   that opens your own profile, with your face, your name and your wins. */
(function () {
  function boot() {
    function el(id) { return document.getElementById(id); }
    function openPage(id) {
      var p = el(id);
      if (!p) return false;
      try { if (window.PG && window.PG.isOpen()) window.PG.close(); } catch (e) {}
      document.querySelectorAll('.dpage').forEach(function (x) { if (x !== p) x.classList.add('hidden'); });
      p.classList.remove('hidden');
      document.body.classList.add('dpopen');
      return true;
    }
    var prof = el('dhProf');
    if (prof) prof.onclick = function (e) { if (e) e.preventDefault(); openPage('friendsPage'); };

    // your own profile, opened from settings
    window.FGOpenProfile = function () {
      var page = el('profPage');
      if (!page) return;
      var nm = '';
      try { nm = String(localStorage.getItem('fingers-name') || '').trim(); } catch (e) {}
      var set = function (id, v) { var x = el(id); if (x) x.textContent = v; };
      set('pfName', nm || 'You');
      var face = el('pfFace');
      if (face) { try { face.innerHTML = avatarImg({ name: nm || 'You' }); } catch (e) {} }
      page.classList.remove('hidden');
      document.body.classList.add('dpopen');
      fetch('/api/me', { headers: { 'cache-control': 'no-cache' } }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        var u = d && d.user;
        if (!u) return;
        set('pfName', u.name || nm || 'You');
        if (face) { try { face.innerHTML = avatarImg({ name: u.name, avatar: u.avatar, photo: u.photo }); } catch (e) {} }
        return fetch('/api/my-wins?pid=' + encodeURIComponent(u.id) + '&name=' + encodeURIComponent(u.name || ''), { headers: { 'cache-control': 'no-cache' } })
          .then(function (r) { return r.json(); }).then(function (w) {
            set('pfWeek', String((w && w.week) || 0));
            set('pfTotal', String((w && w.total) || 0));
            var pg = (w && w.perGame) || {};
            var parts = Object.keys(pg).map(function (g) { return g.toUpperCase() + ' ' + pg[g]; });
            set('pfGames', parts.length ? ('Won this week: ' + parts.join(' \u00b7 ')) : 'No wins counted this week.');
          });
      }).catch(function () {});
    };
    // the row inside settings
    var me = el('mePage');
    if (me && !el('mpProfileRow')) {
      var body = me.querySelector('.dp-body');
      if (body) {
        var row = document.createElement('div');
        row.id = 'mpProfileRow';
        row.className = 'dp-me';
        row.style.marginTop = '10px';
        row.innerHTML = '<div class="dp-row"><div class="dp-val" style="flex-direction:column;align-items:flex-start;gap:2px">' +
          '<b style="display:block;font-size:14px;line-height:1.3">Your profile</b>' +
          '<small style="display:block;opacity:.6;font-size:11.5px;line-height:1.3">your face, your name, your wins</small></div>' +
          '<button class="dp-go sm" id="mpProfileGo" type="button">Open</button></div>';
        body.appendChild(row);
        var go = el('mpProfileGo');
        if (go) go.onclick = function () { try { window.FGOpenProfile(); } catch (e) {} };
      }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* ---- header and home shortcuts, the last round ------------------------------
   The gear is gone from the header, so the account bar is the door to the account
   page (face, age, account, sign out) for a guest and for a signed-in player alike.
   The person icon opens the friends list, the bell the notifications. A bar tab
   pressed while a page overlay is open closes that overlay first, so the old page
   can never stay painted on top of the new one. Year recap and Countdown had no
   screen left behind them, so they are gone rather than dead; Top players opens the
   board; Invite shows the link in a sheet you can copy from. */
(function () {
  function boot() {
    function el(id) { return document.getElementById(id); }
    function hidePages() {
      document.querySelectorAll('.dpage').forEach(function (e) { e.classList.add('hidden'); });
      document.body.classList.remove('dpopen');
    }
    function openPage(id) {
      var p = el(id);
      if (!p) return;
      hidePages();
      p.classList.remove('hidden');
      document.body.classList.add('dpopen');
    }
    // a tab press closes whatever page is open, then does its own job
    var tabs = el('dhTabs');
    if (tabs) tabs.addEventListener('click', function () { hidePages(); }, true);
    // the account bar is the account door
    var chip = el('dhChip');
    if (chip) chip.onclick = function (e) {
      if (e) e.preventDefault();
      openPage('mePage');
      // the page must never open with an empty face: draw the same character the
      // seats use until the account answers with its own
      var mf = document.getElementById('mpFace');
      if (mf && !String(mf.innerHTML).trim()) {
        try {
          mf.innerHTML = avatarImg({
            id: (typeof S !== 'undefined' && S && S.playerId) || 'me',
            name: (document.getElementById('dhName') || {}).textContent || 'You'
          });
        } catch (err) {}
      }
      // the page reads a name from the phone, and a player who signed in with a
      // recovery code never had one written there: ask the account and write it
      fetch('/api/me', { headers: { 'cache-control': 'no-cache' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var u = d && d.user;
          if (!u || !u.name) return;
          try { localStorage.setItem('fingers-name', u.name); } catch (err) {}
          var n = document.getElementById('name'); if (n) n.value = u.name;
          var dn = document.getElementById('dhName'); if (dn) dn.textContent = u.name;
          var dm = document.getElementById('dhMeta');
          if (dm) dm.textContent = u.email ? u.email : 'signed in';
          var mn = document.getElementById('mpName'); if (mn) mn.textContent = u.name;
          var mr = document.getElementById('mpNameRow'); if (mr) mr.textContent = u.name;
          if (mf) {
            try {
              mf.innerHTML = avatarImg({ id: u.id, name: u.name, avatar: u.avatar || '', photo: u.photo || '' });
            } catch (err) {}
          }
        })
        .catch(function () {});
    };
    // the gear is out of the header
    if (el('dhGear')) el('dhGear').style.display = 'none';
    // the two tiles with no screen behind them
    ['dhSRecap', 'dhSCount'].forEach(function (id) { var t = el(id); if (t) t.style.display = 'none'; });
    // top players opens the board
    var top = el('dhSTop');
    if (top) top.onclick = function () { try { if (window.PG) window.PG.open('leaderboard'); } catch (e) {} };
    // high stakes opens the staked tables, with an honest empty state
    var hs = el('dhSHigh');
    if (hs) hs.onclick = function () { try { if (window.PG) window.PG.open('highstakes'); } catch (e) {} };
    // the games button opens the games list, the third of the three under the card
    var gt = el('dhTGames');
    if (gt) gt.onclick = function () { var t = el('tabGames'); if (t) t.click(); };
    // the card's two doors: a public room with the bet, a private room with none
    var cbtn = el('dhQuick'), fbtn = el('dhJoin');
    // Competition opens the competitions page; the create page is reached from there
    if (cbtn) cbtn.onclick = function () { try { if (window.PG) { window.PG.open('competitions'); return; } } catch (e) {} if (window.dhOpenCreateAs) window.dhOpenCreateAs('competition'); };
    if (fbtn) fbtn.onclick = function () { if (window.dhOpenCreateAs) window.dhOpenCreateAs('friendly'); };
    // invite shows the link, in a sheet, not a silent copy
    function shareSheet() {
      var link = location.origin + '/';
      var old = el('fgShareSheet');
      if (old) old.parentNode.removeChild(old);
      var wrap = document.createElement('div');
      wrap.id = 'fgShareSheet';
      wrap.style.cssText = 'position:fixed;inset:0;z-index:9500;background:rgba(3,8,6,.72);display:flex;align-items:center;justify-content:center;padding:18px';
      wrap.innerHTML = '<div style="width:100%;max-width:330px;background:#101b16;border:1px solid rgba(201,169,97,.35);border-radius:18px;padding:18px 16px">' +
        '<b style="display:block;font-size:16px;color:#F3ECDD;margin-bottom:6px">Invite to Qasr El Laab</b>' +
        '<p style="margin:0 0 12px;font-size:12.5px;line-height:1.5;color:#b9c2b8">Send this link. Whoever opens it lands on the home and can join your table.</p>' +
        '<div id="fgShareLink" style="font-size:12.5px;color:#F3ECDD;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:10px;word-break:break-all;margin-bottom:12px">' + link + '</div>' +
        '<div style="display:flex;gap:8px">' +
        '<button id="fgShareCopy" type="button" style="flex:1;padding:11px;border-radius:12px;border:0;background:#9fd3b4;color:#0d1a14;font-weight:800;font-size:13.5px">Copy link</button>' +
        '<button id="fgShareClose" type="button" style="flex:0 0 auto;padding:11px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:transparent;color:#cfd6cc;font-weight:700;font-size:13.5px">Close</button>' +
        '</div></div>';
      document.body.appendChild(wrap);
      var copy = el('fgShareCopy');
      if (copy) copy.onclick = function () {
        var done = function () { copy.textContent = 'Copied'; };
        try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(link).then(done).catch(function () { done(); }); return; } } catch (e) {}
        done();
      };
      var close = el('fgShareClose');
      if (close) close.onclick = function () { wrap.parentNode.removeChild(wrap); };
      wrap.addEventListener('click', function (e) { if (e.target === wrap) wrap.parentNode.removeChild(wrap); });
    }
    var invite = el('dhSInvite');
    if (invite) invite.onclick = shareSheet;
    var share = el('homeShare');
    if (share) share.onclick = shareSheet;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

/* the credit follows the place onto every page that shows it: one small line at the
   foot of the screen, on a scrim of its own, so a licensed photograph is never shown
   on a screen that does not name its author */
(function () {
  function boot() {
    var el = document.getElementById('fgCredit');
    if (!el) return;
    var box = document.createElement('div');
    box.id = 'fgCreditFloat';
    box.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:8000;pointer-events:none;padding:7px 14px calc(9px + env(safe-area-inset-bottom));' +
      'background:linear-gradient(180deg,rgba(4,10,8,0) 0%,rgba(4,10,8,.86) 50%,rgba(4,10,8,.95) 100%);' +
      'font:400 9.5px/1.4 Rubik,system-ui,sans-serif;color:rgba(244,238,226,.92);' +
      'text-shadow:0 1px 3px rgba(2,8,6,.95);text-align:center;display:none';
    document.body.appendChild(box);
    // a room has a chat bar at the foot, so there the line drops the place name and
    // keeps the author, the licence and the source, which is what the licence asks for
    function shortCredit(p) {
      var m = /^(.*?)\s+photograph by\s+(.+)$/.exec(String(p.credit || ''));
      return m ? ('Photograph by ' + m[2]) : String(p.credit || '');
    }
    function sync() {
      var p = window.FG_PLACE;
      if (!p) return;
      var sa = p.sa ? ' Cropped and graded, shared under the same licence as the source.' : '';
      var room = document.body.classList.contains('gameroom') || document.body.classList.contains('inroom');
      box.textContent = room ? shortCredit(p) : (p.credit + sa);
      var show = room || document.querySelector('.dpage:not(.hidden), .pg:not(.hidden)');
      box.style.display = show ? 'block' : 'none';
    }
    window.FGCreditSync = sync;
    setInterval(sync, 1200);
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();


/* the room says what is at play: the bet, what it pays, and what it costs to lose */
(function () {
  function boot() {
    var el = document.getElementById('ccStake');
    if (!el) return;
    function paint() {
      var st = (typeof S !== 'undefined' && S && S.state) ? S.state : null;
      if (!st) { el.style.display = 'none'; return; }
      var v = (Number(st.stake) === 20) ? 20 : 5;
      var txt = (typeof ccT === 'function')
        ? ccT('Bet ' + v + ' \u00b7 win +' + v + ' \u00b7 lose \u2212' + v,
              '\u0631\u0647\u0627\u0646 ' + v + ' \u00b7 \u0628\u062a\u0631\u0628\u062d +' + v + ' \u00b7 \u0628\u062a\u062e\u0633\u0631 \u2212' + v)
        : ('Bet ' + v);
      if (el.textContent !== txt) el.textContent = txt;
      el.style.display = 'block';
    }
    setInterval(paint, 900);
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

// the You page shows the level the server works out from the xp total, the same number the strip shows
(function () {
  var page = null;
  function fill() {
    fetch('/api/tokens', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j) return;
        var lv = Number(j.level || 0) + 1;
        var pct = Math.max(0, Math.min(100, Number(j.levelPct) || 0));
        var t = document.getElementById('mpLevel');
        if (t) t.textContent = ccT('Level ', '\u0645\u0633\u062a\u0648\u0649 ') + lv + ' \u00b7 ' + pct + '% \u00b7 ' + (Number(j.xp) || 0) + ' XP';
        var b = document.getElementById('mpXpBar');
        if (b) b.style.width = Math.max(2, pct) + '%';
      }).catch(function () {});
  }
  // the You page is shown by more than one path, so watch for it becoming visible
  var wasShown = false;
  setInterval(function () {
    if (!page) { page = document.getElementById('mePage'); if (!page) return; }
    var shown = false;
    try { shown = !page.classList.contains('hidden') && page.getBoundingClientRect().height > 0; } catch (e) { shown = false; }
    if (shown && !wasShown) fill();
    wasShown = shown;
  }, 600);
})();

// the account sheet: the player's number, the level bar with its two ends and the fraction
// under it, the photo control beside the face, and only the sign-in routes this build really has
(function () {
  function el(id) { return document.getElementById(id); }
  function playerNo(id) {
    var hex = String(id || '').replace(/-/g, '');
    if (!hex) return '\u2014';
    try {
      var n = BigInt('0x' + hex);
      var v = (n % 10000000000n).toString();
      while (v.length < 10) v = '0' + v;
      return v;
    } catch (e) { return '\u2014'; }
  }
  function toast(m) {
    try { if (typeof ccToast === 'function') { ccToast(m); return; } } catch (e) {}
    var t = el('homeToast');
    if (t) { t.textContent = m; t.classList.remove('hidden'); setTimeout(function () { t.classList.add('hidden'); }, 2200); }
  }
  function fillAcct() {
    fetch('/api/tokens', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j) return;
        var lv = Number(j.level || 0) + 1;
        var pct = Math.max(0, Math.min(100, Number(j.levelPct) || 0));
        var from = Number(j.levelFrom || 0), to = Number(j.levelTo || 100), xp = Number(j.xp || 0);
        if (el('acFrom')) el('acFrom').textContent = String(lv);
        if (el('acTo')) el('acTo').textContent = String(lv + 1);
        if (el('mpXpBar')) el('mpXpBar').style.width = Math.max(2, pct) + '%';
        if (el('acFrac')) el('acFrac').textContent = (xp - from) + ' / ' + (to - from) + ' XP';
      }).catch(function () {});
    fetch('/api/me', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var u = d && d.user;
        if (el('mpNo')) el('mpNo').textContent = u ? playerNo(u.id) : '\u2014';
        if (el('acWho')) {
          el('acWho').textContent = u
            ? (ccT('Signed in as ', '\u0645\u0633\u062c\u0651\u0644 \u0628\u0640 ') + (u.email || u.name || 'this phone'))
            : ccT('Not signed in on this phone', '\u0645\u0634 \u0645\u0633\u062c\u0651\u0644 \u0639\u0644\u0649 \u0647\u0627\u0644\u062a\u064a\u0644\u0641\u0648\u0646');
        }
      }).catch(function () {});
  }
  var page = null, wasShown = false;
  setInterval(function () {
    if (!page) { page = el('mePage'); if (!page) return; }
    var shown = false;
    try { shown = !page.classList.contains('hidden') && page.getBoundingClientRect().height > 0; } catch (e) { shown = false; }
    if (shown && !wasShown) fillAcct();
    wasShown = shown;
  }, 600);
  function wire() {
    if (el('acEmail')) el('acEmail').onclick = function () { try { window.dhOpenAuth(); } catch (e) {} };
    if (el('acRecover')) el('acRecover').onclick = function () {
      try { window.dhOpenAuth(); } catch (e) {}
      setTimeout(function () { var b = el('apRecover'); if (b) b.click(); }, 220);
    };
    if (el('acSwitch')) el('acSwitch').onclick = function () {
      fetch('/api/signout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
        .catch(function () {})
        .then(function () { try { window.dhOpenAuth(); } catch (e) {} });
    };
    if (el('acName')) el('acName').onclick = function () {
      var ni = el('mpNameIn');
      if (ni) { try { ni.scrollIntoView({ block: 'center' }); ni.focus(); } catch (e) {} }
      else { try { window.dhOpenAuth(); } catch (e) {} }
    };
    if (el('acPhoto')) el('acPhoto').onclick = function () {
      var f = el('mpSelfie');
      if (f) { try { f.scrollIntoView({ block: 'center' }); } catch (e) {} }
    };
    if (el('acNoCopy')) el('acNoCopy').onclick = function () {
      var t = el('mpNo') ? String(el('mpNo').textContent || '').trim() : '';
      if (!t || t === '\u2014') { toast(ccT('Sign in first and your number appears here.', '\u0633\u062c\u0651\u0644 \u062f\u062e\u0648\u0644 \u0648\u0628\u064a\u0637\u0644\u0639 \u0631\u0642\u0645\u0643 \u0647\u0648\u0646.')); return; }
      try {
        navigator.clipboard.writeText(t).then(function () { toast(ccT('Player number copied', '\u0646\u0633\u062e\u0646\u0627 \u0631\u0642\u0645\u0643')); },
          function () { toast(t); });
      } catch (e) { toast(t); }
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();

// the games screen: one search field, then the games this player saved, then all of them.
// a heart is the only state on a row, and it stays saved on the account
(function () {
  var FAV = { list: [], guest: true, ready: false };
  function el(id) { return document.getElementById(id); }
  function loadLocal() {
    try { FAV.list = JSON.parse(localStorage.getItem('fingers-favs') || '[]'); } catch (e) { FAV.list = []; }
    if (!Array.isArray(FAV.list)) FAV.list = [];
  }
  function saveLocal() { try { localStorage.setItem('fingers-favs', JSON.stringify(FAV.list)); } catch (e) {} }
  function has(g) { return FAV.list.indexOf(g) > -1; }
  function label(g) {
    var n = '';
    try { n = (typeof gameLabel === 'function') ? gameLabel(g) : ''; } catch (e) { n = ''; }
    return n || g;
  }
  function icon(g) {
    try { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ((typeof ICON !== 'undefined' && ICON[g]) || '') + '</svg>'; } catch (e) { return ''; }
  }
  function toggle(g) {
    var on = !has(g);
    if (on) FAV.list.push(g); else FAV.list = FAV.list.filter(function (x) { return x !== g; });
    saveLocal(); paint();
    if (FAV.guest) return;
    fetch('/api/favorites', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ game: g, on: on }) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.games) { FAV.list = j.games; saveLocal(); paint(); } })
      .catch(function () {});
  }
  function paint() {
    var grid = el('dhGvGrid');
    if (grid) {
      [].slice.call(grid.querySelectorAll('.dh-gcard')).forEach(function (c) {
        var g = c.getAttribute('data-gv');
        var h = c.querySelector('.dh-gheart');
        if (!h) {
          h = document.createElement('span');
          h.className = 'dh-gheart';
          h.setAttribute('role', 'button');
          h.setAttribute('tabindex', '0');
          h.setAttribute('aria-label', 'Save this game');
          h.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2 4.9 13.4a4.5 4.5 0 0 1 6.4-6.3l.7.7.7-.7a4.5 4.5 0 0 1 6.4 6.3z"/></svg>';
          h.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggle(g); }, true);
          h.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(g); } }, true);
          c.appendChild(h);
        }
        h.classList.toggle('on', has(g));
        h.setAttribute('aria-pressed', has(g) ? 'true' : 'false');
      });
    }
    var mine = el('gvMine'), sec = el('gvMySec');
    if (mine && sec) {
      var list = FAV.list.slice();
      if (!list.length) { mine.innerHTML = ''; mine.classList.add('hidden'); sec.classList.add('hidden'); return; }
      mine.classList.remove('hidden'); sec.classList.remove('hidden');
      mine.innerHTML = '';
      list.forEach(function (g) {
        var row = document.createElement('div');
        row.className = 'dh-gmine';
        row.innerHTML = '<span class="dh-gmico">' + icon(g) + '</span><b>' + label(g) + '</b>' +
          '<span class="dh-gmheart on" role="button" tabindex="0" aria-label="Remove from my games"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2 4.9 13.4a4.5 4.5 0 0 1 6.4-6.3l.7.7.7-.7a4.5 4.5 0 0 1 6.4 6.3z"/></svg></span>';
        row.querySelector('.dh-gmico').onclick = function () { open(g); };
        row.querySelector('b').onclick = function () { open(g); };
        row.querySelector('.dh-gmheart').onclick = function (e) { e.stopPropagation(); toggle(g); };
        mine.appendChild(row);
      });
    }
  }
  function open(g) {
    var c = document.querySelector('#dhGvGrid .dh-gcard[data-gv="' + g + '"]');
    if (c) { c.click(); return; }
  }
  function filter() {
    var q = el('gvSearch') ? String(el('gvSearch').value || '').trim().toLowerCase() : '';
    var grid = el('dhGvGrid');
    if (grid) {
      [].slice.call(grid.querySelectorAll('.dh-gcard')).forEach(function (c) {
        var g = c.getAttribute('data-gv');
        var nm = (label(g) + ' ' + g).toLowerCase();
        c.classList.toggle('hidden', !!q && nm.indexOf(q) === -1);
      });
    }
    var mine = el('gvMine'), sec = el('gvMySec');
    if (q) { if (mine) mine.classList.add('hidden'); if (sec) sec.classList.add('hidden'); }
    else paint();
  }
  // the account's list is the truth once there is an account; hearts saved on the phone
  // before signing in move up the first time the account answers with nothing
  function loadRemote() {
    fetch('/api/favorites', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j) { paint(); return; }
        if (j.guest) { paint(); return; }
        FAV.guest = false;
        var server = j.games || [];
        if (!server.length && FAV.list.length) {
          Promise.all(FAV.list.map(function (g) {
            return fetch('/api/favorites', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ game: g, on: true }) })
              .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
          })).then(function (rs) {
            var last = rs.filter(Boolean).pop();
            if (last && last.games) FAV.list = last.games;
            saveLocal(); paint();
          });
          return;
        }
        FAV.list = server; saveLocal(); paint();
      })
      .catch(function () { paint(); });
  }
  function boot() {
    loadLocal();
    if (el('gvSearch')) {
      el('gvSearch').addEventListener('input', filter);
      el('gvSearch').addEventListener('search', filter);
    }
    loadRemote();
    paint();
    // the grid is built the first time the tab is pressed, so paint again after that,
    // and ask the account again: a player can sign in after the page has loaded
    var t = el('tabGames');
    if (t) t.addEventListener('click', function () { setTimeout(paint, 60); setTimeout(loadRemote, 300); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
