/* Fingroon watch together - content script.
   Finds the video on the page (including players that build one later, and
   hls.js players whose source is a blob: MediaSource), reports play / pause /
   seek to the room, and puts this page on the room's second when the room
   moves. Runs in every frame, because players are often inside an iframe. */
(function () {
  if (window.__fingroonWatch) return;
  window.__fingroonWatch = true;

  var TOP = false;
  try { TOP = window.top === window; } catch (e) { TOP = false; }

  var st = {
    status: 'off', err: '', code: '',
    on: false, playing: false, at: 0, recvAt: 0, seq: -1, video: '', title: '',
    tabHasVideo: false
  };
  var tracked = null;
  var applyingUntil = 0;
  var lastPost = 0;
  var drift = 0;
  var hint = '';
  var ov = null, ovDot = null, ovText = null;

  function now() { return Date.now(); }

  function hasSource(v) {
    if (!v) return false;
    if (v.currentSrc || v.src) return true;
    if (v.readyState > 0) return true;
    return !!v.querySelector('source');
  }

  function score(v) {
    var s = 0;
    if (!v.paused && !v.ended) s += 100;
    if (v.readyState > 1) s += 20;
    if (v.videoWidth) s += 10;
    try {
      var area = (v.clientWidth || 0) * (v.clientHeight || 0);
      s += Math.min(20, Math.round(area / 20000));
    } catch (e) {}
    return s;
  }

  function pick() {
    var list;
    try { list = document.querySelectorAll('video'); } catch (e) { return null; }
    var best = null, bs = -1;
    for (var i = 0; i < list.length; i++) {
      var v = list[i];
      if (!hasSource(v)) continue;
      var s = score(v);
      if (s > bs) { bs = s; best = v; }
    }
    return best;
  }

  var toldHas = null;
  function tell(has) {
    if (toldHas === has) return;
    toldHas = has;
    try {
      chrome.runtime.sendMessage({ type: 'video', has: has }, function () { void chrome.runtime.lastError; });
    } catch (e) {}
  }

  function ensure() {
    var had = !!tracked;
    if (tracked && tracked.isConnected && hasSource(tracked)) { if (!had) tell(true); return tracked; }
    var v = pick();
    if (v && v !== tracked) { tracked = v; drift = 0; }
    tell(!!tracked);
    return tracked;
  }

  function target() {
    if (!st.playing) return st.at;
    return st.at + Math.max(0, (now() - st.recvAt) / 1000);
  }

  function post(playing, t) {
    if (!st.on) return;
    var n = now();
    if (n - lastPost < 250) return;
    lastPost = n;
    applyingUntil = n + 700;
    try {
      chrome.runtime.sendMessage({ type: 'local', playing: !!playing, t: Number(t) || 0 }, function () { void chrome.runtime.lastError; });
    } catch (e) {}
  }

  function apply() {
    var v = ensure();
    if (!v) return;
    var t = target();
    var cur = 0;
    try { cur = v.currentTime || 0; } catch (e) { cur = 0; }
    applyingUntil = now() + 1000;
    try {
      if (Math.abs(cur - t) > 0.8) v.currentTime = t;
    } catch (e) {}
    if (st.playing) {
      if (v.paused) {
        var p = v.play();
        if (p && p.catch) p.catch(function () { hint = 'press play on the video once'; render(); });
      }
    } else if (!v.paused) {
      try { v.pause(); } catch (e) {}
    }
    drift = 0;
    render();
  }

  function onMedia(e) {
    var v = e.target;
    if (!v || !v.tagName || v.tagName !== 'VIDEO') return;
    if (!tracked || !tracked.isConnected) tracked = v;
    else if (v !== tracked) {
      /* the site swapped in a new element: follow the one that is playing */
      if (e.type === 'play' || (tracked.paused && tracked.readyState < 2)) tracked = v;
      else return;
    }
    if (now() < applyingUntil) return; /* this move came from the room, not from a finger */
    if (e.type === 'pause' && document.hidden) return; /* the browser paused a hidden tab */
    var cur = 0;
    try { cur = v.currentTime || 0; } catch (er) { cur = 0; }
    if (e.type === 'play') post(true, cur);
    else if (e.type === 'pause') post(false, cur);
    else if (e.type === 'seeked') post(!v.paused, cur);
    else if (e.type === 'ended') post(false, 0);
    render();
  }

  ['play', 'pause', 'seeking', 'seeked', 'ended', 'ratechange'].forEach(function (ev) {
    document.addEventListener(ev, onMedia, true);
  });

  /* a new video element, or a player swapping its source, shows up here */
  try {
    var mo = new MutationObserver(function () {
      if (!tracked || !tracked.isConnected) ensure();
      render();
    });
    mo.observe(document.documentElement || document, { childList: true, subtree: true });
  } catch (e) {}

  /* once a second: keep hold of the video, catch drift, start what the room started */
  var beat = 0;
  setInterval(function () {
    if (++beat % 10 === 0) toldHas = null;
    ensure();
    render();
    if (!st.on || !tracked) return;
    if (now() < applyingUntil) return;
    var v = tracked;
    if (!st.playing) {
      if (!v.paused && now() - lastPost > 1500) { try { v.pause(); } catch (e) {} }
      return;
    }
    if (v.paused) {
      if (now() - lastPost > 1500) {
        var p = v.play();
        if (p && p.catch) p.catch(function () { hint = 'press play on the video once'; render(); });
      }
      return;
    }
    var off = (v.currentTime || 0) - target();
    if (Math.abs(off) > 1.5) {
      drift++;
      if (drift >= 2) {
        drift = 0;
        applyingUntil = now() + 1000;
        try { v.currentTime = target(); } catch (e) {}
      }
    } else { drift = 0; }
  }, 1000);

  function render() {
    if (!TOP) return;
    if (!ov || !ov.isConnected) {
      try {
        ov = document.createElement('div');
        ov.setAttribute('data-fingroon', '1');
        ov.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:2147483647;pointer-events:none;';
        var root = ov.attachShadow ? ov.attachShadow({ mode: 'open' }) : ov;
        root.innerHTML =
          '<style>' +
          '.p{display:flex;align-items:center;gap:6px;font:12px/1.2 system-ui,-apple-system,Segoe UI,sans-serif;' +
          'color:#fff;background:rgba(8,7,15,.82);border:1px solid rgba(255,255,255,.14);border-radius:999px;' +
          'padding:6px 10px;box-shadow:0 2px 10px rgba(0,0,0,.35);max-width:70vw;opacity:.92}' +
          '.d{width:8px;height:8px;border-radius:50%;background:#6b7280;flex:0 0 auto}' +
          '.d.on{background:#34d399}.d.wait{background:#fbbf24}.d.err{background:#f87171}' +
          '</style><div class="p"><span class="d"></span><span class="t"></span></div>';
        document.documentElement.appendChild(ov);
        ovDot = root.querySelector('.d');
        ovText = root.querySelector('.t');
      } catch (e) { return; }
    }
    if (!ovText) return;
    var dot = 'off', txt;
    if (st.status === 'error') { dot = 'err'; txt = 'Fingroon: ' + (st.err || 'not connected'); }
    else if (st.status === 'connecting') { dot = 'wait'; txt = 'Fingroon: connecting...'; }
    else if (st.on) {
      dot = 'on';
      if (!tracked && !st.tabHasVideo) txt = 'Fingroon ' + st.code + ': no video on this page yet';
      else if (st.playing) txt = 'Fingroon ' + st.code + ': in step with the room';
      else txt = 'Fingroon ' + st.code + ': paused with the room';
      if (hint) txt += ' - ' + hint;
    } else { dot = 'off'; txt = 'Fingroon: not connected'; }
    ovDot.className = 'd ' + dot;
    if (ovText.textContent !== txt) ovText.textContent = txt;
  }

  function adopt(s) {
    var before = st.on + '|' + st.seq + '|' + (st.playing ? 1 : 0);
    st.status = s.status || 'off';
    st.tabHasVideo = !!s.hasVideo;
    st.err = s.err || '';
    st.code = s.code || '';
    st.on = st.status === 'on' && !!s.watch;
    if (s.watch) {
      var moved = s.watch.seq !== st.seq;
      st.playing = !!s.watch.playing;
      st.at = Number(s.watch.at) || 0;
      st.recvAt = now();
      st.seq = Number(s.watch.seq) || 0;
      st.video = s.watch.video || '';
      st.title = s.watch.title || '';
      if (moved) { hint = ''; apply(); return; }
    }
    render();
    void before;
  }

  try {
    chrome.runtime.onMessage.addListener(function (msg, sender, respond) {
      if (!msg || msg.type !== 'state') return;
      adopt(msg.state || {});
      respond({ ok: true, hasVideo: !!tracked });
    });
  } catch (e) {}

  function hello() {
    try {
      chrome.runtime.sendMessage({ type: 'hello', top: TOP }, function (s) {
        void chrome.runtime.lastError;
        if (s) adopt(s);
      });
    } catch (e) {}
  }
  hello();
  setTimeout(hello, 1500);
  setTimeout(hello, 5000);
  render();
})();
