/* Fingroon watch together - popup */
var $ = function (id) { return document.getElementById(id); };

function send(msg) {
  return new Promise(function (res) {
    try {
      chrome.runtime.sendMessage(msg, function (s) {
        void chrome.runtime.lastError;
        res(s || null);
      });
    } catch (e) { res(null); }
  });
}

function setStatus(kind, text) {
  $('dot').className = 'dot ' + kind;
  $('status').textContent = text;
  $('status').className = kind === 'err' ? 'err' : '';
}

function render(s) {
  if (!s) { setStatus('off', 'Not connected'); return; }
  if (s.code && !$('code').value) $('code').value = s.code;
  if (s.name && !$('name').value) $('name').value = s.name;
  if (s.dob && !$('dob').value) $('dob').value = s.dob;

  if (s.status === 'on') {
    setStatus('on', 'Connected to room ' + s.code);
  } else if (s.status === 'connecting') {
    setStatus('wait', 'Connecting...');
  } else if (s.status === 'error') {
    setStatus('err', s.err || 'Something went wrong');
    if (/pin/i.test(s.err || '')) $('pinRow').classList.remove('hide');
  } else if (s.status === 'off' && s.err) {
    setStatus('wait', s.err);
  } else {
    setStatus('off', 'Not connected');
  }

  var box = $('roomBox');
  if (s.status === 'on' && s.watch) {
    box.classList.remove('hide');
    box.innerHTML = 'Room <b>' + s.code + '</b> &middot; ' +
      (s.watch.playing ? 'playing' : 'paused') +
      (s.watch.byName ? ' (last move: ' + s.watch.byName + ')' : '');
  } else if (s.status === 'on') {
    box.classList.remove('hide');
    box.innerHTML = 'Room <b>' + s.code + '</b> &middot; connected';
  } else {
    box.classList.add('hide');
  }
  $('connect').disabled = s.status === 'on' || s.status === 'connecting';
  $('disconnect').disabled = s.status === 'off';
}

function refresh() { send({ type: 'get' }).then(render); }

$('connect').addEventListener('click', function () {
  var code = ($('code').value || '').toUpperCase().trim();
  if (!code) { setStatus('err', 'Type the room code first.'); return; }
  setStatus('wait', 'Connecting...');
  send({
    type: 'connect',
    code: code,
    name: ($('name').value || '').trim(),
    dob: $('dob').value || '',
    pin: ($('pin').value || '').trim()
  }).then(render);
});

$('create').addEventListener('click', function () {
  setStatus('wait', 'Making the room...');
  send({
    type: 'create',
    name: ($('name').value || '').trim(),
    dob: $('dob').value || '',
    pin: ($('pin').value || '').trim()
  }).then(function (s) {
    render(s);
    if (s && s.code) { $('code').value = s.code; }
  });
});

$('disconnect').addEventListener('click', function () {
  send({ type: 'disconnect' }).then(render);
});

$('code').addEventListener('input', function () {
  this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
});

refresh();
/* the room connection settles a moment after the join returns */
setInterval(refresh, 2000);
