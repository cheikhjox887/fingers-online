/* Test page only: a small badge that releases the build you are looking at to the live site.
   It exists only when the server runs with TEST_MODE=1, which is the test deployment. */
(function () {
  if (window.__testbar) return;
  window.__testbar = 1;
  var REPO = '/api/release';
  var build = '';
  var busy = false;

  var css = document.createElement('style');
  css.textContent = [
    '#testbar{position:fixed;left:0;top:38%;z-index:9500;font:600 12px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;color:#fbfbfb;display:flex;flex-direction:column;align-items:flex-start;gap:6px}',
    '#tbOpen{border:1px solid rgba(255,255,255,.18);border-left:0;background:rgba(24,20,34,.92);color:#fbfbfb;border-radius:0 10px 10px 0;padding:10px 5px;font:inherit;display:flex;align-items:center;gap:4px;box-shadow:0 8px 22px rgba(0,0,0,.45);writing-mode:vertical-rl;transform:rotate(180deg);letter-spacing:.5px}',
    '#tbOpen .dot{width:7px;height:7px;border-radius:999px;background:#faa61a;display:inline-block}',
    '#tbPanel{position:absolute;left:30px;top:0;background:rgba(20,17,28,.97);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:10px;min-width:200px;max-width:250px;box-shadow:0 14px 34px rgba(0,0,0,.55)}',
    '#tbPanel[hidden]{display:none}',
    '#tbHash{font:500 11px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;color:#b5bac1;margin-bottom:8px;word-break:break-all}',
    '#tbGo{border:0;background:#5865f2;color:#fff;border-radius:10px;padding:9px 12px;font:inherit;width:100%}',
    '#tbGo:disabled{opacity:.6}',
    '#tbRow{display:flex;gap:6px;margin-top:8px}',
    '#tbRow[hidden]{display:none}',
    '#tbGo[hidden]{display:none}',
    '#tbRow button{flex:1 1 0;border:0;border-radius:10px;padding:9px 8px;font:inherit}',
    '#tbYes{background:#ed4245;color:#fff}#tbNo{background:#2b2d31;color:#fbfbfb}',
    '#tbMsg{margin-top:8px;font:500 11px/1.35 system-ui,sans-serif;color:#b5bac1}',
    '#tbBotRow{margin-top:8px;border-top:1px solid rgba(255,255,255,.1);padding-top:8px}',
    '#tbBotRow[hidden]{display:none}',
    '#tbBot{width:100%;border:0;border-radius:10px;padding:9px 10px;font:inherit;background:#2b2d31;color:#fbfbfb}',
    '#tbBot:disabled{opacity:.6}',
    '#tbBotLog{margin-top:6px;font:500 11px/1.35 ui-monospace,monospace;color:#9aa0a6;word-break:break-word}',
    '#tbBotLog.bad{color:#f38688}',
    '#tbLive{margin-top:4px;font:500 11px/1.3 ui-monospace,monospace;color:#9aa0a6}'
  ].join('');
  document.head.appendChild(css);

  var wrap = document.createElement('div');
  wrap.id = 'testbar';
  wrap.innerHTML =
    '<button id="tbOpen" type="button"><span class="dot"></span><span id="tbOpenTxt">Test</span></button>' +
    '<div id="tbPanel" hidden>' +
    '  <div id="tbHash">build ...</div>' +
    '  <button id="tbGo" type="button">Update to main page</button>' +
    '  <div id="tbRow" hidden>' +
    '    <button id="tbYes" type="button">Release</button>' +
    '    <button id="tbNo" type="button">Cancel</button>' +
    '  </div>' +
    '  <div id="tbBotRow" hidden>' +
    '    <button id="tbBot" type="button">Add Claude to this room</button>' +
    '    <div id="tbBotLog"></div>' +
    '  </div>' +
    '  <div id="tbMsg"></div>' +
    '  <div id="tbLive"></div>' +
    '</div>';
  function mount() {
    if (document.body) document.body.appendChild(wrap);
    else document.addEventListener('DOMContentLoaded', mount);
  }
  mount();

  var open = document.getElementById('tbOpen');
  var panel = document.getElementById('tbPanel');
  var hashEl = document.getElementById('tbHash');
  var go = document.getElementById('tbGo');
  var row = document.getElementById('tbRow');
  var yes = document.getElementById('tbYes');
  var no = document.getElementById('tbNo');
  var msg = document.getElementById('tbMsg');
  var liveEl = document.getElementById('tbLive');

  fetch('/api/version', { cache: 'no-store' })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      build = String(j.build || '');
      hashEl.textContent = 'test build ' + build;
      document.getElementById('tbOpenTxt').textContent = 'Test ' + build.slice(0, 6);
    })
    .catch(function () { hashEl.textContent = 'build unknown'; });

  function liveCheck() {
    fetch('/api/live-version', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var lb = String(j.build || '');
        if (!lb) { liveEl.textContent = ''; return; }
        liveEl.textContent = lb === build ? 'main page is this build (' + lb + ')' : 'main page now: ' + lb;
      })
      .catch(function () { liveEl.textContent = ''; });
  }

  // the bot lives on the test deployment only; the button shows when this page is in a room
  var botRow = document.getElementById('tbBotRow');
  var botBtn = document.getElementById('tbBot');
  var botLog = document.getElementById('tbBotLog');
  var botTimer = null;
  function roomCode() {
    try { return (window.S && S.code) ? String(S.code).toUpperCase() : ''; } catch (e) { return ''; }
  }
  function botPoll() {
    var code = roomCode();
    if (!code) return;
    fetch('/api/test/bot/log?code=' + encodeURIComponent(code), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var last = j && j.last;
        if (!last) { botLog.textContent = 'Claude has not joined yet'; botLog.className = ''; return; }
        botLog.textContent = last.line;
        botLog.className = last.kind === 'error' ? 'bad' : '';
      })
      .catch(function () {});
  }
  function syncBotRow() {
    if (!botRow) return;
    var inRoom = !!roomCode();
    botRow.hidden = !inRoom;
    if (inRoom && !botTimer) { botPoll(); botTimer = setInterval(botPoll, 4000); }
    if (!inRoom && botTimer) { clearInterval(botTimer); botTimer = null; }
  }
  if (botBtn) {
    botBtn.addEventListener('click', function () {
      var code = roomCode();
      if (!code) return;
      botBtn.disabled = true;
      botLog.className = '';
      botLog.textContent = 'adding Claude...';
      fetch('/api/test/bot/add', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: code })
      }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (o) {
          botBtn.disabled = false;
          if (!o.ok || !o.j.ok) { botLog.className = 'bad'; botLog.textContent = (o.j && o.j.error) || 'could not add Claude'; return; }
          botBtn.textContent = 'Claude is in the room';
          botPoll();
        })
        .catch(function (e) { botBtn.disabled = false; botLog.className = 'bad'; botLog.textContent = 'could not add Claude'; });
    });
  }
  setInterval(syncBotRow, 2000);
  setTimeout(syncBotRow, 1500);

  open.addEventListener('click', function () {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) liveCheck();
  });
  go.addEventListener('click', function () {
    if (busy || !build) return;
    go.hidden = true; row.hidden = false;
    msg.textContent = 'Update the main page to ' + build + '?';
  });
  no.addEventListener('click', function () {
    row.hidden = true; go.hidden = false; msg.textContent = '';
  });
  yes.addEventListener('click', function () {
    if (busy) return;
    busy = true;
    yes.disabled = true; no.disabled = true;
    msg.textContent = 'releasing ' + build + '...';
    fetch(REPO, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ build: build })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (o) {
        if (!o.ok || !o.j.ok) throw new Error((o.j && o.j.error) || 'release failed');
        msg.textContent = 'updated the main page to ' + build + '. it takes a few minutes to rebuild.';
        row.hidden = true; go.hidden = false; yes.disabled = false; no.disabled = false;
        var tries = 0;
        var t = setInterval(function () {
          tries++;
          liveCheck();
          fetch('/api/live-version', { cache: 'no-store' }).then(function (r) { return r.json(); })
            .then(function (j) { if (String(j.build || '') === build || tries > 40) clearInterval(t); })
            .catch(function () { if (tries > 40) clearInterval(t); });
        }, 15000);
      })
      .catch(function (e) {
        msg.textContent = 'not updated: ' + e.message;
        row.hidden = true; go.hidden = false; yes.disabled = false; no.disabled = false;
      })
      .then(function () { busy = false; });
  });
})();
