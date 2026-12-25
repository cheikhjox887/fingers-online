const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const QUESTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf8'));
const DECKS = ['warmup', 'party', 'spicy'];
const PORT = process.env.PORT || 3000;

const rooms = new Map();

function code4() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c = '';
  for (let i = 0; i < 4; i++) c += A[Math.floor(Math.random() * A.length)];
  return rooms.has(c) ? code4() : c;
}
function buildDeck() {
  const all = [];
  DECKS.forEach(function (d) {
    (QUESTIONS[d] ? QUESTIONS[d].q : []).forEach(function (q) { all.push({ text: q, tier: d }); });
  });
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = all[i]; all[i] = all[j]; all[j] = t;
  }
  return all;
}
function newRoom(code, hostId) {
  return { code: code, host: hostId, deck: buildDeck(), index: 0, players: [], clients: new Set(), advanceAt: 0 };
}
function publicState(room) {
  const card = room.deck[room.index] || null;
  return {
    code: room.code,
    host: room.host,
    index: room.index,
    total: room.deck.length,
    tier: card ? card.tier : '',
    question: card ? card.text : '',
    players: room.players.map(function (p) {
      return { id: p.id, name: p.name, avatar: p.avatar, answer: p.answer, score: p.score, connected: p.connected };
    }),
    done: room.index >= room.deck.length
  };
}
function broadcast(room) {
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
    room.index += 1;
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

const server = http.createServer(function (req, res) {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;

  if (req.method === 'POST' && p === '/api/create') {
    return readBody(req, function (b) {
      const id = crypto.randomUUID();
      const code = code4();
      const room = newRoom(code, id);
      room.players.push({ id: id, name: cleanName(b.name) || 'Host', avatar: cleanAvatar(b.avatar), answer: null, score: 0, connected: false });
      rooms.set(code, room);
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
      room.players.push({ id: id, name: cleanName(b.name) || 'Player', avatar: cleanAvatar(b.avatar), answer: null, score: 0, connected: false });
      broadcast(room);
      return json(res, 200, { code: code, playerId: id, token: id });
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
    me.connected = true;
    room.clients.add(res);
    res.write('data: ' + JSON.stringify(publicState(room)) + '\n\n');
    broadcast(room);
    const ping = setInterval(function () { try { res.write(': ping\n\n'); } catch (e) {} }, 20000);
    req.on('close', function () {
      clearInterval(ping);
      room.clients.delete(res);
      me.connected = false;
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
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      room.index += 1;
      room.players.forEach(function (x) { x.answer = null; });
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
