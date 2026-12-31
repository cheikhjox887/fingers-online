/* Bot seats.
 *
 * A player who drops out keeps their seat, their cards and their position. After a grace
 * interval a bot plays that seat: it makes the move a player could make, using the same
 * endpoints, the same dice and the same deck. The player who comes back takes the seat
 * again, and the bot stops between two actions.
 *
 * The bot never sees another player's hand: it reads only the seat's own cards.
 */

// The approved names and faces: eight men, eight women, one face each from the ten characters
// the game already ships, so no two bots in a room look alike.
const PROFILES = [
  { name: 'Elie', nameAr: '\u0625\u064a\u0644\u064a', face: 'm1', male: true },
  { name: 'Charbel', nameAr: '\u0634\u0631\u0628\u0644', face: 'mc', male: true },
  { name: 'Karim', nameAr: '\u0643\u0631\u064a\u0645', face: 'm3', male: true },
  { name: 'Rami', nameAr: '\u0631\u0627\u0645\u064a', face: 'mb', male: true },
  { name: 'Tony', nameAr: '\u0637\u0648\u0646\u064a', face: 'mo', male: true },
  { name: 'Ziad', nameAr: '\u0632\u064a\u0627\u062f', face: 'm1', male: true },
  { name: 'Marwan', nameAr: '\u0645\u0631\u0648\u0627\u0646', face: 'mc', male: true },
  { name: 'Georges', nameAr: '\u062c\u0648\u0631\u062c', face: 'mb', male: true },
  { name: 'Maya', nameAr: '\u0645\u0627\u064a\u0627', face: 'w1', male: false },
  { name: 'Nour', nameAr: '\u0646\u0648\u0631', face: 'w3', male: false },
  { name: 'Rima', nameAr: '\u0631\u064a\u0645\u0627', face: 'wp', male: false },
  { name: 'Lara', nameAr: '\u0644\u0627\u0631\u0627', face: 'wf', male: false },
  { name: 'Zeina', nameAr: '\u0632\u064a\u0646\u0627', face: 'wr', male: false },
  { name: 'Carla', nameAr: '\u0643\u0627\u0631\u0644\u0627', face: 'w1', male: false },
  { name: 'Hala', nameAr: '\u0647\u0627\u0644\u0629', face: 'wp', male: false },
  { name: 'Nadine', nameAr: '\u0646\u0627\u062f\u064a\u0646', face: 'wf', male: false }
];
const FALLBACK = { name: 'Bot', face: '', male: true };

const GAMES = ['cc', 'xo', 'c4', 'ludo', 'sl'];
const GRACE_MS = Number(process.env.BOT_GRACE_MS || 20000); // how long a seat waits for its player
const STEP_MS = Number(process.env.BOT_STEP_MS || 1500);    // a beat between the bot's actions
const START_DELAY_MS = Number(process.env.BOT_START_MS || 2500);

function profileAt(i) {
  if (!PROFILES.length) return FALLBACK;
  return PROFILES[i % PROFILES.length];
}

// hand the seat to a bot, or give it back the moment the player is seen again
function sweep(rooms, now) {
  const changed = [];
  rooms.forEach(function (room) {
    if (!room || GAMES.indexOf(room.game) === -1) return;
    if (!room.players) return;
    const humans = room.players.filter(function (p) { return p.connected && !p.bot; });
    room.players.forEach(function (p, i) {
      if (p.connected) {
        if (p.bot || p.botSince || p.botName) {
          p.bot = false; p.botSince = 0; p.botName = ''; p.botNameAr = ''; p.botFace = ''; p.botAt = 0;
          changed.push(room);
        }
        return;
      }
      if (!room.started) return;
      if (!humans.length) { p.botSince = 0; return; }  // nobody left to play with: no bot
      if (!p.botSince) { p.botSince = now; return; }
      if (p.bot) return;
      if (now - p.botSince < GRACE_MS) return;
      const prof = profileAt(i);
      p.bot = true; p.botName = prof.name; p.botNameAr = prof.nameAr || prof.name; p.botFace = prof.face || ''; p.botAt = 0;
      changed.push(room);
    });
  });
  return changed;
}

// the seat whose turn it is, if a bot holds it
function botSeatToAct(room, now) {
  if (!room || !room.started || GAMES.indexOf(room.game) === -1) return null;
  if (!room.players || !room.players.some(function (p) { return p.connected && !p.bot; })) return null;
  const seat = room.players.filter(function (p) { return p.bot; })[0];
  if (!seat) return null;
  if (now - (seat.botAt || 0) < STEP_MS) return null;
  return seat;
}

function makeEngine(opts) {
  const base = opts.base;
  const rooms = opts.rooms;
  const decide = opts.decide;        // (room, seatId) -> { path, body } | null
  const onRoom = opts.onRoom || function () {};
  const log = [];
  let busy = false;

  function say(room, line) {
    if (process.env.BOT_DEBUG) console.log('[bot] ' + room.code + ' ' + line);
    log.push({ t: Date.now(), code: room.code, line: line });
    if (log.length > 200) log.shift();
  }

  async function post(room, seat, move) {
    const body = Object.assign({ code: room.code, playerId: seat.id }, move.body || {});
    try {
      const r = await fetch(base + move.path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!r.ok) {
        let why = '';
        try { const j = await r.json(); why = j && j.error ? j.error : ''; } catch (e) {}
        if (why && why !== 'not your turn') say(room, seat.botName + ' could not ' + move.path.split('/').pop() + ': ' + why);
        return false;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const now = Date.now();
      const changed = sweep(rooms, now);
      changed.forEach(function (room) { try { onRoom(room); } catch (e) {} });
      for (const room of Array.from(rooms.values())) {
        const seat = botSeatToAct(room, now);
        if (!seat) continue;
        let move = null;
        try { move = decide(room, seat.id); } catch (e) { move = null; }
        if (!move) continue;
        seat.botAt = Date.now();
        const ok = await post(room, seat, move);
        // a move the rules refuse is not the end of the seat's turn: try the fallback
        if (!ok && move.alt) await post(room, seat, move.alt);
      }
    } finally {
      busy = false;
    }
  }

  const timer = setInterval(function () { tick(); }, 1000);
  if (timer.unref) timer.unref();

  return {
    tick: tick,
    log: function (code) {
      return (code ? log.filter(function (r) { return r.code === code; }) : log).slice(-40);
    },
    profiles: function () { return PROFILES.slice(); }
  };
}

module.exports = { makeEngine: makeEngine, sweep: sweep, PROFILES: PROFILES, GRACE_MS: GRACE_MS, GAMES: GAMES };
