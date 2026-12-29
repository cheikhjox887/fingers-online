/* Claude, the test-room player. Test deployment only (server starts it when TEST_MODE=1).
   It joins a room over the same HTTP API a phone uses, so it exercises the real protocol,
   and it plays a valid move whenever it is its turn. Everything it does lands in its log,
   which the test page shows in one line. */
const NAME = 'Claude';
const DEVICE = 'claude-bot';
const DOB = '1998-10-28';

function makeBot(opts) {
  const base = opts.base;
  const bots = new Map();          // code -> { playerId, lastIndex, lastMoveAt, err }
  const log = [];                  // { t, code, line, kind }
  const seen = new Set();          // de-duplicate identical log lines
  const streams = new Map();       // code -> AbortController for the bot's own event stream

  function say(code, line, kind) {
    const key = code + '|' + line;
    if (seen.has(key)) return;
    seen.add(key);
    log.push({ t: Date.now(), code: code, line: line, kind: kind || 'move' });
    if (log.length > 200) log.shift();
  }

  async function jpost(path, body) {
    const r = await fetch(base + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body || {})
    });
    let j = null;
    try { j = await r.json(); } catch (e) {}
    return { ok: r.ok, status: r.status, body: j };
  }
  async function jget(path) {
    const r = await fetch(base + path);
    let j = null;
    try { j = await r.json(); } catch (e) {}
    return { ok: r.ok, status: r.status, body: j };
  }

  // the bot holds a real event stream, so the room counts it as present and starts the game
  async function openStream(code, id) {
    try {
      const ac = new AbortController();
      const r = await fetch(base + '/api/events?code=' + encodeURIComponent(code) + '&playerId=' + encodeURIComponent(id), {
        signal: ac.signal, headers: { accept: 'text/event-stream' }
      });
      if (!r.ok || !r.body) return;
      streams.set(code, ac);
      const reader = r.body.getReader();
      (async function pump() { try { for (;;) { const step = await reader.read(); if (step.done) break; } } catch (e) {} })();
    } catch (e) {}
  }

  async function join(code) {
    const r = await jpost('/api/join', { code: code, name: NAME, dob: DOB, device: DEVICE, avatar: '👾' });
    if (!r.ok) { say(code, 'cannot join: ' + ((r.body && r.body.error) || r.status), 'error'); return null; }
    const id = r.body.playerId;
    bots.set(code, { playerId: id, lastIndex: -1, lastTurn: '', lastMoveAt: 0, err: 0 });
    openStream(code, id);
    say(code, 'joined room ' + code, 'info');
    return id;
  }

  function playableCard(hand, top) {
    if (!top) return hand[0] || null;
    const wild = hand.filter(function (c) { return c.c === 'w' || c.v === 'wild' || c.v === 'wild4'; })[0];
    const match = hand.filter(function (c) { return c.c === top.c || String(c.v) === String(top.v); })[0];
    return match || wild || null;
  }
  function bestColour(hand) {
    const counts = {};
    hand.forEach(function (c) { if (c.c && c.c !== 'w') counts[c.c] = (counts[c.c] || 0) + 1; });
    let best = 'r', n = -1;
    Object.keys(counts).forEach(function (k) { if (counts[k] > n) { n = counts[k]; best = k; } });
    return best;
  }

  async function step(code, st) {
    const full = await jget('/api/full?code=' + encodeURIComponent(code));
    if (!full.ok || !full.body) { say(code, 'room state unreadable (' + full.status + ')', 'error'); return; }
    const room = full.body;
    const me = (room.players || []).filter(function (p) { return p.id === st.playerId; })[0];
    if (!me) { say(code, 'the room dropped me', 'error'); bots.delete(code); return; }
    const game = room.game || 'nhie';

    if (!room.started) { st.lastTurn = ''; return; }

    if (game === 'nhie' || game === 'fingers') {
      if (st.lastIndex === room.index) return;
      const card = (room.deck || [])[room.index];
      if (!card) return;
      const answer = Math.random() < 0.5 ? 'have' : 'not';
      const r = await jpost('/api/answer', { code: code, playerId: st.playerId, answer: answer });
      if (!r.ok) { say(code, 'answer refused: ' + ((r.body && r.body.error) || r.status), 'error'); return; }
      st.lastIndex = room.index;
      say(code, 'NHIE card ' + (room.index + 1) + ': answered ' + answer, 'move');
      return;
    }

    if (game === 'tod') {
      if (room.turnId !== st.playerId) { st.lastTurn = ''; return; }
      if (st.lastTurn === 'mine') return;
      st.lastTurn = 'mine';
      const cur = room.state && room.state.current;
      if (cur && cur.kind === 'dare') {
        const r = await jpost('/api/dare/vote', { code: code, playerId: st.playerId, vote: 'done' });
        say(code, 'TOD dare: voted done' + (r.ok ? '' : ' (refused: ' + ((r.body && r.body.error) || r.status) + ')'), r.ok ? 'move' : 'error');
        return;
      }
      const r = await jpost('/api/next', { code: code, playerId: st.playerId });
      say(code, 'TOD: passed the turn on' + (r.ok ? '' : ' (refused: ' + ((r.body && r.body.error) || r.status) + ')'), r.ok ? 'move' : 'error');
      return;
    }

    if (game === 'cc') {
      const g = room.state;
      if (!g || g.phase !== 'play' || g.winner) return;
      const myTurn = g.order && g.order[g.turn] === st.playerId;
      if (!myTurn) { st.lastTurn = ''; return; }
      const hand = (g.hands && g.hands[st.playerId]) || [];
      const top = (g.discard && g.discard[g.discard.length - 1]) || null;
      const key = 't' + (g.turnKey || '') + ':' + hand.length;
      if (st.lastTurn === key) return;
      st.lastTurn = key;
      const card = playableCard(hand, top);
      if (card) {
        const r = await jpost('/api/card/play', { code: code, playerId: st.playerId, cardId: card.id, colour: bestColour(hand) });
        say(code, 'Last Card: played ' + (card.c || '?') + String(card.v || '') + (r.ok ? '' : ' (refused: ' + ((r.body && r.body.error) || r.status) + ')'), r.ok ? 'move' : 'error');
      } else {
        const d = await jpost('/api/card/draw', { code: code, playerId: st.playerId });
        const n = await jpost('/api/card/next', { code: code, playerId: st.playerId });
        say(code, 'Last Card: no playable card, drew one' + (d.ok && n.ok ? '' : ' (draw/next refused)'), d.ok && n.ok ? 'move' : 'error');
      }
      if (hand.length === 2) {
        const c = await jpost('/api/card/call', { code: code, playerId: st.playerId });
        if (c.ok) say(code, 'Last Card: called last card', 'move');
      }
      return;
    }

    // the rest of the games: join, keep the seat warm, and say what it sees once
    if (st.lastTurn !== 'idle') {
      st.lastTurn = 'idle';
      say(code, 'in a ' + game + ' room (no moves from me in this game yet)', 'info');
    }
  }

  let running = false;
  async function tick() {
    if (running) return;
    running = true;
    try {
      for (const entry of Array.from(bots.entries())) {
        try { await step(entry[0], entry[1]); } catch (e) { say(entry[0], 'bot error: ' + String(e && e.message || e), 'error'); }
      }
    } finally { running = false; }
  }

  const timer = setInterval(tick, 1600);
  if (timer.unref) timer.unref();

  return {
    join: join,
    log: function (code) {
      const rows = code ? log.filter(function (r) { return r.code === code; }) : log;
      return rows.slice(-40);
    },
    rooms: function () { return Array.from(bots.keys()); }
  };
}
module.exports = { makeBot: makeBot, NAME: NAME };
