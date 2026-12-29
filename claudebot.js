/* Claude, the test-room player. Test deployment only (server starts it when TEST_MODE=1).
   It joins a room over the same HTTP API a phone uses, so it exercises the real protocol,
   and it plays a valid move whenever it is its turn. Everything it does lands in its log,
   which the test page shows in one line. */
const BOTS = {
  claude: { name: 'Claude', device: 'claude-bot', avatar: '👾' },
  mike: { name: 'Mike', device: 'mike-bot', avatar: '🕹️' }
};
const NAME = BOTS.claude.name;
const DEVICE = BOTS.claude.device;
const DOB = '1998-10-28';

function makeBot(opts) {
  const base = opts.base;
  const who = BOTS[opts.who] || BOTS.claude;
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
    const r = await jpost('/api/join', { code: code, name: who.name, dob: DOB, device: who.device, avatar: who.avatar });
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

    const handler = MOVES[game];
    if (!handler) {
      if (st.lastTurn !== 'idle') { st.lastTurn = 'idle'; say(code, 'in a ' + game + ' room (no moves from me in this game yet)', 'info'); }
      return;
    }
    const res = await handler(code, st, room, st.playerId);
    if (res && res.line) say(code, game.toUpperCase() + ': ' + res.line, res.ok === false ? 'error' : 'move');
  }


  // ---- one legal move per game -------------------------------------------------------
  function firstEmpty(arr) { for (let i = 0; i < arr.length; i++) if (arr[i] === null || arr[i] === undefined) return i; return -1; }
  function mine(room, id) { return (room.players || []).filter(function (p) { return p.id === id; })[0]; }
  function seatTurn(list, turn, id) { return !!(list && list[turn] && (list[turn].pid === id || list[turn] === id)); }

  const MOVES = {
    nhie: async function (code, st, room, id) {
      if (st.lastIndex === room.index) return null;
      const card = (room.deck || [])[room.index];
      if (!card) return null;
      const answer = Math.random() < 0.5 ? 'have' : 'not';
      const r = await jpost('/api/answer', { code: code, playerId: id, answer: answer });
      if (!r.ok) return { ok: false, line: 'answer refused: ' + ((r.body && r.body.error) || r.status) };
      st.lastIndex = room.index;
      return { line: 'card ' + (room.index + 1) + ' answered ' + answer };
    },

    tod: async function (code, st, room, id) {
      if (room.turnId !== id || st.lastTurn === 'mine') return null;
      st.lastTurn = 'mine';
      const cur = room.state && room.state.current;
      if (cur && cur.kind === 'dare') {
        const r = await jpost('/api/dare/vote', { code: code, playerId: id, vote: 'done' });
        return { ok: r.ok, line: r.ok ? 'voted on the dare' : 'vote refused: ' + ((r.body && r.body.error) || r.status) };
      }
      const r = await jpost('/api/next', { code: code, playerId: id });
      return { ok: r.ok, line: r.ok ? 'took my turn and passed it on' : 'next refused: ' + ((r.body && r.body.error) || r.status) };
    },

    xo: async function (code, st, room, id) {
      const g = room.state; if (!g || g.done || g.winner) return null;
      // both players pick at the same time: my pick is only pending until the other one picks
      if (g.picks && g.picks[id] !== undefined) return null;
      const cell = firstEmpty(g.board || []);
      if (cell < 0) return null;
      const mark = (g.marks && g.marks[id]) || '?';
      const r = await jpost('/api/xo/pick', { code: code, playerId: id, cell: cell });
      return { ok: r.ok, line: r.ok ? 'played ' + mark + ' in square ' + (cell + 1) : 'pick refused: ' + ((r.body && r.body.error) || r.status) };
    },

    hang: async function (code, st, room, id) {
      const g = room.state; if (!g || g.done) return null;
      const used = g.guessed || {};
      const word = (g.words && g.words[id]) || '';
      if (!word) return null;
      const left = 'etaoinshrdlucmfwypvbgkjqxz'.split('').filter(function (c) { return !used[c]; });
      if (!left.length) return null;
      const letter = left[Math.floor(Math.random() * Math.min(4, left.length))];
      const r = await jpost('/api/hang/guess', { code: code, playerId: id, letter: letter });
      return { ok: r.ok, line: r.ok ? 'guessed "' + letter + '"' : 'guess refused: ' + ((r.body && r.body.error) || r.status) };
    },

    odd: async function (code, st, room, id) {
      const g = room.state; if (!g || g.gameOver) return null;
      if (g.phase === 'clue') {
        if (!seatTurn(g.order, g.turnIdx, id)) return null;
        const said = (g.clues || []).filter(function (c) { return c && c.pid === id; }).length;
        if (said) return null;
        const cat = g.cat || 'thing';
        const text = ['it is a ' + String(cat).toLowerCase(), 'you use it', 'it is common', 'it is loud'][Math.floor(Math.random() * 4)];
        const r = await jpost('/api/odd/clue', { code: code, playerId: id, text: text });
        return { ok: r.ok, line: r.ok ? 'gave a clue: "' + text + '"' : 'clue refused: ' + ((r.body && r.body.error) || r.status) };
      }
      if (g.phase === 'vote') {
        if (g.votes && g.votes[id]) return null;
        const other = (g.order || []).filter(function (p) { return p !== id; })[0];
        if (!other) return null;
        const r = await jpost('/api/odd/vote', { code: code, playerId: id, targetId: other });
        return { ok: r.ok, line: r.ok ? 'voted for another player' : 'vote refused: ' + ((r.body && r.body.error) || r.status) };
      }
      return null;
    },

    ludo: async function (code, st, room, id) {
      const g = room.state; if (!g || g.winner) return null;
      if (!seatTurn(g.seats, g.turn, id)) return null;
      if (g.phase === 'roll' || g.dice === null || g.dice === undefined) {
        const key = 'r' + g.turn + ':' + (g.dice || '');
        if (st.lastTurn === key) return null;
        st.lastTurn = key;
        const r = await jpost('/api/ludo/roll', { code: code, playerId: id });
        return { ok: r.ok, line: r.ok ? 'rolled the die' : 'roll refused: ' + ((r.body && r.body.error) || r.status) };
      }
      const key = 'm' + g.turn + ':' + g.dice;
      if (st.lastTurn === key) return null;
      st.lastTurn = key;
      const r = await jpost('/api/ludo/move', { code: code, playerId: id, tokenIdx: 0, steps: g.dice });
      if (r.ok) return { line: 'moved token 1 by ' + g.dice };
      const q = await jpost('/api/ludo/next', { code: code, playerId: id });
      return { ok: q.ok, line: 'move refused (' + ((r.body && r.body.error) || r.status) + '), passed' };
    },

    sl: async function (code, st, room, id) {
      const g = room.state; if (!g || g.winner) return null;
      if (!seatTurn(g.players, g.turn, id)) return null;
      const key = 'r' + g.turn + ':' + (g.dice || '');
      if (st.lastTurn === key) return null;
      st.lastTurn = key;
      const r = await jpost('/api/sl/roll', { code: code, playerId: id });
      if (r.ok) { await jpost('/api/sl/next', { code: code, playerId: id }); return { line: 'rolled and moved' }; }
      const q = await jpost('/api/sl/next', { code: code, playerId: id });
      return { ok: q.ok, line: 'roll refused (' + ((r.body && r.body.error) || r.status) + '), passed' };
    },

    c4: async function (code, st, room, id) {
      const g = room.state; if (!g || g.winner) return null;
      if (!seatTurn(g.seats, g.turn, id)) return null;
      const board = g.board || [];
      const cols = (board[0] || []).length;
      const order = [3, 2, 4, 1, 5, 0, 6].filter(function (c) { return c < cols; });
      const col = order.filter(function (c) { return board[0][c] === null || board[0][c] === undefined; })[0];
      if (col === undefined) return null;
      const key = 'd' + g.turn + ':' + (g.log || []).length;
      if (st.lastTurn === key) return null;
      st.lastTurn = key;
      const r = await jpost('/api/c4/drop', { code: code, playerId: id, col: col });
      return { ok: r.ok, line: r.ok ? 'dropped a disc in column ' + (col + 1) : 'drop refused: ' + ((r.body && r.body.error) || r.status) };
    },

    prop: async function (code, st, room, id) {
      const g = room.state; if (!g || g.winner) return null;
      if (!seatTurn(g.seats, g.turn, id)) return null;
      const key = 'p' + g.turn + ':' + (g.dice || '') + ':' + (g.pending ? '1' : '0');
      if (st.lastTurn === key) return null;
      st.lastTurn = key;
      if (g.phase === 'roll' || !g.dice) {
        const r = await jpost('/api/prop/roll', { code: code, playerId: id });
        return { ok: r.ok, line: r.ok ? 'rolled the dice' : 'roll refused: ' + ((r.body && r.body.error) || r.status) };
      }
      if (g.pending) {
        const r = await jpost('/api/prop/buy', { code: code, playerId: id });
        if (r.ok) return { line: 'bought the place I landed on' };
      }
      const r = await jpost('/api/prop/next', { code: code, playerId: id });
      return { ok: r.ok, line: r.ok ? 'ended my turn' : 'next refused: ' + ((r.body && r.body.error) || r.status) };
    },

    escape: async function (code, st, room, id) {
      const g = room.state;
      const key = 'e' + (g && g.stage ? g.stage : '0');
      if (st.lastTurn === key) return null;
      st.lastTurn = key;
      const r = await jpost('/api/escape/begin', { code: code, playerId: id });
      return { ok: r.ok, line: r.ok ? 'started the room' : 'begin refused: ' + ((r.body && r.body.error) || r.status) };
    },

    ihj: async function (code, st, room, id) {
      const g = room.state; if (!g) return null;
      if (g.phase === 'pick' || !g.letter) {
        if (st.lastTurn === 'letter') return null;
        st.lastTurn = 'letter';
        const r = await jpost('/api/ihj/letter', { code: code, playerId: id, letter: 'S' });
        return { ok: r.ok, line: r.ok ? 'picked the letter S' : 'letter refused: ' + ((r.body && r.body.error) || r.status) };
      }
      const answered = g.answers && g.answers[id];
      if (!answered) {
        const r = await jpost('/api/ihj/answers', { code: code, playerId: id, answers: {} });
        return { ok: r.ok, line: r.ok ? 'sent my answers' : 'answers refused: ' + ((r.body && r.body.error) || r.status) };
      }
      return null;
    },

    bb: async function (code, st, room, id) {
      const g = room.state; if (!g || g.over || g.winner) return null;
      const mineBoard = g.state && g.state[id] && g.state[id].board;
      if (!mineBoard) return null;
      const i = mineBoard.indexOf(0);
      if (i < 0) return null;
      const key = 'b' + i;
      if (st.lastTurn === key) return null;
      st.lastTurn = key;
      const r = await jpost('/api/bb/place', { code: code, playerId: id, pieceIdx: 0, r: Math.floor(i / 8), c: i % 8 });
      return { ok: r.ok, line: r.ok ? 'placed a piece at row ' + (Math.floor(i / 8) + 1) + ', column ' + ((i % 8) + 1) : 'place refused: ' + ((r.body && r.body.error) || r.status) };
    }
  };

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
module.exports = { makeBot: makeBot, BOTS: BOTS };
