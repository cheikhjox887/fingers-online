const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const QUESTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf8'));
let TOD = { truths: [], dares: [] };
try { TOD = JSON.parse(fs.readFileSync(path.join(__dirname, 'truthordare.json'), 'utf8')); }
catch (e) { TOD = (QUESTIONS.tod || { truths: [], dares: [] }); }
const TOD18 = QUESTIONS.tod18 || { truths: [], dares: [] };
const BUILD = crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname, 'index.html'))).digest('hex').slice(0, 12);
const DECKS = ['warmup', 'party', 'spicy', 'deep'];
const CATEGORIES = {
  popular: { label: 'Popular', decks: ['party', 'spicy'] },
  normal: { label: 'Normal', decks: ['warmup', 'party'] },
  party: { label: 'Party', decks: ['party', 'spicy', 'deep'] },
  couple: { label: 'For Couple', decks: ['deep', 'spicy'] },
  teens: { label: 'Teens', decks: ['warmup', 'party'] }
};
function categoryOf(key) { return CATEGORIES[key] || CATEGORIES.popular; }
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
      if (!r.mode) r.mode = 'points';
      if (!r.stats) r.stats = {};
      if (r.pinHash === undefined) r.pinHash = null;
      if (!r.name) r.name = 'Room';
      if (typeof r.public !== 'boolean') r.public = false;
      if (typeof r.started !== 'boolean') r.started = false;
      if (r.game !== 'tod') r.game = 'nhie';
      if (r.game === 'tod' && !r.piles) r.piles = { truth: (TOD.truths || []).slice(), dare: (TOD.dares || []).slice() };
      if (r.game === 'tod' && r.current === undefined) r.current = null;
      if (typeof r.mature !== 'boolean') r.mature = false;
      if (!r.category || !CATEGORIES[r.category]) r.category = 'popular';
      r.players.forEach(function (p) { if (typeof p.truths !== 'number') p.truths = 0; if (typeof p.dares !== 'number') p.dares = 0; });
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
          pinHash: r.pinHash || null, name: r.name || 'Room', public: !!r.public, started: !!r.started,
          game: r.game || 'nhie', mature: !!r.mature, category: r.category || 'popular', piles: r.piles || null, turnId: r.turnId || null, current: r.current || null,
          index: r.index, chat: r.chat || [], mode: 'points', answeredCards: r.answeredCards, skippedCards: r.skippedCards, stats: r.stats || {},
          players: r.players.map(function (p) {
            return { id: p.id, name: p.name, avatar: p.avatar, photo: p.photo || null, answer: p.answer, score: p.score, have: p.have || 0, not: p.not || 0, truths: p.truths || 0, dares: p.dares || 0 };
          })
        };
      });
      fs.writeFileSync(STORE, JSON.stringify(out));
    } catch (e) { console.log('save failed', e.message); }
  }, 400);
}
loadRooms();

const ID_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newCode() {
  const bytes = crypto.randomBytes(20);
  let c = '';
  for (let i = 0; i < 20; i++) c += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  return rooms.has(c) ? newCode() : c;
}
function newPublicCode() {
  const bytes = crypto.randomBytes(8);
  let c = '';
  for (let i = 0; i < 6; i++) c += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  return rooms.has(c) ? newPublicCode() : c;
}
function cleanRoomName(v) { return String(v || '').replace(/\s+/g, ' ').trim().slice(0, 24); }
function pinHash(pin) {
  if (!pin) return null;
  return crypto.createHash('sha256').update(String(pin).trim()).digest('hex');
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function buildDeck(list) {
  const want = Array.isArray(list) && list.length ? list : DECKS;
  const all = [];
  want.forEach(function (d) {
    let cards = [];
    if (String(d).indexOf('cat:') === 0) {
      const key = String(d).slice(4);
      const src = (QUESTIONS.cats || {})[key];
      cards = ((src && src.q) || []).map(function (q) { return { text: q, tier: key }; });
    } else if (DECKS.indexOf(d) > -1) {
      cards = (QUESTIONS[d] ? QUESTIONS[d].q : []).map(function (q) { return { text: q, tier: d }; });
    }
    shuffle(cards).forEach(function (c) { all.push(c); });
  });
  return all;
}
function tierOf(room, i) {
  const c = room.deck[i];
  return c ? (c.tier || 'party') : null;
}
function bump(room, tier, kind, playerId) {
  if (!tier) return;
  if (!room.stats) room.stats = {};
  if (!room.stats[tier]) room.stats[tier] = { answered: 0, skipped: 0, players: {} };
  const s = room.stats[tier];
  if (kind === 'answered') s.answered += 1;
  else if (kind === 'skipped') s.skipped += 1;
  else if (playerId) {
    if (!s.players[playerId]) s.players[playerId] = { have: 0, not: 0 };
    if (kind === 'have') s.players[playerId].have += 1;
    if (kind === 'not') s.players[playerId].not += 1;
  }
}
function newRoom(code, hostId) {
  return { code: code, host: hostId, name: 'Room', public: false, started: false, createdAt: Date.now(), game: 'nhie', mature: false, category: 'popular', piles: null, turnId: null, current: null, deck: buildDeck(CATEGORIES.popular.decks), decks: DECKS.slice(), custom: [], index: 0, players: [], clients: new Set(), advanceAt: 0, chat: [], mode: 'points', answeredCards: 0, skippedCards: 0, stats: {} };
}
function insertCustom(room, text, by, byId) {
  const card = { text: text, tier: 'yours', by: by };
  room.custom.push({ text: text, by: by, byId: byId || null });
  room.deck.push(card);
  return card;
}
function connectedIds(room) {
  return room.players.filter(function (p) { return p.connected; }).map(function (p) { return p.id; });
}
function turnPlayer(room) {
  const ids = connectedIds(room);
  if (!ids.length) return null;
  if (!room.turnId || ids.indexOf(room.turnId) === -1) room.turnId = ids[0];
  return room.turnId;
}
function publicState(room) {
  const started = !!room.started;
  const isTod = room.game === 'tod';
  const cur = isTod ? (room.current || null) : null;
  const card = started ? (isTod ? (cur ? { text: cur.text, tier: cur.kind, by: cur.by } : null) : (room.deck[room.index] || null)) : null;
  return {
    code: room.code,
    host: room.host,
    name: room.name || 'Room',
    public: !!room.public,
    game: isTod ? 'tod' : 'nhie',
    mature: !!room.mature,
    category: room.category || 'popular',
    categoryLabel: categoryOf(room.category).label,
    turn: isTod ? turnPlayer(room) : null,
    current: cur,
    started: started,
    index: room.index,
    total: room.deck.length,
    tier: card ? card.tier : '',
    by: card && card.by ? card.by : null,
    question: card ? card.text : '',
    hasPin: !!room.pinHash,
    decks: room.decks || DECKS.slice(),
    customCount: (room.custom || []).length,
    players: room.players.map(function (p) {
      return { id: p.id, name: p.name, avatar: p.avatar, photo: p.photo || null, answer: p.answer, score: p.score, have: p.have || 0, not: p.not || 0, truths: p.truths || 0, dares: p.dares || 0, connected: p.connected, inCall: !!p.inCall };
    }),
    done: !isTod && started && room.index >= room.deck.length,
    mode: 'points',
    answeredCards: room.answeredCards || 0,
    skippedCards: room.skippedCards || 0,
    stats: room.stats || {},
    prevTier: room.index > 0 ? tierOf(room, room.index - 1) : null,
    deckChanged: !isTod && started && room.index > 0 && (room.index >= room.deck.length || tierOf(room, room.index) !== tierOf(room, room.index - 1)),
    plan: (function () {
      const out = [];
      room.deck.forEach(function (c) { const t = c.tier || 'party'; const last = out[out.length - 1]; if (last && last.tier === t) last.count += 1; else out.push({ tier: t, count: 1 }); });
      return out;
    })(),
    chat: (room.chat || []).slice(-60)
  };
}
function sendTo(room, pid, obj) {
  const payload = 'data: ' + JSON.stringify(obj) + '\n\n';
  room.clients.forEach(function (res) {
    if (res.pid === pid) { try { res.write(payload); } catch (e) {} }
  });
}
function maybeStart(room) {
  if (room.started) return;
  const on = room.players.filter(function (p) { return p.connected; }).length;
  if (on >= 2) { room.started = true; room.startedAt = Date.now(); }
}
function broadcast(room) {
  maybeStart(room);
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
      bump(room, tierOf(room, room.index), 'answered');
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
function cleanPhoto(v) {
  const s = String(v || '');
  if (!/^data:image\/(jpeg|png);base64,/.test(s)) return null;
  if (s.length > 24000) return null;
  return s;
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
      const isPublic = !!b.public;
      const code = isPublic ? newPublicCode() : newCode();
      const room = newRoom(code, id);
      room.name = cleanRoomName(b.roomName) || (cleanName(b.name) || 'Host') + "'s room";
      room.public = isPublic;
      room.game = b.game === 'tod' ? 'tod' : 'nhie';
      room.mature = room.game === 'tod' ? !!b.mature : false;
      room.category = CATEGORIES[b.category] ? b.category : 'popular';
      if (room.game !== 'tod') {
        room.decks = ['cat:' + room.category];
        room.deck = buildDeck(room.decks);
      }
      const seed = (b.custom && typeof b.custom === 'object') ? b.custom : {};
      function seedCard(c) {
        const text = String((c && c.text) || '').replace(/\s+/g, ' ').trim().slice(0, 160);
        if (text.length < 6) return null;
        return { text: text, by: String((c && c.by) || '').slice(0, 16) || 'saved' };
      }
      if (room.game === 'tod') {
        (Array.isArray(seed.truth) ? seed.truth.slice(0, 300) : []).forEach(function (c) {
          const k = seedCard(c);
          if (k) room.piles.truth.push({ text: k.text, by: k.by, byId: id });
        });
        (Array.isArray(seed.dare) ? seed.dare.slice(0, 300) : []).forEach(function (c) {
          const k = seedCard(c);
          if (k) room.piles.dare.push({ text: k.text, by: k.by, byId: id });
        });
      } else {
        (Array.isArray(seed.nhie) ? seed.nhie.slice(0, 300) : []).forEach(function (c) {
          const k = seedCard(c);
          if (k) insertCustom(room, k.text, k.by, id);
        });
      }
      if (room.game === 'tod') {
        const src = room.mature ? TOD18 : TOD;
        room.piles = { truth: shuffle((src.truths || []).slice()), dare: shuffle((src.dares || []).slice()) };
        room.deck = [];
      }
      room.pinHash = isPublic ? null : pinHash(b.pin);
      room.players.push({ id: id, name: cleanName(b.name) || 'Host', avatar: cleanAvatar(b.avatar), photo: cleanPhoto(b.photo), answer: null, score: 0, have: 0, not: 0, connected: false });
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
      // a public room is open to anyone: it never asks for a PIN, whatever was stored
      const needsPin = !!room.pinHash && !room.public;
      if (needsPin) {
        if (!b.pin) return json(res, 401, { error: 'pin', needsPin: true });
        if (pinHash(b.pin) !== room.pinHash) return json(res, 403, { error: 'wrong pin', needsPin: true });
      }
      if (room.players.length >= 12) return json(res, 409, { error: 'room is full' });
      const id = crypto.randomUUID();
      room.players.push({ id: id, name: cleanName(b.name) || 'Player', avatar: cleanAvatar(b.avatar), photo: cleanPhoto(b.photo), answer: null, score: 0, have: 0, not: 0, connected: false });
      broadcast(room);
      return json(res, 200, { code: code, playerId: id, token: id, roomName: room.name || 'Room', game: room.game || 'nhie', mature: !!room.mature, category: room.category || 'popular', categoryLabel: categoryOf(room.category).label });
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
      game: room.game || 'nhie',
      mature: !!room.mature,
      category: room.category || 'popular',
      piles: room.piles || null,
      answeredCards: room.answeredCards || 0,
      skippedCards: room.skippedCards || 0,
      hasPin: !!room.pinHash,
    decks: room.decks || DECKS.slice(),
      custom: room.custom || []
    });
  }

  if (req.method === 'POST' && p === '/api/restore') {
    return readBody(req, function (b) {
      const code = String(b.code || '').toUpperCase();
      if (!code || code.length < 4) return json(res, 400, { error: 'bad code' });
      if (rooms.has(code)) return json(res, 200, { ok: true, existed: true });
      const snap = b.snapshot || {};
      if (!Array.isArray(snap.deck) || !snap.deck.length || !Array.isArray(snap.players) || !snap.players.length) {
        return json(res, 400, { error: 'bad snapshot' });
      }
      const room = {
        code: code,
        host: snap.players[0].id,
        deck: snap.deck.slice(0, 4000).map(function (c) { return { text: String(c.text || '').slice(0, 200), tier: String(c.tier || 'party'), by: c.by || undefined }; }),
        decks: Array.isArray(snap.decks) && snap.decks.length ? snap.decks.filter(function (d) { return DECKS.indexOf(d) > -1; }) : DECKS.slice(),
        custom: Array.isArray(snap.custom) ? snap.custom.slice(0, 2000) : [],
        index: Math.max(0, Math.min(Number(snap.index) || 0, snap.deck.length)),
        players: snap.players.slice(0, 12).map(function (p) {
          return { id: String(p.id), name: cleanName(p.name) || 'Player', avatar: cleanAvatar(p.avatar), photo: cleanPhoto(p.photo), answer: null, score: 0, have: Number(p.have) || 0, not: Number(p.not) || 0, connected: false, conns: 0 };
        }),
        clients: new Set(),
        advanceAt: 0,
        name: String(snap.name || 'Room').slice(0, 24),
        public: false,
        game: snap.game === 'tod' ? 'tod' : 'nhie',
        mature: false,
        category: CATEGORIES[snap.category] ? snap.category : 'popular',
        piles: snap.game === 'tod' ? (snap.piles || { truth: (TOD.truths||[]).slice(), dare: (TOD.dares||[]).slice() }) : null,
        turnId: null,
        current: null,
        started: (snap.players || []).length > 1,
        chat: Array.isArray(snap.chat) ? snap.chat.slice(-200) : [],
        pinHash: snap.pinHash || null,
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
    res.pid = pid;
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
      if (!room.started) return json(res, 400, { error: 'not started' });
      if (b.answer !== 'have' && b.answer !== 'not') return json(res, 400, { error: 'bad answer' });
      me.answer = b.answer;
      if (b.answer === 'have') me.have = (me.have || 0) + 1; else me.not = (me.not || 0) + 1;
      bump(room, tierOf(room, room.index), b.answer, me.id);
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (!room.started) return json(res, 400, { error: 'not started' });
      if (room.game === 'tod') {
        room.current = null;
        const ids = connectedIds(room);
        const at = ids.indexOf(room.turnId);
        room.turnId = ids.length ? ids[(at + 1) % ids.length] : null;
        broadcast(room);
        return json(res, 200, { ok: true });
      }
      if (room.index < room.deck.length) {
        bump(room, tierOf(room, room.index), 'skipped');
        room.index += 1;
        room.skippedCards = (room.skippedCards || 0) + 1;
      }
      room.players.forEach(function (x) { x.answer = null; });
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/piles') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'tod') return json(res, 400, { error: 'not a truth or dare room' });
      if (room.host !== b.playerId) return json(res, 403, { error: 'only the host can change the deck' });
      const mature = !!b.mature;
      const src = mature ? TOD18 : TOD;
      room.mature = mature;
      room.piles = { truth: shuffle((src.truths || []).slice()), dare: shuffle((src.dares || []).slice()) };
      room.current = null;
      broadcast(room);
      return json(res, 200, { ok: true, mature: mature });
    });
  }

  if (req.method === 'POST' && p === '/api/pick') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'tod') return json(res, 400, { error: 'not a truth or dare room' });
      if (!room.started) return json(res, 400, { error: 'not started' });
      if (turnPlayer(room) !== me.id) return json(res, 403, { error: 'not your turn' });
      if (room.current) return json(res, 400, { error: 'card already open' });
      const kind = b.kind === 'dare' ? 'dare' : 'truth';
      const pile = (room.piles || {})[kind] || [];
      if (!pile.length) return json(res, 400, { error: 'that pile is empty' });
      const drawn = pile.shift();
      room.current = { kind: kind, text: typeof drawn === 'string' ? drawn : drawn.text, by: me.name, byId: me.id };
      if (kind === 'dare') me.dares = (me.dares || 0) + 1; else me.truths = (me.truths || 0) + 1;
      broadcast(room);
      return json(res, 200, { ok: true, card: room.current });
    });
  }

  if (req.method === 'POST' && p === '/api/decks') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game === 'tod') return json(res, 400, { error: 'this room plays truth or dare' });
      const want = (Array.isArray(b.decks) ? b.decks : []).filter(function (d) { return DECKS.indexOf(d) > -1; });
      if (!want.length) return json(res, 400, { error: 'pick at least one deck' });
      room.decks = DECKS.filter(function (d) { return want.indexOf(d) > -1; });
      room.deck = buildDeck(room.decks);
      (room.custom || []).forEach(function (c) { room.deck.push({ text: c.text, tier: 'yours', by: c.by }); });
      room.index = 0;
      room.stats = {};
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
      if (room.game === 'tod') {
        const kind = b.kind === 'dare' ? 'dare' : 'truth';
        if (!room.piles) room.piles = { truth: [], dare: [] };
        if (!room.piles[kind]) room.piles[kind] = [];
        room.piles[kind].push({ text: text, by: me.name, byId: me.id });
        room.custom = room.custom || [];
        room.custom.push({ text: text, by: me.name, kind: kind, byId: me.id });
        broadcast(room);
        return json(res, 200, { ok: true, kind: kind, total: room.piles.truth.length + room.piles.dare.length });
      }
      insertCustom(room, text, me.name, me.id);
      broadcast(room);
      return json(res, 200, { ok: true, total: room.deck.length, position: room.deck.length });
    });
  }

  if (req.method === 'POST' && p === '/api/skip') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (!room.started) return json(res, 400, { error: 'not started' });
      if (room.game === 'tod') {
        room.current = null;
        const ids = connectedIds(room);
        const at = ids.indexOf(room.turnId);
        room.turnId = ids.length ? ids[(at + 1) % ids.length] : null;
        broadcast(room);
        return json(res, 200, { ok: true });
      }
      if (room.index < room.deck.length) {
        bump(room, tierOf(room, room.index), 'skipped');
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
      (room.custom || []).forEach(function (c) { room.deck.push({ text: c.text, tier: 'yours', by: c.by }); });
      room.index = 0;
      room.answeredCards = 0;
      room.skippedCards = 0;
      room.stats = {};
      room.players.forEach(function (p) { p.answer = null; p.have = 0; p.not = 0; });
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/rtc') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const kind = String(b.kind || '');
      if (kind === 'join') { me.inCall = true; broadcast(room); return json(res, 200, { ok: true, peers: room.players.filter(function (p) { return p.inCall && p.id !== me.id; }).map(function (p) { return p.id; }) }); }
      if (kind === 'leave') { me.inCall = false; broadcast(room); return json(res, 200, { ok: true }); }
      if (kind !== 'offer' && kind !== 'answer' && kind !== 'ice') return json(res, 400, { error: 'bad kind' });
      const to = String(b.to || '');
      const target = room.players.find(function (x) { return x.id === to; });
      if (!target) return json(res, 404, { error: 'no such player' });
      sendTo(room, to, { rtc: { from: me.id, name: me.name, kind: kind, data: b.data } });
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/photo') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const photo = cleanPhoto(b.photo);
      if (!photo && b.photo !== null) return json(res, 400, { error: 'bad photo' });
      me.photo = photo;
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
      room.chat.push({ id: crypto.randomUUID(), pid: me.id, name: me.name, avatar: me.avatar, text: text, ts: Date.now() });
      if (room.chat.length > 200) room.chat = room.chat.slice(-200);
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'GET' && p === '/api/public') {
    const list = [];
    rooms.forEach(function (r) {
      if (!r.public) return;
      const on = r.players.filter(function (x) { return x.connected; }).length;
      if (!on) return;
      list.push({ code: r.code, name: r.name || 'Room', players: on, decks: r.decks || DECKS.slice(), started: !!r.started, game: r.game || 'nhie', mature: !!r.mature, category: r.category || 'popular', categoryLabel: categoryOf(r.category).label });
    });
    list.sort(function (a, b) { return b.players - a.players; });
    return json(res, 200, { rooms: list.slice(0, 40) });
  }

  if (req.method === 'POST' && p === '/api/rooms-info') {
    return readBody(req, function (b) {
      const codes = Array.isArray(b.codes) ? b.codes.slice(0, 30) : [];
      const out = codes.map(function (c) {
        const r = rooms.get(String(c || '').toUpperCase());
        if (!r) return { code: c, alive: false };
        return { code: r.code, alive: true, name: r.name || 'Room', public: !!r.public, game: r.game || 'nhie', mature: !!r.mature, category: r.category || 'popular', categoryLabel: categoryOf(r.category).label, players: r.players.filter(function (x) { return x.connected; }).length, started: !!r.started };
      });
      return json(res, 200, { rooms: out });
    });
  }

  if (req.method === 'POST' && p === '/api/rejoin') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 404, { error: 'not a player' });
      return json(res, 200, { ok: true, code: room.code, name: room.name || 'Room' });
    });
  }

  if (req.method === 'POST' && p === '/api/close') {
    return readBody(req, function (b) {
      const code = String(b.code || '').toUpperCase();
      const room = rooms.get(code);
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.host !== b.playerId) return json(res, 403, { error: 'only the host can close the room' });
      const payload = 'data: ' + JSON.stringify({ closed: true }) + '\n\n';
      room.clients.forEach(function (res) { try { res.write(payload); } catch (e) {} });
      rooms.delete(code);
      saveRooms();
      return json(res, 200, { ok: true });
    });
  }

  if (p === '/api/version') return json(res, 200, { build: BUILD });

  // static
  let file = p === '/' ? '/index.html' : p;
  const full = path.join(__dirname, path.normalize(file).replace(/^(\.\.[\/\\])+/, ''));
  fs.readFile(full, function (err, data) {
    if (err) { res.writeHead(404); return res.end('not found'); }
    const ext = path.extname(full);
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
    const headers = { 'content-type': types[ext] || 'application/octet-stream', 'cache-control': 'no-cache' };
    if (file === '/sw.js') { headers['service-worker-allowed'] = '/'; headers['cache-control'] = 'no-store'; }
    res.writeHead(200, headers);
    res.end(data);
  });
});

server.listen(PORT, function () { console.log('fingers-online on ' + PORT); });
