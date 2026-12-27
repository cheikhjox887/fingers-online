/* Fingroon watch together - background service worker.
   Holds one connection to a Fingroon watch room, keeps every open tab in step
   with it, and posts this side's play / pause / seek back to the room.
   Room protocol (same as the web room in this repo):
     POST /api/join            {code, name, dob, pin, device} -> {playerId, game}
     GET  /api/events?code=&playerId=   server-sent events, each data: publicState
     POST /api/watch/sync      {code, playerId, playing, t}
     POST /api/watch/set       {code, playerId, video, title, t}   (needs a video id)
     POST /api/create          {dob, device, name, game:'watch', ...} -> {code, playerId}
   The room keeps the truth: playing / not, and the second it was at. */

var ORIGIN = 'https://fingroon.onrender.com';
/* /api/watch/sync refuses a room that has no video. A room used from the
   extension has no YouTube video at all, so we park this id in the room once:
   the room then has somewhere to hang "playing" and "at". */
var SENTINEL = 'fingroonPgX';
var SENTINEL_TITLE = 'A page, watched together';

var cfg = { code: '', name: '', dob: '', pin: '', playerId: '', device: '' };
var watch = null;
var status = 'off'; // off | connecting | on | error
var errText = '';
var streamCtl = null;
var retryTimer = null;
var ownSeqs = {};
var tabVideos = {};   // tabId -> { frameId: true }  (a frame that has a video)
var started = false;

function newDevice() {
  return 'ext-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function save() {
  try { chrome.storage.local.set({ cfg: cfg }); } catch (e) {}
}

function load() {
  return new Promise(function (res) {
    try {
      chrome.storage.local.get(['cfg'], function (o) {
        if (o && o.cfg) {
          ['code', 'name', 'dob', 'pin', 'playerId', 'device'].forEach(function (k) {
            if (typeof o.cfg[k] === 'string') cfg[k] = o.cfg[k];
          });
        }
        if (!cfg.device) { cfg.device = newDevice(); save(); }
        res();
      });
    } catch (e) { res(); }
  });
}

function snap() {
  return {
    status: status,
    err: errText,
    code: cfg.code,
    name: cfg.name,
    dob: cfg.dob,
    hasPlayer: !!cfg.playerId,
    watch: watch
  };
}

function badge() {
  try {
    chrome.action.setBadgeText({ text: status === 'on' ? 'on' : status === 'connecting' ? '...' : '' });
    chrome.action.setBadgeBackgroundColor({ color: status === 'on' ? '#1f9d55' : '#b45309' });
  } catch (e) {}
}

function push() {
  var s = snap();
  badge();
  try {
    chrome.tabs.query({}, function (tabs) {
      void chrome.runtime.lastError;
      (tabs || []).forEach(function (t) {
        if (!t || !t.id) return;
        var frames = tabVideos[t.id];
        var state = Object.assign({}, s, { hasVideo: !!(frames && Object.keys(frames).length) });
        try {
          chrome.tabs.sendMessage(t.id, { type: 'state', state: state }, function () { void chrome.runtime.lastError; });
        } catch (e) {}
      });
    });
  } catch (e) {}
}

function noteVideo(tabId, frameId, has) {
  if (tabId === undefined || tabId === null || tabId < 0) return;
  if (!tabVideos[tabId]) tabVideos[tabId] = {};
  if (has) tabVideos[tabId][frameId] = true;
  else delete tabVideos[tabId][frameId];
}

function errFor(code, j) {
  var msg = (j && j.error) ? String(j.error) : '';
  if (code === 404) return 'No room with that code.';
  if (code === 401 || /pin/i.test(msg)) return 'That room needs the PIN.';
  if (code === 403 && /wrong pin/i.test(msg)) return 'Wrong PIN.';
  if (code === 403 && /18/.test(msg)) return 'That room is 18+ and this browser said you are under 18.';
  if (code === 403 && /kicked|removed/i.test(msg)) return 'You were removed from that room.';
  if (code === 409) return 'That room is full.';
  return msg || 'Could not join that room.';
}

function post(path, body) {
  return fetch(ORIGIN + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  }).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (j) {
      return { ok: r.ok, status: r.status, body: j };
    });
  });
}

function connect(code, name, dob, pin) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (!code) { status = 'error'; errText = 'Type the room code first.'; push(); return Promise.resolve(snap()); }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dob || ''))) {
    status = 'error'; errText = 'Add your birth date, like 1998-10-28. The room asks for it once.'; push(); return Promise.resolve(snap());
  }
  cfg.code = code;
  cfg.name = String(name || '').slice(0, 16) || 'Guest';
  cfg.dob = dob;
  cfg.pin = String(pin || '');
  cfg.playerId = '';
  save();
  status = 'connecting'; errText = ''; watch = null; push();
  return post('/api/join', {
    code: cfg.code, name: cfg.name, dob: cfg.dob, pin: cfg.pin, device: cfg.device, lang: 'en'
  }).then(function (r) {
    if (!r.ok) {
      status = 'error'; errText = errFor(r.status, r.body); cfg.playerId = ''; save(); push(); return snap();
    }
    cfg.playerId = r.body.playerId || '';
    save();
    if (r.body.game && r.body.game !== 'watch') {
      status = 'error'; errText = 'That room is not a watch room.'; push(); return snap();
    }
    openStream();
    return snap();
  }).catch(function () {
    status = 'error'; errText = 'Cannot reach Fingroon. Check the internet and try again.'; push(); return snap();
  });
}

function createRoom(name, dob, pin) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dob || ''))) {
    status = 'error'; errText = 'Add your birth date, like 1998-10-28, then make the room.'; push(); return Promise.resolve(snap());
  }
  cfg.name = String(name || '').slice(0, 16) || 'Guest';
  cfg.dob = dob;
  cfg.pin = String(pin || '');
  save();
  status = 'connecting'; errText = ''; push();
  return post('/api/create', {
    dob: cfg.dob, device: cfg.device, name: cfg.name, lang: 'en',
    pin: cfg.pin, roomName: (cfg.name || 'Our') + "'s watch room",
    public: false, game: 'watch', category: 'popular', mature: false
  }).then(function (r) {
    if (!r.ok) { status = 'error'; errText = errFor(r.status, r.body); push(); return snap(); }
    cfg.code = r.body.code || '';
    cfg.playerId = r.body.playerId || '';
    save();
    openStream();
    return snap();
  }).catch(function () {
    status = 'error'; errText = 'Cannot reach Fingroon. Check the internet and try again.'; push(); return snap();
  });
}

function closeStream() {
  if (streamCtl) { try { streamCtl.abort(); } catch (e) {} streamCtl = null; }
}

function disconnect() {
  closeStream();
  if (retryTimer) { clearTimeout(retryTimer); retryTimer = null; }
  status = 'off'; errText = ''; watch = null; cfg.playerId = ''; save(); push();
  return snap();
}

function onRoom(st) {
  if (st.game && st.game !== 'watch') {
    status = 'error'; errText = 'That room is not a watch room.'; push(); return;
  }
  var w = st.watch;
  if (!w) return;
  watch = {
    video: w.video || '',
    title: w.title || '',
    playing: !!w.playing,
    at: Number(w.at) || 0,
    recvAt: Date.now(),
    seq: Number(w.seq) || 0,
    by: w.by || '',
    byName: w.byName || ''
  };
  push();
}

function openStream() {
  closeStream();
  var ctl = new AbortController();
  streamCtl = ctl;
  status = 'connecting'; push();
  (async function () {
    var ended = false;
    try {
      var r = await fetch(ORIGIN + '/api/events?code=' + encodeURIComponent(cfg.code) + '&playerId=' + encodeURIComponent(cfg.playerId), {
        signal: ctl.signal, cache: 'no-store'
      });
      if (!r.ok || !r.body) throw new Error('events ' + r.status);
      status = 'on'; errText = ''; push();
      var reader = r.body.getReader();
      var dec = new TextDecoder();
      var buf = '';
      while (true) {
        var step = await reader.read();
        if (step.done) { ended = true; break; }
        buf += dec.decode(step.value, { stream: true });
        var i;
        while ((i = buf.indexOf('\n\n')) !== -1) {
          var block = buf.slice(0, i);
          buf = buf.slice(i + 2);
          var line = block.split('\n').filter(function (l) { return l.indexOf('data:') === 0; })[0];
          if (!line) continue;
          var st2 = null;
          try { st2 = JSON.parse(line.slice(5).trim()); } catch (e) { st2 = null; }
          if (st2) onRoom(st2);
        }
      }
    } catch (e) {
      if (ctl.signal.aborted) return;
    }
    if (streamCtl !== ctl) return;
    streamCtl = null;
    status = 'off';
    errText = ended ? 'The room connection dropped. Reconnecting...' : 'Lost the room. Reconnecting...';
    push();
    scheduleRetry();
  })();
}

function scheduleRetry() {
  if (!cfg.code || !cfg.playerId) return;
  if (retryTimer) return;
  retryTimer = setTimeout(function () {
    retryTimer = null;
    if (!streamCtl && cfg.playerId) openStream();
  }, 2500);
  try { chrome.alarms.create('reconnect', { delayInMinutes: 0.5 }); } catch (e) {}
}

/* this side moved: tell the room */
function sync(playing, t, depth) {
  depth = depth || 0;
  if (!cfg.playerId || status === 'off' || status === 'error') return Promise.resolve();
  var body = {
    code: cfg.code,
    playerId: cfg.playerId,
    playing: !!playing,
    t: Math.max(0, Math.round((Number(t) || 0) * 10) / 10)
  };
  return post('/api/watch/sync', body).then(function (r) {
    if (r.ok) { if (r.body.seq) ownSeqs[r.body.seq] = Date.now(); return; }
    if (depth < 1 && r.status === 400 && /no video/i.test(String(r.body.error || ''))) {
      /* a room with no video yet: park the sentinel, then say where we really are */
      return post('/api/watch/set', {
        code: cfg.code, playerId: cfg.playerId, video: SENTINEL, title: SENTINEL_TITLE,
        t: Math.max(0, Number(t) || 0)
      }).then(function (r2) {
        if (r2.ok) { if (r2.body && r2.body.seq) ownSeqs[r2.body.seq] = Date.now(); return sync(playing, t, depth + 1); }
      });
    }
  }).catch(function () {});
}

chrome.runtime.onMessage.addListener(function (msg, sender, respond) {
  if (!msg || !msg.type) return;
  if (msg.type === 'get') { respond(snap()); return; }
  if (msg.type === 'connect') { connect(msg.code, msg.name, msg.dob, msg.pin).then(respond); return true; }
  if (msg.type === 'create') { createRoom(msg.name, msg.dob, msg.pin).then(respond); return true; }
  if (msg.type === 'disconnect') { respond(disconnect()); return; }
  if (msg.type === 'local') { sync(msg.playing, msg.t, 0); respond({ ok: true }); return; }
  if (msg.type === 'video') {
    if (sender && sender.tab) noteVideo(sender.tab.id, sender.frameId, !!msg.has);
    push();
    respond({ ok: true });
    return;
  }
  if (msg.type === 'hello') {
    var frames = sender && sender.tab ? tabVideos[sender.tab.id] : null;
    var s2 = Object.assign(snap(), { hasVideo: !!(frames && Object.keys(frames).length) });
    respond(s2);
    return;
  }
});

try {
  chrome.tabs.onRemoved.addListener(function (id) { delete tabVideos[id]; });
} catch (e) {}
try {
  chrome.tabs.onUpdated.addListener(function (id, info) { if (info && info.status === 'loading') delete tabVideos[id]; });
} catch (e) {}

try {
  chrome.alarms.onAlarm.addListener(function (a) {
    if (a && a.name === 'reconnect' && !streamCtl && cfg.playerId) openStream();
  });
} catch (e) {}

chrome.runtime.onStartup.addListener(function () {
  load().then(function () { if (cfg.playerId && !streamCtl) openStream(); });
});
chrome.runtime.onInstalled.addListener(function () {
  load().then(function () { if (cfg.playerId && !streamCtl) openStream(); });
});

/* the worker may have been stopped and woken again: pick the room back up */
load().then(function () {
  started = true;
  if (cfg.playerId && !streamCtl) openStream();
});
