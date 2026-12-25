const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const QUESTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf8'));
const DECKS = ['warmup', 'party', 'spicy', 'deep'];
const PORT = process.env.PORT || 3000;

const rooms = new Map();
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const STORE = path.join(DATA_DIR, 'rooms.json');
let saveTimer = null;

function loadRooms() {
  try {
    const raw = fs.readFileSync(STORE, 'utf8');
    const saved = JSON.parse(raw);
    Object.keys(saved).forEach(function (code) {
      const r = saved[code];
      r.clients = new Set();
      r.advanceAt = 0;
      if (!r.decks) r.decks = DECKS.slice();
      if (!r.custom) r.custom = [];
      if (!r.mode) r.mode = 'fingers';
      if (typeof r.answeredCards !== 'number') r.answeredCards = 0;
      if (typeof r.skippedCards !== 'number') r.skippedCards = 0;
      r.players.forEach(function (p) { if (typeof p.have !== 'number') p.have = 0; if (typeof p.not !== 'number') p.not = 0; });
      r.players.forEach(function (p) { p.connected = false; });
      rooms.set(code, r);
    });
    console.log('restored ' + rooms.size + ' rooms');
  } catch (e) { console.log('no saved rooms'); }
}
function saveRooms() {
  if (saveTimer) return;
  saveTimer = setTimeout(function () {
    saveTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const out = {};
      rooms.forEach(function (r, code) {
        out[code] = {
          code: r.code, host: r.host, deck: r.deck, decks: r.decks || DECKS.slice(), custom: r.custom || [],
          index: r.index, chat: r.chat || [], mode: r.mode, answeredCards: r.answeredCards, skippedCards: r.skippedCards,
          players: r.players.map(function (p) {
            return { id: p.id, name: p.name, avatar: p.avatar, answer: p.answer, score: p.score, have: p.have || 0, not: p.not || 0 };
          })
        };
      });
      fs.writeFileSync(STORE, JSON.stringify(out));
    } catch (e) { console.log('save failed', e.message); }
  }, 400);
}
loadRooms();

function code4() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c = '';
  for (let i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)];
  return rooms.has(c) ? code4() : c;
}
function buildDeck(list) {
  const use = Array.isArray(list) && list.length ? list : DECKS;
  const all = [];
  use.forEach(function (d) {
    (QUESTIONS[d] ? QUESTIONS[d].q : []).forEach(function (q) { all.push({ text: q, tier: d }); });
  });
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = all[i]; all[i] = all[j]; all[j] = t;
  }
  return all;
}
function newRoom(code, hostId) {
  return { code: code, host: hostId, deck: buildDeck(DECKS), decks: DECKS.slice(), custom: [], index: 0, players: [], clients: new Set(), advanceAt: 0, chat: [], mode: 'fingers', answeredCards: 0, skippedCards: 0 };
}
function insertCustom(room, text, by) {
  const card = { text: text, tier: 'yours', by: by };
  room.custom.push(card);
  const at = Math.min(room.index + 1, room.deck.length);
  room.deck.splice(at, 0, card);
  return card;
}
function publicState(room) {
  const card = room.deck[room.index] || null;
  return {
    code: room.code,
    host: room.host,
    index: room.index,
    total: room.deck.length,
    tier: card ? card.tier : '',
    by: card && card.by ? card.by : null,
    question: card ? card.text : '',
    decks: room.decks || DECKS.slice(),
    customCount: (room.custom || []).length,
    players: room.players.map(function (p) {
      return { id: p.id, name: p.name, avatar: p.avatar, answer: p.answer, score: p.score, have: p.have || 0, not: p.not || 0, connected: p.connected };
    }),
    done: room.index >= room.deck.length,
    mode: room.mode || 'fingers',
    answeredCards: room.answeredCards || 0,
    skippedCards: room.skippedCards || 0,
    chat: (room.chat || []).slice(-60)
  };
}
function broadcast(room) {
  room.lastActive = Date.now();
  saveRooms();
  const payload = 'data: ' + JSON.stringify(publicState(room)) + '\n\n';
  room.clients.forEach(function (res) {
    try { res.write(payload); } catch (e) {}
  });
  maybeAdvance(room);
}
function maybeAdvance(room) {
  if (room.advanceAt) return;
  const active = room.players.filter(function (p) { return p.connected; });
  if (!active.length) return;
  const answered = active.filter(function (p) { return p.answer; });
  if (answered.length < active.length) return;
  room.advanceAt = Date.now() + 1400;
  setTimeout(function () {
    room.advanceAt = 0;
    if (room.index < room.deck.length) {
      room.index += 1;
      room.answeredCards = (room.answeredCards || 0) + 1;
    }
    room.players.forEach(function (p) { p.answer = null; });
    broadcast(room);
  }, 1400);
}
function readBody(req, cb) {
  let body = '';
  req.on('data', function (c) { body += c; if (body.length > 1e6) req.destroy(); });
  req.on('end', function () {
    try { cb(JSON.parse(body || '{}')); } catch (e) { cb({}); }
  });
}
function json(res, code, obj) {
  const s = JSON.stringify(obj);
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(s);
}
function cleanName(v) { return String(v || '').replace(/\s+/g, ' ').trim().slice(0, 16); }
function cleanAvatar(v) {
  const ok = ['🦊','🐱','🐶','🐼','🐸','🐵','🦁','🦄','🐙','🦖','🤖','👻','👽','🦉','🐻','🐧','🐨','🐯'];
  return ok.indexOf(v) > -1 ? v : ok[Math.floor(Math.random() * ok.length)];
}

// drop rooms nobody has touched for 12h
setInterval(function () {
  const cutoff = Date.now() - 12 * 60 * 60 * 1000;
  let changed = false;
  rooms.forEach(function (r, code) {
    if (!r.clients.size && (r.lastActive || 0) < cutoff) { rooms.delete(code); changed = true; }
  });
  if (changed) saveRooms();
}, 60 * 60 * 1000);

const server = http.createServer(function (req, res) {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;

  if (req.method === 'POST' && p === '/api/create') {
    return readBody(req, function (b) {
      const id = crypto.randomUUID();
      const code = code4();
      const room = newRoom(code, id);
      room.players.push({ id: id, name: cleanName(b.name) || 'Host', avatar: cleanAvatar(b.avatar), answer: null, score: 0, have: 0, not: 0, connected: false });
      rooms.set(code, room);
      saveRooms();
      return json(res, 200, { code: code, playerId: id, token: id });
    });
  }

  if (req.method === 'POST' && p === '/api/join') {
    return readBody(req, function (b) {
      const code = String(b.code || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) return json(res, 404, { error: 'no room with that code' });
      if (room.players.length >= 12) return json(res, 409, { error: 'room is full' });
      const id = crypto.randomUUID();
      room.players.push({ id: id, name: cleanName(b.name) || 'Player', avatar: cleanAvatar(b.avatar), answer: null, score: 0, have: 0, not: 0, connected: false });
      broadcast(room);
      return json(res, 200, { code: code, playerId: id, token: id });
    });
  }

  if (req.method === 'GET' && p === '/api/full') {
    const room = rooms.get(String(u.searchParams.get('code') || '').toUpperCase());
    if (!room) return json(res, 404, { error: 'no room' });
    return json(res, 200, {
      code: room.code,
      deck: room.deck,
      index: room.index,
      players: room.players.map(function (p) { return { id: p.id, name: p.name, avatar: p.avatar, have: p.have || 0, not: p.not || 0 }; }),
      chat: room.chat || [],
      mode: room.mode || 'fingers',
      answeredCards: room.answeredCards || 0,
      skippedCards: room.skippedCards || 0,
      decks: room.decks || DECKS.slice(),
      custom: room.custom || []
    });
  }

  if (req.method === 'POST' && p === '/api/restore') {
    return readBody(req, function (b) {
      const code = String(b.code || '').toUpperCase();
      if (!code || code.length !== 4) return json(res, 400, { error: 'bad code' });
      if (rooms.has(code)) return json(res, 200, { ok: true, existed: true });
      const snap = b.snapshot || {};
      if (!Array.isArray(snap.deck) || !snap.deck.length || !Array.isArray(snap.players) || !snap.players.length) {
        return json(res, 400, { error: 'bad snapshot' });
      }
      const room = {
        code: code,
        host: snap.players[0].id,
        deck: snap.deck.slice(0, 400).map(function (c) { return { text: String(c.text || '').slice(0, 200), tier: String(c.tier || 'party'), by: c.by || undefined }; }),
        decks: Array.isArray(snap.decks) && snap.decks.length ? snap.decks.filter(function (d) { return DECKS.indexOf(d) > -1; }) : DECKS.slice(),
        custom: Array.isArray(snap.custom) ? snap.custom.slice(0, 40) : [],
        index: Math.max(0, Math.min(Number(snap.index) || 0, snap.deck.length)),
        players: snap.players.slice(0, 12).map(function (p) {
          return { id: String(p.id), name: cleanName(p.name) || 'Player', avatar: cleanAvatar(p.avatar), answer: null, score: 0, have: Number(p.have) || 0, not: Number(p.not) || 0, connected: false, conns: 0 };
        }),
        clients: new Set(),
        advanceAt: 0,
        chat: Array.isArray(snap.chat) ? snap.chat.slice(-200) : [],
        mode: snap.mode === 'points' ? 'points' : 'fingers',
        answeredCards: Number(snap.answeredCards) || 0,
        skippedCards: Number(snap.skippedCards) || 0
      };
      rooms.set(code, room);
      saveRooms();
      console.log('restored room ' + code + ' from a client snapshot');
      return json(res, 200, { ok: true, existed: false });
    });
  }

  if (req.method === 'GET' && p === '/api/events') {
    const code = String(u.searchParams.get('code') || '').toUpperCase();
    const pid = u.searchParams.get('playerId') || '';
    const room = rooms.get(code);
    if (!room) return json(res, 404, { error: 'no room' });
    const me = room.players.find(function (x) { return x.id === pid; });
    if (!me) return json(res, 403, { error: 'not in room' });
    res.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-store',
      connection: 'keep-alive',
      'x-accel-buffering': 'no'
    });
    res.write('retry: 2000\n\n');
    me.conns = (me.conns || 0) + 1;
    me.connected = true;
    room.clients.add(res);
    res.write('data: ' + JSON.stringify(publicState(room)) + '\n\n');
    broadcast(room);
    const ping = setInterval(function () { try { res.write(': ping\n\n'); } catch (e) {} }, 20000);
    req.on('close', function () {
      clearInterval(ping);
      room.clients.delete(res);
      me.conns = Math.max(0, (me.conns || 1) - 1);
      me.connected = me.conns > 0;
      broadcast(room);
    });
    return;
  }

  if (req.method === 'POST' && p === '/api/answer') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (b.answer !== 'have' && b.answer !== 'not') return json(res, 400, { error: 'bad answer' });
      me.answer = b.answer;
      if (b.answer === 'have') me.have = (me.have || 0) + 1; else me.not = (me.not || 0) + 1;
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.index < room.deck.length) {
        room.index += 1;
        room.skippedCards = (room.skippedCards || 0) + 1;
      }
      room.players.forEach(function (x) { x.answer = null; });
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/decks') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const want = (Array.isArray(b.decks) ? b.decks : []).filter(function (d) { return DECKS.indexOf(d) > -1; });
      if (!want.length) return json(res, 400, { error: 'pick at least one deck' });
      room.decks = DECKS.filter(function (d) { return want.indexOf(d) > -1; });
      room.deck = buildDeck(room.decks);
      (room.custom || []).forEach(function (c, i) {
        room.deck.splice(Math.min(1 + i, room.deck.length), 0, c);
      });
      room.index = 0;
      room.players.forEach(function (x) { x.answer = null; });
      broadcast(room);
      return json(res, 200, { ok: true, decks: room.decks, total: room.deck.length });
    });
  }

  if (req.method === 'POST' && p === '/api/custom') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      let text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 160);
      text = text.replace(/^never\s+have\s+i\s+ever,?\s*/i, '');
      if (text.length < 6) return json(res, 400, { error: 'a bit longer, please' });
      if ((room.custom || []).length >= 40) return json(res, 400, { error: 'enough questions for now' });
      insertCustom(room, text, me.name);
      broadcast(room);
      return json(res, 200, { ok: true, total: room.deck.length });
    });
  }

  if (req.method === 'POST' && p === '/api/skip') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.index < room.deck.length) {
        room.index += 1;
        room.skippedCards = (room.skippedCards || 0) + 1;
      }
      room.players.forEach(function (x) { x.answer = null; });
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/mode') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (b.mode !== 'fingers' && b.mode !== 'points') return json(res, 400, { error: 'bad mode' });
      room.mode = b.mode;
      broadcast(room);
      return json(res, 200, { ok: true, mode: room.mode });
    });
  }

  if (req.method === 'POST' && p === '/api/restart') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      room.deck = buildDeck(room.decks || DECKS);
      (room.custom || []).forEach(function (c, i) { room.deck.splice(Math.min(1 + i, room.deck.length), 0, c); });
      room.index = 0;
      room.answeredCards = 0;
      room.skippedCards = 0;
      room.players.forEach(function (p) { p.answer = null; p.have = 0; p.not = 0; });
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/chat') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const text = String(b.text || '').replace(/\s+/g, ' ').trim().slice(0, 240);
      if (!text) return json(res, 400, { error: 'empty' });
      if (!room.chat) room.chat = [];
      room.chat.push({ id: crypto.randomUUID(), name: me.name, avatar: me.avatar, text: text, ts: Date.now() });
      if (room.chat.length > 200) room.chat = room.chat.slice(-200);
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  // static
  let file = p === '/' ? '/index.html' : p;
  const full = path.join(__dirname, path.normalize(file).replace(/^(\.\.[\/\\])+/, ''));
  fs.readFile(full, function (err, data) {
    if (err) { res.writeHead(404); return res.end('not found'); }
    const ext = path.extname(full);
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
    res.writeHead(200, { 'content-type': types[ext] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  });
});

server.listen(PORT, function () { console.log('fingers-online on ' + PORT); });
